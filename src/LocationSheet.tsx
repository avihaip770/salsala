// מאיפה משווים: המיקום שלי, עיר אחרת, ועד כמה ק"מ מוכנים לנסוע. הכול בחלון אחד.
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import { CITIES, DEFAULT_LOC, RADII, nearby, nearestPlace, searchPlaces, suggestRadius } from './geo';
import { C, F, PopIn, Press, Sheet, T, rtl } from './ui';
import { Store } from './store';

// הכפתור הקטן שמראה מאיפה משווים. לחיצה פותחת את החלון.
export function LocChip({ store, light }: { store: Store; light?: boolean }) {
  const [open, setOpen] = useState(false);
  const loc = store.data.loc ?? DEFAULT_LOC;
  const r = store.data.radius ?? 10;
  return (
    <>
      <Press label="שינוי מיקום ומרחק" onPress={() => setOpen(true)} style={{ alignSelf: 'flex-end', flexDirection: 'row-reverse', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: light ? 'rgba(255,255,255,.16)' : '#fff', borderWidth: light ? 0 : 1, borderColor: C.line }}>
        <T style={{ fontSize: 13 }}>📍</T>
        <T w="b" style={{ fontSize: 13, color: light ? '#fff' : C.ink }}>{loc.label}</T>
        <T style={{ fontSize: 13, color: light ? 'rgba(255,255,255,.85)' : C.sub }}>· עד {r} ק"מ</T>
        <T w="b" style={{ fontSize: 13, color: light ? '#fff' : C.teal }}>‹</T>
      </Press>
      <LocationSheet open={open} store={store} onClose={() => setOpen(false)} />
    </>
  );
}

