import { PLACES } from './places';
import { REAL_BRANCHES } from './branches';
// כל רשתות המזון בארץ, ערים, מרחקים ומיקום.
// רשימת הרשתות לפי דף הרשות להגנת הצרכן "שקיפות מחירים - קישורים לאתרי הקמעונאים" (עודכן 23.12.2026).
// רמת המחירים והסניפים כאן הם הערכה לדוגמה. בשלב הבא יוחלפו בקבצי המחירים והסניפים הרשמיים של כל רשת.
import type { CatKey } from './data';

export type Audience = 'haredi' | 'arab';
export type Chain = {
  name: string;
  level: number; // רמת מחיר: 1 = מחיר מלא, 0.8 = זול ב-20%
  color: string;
  presence: number; // 0–10: באיזה חלק מהערים יש לה סניף
  only?: Audience; // רשת שפועלת בעיקר בקהל מסוים
  bigCity?: boolean; // רק בערים גדולות (נוחות, אונליין)
  near?: [number, number, number]; // רשת אזורית: [lat, lng, ק"מ]
  deal: string;
  group?: string; // החברה האם
  official?: boolean; // מופיעה ברשימה הרשמית של חוק שקיפות המחירים
};

export const CHAINS: Chain[] = [
  // שופרסל
  { name: 'שופרסל דיל', level: 0.92, color: '#e11d48', presence: 9, deal: '10% על ניקיון', group: 'שופרסל', official: true },
  { name: 'שופרסל שלי', level: 0.98, color: '#be123c', presence: 8, deal: '1+1 על פסטה', group: 'שופרסל', official: true },
  { name: 'שופרסל אקספרס', level: 1.06, color: '#9f1239', presence: 6, bigCity: true, deal: 'אין מבצעים רלוונטיים', group: 'שופרסל', official: true },
  { name: 'יש', level: 0.86, color: '#f43f5e', presence: 5, deal: 'מוצרי יסוד במחיר קבוע', group: 'שופרסל', official: true },
  { name: 'יש חסד', level: 0.81, color: '#fb7185', presence: 8, only: 'haredi', deal: 'מארזי משפחה', group: 'שופרסל', official: true },
  // רמי לוי
  { name: 'רמי לוי', level: 0.8, color: '#1d4ed8', presence: 8, deal: '2+1 על מוצרי חלב', official: true },
  { name: 'סופר קופיקס', level: 0.86, color: '#2563eb', presence: 4, deal: 'הכול במחיר אחיד', group: 'רמי לוי', official: true },
  // דיסקאונט ומשפחות
  { name: 'אושר עד', level: 0.81, color: '#b91c1c', presence: 6, deal: 'עוף במחיר מבצע', official: true },
  { name: 'יוחננוף', level: 0.84, color: '#15803d', presence: 6, deal: 'ירקות ב-₪4.90 לק"ג', official: true },
  { name: 'ויקטורי', level: 0.89, color: '#c2410c', presence: 6, deal: 'מבצע שבועי על בשר', official: true },
  { name: 'קרפור', level: 0.91, color: '#1e40af', presence: 7, deal: 'מותג קרפור במבצע', group: 'גלובל ריטייל', official: true },
  { name: 'חצי חינם', level: 0.86, color: '#ca8a04', presence: 4, deal: 'מבצעי סוף שבוע', official: true },
  { name: 'מחסני השוק', level: 0.85, color: '#0d9488', presence: 5, deal: 'שתייה במחיר סיטונאי', official: true },
  { name: 'זול ובגדול', level: 0.84, color: '#7c3aed', presence: 3, deal: 'אריזות חסכון', official: true },
  { name: 'שוק העיר', level: 0.88, color: '#059669', presence: 3, deal: 'פירות וירקות במבצע', official: true },
  { name: 'סופר ספיר', level: 0.86, color: '#0891b2', presence: 3, deal: 'מבצעי אמצע שבוע', official: true },
  { name: 'נטו חיסכון', level: 0.84, color: '#16a34a', presence: 3, deal: 'מחירים נמוכים כל השבוע', official: false },
  // שכונתיות ובינוניות
  { name: 'טיב טעם', level: 1.02, color: '#991b1b', presence: 4, deal: 'מעדנייה במבצע', official: true },
  { name: 'פרשמרקט', level: 0.97, color: '#65a30d', presence: 5, deal: 'לחמים טריים', group: 'פז', official: true },
  { name: 'סטופ מרקט', level: 0.95, color: '#dc2626', presence: 3, deal: 'מבצעי שכונה', official: true },
  { name: 'קשת טעמים', level: 0.92, color: '#a21caf', presence: 3, deal: 'מבצעי שבת', official: true },
  { name: 'סיטי מרקט', level: 0.96, color: '#4f46e5', presence: 3, deal: 'מבצעי ערב', official: true },
  { name: 'ח. כהן', level: 0.95, color: '#78350f', presence: 2, deal: 'שתייה וחטיפים', official: true },
  // נוחות ואונליין
  { name: 'AM:PM', level: 1.12, color: '#ea580c', presence: 4, bigCity: true, deal: 'פתוח 24/7', group: 'דור אלון', official: true },
  { name: 'יילו', level: 1.08, color: '#eab308', presence: 6, deal: 'קפה ומאפה', group: 'פז', official: true },
  { name: 'סופר יודה', level: 1.05, color: '#f59e0b', presence: 3, deal: 'מבצעי נוחות', group: 'פז', official: true },
  { name: 'וולט מרקט', level: 1.04, color: '#0ea5e9', presence: 3, bigCity: true, deal: 'משלוח עד הבית', official: true },
  // קהל חרדי
  { name: 'נתיב החסד', level: 0.8, color: '#4338ca', presence: 7, only: 'haredi', deal: 'מחירי חסד', official: true },
  { name: 'שפע ברכת השם', level: 0.82, color: '#0369a1', presence: 6, only: 'haredi', deal: 'מבצעים לחג', official: true },
  { name: 'משנת יוסף', level: 0.81, color: '#1e3a8a', presence: 5, only: 'haredi', deal: 'מארזים למשפחות', official: true },
  { name: 'מעיין 2000', level: 0.83, color: '#0f766e', presence: 5, only: 'haredi', deal: 'מבצעי יום ה׳', official: true },
  // החברה הערבית
  { name: 'קינג סטור', level: 0.85, color: '#b45309', presence: 7, only: 'arab', deal: 'מבצעי סוף שבוע', official: true },
  { name: 'סאלח דבאח', level: 0.86, color: '#9a3412', presence: 5, only: 'arab', deal: 'ירקות במבצע', official: true },
  // אזוריות
  { name: 'פוליצר', level: 0.88, color: '#166534', presence: 8, near: [32.44, 34.92, 30], deal: 'מבצעי אזור השרון', official: true },
];

