// מצב האפליקציה + שמירה בזיכרון המכשיר
import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_LOC, Loc, nearby } from './geo';
import { defById } from './avatars';
import { hasPrices } from './catalog';
import { fetchReports, sendReport, useFamilySync } from './sync';
import { OLD_SPLIT, categorize, fullOrder } from './taxonomy';
import { AVATARS, AppData, Award, CatKey, Item, Member, Report, ReportType, SEED, Staple, reportAward, tripSaving, uid } from './data';

const KEY = 'salsala:v1';

// הרשתות הקרובות לפי המיקום והרדיוס שבחרה המשפחה
export const near = (d: AppData) => { const l = d.loc ?? DEFAULT_LOC; return nearby(l.lat, l.lng, d.radius ?? 10).filter((n) => hasPrices(n.chain)); };

// אווטרים ישנים (אייקונים) מוחלפים בפרצופים
const fixAvatar = (m: Member, i: number): Member =>
  defById(m.avatar) ? m : { ...m, avatar: AVATARS[(i * 3) % AVATARS.length].id };

export function useAppData() {
  const [data, setData] = useState<AppData>(SEED);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          try {
            const saved = JSON.parse(raw);
            // משתמש שהיה לפני מסך הפתיחה: לא מראים לו אותו
            const d: AppData = { ...SEED, ...saved, onboarded: saved.onboarded ?? true };
            // מעבר ל-15 המחלקות: מוצר שנשמר במחלקה ישנה ושייך עכשיו למחלקה חדשה (למשל "במבה" מיבשים לחטיפים) עובר אליה
            const items = d.taxo === 2 ? d.items : d.items.map((x) => {
              const auto = categorize(x.name);
              return x.cat && OLD_SPLIT[x.cat]?.includes(auto) ? { ...x, cat: auto } : x;
            });
            setData({ ...d, items, taxo: 2, catOrder: d.catOrder ? fullOrder(d.catOrder) : undefined, members: d.members.map(fixAvatar) });
          } catch {}
        }
      })
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
  }, [data]);

  // רשימה משותפת לכל המשפחה דרך השרת
  const sync = useFamilySync(data, setData, ready);

  // דיווחים מהסניפים של כל המשתמשים (לא רק של המשפחה): מתעדכנים כל דקה כשהאפליקציה פתוחה
  const [shared, setShared] = useState<Report[]>([]);
  useEffect(() => {
    if (!ready) return;
    let on = true;
    const pull = () => fetchReports().then((r) => { if (on && r) setShared(r.map((x) => ({ ...x, type: x.type as ReportType, by: '' }))); });
    pull();
    const t = setInterval(pull, 60_000);
    return () => { on = false; clearInterval(t); };
  }, [ready]);
  const allReports = [...data.reports, ...shared.filter((x) => !data.reports.some((r) => r.id === x.id))];

  const patchItem = (id: string, f: (x: Item) => Partial<Item>) =>
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === id ? { ...x, ...f(x) } : x)) }));

  const actions = {
    // code: מוצר מסוים (ברקוד) שנבחר. undefined = לא נשאלו; ריק = לא משנה לי
    addItem: (name: string, photo?: string, cat?: CatKey, detail?: string, qty = 1, code?: string) => {
      const n = name.trim();
      if (!n) return;
      setData((d) => {
        const usual = detail ? { ...d.usual, [n]: detail } : d.usual; // זוכרים מה קונים בדרך כלל
        const usualPick = code !== undefined ? { ...(d.usualPick ?? {}), [n]: code || '*' } : d.usualPick;
        const c = code || undefined;
        const same = d.items.find((x) => !x.done && x.name === n && (x.detail ?? '') === (detail ?? '') && (x.code ?? '') === (c ?? ''));
        if (same) return { ...d, usual, usualPick, items: d.items.map((x) => (x === same ? { ...x, qty: x.qty + qty, photo: photo || x.photo } : x)) };
        return { ...d, usual, usualPick, items: [{ id: uid(), name: n, qty, by: d.me, done: false, photo, cat, detail, code: c, addedAt: Date.now() }, ...d.items] };
      });
    },
    // החלפת החברה / המוצר של פריט שכבר ברשימה
    setCode: (id: string, code: string) =>
      setData((d) => {
        const it = d.items.find((x) => x.id === id);
        return { ...d, usualPick: it ? { ...(d.usualPick ?? {}), [it.name]: code || '*' } : d.usualPick, items: d.items.map((x) => (x.id === id ? { ...x, code: code || undefined } : x)) };
      }),
    toggle: (id: string) => patchItem(id, (x) => ({ done: !x.done })),
    inc: (id: string) => patchItem(id, (x) => ({ qty: x.qty + 1 })),
    dec: (id: string) => patchItem(id, (x) => ({ qty: Math.max(1, x.qty - 1) })),
    remove: (id: string) => setData((d) => ({ ...d, items: d.items.filter((x) => x.id !== id) })),
    clearDone: () => setData((d) => ({ ...d, items: d.items.filter((x) => !x.done) })),
    saveStaple: (name: string, photo?: string) =>
      setData((d) => {
        const n = name.trim();
        if (!n) return d;
        const ex = d.staples.find((s) => s.name === n);
        if (ex) return { ...d, staples: d.staples.map((s) => (s === ex ? { ...s, photo: photo || s.photo } : s)) };
        return { ...d, staples: [...d.staples, { id: uid(), name: n, photo }] };
      }),
    updateStaple: (id: string, p: Partial<Staple>) =>
      setData((d) => ({ ...d, staples: d.staples.map((s) => (s.id === id ? { ...s, ...p } : s)) })),
    removeStaple: (id: string) => setData((d) => ({ ...d, staples: d.staples.filter((s) => s.id !== id) })),
    updateMember: (id: string, p: Partial<Member>) =>
      setData((d) => ({ ...d, members: d.members.map((m) => (m.id === id ? { ...m, ...p } : m)) })),
    addMember: (name: string, avatar: string) =>
      setData((d) => ({ ...d, members: [...d.members, { id: uid(), name: name.trim() || 'חדש/ה', avatar }] })),
    setMe: (id: string) => setData((d) => ({ ...d, me: id })),
    rememberDetail: (key: string, picks: string[]) => setData((d) => ({ ...d, lastDetail: { ...d.lastDetail, [key]: picks } })),
    // מחזיר כמה נקודות הדיווח הרוויח (או שזה דיווח כפול)
    report: (storeName: string, type: ReportType): Award => {
      const now = Date.now();
      const a = reportAward(data.reports, data.me, storeName, type, now);
      if (a.dup) return a;
      const id = uid();
      sendReport({ id, store: storeName, type });
      setData((d) => ({
        ...d,
        reports: [{ id, store: storeName, type, at: now, by: d.me }, ...d.reports].slice(0, 300),
        points: { ...d.points, [d.me]: (d.points[d.me] ?? 0) + a.pts },
      }));
      return a;
    },
    setHomeStore: (name?: string) => setData((d) => ({ ...d, homeStore: name })),
    // סיום קנייה: שומר כמה חסכו ומנקה את מה שנקנה
    finishTrip: (storeName: string) => {
      const bought = data.items.filter((x) => x.done);
      if (!bought.length) return null;
      const r = tripSaving(bought, storeName, data.homeStore, near(data).map((n) => n.chain));
      const trip = { id: uid(), at: Date.now(), store: storeName, count: bought.length, ...r };
      setData((d) => ({ ...d, trips: [trip, ...d.trips].slice(0, 500), items: d.items.filter((x) => !x.done) }));
      return trip;
    },
    // סדר התיקיות לפי הסופר: מזיזים תיקייה אחת למעלה או למטה
    moveCat: (k: CatKey, dir: -1 | 1) =>
      setData((d) => {
        const o = fullOrder(d.catOrder);
        const i = o.indexOf(k), j = i + dir;
        if (i < 0 || j < 0 || j >= o.length) return d;
        [o[i], o[j]] = [o[j], o[i]];
        return { ...d, catOrder: o };
      }),
    resetCatOrder: () => setData((d) => ({ ...d, catOrder: undefined })),
    addCard: (storeName: string, number: string) =>
      setData((d) => ({ ...d, cards: [...d.cards.filter((c) => c.store !== storeName), { id: uid(), store: storeName, number: number.trim() }] })),
    removeCard: (id: string) => setData((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id) })),
    setLoc: (loc: Loc) => setData((d) => ({ ...d, loc })),
    setRadius: (radius: number) => setData((d) => ({ ...d, radius })),
    toggleMyCompare: (name: string) =>
      setData((d) => {
        const cur = d.myCompare ?? [];
        return { ...d, myCompare: cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name] };
      }),
    reset: () => setData(SEED),
    // מסך הפתיחה: רשימה חדשה
    startFresh: (name: string, avatar: string, familyName: string) =>
      setData((d) => ({ ...d, members: [{ id: d.me, name: name.trim(), avatar }], familyName: familyName.trim(), onboarded: true })),
    // מסך הפתיחה אחרי הצטרפות: אני אחד מבני המשפחה שכבר ברשימה, או חדש/ה
    claimMe: (id: string | null, name: string, avatar: string) =>
      setData((d) => {
        if (id) return { ...d, me: id, onboarded: true };
        const nid = uid();
        return { ...d, me: nid, members: [...d.members, { id: nid, name: name.trim(), avatar }], onboarded: true };
      }),
  };

  return { data, ready, sync, allReports, ...actions };
}

export type Store = ReturnType<typeof useAppData>;
