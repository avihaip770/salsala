// גיליון "+": הוספה בכתיבה או בקול, במצלמה, מהגלריה או מהקבועים (כולל עריכת הקבועים)
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, ScrollView, Switch, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Parsed, brain } from './brain';
import * as ImagePicker from 'expo-image-picker';
import { CATS, CatKey, VariantGroup, categorize, emojiFor, splitList, variantsFor } from './data';
import { C, F, GRAD, Icon, P, PopIn, Press, T, Sheet, rtl } from './ui';
import { Store } from './store';
import { RECIPES, Recipe } from './recipes';
import { useListen } from './listen';
import { Prod, checkName, productByKey, productOptions } from './catalog';
import { knownWord } from './taxonomy';

export async function pickPhoto(from: 'camera' | 'library'): Promise<string | undefined> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 };
  if (from === 'camera') {
    if (Platform.OS === 'web') return pickPhoto('library');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return undefined;
    const r = await ImagePicker.launchCameraAsync(opts);
    return r.canceled ? undefined : r.assets[0].uri;
  }
  const r = await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled ? undefined : r.assets[0].uri;
}

export function StapleTile({ name, photo, size = 96, count, bell }: { name: string; photo?: string; size?: number; count?: number; bell?: boolean }) {
  const c = CATS[categorize(name)];
  return (
    <View style={{ width: size, alignItems: 'center' }}>
      <View style={{ width: size, height: size, borderRadius: 24, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {photo ? <Image source={{ uri: photo }} style={{ width: size, height: size }} /> : <T style={{ fontSize: size * 0.46, lineHeight: size * 0.62, textAlign: 'center' }}>{emojiFor({ name })}</T>}
        {count ? (
          <View style={{ position: 'absolute', top: 6, left: 6, minWidth: 26, height: 26, borderRadius: 13, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
            <T w="b" style={{ color: '#fff', fontSize: 13, textAlign: 'center' }}>{count}</T>
          </View>
        ) : null}
        {bell ? <T style={{ position: 'absolute', top: 5, right: 7, fontSize: 14 }}>🔔</T> : null}
      </View>
      <T w="m" numberOfLines={1} style={{ fontSize: 13, marginTop: 6, textAlign: 'center' }}>{name}</T>
    </View>
  );
}

// בחירת גרסה: ביצים L, תבנית 12 וכו'
function DetailPicker({ name, groups, initial, onDone, onSkip }: { name: string; groups: VariantGroup[]; initial: number[]; onDone: (picks: number[]) => void; onSkip: () => void }) {
  const [picks, setPicks] = useState(initial);
  return (
    <View style={{ gap: 18 }}>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: CATS[categorize(name)].bg, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 30, lineHeight: 38 }}>{emojiFor({ name })}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T w="x" style={{ fontSize: 22 }}>{name}</T>
          <T style={{ color: C.sub, fontSize: 14 }}>איזה בדיוק?</T>
        </View>
      </View>
      {groups.map((g, gi) => (
        <View key={g.label}>
          <T w="b" style={{ fontSize: 15, marginBottom: 8 }}>{g.label}</T>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
            {g.options.map((o, oi) => {
              const on = picks[gi] === oi;
              return (
                <Press
                  key={o}
                  label={g.label + ' ' + o}
                  onPress={() => setPicks((p) => p.map((v, i) => (i === gi ? oi : v)))}
                  style={{ minWidth: 56, height: 46, paddingHorizontal: 16, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.teal : C.bg, borderWidth: 1.5, borderColor: on ? C.teal : '#d5e7e4' }}
                >
                  <T w="b" style={{ fontSize: 16, color: on ? '#fff' : C.ink }}>{o}</T>
                </Press>
              );
            })}
          </View>
        </View>
      ))}
      <Press onPress={() => onDone(picks)} style={{ height: 54, borderRadius: 18, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}>
        <T w="b" style={{ color: '#fff', fontSize: 17 }}>הוספה לרשימה</T>
      </Press>
      <Press onPress={onSkip} style={{ alignSelf: 'center', padding: 8 }}>
        <T style={{ color: C.sub, fontSize: 14 }}>לא משנה לי, להוסיף בלי פרטים</T>
      </Press>
    </View>
  );
}

// בחירת חברה / מוצר מסוים: כפתורי חברות למעלה, והמוצרים שלהן עם המחיר הזול ביותר באזור
export function ProductPicker({ name, options, current, onPick, onSkip }: { name: string; options: Prod[]; current?: string; onPick: (code: string) => void; onSkip?: () => void }) {
  const makers = [...new Set(options.map((p) => p.maker!))];
  const cur = current ? options.find((p) => p.key === current) : undefined;
  const [mk, setMk] = useState<string | null>(cur?.maker ?? null);
  const shown = mk ? options.filter((p) => p.maker === mk) : options;
  const minPrice = (p: Prod) => Math.min(...[...p.by.values()].map((v) => v.price));
  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Press key={label} label={label} onPress={onPress} style={{ height: 40, paddingHorizontal: 14, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.teal : C.bg, borderWidth: 1.5, borderColor: on ? C.teal : '#d5e7e4' }}>
      <T w="b" style={{ fontSize: 14, color: on ? '#fff' : C.ink }}>{label}</T>
    </Press>
  );
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: CATS[categorize(name)].bg, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 30, lineHeight: 38 }}>{emojiFor({ name })}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T w="x" style={{ fontSize: 22 }}>{name}</T>
          <T style={{ color: C.sub, fontSize: 14 }}>איזו חברה?</T>
        </View>
      </View>
      <Press onPress={() => onPick('')} style={{ minHeight: 54, borderRadius: 18, backgroundColor: current === '' ? C.teal : '#e6f6f3', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 }}>
        <T w="b" style={{ color: current === '' ? '#fff' : C.teal, fontSize: 16 }}>לא משנה לי, הכי זול</T>
        <T style={{ color: current === '' ? '#fff' : C.sub, fontSize: 12 }}>בכל רשת נחשב המוצר הזול מאותו סוג ובגודל דומה</T>
      </Press>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
        {chip('כל החברות', mk === null, () => setMk(null))}
        {makers.map((m) => chip(m, mk === m, () => setMk(m)))}
      </View>
      <View style={{ gap: 8 }}>
        {shown.map((p) => {
          const on = p.key === current;
          return (
            <Press key={p.key} label={p.name} onPress={() => onPick(p.key)} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: on ? '#d1fae5' : C.bg, borderWidth: 1.5, borderColor: on ? C.teal : 'transparent' }}>
              <View style={{ flex: 1 }}>
                <T w="b" style={{ fontSize: 15 }} numberOfLines={2}>{p.name}</T>
                <T style={{ fontSize: 12, color: C.sub }}>{p.maker} · נמכר ב-{p.chains} רשתות</T>
              </View>
              <T w="b" style={{ fontSize: 15, color: C.teal }}>מ-₪{minPrice(p).toFixed(2)}</T>
            </Press>
          );
        })}
      </View>
      {onSkip ? (
        <Press onPress={onSkip} style={{ alignSelf: 'center', padding: 8 }}>
          <T style={{ color: C.sub, fontSize: 14 }}>דילוג</T>
        </Press>
      ) : null}
    </View>
  );
}

