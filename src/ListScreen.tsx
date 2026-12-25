// המסך הראשי: כותרת, כרטיס "הכי זול עכשיו" ותיקיות לפי קטגוריות
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Linking, Platform, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CAT_EMOJI, fullOrder, CATS, CatKey, Item, Trip, catOf, compare, emojiFor, mapsUrl, splitList, wazeUrl, monthSaved, heroSaving, pricesAge } from './data';
import { makerOf, productOptions, useCatalog } from './catalog';
import { useStorePrices } from './storePrices';
import { ProductPicker, useAdder } from './AddSheet';
import { Avatar, C, F, GRAD, Icon, P, PopIn, Press, Sheet, T, card, rtl } from './ui';
import { Store, near } from './store';
import { LocChip } from './LocationSheet';
import { fmtKm } from './geo';

const PIN = 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z';
export const WAZE = '#33ccff';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'לילה טוב';
  if (h < 12) return 'בוקר טוב';
  if (h < 17) return 'צהריים טובים';
  if (h < 21) return 'ערב טוב';
  return 'לילה טוב';
}

// מספר שרץ אל הערך החדש
function useCount(target: number) {
  const v = useState(() => new Animated.Value(target))[0];
  const [shown, setShown] = useState(target);
  useEffect(() => {
    const id = v.addListener(({ value }) => setShown(value));
    Animated.timing(v, { toValue: target, duration: 650, useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [target]);
  return Math.round(shown);
}

// כפתורי ניווט: Waze בצבע שלו ו-Google Maps
export function NavButtons({ place, vertical }: { place: string; vertical?: boolean }) {
  const base = { height: 44, borderRadius: 14, flexDirection: 'row-reverse' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, paddingHorizontal: 14 };
  return (
    <View style={{ flexDirection: vertical ? 'column' : 'row-reverse', gap: 8 }}>
      <Press label={'ניווט עם Waze ל' + place} onPress={() => Linking.openURL(wazeUrl(place))} style={[base, { backgroundColor: WAZE, minWidth: 108 }]}>
        <Icon d={P.nav} size={17} color="#05364a" sw={2.4} />
        <T w="b" style={{ color: "#05364a", fontSize: 15 }}>Waze</T>
      </Press>
      <Press label={'ניווט עם Google Maps ל' + place} onPress={() => Linking.openURL(mapsUrl(place))} style={[base, { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#dadce0', minWidth: 108 }]}>
        <Icon d={PIN} size={17} color="#ea4335" sw={2.2} />
        <T w="b" style={{ color: '#1a73e8', fontSize: 15 }}>Maps</T>
      </Press>
    </View>
  );
}

export const PRICE_NOTE = 'מחירים ומבצעים מקבצי השקיפות שהרשתות מפרסמות לפי החוק. פירות וירקות נמכרים לפי משקל, והמחיר בקופה הוא הקובע.';

// שורה קטנה שמראה שהמחירים חיים: מתעדכנים כל שעה
export function PricesFresh({ light }: { light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 10 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#22c55e' }} />
      <T w="m" style={{ fontSize: 12, color: light ? 'rgba(255,255,255,.85)' : '#047857' }}>המחירים מתעדכנים כל שעה · עודכנו {pricesAge()}</T>
    </View>
  );
}

function PriceHero({ store, onCompare }: { store: Store; onCompare: () => void }) {
  const cat = useCatalog(); // כשהקטלוג המלא נטען או מתעדכן (כל שעה), ההשוואה מתחשבת מחדש
  const sp = useStorePrices(); // וגם כשמגיעים המחירים של הסניפים הקרובים
  const res = useMemo(() => compare(store.data.items, near(store.data)), [store.data.items, store.data.loc, store.data.radius, cat, sp]);
  const best = res[0];
  const hs = heroSaving(res, store.data.homeStore);
  const saving = hs.amount;
  const total = useCount(best?.total ?? 0);
  const save = useCount(saving);
  const left = store.data.items.filter((x) => !x.done).length;

  if (!left || !best)
    return (
      <View style={{ marginTop: 18, backgroundColor: 'rgba(255,255,255,.14)', borderRadius: 24, padding: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,.25)', gap: 10 }}>
        <T w="b" style={{ color: '#fff', fontSize: 18 }}>{!left ? 'הסל ריק' : 'אין רשתות קרובות'}</T>
        <T style={{ color: 'rgba(255,255,255,.85)' }}>{!left ? 'הוסיפו מוצרים ונראה לכם איפה הכי משתלם.' : 'נסו מרחק גדול יותר או מקום אחר.'}</T>
        {left ? <LocChip store={store} light /> : null}
      </View>
    );

  return (
    <View style={{ marginTop: 18, backgroundColor: '#fff', borderRadius: 26, padding: 18, shadowColor: '#021c1a', shadowOpacity: 0.3, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 10 }}>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
          <Icon d={P.bolt} size={16} color={C.amber} sw={2.4} />
          <T w="b" style={{ color: C.sub, fontSize: 13 }}>הכי משתלם לסל שלכם</T>
        </View>
        <T style={{ color: C.sub, fontSize: 12 }}>{best.dist} · {best.city}</T>
      </View>

      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T w="x" style={{ fontSize: 24 }}>{best.name}</T>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'baseline', gap: 6 }}>
            <T w="m" style={{ fontSize: 15, color: C.sub }}>בערך</T>
            <T w="x" style={{ fontSize: 38, color: C.teal, letterSpacing: -1, lineHeight: 44 }}>₪{total}</T>
          </View>
          <T w="b" style={{ fontSize: 14, color: '#047857' }}>{saving > 0 ? `חוסכים בערך ₪${save}` : hs.label}</T>
          {saving > 0 ? <T style={{ fontSize: 12, color: C.sub }}>{hs.label}</T> : null}
        </View>
        <NavButtons place={best.name + " " + best.city} vertical />
      </View>

      <Press onPress={onCompare} style={{ marginTop: 14, height: 46, borderRadius: 15, backgroundColor: C.bg, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <T w="b" style={{ color: C.teal, fontSize: 15 }}>השוואה בין {res.length} רשתות באזור</T>
        <T w="b" style={{ color: C.teal, fontSize: 18 }}>‹</T>
      </Press>
      <PricesFresh />
      <T style={{ fontSize: 11, color: '#8aa3a0', marginTop: 4 }}>{PRICE_NOTE}</T>
    </View>
  );
}

function Check({ done, color, onPress, label }: { done: boolean; color: string; onPress: () => void; label: string }) {
  const s = useState(() => new Animated.Value(done ? 1 : 0))[0];
  useEffect(() => {
    Animated.spring(s, { toValue: done ? 1 : 0, useNativeDriver: Platform.OS !== 'web', speed: 18, bounciness: 14 }).start();
  }, [done]);
  return (
    <Press onPress={onPress} label={label} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2.5, borderColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <Animated.View style={{ position: 'absolute', width: 28, height: 28, borderRadius: 14, backgroundColor: color, alignItems: 'center', justifyContent: 'center', transform: [{ scale: s }], opacity: s }}>
          <Icon d={P.check} size={16} color="#fff" sw={3.2} />
        </Animated.View>
      </View>
    </Press>
  );
}

function Row({ x, first, store, color, bg }: { x: Item; first: boolean; store: Store; color: string; bg: string }) {
  const by = store.data.members.find((m) => m.id === x.by);
  const weighed = catOf(x) === 'produce';
  const [pickOpen, setPickOpen] = useState(false);
  // החברה שנבחרה, או "הכי זול" כשלא משנה (רק למוצרים שיש להם כמה חברות)
  const opts = !weighed && !x.done ? productOptions(x.name, x.detail ?? '') : [];
  const maker = x.code ? makerOf(x.code) : undefined;
  const brandLabel = maker ?? (x.code ? 'מוצר מסוים' : opts.length ? 'הכי זול' : '');
  return (
    <PopIn>
      {opts.length || x.code ? (
        <Sheet open={pickOpen} onClose={() => setPickOpen(false)} title="איזו חברה?">
          <ProductPicker name={x.name} options={opts} current={x.code ?? ''} onPick={(c) => { store.setCode(x.id, c); setPickOpen(false); }} />
        </Sheet>
      ) : null}
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderColor: C.line }}>
        <Check done={x.done} color={color} onPress={() => store.toggle(x.id)} label={x.done ? 'סימון כלא נקנה' : 'סימון כנקנה'} />
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: x.done ? 0.5 : 1 }}>
          {x.photo ? <Image source={{ uri: x.photo }} style={{ width: 44, height: 44 }} /> : <T style={{ fontSize: 24, lineHeight: 30 }}>{emojiFor(x)}</T>}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w="m" style={{ fontSize: 16, color: x.done ? '#8aa3a0' : C.ink, textDecorationLine: x.done ? 'line-through' : 'none' }}>{x.name}</T>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 5, marginTop: 2 }}>
            <Avatar m={by} size={18} ring="transparent" />
            <T style={{ fontSize: 12, color: C.sub, flexShrink: 1 }} numberOfLines={1}>{x.detail ? x.detail + ' · ' : ''}{by?.name ?? ''}{weighed ? ' · לפי משקל' : ''}</T>
          </View>
          {brandLabel ? (
            <Press label={'החברה: ' + brandLabel + '. לשינוי'} onPress={() => setPickOpen(true)} style={{ alignSelf: 'flex-end', marginTop: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: maker ? '#ede9fe' : '#e6f6f3', maxWidth: '100%' }}>
              <T w="m" style={{ fontSize: 12, color: maker ? '#5b21b6' : C.teal }} numberOfLines={1}>{brandLabel} ▾</T>
            </Press>
          ) : null}
        </View>
        {x.done ? (
          <Press onPress={() => store.remove(x.id)} label="מחיקה" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <Icon d={P.trash} size={18} color="#9bb3b0" />
          </Press>
        ) : (
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: C.bg, borderRadius: 14 }}>
            <Press onPress={() => store.inc(x.id)} label="יותר" style={qbtn}><T w="b" style={{ color: C.teal, fontSize: 20 }}>+</T></Press>
            <T w="b" style={{ minWidth: 20, textAlign: 'center', fontSize: 15 }}>{x.qty}</T>
            <Press onPress={() => store.dec(x.id)} label="פחות" style={qbtn}><T w="b" style={{ color: C.teal, fontSize: 20 }}>−</T></Press>
          </View>
        )}
      </View>
    </PopIn>
  );
}
const qbtn = { width: 38, height: 38, alignItems: 'center' as const, justifyContent: 'center' as const };

