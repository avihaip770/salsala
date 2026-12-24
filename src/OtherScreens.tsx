// מסכי השוואה, קבועים ומשפחה
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, TextInput, View, Linking, Share } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AVATARS, AVATAR_CREDIT, Award, ClubCard, LEVELS, Member, PTS, REPORTS, REPORT_ORDER, REPORT_TTL, Report, ReportType, Staple, WEEKLY_GOAL, compare, emojiFor, levelOf, priceDrop, weeklyCount, monthSaved, heroSaving, StoreResult, breakdown, noPrices, Item, DELIVERY } from './data';
import { useCatalog } from './catalog';
import { useStorePrices } from './storePrices';
import { NavButtons, PRICE_NOTE, PricesFresh } from './ListScreen';
import { Avatar, AvatarPreset, C, F, GRAD, Icon, P, PopIn, Press, Sheet, T, card, rtl } from './ui';
import { Store, near } from './store';
import { LocChip } from './LocationSheet';
import { CHAINS, chainByName } from './geo';
import { pickPhoto } from './AddSheet';
import { AvatarColors, AvatarGroup, defById, BGS, CAN, CLOTHES, FUR, HAIR, SKIN } from './avatars';

function Title({ title, sub, topPad }: { title: string; sub: string; topPad: number }) {
  return (
    <View style={{ paddingTop: topPad + 18, paddingHorizontal: 20, paddingBottom: 6 }}>
      <T w="x" style={{ fontSize: 30, letterSpacing: -0.5 }}>{title}</T>
      <T style={{ color: C.sub, fontSize: 15, marginTop: 2 }}>{sub}</T>
    </View>
  );
}

const ago = (t: number) => {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return `לפני ${m} דק'`;
  if (m < 1440) return `לפני ${Math.round(m / 60)} שע'`;
  const d = Math.round(m / 1440);
  return d === 1 ? 'אתמול' : `לפני ${d} ימים`;
};

function liveReports(store: Store): Report[] {
  const now = Date.now();
  // רק דיווחים אמיתיים של משתמשים (בלי דוגמאות)
  return store.allReports.filter((r) => now - r.at < REPORT_TTL).sort((a, b) => b.at - a.at);
}

// סטטוס אחד לכל סניף, בלי סתירות: כל דיווח מקבל משקל לפי כמה הוא טרי
// (דיווח מלפני חצי שעה שווה בערך שליש מדיווח של עכשיו), והסוג עם המשקל הגבוה מנצח.
// קודם בודקים את מצב העומס (עומס / תורים / שקט); רק אם אין עליו דיווחים, מציגים דיווח אחר.
const CROWD: ReportType[] = ['busy', 'lines', 'quiet'];
function branchStatus(rs: Report[]) {
  const now = Date.now();
  const pick = (pool: Report[]) => {
    const score = new Map<ReportType, { w: number; list: Report[] }>();
    pool.forEach((r) => {
      const e = score.get(r.type) ?? { w: 0, list: [] };
      e.w += Math.exp(-(now - r.at) / (30 * 60000));
      e.list.push(r);
      score.set(r.type, e);
    });
    let best: [ReportType, { w: number; list: Report[] }] | null = null;
    score.forEach((v, k) => { if (!best || v.w > best[1].w) best = [k, v]; });
    return best as [ReportType, { w: number; list: Report[] }] | null;
  };
  return pick(rs.filter((r) => CROWD.includes(r.type))) ?? pick(rs);
}

// סטטוס הסניף, עם אימות (בהשראת GasBuddy): 3 אנשים שונים = "מאומת", דיווח בודד מוצג חלש יותר.
// כפתור "👍 נכון" מאשר את הדיווח בלחיצה ונותן נקודות.
function ReportChips({ store, place, light }: { store: Store; place: string; light?: boolean }) {
  const [thanks, setThanks] = useState(0);
  const st = branchStatus(liveReports(store).filter((r) => r.store === place));
  if (!st) return null;
  const [t, { list }] = st;
  const info = REPORTS[t];
  const people = new Set(list.map((r) => r.by)).size;
  const verified = people >= 3;
  const mine = list.some((r) => r.by === store.data.me);
  const fg = light ? '#fff' : info.good ? '#166534' : '#92400e';
  return (
    <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
      <View style={{ opacity: people === 1 ? 0.7 : 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: light ? 'rgba(255,255,255,.18)' : info.good ? '#dcfce7' : '#fef3c7' }}>
        <T style={{ fontSize: 13 }}>{info.emoji}</T>
        <T w="b" style={{ fontSize: 13, color: fg }}>{info.label}</T>
        <T style={{ fontSize: 12, color: fg }}>
          · {verified ? `✓ ${people} אישרו` : people > 1 ? `${people} דיווחו` : 'דיווח אחד'} · {ago(list.reduce((m, r) => Math.max(m, r.at), 0))}
        </T>
      </View>
      {thanks ? (
        <PopIn key={thanks}>
          <T w="b" style={{ fontSize: 12, color: light ? '#fde68a' : '#b45309' }}>{'תודה! \u200E+' + PTS.report}</T>
        </PopIn>
      ) : !mine ? (
        <Press label="הדיווח נכון" onPress={() => { const a = store.report(place, t); if (!a.dup) setThanks(Date.now()); }} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: light ? 'rgba(255,255,255,.95)' : '#fff', borderWidth: light ? 0 : 1, borderColor: C.line }}>
          <T w="m" style={{ fontSize: 12, color: C.ink }}>👍 נכון</T>
        </Press>
      ) : null}
    </View>
  );
}

// כפתורי דיווח בלחיצה אחת, עם נקודות
function ReportButtons({ store, place, light }: { store: Store; place: string; light?: boolean }) {
  const [sent, setSent] = useState<{ t: ReportType; a: Award; k: number } | null>(null);
  const total = store.data.points[store.data.me] ?? 0;
  return (
    <View style={{ marginTop: 10 }}>
      {sent ? (
        <PopIn key={sent.k}>
          {sent.a.dup ? (
            <View style={{ borderRadius: 14, padding: 10, marginBottom: 8, backgroundColor: light ? 'rgba(255,255,255,.18)' : C.bg }}>
              <T w="b" style={{ fontSize: 13, color: light ? '#fff' : C.ink }}>כבר דיווחת "{REPORTS[sent.t].label}" כאן בחצי השעה האחרונה 👍</T>
            </View>
          ) : (
            <View style={{ borderRadius: 14, padding: 10, marginBottom: 8, backgroundColor: '#fef3c7', flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}>
              <T w="x" style={{ fontSize: 22, color: '#b45309' }}>{'\u200E+' + sent.a.pts}</T>
              <View style={{ flex: 1 }}>
                <T w="b" style={{ fontSize: 13, color: '#78350f' }}>תודה! דיווחת "{REPORTS[sent.t].label}" · יש לך {total} נקודות</T>
                <T style={{ fontSize: 12, color: '#92400e' }}>{sent.a.why.join(' + ')}</T>
              </View>
            </View>
          )}
        </PopIn>
      ) : (
        <T w="b" style={{ fontSize: 13, color: light ? 'rgba(255,255,255,.9)' : C.sub, marginBottom: 6 }}>
          אתם בסניף? מה המצב עכשיו? ({PTS.report} נקודות לכל דיווח)
        </T>
      )}
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 }}>
        {REPORT_ORDER.map((t) => (
          <Press
            key={t}
            label={'דיווח: ' + REPORTS[t].label}
            onPress={() => setSent({ t, a: store.report(place, t), k: Date.now() })}
            style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, paddingHorizontal: 11, height: 36, borderRadius: 12, backgroundColor: light ? 'rgba(255,255,255,.95)' : C.bg, borderWidth: sent?.t === t ? 2 : 0, borderColor: C.teal }}
          >
            <T style={{ fontSize: 14 }}>{REPORTS[t].emoji}</T>
            <T w="m" style={{ fontSize: 13, color: C.ink }}>{REPORTS[t].label}</T>
          </Press>
        ))}
      </View>
    </View>
  );
}

