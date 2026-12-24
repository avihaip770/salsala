import { Loc, Near, chainByName, fmtKm } from './geo';
import { Deal, PRICES_UPDATED, REAL_KEYS, REAL_PRICES, REAL_WEIGHTED } from './prices';
import { BASKET_NOT, BASKET_WORDS } from './basket';
import { catalogPrice, catalogUpdated, findProducts } from './catalog';
import { setNear, storeAdjust, storeExact } from './storePrices';
// נתוני האפליקציה: קטגוריות, אווטרים, מחירים לדוגמה ומצב התחלתי.

import type { CatKey } from './taxonomy';
export type { CatKey } from './taxonomy';
export { CATS, CAT_EMOJI, CAT_ORDER, categorize, emojiFor, fullOrder } from './taxonomy';
import { CAT_EMOJI, categorize, knownWord } from './taxonomy';

export type Item = {
  id: string;
  name: string;
  qty: number;
  by: string; // מזהה בן משפחה
  done: boolean;
  photo?: string;
  cat?: CatKey; // קטגוריה שנבחרה ידנית (מתוך התיקייה)
  detail?: string; // גרסה: למשל "L · 12"
  addedAt: number;
};

export type Staple = { id: string; name: string; photo?: string; detail?: string; alert?: boolean };

export type Member = { id: string; name: string; avatar: string; photo?: string; colors?: AvatarColors };

export type AppData = {
  items: Item[];
  staples: Staple[];
  members: Member[];
  me: string;
  familyName: string;
  reports: Report[];
  lastDetail: Record<string, string[]>; // הבחירה האחרונה לכל סוג מוצר
  points: Record<string, number>; // נקודות על דיווחים, לכל בן משפחה
  homeStore?: string; // איפה המשפחה קונה בדרך כלל: נקודת ההשוואה לחיסכון
  usual: Record<string, string>; // "מה שאנחנו בדרך כלל קונים": הפרטים או המותג האחרונים לכל מוצר
  trips: Trip[]; // היסטוריית קניות וחיסכון
  taxo?: number; // גרסת המחלקות (2 = 15 מחלקות כמו בסופר)
  catOrder?: CatKey[]; // סדר התיקיות לפי המעברים בסופר של המשפחה
  cards: ClubCard[]; // כרטיסי מועדון
  loc?: Loc; // מאיפה משווים: המיקום שלי או עיר שנבחרה
  radius?: number; // עד כמה ק"מ מוכנים לנסוע
  myCompare?: string[]; // הרשתות שבחרתי להשוות ביניהן (השוואה שלי)
};

export type ClubCard = { id: string; store: string; number: string };

// קנייה שהסתיימה: כמה עלה בערך, ולעומת מה חסכו
export type Trip = { id: string; at: number; store: string; count: number; total: number; baseline: number; baseLabel: string; saved: number };

// דיווח מהסניף ("Waze של הסופרים")
export type ReportType = 'busy' | 'parking' | 'lines' | 'quiet' | 'empty' | 'dealover';
export type Report = { id: string; store: string; type: ReportType; at: number; by: string };
export const REPORTS: Record<ReportType, { label: string; emoji: string; good?: boolean }> = {
  busy: { label: 'עומס', emoji: '🚗' },
  parking: { label: 'אין חנייה', emoji: '🅿️' },
  lines: { label: 'תורים ארוכים', emoji: '⏱️' },
  quiet: { label: 'שקט עכשיו', emoji: '✅', good: true },
  empty: { label: 'מדפים ריקים', emoji: '📦' },
  dealover: { label: 'המבצע נגמר', emoji: '🏷️' },
};
export const REPORT_ORDER: ReportType[] = ['busy', 'quiet', 'parking', 'lines', 'empty', 'dealover'];
export const REPORT_TTL = 2 * 60 * 60 * 1000; // דיווח נמחק אחרי שעתיים