// שם שלא מצאנו בשום רשת: הודעה באדום, הצעות לשמות דומים, או להוסיף בכל זאת (למשל משהו שלא נמכר בסופר)
function UnknownPicker({ name, suggestions, onPick, onKeep, onCancel }: { name: string; suggestions: string[]; onPick: (n: string) => void; onKeep: () => void; onCancel: () => void }) {
  return (
    <View style={{ gap: 14 }}>
      <View style={{ backgroundColor: '#fee2e2', borderRadius: 18, padding: 14, gap: 4 }}>
        <T w="x" style={{ fontSize: 18, color: '#b91c1c' }}>לא מצאנו "{name}"</T>
        <T style={{ fontSize: 14, color: '#7f1d1d' }}>אין מוצר כזה באף רשת. אולי יש טעות בכתיבה?</T>
      </View>
      {suggestions.length ? (
        <View style={{ gap: 8 }}>
          <T w="b" style={{ fontSize: 15 }}>אולי התכוונת ל:</T>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
            {suggestions.map((x) => (
              <Press key={x} label={x} onPress={() => onPick(x)} style={{ minHeight: 46, paddingHorizontal: 16, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.teal }}>
                <T w="b" style={{ fontSize: 16, color: '#fff' }}>{x}</T>
              </Press>
            ))}
          </View>
        </View>
      ) : null}
      <Press onPress={onKeep} style={{ height: 50, borderRadius: 16, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <T w="b" style={{ fontSize: 15, color: C.ink }}>להוסיף "{name}" בכל זאת</T>
      </Press>
      <Press onPress={onCancel} style={{ alignSelf: 'center', padding: 8 }}>
        <T style={{ color: C.sub, fontSize: 14 }}>ביטול</T>
      </Press>
    </View>
  );
}

type Pending = { name: string; photo?: string; cat?: CatKey; qty?: number; detail?: string };

// הוספת מוצרים: מוצר עם גרסאות עובר קודם דרך בחירת הפרטים
export function useAdder(store: Store, onAdded?: (names: string[]) => void) {
  const [queue, setQueue] = useState<Pending[]>([]); // מחכים לבחירת פרטים (גודל, אחוז...)
  const [pickQ, setPickQ] = useState<Pending[]>([]); // מחכים לבחירת חברה
  const [unknownQ, setUnknownQ] = useState<(Pending & { sug: string[] })[]>([]); // שמות שלא מצאנו
  // שם מוכר: יש לו מוצר בקטלוג, הוא מילה מוכרת (ירקות, פירות...), או שהמשפחה כבר קנתה אותו
  const check = (x: Pending): string[] | null => {
    if (x.photo || knownWord(x.name) || store.data.staples.some((s) => s.name === x.name) || store.data.usual[x.name] || store.data.usualPick?.[x.name]) return null;
    const r = checkName(x.name);
    return r.known ? null : r.suggestions;
  };
  const optionsFor = (x: Pending) => productOptions(x.name, x.detail ?? '', (x.cat ?? categorize(x.name)) === 'produce');
  // שלב אחרון: אם יש כמה חברות, שואלים (או משתמשים במה שבחרו בפעם הקודמת)
  const place = (x: Pending): boolean => {
    const opts = optionsFor(x);
    if (!opts.length) { store.addItem(x.name, x.photo, x.cat, x.detail, x.qty); return true; }
    const last = store.data.usualPick?.[x.name];
    if (last === '*') { store.addItem(x.name, x.photo, x.cat, x.detail, x.qty, ''); return true; }
    if (last && productByKey(last)) { store.addItem(x.name, x.photo, x.cat, x.detail, x.qty, last); return true; }
    setPickQ((q) => [...q, x]);
    return false;
  };
  const add = (names: string[], photo?: string, cat?: CatKey) => {
    const direct: string[] = [];
    const ask: Pending[] = [];
    for (const n of names) {
      const sug = check({ name: n, photo });
      if (sug) setUnknownQ((q) => [...q, { name: n, photo, cat, sug }]);
      else if (variantsFor(n)) ask.push({ name: n, photo, cat });
      else if (place({ name: n, photo, cat })) direct.push(n);
    }
    if (direct.length) onAdded?.(direct);
    if (ask.length) setQueue((q) => [...q, ...ask]);
  };
  // מוצרים מההוספה בקול: מה שכבר ידוע נכנס ישר, ומה שחסרים בו פרטים עובר דרך הבחירה
  const addParsed = (list: Parsed[]) => {
    const direct: string[] = [];
    const ask: Pending[] = [];
    for (const x of list) {
      const sug = check({ name: x.name });
      if (sug) setUnknownQ((q) => [...q, { name: x.name, detail: x.detail, qty: x.qty, sug }]);
      else if (!x.detail && variantsFor(x.name)) ask.push({ name: x.name, qty: x.qty });
      else if (place({ name: x.name, detail: x.detail, qty: x.qty })) direct.push(x.name);
    }
    if (direct.length) onAdded?.(direct);
    if (ask.length) setQueue((q) => [...q, ...ask]);
  };
  const cur = queue[0];
  const v = cur ? variantsFor(cur.name) : null;
  const finish = (detail?: string) => {
    if (!cur) return;
    if (place({ ...cur, detail })) onAdded?.([cur.name + (detail ? ' ' + detail : '')]);
    setQueue((q) => q.slice(1));
  };
  const un = unknownQ[0];
  // בחרו הצעה: ממשיכים איתה כרגיל (פרטים, חברה). "בכל זאת": נכנס כמו שנכתב
  const unPick = (n?: string) => {
    if (!un) return;
    setUnknownQ((q) => q.slice(1));
    if (n === undefined) return;
    const x = { ...un, name: n };
    if (n !== un.name) {
      if (variantsFor(n)) { setQueue((q) => [...q, x]); return; }
      if (place(x)) onAdded?.([n]);
    } else {
      store.addItem(n, un.photo, un.cat, un.detail, un.qty);
      onAdded?.([n]);
    }
  };
  const pk = !cur ? pickQ[0] : undefined;
  const pickDone = (code?: string) => {
    if (!pk) return;
    store.addItem(pk.name, pk.photo, pk.cat, pk.detail, pk.qty, code);
    onAdded?.([pk.name + (pk.detail ? ' ' + pk.detail : '')]);
    setPickQ((q) => q.slice(1));
  };
  const picker = un ? (
    <UnknownPicker key={un.name + unknownQ.length} name={un.name} suggestions={un.sug} onPick={(n) => unPick(n)} onKeep={() => unPick(un.name)} onCancel={() => unPick(undefined)} />
  ) :
    cur && v ? (
      <DetailPicker
        key={cur.name + queue.length}
        name={cur.name}
        groups={v.groups}
        initial={v.groups.map((g) => {
          const last = store.data.lastDetail[v.key]?.find((x) => g.options.includes(x));
          return last ? g.options.indexOf(last) : g.def;
        })}
        onDone={(p) => {
          const chosen = v.groups.map((g, i) => g.options[p[i]]);
          store.rememberDetail(v.key, chosen);
          finish(chosen.join(' · '));
        }}
        onSkip={() => finish()}
      />
    ) : pk ? (
      <ProductPicker key={pk.name + pickQ.length} name={pk.name} options={optionsFor(pk)} onPick={(c) => pickDone(c)} onSkip={() => pickDone(undefined)} />
    ) : null;
  return { add, addParsed, picker };
}

// עיגול מיקרופון עם גלים שפועמים
function MicOrb({ active = true, onPress }: { active?: boolean; onPress?: () => void }) {
  const a = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (!active) { a.setValue(0); return; }
    const loop = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }));
    loop.start();
    return () => loop.stop();
  }, [active]);
  const ring = (delay: number) => {
    const v = a.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
    const p = Animated.modulo(Animated.add(v, delay), 1);
    return {
      position: 'absolute' as const, width: 120, height: 120, borderRadius: 60, backgroundColor: C.aqua,
      opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
      transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.6] }) }],
    };
  };
  return (
    <Press label={active ? 'הפסקת ההקלטה' : 'התחלת הקלטה'} onPress={onPress} style={{ height: 170, alignItems: 'center', justifyContent: 'center' }}>
      {active ? <Animated.View style={ring(0)} /> : null}
      {active ? <Animated.View style={ring(0.5)} /> : null}
      <LinearGradient colors={active ? GRAD : ['#cbd5d3', '#9fb3b0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' }}>
        <T style={{ fontSize: 42, lineHeight: 50 }}>🎙️</T>
      </LinearGradient>
    </Press>
  );
}