// כמה חסכו בכל קנייה, וסך הכול החודש
function SavingsCard({ store }: { store: Store }) {
  const trips = store.data.trips;
  const month = monthSaved(trips);
  return (
    <PopIn>
      <View style={[card, { padding: 16 }]}>
        <T w="b" style={{ fontSize: 16 }}>💰 כמה חסכתם בכל קנייה</T>
        {trips.length ? (
          trips.slice(0, 5).map((t) => (
            <View key={t.id} style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, marginTop: 10, borderTopWidth: 1, borderTopColor: '#eef4f3' }}>
              <View>
                <T w="m" style={{ fontSize: 15 }}>{t.store}</T>
                <T style={{ fontSize: 12, color: C.sub }}>{t.count} מוצרים · בערך ₪{t.total} · {ago(t.at)}</T>
              </View>
              <T w="x" style={{ fontSize: 18, color: t.saved ? '#047857' : C.sub }}>{t.saved ? `₪${t.saved}` : '—'}</T>
            </View>
          ))
        ) : (
          <T style={{ fontSize: 13, color: C.sub, marginTop: 8 }}>בסוף כל קנייה לחצו "סיימתי לקנות" ברשימה, ונראה כאן כמה חסכתם.</T>
        )}
        {trips.length ? (
          <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 12, backgroundColor: '#ecfdf5', borderRadius: 14, padding: 12 }}>
            <T w="b" style={{ fontSize: 14, color: '#047857' }}>סך הכול החודש</T>
            <T w="x" style={{ fontSize: 16, color: '#047857' }}>₪{month}</T>
          </View>
        ) : null}
      </View>
    </PopIn>
  );
}

// כרטיס "הנקודות שלי": רמה, התקדמות, אתגר שבועי וטבלת המשפחה
function PointsCard({ store }: { store: Store }) {
  const { data } = store;
  const mine = data.points[data.me] ?? 0;
  const { cur, next, progress } = levelOf(mine);
  const ink = cur.ink;
  const week = Math.min(WEEKLY_GOAL, weeklyCount(data.reports, data.me, Date.now()));
  const board = [...data.members].sort((a, b) => (data.points[b.id] ?? 0) - (data.points[a.id] ?? 0));
  return (
    <PopIn>
      <LinearGradient colors={cur.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,.5)' }}>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
          <T style={{ fontSize: 44, lineHeight: 52 }}>{cur.emoji}</T>
          <View style={{ flex: 1 }}>
            <T w="b" style={{ color: ink, opacity: 0.85, fontSize: 13 }}>הנקודות שלי</T>
            <T w="x" style={{ color: ink, fontSize: 34, lineHeight: 40 }}>{mine}</T>
            <T w="b" style={{ color: ink, fontSize: 15 }}>רמת {cur.name}</T>
          </View>
        </View>
        <View style={{ height: 10, borderRadius: 99, backgroundColor: 'rgba(255,255,255,.35)', marginTop: 12, overflow: 'hidden', flexDirection: 'row-reverse' }}>
          <View style={{ width: `${Math.round(progress * 100)}%`, backgroundColor: ink, borderRadius: 99 }} />
        </View>
        <T style={{ color: ink, fontSize: 12, marginTop: 5 }}>
          {next ? `עוד ${next.min - mine} נקודות לרמת ${next.name} ${next.emoji}` : 'הגעת לרמה הכי גבוהה!'}
        </T>
        <View style={{ marginTop: 12, backgroundColor: 'rgba(255,255,255,.22)', borderRadius: 16, padding: 12 }}>
          <T w="b" style={{ color: ink, fontSize: 14 }}>🎯 אתגר השבוע: {WEEKLY_GOAL} דיווחים · {week}/{WEEKLY_GOAL}</T>
          <View style={{ flexDirection: 'row-reverse', gap: 6, marginTop: 8 }}>
            {Array.from({ length: WEEKLY_GOAL }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 8, borderRadius: 99, backgroundColor: i < week ? ink : 'rgba(255,255,255,.35)' }} />
            ))}
          </View>
          <T style={{ color: ink, opacity: 0.9, fontSize: 12, marginTop: 6 }}>
            {week >= WEEKLY_GOAL ? `השלמת! קיבלת ${PTS.weekly} נקודות בונוס 🎉` : `השלמה = ${PTS.weekly} נקודות בונוס`}
          </T>
        </View>
      </LinearGradient>
      <View style={[card, { padding: 14, marginTop: 10 }]}>
        <T w="b" style={{ fontSize: 15, marginBottom: 8 }}>🏆 המדווחים במשפחה</T>
        {board.map((m, i) => (
          <View key={m.id} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 5 }}>
            <T w="b" style={{ width: 22, fontSize: 15, color: i === 0 ? '#d97706' : C.sub, textAlign: 'center' }}>{i + 1}</T>
            <Avatar m={m} size={34} ring="#fff" />
            <T w={m.id === data.me ? 'b' : 'm'} style={{ flex: 1, fontSize: 15 }}>{m.name}{m.id === data.me ? ' (אני)' : ''}</T>
            <T w="b" style={{ fontSize: 15, color: levelOf(data.points[m.id] ?? 0).cur.accent }}>{levelOf(data.points[m.id] ?? 0).cur.emoji} {data.points[m.id] ?? 0}</T>
          </View>
        ))}
        <T style={{ fontSize: 12, color: C.sub, marginTop: 8 }}>
          איך מרוויחים: {PTS.report} על כל דיווח · {PTS.firstToday} בונוס על הדיווח הראשון ביום · {PTS.weekly} על האתגר השבועי. רמות: {LEVELS.map((l) => `${l.emoji} ${l.name}${l.min ? ` (${l.min})` : ''}`).join(' ← ')}
        </T>
        <T style={{ fontSize: 12, color: '#8aa3a0', marginTop: 4 }}>בקרוב: פרסים על נקודות. הנקודות של שאר המשפחה כאן הן דוגמה.</T>
      </View>
    </PopIn>
  );
}

// שורה קצרה מתחת לרשת: כמה מוצרים במבצע, וכמה בלי מחיר
function BasketNote({ r, items, light }: { r: StoreResult; items: Item[]; light?: boolean }) {
  const parts: string[] = [];
  if (r.deals) parts.push(`🏷️ ${r.deals} ${r.deals === 1 ? 'מוצר' : 'מוצרים'} במבצע`);
  if (noPrices(r, items)) parts.push('אין עדיין מחירים מהרשת הזאת');
  else if (r.missing) parts.push(`חסר מחיר ל-${r.missing}`);
  if (!parts.length) return null;
  return <T w="m" style={{ fontSize: 12, marginTop: 3, color: light ? 'rgba(255,255,255,.9)' : C.sub }}>{parts.join(' · ')}</T>;
}