// ---- נקודות על דיווחים (בהשראת GasBuddy) ----
export const PTS = { report: 10, firstToday: 20, weekly: 50 };
export const WEEKLY_GOAL = 3;
const DUP_WINDOW = 30 * 60000; // אותו דיווח על אותו סניף: פעם בחצי שעה
const dayStart = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const weekStart = (t: number) => { const d = new Date(dayStart(t)); d.setDate(d.getDate() - d.getDay()); return d.getTime(); };
export const weeklyCount = (reports: Report[], me: string, now: number) => reports.filter((r) => r.by === me && r.at >= weekStart(now)).length;

export type Award = { dup: true } | { dup: false; pts: number; why: string[] };
export function reportAward(reports: Report[], me: string, store: string, type: ReportType, now: number): Award {
  const mine = reports.filter((r) => r.by === me);
  if (mine.some((r) => r.store === store && r.type === type && now - r.at < DUP_WINDOW)) return { dup: true };
  let pts = PTS.report;
  const why = [`${PTS.report} על הדיווח`];
  if (!mine.some((r) => r.at >= dayStart(now))) { pts += PTS.firstToday; why.push(`${PTS.firstToday} בונוס ראשון היום`); }
  if (weeklyCount(reports, me, now) === WEEKLY_GOAL - 1) { pts += PTS.weekly; why.push(`${PTS.weekly} על האתגר השבועי`); }
  return { dup: false, pts, why };
}

export const LEVELS: { min: number; name: string; emoji: string; grad: [string, string, string]; ink: string; accent: string }[] = [
  { min: 0, name: 'נחושת', emoji: '🥉', grad: ['#d08a5c', '#b0643a', '#7c3f1f'], ink: '#ffffff', accent: '#a0522d' },
  { min: 100, name: 'כסף', emoji: '🥈', grad: ['#eef2f5', '#c3ccd4', '#8e9aa6'], ink: '#1f2a33', accent: '#64748b' },
  { min: 300, name: 'זהב', emoji: '🥇', grad: ['#fde68a', '#f2c94c', '#c9971c'], ink: '#3d2a00', accent: '#b8860b' },
];
export function levelOf(p: number) {
  const i = LEVELS.reduce((a, l, k) => (p >= l.min ? k : a), 0);
  const next = LEVELS[i + 1];
  return { cur: LEVELS[i], next, progress: next ? (p - LEVELS[i].min) / (next.min - LEVELS[i].min) : 1 };
}

export const catOf = (x: { name: string; cat?: CatKey }): CatKey => x.cat ?? categorize(x.name);

// האווטרים עצמם (אנשים, חיות וצבעים) נמצאים ב-avatars.ts
export { AVATARS, AVATAR_CREDIT } from './avatars';
import type { AvatarColors } from './avatars';

// מחירים לדוגמה (₪) – יוחלפו בנתוני הרשתות האמיתיים
const PRICES: Record<string, number> = {
  'חלב 3%': 6.9, 'גבינה צהובה': 24.9, 'מלפפונים': 2.4, 'עגבניות': 2.9, 'חזה עוף': 39.9,
  'לחם מחיטה מלאה': 13.5, 'אורז': 9.9, 'אבקת כביסה': 34.9, 'מיץ תפוזים': 14.9, 'פסטה': 5.9,
  'ביצים': 13.9, 'בננות': 7.9, 'שמן זית': 32.9, 'נייר טואלט': 29.9, 'קוטג׳': 6.5,
};

export function basePrice(name: string): number {
  if (PRICES[name] != null) return PRICES[name];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return 5 + (h % 26) + 0.9;
}

// ---- השוואה בין הרשתות הקרובות (הרשתות והסניפים: geo.ts) ----
export type StoreResult = { name: string; dist: string; km: number; city: string; deal: string; total: number; approx: boolean; missing: number; deals: number; exact: boolean; branch?: string };

