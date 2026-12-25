// הקשבה בעברית: בטלפון דרך זיהוי הדיבור של המכשיר (iOS / Android), בדפדפן דרך זיהוי הדיבור של הדפדפן.
// "חכם, אבל לא מציק": מתחיל להקשיב כשנכנסים, מציג מה שהוא שומע, ונעצר לבד אחרי שקט קצר.
// בלי הרשאה או בלי תמיכה: לא מתעקש ולא שואל שוב ושוב, פשוט חוזרים לכתיבה / להכתבה של המקלדת.
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

// ב-Expo Go אין את רכיב זיהוי הדיבור (הוא נכנס רק לאפליקציה שנבנית לחנות). בלי הבדיקה הזאת האפליקציה קורסת בפתיחה.
// כשאין אותו: המיקרופון פשוט לא מוצג, וכותבים במקום.
const hasNative = Platform.OS === 'web' || !!requireOptionalNativeModule('ExpoSpeechRecognition');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const SR: typeof import('expo-speech-recognition') | null = hasNative ? require('expo-speech-recognition') : null;
const ExpoSpeechRecognitionModule = SR?.ExpoSpeechRecognitionModule as NonNullable<typeof SR>['ExpoSpeechRecognitionModule'];
const useSpeechRecognitionEvent: NonNullable<typeof SR>['useSpeechRecognitionEvent'] = SR?.useSpeechRecognitionEvent ?? ((() => {}) as any);

function available(): boolean {
  if (!SR) return false;
  try { return ExpoSpeechRecognitionModule.isRecognitionAvailable(); } catch { return false; }
}

export function useListen(onFinal: (text: string) => void, onPartial: (text: string) => void, hints: string[] = []) {
  const [ok] = useState(available);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');
  const last = useRef('');
  const finalCb = useRef(onFinal);
  const partialCb = useRef(onPartial);
  useEffect(() => { finalCb.current = onFinal; partialCb.current = onPartial; });

  useSpeechRecognitionEvent('start', () => { setOn(true); setErr(''); last.current = ''; });
  useSpeechRecognitionEvent('result', (e) => {
    const t = e.results[0]?.transcript ?? '';
    last.current = t;
    partialCb.current(t);
  });
  useSpeechRecognitionEvent('end', () => {
    setOn(false);
    if (last.current.trim()) finalCb.current(last.current);
  });
  useSpeechRecognitionEvent('error', (e) => {
    setOn(false);
    if (e.error === 'not-allowed') setErr('אין הרשאה למיקרופון. אפשר לכתוב, או להפעיל הרשאה בהגדרות הטלפון.');
    else if (e.error === 'no-speech' || e.error === 'speech-timeout') setErr('לא שמעתי כלום. לחצו על המיקרופון ונסו שוב.');
    else if (e.error !== 'aborted') setErr('המיקרופון לא זמין כרגע. אפשר לכתוב במקום.');
  });

  const start = async () => {
    if (!ok) return;
    try {
      const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!p.granted) { setErr('אין הרשאה למיקרופון. אפשר לכתוב, או להפעיל הרשאה בהגדרות הטלפון.'); return; }
      ExpoSpeechRecognitionModule.start({
        lang: 'he-IL',
        interimResults: true,
        continuous: false, // נעצר לבד כשמפסיקים לדבר
        addsPunctuation: true,
        contextualStrings: [...new Set(hints)].slice(0, 100), // שמות המוצרים של המשפחה: מגדיל את הסיכוי שיישמעו נכון
        androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 1800 },
      });
    } catch {
      setErr('המיקרופון לא זמין כרגע. אפשר לכתוב במקום.');
    }
  };
  const stop = () => { try { ExpoSpeechRecognitionModule.stop(); } catch {} };

  useEffect(() => () => { try { ExpoSpeechRecognitionModule.abort(); } catch {} }, []);
  return { ok, on, err, start, stop };
}