// פירוט הסל ברשת: המוצר שבו השתמשנו, המחיר, והמבצע אם יש
function Breakdown({ items, chain, light }: { items: Item[]; chain: string; light?: boolean }) {
  const lines = breakdown(items, chain);
  const ink = light ? '#fff' : C.ink, sub = light ? 'rgba(255,255,255,.75)' : C.sub;
  return (
    <View style={{ gap: 8, marginTop: 4 }}>
      {lines.map((l) => (
        <View key={l.id} style={{ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <T w="b" style={{ fontSize: 14, color: ink }}>{l.name}{l.qty > 1 ? ` ×${l.qty}` : ''}</T>
            {l.real && l.product ? <T style={{ fontSize: 11, color: sub }} numberOfLines={1}>{l.product}</T> : <T style={{ fontSize: 11, color: sub }}>המוצר הזה בדיוק לא נמכר ברשת הזאת, ולכן לא נכלל בהשוואה</T>}
            {l.deal ? <T w="m" style={{ fontSize: 11, color: light ? '#fde68a' : '#b45309' }} numberOfLines={2}>🏷️ {l.deal[0]}{l.deal[3] ? ' (בתנאי: מועדון, קופון או סכום קנייה)' : ''}{!l.dealOn && !l.deal[3] && l.deal[2] > 1 ? ` · בקנייה של ${l.deal[2]}` : ''}</T> : null}
          </View>
          {l.real ? (
            <View style={{ alignItems: 'flex-start' }}>
              <T w="b" style={{ fontSize: 14, color: ink }}>₪{(l.unit * l.qty).toFixed(2)}</T>
              {l.dealOn && l.qty > 1 ? <T style={{ fontSize: 11, color: sub }}>₪{l.unit.toFixed(2)} ליח׳</T> : null}
            </View>
          ) : <T style={{ fontSize: 14, color: sub }}>—</T>}
        </View>
      ))}
    </View>
  );
}

// כפתור קטן "פירוט המחירים": פותח חלון עם כל מוצר, המחיר שלו ברשת הזאת והמבצעים. לא פותח כלום בתוך הכרטיס.
function PriceList({ store, r, light }: { store: Store; r: StoreResult; light?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Press label={`פירוט המחירים ב${r.name}`} onPress={() => setOpen(true)} style={{ alignSelf: 'flex-end', flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: light ? 'rgba(255,255,255,.16)' : C.bg }}>
        <T style={{ fontSize: 13 }}>🧾</T>
        <T w="m" style={{ fontSize: 13, color: light ? '#fff' : C.teal }}>פירוט המחירים</T>
      </Press>
      <Sheet open={open} onClose={() => setOpen(false)} title={r.name}>
        <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 13, color: C.sub }}>{r.dist} · {r.city}</T>
            {r.branch ? <T style={{ fontSize: 12, color: C.sub }} numberOfLines={1}>סניף {r.branch}</T> : null}
          </View>
          <T w="x" style={{ fontSize: 22, color: C.teal }}>₪{r.total.toFixed(0)}</T>
        </View>
        <T w="m" style={{ fontSize: 12, color: r.exact ? '#15803d' : C.sub, marginBottom: 4 }}>{r.exact ? '✓ המחירים של הסניף הזה בדיוק' : 'המחיר הנפוץ ברשת (הרשת לא מפרסמת מחיר לכל סניף בנפרד, או שעוד נטען)'}</T>
        <BasketNote r={r} items={store.data.items} />
        <View style={{ height: 1, backgroundColor: C.line, marginVertical: 12 }} />
        <Breakdown items={store.data.items} chain={r.name} />
        {DELIVERY[r.name] ? (
          <Press label={`הזמנת משלוח מ${r.name}`} onPress={() => Linking.openURL(DELIVERY[r.name])} style={{ marginTop: 16, height: 50, borderRadius: 16, backgroundColor: C.bg, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <T style={{ fontSize: 18 }}>🚚</T>
            <T w="b" style={{ color: C.teal, fontSize: 15 }}>להזמין משלוח באתר של {r.name}</T>
          </Press>
        ) : null}
        {DELIVERY[r.name] ? <T style={{ fontSize: 11, color: C.sub, textAlign: 'center', marginTop: 4 }}>המחירים והמבצעים באתר ההזמנות של הרשת יכולים להיות שונים מהסניף.</T> : null}
        <PricesFresh />
      </Sheet>
    </>
  );
}

// מתג פשוט: כל האזור / ההשוואה שלי
function Seg({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const opt = (v: boolean, label: string) => (
    <Press onPress={() => onChange(v)} label={label} style={{ flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: value === v ? '#fff' : 'transparent' }}>
      <T w="b" style={{ fontSize: 14, color: value === v ? C.teal : C.sub }}>{label}</T>
    </Press>
  );
  return (
    <View style={{ flexDirection: 'row-reverse', backgroundColor: C.line, borderRadius: 999, padding: 3 }}>
      {opt(false, 'כל האזור')}
      {opt(true, 'ההשוואה שלי')}
    </View>
  );
}

// השוואה שלי: בוחרים כמה רשתות ומשווים רק ביניהן. אם יש באזור משהו זול יותר, מופיעה שורה קטנה מתחת.
function MyCompare({ store, res }: { store: Store; res: StoreResult[] }) {
  const picked = (store.data.myCompare ?? []).filter((n) => res.some((r) => r.name === n));
  const [showCheaper, setShowCheaper] = useState(false);
  const [edit, setEdit] = useState(picked.length < 2);
  const mineRes = res.filter((r) => picked.includes(r.name));
  const editing = edit || mineRes.length < 2;
  const top = mineRes[0];
  const cheaper = top && res[0].name !== top.name && !picked.includes(res[0].name) ? res[0] : undefined;
  return (
    <View style={{ gap: 10 }}>
      {editing ? (<>
      <T w="m" style={{ fontSize: 14, color: C.sub }}>בחרו את הרשתות שאתם מתלבטים ביניהן:</T>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
        {res.map((r) => {
          const on = picked.includes(r.name);
          return (
            <Press key={r.name} onPress={() => store.toggleMyCompare(r.name)} label={r.name} style={{ paddingHorizontal: 14, height: 36, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? C.teal : '#fff', borderWidth: 1, borderColor: on ? C.teal : C.line }}>
              <T w="b" style={{ fontSize: 13, color: on ? '#fff' : C.ink }}>{on ? '✓ ' : ''}{r.name}</T>
            </Press>
          );
        })}
      </View>
      {mineRes.length >= 2 ? (
        <Press onPress={() => setEdit(false)} style={{ alignSelf: 'center', paddingHorizontal: 22, height: 42, borderRadius: 999, backgroundColor: C.teal, justifyContent: 'center' }}>
          <T w="b" style={{ color: '#fff' }}>להשוות ✓</T>
        </Press>
      ) : null}
      </>) : (
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
          <T w="m" style={{ fontSize: 14, color: C.sub, flex: 1 }}>{mineRes.map((r) => r.name).join(' מול ')}</T>
          <Press onPress={() => setEdit(true)} style={{ paddingHorizontal: 14, height: 34, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, justifyContent: 'center' }}>
            <T w="b" style={{ fontSize: 13, color: C.teal }}>שינוי</T>
          </Press>
        </View>
      )}
      {mineRes.length < 2 ? (
        <T style={{ fontSize: 14, color: C.sub, textAlign: 'center', marginTop: 6 }}>{mineRes.length ? 'בחרו עוד רשת אחת לפחות' : 'למשל: אושר עד ונטו חיסכון'}</T>
      ) : editing ? null : (
        <>
          {mineRes.map((s, i) => (
            <PopIn key={s.name} delay={i * 60}>
              <View style={[card, { padding: 16, borderWidth: i === 0 ? 2 : 0, borderColor: C.teal }]}>
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    {i === 0 ? <T w="b" style={{ fontSize: 12, color: C.teal }}>הכי משתלם מביניהן</T> : null}
                    <T w="x" style={{ fontSize: 18 }}>{s.name}</T>
                    <T style={{ fontSize: 12, color: C.sub }}>{s.dist} · {s.city}</T>
                    <BasketNote r={s} items={store.data.items} />
                  </View>
                  {noPrices(s, store.data.items) ? null : (
                  <View style={{ alignItems: 'flex-start' }}>
                    <T w="x" style={{ fontSize: 22 }}>₪{s.total.toFixed(0)}</T>
                    {i > 0 ? <T style={{ fontSize: 12, color: '#b45309' }}>+₪{(s.total - top.total).toFixed(0)}</T> : null}
                  </View>)}
                </View>
                {i === 0 ? <View style={{ marginTop: 10 }}><NavButtons place={s.name + " " + s.city} /></View> : null}
              </View>
            </PopIn>
          ))}
          {cheaper ? (
            <Press onPress={() => setShowCheaper(!showCheaper)} label="רשת זולה יותר באזור" style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#ecfdf5' }}>
              <T w="m" style={{ fontSize: 13, color: '#047857', textAlign: 'center' }}>
                💡 מצאנו באזור רשת זולה יותר מכולן{showCheaper ? '' : ' ›'}
              </T>
              {showCheaper ? (
                <View style={{ marginTop: 8, gap: 8 }}>
                  <T w="b" style={{ fontSize: 15, textAlign: 'center' }}>{cheaper.name} · ₪{cheaper.total.toFixed(0)} · חוסכים עוד ₪{(top.total - cheaper.total).toFixed(0)}</T>
                  <T style={{ fontSize: 12, color: C.sub, textAlign: 'center' }}>{cheaper.dist} · {cheaper.city}</T>
                  <NavButtons place={cheaper.name + " " + cheaper.city} />
                </View>
              ) : null}
            </Press>
          ) : null}
        </>
      )}
    </View>
  );
}

export function CompareScreen({ store, topPad }: { store: Store; topPad: number }) {
  const cat = useCatalog(); // כשהקטלוג המלא נטען או מתעדכן (כל שעה), ההשוואה מתחשבת מחדש
  const sp = useStorePrices(); // וגם כשמגיעים המחירים של הסניפים הקרובים
  const res = useMemo(() => compare(store.data.items, near(store.data)), [store.data.items, store.data.loc, store.data.radius, cat, sp]);
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [mine, setMine] = useState(false);
  const left = store.data.items.filter((x) => !x.done).length;
  if (!left || !res.length)
    return (
      <View>
        <Title topPad={topPad} title="איפה הכי משתלם?" sub={!left ? 'הסל ריק כרגע. הוסיפו מוצרים ונשווה.' : 'אין רשתות בטווח שבחרתם. נסו מרחק גדול יותר.'} />
        <View style={{ paddingHorizontal: 16 }}><LocChip store={store} /></View>
      </View>
    );
  const shown = all ? res : res.slice(0, 8);
  const best = res[0];
  const max = Math.max(...res.filter((r) => !noPrices(r, store.data.items)).map((r) => r.total));
  const hs = heroSaving(res, store.data.homeStore);
  return (
    <View>
      <Title topPad={topPad} title="איפה הכי משתלם היום?" sub={`הסל שלכם, ${left} מוצרים, ב-${res.length} רשתות באזור.`} />
      <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 10 }}>
        <LocChip store={store} />
        <Seg value={mine} onChange={setMine} />
        {mine ? <MyCompare store={store} res={res} /> : (<>
        <PopIn>
          <LinearGradient colors={GRAD} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ borderRadius: 28, padding: 20 }}>
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ backgroundColor: C.sand, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
                <T w="b" style={{ color: '#78350f', fontSize: 13 }}>הכי משתלם</T>
              </View>
              <T style={{ color: 'rgba(255,255,255,.85)', fontSize: 13 }}>{best.dist} · {best.city}</T>
            </View>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T w="x" style={{ color: '#fff', fontSize: 26 }}>{best.name}</T>
                <View style={{ flexDirection: 'row-reverse', alignItems: 'baseline', gap: 6 }}>
                  <T w="m" style={{ color: 'rgba(255,255,255,.8)', fontSize: 15 }}>בערך</T>
                  <T w="x" style={{ color: '#fff', fontSize: 42, letterSpacing: -1 }}>₪{best.total.toFixed(0)}</T>
                </View>
                <T w="b" style={{ color: '#a7f3d0', fontSize: 15 }}>{hs.amount > 0 ? `חוסכים בערך ₪${hs.amount}` : hs.label}</T>
                {hs.amount > 0 ? <T style={{ color: 'rgba(255,255,255,.8)', fontSize: 12 }}>{hs.label}</T> : null}
              </View>
              <NavButtons place={best.name + " " + best.city} vertical />
            </View>
            <BasketNote r={best} items={store.data.items} light />
            <PriceList store={store} r={best} light />
            <ReportChips store={store} place={best.name} light />
            {open === best.name ? (
              <ReportButtons store={store} place={best.name} light />
            ) : (
              <Press onPress={() => setOpen(best.name)} style={{ alignSelf: 'flex-end', marginTop: 10, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,.16)' }}>
                <T w="m" style={{ color: '#fff', fontSize: 13 }}>📣 דווחו מה המצב בסניף</T>
              </Press>
            )}
          </LinearGradient>
        </PopIn>
        {shown.slice(1).map((s, i) => {
          const more = s.total - best.total;
          const pct = max > best.total ? (more / (max - best.total)) * 100 : 0;
          const isOpen = open === s.name;
          return (
            <PopIn key={s.name} delay={Math.min(8, i + 1) * 60}>
              <Press onPress={() => setOpen(isOpen ? null : s.name)} label={s.name} style={[card, { padding: 14, borderWidth: isOpen ? 2 : 0, borderColor: C.aqua }]}>
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
                    <T w="b" style={{ color: C.sub, textAlign: 'center' }}>{i + 2}</T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T w="b" style={{ fontSize: 16 }}>{s.name}</T>
                    <T style={{ fontSize: 12, color: C.sub }}>{s.dist} · {s.city}</T>
                    <BasketNote r={s} items={store.data.items} />
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: C.line, marginTop: 6, flexDirection: 'row-reverse' }}>
                      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.amber, width: `${Math.max(4, pct)}%` }} />
                    </View>
                  </View>
                  {noPrices(s, store.data.items) ? null : (
                  <View style={{ alignItems: 'flex-start' }}>
                    <T w="x" style={{ fontSize: 18 }}>₪{s.total.toFixed(0)}</T>
                    <T style={{ fontSize: 12, color: '#b45309' }}>+₪{more.toFixed(0)}</T>
                  </View>)}
                  <T w="b" style={{ color: C.sub, fontSize: 18, transform: [{ rotate: isOpen ? '90deg' : '0deg' }] }}>‹</T>
                </View>
                <ReportChips store={store} place={s.name} />
                {isOpen ? (
                  <View style={{ marginTop: 12, gap: 10 }}>
                    {noPrices(s, store.data.items) ? null : <PriceList store={store} r={s} />}
                    <NavButtons place={s.name + " " + s.city} />
                    <ReportButtons store={store} place={s.name} />
                  </View>
                ) : null}
              </Press>
            </PopIn>
          );
        })}
        {res.length > 8 ? (
          <Press onPress={() => setAll(!all)} style={{ alignSelf: 'center', paddingHorizontal: 18, height: 44, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, justifyContent: 'center' }}>
            <T w="b" style={{ color: C.teal }}>{all ? 'להציג פחות' : `להציג את כל ${res.length} הרשתות`}</T>
          </Press>
        ) : null}
        </>)}
        <View style={{ alignItems: 'center' }}><PricesFresh /></View>
        <T style={{ fontSize: 12, color: '#8aa3a0', textAlign: 'center', marginTop: 4, paddingHorizontal: 10 }}>{PRICE_NOTE} דיווחי הסניפים מגיעים ממשתמשים ונמחקים אחרי שעתיים.</T>
      </View>
    </View>
  );
}

