// סנכרון רשימה משפחתית דרך השרת (server/worker.ts).
// כל פריט, מוצר קבוע, בן משפחה, קנייה וכרטיס מועדון הוא רשומה נפרדת ("items/<id>").
// המכשיר זוכר מה השרת כבר יודע (shadow), ושולח רק מה שהשתנה. כך שני בני משפחה
// יכולים לשנות דברים שונים באותו זמן בלי לדרוס אחד את השני.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dataUrl } from './config';
import type { AppData } from './data';

const KEY = 'salsala:sync:v1';
const POLL_MS = 20_000; // כשהאפליקציה פתוחה: בדיקה לשינויים של אחרים
const PUSH_DELAY = 700; // מחכים רגע אחרי שינוי, כדי לשלוח כמה שינויים יחד
const CHUNK = 400;

type Coll = 'items' | 'staples' | 'members' | 'trips' | 'cards';
const COLLS: Coll[] = ['items', 'staples', 'members', 'trips', 'cards'];
const MAPS = ['usual', 'points'] as const;
const META = ['familyName', 'homeStore', 'catOrder'] as const;

type Saved = { code: string; seq: number; shadow: Record<string, string> };
export type SyncStatus = 'off' | 'ok' | 'syncing' | 'offline' | 'error';

// תמונה שצולמה נשמרת רק בטלפון שצילם (כתובת מקומית), אז היא לא נשלחת לשאר המשפחה
const sharable = (p?: string) => (p && /^https?:/.test(p) ? p : undefined);

function toRecords(d: AppData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const c of COLLS) {
    for (const x of d[c] as { id: string; photo?: string }[]) {
      const v = 'photo' in x ? { ...x, photo: sharable(x.photo) } : x;
      out[`${c}/${x.id}`] = JSON.stringify(v);
    }
  }
  for (const m of MAPS) for (const [k, v] of Object.entries(d[m] ?? {})) out[`${m}/${k}`] = JSON.stringify(v);
  for (const m of META) if (d[m] !== undefined) out[`meta/${m}`] = JSON.stringify(d[m]);
  return out;
}

// מכניס שינויים מהשרת לנתונים שבמכשיר
function applyRemote(d: AppData, recs: [string, unknown][]): AppData {
  if (!recs.length) return d;
  const n: AppData = { ...d, items: [...d.items], staples: [...d.staples], members: [...d.members], trips: [...d.trips], cards: [...d.cards], usual: { ...d.usual }, points: { ...d.points } };
  for (const [k, v] of recs) {
    const i = k.indexOf('/');
    const kind = k.slice(0, i), id = k.slice(i + 1);
    if ((COLLS as string[]).includes(kind)) {
      const arr = n[kind as Coll] as { id: string; photo?: string }[];
      const at = arr.findIndex((x) => x.id === id);
      if (v === null) { if (at >= 0) arr.splice(at, 1); continue; }
      const val = v as { id: string; photo?: string };
      if (at >= 0) arr[at] = { ...val, photo: val.photo ?? arr[at].photo }; // שומרים את התמונה המקומית
      else if (kind === 'items') arr.unshift(val);
      else if (kind === 'trips') arr.unshift(val);
      else arr.push(val);
    } else if (kind === 'usual' || kind === 'points') {
      const map = n[kind] as Record<string, unknown>;
      if (v === null) delete map[id]; else map[id] = v;
    } else if (kind === 'meta' && (META as readonly string[]).includes(id)) {
      (n as Record<string, unknown>)[id] = v === null ? undefined : v;
    }
  }
  return n;
}

async function call(code: string, since: number, put?: [string, unknown][]) {
  const url = dataUrl(`/api/sync/${code}?since=${since}`);
  const r = put
    ? await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ put }) })
    : await fetch(url, { cache: 'no-store' });
  if (r.status === 404) throw new Error('nofamily');
  if (!r.ok) throw new Error('http ' + r.status);
  return (await r.json()) as { seq: number; recs: [string, unknown][] };
}