// מסך "תגידו מה צריך": מדברים ← האפליקציה מראה מה הבינה ← מאשרים
function VoiceView({ store, onAdd, onBack }: { store: Store; onAdd: (list: Parsed[]) => void; onBack: () => void }) {
  const [text, setText] = useState('');
  const [list, setList] = useState<Parsed[] | null>(null);
  const understand = async (t = text) => {
    if (!t.trim()) return;
    setList(await brain(t, store.data));
  };
  // מיקרופון אמיתי: מתחיל להקשיב מיד, מציג מה שהוא שומע, ונעצר לבד כשמפסיקים לדבר (ואז מבין לבד, בלי עוד לחיצה)
  const mic = useListen((final) => { setText(final); understand(final); }, setText, store.data.items.map((x) => x.name).concat(store.data.staples.map((x) => x.name)));
  useEffect(() => { if (mic.ok) mic.start(); return mic.stop; }, [mic.ok]);
  const patch = (i: number, p: Partial<Parsed> | null) =>
    setList((l) => (l ? (p ? l.map((x, k) => (k === i ? { ...x, ...p } : x)) : l.filter((_, k) => k !== i)) : l));

  if (list)
    return (
      <View style={{ gap: 10 }}>
        <T w="b" style={{ fontSize: 15, color: C.sub }}>שמעתי: "{text.trim()}"</T>
        <T w="x" style={{ fontSize: 20 }}>{list.length ? 'הבנתי ככה:' : 'לא הצלחתי להבין מוצרים. ננסה שוב?'}</T>
        {list.map((x, i) => (
          <PopIn key={x.name + i} delay={50 * i}>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, backgroundColor: C.bg, borderRadius: 18, padding: 10 }}>
              <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: CATS[categorize(x.name)].bg, alignItems: 'center', justifyContent: 'center' }}>
                <T style={{ fontSize: 24, lineHeight: 30 }}>{emojiFor({ name: x.name })}</T>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <T w="b" style={{ fontSize: 16 }}>{x.name}</T>
                <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  {x.detail ? (
                    <Press label={'הסרת ' + x.detail} onPress={() => patch(i, { detail: undefined, note: undefined, guessed: false })} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: x.guessed ? '#fef3c7' : '#d1fae5' }}>
                      <T w="m" style={{ fontSize: 12, color: x.guessed ? '#92400e' : '#065f46' }}>{x.detail}</T>
                      <T style={{ fontSize: 11, color: x.guessed ? '#92400e' : '#065f46' }}>✕</T>
                    </Press>
                  ) : variantsFor(x.name) ? (
                    <T style={{ fontSize: 12, color: C.sub }}>נשאל אתכם על הפרטים</T>
                  ) : null}
                  {x.note ? <T style={{ fontSize: 12, color: C.sub }}>{x.note}</T> : null}
                </View>
              </View>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
                <Press label="עוד אחד" onPress={() => patch(i, { qty: x.qty + 1 })} style={stepper}><T w="b" style={{ fontSize: 18 }}>+</T></Press>
                <T w="x" style={{ fontSize: 16, minWidth: 22, textAlign: 'center' }}>{x.qty}</T>
                <Press label="אחד פחות" onPress={() => patch(i, x.qty > 1 ? { qty: x.qty - 1 } : null)} style={stepper}><T w="b" style={{ fontSize: 18 }}>{x.qty > 1 ? '−' : '🗑'}</T></Press>
              </View>
            </View>
          </PopIn>
        ))}
        {list.length ? (
          <Press onPress={() => onAdd(list)} style={{ height: 56, borderRadius: 18, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
            <T w="b" style={{ color: '#fff', fontSize: 17 }}>להוסיף {list.length} מוצרים לרשימה</T>
          </Press>
        ) : null}
        <Press onPress={() => setList(null)} style={{ alignSelf: 'center', padding: 8 }}>
          <T w="m" style={{ color: C.teal }}>לתקן ולנסות שוב</T>
        </Press>
        <T style={{ fontSize: 11, color: '#8aa3a0', textAlign: 'center' }}>לחיצה על פרט (כמו מותג) מסירה אותו. ירוק = לפי מה שקניתם, צהוב = הצעה שלנו.</T>
      </View>
    );

  return (
    <View style={{ gap: 10 }}>
      <MicOrb active={mic.on} onPress={mic.on ? mic.stop : mic.start} />
      <T w="x" style={{ fontSize: 22, textAlign: 'center' }}>{mic.on ? 'מקשיב…' : mic.ok ? 'לחצו על המיקרופון ודברו' : 'תגידו מה צריך'}</T>
      {mic.err ? <T style={{ color: '#b45309', fontSize: 13, textAlign: 'center' }}>{mic.err}</T> : null}
      <T style={{ color: C.sub, fontSize: 14, textAlign: 'center' }}>למשל: "2 חלב 1.5 ליטר, את הביצים שאנחנו קונים בדרך כלל, ושקדי מרק"</T>
      <TextInput
        value={text}
        onChangeText={setText}
        autoFocus={!mic.ok}
        multiline
        placeholder={mic.ok ? 'מה שתגידו יופיע כאן (אפשר גם לכתוב)' : 'לחצו על המיקרופון במקלדת ודברו…'}
        placeholderTextColor="#8aa3a0"
        accessibilityLabel="מה צריך לקנות"
        style={[{ minHeight: 84, fontFamily: F.r, fontSize: 17, backgroundColor: C.bg, borderRadius: 18, padding: 14, color: C.ink, textAlignVertical: 'top' }, rtl]}
      />
      <Press onPress={() => understand()} style={{ height: 56, borderRadius: 18, backgroundColor: text.trim() ? C.teal : '#b9d3cf', alignItems: 'center', justifyContent: 'center' }}>
        <T w="b" style={{ color: '#fff', fontSize: 17 }}>הבנתי, תראו לי</T>
      </Press>
      <Press onPress={onBack} style={{ alignSelf: 'center', padding: 8 }}>
        <T style={{ color: C.sub, fontSize: 14 }}>חזרה</T>
      </Press>
    </View>
  );
}