export function UpdatesScreen({ store, topPad }: { store: Store; topPad: number }) {
  useCatalog(); useStorePrices();
  const chains = near(store.data).map((n) => n.chain);
  const drops = store.data.staples.filter((x) => x.alert).map((x) => ({ x, d: priceDrop(x.name, chains) }));
  const reports = liveReports(store);
  return (
    <View>
      <Title topPad={topPad} title="עדכונים" sub="ירידות מחיר במוצרים שלכם, ומה קורה עכשיו בסניפים." />
      <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 12 }}>
        <SavingsCard store={store} />
        <PointsCard store={store} />
        <T w="b" style={{ fontSize: 18, marginTop: 10 }}>🔔 ירידות מחיר בקבועים שלכם</T>
        {drops.length ? (
          drops.map(({ x, d }, i) => (
            <PopIn key={x.id} delay={40 * i}>
              <View style={[card, { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 14 }]}>
                <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#fff7ed', alignItems: 'center', justifyContent: 'center' }}>
                  <T style={{ fontSize: 26, lineHeight: 32 }}>{emojiFor(x)}</T>
                </View>
                <View style={{ flex: 1 }}>
                  <T w="b" style={{ fontSize: 16 }}>{x.name}</T>
                  {d ? (
                    <T style={{ fontSize: 13, color: '#047857' }}>{d.kind === 'deal' ? `במבצע ב${d.store}` : `ירד ב${d.store}`}: ₪{d.now.toFixed(1)} במקום ₪{d.was.toFixed(1)}{d.kind === 'drop' && d.days ? ` (לפני ${d.days} ימים)` : ''}</T>
                  ) : (
                    <T style={{ fontSize: 13, color: C.sub }}>אין ירידת מחיר כרגע. נעדכן אתכם.</T>
                  )}
                </View>
                {d ? (
                  <Press onPress={() => store.addItem(x.name, x.photo)} label={'הוספת ' + x.name} style={{ paddingHorizontal: 12, height: 40, borderRadius: 13, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}>
                    <T w="b" style={{ color: '#fff', fontSize: 13 }}>לרשימה</T>
                  </Press>
                ) : null}
              </View>
            </PopIn>
          ))
        ) : (
          <View style={[card, { padding: 16 }]}>
            <T style={{ color: C.sub }}>עוד לא הפעלתם התראות. ב"+", לחיצה ארוכה על מוצר קבוע ← "התראה כשהמחיר יורד".</T>
          </View>
        )}

        <T w="b" style={{ fontSize: 18, marginTop: 14 }}>📣 מה קורה בסניפים</T>
        {reports.length ? (
          reports.slice(0, 12).map((r, i) => (
            <PopIn key={r.id} delay={30 * i}>
              <View style={[card, { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 12 }]}>
                <T style={{ fontSize: 24, lineHeight: 30 }}>{REPORTS[r.type].emoji}</T>
                <View style={{ flex: 1 }}>
                  <T w="b" style={{ fontSize: 15 }}>{r.store}: {REPORTS[r.type].label}</T>
                  <T style={{ fontSize: 12, color: C.sub }}>
                    {ago(r.at)} · {r.by === 'demo' ? 'דיווח לדוגמה' : store.data.members.find((m) => m.id === r.by)?.name ?? 'משתמש'}
                  </T>
                </View>
              </View>
            </PopIn>
          ))
        ) : (
          <View style={[card, { padding: 16 }]}>
            <T style={{ color: C.sub }}>אין דיווחים בשעתיים האחרונות.</T>
          </View>
        )}
        <T style={{ fontSize: 12, color: '#8aa3a0', textAlign: 'center' }}>ירידות המחיר והדיווחים כאן הם דוגמה, עד שנחבר מחירים אמיתיים ומשתמשים.</T>
      </View>
    </View>
  );
}

