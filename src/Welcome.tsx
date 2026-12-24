// מסך פתיחה למשתמש חדש: איך קוראים לך, ורשימה חדשה או הצטרפות למשפחה עם קוד
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AVATARS } from './data';
import { Avatar, AvatarPreset, C, F, GRAD, PopIn, Press, T, card, rtl } from './ui';
import { Store } from './store';

// מבחר קטן להתחלה. את כל האווטרים אפשר לבחור אחר כך במסך "משפחה"
const PICKS = AVATARS.filter((a) => a.group === 'people').slice(0, 11).concat(AVATARS.filter((a) => a.group === 'animals').slice(0, 5));

const input = { fontFamily: F.r, fontSize: 18, padding: 14, borderRadius: 16, backgroundColor: '#eef6f5', color: C.ink } as const;

function Btn({ label, onPress, disabled, light }: { label: string; onPress: () => void; disabled?: boolean; light?: boolean }) {
  return (
    <Press onPress={onPress} disabled={disabled} style={{ backgroundColor: light ? '#eef6f5' : C.teal, borderRadius: 16, padding: 15, alignItems: 'center', opacity: disabled ? 0.5 : 1 }}>
      <T w="b" style={{ color: light ? C.teal : '#fff', fontSize: 16 }}>{label}</T>
    </Press>
  );
}

