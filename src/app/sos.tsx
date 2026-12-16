import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { findNearestTideStation } from '../marine/tidesEngine';
import { bearingDeg, distanceKm, formatDistanceKm } from '../navigation/geodesic';
import { formatHeading, formatVhfCoord } from '../navigation/nauticalFormat';
import { useNavigationStore } from '../state/navigationStore';

export default function SosVhfScreen() {
  const nav = useNavigationStore();
  const [coords, setCoords] = useState<{ lat: number; lng: number; acc: number | null } | null>(
    null
  );

  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let active = true;

    async function load() {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted' || !active) return;

      const last = await Location.getLastKnownPositionAsync({});
      if (last && active) {
        setCoords({
          lat: last.coords.latitude,
          lng: last.coords.longitude,
          acc: last.coords.accuracy,
        });
      }

      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 1 },
        (loc) => {
          if (!active) return;
          setCoords({
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            acc: loc.coords.accuracy,
          });
        }
      );
    }

    load();
    return () => {
      active = false;
      sub?.remove();
    };
  }, []);

  const nearestEscape = useMemo(() => {
    if (!coords) return null;
    const safeMarkers = nav.markers.filter((m) => m.category !== 'hazard');
    if (safeMarkers.length === 0) return null;

    let best = safeMarkers[0];
    let bestDist = Infinity;
    for (const m of safeMarkers) {
      const d = distanceKm({ lat: coords.lat, lng: coords.lng }, { lat: m.lat, lng: m.lng });
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    const brg = bearingDeg({ lat: coords.lat, lng: coords.lng }, { lat: best.lat, lng: best.lng });
    return { marker: best, distKm: bestDist, brg };
  }, [coords, nav.markers]);

  const nearestStation = useMemo(
    () => (coords ? findNearestTideStation(coords.lat, coords.lng) : null),
    [coords]
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.alertBanner}>
        <Text style={styles.alertTitle}>EMERGENCIA MARÍTIMA · VHF CANAL 16</Text>
        <Text style={styles.alertSub}>Armada de Chile · 156.8 MHz · Tel. 137</Text>
      </View>

      {/* Giant VHF Coordinates */}
      <View style={styles.coordsCard}>
        <Text style={styles.label}>POSICIÓN ACTUAL (FORMATO VHF)</Text>
        {coords ? (
          <>
            <Text style={styles.giantCoord}>{formatVhfCoord(coords.lat, true)}</Text>
            <Text style={styles.giantCoord}>{formatVhfCoord(coords.lng, false)}</Text>
            <Text style={styles.decimalCoord}>
              Decimal: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}{' '}
              {coords.acc != null ? `(±${Math.round(coords.acc)}m)` : ''}
            </Text>
          </>
        ) : (
          <Text style={styles.waitingText}>Obteniendo posición GNSS...</Text>
        )}
      </View>

      {/* Nearest Escape / Reference */}
      <View style={styles.infoCard}>
        <Text style={styles.label}>PUNTO DE ESCAPE / REFERENCIA MÁS CERCANO</Text>
        {nearestEscape ? (
          <Text style={styles.infoValue}>
            {nearestEscape.marker.name} — {formatDistanceKm(nearestEscape.distKm)} · Rumbo{' '}
            {formatHeading(nearestEscape.brg)}
          </Text>
        ) : (
          <Text style={styles.infoMuted}>
            Sin puntos de escape guardados en el mapa.
          </Text>
        )}
        {nearestStation && coords && (
          <Text style={styles.infoSub}>
            Puerto ref.: {nearestStation.name} (
            {formatDistanceKm(
              distanceKm(
                { lat: coords.lat, lng: coords.lng },
                { lat: nearestStation.lat, lng: nearestStation.lng }
              )
            )}
            )
          </Text>
        )}
      </View>

      {/* VHF Script */}
      <View style={styles.infoCard}>
        <Text style={styles.label}>GUION RÁPIDO RADIO VHF (CANAL 16)</Text>
        <Text style={styles.scriptText}>
          &quot;MAYDAY, MAYDAY, MAYDAY (o PAN-PAN x3 si no hay peligro inminente de vida). Aquí
          kayak [NOMBRE]. Mi posición es{' '}
          {coords
            ? `${formatVhfCoord(coords.lat, true)}, ${formatVhfCoord(coords.lng, false)}`
            : '[LAT / LON]'}
          . Somos [N] personas a bordo, kayak color [COLOR]. Requerimos asistencia por [MOTIVO].
          Cambio.&quot;
        </Text>
      </View>

      {/* Call 137 + Back */}
      <Pressable style={styles.callBtn} onPress={() => Linking.openURL('tel:137')}>
        <Text style={styles.callBtnText}>LLAMAR 137 · EMERGENCIAS MARÍTIMAS</Text>
      </Pressable>

      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backBtnText}>Volver al Mapa</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A0505',
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  alertBanner: {
    backgroundColor: '#DC2626',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  alertTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  alertSub: {
    color: '#FEE2E2',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  coordsCard: {
    backgroundColor: '#2B0909',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#EF4444',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  giantCoord: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  decimalCoord: {
    color: '#FECACA',
    fontSize: 12,
    marginTop: 4,
  },
  waitingText: {
    color: '#FEF08A',
    fontSize: 16,
    fontWeight: '700',
    marginVertical: 10,
  },
  infoCard: {
    backgroundColor: '#261010',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#7F1D1D',
    gap: 6,
  },
  infoValue: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  infoMuted: {
    color: '#FCA5A5',
    fontSize: 13,
    fontStyle: 'italic',
  },
  infoSub: {
    color: '#FECACA',
    fontSize: 12,
  },
  scriptText: {
    color: '#F8FAFC',
    fontSize: 13,
    lineHeight: 20,
  },
  callBtn: {
    backgroundColor: '#B91C1C',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  callBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  backBtn: {
    backgroundColor: '#334155',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  backBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