// שורת עיגולי צבע לבחירה
const COLOR_ROWS: { key: keyof AvatarColors; label: string; list: string[] }[] = [
  { key: 'skin', label: 'צבע עור', list: SKIN },
  { key: 'hair', label: 'צבע שיער', list: HAIR },
  { key: 'clothes', label: 'צבע בגדים', list: CLOTHES },
  { key: 'fur', label: 'צבע', list: FUR },
  { key: 'bg', label: 'צבע רקע', list: BGS },
];

// אווטר "חי": מרחף ומתנדנד כל הזמן, וקופץ בכל שינוי
function AliveAvatar({ m, size }: { m: Member; size: number }) {
  const t = useState(() => new Animated.Value(0))[0];
  const pop = useState(() => new Animated.Value(1))[0];
  const nd = Platform.OS !== 'web';
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: nd }));
    loop.start();
    return () => loop.stop();
  }, []);
  const sig = m.avatar + JSON.stringify(m.colors ?? {}) + (m.photo ?? '');
  useEffect(() => {
    pop.setValue(0.55);
    Animated.spring(pop, { toValue: 1, useNativeDriver: nd, speed: 14, bounciness: 18 }).start();
  }, [sig]);
  const y = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -7, 0] });
  const r = t.interpolate({ inputRange: [0, 0.25, 0.75, 1], outputRange: ['0deg', '4deg', '-4deg', '0deg'] });
  const spin = pop.interpolate({ inputRange: [0.55, 1], outputRange: ['-18deg', '0deg'] });
  return (
    <View style={{ alignItems: 'center', paddingVertical: 6 }}>
      <Animated.View style={{ transform: [{ translateY: y }, { rotate: r }, { scale: pop }, { rotate: spin }] }}>
        <Avatar m={m} size={size} ring={C.aqua} />
      </Animated.View>
      <Animated.View style={{ width: size * 0.6, height: 10, borderRadius: 99, backgroundColor: 'rgba(11,61,58,.12)', marginTop: 8, transform: [{ scaleX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.8, 1] }) }] }} />
    </View>
  );
}