// כתובת מקואורדינטות. בטלפון: שירות המפות המובנה של המכשיר. בדפדפן: OpenStreetMap (חינמי).
async function addressOf(lat: number, lng: number): Promise<string | undefined> {
  try {
    if (Platform.OS !== 'web') {
      const [a] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (!a) return;
      const street = [a.street, a.streetNumber].filter(Boolean).join(' ');
      const city = a.city ?? a.subregion ?? a.district;
      return [street, city].filter(Boolean).join(', ') || undefined;
    }
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=he&lat=${lat}&lon=${lng}`);
    const j = await r.json();
    const a = j.address ?? {};
    const street = [a.road, a.house_number].filter(Boolean).join(' ');
    const city = a.city ?? a.town ?? a.village ?? a.suburb;
    return [street, city].filter(Boolean).join(', ') || undefined;
  } catch {
    return undefined;
  }
}

function LocationSheet({ open, store, onClose }: { open: boolean; store: Store; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const loc = store.data.loc ?? DEFAULT_LOC;
  const r = store.data.radius ?? 10;
  const count = useMemo(() => nearby(loc.lat, loc.lng, r).length, [loc, r]);
  const sug = useMemo(() => (count ? undefined : suggestRadius(loc.lat, loc.lng, r)), [count, loc, r]);
  const list = q.trim() ? searchPlaces(q) : CITIES.filter((c) => c.big).slice(0, 8);

  // קודם שם זמני (העיר הקרובה), ומיד אחר כך כתובת אמיתית: רחוב ומספר, עיר
  const done = async (lat: number, lng: number) => {
    store.setLoc({ label: 'המיקום שלי', lat, lng, mine: true });
    const label = await addressOf(lat, lng);
    store.setLoc({ label: label ?? nearestPlace(lat, lng), lat, lng, mine: true });
  };

  // בדפדפן: שואלים את הדפדפן ישירות, עם זמן חיפוש ארוך ודיוק רגיל, ומסבירים בדיוק מה השתבש
  const mineWeb = () =>
    new Promise<void>((resolve) => {
      const g = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
      if (!g) { setErr('הדפדפן הזה לא תומך במיקום. אפשר לבחור עיר.'); return resolve(); }
      g.getCurrentPosition(
        (pos) => { done(pos.coords.latitude, pos.coords.longitude).finally(resolve); },
        (e) => {
          setErr(e.code === 1
            ? 'המיקום חסום. כדי לאפשר: הגדרות המחשב ← פרטיות ← שירותי מיקום, ולאשר לדפדפן. בינתיים אפשר לבחור עיר.'
            : 'לא הצלחנו לאתר את המיקום כרגע. נסו שוב בעוד רגע, או בחרו עיר.');
          resolve();
        },
        { enableHighAccuracy: false, timeout: 20000, maximumAge: 10 * 60 * 1000 },
      );
    });

  const mine = async () => {
    setErr('');
    setBusy(true);
    try {
      if (Platform.OS === 'web') return await mineWeb();
      const p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) {
        setErr(p.canAskAgain ? 'צריך לאשר גישה למיקום. לחצו שוב ובחרו "אישור".' : 'הגישה למיקום כבויה. אפשר להפעיל אותה בהגדרות הטלפון, או לבחור עיר.');
        return;
      }
      const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
      if (last) await done(last.coords.latitude, last.coords.longitude);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await done(pos.coords.latitude, pos.coords.longitude);
    } catch {
      setErr('לא הצלחנו לאתר את המיקום כרגע. נסו שוב בעוד רגע, או בחרו עיר.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="מאיפה משווים?">
      <Press onPress={mine} style={{ height: 54, borderRadius: 18, backgroundColor: loc.mine ? '#d1fae5' : C.bg, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {busy ? <ActivityIndicator color={C.teal} /> : <T style={{ fontSize: 18 }}>📍</T>}
        <T w="b" style={{ fontSize: 16, color: C.teal }}>{loc.mine ? `המיקום שלי ✓ (${loc.label})` : 'המיקום שלי'}</T>
      </Press>
      {err ? <T style={{ color: '#b91c1c', fontSize: 13, marginTop: 6, textAlign: 'center' }}>{err}</T> : null}

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="או חפשו עיר, מושב או קיבוץ"
        placeholderTextColor="#8aa3a0"
        accessibilityLabel="חיפוש עיר"
        style={[{ marginTop: 12, backgroundColor: C.bg, borderRadius: 16, fontFamily: F.r, fontSize: 16, padding: 13, color: C.ink }, rtl]}
      />
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {list.map((c) => {
          const on = !loc.mine && loc.label === c.name;
          return (
            <Press key={c.name} onPress={() => { store.setLoc({ label: c.name, lat: c.lat, lng: c.lng }); setQ(''); }} style={{ paddingHorizontal: 14, height: 40, borderRadius: 14, justifyContent: 'center', backgroundColor: on ? C.teal : '#fff', borderWidth: 1.5, borderColor: on ? C.teal : '#d6ebe8' }}>
              <T w="m" style={{ color: on ? '#fff' : C.ink }}>{c.name}</T>
            </Press>
          );
        })}
        {q.trim() && !list.length ? <T style={{ color: C.sub }}>לא מצאנו יישוב בשם הזה</T> : null}
      </View>

      <T w="b" style={{ fontSize: 15, marginTop: 18, marginBottom: 8 }}>עד כמה רחוק מוכנים לנסוע?</T>
      <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
        {RADII.map((k) => (
          <Press key={k} onPress={() => store.setRadius(k)} style={{ flex: 1, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: r === k ? C.teal : C.bg }}>
            <T w="b" style={{ color: r === k ? '#fff' : C.ink, fontSize: 15 }}>{k}</T>
            <T style={{ color: r === k ? 'rgba(255,255,255,.85)' : C.sub, fontSize: 11, lineHeight: 13 }}>ק"מ</T>
          </Press>
        ))}
      </View>

      <PopIn key={count + loc.label + r}>
        {count ? (
          <T w="b" style={{ textAlign: 'center', marginTop: 14, color: '#047857' }}>{count} רשתות בטווח שבחרתם</T>
        ) : sug ? (
          <Press onPress={() => store.setRadius(sug)} style={{ marginTop: 12, alignSelf: 'center', paddingHorizontal: 18, height: 42, borderRadius: 999, backgroundColor: '#fef3c7', justifyContent: 'center' }}>
            <T w="b" style={{ color: '#92400e' }}>אין רשתות עד {r} ק"מ · להרחיב ל-{sug} ק"מ</T>
          </Press>
        ) : (
          <T w="b" style={{ textAlign: 'center', marginTop: 14, color: '#b45309' }}>אין רשתות באזור הזה עדיין</T>
        )}
      </PopIn>
      <Press onPress={onClose} style={{ marginTop: 12, height: 54, borderRadius: 18, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}>
        <T w="b" style={{ color: '#fff', fontSize: 17 }}>סיום</T>
      </Press>
      <T style={{ fontSize: 10, color: '#a3b8b5', textAlign: 'center', marginTop: 8 }}>יישובים וכתובות: © OpenStreetMap contributors</T>
    </Sheet>
  );
}
