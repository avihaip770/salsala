// הקטלוג המלא: כל המוצרים מכל הרשתות, עם מחירים ומבצעים מקבצי השקיפות.
// הקובץ public/catalog.json נבנה מחדש כל שעה (tools/build_prices.py), והאפליקציה טוענת אותו ברקע ובודקת שוב כל שעה.
import { useEffect, useState } from 'react';
import type { Deal } from './prices';
import { storeAdjust } from './storePrices';
import { dataUrl } from './config';
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';

type Raw = { updated: string; chains: string[]; deals: [string, number, number, boolean][]; items: [string, string, (0 | 1)?, string?, number?][]; makers?: string[] };
export type Prod = { name: string; norm: string; readonly by: Map<string, { price: number; deal?: Deal }>; weighted: boolean; key: string; chains: number; maker?: string };

let products: Prod[] = [];
let byKey = new Map<string, Prod>();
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
  const makers = raw.makers ?? [];
  products = raw.items.map(([name, enc, w, code, mk]) => {
    let by: Map<string, { price: number; deal?: Deal }> | undefined;
    return {
      name, norm: norm(name), weighted: !!w, key: code ?? 'N:' + name, chains: enc.split('|').length, maker: mk != null ? makers[mk] : undefined,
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
  byKey = new Map(products.map((p) => [p.key, p]));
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
const SPECIAL = /צומח|צמחי|נטול|עזים|כבשים|לקטוז|סויה|שקדים|שיבולת|אורגני|ללא גלוטן|דיאט|זירו|לייט|טבעוני|צמחוני|קפוא|מיני|מארז|בטעם|להקצפה|לקפה|וניל|תות|בננה|שוקו|מוקה|פרו|חלבון|ילדים|תינוק/;

// כל המוצרים שמתאימים לשם שהמשתמש כתב, מהמתאים ביותר: כל המילים מופיעות בשם (בתחילת מילה),
// עדיפות למוצר שנמכר בהרבה רשתות, לשם קצר וכללי, ולפרטים שהמשתמש ציין (גודל, אחוז, כמות)
const scores = new Map<Prod[], number[]>();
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
  scores.set(res, scored.slice(0, 60).map((x) => x[0]));
  return res;
}

export const productByKey = (key: string) => byKey.get(key);

// ---- בדיקת שם: האם יש מוצר כזה, ואם לא, מה דומה לו ----
// מילון של כל המילים בשמות המוצרים (נבנה בפעם הראשונה שצריך אותו)
let words: Map<string, number> | null = null;
let wordsVer = -1;
function wordIndex() {
  if (words && wordsVer === version) return words;
  words = new Map();
  for (const p of products) for (const w of p.norm.trim().split(' ')) if (w.length > 1 && !/\d/.test(w)) words.set(w, (words.get(w) ?? 0) + 1);
  wordsVer = version;
  return words;
}
// מרחק עריכה (כמה אותיות צריך לשנות), עם עצירה מוקדמת
function dist(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
const PREFIX = /^[הו]/;
// known: יש מוצר כזה (או שהקטלוג עוד לא נטען, ואז לא בודקים). suggestions: שמות דומים שיש להם מוצרים
export function checkName(name: string): { known: boolean; suggestions: string[] } {
  if (!products.length) return { known: true, suggestions: [] };
  if (findProducts(name).length) return { known: true, suggestions: [] };
  const W = wordIndex();
  const toks = norm(name).trim().split(' ').filter(Boolean);
  const out: [number, string][] = [];
  toks.forEach((t, i) => {
    if (t.length < 2 || /\d/.test(t) || W.has(t) || (PREFIX.test(t) && W.has(t.slice(1)))) return;
    const max = t.length >= 6 ? 2 : 1;
    for (const [w, n] of W) {
      if (n < 3) continue;
      if (/^[בוהלמש]/.test(w) && (W.get(w.slice(1)) ?? 0) > n) continue; // "בשוקולד" כשיש "שוקולד" נפוץ יותר
      if (t.startsWith(w) && w.length < t.length - 1) continue; // "שוקול" הוא רק חלק ממה שכתבו
      const d = dist(t, w, max);
      if (d > max) continue;
      const cand = toks.map((x, k) => (k === i ? w : x)).join(' ');
      out.push([d * 1000 - Math.log(n) * 50, cand]);
    }
  });
  out.sort((a, b) => a[0] - b[0]);
  const seen = new Set<string>();
  const suggestions: string[] = [];
  for (const [, c] of out) {
    if (seen.has(c)) continue;
    seen.add(c);
    if (findProducts(c).length) suggestions.push(c);
    if (suggestions.length >= 4) break;
  }
  return { known: false, suggestions };
}
export const makerOf = (key?: string) => (key ? byKey.get(key)?.maker : undefined);

// גודל האריזה מתוך השם, ביחידה אחידה (גרם או מ"ל): "קטשופ 750 גרם" = 750, "שישיית מים 6*1.5 ליטר" = 9000
export function sizeOf(name: string): { q: number; u: 'g' | 'ml' } | undefined {
  const t = name.replace(/[\u200e\u200f]/g, '');
  const m = t.match(/(?:(\d+)\s*[*xX×]\s*)?(\d+(?:\.\d+)?)\s*(ק[״"']?ג|קג|קילו|גרם|גר[׳']?|ג[׳']?|מ[״"']?ל|מל|ליטר|ל[׳']?)(?![א-ת])/);
  if (!m) return undefined;
  const n = (m[1] ? +m[1] : 1) * +m[2];
  const u = m[3];
  if (/^ק/.test(u)) return { q: n * 1000, u: 'g' };
  if (/^ג/.test(u)) return { q: n, u: 'g' };
  if (/^מ/.test(u)) return { q: n, u: 'ml' };
  return { q: n * 1000, u: 'ml' }; // ליטר
}

// המילים שמגדירות מה המוצר: בלי גודל, בלי אריזה ובלי שם החברה. "קטשופ היינץ 700 גרם" = [קטשופ]
const FILLER = new Set(['בקבוק', 'בבקבוק', 'קרטון', 'בקרטון', 'שקית', 'בשקית', 'פחית', 'בפחית', 'מארז', 'צנצנת', 'בצנצנת', 'קופסה', 'קופסא', 'אריזה', 'ארוז', 'טרי', 'טריה', 'קלאסי', 'קלאסית', 'מקורי', 'מקורית', 'משפחתי', 'משפחתית', 'חדש', 'חדשה', 'גדול', 'גדולה', 'קטן', 'קטנה', 'ליטר', 'גרם', 'גר', 'קג', 'מל', 'יח', 'יחידות', 'של', 'עם', 'ב', 'ל', 'ו', 'ה', 'x', 'מבצע', 'ישראלי', 'ישראלית', 'כשר', 'כשרה', 'מהדרין']);
// "דובדבן200ג" = "דובדבן 200 ג": מפרידים מספרים מאותיות
const split = (t: string) => t.replace(/(\d)([א-תa-z])/g, '$1 $2').replace(/([א-תa-z])(\d)/g, '$1 $2').replace(/\s+/g, ' ');
function coreWords(p: Prod, extraMaker?: string): string[] {
  const mk = norm((p.maker ?? '') + ' ' + (extraMaker ?? '')).trim().split(' ').filter((w) => w.length > 1);
  return split(p.norm).trim().split(' ').filter((w) => w.length > 1 && !/\d/.test(w) && !FILLER.has(w) && !mk.some((m) => w.includes(m) || m.includes(w)));
}
// האם המוצר הזה הוא "אותו דבר" כמו המוצר המוביל, רק של חברה אחרת: כל המילים המהותיות שלו מופיעות (במוצר ארוך: חסרה לכל היותר רבע)
function sameKind(top: Prod, c: Prod): boolean {
  if (c === top) return true;
  const have = split(c.norm);
  const topN = split(top.norm);
  // המילה הראשונה של המוצר צריכה להופיע במוצר המקורי: "עוגיות חמאה" הן לא חמאה, "סלט שום" הוא לא שום כתוש
  const first = have.trim().split(' ')[0];
  if (!first || !topN.includes(' ' + first + ' ')) return false;
  // "נאגטס מן הצומח" הוא לא נאגטס עוף, "חלב סויה" הוא לא חלב
  const sp = have.match(SPECIAL);
  if (sp && !topN.includes(sp[0])) return false;
  const need = coreWords(top, c.maker);
  if (!need.length) return true;
  const missing = need.filter((w) => !have.includes(' ' + w) && !have.includes(' ה' + w) && !have.includes(' ו' + w)).length;
  return missing <= Math.floor(need.length / 4);
}

// האפשרויות לבחירה כשמוסיפים מוצר: מוצרים שונים (חברות וגדלים) שמתאימים לשם, מהנפוץ
const optCache = new Map<string, Prod[]>();
export function productOptions(name: string, detail = '', produce = false, max = 12): Prod[] {
  if (produce) return [];
  const ck = name + '|' + detail + '|' + max + '|' + version;
  const hit = optCache.get(ck);
  if (hit) return hit;
  const r = productOptions0(name, detail, max);
  if (optCache.size > 500) optCache.clear();
  optCache.set(ck, r);
  return r;
}
function productOptions0(name: string, detail: string, max: number): Prod[] {
  const produce = false;
  const list = findProducts(name, detail, produce);
  const sc = scores.get(list) ?? [];
  if (!list.length) return [];
  const out: Prod[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < list.length && out.length < max; i++) {
    const p = list[i];
    if (p.weighted || !p.maker || (sc[i] ?? 0) < (sc[0] ?? 0) - 60) continue;
    const k = p.norm;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  // שווה לשאול רק אם יש לפחות שתי חברות שונות
  return new Set(out.map((p) => p.maker)).size >= 2 ? out : [];
}

// מחיר המוצר ברשת: המוצר המתאים ביותר שהרשת מוכרת. מחיר רחוק מאוד ממה שיש בשאר הרשתות כנראה שייך למוצר אחר, ולכן לא נכנס
// code: מוצר מסוים שהמשפחה בחרה (ברקוד), ואז המחיר הוא רק של המוצר הזה בדיוק.
// בלי code ("לא משנה לי"): בכל רשת המוצר הזול ביותר מאותו סוג ובגודל דומה, לפי מחיר ל-100 גרם או מ"ל
export function catalogPrice(name: string, detail: string, chain: string, produce = false, code?: string): { price: number; deal?: Deal; product: string; same: boolean; weighted: boolean } | undefined {
  const label = (p: Prod) => p.name + (p.weighted ? ' (לק"ג)' : '') + (p.maker ? ' · ' + p.maker : '');
  if (code) {
    const p = byKey.get(code);
    const v0 = p?.by.get(chain);
    if (!p || !v0) return undefined;
    const v = storeAdjust(chain, p.key, v0.price, v0.deal);
    return { price: v.price, deal: v.deal, product: label(p), same: true, weighted: p.weighted };
  }
  const list = findProducts(name, detail, produce);
  if (!list.length) return undefined;
  const top = list[0];
  // רשת שלא מוכרת את המוצר המוביל: המוצר הקרוב ביותר שהיא מוכרת, רק אם הוא מאותו סוג (אחרת: אין מחיר, ולא מחיר של משהו אחר)
  let p = list.find((x) => x.by.has(chain) && sameKind(top, x));
  if (!p) return undefined;
  const ts = !produce && !top.weighted ? sizeOf(top.name) : undefined;
  if (ts) {
    const sc = scores.get(list) ?? [];
    const pct = top.norm.match(/\d+(\.\d+)?%/)?.[0];
    let best: { p: Prod; per: number } | undefined;
    for (let i = 0; i < Math.min(list.length, 20); i++) {
      const c = list[i];
      if (c.weighted || (sc[i] ?? 0) < (sc[0] ?? 0) - 45) continue;
      const v = c.by.get(chain);
      const s = sizeOf(c.name);
      if (!v || !s || s.u !== ts.u || s.q < ts.q * 0.6 || s.q > ts.q * 1.67) continue;
      if (pct && !c.norm.includes(pct)) continue;
      if (!sameKind(top, c)) continue; // רוטב פטריות הוא לא רוטב צלי, גם אם הוא באותו גודל
      const per = storeAdjust(chain, c.key, v.price, v.deal).price / s.q;
      if (!best || per < best.per) best = { p: c, per };
    }
    if (best) p = best.p;
  }
  const v0 = p.by.get(chain)!;
  const v = storeAdjust(chain, p.key, v0.price, v0.deal); // המחיר בסניף הקרוב, אם הוא שונה מהמחיר הנפוץ ברשת
  const ref = [...top.by.values()].map((x) => x.price).sort((a, b) => a - b);
  const med = ref[Math.floor(ref.length / 2)];
  if (p !== top && (v.price > med * 2 || v.price < med * 0.5)) return undefined;
  return { price: v.price, deal: v.deal, product: label(p), same: p === top, weighted: p.weighted };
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
