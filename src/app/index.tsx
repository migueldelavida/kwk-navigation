import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map,
  type PressEvent,
} from '@maplibre/maplibre-react-native';
import { useKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { KayakMarkerCategory } from '../db/storage';
import { CHILE_REGIONS } from '../map/regions';
import { buildNauticalStyle, type MapThemeMode } from '../map/styles/nauticalStyle';
import {
  bearingDeg,
  crossTrackErrorNm,
  distanceNm,
  formatEta,
  formatXte,
  getLocalSunsetLabel,
  totalDistanceNm,
  type LatLngPoint,
} from '../navigation/geodesic';
import { formatHeading, formatVhfCoord, mpsToKnots } from '../navigation/nauticalFormat';
import { focusMapLocation, useActiveMapState } from '../state/mapSelection';
import {
  categoryColor,
  categoryLabel,
  createKayakMarker,
  createSavedRoute,
  createSavedTrack,
  setActiveRoute,
  setActiveWaypointIndex,
  setDefaultPaddleSpeed,
  useNavigationStore,
} from '../state/navigationStore';

interface GnssFix {
  latitude: number;
  longitude: number;
  speedMps: number | null;
  heading: number | null;
  accuracy: number | null;
  isLastKnown?: boolean;
}

type InteractionMode = 'browse' | 'edit-route' | 'add-marker';

const MARKER_CATEGORIES: KayakMarkerCategory[] = ['launch', 'landing', 'bailout', 'hazard'];

export default function NavigationMapScreen() {
  useKeepAwake();

  const { activeFile, targetCenter, targetZoom, cameraNonce } = useActiveMapState();
  const nav = useNavigationStore();
  const cameraRef = useRef<CameraRef>(null);

  const [theme, setTheme] = useState<MapThemeMode>('day');
  const [showNauticalLayer, setShowNauticalLayer] = useState(true);
  const [showBathyLayer, setShowBathyLayer] = useState(true);
  const [showSatelliteLayer, setShowSatelliteLayer] = useState(false);
  const [waterLocked, setWaterLocked] = useState(false);
  const [gnss, setGnss] = useState<GnssFix | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'requesting' | 'active' | 'denied'>('requesting');

  // Interaction state
  const [mode, setMode] = useState<InteractionMode>('browse');
  const [draftPoints, setDraftPoints] = useState<LatLngPoint[]>([]);
  const [draftName, setDraftName] = useState('');
  const [markerCategory, setMarkerCategory] = useState<KayakMarkerCategory>('launch');

  // Live Track recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStartedAt, setRecordingStartedAt] = useState<number>(0);
  const [recordingPoints, setRecordingPoints] = useState<LatLngPoint[]>([]);
  const isRecordingRef = useRef(false);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  const mapStyle = useMemo(
    () =>
      buildNauticalStyle({
        pmtilesUrl: activeFile?.pmtilesUrl ?? null,
        nauticalPmtilesUrl: activeFile?.nauticalPmtilesUrl ?? null,
        showNauticalLayer,
        bathyPmtilesUrl: activeFile?.bathyPmtilesUrl ?? null,
        showBathyLayer,
        satPmtilesUrl: activeFile?.satPmtilesUrl ?? null,
        showSatelliteLayer,
        theme,
      }),
    [
      activeFile?.pmtilesUrl,
      activeFile?.nauticalPmtilesUrl,
      activeFile?.bathyPmtilesUrl,
      activeFile?.satPmtilesUrl,
      showNauticalLayer,
      showBathyLayer,
      showSatelliteLayer,
      theme,
    ]
  );

  // Move camera when user selects a region, route, marker, or pilot jump chip
  useEffect(() => {
    if (cameraNonce > 0) {
      cameraRef.current?.easeTo({
        center: targetCenter,
        zoom: targetZoom,
        duration: 600,
      });
    }
  }, [cameraNonce, targetCenter, targetZoom]);

  // Offline GNSS tracking (independent of Google Play Services fused location UI)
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

      // Show last known position immediately while GNSS satellites lock
      try {
        const last = await Location.getLastKnownPositionAsync({});
        if (last && isMounted) {
          setGnss({
            latitude: last.coords.latitude,
            longitude: last.coords.longitude,
            speedMps: last.coords.speed,
            heading: last.coords.heading,
            accuracy: last.coords.accuracy,
            isLastKnown: true,
          });
        }
      } catch {
        // Ignore if no last known position exists
      }

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 2000,
          distanceInterval: 2,
        },
        (loc) => {
          if (!isMounted) return;
          const fix: GnssFix = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            speedMps: loc.coords.speed,
            heading: loc.coords.heading,
            accuracy: loc.coords.accuracy,
            isLastKnown: false,
          };
          setGnss(fix);

          if (isRecordingRef.current) {
            setRecordingPoints((prev) => [
              ...prev,
              {
                lat: loc.coords.latitude,
                lng: loc.coords.longitude,
                timestamp: loc.timestamp || Date.now(),
              },
            ]);
          }
        }
      );
    }

    startGnss();

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, []);

  const activeRoute = useMemo(
    () => nav.routes.find((r) => r.id === nav.activeRouteId) ?? null,
    [nav.routes, nav.activeRouteId]
  );

  const viewedTrack = useMemo(
    () => nav.tracks.find((t) => t.id === nav.viewedTrackId) ?? null,
    [nav.tracks, nav.viewedTrackId]
  );

  // GeoJSON overlays
  const gnssGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    if (!gnss) return { type: 'FeatureCollection', features: [] };
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [gnss.longitude, gnss.latitude] },
          properties: { isLastKnown: gnss.isLastKnown ? 1 : 0 },
        },
      ],
    };
  }, [gnss]);

  const activeRouteGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    if (!activeRoute || activeRoute.points.length === 0) {
      return { type: 'FeatureCollection', features: [] };
    }
    const features: GeoJSON.Feature[] = [];
    if (activeRoute.points.length >= 2) {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: activeRoute.points.map((p) => [p.lng, p.lat]),
        },
        properties: { kind: 'route-line' },
      });
    }
    activeRoute.points.forEach((p, idx) => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: {
          kind: 'route-wp',
          active: idx === nav.activeWaypointIndex ? 1 : 0,
        },
      });
    });
    return { type: 'FeatureCollection', features };
  }, [activeRoute, nav.activeWaypointIndex]);

  const draftRouteGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    if (draftPoints.length === 0) {
      return { type: 'FeatureCollection', features: [] };
    }
    const features: GeoJSON.Feature[] = [];
    if (draftPoints.length >= 2) {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: draftPoints.map((p) => [p.lng, p.lat]),
        },
        properties: { kind: 'draft-line' },
      });
    }
    draftPoints.forEach((p) => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: { kind: 'draft-wp' },
      });
    });
    return { type: 'FeatureCollection', features };
  }, [draftPoints]);

  const trackGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    const pts = isRecording ? recordingPoints : viewedTrack?.points ?? [];
    if (pts.length < 2) return { type: 'FeatureCollection', features: [] };
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: pts.map((p) => [p.lng, p.lat]),
          },
          properties: {},
        },
      ],
    };
  }, [isRecording, recordingPoints, viewedTrack]);

  const markersGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    return {
      type: 'FeatureCollection',
      features: nav.markers.map((m) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [m.lng, m.lat] },
        properties: { color: categoryColor(m.category), name: m.name },
      })),
    };
  }, [nav.markers]);

  // Active route live guidance metrics
  const routeGuidance = useMemo(() => {
    if (!activeRoute || activeRoute.points.length === 0) return null;
    const wpIdx = Math.min(nav.activeWaypointIndex, activeRoute.points.length - 1);
    const targetWp = activeRoute.points[wpIdx];
    const totalNm = totalDistanceNm(activeRoute.points);

    if (!gnss) {
      return {
        wpIdx,
        wpCount: activeRoute.points.length,
        distToWpNm: null as number | null,
        brgToWp: null as number | null,
        xteText: '--',
        etaText: formatEta(totalNm, activeRoute.paddleSpeedKn),
        totalNm,
      };
    }

    const pos: LatLngPoint = { lat: gnss.latitude, lng: gnss.longitude };
    const distToWpNm = distanceNm(pos, targetWp);
    const brgToWp = bearingDeg(pos, targetWp);

    let xteText = '--';
    if (wpIdx > 0) {
      const prevWp = activeRoute.points[wpIdx - 1];
      xteText = formatXte(crossTrackErrorNm(pos, prevWp, targetWp));
    }

    const liveKnots = gnss.speedMps != null && gnss.speedMps > 0.5 ? gnss.speedMps * 1.943844 : null;
    const speedForEta = liveKnots ?? activeRoute.paddleSpeedKn;

    return {
      wpIdx,
      wpCount: activeRoute.points.length,
      distToWpNm,
      brgToWp,
      xteText,
      etaText: formatEta(distToWpNm, speedForEta),
      totalNm,
    };
  }, [activeRoute, nav.activeWaypointIndex, gnss]);

  const sunsetLabel = useMemo(() => {
    const lat = gnss ? gnss.latitude : targetCenter[1];
    const lng = gnss ? gnss.longitude : targetCenter[0];
    return getLocalSunsetLabel(lat, lng);
  }, [gnss, targetCenter]);

  const handleMapPress = (event: { nativeEvent: PressEvent }) => {
    const [lng, lat] = event.nativeEvent.lngLat;

    if (mode === 'edit-route') {
      setDraftPoints((prev) => [...prev, { lat, lng, name: `WP ${prev.length + 1}` }]);
      return;
    }

    if (mode === 'add-marker') {
      const label = categoryLabel(markerCategory);
      createKayakMarker(
        `${label} ${nav.markers.length + 1}`,
        markerCategory,
        lat,
        lng,
        `${formatVhfCoord(lat, true)} ${formatVhfCoord(lng, false)}`
      );
      setMode('browse');
      Alert.alert('Punto guardado', `Marcador "${label}" guardado offline en el mapa.`);
    }
  };

  const handleSaveDraftRoute = () => {
    if (draftPoints.length < 2) {
      Alert.alert('Faltan puntos', 'Toca al menos 2 puntos en el mapa para trazar una ruta.');
      return;
    }
    const route = createSavedRoute(
      draftName || `Ruta Kayak (${totalDistanceNm(draftPoints).toFixed(1)} nm)`,
      draftPoints,
      nav.defaultPaddleSpeedKn
    );
    setDraftPoints([]);
    setDraftName('');
    setMode('browse');
    Alert.alert('Ruta guardada', `"${route.name}" activa en el mapa.`);
  };

  const handleToggleRecording = () => {
    if (!isRecording) {
      setRecordingStartedAt(Date.now());
      setRecordingPoints(
        gnss ? [{ lat: gnss.latitude, lng: gnss.longitude, timestamp: Date.now() }] : []
      );
      setIsRecording(true);
    } else {
      setIsRecording(false);
      if (recordingPoints.length >= 2) {
        const saved = createSavedTrack(
          `Track ${new Date(recordingStartedAt).toLocaleDateString()}`,
          recordingPoints,
          recordingStartedAt,
          Date.now()
        );
        Alert.alert(
          'Track guardado',
          `"${saved.name}" (${saved.distanceNm.toFixed(2)} nm, ${saved.points.length} pts) guardado en Rutas y GPX.`
        );
      } else {
        Alert.alert('Track muy corto', 'Se necesitan al menos 2 lecturas GPS para guardar un track.');
      }
      setRecordingPoints([]);
    }
  };

  const centerOnGps = () => {
    if (!gnss) {
      Alert.alert(
        'Esperando señal GNSS',
        'En Modo Avión el GPS satelital funciona sin internet, pero necesita cielo despejado (en exteriores puede tardar 15–45 segundos en fijar satélites).'
      );
      return;
    }
    focusMapLocation([gnss.longitude, gnss.latitude], 14);
  };

  const isNight = theme === 'night';
  const pilotRegions = CHILE_REGIONS.filter((r) => r.isPilot);
  const draftDistNm = useMemo(() => totalDistanceNm(draftPoints), [draftPoints]);

  return (
    <View style={styles.container}>
      <Map
        style={styles.map}
        mapStyle={mapStyle}
        compass
        scaleBar
        attribution={false}
        logo={false}
        onPress={handleMapPress}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: targetCenter,
            zoom: targetZoom,
          }}
        />

        {/* Recorded or viewed Track */}
        <GeoJSONSource id="kayak-track-source" data={trackGeoJson}>
          <Layer
            id="kayak-track-line"
            type="line"
            paint={{
              'line-color': '#F97316',
              'line-width': 3.5,
              'line-opacity': 0.9,
            }}
          />
        </GeoJSONSource>

        {/* Active Navigation Route */}
        <GeoJSONSource id="active-route-source" data={activeRouteGeoJson}>
          <Layer
            id="active-route-line"
            type="line"
            filter={['==', ['get', 'kind'], 'route-line']}
            paint={{
              'line-color': isNight ? '#FF453A' : '#00B4D8',
              'line-width': 4,
            }}
          />
          <Layer
            id="active-route-wps"
            type="circle"
            filter={['==', ['get', 'kind'], 'route-wp']}
            paint={{
              'circle-radius': ['case', ['==', ['get', 'active'], 1], 8, 5],
              'circle-color': ['case', ['==', ['get', 'active'], 1], '#FACC15', '#00B4D8'],
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
            }}
          />
        </GeoJSONSource>

        {/* Draft Route while editing */}
        <GeoJSONSource id="draft-route-source" data={draftRouteGeoJson}>
          <Layer
            id="draft-route-line"
            type="line"
            filter={['==', ['get', 'kind'], 'draft-line']}
            paint={{
              'line-color': '#FACC15',
              'line-width': 3.5,
              'line-dasharray': [2, 1.5],
            }}
          />
          <Layer
            id="draft-route-wps"
            type="circle"
            filter={['==', ['get', 'kind'], 'draft-wp']}
            paint={{
              'circle-radius': 6,
              'circle-color': '#FACC15',
              'circle-stroke-color': '#0B2545',
              'circle-stroke-width': 2,
            }}
          />
        </GeoJSONSource>

        {/* Kayak Markers */}
        <GeoJSONSource id="kayak-markers-source" data={markersGeoJson}>
          <Layer
            id="kayak-markers-circle"
            type="circle"
            paint={{
              'circle-radius': 7,
              'circle-color': ['get', 'color'],
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
            }}
          />
        </GeoJSONSource>

        {/* Reliable Offline GNSS Position Marker */}
        <GeoJSONSource id="gnss-position-source" data={gnssGeoJson}>
          <Layer
            id="gnss-halo"
            type="circle"
            paint={{
              'circle-radius': 16,
              'circle-color': '#38BDF8',
              'circle-opacity': 0.28,
            }}
          />
          <Layer
            id="gnss-dot"
            type="circle"
            paint={{
              'circle-radius': 7,
              'circle-color': '#0284C7',
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2.5,
            }}
          />
        </GeoJSONSource>
      </Map>

      {/* Top Bar: Active map + Theme toggle */}
      <View style={styles.topBar}>
        <Pressable
          style={[styles.mapBadge, isNight && styles.nightSurface]}
          onPress={() => router.push('/maps')}
        >
          <Text style={[styles.mapBadgeText, isNight && styles.nightText]} numberOfLines={1}>
            {activeFile
              ? `Carta: ${activeFile.fileName}${activeFile.nauticalPmtilesUrl ? ' +N' : ''}${activeFile.bathyPmtilesUrl ? ' +P' : ''}`
              : 'Sin carta .pmtiles (Toca aquí)'}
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

        <Pressable
          style={[styles.themeButton, isNight && styles.nightSurface]}
          onPress={() => setWaterLocked(true)}
        >
          <Text style={[styles.themeButtonText, isNight && styles.nightText]}>🔒</Text>
        </Pressable>

        <Pressable style={styles.sosButton} onPress={() => router.push('/sos')}>
          <Text style={styles.sosButtonText}>SOS</Text>
        </Pressable>
      </View>

      {/* Action & Quick Jump Row */}
      <View style={styles.toolsRow}>
        <Pressable
          style={[styles.toolBtn, mode === 'edit-route' && styles.toolBtnActive]}
          onPress={() => {
            if (mode === 'edit-route') {
              setMode('browse');
              setDraftPoints([]);
            } else {
              setMode('edit-route');
              setDraftPoints([]);
            }
          }}
        >
          <Text style={styles.toolBtnText}>{mode === 'edit-route' ? 'Cancelar' : '+ Ruta'}</Text>
        </Pressable>

        <Pressable
          style={[styles.toolBtn, mode === 'add-marker' && styles.toolBtnActive]}
          onPress={() => setMode((m) => (m === 'add-marker' ? 'browse' : 'add-marker'))}
        >
          <Text style={styles.toolBtnText}>{mode === 'add-marker' ? 'Cancelar' : '+ Punto'}</Text>
        </Pressable>

        <Pressable
          style={[styles.toolBtn, isRecording && styles.recBtnActive]}
          onPress={handleToggleRecording}
        >
          <Text style={styles.toolBtnText}>
            {isRecording ? `■ STOP (${recordingPoints.length})` : '● REC'}
          </Text>
        </Pressable>

        <Pressable style={[styles.toolBtn, styles.gpsBtn]} onPress={centerOnGps}>
          <Text style={styles.toolBtnText}>{gnss ? 'Mi GPS' : 'GPS...'}</Text>
        </Pressable>
      </View>

      {/* Pilot quick-jump chips + Nautical Layer 1 toggle */}
      {mode === 'browse' && (
        <View style={styles.quickJumpRow}>
          {pilotRegions.map((region) => (
            <Pressable
              key={region.id}
              style={[styles.chip, isNight && styles.nightSurface]}
              onPress={() => focusMapLocation(region.center, region.defaultZoom)}
            >
              <Text style={[styles.chipText, isNight && styles.nightText]}>
                {region.id === 'cl-norte-chico' ? 'IV Región' : 'Zona Central'}
              </Text>
            </Pressable>
          ))}
          {activeFile?.nauticalPmtilesUrl && (
            <Pressable
              style={[
                styles.chip,
                showNauticalLayer && styles.nauticalChipActive,
                isNight && styles.nightSurface,
              ]}
              onPress={() => setShowNauticalLayer((v) => !v)}
            >
              <Text
                style={[
                  styles.chipText,
                  showNauticalLayer && styles.nauticalChipTextActive,
                  isNight && styles.nightText,
                ]}
              >
                {showNauticalLayer ? 'Náutica: ON' : 'Náutica: OFF'}
              </Text>
            </Pressable>
          )}
          {activeFile?.bathyPmtilesUrl && (
            <Pressable
              style={[
                styles.chip,
                showBathyLayer && styles.bathyChipActive,
                isNight && styles.nightSurface,
              ]}
              onPress={() => setShowBathyLayer((v) => !v)}
            >
              <Text
                style={[
                  styles.chipText,
                  showBathyLayer && styles.nauticalChipTextActive,
                  isNight && styles.nightText,
                ]}
              >
                {showBathyLayer ? 'Prof: ON' : 'Prof: OFF'}
              </Text>
            </Pressable>
          )}
          <Pressable
            style={[
              styles.chip,
              showSatelliteLayer && styles.satChipActive,
              isNight && styles.nightSurface,
            ]}
            onPress={() => setShowSatelliteLayer((v) => !v)}
          >
            <Text
              style={[
                styles.chipText,
                showSatelliteLayer && styles.nauticalChipTextActive,
                isNight && styles.nightText,
              ]}
            >
              {showSatelliteLayer ? 'Sat: ON' : 'Sat: OFF'}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Mode Banner: Route Editor */}
      {mode === 'edit-route' && (
        <View style={styles.editorCard}>
          <Text style={styles.editorTitle}>
            Toca el mapa para agregar waypoints ({draftPoints.length} pts · {draftDistNm.toFixed(2)}{' '}
            nm · ETA {formatEta(draftDistNm, nav.defaultPaddleSpeedKn)})
          </Text>
          <View style={styles.editorRow}>
            <TextInput
              style={styles.editorInput}
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Nombre de ruta (opcional)"
              placeholderTextColor="#94A3B8"
            />
            <Pressable
              style={styles.speedPill}
              onPress={() =>
                setDefaultPaddleSpeed(
                  nav.defaultPaddleSpeedKn >= 4.5 ? 2.0 : nav.defaultPaddleSpeedKn + 0.5
                )
              }
            >
              <Text style={styles.speedPillText}>{nav.defaultPaddleSpeedKn.toFixed(1)} kn</Text>
            </Pressable>
          </View>
          <View style={styles.editorRow}>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => setDraftPoints((p) => p.slice(0, -1))}
            >
              <Text style={styles.toolBtnText}>Deshacer</Text>
            </Pressable>
            <Pressable style={styles.saveBtn} onPress={handleSaveDraftRoute}>
              <Text style={styles.toolBtnText}>Guardar Ruta</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Mode Banner: Drop Kayak Marker */}
      {mode === 'add-marker' && (
        <View style={styles.editorCard}>
          <Text style={styles.editorTitle}>Elige tipo y toca el mapa para guardar el punto:</Text>
          <View style={styles.categoryRow}>
            {MARKER_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                style={[
                  styles.categoryPill,
                  { borderColor: categoryColor(cat) },
                  markerCategory === cat && { backgroundColor: categoryColor(cat) },
                ]}
                onPress={() => setMarkerCategory(cat)}
              >
                <Text style={styles.toolBtnText}>{categoryLabel(cat)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Bottom Nautical HUD */}
      <View style={[styles.hudCard, isNight && styles.nightHudCard]}>
        {/* Active Route Guidance Strip */}
        {activeRoute && routeGuidance && (
          <View style={styles.routeStrip}>
            <View style={styles.routeHeader}>
              <Text style={[styles.routeTitle, isNight && styles.nightText]} numberOfLines={1}>
                Ruta: {activeRoute.name}
              </Text>
              <View style={styles.wpControls}>
                <Pressable
                  style={styles.wpBtn}
                  onPress={() => setActiveWaypointIndex(routeGuidance.wpIdx - 1)}
                >
                  <Text style={styles.wpBtnText}>◀</Text>
                </Pressable>
                <Text style={[styles.wpLabel, isNight && styles.nightText]}>
                  WP {routeGuidance.wpIdx + 1}/{routeGuidance.wpCount}
                </Text>
                <Pressable
                  style={styles.wpBtn}
                  onPress={() => setActiveWaypointIndex(routeGuidance.wpIdx + 1)}
                >
                  <Text style={styles.wpBtnText}>▶</Text>
                </Pressable>
                <Pressable style={styles.wpStopBtn} onPress={() => setActiveRoute(null)}>
                  <Text style={styles.wpBtnText}>✕</Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.routeMetricsRow}>
              <Text style={[styles.routeMetric, isNight && styles.nightText]}>
                DIST:{' '}
                {routeGuidance.distToWpNm != null
                  ? `${routeGuidance.distToWpNm.toFixed(2)} nm`
                  : `${routeGuidance.totalNm.toFixed(2)} nm`}
              </Text>
              <Text style={[styles.routeMetric, isNight && styles.nightText]}>
                BRG: {formatHeading(routeGuidance.brgToWp)}
              </Text>
              <Text style={[styles.routeMetric, isNight && styles.nightText]}>
                XTE: {routeGuidance.xteText}
              </Text>
              <Text style={[styles.routeMetric, isNight && styles.nightText]}>
                ETA: {routeGuidance.etaText}
              </Text>
            </View>
          </View>
        )}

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
            <Text style={[styles.metricLabel, isNight && styles.nightMuted]}>OCASO</Text>
            <Text style={[styles.metricValue, isNight && styles.nightText]}>{sunsetLabel}</Text>
          </View>
        </View>

        <View style={styles.coordsRow}>
          <Text style={[styles.coordsText, isNight && styles.nightText]}>
            {gnss
              ? `${formatVhfCoord(gnss.latitude, true)}  ${formatVhfCoord(gnss.longitude, false)}  ${
                  gnss.isLastKnown
                    ? '(Últ. pos.)'
                    : gnss.accuracy != null
                      ? `(±${Math.round(gnss.accuracy)}m)`
                      : ''
                }`
              : gpsStatus === 'denied'
                ? 'Permiso GPS denegado — actívalo en Ajustes'
                : 'GNSS buscando satélites (sal a cielo despejado)...'}
          </Text>
        </View>
      </View>

      {/* Water Lock transparent shield (blocks accidental droplet touches on deck) */}
      {waterLocked && (
        <View style={styles.waterLockOverlay}>
          <Pressable
            style={styles.waterLockPill}
            delayLongPress={1200}
            onLongPress={() => setWaterLocked(false)}
          >
            <Text style={styles.waterLockText}>
              🔒 BLOQUEO AGUA · Mantén pulsado para desbloquear
            </Text>
          </Pressable>
        </View>
      )}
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
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
  },
  mapBadge: {
    flex: 1,
    backgroundColor: 'rgba(11, 37, 69, 0.92)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#4CC9F0',
    justifyContent: 'center',
  },
  mapBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  themeButton: {
    backgroundColor: 'rgba(11, 37, 69, 0.92)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#94A3B8',
    justifyContent: 'center',
  },
  themeButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  sosButton: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    justifyContent: 'center',
  },
  sosButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  toolsRow: {
    position: 'absolute',
    top: 56,
    left: 10,
    right: 10,
    flexDirection: 'row',
    gap: 6,
  },
  toolBtn: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#475569',
    alignItems: 'center',
  },
  toolBtnActive: {
    backgroundColor: '#D97706',
    borderColor: '#FDE68A',
  },
  recBtnActive: {
    backgroundColor: '#DC2626',
    borderColor: '#FCA5A5',
  },
  gpsBtn: {
    backgroundColor: '#0284C7',
    borderColor: '#7DD3FC',
  },
  toolBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  quickJumpRow: {
    position: 'absolute',
    top: 100,
    left: 10,
    right: 10,
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#0B2545',
  },
  chipText: {
    color: '#0B2545',
    fontSize: 11,
    fontWeight: '700',
  },
  nauticalChipActive: {
    backgroundColor: '#7E22CE',
    borderColor: '#D8B4FE',
  },
  bathyChipActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#93C5FD',
  },
  satChipActive: {
    backgroundColor: '#15803D',
    borderColor: '#86EFAC',
  },
  nauticalChipTextActive: {
    color: '#FFFFFF',
  },
  waterLockOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.14)',
    alignItems: 'center',
    paddingTop: 18,
    zIndex: 50,
  },
  waterLockPill: {
    backgroundColor: '#FACC15',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#0F172A',
  },
  waterLockText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '900',
  },
  editorCard: {
    position: 'absolute',
    top: 102,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FACC15',
    gap: 8,
  },
  editorTitle: {
    color: '#FEF08A',
    fontSize: 12,
    fontWeight: '700',
  },
  editorRow: {
    flexDirection: 'row',
    gap: 8,
  },
  editorInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    color: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#475569',
  },
  speedPill: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: 'center',
  },
  speedPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#475569',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtn: {
    flex: 1.4,
    backgroundColor: '#16A34A',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
    backgroundColor: '#1E293B',
  },
  hudCard: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(11, 37, 69, 0.95)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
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
  routeStrip: {
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.16)',
    gap: 6,
  },
  routeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  routeTitle: {
    flex: 1,
    color: '#4CC9F0',
    fontSize: 13,
    fontWeight: '800',
  },
  wpControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  wpBtn: {
    backgroundColor: '#1E3A5F',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  wpStopBtn: {
    backgroundColor: '#B91C1C',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  wpBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  wpLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  routeMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  routeMetric: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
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
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  metricValue: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 1,
  },
  metricUnit: {
    fontSize: 12,
    fontWeight: '600',
  },
  coordsRow: {
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
  },
  coordsText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