// ---- מחירים אמיתיים מקבצי השקיפות (prices.ts, מתעדכן כל שעה) ----
// מוצר ברשימה ← פריט ב"סל הבסיס" לפי המילים שבשם. מוצר שלא בסל מקבל הערכה.
const BASKET_MATCH: [string, RegExp, RegExp | null][] = Object.entries(BASKET_WORDS).map(([k, w]) => [k, new RegExp(w), BASKET_NOT[k] ? new RegExp(BASKET_NOT[k]) : null]);
// "קולה זירו שישייה" הוא לא "קוקה קולה 1.5 ליטר": אם בשם או בפרטים יש מילה שפוסלת, אין התאמה (ואין מחיר מומצא)
export function basketOf(name: string, detail = ''): string | undefined {
  const t = name.trim(), all = (t + ' ' + detail).trim();
  if (REAL_PRICES[t] && !detail) return t;
  const m = BASKET_MATCH.find(([, re]) => re.test(t));
  if (!m || (m[2] && m[2].test(all))) return undefined;
  // מילה נוספת שאין בפריט ("פלפל אדום" מול "פלפל"): זה מוצר מסוים יותר, מחפשים אותו בקטלוג המלא
  const keyWords = m[0].split(/\s+/).map((w) => w.replace(/^[הו]/, ''));
  const extra = t.split(/\s+/).filter((w) => w.length > 1 && !keyWords.some((k) => k.startsWith(w.replace(/^[הו]/, '').slice(0, 3))));
  if (extra.length) return undefined;
  return m[0];
}

// ---- מוצרים במשקל: הכמות ברשימה היא יחידות ("4 מלפפונים"), המחיר בקבצים הוא לק"ג ----
// משקל ממוצע של יחידה אחת (ק"ג). אם המשתמש כתב משקל ("2 ק"ג", "500 גרם"), משתמשים בו.
const UNIT_KG: [RegExp, number][] = [
  [/אבטיח/, 5], [/מלון|מלונ/, 1.5], [/כרוב|כרובית|דלעת|אננס/, 1.2], [/עוף שלם/, 1.8], [/חזה|כרעיים|שוקיים|פרגיות|כנפיים|עוף|הודו/, 1],
  [/טחון|בשר|סטייק|אנטריקוט|צלעות|סלמון|דג|פילה/, 0.5], [/ברוקולי|חסה|סלרי/, 0.5], [/בטטה|חציל|מנגו|פומלה|אשכולית/, 0.35],
  [/אבוקדו|תפוח אדמה|תפוחי אדמה|תפו"א|פלפל|קישוא|תפוז|רימון|רימונ|אגס/, 0.2], [/תפוח|עגבני|מלפפון|מלפפונ|בצל|בננ|קלמנטינ|אפרסק|נקטרינ|קולרבי/, 0.15],
  [/לימון|לימונ|גזר|קיווי|שזיף|שזיפ|תאנ/, 0.1], [/שום/, 0.06], [/ענב|תות|דובדבן|שרי|פטריות/, 0.5],
];
export function kgOf(x: { name: string; detail?: string }): number {
  const d = x.detail ?? '';
  const kg = d.match(/(\d+(?:\.\d+)?)\s*ק"ג/);
  if (kg) return +kg[1];
  const g = d.match(/(\d+)\s*גרם/);
  if (g) return +g[1] / 1000;
  return UNIT_KG.find(([re]) => re.test(x.name))?.[1] ?? 0.25;
}
const fmtKg = (k: number) => (k < 1 ? `כ-${Math.round(k * 1000 / 50) * 50} גרם` : `כ-${+k.toFixed(1)} ק"ג`);
const avgReal = (b: string) => { const v = Object.values(REAL_PRICES[b] ?? {}).map((x) => x[0]); return v.length ? v.reduce((a, c) => a + c, 0) / v.length : 0; };

// מחיר ליחידה ברשת: מחיר אמיתי (כולל מבצע פתוח לכולם, אם קונים מספיק יחידות), אחרת הערכה
export function priceAt(x: { name: string; qty: number; cat?: CatKey; detail?: string }, chain: string): { unit: number; real: boolean; deal?: Deal; product?: string } {
  const b = basketOf(x.name, x.detail);
  const r = b ? REAL_PRICES[b]?.[chain] : undefined;
  if (r) {
    const s = storeAdjust(chain, REAL_KEYS[b!]?.[chain], r[0], r[2]); // המחיר בסניף הקרוב
    const d = s.deal;
    const useDeal = d && !d[3] && x.qty >= d[2];
    if (REAL_WEIGHTED[b!]?.includes(chain)) {
      const kg = kgOf(x);
      return { unit: (useDeal ? d![1] : s.price) * kg, real: true, deal: d, product: `${r[1]} (₪${s.price.toFixed(2)} לק"ג, ${fmtKg(kg * x.qty)})` };
    }
    return { unit: useDeal ? d![1] : s.price, real: true, deal: d, product: r[1] };
  }
  // לא בסל הבסיס: מחפשים בקטלוג המלא (כל המוצרים מכל הרשתות)
  if (!b) {
    const c = catalogPrice(x.name, x.detail ?? '', chain, catOf(x) === 'produce');
    if (c) {
      const d = c.deal;
      const useDeal = d && !d[3] && x.qty >= d[2];
      if (c.weighted) {
        const kg = kgOf(x);
        return { unit: (useDeal ? d![1] : c.price) * kg, real: true, deal: d, product: `${c.product.replace(' (לק"ג)', '')} (₪${c.price.toFixed(2)} לק"ג, ${fmtKg(kg * x.qty)})` };
      }
      return { unit: useDeal ? d![1] : c.price, real: true, deal: d, product: c.product };
    }
  }
  // אין מחיר אמיתי ברשת הזאת: מחיר ניטרלי, זהה בכל הרשתות, כדי שלא ישפיע על הדירוג (ולא ממציאים הבדלים)
  const avg = b ? avgReal(b) * ((REAL_WEIGHTED[b]?.length ?? 0) * 2 > Object.keys(REAL_PRICES[b] ?? {}).length ? kgOf(x) : 1) : refPrice(x, catOf(x) === 'produce');
  return { unit: avg || basePrice(x.name), real: false };
}

// מחיר ייחוס של מוצר מהקטלוג (חציון בין הרשתות), לשימוש ניטרלי ברשת שאין לה אותו
function refPrice(x: { name: string; detail?: string }, produce: boolean): number {
  const top = findProducts(x.name, x.detail ?? '', produce)[0];
  if (!top) return 0;
  const v = [...top.by.values()].map((y) => y.price).sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)] * (top.weighted ? kgOf(x) : 1);
}

