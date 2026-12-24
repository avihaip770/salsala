// ה"מוח" של ההוספה בקול: הופך משפט רגיל לרשימת מוצרים.
// כרגע: חוקים קבועים (בלי בינה מלאכותית). כשיהיה שרת, מחליפים רק את `brain` למטה
// בקריאה לשרת שמפעיל את Claude, והמסך נשאר אותו דבר.
import { AppData, known, splitSpoken, variantKey } from './data';


export type Parsed = {
  name: string;
  qty: number;
  detail?: string;
  note?: string; // הסבר קטן למשתמש: "כמו תמיד", "הצעה"
  guessed?: boolean; // ניחשנו מותג: מסמנים כדי שיהיה קל להחליף
};

export type Brain = (text: string, data: AppData) => Promise<Parsed[]>;

const NUM: Record<string, number> = {
  אחד: 1, אחת: 1, שני: 2, שתי: 2, שניים: 2, שתיים: 2, זוג: 2, שלוש: 3, שלושה: 3, ארבע: 4, ארבעה: 4,
  חמש: 5, חמישה: 5, שש: 6, שישה: 6, שבע: 7, שבעה: 7, שמונה: 8, תשע: 9, תשעה: 9, עשר: 10, עשרה: 10,
};

// הצעת מותג כשעוד אין היסטוריה. תמיד מסומנת כהצעה שאפשר להחליף.
const SUGGEST: Record<string, string> = {
  'שקדי מרק': 'אסם', פתיתים: 'אסם', במבה: 'אסם', ביסלי: 'אסם', טחינה: 'הנסיך', קטשופ: 'אסם',
};

const FILLER =
  /(^|\s)ו?(היי\s+\S+|תוסיפי|תוסיפו|תוסיף|תכניסי|תכניס|תרשמי|תרשום|תרשמו|תביא|תביאי|תביאו|תקנה|תקני|תקנו|קנה|קני|לקנות|להביא|תזכיר|תזכירי|לי\s+גם|בבקשה|(אני\s+|אנחנו\s+)?(צריכים|צריכה|צריך|רוצה|רוצים)|תודה|יאללה|אה|אממ|כאילו)(?=\s|$|,)/g;
// מספר במילים לפני יחידה ("שלוש אחוז", "שני ליטר") ← ספרות, כדי שהיחידה תיקלט
const NUM_UNIT = new RegExp('(^|\\s)(' + 'אחד|אחת|שני|שתי|שניים|שתיים|שלוש|שלושה|ארבע|ארבעה|חמש|חמישה|שש|שישה|שבע|שבעה|שמונה|תשע|תשעה|עשר|עשרה' + ')\\s+(?=(אחוז|ליטר|קילו|גרם|מ"ל|יחידות|קרטונים|בקבוקים|חבילות|שישיות|פחיות|מארזים))', 'g');
// אריזה: "שישייה", "שתי שישיות", "מארז" ← פרט של המוצר
const MULTI_PACK: [RegExp, string][] = [[/(^|\s)(שישיות|שישייה|שישיה|שישיית)(\s+של)?(?=\s|$)/, 'שישייה'], [/(^|\s)(רביעיות|רביעייה|רביעיה)(\s+של)?(?=\s|$)/, 'רביעייה'], [/(^|\s)(מארזים|מארז)(\s+של)?(?=\s|$)/, 'מארז']];
const OUT = /\s*(ש|כי\s+|ש?ה?)?(נגמר|נגמרה|נגמרו|אזל|אזלו)(\s+(לי|לנו|בבית))?/g;
const USUAL =
  /\s*(ש?(אני|אנחנו)\s+)?(בדרך\s+כלל|תמיד)\s+(קונה|קונים|לוקח|לוקחת|לוקחים)|\s*כמו\s+תמיד|\s*ה?רגיל(ים|ה|ות)?|\s*כרגיל|\s*ה?קבוע(ים|ה)?(\s+שלנו)?/g;
const BRANDS = /^(תנובה|שטראוס|אסם|עלית|הנסיך|טרה|יטבתה|גד|יוטבתה|אריאל|פרסיל|סנו|פיירי|בדין|טיטולים|האגיס|פמפרס|נסטלה|ויסוצקי|קוקה קולה|פפסי|שופרסל|יד מרדכי|תלמה|מילקי|דנונה|יופלה|זוגלובק|מאמא עוף|עוף טוב|של\s+\S+)$/;
const PACK = /^(חבילות|חבילה|בקבוקים|בקבוק|קרטונים|קרטון|יחידות|שקיות|שקית|קופסאות|קופסה|קופסת|פחיות|פחית)(\s+של)?\s+/;

