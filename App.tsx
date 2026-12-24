import React, { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { useFonts, Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold } from '@expo-google-fonts/rubik';
import { useAppData } from './src/store';
import { ListBody, ListHeader } from './src/ListScreen';
import { CompareScreen, FamilyScreen, UpdatesScreen } from './src/OtherScreens';
import { AddSheet } from './src/AddSheet';
import { Welcome } from './src/Welcome';
import { C, Icon, P, Press, T } from './src/ui';

type Tab = 'list' | 'compare' | 'updates' | 'family';

function Main() {
  const store = useAppData();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [tab, setTab] = useState<Tab>('list');
  const [adding, setAdding] = useState(false);

  if (!store.ready)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
        <ActivityIndicator color={C.teal} />
      </View>
    );

  if (!store.data.onboarded) return <Welcome store={store} />;

  const top = Math.max(insets.top, Platform.OS === 'web' ? 12 : 0);
  const listPage = (
    <>
      <ListHeader store={store} topPad={top} onFamily={() => setTab('family')} onCompare={() => setTab('compare')} />
      <ListBody store={store} />
    </>
  );

  let content: React.ReactNode = listPage;
  if (tab === 'compare') content = <CompareScreen store={store} topPad={top} />;
  if (tab === 'updates') content = <UpdatesScreen store={store} topPad={top} />;
  if (tab === 'family') content = <FamilyScreen store={store} topPad={top} />;

  const items: { k: Tab; label: string; d: string }[] = [
    { k: 'list', label: 'הרשימה', d: P.list },
    { k: 'compare', label: 'השוואה', d: P.cart },
    { k: 'updates', label: 'עדכונים', d: P.bell },
    { k: 'family', label: 'משפחה', d: P.users },
  ];
  const navBtn = (it: (typeof items)[number]) => {
    const on = tab === it.k || (wide && tab === 'list' && it.k === 'compare');
    return (
      <Press key={it.k} label={it.label} onPress={() => setTab(it.k)} style={{ alignItems: 'center', justifyContent: 'center', minWidth: 62, minHeight: 52, borderRadius: 18, paddingHorizontal: 6, backgroundColor: tab === it.k ? '#e0f5f2' : 'transparent' }}>
        <Icon d={it.d} size={22} color={on ? C.teal : C.sub} />
        <T w={tab === it.k ? 'b' : 'm'} style={{ fontSize: 11, marginTop: 2, color: on ? C.teal : C.sub, textAlign: 'center' }}>{it.label}</T>
      </Press>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style={tab === 'list' ? 'light' : 'dark'} />
      {wide && tab === 'list' ? (
        // מחשב: רשימה והשוואה זו לצד זו
        <View style={{ flex: 1, flexDirection: 'row-reverse', maxWidth: 1240, width: '100%', alignSelf: 'center', gap: 24, paddingHorizontal: 24 }}>
          <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ paddingBottom: 140 }}>{listPage}</ScrollView>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 140 }}>
            <CompareScreen store={store} topPad={top} />
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 140, maxWidth: 720, width: '100%', alignSelf: 'center' }}>{content}</ScrollView>
      )}

      {/* תפריט תחתון צף עם כפתור + במרכז */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 14), alignItems: 'center' }}>
        <View style={{ width: '92%', maxWidth: 460, borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,.9)', shadowColor: '#0b3d3a', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 12 }}>
          <BlurView intensity={60} tint="light" style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-around', paddingVertical: 8, paddingHorizontal: 6, backgroundColor: 'rgba(255,255,255,.72)' }}>
            {navBtn(items[0])}
            {navBtn(items[1])}
            <Press label="הוספת מוצר" onPress={() => setAdding(true)} style={{ width: 58, height: 58, borderRadius: 22, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center', shadowColor: C.teal, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }}>
              <Icon d={P.plus} size={28} color="#fff" sw={2.6} />
            </Press>
            {navBtn(items[2])}
            {navBtn(items[3])}
          </BlurView>
        </View>
      </View>

      <AddSheet open={adding} onClose={() => setAdding(false)} store={store} />
    </View>
  );
}

export default function App() {
  const [loaded] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}