// מחיר רשימת מוצרים ברשת מסוימת
export function totalAt(items: Item[], storeName: string) {
  return items.reduce((t, x) => t + priceAt(x, storeName).unit * x.qty, 0);
}

// "המחירים עודכנו לפני X" לפי זמן ההורדה האחרונה מקבצי הרשתות
export function pricesAge(now = Date.now()): string {
  const m = Math.max(0, Math.round((now - new Date(catalogUpdated() || PRICES_UPDATED).getTime()) / 60000));
  if (m < 2) return 'עכשיו';
  if (m < 60) return `לפני ${m} דקות`;
  const h = Math.round(m / 60);
  return h === 1 ? 'לפני שעה' : h < 24 ? `לפני ${h} שעות` : `לפני ${Math.round(h / 24)} ימים`;
}

export function compare(items: Item[], near: Near[]): StoreResult[] {
  setNear(near); // המחירים של הסניף הקרוב בכל רשת (נטענים ברקע; כשמגיעים, ההשוואה מתחשבת מחדש)
  const left = items.filter((x) => !x.done);
  return near
    .map((n) => ({
      name: n.chain,
      km: n.km,
      city: n.city,
      dist: fmtKm(n.km),
      deal: chainByName(n.chain)?.deal ?? '',
      exact: storeExact(n.chain),
      branch: n.branch,
      total: totalAt(left, n.chain),
      approx: left.some((x) => catOf(x) === 'produce' || !priceAt(x, n.chain).real),
      missing: left.filter((x) => !priceAt(x, n.chain).real).length, // כמה מוצרים בלי מחיר אמיתי ברשת הזאת
      deals: left.filter((x) => { const p = priceAt(x, n.chain); return !!p.deal && !p.deal[3] && x.qty >= p.deal[2]; }).length, // כמה במבצע
    }))
    // רשת בלי אף מחיר אמיתי לסל הזה: בסוף הרשימה, בלי סכום (אי אפשר להשוות אותה באמת)
    .sort((a, b) => Number(a.missing === left.length) - Number(b.missing === left.length) || a.total - b.total);
}