function parseChunk(raw: string, data: AppData): Parsed | null {
  let t = ' ' + raw + ' ';
  const usual = t.search(USUAL) >= 0;
  t = t.replace(USUAL, ' ').replace(OUT, ' ').replace(/\s+גם\s+/g, ' ').replace(/\s+לי\s+/g, ' ');
  t = t.trim().replace(/^ו\s*/, '').replace(/^את\s+/, '').replace(/^גם\s+/, '').replace(/^עוד\s+/, '').replace(/^ו\s*/, '');

  const detail: string[] = [];
  t = ' ' + t + ' ';
  t = t.replace(NUM_UNIT, (_, a, w) => a + NUM[w] + ' ');
  // מידה של חיתולים / בגדים: "מידה 4" הוא פרט, לא כמות
  t = t.replace(/\s+מידה\s+(\d+)/, (_, n) => { detail.push(`מידה ${n}`); return ' '; });
  for (const [re, label] of MULTI_PACK) t = t.replace(re, () => { detail.push(label); return ' '; });
  // "קילו עגבניות" בלי מספר = קילו אחד
  t = t.replace(/(\d)\s+קילו/g, '$1\u0001').replace(/(^|\s)קילו(?=\s)/, '$11 קילו').replace(/\u0001/g, ' קילו');
  t = t.trim();
  // גודל: "1.5 ליטר", "500 גרם"
  t = t.replace(/(\d+(?:\.\d+)?)\s*(ליטר|ל'|מ"ל|מל|גרם|גר'|ק"ג|קילו)(?![\u05d0-\u05ea])/, (_, n, u) => {
    const unit = u.startsWith('ל') ? 'ליטר' : u.startsWith('ק') ? 'ק"ג' : u.startsWith('מ') ? 'מ"ל' : 'גרם';
    detail.push(`${n} ${unit}`);
    return ' ';
  });
  // אחוז שומן: "3%", "3 אחוז"
  t = t.replace(/(\d+(?:\.\d+)?)\s*(%|אחוז)/, (_, n) => {
    detail.push(`${n}%`);
    return ' ';
  });
  t = t.replace(/\s+/g, ' ').trim();

  // כמות: "2 חלב", "שתי חבילות חלב", "חלב 2", "חלב פעמיים"
  let qty = 1;
  if (/^פעמיים\s+/.test(t)) t = '2 ' + t.slice(7);
  const lead = t.match(/^(\d+)\s+/);
  if (lead) { qty = +lead[1]; t = t.slice(lead[0].length); }
  else {
    const w = t.split(' ')[0];
    if (NUM[w] && t.includes(' ')) { qty = NUM[w]; t = t.slice(w.length).trim(); }
  }
  const tail = t.match(/\s+(\d+|פעמיים)$/);
  if (tail) { qty = tail[1] === 'פעמיים' ? 2 : +tail[1]; t = t.slice(0, -tail[0].length); }
  t = t.replace(PACK, '').trim();

  // "הביצים" → "ביצים"
  if (t.startsWith('ה') && t.length > 2 && known(t.slice(1).split(' ')[0])) t = t.slice(1);
  if (!t) return null;

  const out: Parsed = { name: t, qty };
  if (detail.length) out.detail = detail.join(' · ');

  // מה שהמשפחה קונה בדרך כלל: לפי הפעם הקודמת
  const prev = data.usual[t] ?? (variantKey(t) ? data.lastDetail[variantKey(t)!]?.join(' · ') : undefined);
  if (!out.detail && prev) {
    out.detail = prev;
    out.note = usual ? 'כמו תמיד' : 'כמו בפעם הקודמת';
  } else if (!out.detail && SUGGEST[t]) {
    out.detail = SUGGEST[t];
    out.guessed = true;
    out.note = 'הצעה: אפשר להחליף';
  } else if (!out.detail && usual) {
    out.note = 'עוד לא יודע מה אתם קונים בדרך כלל';
  }
  return out;
}

export const localBrain: Brain = async (text, data) => {
  let t = ' ' + text.replace(/[!?]/g, ',').replace(/\.(?!\d)/g, ',') + ' '; // "1.5" נשאר מספר
  t = t
    .replace(/(\d+)\s+ליטר\s+וחצי/g, (m, n) => `${+n + 0.5} ליטר`)
    .replace(/(^|\s)ליטר\s+וחצי/g, ' 1.5 ליטר')
    .replace(/(^|\s)קילו\s+וחצי/g, ' 1.5 קילו')
    .replace(/\s+וחצי\s+(ליטר|קילו)/g, ' , 0.5 $1')
    .replace(/(^|\s)חצי\s+(ליטר|קילו)/g, ' 0.5 $2')
    .replace(FILLER, ' ');
  const chunks = t
    .split(/[,،;\n]+|\s+וגם\s+|\s+ו(?=[^\s])/)
    .map((x) => x.trim())
    .filter(Boolean)
    .flatMap(splitSpoken); // "חלב ביצים לחם" בלי פסיקים, אבל "נייר טואלט" נשאר שלם
  const res: Parsed[] = [];
  for (const c of chunks) {
    const p = parseChunk(c, data);
    if (!p) continue;
    // מותג לבד ("אריאל" אחרי "אבקת כביסה") הוא פרט של המוצר שלפניו, לא מוצר חדש
    if (BRANDS.test(p.name) && res.length && p.qty === 1) {
      const last = res[res.length - 1];
      last.detail = [last.detail, p.name].filter(Boolean).join(' · ');
      last.note = undefined; last.guessed = false;
      continue;
    }
    const same = res.find((x) => x.name === p.name && (x.detail ?? '') === (p.detail ?? ''));
    if (same) same.qty += p.qty;
    else res.push(p);
  }
  return res;
};

// נקודת ההחלפה היחידה: כאן יבוא aiBrain שקורא לשרת
export const brain: Brain = localBrain;