export function ListHeader({ store, onFamily, onCompare, topPad }: { store: Store; onFamily: () => void; onCompare: () => void; topPad: number }) {
  const { members, familyName, me } = store.data;
  const meM = members.find((m) => m.id === me);
  return (
    <LinearGradient colors={GRAD} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ paddingTop: topPad + 14, paddingHorizontal: 18, paddingBottom: 22, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 }}>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <T style={{ color: 'rgba(255,255,255,.8)', fontSize: 14 }}>{greeting()}{meM?.name ? `, ${meM.name}` : ''}</T>
          <T w="x" style={{ color: '#fff', fontSize: 30, letterSpacing: -0.5 }}>{familyName || 'הרשימה שלנו'}</T>
        </View>
        <Press onPress={onFamily} label="המשפחה" style={{ flexDirection: 'row' }}>
          {members.slice(0, 4).map((m, i) => (
            <View key={m.id} style={{ marginLeft: i ? -12 : 0 }}>
              <Avatar m={m} size={42} ring="#fff" />
            </View>
          ))}
        </Press>
      </View>
      <PriceHero store={store} onCompare={onCompare} />
    </LinearGradient>
  );
}

// תיקייה אחת: כל המוצרים של קטגוריה, והוספה ישירה אליה
function CategorySheet({ cat, store, onClose }: { cat: CatKey | null; store: Store; onClose: () => void }) {
  const [name, setName] = useState('');
  const { add: addMany, picker } = useAdder(store);
  const c = cat ? CATS[cat] : null;
  const items = cat ? store.data.items.filter((x) => catOf(x) === cat).sort((a, b) => Number(a.done) - Number(b.done) || b.addedAt - a.addedAt) : [];
  const add = () => {
    if (!cat || !name.trim()) return;
    addMany(splitList(name), undefined, cat);
    setName('');
  };
  return (
    <Sheet open={!!cat} onClose={onClose} title={c ? CAT_EMOJI[cat!] + '  ' + c.name : ''}>
      {c && picker ? (
        <ScrollView keyboardShouldPersistTaps="handled">{picker}</ScrollView>
      ) : c ? (
        <View style={{ flexShrink: 1 }}>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: C.bg, borderRadius: 18, padding: 6, marginBottom: 12 }}>
            <TextInput
              value={name}
              onChangeText={setName}
              onSubmitEditing={add}
              placeholder={'מה חסר ב' + c.name + '?'}
              placeholderTextColor="#8aa3a0"
              accessibilityLabel="שם המוצר"
              returnKeyType="done"
              style={[{ flex: 1, fontFamily: F.r, fontSize: 16, padding: 12, color: C.ink }, rtl]}
            />
            <Press onPress={add} label="הוספה" style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: c.color, alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={P.plus} color="#fff" sw={2.6} />
            </Press>
          </View>
          <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
            {items.length ? (
              <View style={[card, { overflow: 'hidden', marginBottom: 6 }]}>
                {items.map((x, i) => <Row key={x.id} x={x} first={i === 0} store={store} color={c.color} bg={c.bg} />)}
              </View>
            ) : (
              <T style={{ textAlign: 'center', color: C.sub, paddingVertical: 24 }}>התיקייה ריקה. מה חסר?</T>
            )}
            {cat === 'produce' ? <T style={{ fontSize: 12, color: '#8aa3a0', marginTop: 8 }}>פירות וירקות נמכרים לפי משקל, ולכן המחיר שלהם הוא הערכה בלבד.</T> : null}
          </ScrollView>
        </View>
      ) : null}
    </Sheet>
  );
}

