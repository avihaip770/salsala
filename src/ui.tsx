// רכיבי עיצוב משותפים: צבעים, אייקונים, אווטר, כפתור קפיצי, גיליון תחתון
import React, { useState, useEffect, useRef } from 'react';
import {
  Animated, Dimensions, Easing, Image, Keyboard, Modal, Platform, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Member } from './data';
import { SvgXml } from 'react-native-svg';
import { AvatarColors, avatarSvg } from './avatars';

export const C = {
  deep: '#0b3d3a',
  teal: '#0f766e',
  aqua: '#14b8a6',
  mint: '#5eead4',
  bg: '#f2f7f6',
  ink: '#0b2422',
  sub: '#56716e',
  line: '#eef3f2',
  amber: '#f59e0b',
  sand: '#fde68a',
};

export const F = {
  r: 'Rubik_400Regular',
  m: 'Rubik_500Medium',
  b: 'Rubik_700Bold',
  x: 'Rubik_800ExtraBold',
};

export const GRAD: [string, string, string] = [C.deep, C.teal, C.aqua];

export const rtl: TextStyle = { textAlign: 'right', writingDirection: 'rtl' };

export function T({ style, w = 'r', ...p }: React.ComponentProps<typeof Text> & { w?: keyof typeof F }) {
  return <Text {...p} style={[{ fontFamily: F[w], color: C.ink }, rtl, style]} />;
}

export const tap = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export const P = {
  plus: 'M12 5v14M5 12h14',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  cart: 'M3 4h2l2.5 11h11L21 7H7M9 19.5h.01M17 19.5h.01',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  users: 'M9 11.5a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M17.5 11.5a2.5 2.5 0 1 0 0-5M17 14.5c2.5 0 4 1.6 4.5 4.5',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7z',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9h.01',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  nav: 'M3 11l18-8-8 18-2-8z',
  back: 'M10 6l6 6-6 6',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
};

export function Icon({ d, size = 22, color = C.ink, sw = 2 }: { d: string; size?: number; color?: string; sw?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  );
}

// כפתור שמתכווץ בלחיצה עם קפיץ
export function Press({
  onPress, style, children, label, haptic = true, disabled, onLongPress,
}: {
  onPress?: () => void; style?: StyleProp<ViewStyle>; children: React.ReactNode; label?: string; haptic?: boolean; disabled?: boolean; onLongPress?: () => void;
}) {
  const s = useState(() => new Animated.Value(1))[0];
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: v === 1 ? 12 : 0 }).start();
  // הוראות פריסה (להתרחב, רוחב) חייבות לחול על העטיפה החיצונית, אחרת הכפתור לא מתרחב
  const f = StyleSheet.flatten(style) ?? {};
  const outer: ViewStyle = {};
  (['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'width', 'alignSelf'] as const).forEach((k) => { if (f[k] !== undefined) (outer as any)[k] = f[k]; });
  return (
    <Pressable
      style={outer}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPressIn={() => to(0.94)}
      onPressOut={() => to(1)}
      onLongPress={onLongPress}
      onPress={() => {
        if (haptic) tap();
        onPress?.();
      }}
    >
      <Animated.View style={[style, outer.width !== undefined ? { width: '100%' } : null, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

// כניסה קפיצית של רכיב
export function PopIn({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(v, { toValue: 1, delay, useNativeDriver: Platform.OS !== 'web', speed: 14, bounciness: 9 }).start();
  }, []);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

export { avatarSvg };

export function Avatar({ m, size = 40, ring = C.teal }: { m?: Member; size?: number; ring?: string }) {
  const box: ViewStyle = { width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: ring, overflow: 'hidden' };
  if (m?.photo) return <Image source={{ uri: m.photo }} style={box as any} />;
  return (
    <View style={box}>
      <SvgXml xml={avatarSvg(m?.avatar, m?.colors)} width={size - 4} height={size - 4} />
    </View>
  );
}

export function AvatarPreset({ id, size = 56, colors }: { id: string; size?: number; colors?: AvatarColors }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <SvgXml xml={avatarSvg(id, colors)} width={size} height={size} />
    </View>
  );
}

// גובה המקלדת, מונפש באותה מהירות ובאותה עקומה של המקלדת עצמה (באייפון), כדי שהגיליון יעלה איתה כיחידה אחת
function useKeyboardLift() {
  const lift = useRef(new Animated.Value(0)).current;
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const ios = Platform.OS === 'ios';
    const move = (h: number, duration?: number) =>
      Animated.timing(lift, { toValue: h, duration: duration || 250, easing: Easing.bezier(0.17, 0.59, 0.4, 0.77), useNativeDriver: false }).start();
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => { setUp(true); move(ios ? e.endCoordinates.height : 0, e.duration); });
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => { setUp(false); move(0, e.duration); });
    return () => { a.remove(); b.remove(); };
  }, []);
  return { lift, up };
}

// גיליון שעולה מלמטה
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const { lift, up } = useKeyboardLift();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="סגירה" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(2,28,26,.45)' }]} />
        {/* כשהמקלדת נפתחת, הגיליון עולה איתה בתנועה אחת, והשדה שכותבים בו נשאר גלוי מעליה */}
        <Animated.View style={[st.sheet, { marginBottom: lift, paddingBottom: up ? 14 : 36, maxHeight: Animated.subtract(Dimensions.get('window').height * 0.88, lift) }]}>
          <View style={st.grab} />
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <T w="x" style={{ fontSize: 22 }}>{title}</T>
            <Press onPress={onClose} label="סגירה" style={st.close}>
              <Icon d={P.close} size={18} color={C.sub} />
            </Press>
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 20, paddingBottom: 36,
    maxHeight: '88%', width: '100%', maxWidth: 640, alignSelf: 'center',
    shadowColor: '#021c1a', shadowOpacity: 0.25, shadowRadius: 30, shadowOffset: { width: 0, height: -6 }, elevation: 20,
  },
  grab: { width: 44, height: 5, borderRadius: 3, backgroundColor: '#d5e2e0', alignSelf: 'center', marginBottom: 12 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
});

export const card: ViewStyle = {
  backgroundColor: '#fff', borderRadius: 22,
  shadowColor: '#0b3d3a', shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3,
};
