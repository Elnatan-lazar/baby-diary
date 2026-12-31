import { DurableObject } from 'cloudflare:workers';

// הקוד בכתובת הוא המפתח ליומן: 128 ביט אקראיים, אי אפשר לנחש אותו.
const PAGE = /^\/f\/([A-Za-z0-9_-]{22})(\/|\/manifest\.webmanifest)?$/;
const SYNC = /^\/api\/([A-Za-z0-9_-]{22})\/sync$/;
const TYPES = ['nurse', 'diaper', 'bottle', 'sleep', 'vitamin', 'bath'];
const FIELDS = ['side', 'min', 'what', 'color', 'tex', 'amount', 'milk', 'ml'];
const MAX_BODY = 200_000;
const MAX_ENTRIES = 50_000;

const manifest = code => ({
  name: 'היומן של הקטנה', short_name: 'היומן', lang: 'he', dir: 'rtl',
  id: `/f/${code}/`, start_url: `/f/${code}/`, scope: '/', display: 'standalone',
  background_color: '#fff5f0', theme_color: '#f9c9b6',
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const page = url.pathname.match(PAGE);
    if (page) {
      const [, code, rest] = page;
      if (!rest) return Response.redirect(`${url.origin}/f/${code}/`, 302);
      if (rest !== '/') return Response.json(manifest(code), { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'private, no-cache' } });
      const shell = await env.ASSETS.fetch(new URL('/', url));
      const headers = new Headers(shell.headers);
      headers.set('referrer-policy', 'no-referrer');
      headers.set('x-robots-tag', 'noindex');
      return new Response(shell.body, { status: shell.status, headers });
    }
    const sync = url.pathname.match(SYNC);
    if (sync) {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      const text = await request.text();
      if (text.length > MAX_BODY) return new Response('Too large', { status: 413 });
      let body;
      try { body = JSON.parse(text); } catch { return new Response('Bad JSON', { status: 400 }); }
      if (!body || !Number.isInteger(body.since) || body.since < 0 || !Array.isArray(body.changes)) return new Response('Bad request', { status: 400 });
      const diary = env.DIARY.get(env.DIARY.idFromName(sync[1]));
      return Response.json(await diary.sync(body.since, body.changes.map(clean).filter(Boolean)), { headers: { 'cache-control': 'no-store' } });
    }
    return new Response('Not found', { status: 404 });
  },
};

function clean(e) {
  if (!e || typeof e.id !== 'string' || !/^[a-z0-9]{1,40}$/.test(e.id) || !TYPES.includes(e.type) ||
    !Number.isFinite(e.t) || Math.abs(e.t) > 8e15 || !Number.isFinite(e.u)) return null;
  // שעון שמקדים בטלפון אחד לא יחסום עריכות מהטלפון השני
  const out = { id: e.id, type: e.type, t: e.t, u: Math.min(e.u, Date.now() + 60_000) };
  if (e.del === true) out.del = true;
  for (const k of FIELDS) {
    if (Number.isFinite(e[k]) || (typeof e[k] === 'string' && e[k].length <= 20)) out[k] = e[k];
  }
  return out;
}

export class Diary extends DurableObject {
  // מקבל שינויים מהטלפון ומחזיר כל מה שהשתנה מאז הסנכרון הקודם שלו. בעריכה כפולה – האחרונה קובעת.
  sync(since, changes) {
    const sql = this.ctx.storage.sql;
    if (!this.ready) {
      sql.exec('CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, u INTEGER NOT NULL, json TEXT NOT NULL)');
      sql.exec('CREATE INDEX IF NOT EXISTS by_seq ON entries (seq)');
      this.ready = true;
    }
    let seq = sql.exec('SELECT COALESCE(MAX(seq), 0) AS n FROM entries').one().n;
    if (changes.length) {
      let count = sql.exec('SELECT COUNT(*) AS n FROM entries').one().n;
      for (const e of changes) {
        const old = sql.exec('SELECT u FROM entries WHERE id = ?', e.id).toArray()[0];
        if (old ? old.u > e.u : count >= MAX_ENTRIES) continue;
        if (!old) count++;
        sql.exec('INSERT OR REPLACE INTO entries (id, seq, u, json) VALUES (?, ?, ?, ?)', e.id, ++seq, e.u, JSON.stringify(e));
      }
    }
    // מונה השרת קטן מהמוכר לטלפון = היומן נוצר מחדש; הטלפון ישלח הכול שוב
    return { seq, changes: sql.exec('SELECT json FROM entries WHERE seq > ? ORDER BY seq', since).toArray().map(r => JSON.parse(r.json)) };
  }
}