const ISRAELI = ['rabbi', 'tichel', 'snood', 'hatwig', 'hijab', 'professor', 'doctor', 'soldier', 'grandma', 'saba', 'firefighter', 'pilot', 'dj', 'footballer'];

function AvatarPicker({ m, store }: { m: Member; store: Store }) {
  const cur = defById(m.avatar) ?? AVATARS[0];
  const [tab, setTab] = useState<AvatarGroup>(cur.group);
  const colors = m.colors ?? {};
  const setColor = (k: keyof AvatarColors, v?: string) => store.updateMember(m.id, { colors: { ...colors, [k]: v }, photo: undefined });
  // בלשונית "דמויות": קודם הטיפוסים הישראליים, אחר כך הדמויות המצוירות, ובסוף רובוטים וסמיילים
  const rank = (a: (typeof AVATARS)[number]) => (a.style !== 'char' ? 2 : ISRAELI.includes(a.seed) ? 0 : 1);
  const sorted = AVATARS.filter((a) => a.group === tab).sort((a, b) => rank(a) - rank(b));
  // האווטר הנוכחי תמיד מופיע ראשון ברשימה שלו, גם אם הוא כבר לא בין המוצגים
  const curDef = defById(m.avatar);
  const list = curDef && curDef.group === tab && !m.photo ? [curDef, ...sorted.filter((a) => a.id !== curDef.id)] : sorted;
  // הרשת מוצגת עם צבע העור והשיער שבחרתם, כדי לראות איך זה ייראה עליכם
  const preview: AvatarColors = tab === 'people' ? { skin: colors.skin, hair: colors.hair, clothes: colors.clothes } : {};
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row-reverse', backgroundColor: C.bg, borderRadius: 16, padding: 4 }}>
        {([['people', '🙂', 'אנשים'], ['chars', '🦸', 'דמויות'], ['animals', '🐾', 'חיות'], ['food', '🥑', 'מהסופר']] as const).map(([k, e, l]) => (
          <Press key={k} onPress={() => setTab(k)} style={{ flex: 1, height: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === k ? '#fff' : 'transparent' }}>
            <T style={{ fontSize: 17, lineHeight: 22 }}>{e}</T>
            <T w="b" style={{ fontSize: 12, color: tab === k ? C.teal : C.sub }}>{l}</T>
          </Press>
        ))}
      </View>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        {list.map((a) => {
          const on = !m.photo && m.avatar === a.id;
          return (
            <Press key={a.id} label={'אווטר ' + (a.label ?? a.id)} onPress={() => store.updateMember(m.id, { avatar: a.id, photo: undefined })} style={{ padding: 3, borderRadius: 34, borderWidth: 3, borderColor: on ? C.teal : 'transparent', alignItems: 'center' }}>
              <AvatarPreset id={a.id} size={54} colors={preview} />
            </Press>
          );
        })}
      </View>
      <View style={{ backgroundColor: C.bg, borderRadius: 20, padding: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
          <T w="b" style={{ fontSize: 16 }}>🎨 צבעים</T>
          <Press onPress={() => store.updateMember(m.id, { colors: undefined })} style={{ padding: 4 }}>
            <T style={{ fontSize: 13, color: C.sub, textDecorationLine: 'underline' }}>חזרה לצבעים המקוריים</T>
          </Press>
        </View>
        {COLOR_ROWS.filter((r) => CAN[cur.style].includes(r.key)).map((r) => (
          <View key={r.key} style={{ gap: 6 }}>
            <T w="m" style={{ fontSize: 13, color: C.sub }}>{r.key !== 'fur' ? r.label : cur.group === 'animals' ? `צבע ה${cur.label}` : cur.group === 'chars' ? 'צבע ראשי' : 'צבע'}</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row-reverse', gap: 8, paddingVertical: 2 }}>
              {r.list.map((c) => {
                const on = colors[r.key] === c;
                return (
                  <Press key={c} label={r.label + ' ' + c} haptic onPress={() => setColor(r.key, on ? undefined : c)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#' + c, borderWidth: on ? 3 : 1, borderColor: on ? C.ink : 'rgba(0,0,0,.12)', alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <Icon d={P.check} size={16} color={parseInt(c.slice(0, 2), 16) + parseInt(c.slice(2, 4), 16) + parseInt(c.slice(4), 16) > 500 ? C.ink : '#fff'} sw={3} /> : null}
                  </Press>
                );
              })}
            </ScrollView>
          </View>
        ))}
      </View>
    </View>
  );
}

function MemberSheet({ m, store, onClose }: { m: Member | null; store: Store; onClose: () => void }) {
  const live = store.data.members.find((x) => x.id === m?.id);
  // הודעת "נשמר" אחרי כל בחירה, כדי שיהיה ברור שהשינוי נקלט
  const sig = live ? live.avatar + JSON.stringify(live.colors ?? {}) + (live.photo ?? '') : '';
  const first = useRef(sig);
  const [saved, setSaved] = useState(0);
  useEffect(() => { first.current = sig; setSaved(0); }, [m?.id]);
  useEffect(() => {
    if (!live || sig === first.current) return;
    first.current = sig;
    setSaved(Date.now());
    const t = setTimeout(() => setSaved(0), 1800);
    return () => clearTimeout(t);
  }, [sig]);
  return (
    <Sheet open={!!m} onClose={onClose} title="הפרופיל">
      {live ? (
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center' }}>
            <AliveAvatar m={live} size={120} />
            <View style={{ height: 30, justifyContent: 'center' }}>
              {saved ? (
                <PopIn key={saved}>
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: '#d1fae5', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 }}>
                    <Icon d={P.check} size={16} color="#047857" sw={3} />
                    <T w="b" style={{ color: '#047857', fontSize: 14 }}>נשמר</T>
                  </View>
                </PopIn>
              ) : null}
            </View>
          </View>
          <TextInput
            value={live.name}
            onChangeText={(t) => store.updateMember(live.id, { name: t })}
            accessibilityLabel="שם"
            style={[{ fontFamily: F.b, fontSize: 20, backgroundColor: C.bg, borderRadius: 16, padding: 14, color: C.ink }, rtl]}
          />
          <AvatarPicker m={live} store={store} />
          <View style={{ flexDirection: 'row-reverse', gap: 10 }}>
            {(['camera', 'library'] as const).map((f) => (
              <Press key={f} onPress={async () => { const u = await pickPhoto(f); if (u) store.updateMember(live.id, { photo: u }); }} style={{ flex: 1, minHeight: 52, borderRadius: 18, borderWidth: 1.5, borderColor: '#bfe7e1', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Icon d={f === 'camera' ? P.camera : P.image} color={C.teal} />
                <T w="m" style={{ color: C.teal }}>{f === 'camera' ? 'סלפי' : 'תמונה מהגלריה'}</T>
              </Press>
            ))}
          </View>
          {store.data.me !== live.id ? (
            <Press onPress={() => store.setMe(live.id)} style={{ alignSelf: 'center', paddingVertical: 10 }}>
              <T w="m" style={{ color: C.teal }}>זה/זו אני במכשיר הזה</T>
            </Press>
          ) : null}
        </ScrollView>
      ) : null}
      <Press onPress={onClose} style={{ marginTop: 10, height: 54, borderRadius: 18, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}>
        <T w="b" style={{ color: '#fff', fontSize: 17 }}>סיום</T>
      </Press>
    </Sheet>
  );
}

// כרטיסי מועדון בארנק של המשפחה (בהשראת Bring!): בקופה פותחים ומראים את המספר
const gradOf = (n: string): [string, string] => { const c = chainByName(n)?.color; return c ? [c, c + 'cc'] : [C.deep, C.teal]; };

function CardsSection({ store }: { store: Store }) {
  const [show, setShow] = useState<ClubCard | null>(null);
  const [adding, setAdding] = useState(false);
  const close = near(store.data).map((n) => n.chain);
  const chips = close.length ? close : CHAINS.map((c) => c.name);
  const [chain, setChain] = useState(chips[0]);
  const [num, setNum] = useState('');
  const cards = store.data.cards ?? [];
  return (
    <View style={{ marginTop: 10 }}>
      <T w="x" style={{ fontSize: 18, marginBottom: 8, marginHorizontal: 4 }}>💳 כרטיסי מועדון</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, flexDirection: 'row-reverse', paddingHorizontal: 2 }}>
        {cards.map((c) => (
          <Press key={c.id} label={'כרטיס ' + c.store} onPress={() => setShow(c)}>
            <LinearGradient colors={gradOf(c.store)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 150, height: 92, borderRadius: 18, padding: 12, justifyContent: 'space-between' }}>
              <T w="x" style={{ color: '#fff', fontSize: 16 }}>{c.store}</T>
              <T w="m" style={{ color: 'rgba(255,255,255,.85)', fontSize: 13, textAlign: 'left' }}>•••• {c.number.slice(-4)}</T>
            </LinearGradient>
          </Press>
        ))}
        <Press label="הוספת כרטיס" onPress={() => setAdding(true)} style={{ width: 110, height: 92, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: '#bfe7e1', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <Icon d={P.plus} color={C.teal} sw={2.6} />
          <T w="m" style={{ fontSize: 13, color: C.teal }}>כרטיס חדש</T>
        </Press>
      </ScrollView>

      <Sheet open={!!show} onClose={() => setShow(null)} title={show ? 'מועדון ' + show.store : ''}>
        {show ? (
          <View style={{ alignItems: 'center', gap: 14 }}>
            <LinearGradient colors={gradOf(show.store)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ alignSelf: 'stretch', borderRadius: 24, paddingVertical: 34, alignItems: 'center' }}>
              <T w="x" style={{ color: '#fff', fontSize: 18, marginBottom: 8 }}>{show.store}</T>
              <T w="x" style={{ color: '#fff', fontSize: 34, letterSpacing: 3 }} selectable>{show.number}</T>
            </LinearGradient>
            <T style={{ color: C.sub, fontSize: 14 }}>תראו את המספר לקופאי</T>
            <Press onPress={() => { store.removeCard(show.id); setShow(null); }} style={{ padding: 10 }}>
              <T w="m" style={{ color: '#b91c1c', fontSize: 13 }}>הסרת הכרטיס</T>
            </Press>
          </View>
        ) : null}
      </Sheet>

      <Sheet open={adding} onClose={() => setAdding(false)} title="כרטיס מועדון חדש">
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
          {chips.map((x) => (
            <Press key={x} onPress={() => setChain(x)} style={{ paddingHorizontal: 14, height: 42, borderRadius: 14, justifyContent: 'center', backgroundColor: chain === x ? gradOf(x)[0] : C.bg }}>
              <T w="b" style={{ color: chain === x ? '#fff' : C.ink }}>{x}</T>
            </Press>
          ))}
        </View>
        <TextInput
          value={num}
          onChangeText={setNum}
          keyboardType="number-pad"
          placeholder="מספר הכרטיס (או תעודת זהות / טלפון)"
          placeholderTextColor="#8aa3a0"
          accessibilityLabel="מספר כרטיס המועדון"
          style={[{ marginTop: 14, backgroundColor: C.bg, borderRadius: 16, fontFamily: F.r, fontSize: 17, padding: 14, color: C.ink }, rtl]}
        />
        <Press disabled={num.trim().length < 4} onPress={() => { store.addCard(chain, num); setNum(''); setAdding(false); }} style={{ marginTop: 14, height: 54, borderRadius: 18, backgroundColor: num.trim().length < 4 ? '#cbd5d3' : C.teal, alignItems: 'center', justifyContent: 'center' }}>
          <T w="b" style={{ color: '#fff', fontSize: 16 }}>שמירה</T>
        </Press>
        <T style={{ color: C.sub, fontSize: 12, textAlign: 'center', marginTop: 10 }}>נשמר רק בטלפון שלכם</T>
      </Sheet>
    </View>
  );
}

// שיתוף עם המשפחה: קוד משפחה אחד, וכולם רואים ומעדכנים את אותה רשימה
const fmtCode = (c: string) => c.slice(0, 5) + '-' + c.slice(5);
function ShareSection({ store }: { store: Store }) {
  const { code, status, createFamily, joinFamily, leaveFamily } = store.sync;
  const [mode, setMode] = useState<'none' | 'join'>('none');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setErr('');
    try { await f(); setMode('none'); setInput(''); }
    catch (e) { setErr(String(e).includes('nofamily') ? 'לא מצאנו משפחה עם הקוד הזה. כדאי לבדוק שהוקלד נכון.' : 'אין חיבור לאינטרנט כרגע. אפשר לנסות שוב בעוד רגע.'); }
    finally { setBusy(false); }
  };
  const meMissing = code && store.data.members.length > 0 && !store.data.members.some((m) => m.id === store.data.me);
  const statusText = { off: '', ok: '✓ מסונכרן עם המשפחה', syncing: 'מסנכרן…', offline: 'אין חיבור כרגע. השינויים יישלחו כשיחזור החיבור.', error: 'המשפחה הזאת לא נמצאה בשרת.' }[status];

  if (code) {
    return (
      <View style={[card, { padding: 16, gap: 10 }]}>
        <T w="b" style={{ fontSize: 16 }}>👨‍👩‍👧 הרשימה משותפת עם המשפחה</T>
        <T style={{ fontSize: 13, color: C.sub }}>כל מי שמצטרף עם הקוד הזה רואה ומעדכן את אותה רשימה.</T>
        <View style={{ backgroundColor: '#eef6f5', borderRadius: 14, padding: 12, alignItems: 'center' }}>
          <T w="b" style={{ fontSize: 24, letterSpacing: 3, color: C.teal, writingDirection: 'ltr' }} selectable>{fmtCode(code)}</T>
        </View>
        <Press
          onPress={() => Share.share({ message: `בואו נעשה רשימת קניות משותפת בסלסלה 🧺\nבמסך "המשפחה" לוחצים "יש לי קוד" ומקלידים: ${fmtCode(code)}` })}
          style={{ backgroundColor: C.teal, borderRadius: 14, padding: 13, alignItems: 'center' }}
        >
          <T w="b" style={{ color: '#fff', fontSize: 15 }}>לשלוח את הקוד למשפחה</T>
        </Press>
        {!!statusText && <T style={{ fontSize: 12, color: status === 'ok' ? C.teal : C.sub, textAlign: 'center' }}>{statusText}</T>}
        {meMissing && (
          <View style={{ gap: 8 }}>
            <T w="b" style={{ fontSize: 14 }}>מי אתם ברשימה?</T>
            <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
              {store.data.members.map((m) => (
                <Press key={m.id} onPress={() => store.setMe(m.id)} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, padding: 6, paddingHorizontal: 10, borderRadius: 20, backgroundColor: '#eef6f5' }}>
                  <Avatar m={m} size={28} />
                  <T style={{ fontSize: 14 }}>{m.name}</T>
                </Press>
              ))}
            </View>
            <T style={{ fontSize: 12, color: C.sub }}>לא ברשימה? אפשר להוסיף את עצמכם למטה, ואז לבחור.</T>
          </View>
        )}
        <Press onPress={leaveFamily} style={{ alignSelf: 'center', padding: 6 }}>
          <T style={{ fontSize: 12, color: '#9bb3b0', textDecorationLine: 'underline' }}>להפסיק לשתף בטלפון הזה</T>
        </Press>
      </View>
    );
  }

  return (
    <View style={[card, { padding: 16, gap: 10 }]}>
      <T w="b" style={{ fontSize: 16 }}>👨‍👩‍👧 רשימה אחת לכל המשפחה</T>
      <T style={{ fontSize: 13, color: C.sub }}>מה שמישהו מוסיף או מסמן, כולם רואים מיד בטלפון שלהם.</T>
      {mode === 'join' ? (
        <>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="הקוד שקיבלתם, למשל ABCDE-23456"
            placeholderTextColor="#8aa3a0"
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="קוד משפחה"
            style={{ fontFamily: F.r, fontSize: 18, padding: 12, borderRadius: 14, backgroundColor: '#eef6f5', color: C.ink, textAlign: 'center', letterSpacing: 2 }}
          />
          <T style={{ fontSize: 12, color: C.sub }}>שימו לב: הרשימה שבטלפון הזה תתחלף ברשימה של המשפחה.</T>
          <Press onPress={() => run(() => joinFamily(input))} disabled={busy || input.replace(/[^A-Za-z0-9]/g, '').length !== 10} style={{ backgroundColor: C.teal, borderRadius: 14, padding: 13, alignItems: 'center', opacity: busy || input.replace(/[^A-Za-z0-9]/g, '').length !== 10 ? 0.5 : 1 }}>
            <T w="b" style={{ color: '#fff', fontSize: 15 }}>{busy ? 'מצטרפים…' : 'להצטרף'}</T>
          </Press>
          <Press onPress={() => { setMode('none'); setErr(''); }} style={{ alignSelf: 'center', padding: 6 }}>
            <T style={{ fontSize: 13, color: C.sub }}>ביטול</T>
          </Press>
        </>
      ) : (
        <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
          <Press onPress={() => run(createFamily)} disabled={busy} style={{ flex: 1, backgroundColor: C.teal, borderRadius: 14, padding: 13, alignItems: 'center' }}>
            <T w="b" style={{ color: '#fff', fontSize: 15 }}>{busy ? 'רגע…' : 'לשתף את הרשימה'}</T>
          </Press>
          <Press onPress={() => setMode('join')} style={{ flex: 1, backgroundColor: '#eef6f5', borderRadius: 14, padding: 13, alignItems: 'center' }}>
            <T w="b" style={{ color: C.teal, fontSize: 15 }}>יש לי קוד</T>
          </Press>
        </View>
      )}
      {!!err && <T style={{ fontSize: 13, color: '#b45309' }}>{err}</T>}
    </View>
  );
}

