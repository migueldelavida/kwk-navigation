import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initActiveMapFromDisk } from '../state/mapSelection';

export default function RootLayout() {
  useEffect(() => {
    initActiveMapFromDisk();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: '#0B2545' },
          headerTintColor: '#FFFFFF',
          tabBarStyle: {
            backgroundColor: '#0B2545',
            borderTopColor: '#1D3E68',
            height: 62,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarActiveTintColor: '#4CC9F0',
          tabBarInactiveTintColor: '#94A3B8',
          tabBarLabelStyle: {
            fontSize: 13,
            fontWeight: '700',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Navegación',
            headerTitle: 'KWK Navigation · Offline',
          }}
        />
        <Tabs.Screen
          name="maps"
          options={{
            title: 'Mapas Offline',
            headerTitle: 'Cartas PMTiles · Chile e Islas',
          }}
        />
      </Tabs>
    </SafeAreaProvider>
  );
}