const stepper = { width: 34, height: 34, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center' as const, justifyContent: 'center' as const };

export function AddSheet({ open, onClose, store }: { open: boolean; onClose: () => void; store: Store }) {
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [keep, setKeep] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  const [editId, setEditId] = useState<string | null>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [voice, setVoice] = useState(false);
  const [recipe, setRecipe] = useState(false);
  const { add, addParsed, picker } = useAdder(store, (n) => setAdded(n));

  useEffect(() => {
    if (!open) {
      setName('');
      setPhoto(undefined);
      setAdded([]);
      setRecipe(false);
      setEditId(null);
      setKeep(false);
      setVoice(false);
    }
  }, [open]);

  const submit = () => {
    const names = photo ? [name.trim()].filter(Boolean) : splitList(name);
    if (!names.length) return;
    if (keep) names.forEach((n) => store.saveStaple(n, photo));
    add(names, photo);
    setName('');
    setPhoto(undefined);
  };

  const grab = async (from: 'camera' | 'library') => {
    const uri = await pickPhoto(from);
    if (uri) {
      setPhoto(uri);
      setKeep(true);
    }
  };

  const inList = (n: string) => store.data.items.filter((x) => !x.done && x.name === n).reduce((t, x) => t + x.qty, 0);
  const edit = store.data.staples.find((s) => s.id === editId);

  let body: React.ReactNode;
  if (picker) body = picker;
  else if (recipe)
    body = <RecipeView store={store} onBack={() => setRecipe(false)} onAdd={(l) => { addParsed(l); setRecipe(false); }} />;
  else if (voice)
    body = <VoiceView store={store} onBack={() => setVoice(false)} onAdd={(l) => { addParsed(l); setVoice(false); }} />;
  else if (edit)
    body = (
      <View style={{ alignItems: 'center', gap: 14 }}>
        <StapleTile name={edit.name} photo={edit.photo} size={130} />
        <View style={{ flexDirection: 'row-reverse', gap: 10, alignSelf: 'stretch' }}>
          {(['camera', 'library'] as const).map((f) => (
            <Press key={f} onPress={async () => { const u = await pickPhoto(f); if (u) store.updateStaple(edit.id, { photo: u }); }} style={btn}>
              <Icon d={f === 'camera' ? P.camera : P.image} color={C.teal} />
              <T w="m" style={{ color: C.teal }}>{f === 'camera' ? 'צילום' : 'מהגלריה'}</T>
            </Press>
          ))}
        </View>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', backgroundColor: '#fff7ed', borderRadius: 16, padding: 12 }}>
          <T w="m" style={{ flex: 1 }}>🔔 התראה כשהמחיר יורד</T>
          <Switch value={!!edit.alert} onValueChange={(v) => store.updateStaple(edit.id, { alert: v })} trackColor={{ true: C.amber, false: '#cbd5d3' }} thumbColor="#fff" />
        </View>
        <View style={{ flexDirection: 'row-reverse', gap: 10, alignSelf: 'stretch' }}>
          <Press onPress={() => setEditId(null)} style={[btn, { backgroundColor: C.teal, borderColor: C.teal }]}>
            <T w="b" style={{ color: '#fff' }}>סיום</T>
          </Press>
          <Press onPress={() => { store.removeStaple(edit.id); setEditId(null); }} style={[btn, { borderColor: '#fecaca' }]}>
            <T w="m" style={{ color: '#b91c1c' }}>הסרה מהקבועים</T>
          </Press>
        </View>
      </View>
    );
  else
    body = (
      <>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: C.bg, borderRadius: 20, padding: 6 }}>
          {photo ? <Image source={{ uri: photo }} style={{ width: 46, height: 46, borderRadius: 14 }} /> : null}
          <TextInput
            ref={input}
            value={name}
            onChangeText={setName}
            onSubmitEditing={submit}
            placeholder="למשל: חלב, ביצים ולחם"
            placeholderTextColor="#8aa3a0"
            returnKeyType="done"
            autoFocus={Platform.OS === 'web'}
            accessibilityLabel="שם המוצר"
            style={[{ flex: 1, fontFamily: F.r, fontSize: 17, paddingHorizontal: 10, paddingVertical: 12, color: C.ink }, rtl]}
          />
          <Press
            label="הוספה בקול"
            onPress={() => setVoice(true)}
            style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}
          >
            <T style={{ fontSize: 20, lineHeight: 26 }}>🎙️</T>
          </Press>
          <Press onPress={submit} label="הוספה לרשימה" style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}>
            <Icon d={P.plus} color="#fff" sw={2.6} />
          </Press>
        </View>

        {added.length ? (
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 10 }}>
            <Icon d={P.check} size={18} color={C.teal} sw={3} />
            <T w="m" style={{ color: C.teal, flex: 1 }} numberOfLines={2}>נוסף לרשימה: {added.join(', ')}</T>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row-reverse', gap: 10, marginTop: 14 }}>
          <Press onPress={() => grab('camera')} style={btn}>
            <Icon d={P.camera} color={C.teal} />
            <T w="m" style={{ color: C.teal }}>צילום</T>
          </Press>
          <Press onPress={() => grab('library')} style={btn}>
            <Icon d={P.image} color={C.teal} />
            <T w="m" style={{ color: C.teal }}>גלריה</T>
          </Press>
          <Press onPress={() => setRecipe(true)} style={btn}>
            <T style={{ fontSize: 18 }}>📖</T>
            <T w="m" style={{ color: C.teal }}>מתכון</T>
          </Press>
        </View>

        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, backgroundColor: '#f0fdfa', borderRadius: 16, padding: 12 }}>
          <T w="m" style={{ flex: 1 }}>לשמור גם ב"קבועים שלי"</T>
          <Switch value={keep} onValueChange={setKeep} trackColor={{ true: C.aqua, false: '#cbd5d3' }} thumbColor="#fff" />
        </View>

        <View style={{ flexDirection: 'row-reverse', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 }}>
          <T w="b" style={{ fontSize: 18 }}>הקבועים שלי</T>
          <T style={{ fontSize: 12, color: C.sub }}>לחיצה מוסיפה · לחיצה ארוכה לעריכה</T>
        </View>
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12 }}>
          {store.data.staples.map((s) => (
            <Press key={s.id} label={'הוספת ' + s.name} onPress={() => add([s.name], s.photo)} onLongPress={() => setEditId(s.id)}>
              <StapleTile name={s.name} photo={s.photo} size={92} count={inList(s.name)} bell={s.alert} />
            </Press>
          ))}
        </View>
      </>
    );

  return (
    <Sheet open={open} onClose={onClose} title={picker ? 'פרטי המוצר' : recipe ? 'מה מבשלים?' : voice ? 'הוספה בקול' : edit ? 'עריכת קבוע' : 'מה נגמר בבית?'}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {body}
      </ScrollView>
    </Sheet>
  );
}

