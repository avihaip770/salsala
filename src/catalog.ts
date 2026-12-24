// הקטלוג המלא: כל המוצרים מכל הרשתות, עם מחירים ומבצעים מקבצי השקיפות.
// הקובץ public/catalog.json נבנה מחדש כל שעה (tools/build_prices.py), והאפליקציה טוענת אותו ברקע ובודקת שוב כל שעה.
import { useEffect, useState } from 'react';
import type { Deal } from './prices';
import { storeAdjust } from './storePrices';
import { dataUrl } from './config';
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';

type Raw = { updated: string; chains: string[]; deals: [string, number, number, boolean][]; items: [string, string, (0 | 1)?, string?][] };
type Prod = { name: string; norm: string; readonly by: Map<string, { price: number; deal?: Deal }>; weighted: boolean; key: string; chains: number };

let products: Prod[] = [];
let chainSet = new Set<string>();
// רשת שאין לנו ממנה אף מחיר (לא מפרסמת שקיפות) לא מוצגת בהשוואה. עד שהקטלוג נטען, לא מסננים.
export const hasPrices = (chain: string) => !products.length || chainSet.has(chain);
let updated = '';
let version = 0;
const listeners = new Set<() => void>();
const cache = new Map<string, Prod[]>();

// טקסט אחיד לחיפוש: בלי גרש, מרכאות, סימנים וסימני כיוון
// הכוכבית נשארת ("6*1.5" = שישייה), והנקודה נשארת רק בתוך מספר ("1.5")
export const norm = (s: string) =>
  ' ' + s.replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/(\D)\.|\.(\D)/g, '$1 $2').replace(/[׳'"״`,()\-–/+]/g, ' ').replace(/(\d)\s*%/g, '$1% ').replace(/\s+/g, ' ').trim().toLowerCase() + ' ';

function load(raw: Raw) {
  const deals = raw.deals.map((d) => [d[0], d[1], d[2], d[3], ''] as Deal);
  const chains = raw.chains;
  // המחירים של כל מוצר מפוענחים רק בפעם הראשונה שצריך אותם (בחיפוש עוברים רק על השמות), כדי שהטעינה בטלפון תהיה מהירה
  products = raw.items.map(([name, enc, w, code]) => {
    let by: Map<string, { price: number; deal?: Deal }> | undefined;
    return {
      name, norm: norm(name), weighted: !!w, key: code ?? 'N:' + name, chains: enc.split('|').length,
      get by() {
        if (!by) {
          by = new Map();
          for (const part of enc.split('|')) {
            const [c, p, d] = part.split(':');
            by.set(chains[+c], { price: +p, deal: d != null ? deals[+d] : undefined });
          }
        }
        return by;
      },
    };
  });
  chainSet = new Set(raw.chains);
  updated = raw.updated;
  cache.clear();
  version++;
  listeners.forEach((f) => f());
}

let loading = false;
// בטלפון: עותק של הקטלוג נשמר במכשיר, כדי שבפתיחה הבאה המחירים יופיעו מיד (גם בלי רשת), ורק עדכון יורד מהרשת
const saved = Platform.OS === 'web' ? null : new File(Paths.document, 'catalog.json');
export async function refreshCatalog() {
  if (loading) return;
  loading = true;
  try {
    if (!products.length && saved?.exists) {
      try { load(JSON.parse(await saved.text())); } catch {}
    }
    // קודם קובץ זעיר עם זמן העדכון; את הקטלוג המלא (כמה מגה) מורידים רק כשיש עדכון
    if (products.length) {
      const v = await fetch(dataUrl('/catalog-version.json'), { cache: 'no-cache' });
      if (v.ok && (await v.json()).updated === updated) return;
    }
    const r = await fetch(dataUrl('/catalog.json'), { cache: 'no-cache' });
    if (r.ok) {
      const text = await r.text();
      const raw: Raw = JSON.parse(text);
      if (raw.updated !== updated) {
        load(raw);
        saved?.write(text).catch(() => {});
      }
    }
  } catch {
    // בלי רשת: ממשיכים עם מה שכבר נטען
  } finally {
    loading = false;
  }
}

// מרענן את המחירים: בפתיחה, וכל 10 דקות בודק אם יצא עדכון חדש (העדכון עצמו יוצא כל שעה)
let timer: ReturnType<typeof setInterval> | undefined;
export function useCatalog(): number {
  const [, set] = useState(version);
  useEffect(() => {
    const f = () => set(version);
    listeners.add(f);
    if (!products.length) { refreshCatalog(); refreshDrops(); }
    if (!timer) timer = setInterval(() => { refreshCatalog(); refreshDrops(); }, 10 * 60 * 1000);
    return () => { listeners.delete(f); };
  }, []);
  return version;
}

export const catalogReady = () => products.length > 0;
export const catalogUpdated = () => updated;

// מילים שלא עוזרות לחיפוש
const STOP = new Set(['של', 'עם', 'את', 'גם', 'או', 'ו']);
// איך אותו דבר נכתב בקבצים של הרשתות
const SYN: Record<string, string[]> = {
  שישייה: ['שישי', '6*', '*6', '6 *', 'x6', '6x', 'מארז 6'], שישיה: ['שישי', '6*', '*6', '6 *', 'x6', '6x', 'מארז 6'],
  רביעייה: ['רביעי', '4*', '*4'], שלישייה: ['שלישי', '3*', '*3'], זוג: ['זוג', '2*', '*2'],
  קולה: ['קולה'], ליטר: ['ליטר', 'ל ', 'ל'], גרם: ['גרם', 'גר', 'ג'],
};
// מוצר "מיוחד" עדיף רק אם ביקשו אותו: מי שכתב "חלב" לא מתכוון לחלב בלי לקטוז
// ירק או פרי מעובד: מי שכתב "שום" מתכוון לשום טרי, לא לשום כתוש בצנצנת
const PROCESSED = /כתוש|טחון|גבישי|כבוש|קפוא|קונפי|מיובש|ממרח|רסק|מרק|תבלין|אבקה|חטיף|צ.יפס|מטוגן|קלוי|חומץ|שימור|קופסה|מגשית|מחית|פירה|סלט|רוטב|מיץ|ריבה|מוחמץ|ממולא|בבקבוק|בצנצנת/;
const SPECIAL = /נטול|עזים|כבשים|לקטוז|סויה|שקדים|שיבולת|אורגני|ללא גלוטן|דיאט|זירו|לייט|טבעוני|צמחוני|קפוא|מיני|מארז|בטעם|להקצפה|לקפה|וניל|תות|בננה|שוקו|מוקה|פרו|חלבון|ילדים|תינוק/;

// כל המוצרים שמתאימים לשם שהמשתמש כתב, מהמתאים ביותר: כל המילים מופיעות בשם (בתחילת מילה),
// עדיפות למוצר שנמכר בהרבה רשתות, לשם קצר וכללי, ולפרטים שהמשתמש ציין (גודל, אחוז, כמות)
export function findProducts(name: string, detail = '', produce = false): Prod[] {
  const key = name + '|' + detail + '|' + produce;
  const hit = cache.get(key);
  if (hit) return hit;
  const toks = norm(name).trim().split(' ').filter((t) => t.length > 1 && !STOP.has(t));
  if (!toks.length || !products.length) return [];
  const extra = norm(detail).trim().split(' ').filter((t) => t.length > 0 && t !== 'יח');
  const wanted = norm(name + ' ' + detail);
  const scored: [number, Prod][] = [];
  for (const p of products) {
    let ok = true;
    for (const t of toks) {
      // התאמה בתחילת מילה, כולל אות שימוש (ה/ו) לפני המילה, או צורה אחרת שבה הרשתות כותבות את אותו דבר
      const alts = SYN[t] ?? [t];
      if (!alts.some((a) => p.norm.includes(' ' + a) || p.norm.includes(' ה' + a) || p.norm.includes(' ו' + a) || (/[*x\d]/.test(a) && p.norm.includes(a)))) { ok = false; break; }
    }
    if (!ok) continue;
    let sc = p.chains * 3 - p.norm.length * 0.25;
    if (p.norm.startsWith(' ' + toks[0])) sc += 30; // "חלב..." ולא "עד חצות שוקולד חלב"
    for (const t of extra) {
      if (p.norm.includes(' ' + t) || p.norm.includes(t + ' ') || (t.length > 2 && p.norm.includes(t))) sc += 25;
      // ביקשו 2% ובמוצר כתוב 3%: זה לא המוצר
      else if (/^\d+(\.\d+)?%$/.test(t) && /\d%/.test(p.norm)) sc -= 60;
    }
    const sp = p.norm.match(SPECIAL);
    if (sp && !wanted.includes(sp[0])) sc -= 40;
    // פירות וירקות: המוצר הטרי (במשקל) ולא "שום כתוש" או "בצל מטוגן"
    if (produce) {
      sc += p.weighted ? 30 : -15;
      if (!p.norm.startsWith(' ' + toks[0])) sc -= 60; // "גבינה שום-שמיר" היא לא שום
      if (PROCESSED.test(p.norm) && !PROCESSED.test(wanted)) sc -= 80;
      if (/ (טרי|יבש|ארוז|בתפזורת) /.test(p.norm)) sc += 10;
    }
    scored.push([sc, p]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  const res = scored.slice(0, 60).map((x) => x[1]);
  cache.set(key, res);
  return res;
}

// מחיר המוצר ברשת: המוצר המתאים ביותר שהרשת מוכרת. מחיר רחוק מאוד ממה שיש בשאר הרשתות כנראה שייך למוצר אחר, ולכן לא נכנס
export function catalogPrice(name: string, detail: string, chain: string, produce = false): { price: number; deal?: Deal; product: string; same: boolean; weighted: boolean } | undefined {
  const list = findProducts(name, detail, produce);
  if (!list.length) return undefined;
  const top = list[0];
  const p = list.find((x) => x.by.has(chain));
  if (!p) return undefined;
  const v0 = p.by.get(chain)!;
  const v = storeAdjust(chain, p.key, v0.price, v0.deal); // המחיר בסניף הקרוב, אם הוא שונה מהמחיר הנפוץ ברשת
  const ref = [...top.by.values()].map((x) => x.price).sort((a, b) => a - b);
  const med = ref[Math.floor(ref.length / 2)];
  if (p !== top && (v.price > med * 2 || v.price < med * 0.5)) return undefined;
  return { price: v.price, deal: v.deal, product: p.name + (p.weighted ? ' (לק"ג)' : ''), same: p === top, weighted: p.weighted };
}

// ---- ירידות מחיר אמיתיות ומבצעים, למוצרים הקבועים של המשפחה ----
let drops: Record<string, [string, number, number]> = {};
let dropDays = 0;
export async function refreshDrops() {
  try {
    const r = await fetch(dataUrl('/drops.json'), { cache: 'no-cache' });
    if (r.ok) { const x = await r.json(); drops = x.drops ?? {}; dropDays = x.days ?? 0; version++; listeners.forEach((f) => f()); }
  } catch {}
}
// בסניפים הקרובים: מבצע פתוח לכולם עכשיו, או ירידה במחיר הרגיל לעומת לפני שבוע. בלי נתון אמיתי, אין התראה.
export function dropFor(name: string, chains: string[]): { store: string; was: number; now: number; kind: 'deal' | 'drop'; days: number } | null {
  const p = findProducts(name)[0];
  if (!p) return null;
  let best: { store: string; was: number; now: number; kind: 'deal' | 'drop'; days: number } | null = null;
  for (const ch of chains) {
    const v = p.by.get(ch);
    if (!v) continue;
    const s = storeAdjust(ch, p.key, v.price, v.deal);
    if (s.deal && !s.deal[3] && s.deal[2] <= 1 && s.deal[1] < s.price * 0.97) {
      if (!best || s.deal[1] / s.price < best.now / best.was) best = { store: ch, was: s.price, now: s.deal[1], kind: 'deal', days: 0 };
    }
  }
  const d = drops[p.key];
  if (d && chains.includes(d[0]) && (!best || d[2] / d[1] < best.now / best.was)) best = { store: d[0], was: d[1], now: d[2], kind: 'drop', days: dropDays };
  return best;
}