export function useFamilySync(data: AppData, setData: (f: (d: AppData) => AppData) => void, ready: boolean) {
  const [code, setCode] = useState<string | null>(null);
  const [status, setStatus] = useState<SyncStatus>('off');
  const saved = useRef<Saved | null>(null);
  const dataRef = useRef(data);
  const busy = useRef(false);
  const again = useRef(false);
  const loaded = useRef(false);
  const pullOnly = useRef(false); // מיד אחרי הצטרפות: קודם מביאים את הרשימה של המשפחה

  useEffect(() => { dataRef.current = data; }, [data]);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) try { saved.current = JSON.parse(raw); setCode(saved.current!.code); setStatus('ok'); } catch {}
      loaded.current = true;
    });
  }, []);

  const persist = () => { if (saved.current) AsyncStorage.setItem(KEY, JSON.stringify(saved.current)).catch(() => {}); };

  const syncNow = useCallback(async () => {
    const s = saved.current;
    if (!s || !ready) return;
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    setStatus('syncing');
    try {
      do {
        again.current = false;
        const sent = toRecords(dataRef.current);
        const put: [string, unknown][] = [];
        if (!pullOnly.current) {
          for (const [k, v] of Object.entries(sent)) if (s.shadow[k] !== v) put.push([k, JSON.parse(v)]);
          for (const k of Object.keys(s.shadow)) if (!(k in sent)) put.push([k, null]);
        }
        let remote: [string, unknown][] = [];
        let seq = s.seq;
        if (put.length) {
          for (let i = 0; i < put.length; i += CHUNK) {
            const r = await call(s.code, seq, put.slice(i, i + CHUNK));
            remote = remote.concat(r.recs);
            seq = r.seq;
          }
          for (const [k, v] of put) { if (v === null) delete s.shadow[k]; else s.shadow[k] = JSON.stringify(v); }
        } else {
          const r = await call(s.code, seq);
          remote = r.recs;
          seq = r.seq;
        }
        pullOnly.current = false;
        // מה ששונה במכשיר בזמן שהבקשה הייתה בדרך לא נדרס: הוא יישלח בסיבוב הבא
        const now = toRecords(dataRef.current);
        const take = remote.filter(([k]) => now[k] === sent[k]);
        for (const [k, v] of take) { if (v === null) delete s.shadow[k]; else s.shadow[k] = JSON.stringify(v); }
        s.seq = seq;
        persist();
        if (take.length) setData((d) => applyRemote(d, take));
      } while (again.current);
      setStatus('ok');
    } catch (e) {
      setStatus(String(e).includes('nofamily') ? 'error' : 'offline');
    } finally {
      busy.current = false;
    }
  }, [ready, setData]);

  // שינוי במכשיר: שולחים אחרי רגע
  useEffect(() => {
    if (!code || !ready) return;
    const t = setTimeout(syncNow, PUSH_DELAY);
    return () => clearTimeout(t);
  }, [data, code, ready, syncNow]);

  // בדיקה קבועה כשהאפליקציה פתוחה, ומיד כשחוזרים אליה
  useEffect(() => {
    if (!code || !ready) return;
    let t: ReturnType<typeof setInterval> | undefined;
    const start = () => { stop(); syncNow(); t = setInterval(syncNow, POLL_MS); };
    const stop = () => { if (t) clearInterval(t); t = undefined; };
    if (AppState.currentState !== 'background') start();
    const sub = AppState.addEventListener('change', (st) => (st === 'active' ? start() : stop()));
    return () => { stop(); sub.remove(); };
  }, [code, ready, syncNow]);

  // פתיחת משפחה חדשה: כל מה שיש במכשיר עולה לשרת
  const createFamily = useCallback(async () => {
    const r = await fetch(dataUrl('/api/family'), { method: 'POST' });
    if (!r.ok) throw new Error('http ' + r.status);
    const { code: c } = (await r.json()) as { code: string };
    saved.current = { code: c, seq: 0, shadow: {} };
    persist();
    setCode(c);
    return c;
  }, []);

  // הצטרפות למשפחה קיימת: הרשימה שבמכשיר מתחלפת ברשימה של המשפחה
  const joinFamily = useCallback(async (raw: string) => {
    const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const r = await call(c, 0); // בודק שהקוד קיים
    pullOnly.current = true;
    saved.current = { code: c, seq: 0, shadow: {} };
    setData((d) => ({ ...d, items: [], staples: [], members: [], trips: [], cards: [], usual: {}, points: {}, homeStore: undefined, catOrder: undefined }));
    persist();
    setCode(c);
    return r.recs.length;
  }, [setData]);

  const leaveFamily = useCallback(() => {
    saved.current = null;
    AsyncStorage.removeItem(KEY).catch(() => {});
    setCode(null);
    setStatus('off');
  }, []);

  return { code, status, createFamily, joinFamily, leaveFamily, syncNow, loaded };
}

// ---- דיווחים מהסניפים: משותפים לכל המשתמשים, נמחקים אחרי שעתיים ----
export type SharedReport = { id: string; store: string; type: string; at: number };
export async function sendReport(r: { id: string; store: string; type: string }) {
  try { await fetch(dataUrl('/api/reports'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) }); } catch {}
}
export async function fetchReports(): Promise<SharedReport[] | null> {
  try {
    const r = await fetch(dataUrl('/api/reports'), { cache: 'no-store' });
    if (!r.ok) return null;
    return ((await r.json()) as { reports: SharedReport[] }).reports;
  } catch { return null; }
}