// מתכון לרשימה: בוחרים מתכון, מורידים את מה שכבר יש בבית, ומוסיפים בלחיצה.
// אפשר גם להדביק רשימת מצרכים מכל מתכון ברשת.
function RecipeView({ store, onBack, onAdd }: { store: Store; onBack: () => void; onAdd: (l: Parsed[]) => void }) {
  const [r, setR] = useState<Recipe | null>(null);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [paste, setPaste] = useState('');
  const pick = (x: Recipe) => { setR(x); setOff(new Set()); };
  if (r) {
    const take = r.items.filter((i) => !off.has(i));
    return (
      <View>
        <View style={{ alignItems: 'center', backgroundColor: r.bg, borderRadius: 24, paddingVertical: 16 }}>
          <T style={{ fontSize: 48, lineHeight: 58 }}>{r.emoji}</T>
          <T w="x" style={{ fontSize: 20 }}>{r.name}</T>
        </View>
        <T style={{ color: C.sub, fontSize: 14, marginVertical: 12, textAlign: 'center' }}>יש משהו בבית? לחצו עליו והוא יוסר</T>
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {r.items.map((i) => {
            const has = off.has(i);
            return (
              <Press key={i} label={i} onPress={() => { const n = new Set(off); has ? n.delete(i) : n.add(i); setOff(n); }}
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 42, borderRadius: 14, backgroundColor: has ? C.bg : '#fff', borderWidth: 1.5, borderColor: has ? 'transparent' : '#bfe7e1' }}>
                <T style={{ fontSize: 16, opacity: has ? 0.4 : 1 }}>{emojiFor({ name: i })}</T>
                <T w="m" style={{ fontSize: 15, color: has ? '#9bb3b0' : C.ink, textDecorationLine: has ? 'line-through' : 'none' }}>{i}</T>
              </Press>
            );
          })}
        </View>
        <Press disabled={!take.length} onPress={() => onAdd(take.map((name) => ({ name, qty: 1 })))} style={{ marginTop: 18, height: 54, borderRadius: 18, backgroundColor: take.length ? C.teal : '#cbd5d3', alignItems: 'center', justifyContent: 'center' }}>
          <T w="b" style={{ color: '#fff', fontSize: 16 }}>להוסיף {take.length} מצרכים לרשימה</T>
        </Press>
        <Press onPress={() => setR(null)} style={{ alignSelf: 'center', padding: 12 }}>
          <T w="m" style={{ color: C.sub }}>מתכון אחר</T>
        </Press>
      </View>
    );
  }
  return (
    <View>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 }}>
        {RECIPES.map((x, i) => (
          <PopIn key={x.key} delay={30 * i} style={{ width: '31%', flexGrow: 1 }}>
            <Press label={x.name} onPress={() => pick(x)} style={{ backgroundColor: x.bg, borderRadius: 20, paddingVertical: 14, alignItems: 'center' }}>
              <T style={{ fontSize: 34, lineHeight: 42 }}>{x.emoji}</T>
              <T w="b" style={{ fontSize: 14, marginTop: 2 }}>{x.name}</T>
            </Press>
          </PopIn>
        ))}
      </View>
      <T w="b" style={{ fontSize: 15, marginTop: 20, marginBottom: 8 }}>מצאתם מתכון ברשת?</T>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: C.bg, borderRadius: 18, padding: 6 }}>
        <TextInput
          value={paste}
          onChangeText={setPaste}
          multiline
          placeholder="הדביקו כאן את רשימת המצרכים"
          placeholderTextColor="#8aa3a0"
          accessibilityLabel="רשימת מצרכים מהמתכון"
          style={[{ flex: 1, fontFamily: F.r, fontSize: 15, padding: 10, minHeight: 48, maxHeight: 120, color: C.ink }, rtl]}
        />
        <Press disabled={!paste.trim()} label="הוספת המצרכים" onPress={async () => {
          const lines = paste.split(/\n/).map((l) => l.replace(/^[\s\-•*\d.)]+/, '').replace(/^(?:[\d½¼¾/]+\s*)?(?:כוסות|כוס|כפות|כפיות|כף|כפית|גרם|ק"ג|יחידות|קורט|חופן|חבילה|חבילות)\s+/, '').trim()).filter(Boolean).join(', ');
          const l = await brain(lines, store.data);
          if (l.length) { onAdd(l); setPaste(''); }
        }} style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: paste.trim() ? C.teal : '#cbd5d3', alignItems: 'center', justifyContent: 'center' }}>
          <Icon d={P.plus} color="#fff" sw={2.6} />
        </Press>
      </View>
      <Press onPress={onBack} style={{ alignSelf: 'center', padding: 12, marginTop: 4 }}>
        <T w="m" style={{ color: C.sub }}>חזרה</T>
      </Press>
    </View>
  );
}

const btn = {
  flex: 1, flexDirection: 'row-reverse' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8,
  borderWidth: 1.5, borderColor: '#bfe7e1', borderRadius: 18, paddingVertical: 14, minHeight: 52,
};