// מחיקת כל מה שבטלפון והתחלה מחדש: לחיצה ראשונה רק שואלת
function ResetButton({ store }: { store: Store }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (!ask) return; const t = setTimeout(() => setAsk(false), 5000); return () => clearTimeout(t); }, [ask]);
  return (
    <Press onPress={() => { if (!ask) return setAsk(true); store.sync.leaveFamily(); store.reset(); }} style={{ alignSelf: 'center', padding: 12 }}>
      <T style={{ fontSize: 13, color: ask ? '#b45309' : '#9bb3b0', textDecorationLine: 'underline' }}>
        {ask ? 'בטוחים? לחיצה נוספת תמחק את הרשימה מהטלפון הזה' : 'למחוק הכול ולהתחיל מחדש'}
      </T>
    </Press>
  );
}

export function FamilyScreen({ store, topPad }: { store: Store; topPad: number }) {
  const [sel, setSel] = useState<Member | null>(null);
  const [nm, setNm] = useState('');
  return (
    <View>
      <Title topPad={topPad} title="המשפחה שלי" sub="לחצו על מישהו כדי לבחור אווטר או תמונה." />
      <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 12 }}>
        <ShareSection store={store} />
        {store.data.members.map((m, i) => {
          const n = store.data.items.filter((x) => x.by === m.id).length;
          return (
            <PopIn key={m.id} delay={40 * i}>
              <Press onPress={() => setSel(m)} style={[card, { flexDirection: 'row-reverse', alignItems: 'center', gap: 14, padding: 14 }]}>
                <Avatar m={m} size={54} ring="#fff" />
                <View style={{ flex: 1 }}>
                  <T w="b" style={{ fontSize: 17 }}>{m.name}{store.data.me === m.id ? ' (אני)' : ''}</T>
                  <T style={{ fontSize: 13, color: C.sub }}>הוסיף/ה {n} מוצרים · {levelOf(store.data.points[m.id] ?? 0).cur.emoji} {store.data.points[m.id] ?? 0} נקודות</T>
                </View>
                <Icon d={P.edit} size={20} color={C.sub} />
              </Press>
            </PopIn>
          );
        })}
        <View style={[card, { padding: 6, flexDirection: 'row-reverse', alignItems: 'center' }]}>
          <TextInput
            value={nm}
            onChangeText={setNm}
            placeholder="הוספת בן/בת משפחה"
            placeholderTextColor="#8aa3a0"
            accessibilityLabel="שם בן משפחה חדש"
            style={[{ flex: 1, fontFamily: F.r, fontSize: 16, padding: 12, color: C.ink }, rtl]}
          />
          <Press
            onPress={() => { if (nm.trim()) { store.addMember(nm, AVATARS[(store.data.members.length * 3) % AVATARS.length].id); setNm(''); } }}
            label="הוספה"
            style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon d={P.plus} color="#fff" sw={2.6} />
          </Press>
        </View>
        <CardsSection store={store} />
        <T style={{ fontSize: 11, color: '#9bb3b0', textAlign: 'center' }}>{AVATAR_CREDIT}</T>
        <ResetButton store={store} />
      </View>
      <MemberSheet m={sel} store={store} onClose={() => setSel(null)} />
    </View>
  );
}
