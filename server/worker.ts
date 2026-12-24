// שרת סלסלה ב-Cloudflare: קובצי המחירים מוגשים ישירות (בלי להפעיל את הקוד הזה),
// והקוד רץ רק בכתובות /api/: סנכרון רשימה משפחתית ודיווחי סניפים.

interface Env {
  DB: D1Database;
}

const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // בלי O/0/I/1/L שמתבלבלים
const CODE_RE = /^[A-Z2-9]{10}$/;
const REPORT_TTL = 2 * 60 * 60 * 1000;
const REPORT_TYPES = new Set(['busy', 'parking', 'lines', 'quiet', 'empty', 'dealover']);
const MAX_VAL = 20_000; // תווים לרשומה אחת
const MAX_PUT = 500; // רשומות בבקשה אחת

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' },
  });

function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(10));
  return [...b].map((x) => ALPHA[x % ALPHA.length]).join('');
}

async function changes(env: Env, code: string, since: number) {
  const fam = await env.DB.prepare('SELECT seq FROM fam WHERE code = ?').bind(code).first<{ seq: number }>();
  if (!fam) return null;
  if (fam.seq <= since) return { seq: fam.seq, recs: [] };
  const r = await env.DB.prepare('SELECT k, v, seq FROM rec WHERE code = ? AND seq > ? ORDER BY seq').bind(code, since).all<{ k: string; v: string | null; seq: number }>();
  return { seq: fam.seq, recs: r.results.map((x) => [x.k, x.v === null ? null : JSON.parse(x.v)]) };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    if (req.method === 'OPTIONS')
      return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type' } });

    try {
      // משפחה חדשה
      if (path === '/api/family' && req.method === 'POST') {
        for (let i = 0; i < 5; i++) {
          const code = newCode();
          const r = await env.DB.prepare('INSERT OR IGNORE INTO fam (code, created, seq, seen) VALUES (?, ?, 0, ?)').bind(code, Date.now(), Date.now()).run();
          if (r.meta.changes) return json({ code, seq: 0 });
        }
        return json({ error: 'busy' }, 503);
      }

      // סנכרון: GET מביא שינויים מאז seq, POST גם שולח שינויים
      const m = path.match(/^\/api\/sync\/([A-Z2-9]+)$/);
      if (m) {
        const code = m[1];
        if (!CODE_RE.test(code)) return json({ error: 'code' }, 400);
        const since = Math.max(0, +(url.searchParams.get('since') ?? 0) || 0);
        if (req.method === 'POST') {
          const body = (await req.json()) as { put?: [string, unknown][] };
          const put = Array.isArray(body.put) ? body.put.slice(0, MAX_PUT) : [];
          const fam = await env.DB.prepare('SELECT seq FROM fam WHERE code = ?').bind(code).first<{ seq: number }>();
          if (!fam) return json({ error: 'nofamily' }, 404);
          if (put.length) {
            // מעלים את המונה פעם אחת ומקבלים טווח מספרים לרשומות
            const top = await env.DB.prepare('UPDATE fam SET seq = seq + ?, seen = ? WHERE code = ? RETURNING seq').bind(put.length, Date.now(), code).first<{ seq: number }>();
            let s = top!.seq - put.length;
            const stmts = [];
            for (const [k, v] of put) {
              if (typeof k !== 'string' || k.length > 200) continue;
              const val = v === null || v === undefined ? null : JSON.stringify(v);
              if (val && val.length > MAX_VAL) continue;
              s++;
              stmts.push(env.DB.prepare('INSERT INTO rec (code, k, v, seq) VALUES (?, ?, ?, ?) ON CONFLICT (code, k) DO UPDATE SET v = excluded.v, seq = excluded.seq').bind(code, k, val, s));
            }
            if (stmts.length) await env.DB.batch(stmts);
          }
        }
        const c = await changes(env, code, since);
        return c ? json(c) : json({ error: 'nofamily' }, 404);
      }

      // דיווחי סניפים
      if (path === '/api/reports') {
        const now = Date.now();
        if (req.method === 'POST') {
          const b = (await req.json()) as { id?: string; store?: string; type?: string };
          if (!b.id || !b.store || !REPORT_TYPES.has(b.type ?? '') || b.id.length > 40 || b.store.length > 120) return json({ error: 'bad' }, 400);
          await env.DB.batch([
            env.DB.prepare('INSERT OR IGNORE INTO rep (id, store, type, at) VALUES (?, ?, ?, ?)').bind(b.id, b.store, b.type, now),
            env.DB.prepare('DELETE FROM rep WHERE at < ?').bind(now - REPORT_TTL),
          ]);
          return json({ ok: true });
        }
        const r = await env.DB.prepare('SELECT id, store, type, at FROM rep WHERE at > ? ORDER BY at DESC LIMIT 500').bind(now - REPORT_TTL).all();
        return json({ reports: r.results });
      }

      return json({ error: 'notfound' }, 404);
    } catch (e) {
      return json({ error: 'server', detail: String(e).slice(0, 200) }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
