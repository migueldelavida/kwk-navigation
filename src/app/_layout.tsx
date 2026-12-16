import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { initDatabase } from '../db/storage';
import { ensureOfflineGlyphs } from '../map/glyphsManager';
import { initActiveMapFromDisk } from '../state/mapSelection';
import { reloadNavigationData } from '../state/navigationStore';

function AppTabs() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#0B2545' },
        headerTintColor: '#FFFFFF',
        tabBarStyle: {
          backgroundColor: '#0B2545',
          borderTopColor: '#1D3E68',
          height: 56 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
        },
        tabBarActiveTintColor: '#4CC9F0',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Mapa',
          headerTitle: 'KWK-Navegante · Offline',
        }}
      />
      <Tabs.Screen
        name="routes"
        options={{
          title: 'Rutas',
          headerTitle: 'Rutas, Tracks y GPX',
        }}
      />
      <Tabs.Screen
        name="conditions"
        options={{
          title: 'Mareas',
          headerTitle: 'Mareas Offline y Marejada',
        }}
      />
      <Tabs.Screen
        name="maps"
        options={{
          title: 'Mapas',
          headerTitle: 'Cartas PMTiles · Chile',
        }}
      />
      <Tabs.Screen
        name="manual"
        options={{
          title: 'Manual',
          headerTitle: 'Manual · KWK-Navegante',
        }}
      />
      <Tabs.Screen
        name="sos"
        options={{
          href: null,
          title: 'SOS / VHF',
          headerTitle: 'SOS · Emergencia VHF',
          headerStyle: { backgroundColor: '#7F1D1D' },
        }}
      />
    </Tabs>
  );
}

export default function RootLayout() {
  useEffect(() => {
    initDatabase();
    initActiveMapFromDisk();
    reloadNavigationData();
    void ensureOfflineGlyphs();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AppTabs />
    </SafeAreaProvider>
  );
}