export function Welcome({ store }: { store: Store }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'name' | 'how' | 'join' | 'who'>('name');
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(PICKS[0]?.id ?? 'adventurer:Noa');
  const [fam, setFam] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [waited, setWaited] = useState(false);
  const clean = code.replace(/[^A-Za-z0-9]/g, '');

  // אחרי הצטרפות: מחכים שבני המשפחה יגיעו מהשרת (לכל היותר כמה שניות)
  useEffect(() => {
    if (step !== 'who') return;
    const t = setTimeout(() => setWaited(true), 6000);
    return () => clearTimeout(t);
  }, [step]);

  const join = async () => {
    setBusy(true); setErr('');
    try { await store.sync.joinFamily(clean); setStep('who'); }
    catch (e) { setErr(String(e).includes('nofamily') ? 'לא מצאנו משפחה עם הקוד הזה. כדאי לבדוק שהוקלד נכון.' : 'אין חיבור לאינטרנט כרגע. אפשר לנסות שוב בעוד רגע.'); }
    finally { setBusy(false); }
  };

  const members = store.data.members.filter((m) => m.name);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 36, paddingBottom: 56, paddingHorizontal: 24, alignItems: 'center' }}>
        <T style={{ fontSize: 54 }}>🧺</T>
        <T w="x" style={{ color: '#fff', fontSize: 32, marginTop: 6 }}>ברוכים הבאים</T>
        <T style={{ color: 'rgba(255,255,255,.88)', fontSize: 15, marginTop: 6, textAlign: 'center' }}>רשימת קניות אחת לכל המשפחה, ואיפה הכי זול לקנות אותה</T>
      </LinearGradient>

      <ScrollView keyboardShouldPersistTaps="handled" style={{ marginTop: -36 }} contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <PopIn key={step}>
          <View style={[card, { padding: 18, gap: 14 }]}>
            {step === 'name' && (
              <>
                <T w="b" style={{ fontSize: 19 }}>איך קוראים לך?</T>
                <TextInput value={name} onChangeText={setName} placeholder="השם שלך, למשל אמא או דני" placeholderTextColor="#8aa3a0" accessibilityLabel="השם שלך" autoFocus style={[input, rtl]} returnKeyType="next" onSubmitEditing={() => name.trim() && setStep('how')} />
                <T w="m" style={{ fontSize: 14, color: C.sub }}>ובחרו דמות (אפשר לשנות אחר כך)</T>
                <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                  {PICKS.map((a) => (
                    <Press key={a.id} label={a.label ?? 'דמות'} onPress={() => setAvatar(a.id)} style={{ borderRadius: 40, padding: 3, borderWidth: 3, borderColor: avatar === a.id ? C.teal : 'transparent' }}>
                      <AvatarPreset id={a.id} size={52} />
                    </Press>
                  ))}
                </View>
                <Btn label="המשך" onPress={() => setStep('how')} disabled={!name.trim()} />
              </>
            )}

            {step === 'how' && (
              <>
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
                  <Avatar m={{ id: 'x', name, avatar }} size={48} />
                  <T w="b" style={{ fontSize: 19, flex: 1 }}>נעים מאוד, {name.trim()}!</T>
                </View>
                <T w="b" style={{ fontSize: 16 }}>מישהו במשפחה כבר משתמש באפליקציה?</T>
                <Btn label="כן, יש לי קוד משפחה" onPress={() => setStep('join')} />
                <View style={{ height: 1, backgroundColor: '#e3eeec' }} />
                <T w="b" style={{ fontSize: 16 }}>או מתחילים רשימה חדשה</T>
                <TextInput value={fam} onChangeText={setFam} placeholder="שם המשפחה, למשל משפחת לוי" placeholderTextColor="#8aa3a0" accessibilityLabel="שם המשפחה" style={[input, rtl]} />
                <Btn label="להתחיל רשימה חדשה" light onPress={() => store.startFresh(name, avatar, fam.trim() || `המשפחה של ${name.trim()}`)} />
                <T style={{ fontSize: 12, color: C.sub, textAlign: 'center' }}>אפשר לשתף את הרשימה עם המשפחה בכל רגע, במסך "משפחה".</T>
                <Press onPress={() => setStep('name')} style={{ alignSelf: 'center', padding: 4 }}><T style={{ fontSize: 13, color: C.sub }}>חזרה</T></Press>
              </>
            )}

            {step === 'join' && (
              <>
                <T w="b" style={{ fontSize: 19 }}>הקוד שקיבלתם מהמשפחה</T>
                <TextInput value={code} onChangeText={setCode} placeholder="למשל ABCDE-23456" placeholderTextColor="#8aa3a0" autoCapitalize="characters" autoCorrect={false} autoFocus accessibilityLabel="קוד משפחה" style={[input, { textAlign: 'center', letterSpacing: 2 }]} />
                <Btn label={busy ? 'מצטרפים…' : 'להצטרף'} onPress={join} disabled={busy || clean.length !== 10} />
                {!!err && <T style={{ fontSize: 13, color: '#b45309' }}>{err}</T>}
                <Press onPress={() => { setStep('how'); setErr(''); }} style={{ alignSelf: 'center', padding: 4 }}><T style={{ fontSize: 13, color: C.sub }}>חזרה</T></Press>
              </>
            )}

            {step === 'who' && (
              <>
                <T w="b" style={{ fontSize: 19 }}>הצטרפתם ל{store.data.familyName || 'משפחה'} 🎉</T>
                {!members.length && !waited ? (
                  <View style={{ alignItems: 'center', padding: 16, gap: 8 }}>
                    <ActivityIndicator color={C.teal} />
                    <T style={{ color: C.sub }}>מביאים את הרשימה של המשפחה…</T>
                  </View>
                ) : (
                  <>
                    {!!members.length && <T w="m" style={{ fontSize: 15 }}>מי מאלה זה את/ה?</T>}
                    {members.map((m) => (
                      <Press key={m.id} onPress={() => store.claimMe(m.id, name, avatar)} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: '#eef6f5' }}>
                        <Avatar m={m} size={40} />
                        <T w="b" style={{ fontSize: 16 }}>{m.name}</T>
                      </Press>
                    ))}
                    <Btn label={`אני חדש/ה ברשימה: ${name.trim()}`} light={!!members.length} onPress={() => store.claimMe(null, name, avatar)} />
                  </>
                )}
              </>
            )}
          </View>
        </PopIn>
      </ScrollView>
    </View>
  );
}