export const chainByName = (n: string) => CHAINS.find((c) => c.name === n);
const hash = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 100003; return h; };



// ---- ערים ----
export type City = { name: string; lat: number; lng: number; tags?: Audience[]; big?: boolean };
export const CITIES: City[] = [
  { name: 'ירושלים', lat: 31.778, lng: 35.215, tags: ['haredi', 'arab'], big: true },
  { name: 'תל אביב-יפו', lat: 32.075, lng: 34.78, big: true },
  { name: 'חיפה', lat: 32.8, lng: 34.99, big: true },
  { name: 'ראשון לציון', lat: 31.965, lng: 34.8, big: true },
  { name: 'פתח תקווה', lat: 32.087, lng: 34.887, big: true },
  { name: 'אשדוד', lat: 31.8, lng: 34.65, tags: ['haredi'], big: true },
  { name: 'נתניה', lat: 32.33, lng: 34.86, big: true },
  { name: 'באר שבע', lat: 31.25, lng: 34.79, big: true },
  { name: 'בני ברק', lat: 32.084, lng: 34.834, tags: ['haredi'], big: true },
  { name: 'חולון', lat: 32.01, lng: 34.78, big: true },
  { name: 'רמת גן', lat: 32.07, lng: 34.824, big: true },
  { name: 'אשקלון', lat: 31.67, lng: 34.57 },
  { name: 'רחובות', lat: 31.894, lng: 34.81 },
  { name: 'בת ים', lat: 32.017, lng: 34.75 },
  { name: 'בית שמש', lat: 31.745, lng: 34.99, tags: ['haredi'] },
  { name: 'כפר סבא', lat: 32.175, lng: 34.907 },
  { name: 'הרצליה', lat: 32.166, lng: 34.84 },
  { name: 'חדרה', lat: 32.437, lng: 34.92 },
  { name: 'מודיעין', lat: 31.9, lng: 35.01 },
  { name: 'מודיעין עילית', lat: 31.93, lng: 35.04, tags: ['haredi'] },
  { name: 'ביתר עילית', lat: 31.7, lng: 35.12, tags: ['haredi'] },
  { name: 'אלעד', lat: 32.05, lng: 34.95, tags: ['haredi'] },
  { name: 'לוד', lat: 31.95, lng: 34.89, tags: ['arab'] },
  { name: 'רמלה', lat: 31.93, lng: 34.87, tags: ['arab'] },
  { name: 'רעננה', lat: 32.18, lng: 34.87 },
  { name: 'הוד השרון', lat: 32.15, lng: 34.89 },
  { name: 'ראש העין', lat: 32.095, lng: 34.957 },
  { name: 'גבעתיים', lat: 32.07, lng: 34.81 },
  { name: 'קריית אונו', lat: 32.06, lng: 34.855 },
  { name: 'יבנה', lat: 31.88, lng: 34.74 },
  { name: 'נס ציונה', lat: 31.93, lng: 34.8 },
  { name: 'קריית גת', lat: 31.61, lng: 34.77 },
  { name: 'נתיבות', lat: 31.42, lng: 34.59 },
  { name: 'שדרות', lat: 31.525, lng: 34.596 },
  { name: 'אופקים', lat: 31.31, lng: 34.62 },
  { name: 'דימונה', lat: 31.07, lng: 35.03 },
  { name: 'אילת', lat: 29.56, lng: 34.95 },
  { name: 'רהט', lat: 31.39, lng: 34.75, tags: ['arab'] },
  { name: 'מעלה אדומים', lat: 31.775, lng: 35.3 },
  { name: 'אריאל', lat: 32.105, lng: 35.17 },
  { name: 'עפולה', lat: 32.61, lng: 35.29 },
  { name: 'נצרת', lat: 32.7, lng: 35.3, tags: ['arab'] },
  { name: 'נוף הגליל', lat: 32.71, lng: 35.32 },
  { name: 'טבריה', lat: 32.79, lng: 35.53 },
  { name: 'צפת', lat: 32.965, lng: 35.5, tags: ['haredi'] },
  { name: 'כרמיאל', lat: 32.92, lng: 35.3 },
  { name: 'עכו', lat: 32.93, lng: 35.08, tags: ['arab'] },
  { name: 'נהריה', lat: 33.005, lng: 35.095 },
  { name: 'קריית שמונה', lat: 33.21, lng: 35.57 },
  { name: 'קריית אתא', lat: 32.81, lng: 35.11 },
  { name: 'קריית ביאליק', lat: 32.83, lng: 35.08 },
  { name: 'קריית מוצקין', lat: 32.84, lng: 35.08 },
  { name: 'יקנעם', lat: 32.66, lng: 35.11 },
  { name: 'זכרון יעקב', lat: 32.57, lng: 34.95 },
  { name: 'פרדס חנה-כרכור', lat: 32.47, lng: 34.97 },
  { name: 'אור עקיבא', lat: 32.51, lng: 34.92 },
  { name: 'אום אל-פחם', lat: 32.52, lng: 35.15, tags: ['arab'] },
  { name: 'טייבה', lat: 32.27, lng: 35.01, tags: ['arab'] },
  { name: 'כפר קאסם', lat: 32.115, lng: 34.98, tags: ['arab'] },
  { name: 'קלנסווה', lat: 32.285, lng: 34.98, tags: ['arab'] },
  { name: 'באקה אל-גרבייה', lat: 32.42, lng: 35.04, tags: ['arab'] },
  { name: 'שפרעם', lat: 32.8, lng: 35.17, tags: ['arab'] },
  { name: 'טמרה', lat: 32.85, lng: 35.2, tags: ['arab'] },
  { name: 'סח׳נין', lat: 32.86, lng: 35.3, tags: ['arab'] },
];

