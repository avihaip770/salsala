// מחיר של סניף מסוים, לא רק של הרשת.
// לכל סניף יש קובץ קטן (public/s/<רשת>/<סניף>.json) עם מה ששונה בו מהמחיר הנפוץ ברשת: מחיר אחר או מבצע אחר.
// האפליקציה טוענת רק את הקבצים של הסניפים הקרובים, ושומרת אותם בזיכרון עד העדכון הבא.
import { useEffect, useState } from 'react';
import type { Deal } from './prices';
import { dataUrl } from './config';

type Index = { updated: string; chains: Record<string, { slug: string; stores: string[] }> };
type Diff = { p: Record<string, number>; d: Record<string, [string, number, number, boolean] | 0> };

let index: Index | null = null;
const diffs = new Map<string, Diff | null>(); // "רשת|סניף" → הבדלים (null = נטען / אין קובץ)
let version = 0;
const listeners = new Set<() => void>();
const bump = () => { version++; listeners.forEach((f) => f()); };

async function loadIndex() {
  try {
    const r = await fetch(dataUrl('/stores.json'), { cache: 'no-cache' });
    if (!r.ok) return;
    const x: Index = await r.json();
    if (!index || x.updated !== index.updated) {
      index = x;
      diffs.clear(); // יצא עדכון: הקבצים של הסניפים ייטענו מחדש
      for (const [chain, sid] of active) if (has(chain, sid)) loadDiff(chain, sid);
      bump();
    }
  } catch {}
}

const has = (chain: string, sid: string) => !!index?.chains[chain]?.stores.includes(sid);

async function loadDiff(chain: string, sid: string) {
  const k = chain + '|' + sid;
  if (diffs.has(k)) return;
  diffs.set(k, null);
  try {
    const r = await fetch(dataUrl(`/s/${index!.chains[chain].slug}/${sid}.json`), { cache: 'no-cache' });
    if (r.ok) { diffs.set(k, await r.json()); bump(); }
  } catch {}
}

// הסניף הקרוב של כל רשת (לפי המיקום שנבחר): את המחירים שלו מציגים
const active = new Map<string, string>();
export function setNear(list: { chain: string; sid?: string }[]) {
  active.clear();
  for (const s of list) if (s.sid) active.set(s.chain, s.sid);
  if (!index) return;
  for (const s of list) if (s.sid && has(s.chain, s.sid)) loadDiff(s.chain, s.sid);
}
export const sidOf = (chain: string) => active.get(chain);

// האם יש לנו את המחירים של הסניף הזה בדיוק (ולא רק המחיר הנפוץ ברשת)
export const storeExact = (chain: string) => { const sid = active.get(chain); return !!sid && !!diffs.get(chain + '|' + sid); };

// המחיר והמבצע בסניף, אם הם שונים מהמחיר הנפוץ ברשת
export function storeAdjust(chain: string, key: string | undefined, price: number, deal?: Deal): { price: number; deal?: Deal } {
  const sid = active.get(chain);
  if (!sid || !key) return { price, deal };
  const d = diffs.get(chain + '|' + sid);
  if (!d) return { price, deal };
  const p = d.p[key] ?? price;
  const dd = d.d[key];
  return { price: p, deal: dd === undefined ? deal : dd === 0 ? undefined : [dd[0], dd[1], dd[2], dd[3], ''] };
}

let timer: ReturnType<typeof setInterval> | undefined;
export function useStorePrices(): number {
  const [, set] = useState(version);
  useEffect(() => {
    const f = () => set(version);
    listeners.add(f);
    if (!index) loadIndex();
    if (!timer) timer = setInterval(loadIndex, 10 * 60 * 1000);
    return () => { listeners.delete(f); };
  }, []);
  return version;
}