// סיום קנייה: איפה קניתם? ← כמה חסכתם
function FinishSheet({ open, store, onClose }: { open: boolean; store: Store; onClose: () => void }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const close = () => { setTrip(null); onClose(); };
  const n = store.data.items.filter((x) => x.done).length;
  const home = store.data.homeStore;
  const month = monthSaved(store.data.trips);
  const close5 = near(store.data);
  const homeChips = close5.slice(0, 10).map((n) => n.chain);
  if (home && !homeChips.includes(home)) homeChips.unshift(home);
  return (
    <Sheet open={open} onClose={close} title={trip ? 'הקנייה נשמרה' : 'סיימתם לקנות? 🛒'}>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 12 }}>
        {trip ? (
          <PopIn>
            <LinearGradient colors={trip.saved > 0 ? ['#059669', '#10b981', '#34d399'] : GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 22, alignItems: 'center' }}>
              <T style={{ fontSize: 44, lineHeight: 52 }}>{trip.saved > 0 ? '💰' : '🛒'}</T>
              {trip.saved > 0 ? (
                <>
                  <T w="b" style={{ color: 'rgba(255,255,255,.9)', fontSize: 15 }}>חסכתם בקנייה הזאת בערך</T>
                  <T w="x" style={{ color: '#fff', fontSize: 52, lineHeight: 60 }}>₪{trip.saved}</T>
                </>
              ) : (
                <T w="x" style={{ color: '#fff', fontSize: 22, textAlign: 'center' }}>הקנייה נשמרה</T>
              )}
              <T style={{ color: '#fff', fontSize: 14, textAlign: 'center' }}>{trip.store} · {trip.count} מוצרים · בערך ₪{trip.total}</T>
              <T style={{ color: 'rgba(255,255,255,.9)', fontSize: 13, textAlign: 'center', marginTop: 2 }}>{trip.baseLabel}{trip.saved > 0 ? ` (בערך ₪${trip.baseline})` : ''}</T>
            </LinearGradient>
            <View style={[card, { padding: 16, marginTop: 12, alignItems: 'center' }]}>
              <T style={{ color: C.sub, fontSize: 14 }}>סך הכול חסכתם החודש</T>
              <T w="x" style={{ fontSize: 30, color: '#047857' }}>₪{month}</T>
            </View>
            <Press onPress={close} style={{ marginTop: 12, height: 54, borderRadius: 18, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}>
              <T w="b" style={{ color: '#fff', fontSize: 17 }}>מעולה</T>
            </Press>
          </PopIn>
        ) : (
          <>
            <View style={{ backgroundColor: C.bg, borderRadius: 18, padding: 14, gap: 8 }}>
              <T w="b" style={{ fontSize: 14 }}>1. איפה אתם קונים בדרך כלל?</T>
              <T style={{ fontSize: 12, color: C.sub }}>לעומתה נחשב את החיסכון. אם לא תבחרו, נשווה לממוצע של הרשתות.</T>
              <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 }}>
                {homeChips.map((name) => (
                  <Press key={name} onPress={() => store.setHomeStore(home === name ? undefined : name)} style={{ paddingHorizontal: 12, height: 34, borderRadius: 12, justifyContent: 'center', backgroundColor: home === name ? C.teal : '#fff' }}>
                    <T w="m" style={{ fontSize: 13, color: home === name ? '#fff' : C.ink }}>{name}</T>
                  </Press>
                ))}
              </View>
            </View>
            <T w="b" style={{ fontSize: 15, marginTop: 4 }}>2. ואיפה קניתם הפעם? (סימנתם {n} מוצרים)</T>
            {close5.map((s) => (
              <Press key={s.chain} label={'קניתי ב' + s.chain} onPress={() => setTrip(store.finishTrip(s.chain))} style={[card, { flexDirection: 'row-reverse', alignItems: 'center', padding: 14, gap: 10 }]}>
                <T w="b" style={{ flex: 1, fontSize: 16 }}>{s.chain}</T>
                {home === s.chain ? <T style={{ fontSize: 12, color: C.sub }}>הקבועה שלנו</T> : null}
                <T style={{ fontSize: 13, color: C.sub }}>{fmtKm(s.km)}</T>
              </Press>
            ))}
            <Press onPress={() => { store.clearDone(); close(); }} style={{ alignSelf: 'center', padding: 10 }}>
              <T style={{ color: C.sub, fontSize: 13, textDecorationLine: 'underline' }}>רק לנקות את מה שנקנה, בלי לחשב</T>
            </Press>
            <T style={{ fontSize: 11, color: '#8aa3a0', textAlign: 'center' }}>החיסכון הוא הערכה לפי מחירי הרשתות, לא לפי הקבלה.</T>
          </>
        )}
      </ScrollView>
    </Sheet>
  );
}