// מרחק בק"מ בין שתי נקודות
export function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export const nearestCity = (lat: number, lng: number) =>
  CITIES.reduce((b, c) => (km(lat, lng, c.lat, c.lng) < km(lat, lng, b.lat, b.lng) ? c : b), CITIES[0]);

// ---- סניפים: אמיתיים מקובצי השקיפות של הרשתות (branches.ts). רשת שעוד לא חוברה לא מופיעה בכלל, כדי לא להמציא סניפים. ----
export type Branch = { chain: string; city: string; lat: number; lng: number; name?: string; sid?: string };
let BRANCHES: Branch[] | null = null;
export function allBranches(): Branch[] {
  if (BRANCHES) return BRANCHES;
  if (REAL_BRANCHES.length) {
    BRANCHES = REAL_BRANCHES.map(([chain, name, city, lat, lng, , sid]) => ({ chain, name, city, lat, lng, sid: sid || undefined }));
    return BRANCHES;
  }
  const out: Branch[] = [];
  for (const city of CITIES) {
    for (const ch of CHAINS) {
      if (ch.only && !city.tags?.includes(ch.only)) continue;
      if (ch.bigCity && !city.big) continue;
      if (ch.near && km(city.lat, city.lng, ch.near[0], ch.near[1]) > ch.near[2]) continue;
      const h = hash(city.name + '|' + ch.name);
      const chance = ch.presence + (city.big ? 2 : 0);
      if (h % 10 >= chance) continue;
      const copies = city.big && ch.presence >= 6 ? 2 : 1;
      for (let i = 0; i < copies; i++) {
        const hh = hash(city.name + ch.name + i);
        const ang = (hh % 360) * (Math.PI / 180);
        const dist = (0.3 + (hh % 23) / 10) / 111; // 0.3–2.5 ק"מ ממרכז העיר
        out.push({ chain: ch.name, city: city.name, lat: city.lat + Math.sin(ang) * dist, lng: city.lng + (Math.cos(ang) * dist) / Math.cos(city.lat * (Math.PI / 180)) });
      }
    }
  }
  BRANCHES = out;
  return out;
}