// פירוט הסל ברשת אחת: מה המוצר בפועל, כמה הוא עולה, ואם יש מבצע
export type Line = { id: string; name: string; qty: number; product?: string; unit: number; real: boolean; deal?: Deal; dealOn: boolean };
export function breakdown(items: Item[], chain: string): Line[] {
  return items.filter((x) => !x.done).map((x) => {
    const p = priceAt(x, chain);
    return { id: x.id, name: x.name, qty: x.qty, product: p.product, unit: p.unit, real: p.real, deal: p.deal, dealOn: !!p.deal && !p.deal[3] && x.qty >= p.deal[2] };
  });
}
export const noPrices = (r: StoreResult, items: Item[]) => r.missing > 0 && r.missing === items.filter((x) => !x.done).length;

// כמה חוסכים בסל הנוכחי ברשת הכי משתלמת: לעומת הרשת הקבועה של המשפחה, ואם אין, לעומת הממוצע באזור.
// אף פעם לא לעומת הרשת היקרה ביותר, כדי לא לנפח (אותו כלל כמו בחיסכון אחרי קנייה).
export function heroSaving(res: StoreResult[], homeStore?: string): { amount: number; label: string } {
  if (!res.length) return { amount: 0, label: '' };
  const best = res[0];
  const home = homeStore ? res.find((r) => r.name === homeStore) : undefined;
  if (home && home.name === best.name) return { amount: 0, label: 'הרשת הקבועה שלכם היא הכי משתלמת 👌' };
  const base = home ? home.total : res.reduce((t, r) => t + r.total, 0) / res.length;
  const amount = Math.max(0, Math.round(base - best.total));
  return { amount, label: home ? `לעומת ${home.name}, שבה אתם קונים בדרך כלל` : 'לעומת המחיר הממוצע באזור' };
}

// חישוב החיסכון של קנייה: לעומת הרשת הקבועה של המשפחה, ואם אין, לעומת ממוצע הרשתות
export function tripSaving(items: Item[], storeName: string, homeStore?: string, chains: string[] = []) {
  const total = totalAt(items, storeName);
  const useHome = !!homeStore && homeStore !== storeName;
  const pool = chains.length ? chains : [storeName];
  const baseline = useHome ? totalAt(items, homeStore!) : pool.reduce((t, c) => t + totalAt(items, c), 0) / pool.length;
  const baseLabel = useHome ? `לעומת ${homeStore}, שבה אתם קונים בדרך כלל` : homeStore === storeName ? 'קניתם ברשת הקבועה שלכם' : `לעומת המחיר הממוצע ב-${pool.length} הרשתות באזור`;
  const saved = homeStore === storeName ? 0 : Math.max(0, Math.round(baseline - total));
  return { total: Math.round(total), baseline: Math.round(baseline), baseLabel, saved };
}

export const monthSaved = (trips: Trip[], now = Date.now()) => {
  const n = new Date(now);
  return trips.filter((t) => { const d = new Date(t.at); return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth(); }).reduce((a, t) => a + t.saved, 0);
};

// הזמנת משלוח: האתר הרשמי של הרשת להזמנה עד הבית (רק רשתות שיש להן אתר הזמנות שבדקנו שעובד)
const SHUF = 'https://www.shufersal.co.il/online/he/';
export const DELIVERY: Record<string, string> = {
  'שופרסל דיל': SHUF, 'שופרסל שלי': SHUF, 'שופרסל אקספרס': SHUF, 'יש': SHUF, 'יש חסד': SHUF,
  'רמי לוי': 'https://www.rami-levy.co.il/he', 'יוחננוף': 'https://yochananof.co.il/', 'ויקטורי': 'https://www.victoryonline.co.il/',
  'קרפור': 'https://www.carrefour.co.il/', 'טיב טעם': 'https://www.tivtaam.co.il/', 'חצי חינם': 'https://shop.hazi-hinam.co.il/',
  'וולט מרקט': 'https://wolt.com/he/isr', 'פרשמרקט': 'https://www.freshmarket.co.il/', 'קשת טעמים': 'https://www.keshet-teamim.co.il/',
};