// סדר המעברים בסופר (בהשראת Bring!): התיקיות מוצגות לפי הדרך שעוברים בסופר
function AisleSheet({ open, store, onClose }: { open: boolean; store: Store; onClose: () => void }) {
  const order = fullOrder(store.data.catOrder);
  const arrow = (k: CatKey, dir: -1 | 1, off: boolean) => (
    <Press label={dir < 0 ? 'למעלה' : 'למטה'} disabled={off} onPress={() => store.moveCat(k, dir)} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: off ? 'transparent' : '#fff', alignItems: 'center', justifyContent: 'center' }}>
      <T style={{ fontSize: 16, color: off ? '#cbd5d3' : C.teal }}>{dir < 0 ? '▲' : '▼'}</T>
    </Press>
  );
  return (
    <Sheet open={open} onClose={onClose} title="הסדר בסופר שלנו">
      <T style={{ color: C.sub, fontSize: 14, marginBottom: 12 }}>מה פוגשים קודם בסופר? ככה הרשימה תלך איתכם מהכניסה ועד הקופה.</T>
      <View style={{ gap: 8 }}>
        {order.map((k, i) => (
          <View key={k} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, backgroundColor: CATS[k].bg, borderRadius: 18, padding: 8, paddingRight: 14 }}>
            <T w="x" style={{ fontSize: 15, color: CATS[k].color, width: 18 }}>{i + 1}</T>
            <T style={{ fontSize: 24 }}>{CAT_EMOJI[k]}</T>
            <T w="b" style={{ flex: 1, fontSize: 16 }}>{CATS[k].name}</T>
            {arrow(k, -1, i === 0)}
            {arrow(k, 1, i === order.length - 1)}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row-reverse', gap: 10, marginTop: 16 }}>
        <Press onPress={onClose} style={{ flex: 1, height: 52, borderRadius: 18, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}>
          <T w="b" style={{ color: '#fff', fontSize: 16 }}>שמירה</T>
        </Press>
        {store.data.catOrder ? (
          <Press onPress={store.resetCatOrder} style={{ height: 52, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' }}>
            <T w="m" style={{ color: C.sub, textDecorationLine: 'underline' }}>לסדר הרגיל</T>
          </Press>
        ) : null}
      </View>
    </Sheet>
  );
}

export function ListBody({ store }: { store: Store }) {
  const [open, setOpen] = useState<CatKey | null>(null);
  const { width } = useWindowDimensions();
  const cols = width >= 900 ? 3 : 2;
  const doneCount = store.data.items.filter((x) => x.done).length;
  const [finish, setFinish] = useState(false);
  const [aisles, setAisles] = useState(false);
  const order = fullOrder(store.data.catOrder);
  // מחלקה עם מוצרים: כרטיס גדול. מחלקה ריקה: כפתור קטן בשורת "עוד מחלקות", כדי שהמסך לא יתמלא בכרטיסים ריקים
  const used = new Set(store.data.items.map(catOf));
  const full = order.filter((k) => used.has(k));
  const empty = order.filter((k) => !used.has(k));

  return (
    <View style={{ paddingHorizontal: 14, paddingTop: 20 }}>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'baseline', justifyContent: 'space-between', marginHorizontal: 4, marginBottom: 12 }}>
        <T w="x" style={{ fontSize: 20 }}>הרשימה שלנו</T>
        <T style={{ color: C.sub, fontSize: 13 }}>{((n) => (n === 1 ? 'מוצר אחד לקנות' : n ? `${n} מוצרים לקנות` : 'הרשימה ריקה'))(store.data.items.filter((x) => !x.done).length)}</T>
      </View>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12 }}>
        {full.map((k, i) => {
          const c = CATS[k];
          const all = store.data.items.filter((x) => catOf(x) === k);
          const todo = all.filter((x) => !x.done);
          return (
            <PopIn key={k} delay={40 * i} style={{ width: `${100 / cols - 3}%` as any, flexGrow: 1 }}>
              <Press label={c.name} onPress={() => setOpen(k)} style={{ backgroundColor: c.bg, borderRadius: 26, padding: 14, minHeight: 138 }}>
                <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <T style={{ fontSize: 34, lineHeight: 42 }}>{CAT_EMOJI[k]}</T>
                  {todo.length ? (
                    <View style={{ minWidth: 28, height: 28, borderRadius: 14, backgroundColor: c.color, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}>
                      <T w="b" style={{ color: '#fff', fontSize: 14, textAlign: 'center' }}>{todo.length}</T>
                    </View>
                  ) : null}
                </View>
                <T w="b" style={{ fontSize: 16, marginTop: 6, color: C.ink }}>{c.name}</T>
                <T numberOfLines={1} style={{ fontSize: 13, color: c.color, marginTop: 2 }}>
                  {todo.length ? todo.map((x) => x.name).join(' · ') : all.length ? 'הכול נקנה ✓' : 'ריק'}
                </T>
              </Press>
            </PopIn>
          );
        })}
      </View>
      {empty.length ? (
        <View style={{ marginTop: full.length ? 18 : 0 }}>
          <T w="b" style={{ fontSize: 14, color: C.sub, marginHorizontal: 4, marginBottom: 8 }}>{full.length ? 'עוד מחלקות' : 'המחלקות בסופר'}</T>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
            {empty.map((k) => (
              <Press key={k} label={CATS[k].name} onPress={() => setOpen(k)} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: 14, backgroundColor: CATS[k].bg }}>
                <T style={{ fontSize: 17 }}>{CAT_EMOJI[k]}</T>
                <T w="m" style={{ fontSize: 14, color: CATS[k].color }}>{CATS[k].name}</T>
              </Press>
            ))}
          </View>
        </View>
      ) : null}
      {doneCount ? (
        <Press onPress={() => setFinish(true)} style={{ alignSelf: 'center', marginTop: 18, paddingHorizontal: 22, height: 52, borderRadius: 999, backgroundColor: C.teal, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
          <T style={{ fontSize: 18 }}>🛒</T>
          <T w="b" style={{ color: '#fff', fontSize: 16 }}>סיימתי לקנות ({doneCount})</T>
        </Press>
      ) : null}
      <Press onPress={() => setAisles(true)} style={{ alignSelf: 'center', marginTop: 14, padding: 8, flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
        <T style={{ fontSize: 14 }}>↕️</T>
        <T w="m" style={{ fontSize: 13, color: C.sub }}>{store.data.catOrder ? 'מסודר לפי הסופר שלכם' : 'לסדר לפי המעברים בסופר'}</T>
      </Press>
      <AisleSheet open={aisles} store={store} onClose={() => setAisles(false)} />
      <CategorySheet cat={open} store={store} onClose={() => setOpen(null)} />
      <FinishSheet open={finish} store={store} onClose={() => setFinish(false)} />
    </View>
  );
}
