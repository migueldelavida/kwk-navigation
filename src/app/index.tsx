import { Camera, type CameraRef, Map, NativeUserLocation } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CHILE_REGIONS } from '../map/regions';
import { buildNauticalStyle, type MapThemeMode } from '../map/styles/nauticalStyle';
import { formatHeading, formatVhfCoord, mpsToKnots } from '../navigation/nauticalFormat';
import { focusMapLocation, useActiveMapState } from '../state/mapSelection';

interface GnssFix {
  latitude: number;
  longitude: number;
  speedMps: number | null;
  heading: number | null;
  accuracy: number | null;
}

export default function NavigationMapScreen() {
  const { activeFile, targetCenter, targetZoom, cameraNonce } = useActiveMapState();
  const cameraRef = useRef<CameraRef>(null);

  const [theme, setTheme] = useState<MapThemeMode>('day');
  const [gnss, setGnss] = useState<GnssFix | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'requesting' | 'active' | 'denied'>('requesting');

  const mapStyle = useMemo(
    () => buildNauticalStyle(activeFile?.pmtilesUrl ?? null, theme),
    [activeFile?.pmtilesUrl, theme]
  );

  // Move camera when user selects a region or pilot jump chip
  useEffect(() => {
    if (cameraNonce > 0) {
      cameraRef.current?.easeTo({
        center: targetCenter,
        zoom: targetZoom,
        duration: 600,
      });
    }
  }, [cameraNonce, targetCenter, targetZoom]);

  // Offline GNSS tracking (works in Airplane Mode via device GPS/GLONASS/Galileo)
  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let isMounted = true;

    async function startGnss() {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!isMounted) return;

      if (status !== 'granted') {
        setGpsStatus('denied');
        return;
      }

      setGpsStatus('active');
      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 2000,
          distanceInterval: 2,
        },
        (loc) => {
          if (!isMounted) return;
          setGnss({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            speedMps: loc.coords.speed,
            heading: loc.coords.heading,
            accuracy: loc.coords.accuracy,
          });
        }
      );
    }

    startGnss();

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, []);

  const isNight = theme === 'night';
  const pilotRegions = CHILE_REGIONS.filter((r) => r.isPilot);

  const centerOnGps = () => {
    if (!gnss) return;
    focusMapLocation([gnss.longitude, gnss.latitude], 13);
  };

  return (
    <View style={styles.container}>
      <Map
        style={styles.map}
        mapStyle={mapStyle}
        compass
        scaleBar
        attribution={false}
        logo={false}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: targetCenter,
            zoom: targetZoom,
          }}
        />
        {gpsStatus === 'active' && <NativeUserLocation mode="heading" />}
      </Map>

      {/* Top HUD: Active map status + Theme toggle */}
      <View style={styles.topBar}>
        <Pressable
          style={[styles.mapBadge, isNight && styles.nightSurface]}
          onPress={() => router.push('/maps')}
        >
          <Text style={[styles.mapBadgeText, isNight && styles.nightText]} numberOfLines={1}>
            {activeFile ? `Carta: ${activeFile.fileName}` : 'Sin carta .pmtiles (Toca para cargar)'}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.themeButton, isNight && styles.nightSurface]}
          onPress={() => setTheme((prev) => (prev === 'day' ? 'night' : 'day'))}
        >
          <Text style={[styles.themeButtonText, isNight && styles.nightText]}>
            {isNight ? 'DÍA' : 'NOCHE'}
          </Text>
        </Pressable>
      </View>

      {/* Pilot quick-jump chips */}
      <View style={styles.quickJumpRow}>
        {pilotRegions.map((region) => (
          <Pressable
            key={region.id}
            style={[styles.chip, isNight && styles.nightSurface]}
            onPress={() => focusMapLocation(region.center, region.defaultZoom)}
          >
            <Text style={[styles.chipText, isNight && styles.nightText]}>
              {region.id === 'cl-rapa-nui'
                ? 'Rapa Nui'
                : region.id === 'cl-juan-fernandez'
                  ? 'J. Fernández'
                  : 'Valparaíso'}
            </Text>
          </Pressable>
        ))}

        <Pressable
          style={[styles.chip, styles.gpsChip, !gnss && styles.chipDisabled]}
          onPress={centerOnGps}
          disabled={!gnss}
        >
          <Text style={styles.gpsChipText}>Mi GPS</Text>
        </Pressable>
      </View>

      {/* Bottom Nautical HUD (High Contrast / Wet-Hands friendly) */}
      <View style={[styles.hudCard, isNight && styles.nightHudCard]}>
        <View style={styles.metricsRow}>
          <View style={styles.metricBlock}>
            <Text style={[styles.metricLabel, isNight && styles.nightMuted]}>SOG</Text>
            <Text style={[styles.metricValue, isNight && styles.nightText]}>
              {mpsToKnots(gnss?.speedMps)} <Text style={styles.metricUnit}>kn</Text>
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.metricBlock}>
            <Text style={[styles.metricLabel, isNight && styles.nightMuted]}>COG</Text>
            <Text style={[styles.metricValue, isNight && styles.nightText]}>
              {formatHeading(gnss?.heading)}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.metricBlock}>
            <Text style={[styles.metricLabel, isNight && styles.nightMuted]}>PRECISIÓN</Text>
            <Text style={[styles.metricValue, isNight && styles.nightText]}>
              {gnss?.accuracy != null ? `±${Math.round(gnss.accuracy)}m` : '--'}
            </Text>
          </View>
        </View>

        <View style={styles.coordsRow}>
          <Text style={[styles.coordsText, isNight && styles.nightText]}>
            {gnss
              ? `${formatVhfCoord(gnss.latitude, true)}   ${formatVhfCoord(gnss.longitude, false)}`
              : gpsStatus === 'denied'
                ? 'Permiso GPS denegado — actívalo en Ajustes de Android'
                : 'Esperando señal GNSS (funciona en Modo Avión)...'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B2545',
  },
  map: {
    flex: 1,
  },
  topBar: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 8,
  },
  mapBadge: {
    flex: 1,
    backgroundColor: 'rgba(11, 37, 69, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#4CC9F0',
    justifyContent: 'center',
  },
  mapBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  themeButton: {
    backgroundColor: 'rgba(11, 37, 69, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#94A3B8',
    justifyContent: 'center',
  },
  themeButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  quickJumpRow: {
    position: 'absolute',
    top: 64,
    left: 12,
    right: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#0B2545',
  },
  chipText: {
    color: '#0B2545',
    fontSize: 12,
    fontWeight: '700',
  },
  gpsChip: {
    backgroundColor: '#0077B6',
    borderColor: '#023E8A',
  },
  gpsChipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  chipDisabled: {
    opacity: 0.45,
  },
  hudCard: {
    position: 'absolute',
    bottom: 14,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(11, 37, 69, 0.94)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#1D3E68',
  },
  nightHudCard: {
    backgroundColor: 'rgba(20, 4, 4, 0.96)',
    borderColor: '#7A1C1C',
  },
  nightSurface: {
    backgroundColor: 'rgba(20, 4, 4, 0.96)',
    borderColor: '#B32424',
  },
  nightText: {
    color: '#FF453A',
  },
  nightMuted: {
    color: '#B32424',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricBlock: {
    flex: 1,
    alignItems: 'center',
  },
  divider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  metricValue: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  metricUnit: {
    fontSize: 13,
    fontWeight: '600',
  },
  coordsRow: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
  },
  coordsText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
