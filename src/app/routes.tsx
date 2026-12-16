import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { SavedRoute, SavedTrack } from '../db/storage';
import { formatDistanceKm, formatEtaKm, totalDistanceKm } from '../navigation/geodesic';
import { exportRouteToGpx, exportTrackToGpx, parseGpxXml } from '../navigation/gpx';
import { formatVhfCoord } from '../navigation/nauticalFormat';
import { focusMapLocation } from '../state/mapSelection';
import {
  categoryColor,
  categoryLabel,
  createSavedRoute,
  removeKayakMarker,
  removeSavedRoute,
  removeSavedTrack,
  requestEditRouteOnMap,
  routeSpeedKmh,
  setActiveRoute,
  setViewedTrack,
  useNavigationStore,
} from '../state/navigationStore';

type SectionTab = 'routes' | 'tracks' | 'markers';

export default function RoutesAndGpxScreen() {
  const nav = useNavigationStore();
  const [section, setSection] = useState<SectionTab>('routes');

  const handleImportGpx = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (picked.canceled || !picked.assets || picked.assets.length === 0) return;

      const asset = picked.assets[0];
      const xml = await new File(asset.uri).text();
      const parsed = parseGpxXml(xml, asset.name?.replace(/\.gpx$/i, '') || 'Ruta GPX');

      if (parsed.points.length < 2) {
        Alert.alert('GPX sin puntos válidos', 'El archivo no contiene al menos 2 coordenadas.');
        return;
      }

      const route = createSavedRoute(parsed.name, parsed.points, nav.defaultPaddleSpeedKmh);
      const first = route.points[0];
      focusMapLocation([first.lng, first.lat], 12);

      Alert.alert(
        'GPX importado',
        `"${route.name}" (${route.points.length} pts · ${formatDistanceKm(totalDistanceKm(route.points))}) cargada en el mapa.`,
        [{ text: 'Ir al mapa', onPress: () => router.push('/') }]
      );
    } catch (error) {
      Alert.alert('Error al importar GPX', String(error));
    }
  };

  const shareGpxFile = async (fileName: string, gpxXml: string) => {
    try {
      const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_') + '.gpx';
      const outFile = new File(Paths.cache, safeName);
      if (outFile.exists) {
        outFile.delete();
      }
      outFile.create();
      outFile.write(gpxXml);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(outFile.uri, {
          mimeType: 'application/gpx+xml',
          dialogTitle: `Exportar ${safeName}`,
        });
      } else {
        Alert.alert('GPX generado', `Guardado en ${outFile.uri}`);
      }
    } catch (error) {
      Alert.alert('Error al exportar GPX', String(error));
    }
  };

  const handleNavigateRoute = (route: SavedRoute) => {
    setActiveRoute(route.id);
    if (route.points.length > 0) {
      focusMapLocation([route.points[0].lng, route.points[0].lat], 12);
    }
    router.push('/');
  };

  const handleEditRoute = (route: SavedRoute) => {
    requestEditRouteOnMap(route.id);
    router.push('/');
  };

  const handleViewTrack = (track: SavedTrack) => {
    setViewedTrack(track.id);
    if (track.points.length > 0) {
      focusMapLocation([track.points[0].lng, track.points[0].lat], 12);
    }
    router.push('/');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Import GPX Action */}
      <Pressable style={styles.importBtn} onPress={handleImportGpx}>
        <Text style={styles.importBtnText}>Importar archivo .GPX desde el teléfono</Text>
      </Pressable>

      {/* Section Switcher */}
      <View style={styles.segmentRow}>
        <Pressable
          style={[styles.segmentBtn, section === 'routes' && styles.segmentActive]}
          onPress={() => setSection('routes')}
        >
          <Text style={styles.segmentText}>Rutas ({nav.routes.length})</Text>
        </Pressable>
        <Pressable
          style={[styles.segmentBtn, section === 'tracks' && styles.segmentActive]}
          onPress={() => setSection('tracks')}
        >
          <Text style={styles.segmentText}>Tracks ({nav.tracks.length})</Text>
        </Pressable>
        <Pressable
          style={[styles.segmentBtn, section === 'markers' && styles.segmentActive]}
          onPress={() => setSection('markers')}
        >
          <Text style={styles.segmentText}>Puntos ({nav.markers.length})</Text>
        </Pressable>
      </View>

      {/* Routes List */}
      {section === 'routes' && (
        <View style={styles.list}>
          {nav.routes.length === 0 ? (
            <Text style={styles.emptyText}>
              No hay rutas guardadas. Crea una tocando &quot;+ Ruta&quot; en el mapa o importa un
              archivo .gpx.
            </Text>
          ) : (
            nav.routes.map((route) => {
              const distKm = totalDistanceKm(route.points);
              const speedKmh = routeSpeedKmh(route);
              const isActive = nav.activeRouteId === route.id;
              const notesCount = route.points.filter((p) => p.notes?.trim()).length;
              return (
                <View key={route.id} style={styles.card}>
                  <Text style={styles.cardTitle}>
                    {route.name} {isActive ? '· ACTIVA' : ''}
                  </Text>
                  <Text style={styles.cardMeta}>
                    {route.points.length} pts · {formatDistanceKm(distKm)} · ETA{' '}
                    {formatEtaKm(distKm, speedKmh)} ({speedKmh.toFixed(1)} km/h)
                    {notesCount > 0 ? ` · 💡 ${notesCount} tip(s)` : ''}
                  </Text>
                  <View style={styles.actionsRow}>
                    <Pressable
                      style={[styles.actionBtn, styles.primaryAction]}
                      onPress={() => handleNavigateRoute(route)}
                    >
                      <Text style={styles.actionText}>Navegar</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.actionBtn, styles.editAction]}
                      onPress={() => handleEditRoute(route)}
                    >
                      <Text style={styles.actionText}>Editar</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtn}
                      onPress={() =>
                        shareGpxFile(route.name, exportRouteToGpx(route.name, route.points))
                      }
                    >
                      <Text style={styles.actionText}>GPX</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.actionBtn, styles.dangerAction]}
                      onPress={() => removeSavedRoute(route.id)}
                    >
                      <Text style={styles.actionText}>Borrar</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* Tracks List */}
      {section === 'tracks' && (
        <View style={styles.list}>
          {nav.tracks.length === 0 ? (
            <Text style={styles.emptyText}>
              Aún no has grabado tracks. Usa el botón &quot;● REC&quot; en el mapa para grabar tu
              recorrido en kayak.
            </Text>
          ) : (
            nav.tracks.map((track) => {
              const distKm = totalDistanceKm(track.points);
              return (
                <View key={track.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{track.name}</Text>
                  <Text style={styles.cardMeta}>
                    {formatDistanceKm(distKm)} · {track.points.length} puntos GPS ·{' '}
                    {new Date(track.startedAt).toLocaleString()}
                  </Text>
                  <View style={styles.actionsRow}>
                    <Pressable
                      style={[styles.actionBtn, styles.primaryAction]}
                      onPress={() => handleViewTrack(track)}
                    >
                      <Text style={styles.actionText}>Ver en mapa</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtn}
                      onPress={() =>
                        shareGpxFile(track.name, exportTrackToGpx(track.name, track.points))
                      }
                    >
                      <Text style={styles.actionText}>Exportar GPX</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.actionBtn, styles.dangerAction]}
                      onPress={() => removeSavedTrack(track.id)}
                    >
                      <Text style={styles.actionText}>Borrar</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* Markers List */}
      {section === 'markers' && (
        <View style={styles.list}>
          {nav.markers.length === 0 ? (
            <Text style={styles.emptyText}>
              Sin puntos guardados. Toca &quot;+ Punto&quot; en el mapa para marcar embarques,
              desembarcos, escapes o peligros.
            </Text>
          ) : (
            nav.markers.map((m) => (
              <View key={m.id} style={styles.card}>
                <View style={styles.markerHeader}>
                  <View
                    style={[styles.categoryDot, { backgroundColor: categoryColor(m.category) }]}
                  />
                  <Text style={styles.cardTitle}>
                    {m.name} ({categoryLabel(m.category)})
                  </Text>
                </View>
                <Text style={styles.cardMeta}>
                  {formatVhfCoord(m.lat, true)} · {formatVhfCoord(m.lng, false)}
                </Text>
                <View style={styles.actionsRow}>
                  <Pressable
                    style={[styles.actionBtn, styles.primaryAction]}
                    onPress={() => {
                      focusMapLocation([m.lng, m.lat], 14);
                      router.push('/');
                    }}
                  >
                    <Text style={styles.actionText}>Ver en mapa</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.actionBtn, styles.dangerAction]}
                    onPress={() => removeKayakMarker(m.id)}
                  >
                    <Text style={styles.actionText}>Borrar</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 32,
  },
  importBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  importBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    paddingVertical: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: '#0369A1',
    borderColor: '#38BDF8',
  },
  segmentText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  list: {
    gap: 10,
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 13,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 16,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 6,
  },
  markerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  cardTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
  },
  cardMeta: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryAction: {
    backgroundColor: '#0284C7',
  },
  editAction: {
    backgroundColor: '#D97706',
  },
  dangerAction: {
    backgroundColor: '#B91C1C',
    flex: 0.75,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