// הסניף הקרוב של כל רשת בתוך הרדיוס
export type Near = { chain: string; city: string; km: number; sid?: string; branch?: string };
export function nearby(lat: number, lng: number, radius: number): Near[] {
  const best = new Map<string, Near>();
  for (const b of allBranches()) {
    const d = km(lat, lng, b.lat, b.lng);
    if (d > radius) continue;
    const cur = best.get(b.chain);
    if (!cur || d < cur.km) best.set(b.chain, { chain: b.chain, city: b.city, km: d, sid: b.sid, branch: b.name });
  }
  return [...best.values()].sort((a, b) => a.km - b.km);
}

export const fmtKm = (d: number) => (d < 1 ? `${Math.round(d * 1000 / 50) * 50} מ'` : `${d.toFixed(1)} ק"מ`);

export type Loc = { label: string; lat: number; lng: number; mine?: boolean };
export const DEFAULT_LOC: Loc = { label: 'תל אביב-יפו', lat: 32.075, lng: 34.78 };
export const RADII = [2, 5, 10, 20, 50];

// היישוב הקרוב ביותר מכל 1,501 היישובים בארץ (כולל מושבים וקיבוצים)
export function nearestPlace(lat: number, lng: number): string {
  let best = PLACES[0][0], bd = Infinity;
  for (const [n, la, ln] of PLACES) { const d = km(lat, lng, la, ln); if (d < bd) { bd = d; best = n; } }
  return best;
}

// חיפוש יישוב: קודם מה שמתחיל במילים שהוקלדו, אחר כך מה שמכיל אותן
export function searchPlaces(q: string, max = 8): { name: string; lat: number; lng: number }[] {
  const t = q.trim();
  if (!t) return [];
  const starts = PLACES.filter(([n]) => n.startsWith(t));
  const has = PLACES.filter(([n]) => !n.startsWith(t) && n.includes(t));
  return [...starts, ...has].slice(0, max).map(([name, lat, lng]) => ({ name, lat, lng }));
}

// כשאין אף רשת בטווח: המרחק הקטן ביותר מתוך RADII שבו כבר יש רשתות
export function suggestRadius(lat: number, lng: number, cur: number): number | undefined {
  return RADII.find((k) => k > cur && nearby(lat, lng, k).length > 0);
}