export const wazeUrl = (q: string) => 'https://waze.com/ul?q=' + encodeURIComponent(q) + '&navigate=yes';
export const mapsUrl = (q: string) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

const now = Date.now();
const it = (id: string, name: string, qty: number, by: string, done = false): Item => ({ id, name, qty, by, done, addedAt: now });

export const SEED: AppData = {
  familyName: 'משפחת כהן',
  me: 'm1',
  members: [
    { id: 'm1', name: 'אמא', avatar: 'adventurer:Noa' },
    { id: 'm2', name: 'אבא', avatar: 'adventurer:Dan' },
    { id: 'm3', name: 'נועה', avatar: 'adventurer:Shira' },
    { id: 'm4', name: 'שירה', avatar: 'adventurer:Tamar' },
  ],
  items: [
    it('1', 'חלב 3%', 2, 'm1'), it('2', 'גבינה צהובה', 1, 'm3'), it('3', 'עגבניות', 6, 'm2', true),
    it('4', 'מלפפונים', 4, 'm1'), it('5', 'חזה עוף', 1, 'm2'), it('6', 'לחם מחיטה מלאה', 1, 'm4'),
    it('7', 'פסטה', 2, 'm3', true), it('8', 'אורז', 1, 'm1'), it('9', 'אבקת כביסה', 1, 'm2'), it('10', 'מיץ תפוזים', 1, 'm4'),
  ],
  reports: [],
  lastDetail: {},
  trips: [],
  usual: {},
  cards: [],
  points: { m2: 140, m3: 60, m4: 20 }, // נקודות לדוגמה, כדי שתהיה טבלה
  staples: [
    { id: 's1', name: 'ביצים', alert: true }, { id: 's2', name: 'בננות' }, { id: 's3', name: 'שמן זית' },
    { id: 's4', name: 'נייר טואלט', alert: true }, { id: 's5', name: 'קוטג׳' }, { id: 's6', name: 'חלב 3%' },
  ],
};

export const uid = () => Math.random().toString(36).slice(2, 10);

// ---- גרסאות של מוצרים: האפליקציה שואלת בכל הוספה ----
export type VariantGroup = { label: string; options: string[]; def: number };
const VARIANTS: { key: string; re: RegExp; groups: VariantGroup[] }[] = [
  { key: 'eggs', re: /ביצ/, groups: [{ label: 'גודל', options: ['S', 'M', 'L', 'XL'], def: 2 }, { label: 'בתבנית', options: ['12', '30'], def: 0 }] },
  { key: 'milk', re: /^חלב/, groups: [{ label: 'אחוז שומן', options: ['1%', '3%'], def: 1 }, { label: 'אריזה', options: ['שקית', 'קרטון', 'בקבוק'], def: 1 }, { label: 'גודל', options: ['1 ליטר', '2 ליטר'], def: 0 }] },
  { key: 'cottage', re: /קוטג/, groups: [{ label: 'אחוז שומן', options: ['3%', '5%', '9%'], def: 1 }] },
  { key: 'bread', re: /^לחם$/, groups: [{ label: 'סוג', options: ['לבן', 'אחיד', 'מלא', 'שיפון', 'כוסמין'], def: 2 }] },
  { key: 'pan', re: /תבני/, groups: [{ label: 'גודל', options: ['קטנה', 'בינונית', 'גדולה', 'אינגליש קייק', 'עגולה'], def: 1 }, { label: 'כמות', options: ['1', '3', '10'], def: 1 }] },
  { key: 'diapers', re: /חיתול/, groups: [{ label: 'מידה', options: ['1', '2', '3', '4', '5', '6'], def: 3 }] },
  { key: 'tp', re: /נייר טואלט/, groups: [{ label: 'גלילים', options: ['24', '32', '48'], def: 1 }] },
  { key: 'water', re: /^מים/, groups: [{ label: 'אריזה', options: ['שישייה 1.5 ליטר', '24 × חצי ליטר', 'בקבוק בודד'], def: 0 }] },
  { key: 'oil', re: /^שמן$/, groups: [{ label: 'סוג', options: ['זית', 'קנולה', 'חמניות'], def: 1 }] },
];

export function variantKey(name: string) {
  return VARIANTS.find((x) => x.re.test(name.trim()))?.key;
}

export function variantsFor(name: string) {
  const v = VARIANTS.find((x) => x.re.test(name.trim()));
  if (!v) return null;
  // קבוצה שהתשובה שלה כבר כתובה בשם (למשל "חלב 3%") לא נשאלת שוב
  const groups = v.groups.filter((g) => !g.options.some((o) => o.length > 1 && name.includes(o)));
  return groups.length ? { key: v.key, groups } : null;
}

// ---- פיצול טקסט מוכתב: "חלב, ביצים ולחם" → שלושה מוצרים ----
export const known = (w: string) => !!PRICES[w] || knownWord(w);
// מוצרים של שתי מילים או יותר: לא מפצלים אותם בהכתבה בלי פסיקים
const MULTI = ['נייר טואלט', 'שקדי מרק', 'שמן זית', 'שמן קנולה', 'גבינה צהובה', 'גבינה לבנה', 'חזה עוף', 'שוקיים עוף', 'אבקת כביסה', 'נוזל כלים', 'מרכך כביסה', 'מיץ תפוזים', 'תפוחי אדמה', 'בטטה', 'שמנת מתוקה', 'שמנת חמוצה', 'רסק עגבניות', 'נייר אפייה', 'נייר כסף', 'שקיות זבל', 'נייר סופג', 'מגבונים לחים', 'קורנפלקס', 'פתיתים', 'שוקו', 'שוקולד מריר', 'קמח תופח', 'אבקת אפייה', 'סוכר חום', 'רוטב עגבניות', 'משחת שיניים', 'סבון כלים', 'מי ורדים'].filter((x) => x.includes(' '));
export function splitSpoken(p: string): string[] {
  let q = p;
  MULTI.forEach((m) => { q = q.split(m).join(m.replace(/ /g, '\u00a0')); });
  // מוצר אמיתי בקטלוג בשם המלא ("אבקת כביסה אריאל", "מגבונים לתינוק") לא מפצלים
  if (q.includes(' ') && findProducts(q.replace(/\u00a0/g, ' ')).length) return [p];
  const words = q.split(/ +/);
  // מילה שמתחילה ב-ל ("לתינוק", "לכביסה") שייכת למילה שלפניה
  const out = words.length > 1 && words.every((w, i) => known(w.replace(/\u00a0/g, ' ')) && !(i > 0 && /^ל/.test(w) && w.length > 3)) ? words : [q];
  return out.map((w) => w.replace(/\u00a0/g, ' '));
}
export function splitList(text: string): string[] {
  let parts = text.split(/[,،;\n]+|\s+ו(?=[^\s])/).map((x) => x.trim()).filter(Boolean);
  // הכתבה בלי פסיקים: "חלב ביצים לחם" – מפצלים רק אם כל מילה היא מוצר מוכר
  parts = parts.flatMap(splitSpoken);
  return parts.map((x) => x.replace(/^ו(?=\S{3,})/, '')).filter(Boolean);
}

// ---- ירידות מחיר בקבועים: רק אמיתיות (מבצע עכשיו או ירידה במחיר הרגיל), בסניפים הקרובים ----
export { dropFor as priceDrop } from './catalog';

// ---- דיווחים לדוגמה, תמיד "טריים", כדי שיהיה מה לראות לפני שיש משתמשים ----
export function demoReports(now: number): Report[] {
  return [
    { id: 'd1', store: 'רמי לוי', type: 'busy', at: now - 18 * 60000, by: 'demo1' },
    { id: 'd2', store: 'רמי לוי', type: 'busy', at: now - 34 * 60000, by: 'demo2' },
    { id: 'd5', store: 'רמי לוי', type: 'busy', at: now - 41 * 60000, by: 'demo3' },
    { id: 'd3', store: 'אושר עד', type: 'quiet', at: now - 9 * 60000, by: 'demo4' },
    { id: 'd4', store: 'יוחננוף', type: 'parking', at: now - 52 * 60000, by: 'demo5' },
  ];
}
