import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  deleteInstalledPmtiles,
  downloadRegionPmtiles,
  formatBytes,
  importLocalPmtilesFromPhone,
  listInstalledPmtiles,
  type InstalledPmtiles,
} from '../map/pmtilesManager';
import { CHILE_REGIONS, DEFAULT_GITHUB_RELEASES, type MapRegion } from '../map/regions';
import { setActivePmtiles, useActiveMapState } from '../state/mapSelection';

export default function OfflineMapsScreen() {
  const { activeFile } = useActiveMapState();
  const [installed, setInstalled] = useState<InstalledPmtiles[]>(() => listInstalledPmtiles());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const [ghOwner, setGhOwner] = useState(DEFAULT_GITHUB_RELEASES.owner);
  const [ghRepo, setGhRepo] = useState(DEFAULT_GITHUB_RELEASES.repo);
  const [ghTag, setGhTag] = useState(DEFAULT_GITHUB_RELEASES.tag);

  const refreshInstalled = useCallback(() => {
    setInstalled(listInstalledPmtiles());
  }, []);

  const handleImportFromPhone = async () => {
    try {
      setImporting(true);
      const imported = await importLocalPmtilesFromPhone();
      if (!imported) return;

      refreshInstalled();
      setActivePmtiles(imported);
      Alert.alert(
        'Carta importada',
        `${imported.fileName} (${formatBytes(imported.sizeBytes)}) lista para uso offline.`,
        [{ text: 'Ver en mapa', onPress: () => router.push('/') }]
      );
    } catch (error) {
      Alert.alert('Error al importar', String(error));
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadRegion = async (region: MapRegion) => {
    if (ghOwner === 'YOUR_GITHUB_USER' || !ghOwner.trim() || !ghRepo.trim() || !ghTag.trim()) {
      Alert.alert(
        'Configura tu repositorio GitHub',
        'Ingresa tu usuario/organización, repositorio y tag de GitHub Releases antes de descargar.'
      );
      return;
    }

    try {
      setDownloadingId(region.id);
      const file = await downloadRegionPmtiles(region, {
        owner: ghOwner.trim(),
        repo: ghRepo.trim(),
        tag: ghTag.trim(),
      });
      refreshInstalled();
      setActivePmtiles(file, region);
      Alert.alert(
        'Descarga completada',
        `${region.name} (${formatBytes(file.sizeBytes)}) guardada para navegación offline.`,
        [{ text: 'Abrir mapa', onPress: () => router.push('/') }]
      );
    } catch (error) {
      Alert.alert(
        'Error al descargar desde GitHub Releases',
        `Verifica que exista el asset "${region.fileName}" en el release "${ghTag}".\n\nDetalle: ${String(error)}`
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = (file: InstalledPmtiles) => {
    Alert.alert('Eliminar carta offline', `¿Borrar ${file.fileName} del teléfono?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          deleteInstalledPmtiles(file.fileName);
          if (activeFile?.fileName === file.fileName) {
            setActivePmtiles(null);
          }
          refreshInstalled();
        },
      },
    ]);
  };

  const installedNames = new Set(installed.map((f) => f.fileName));

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Manual Import Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>1. Copiar .pmtiles desde el teléfono</Text>
        <Text style={styles.helperText}>
          Si copiaste un archivo .pmtiles por USB o Descargas a tu Android, impórtalo aquí para
          usarlo 100% offline.
        </Text>
        <Pressable
          style={[styles.primaryButton, importing && styles.buttonDisabled]}
          onPress={handleImportFromPhone}
          disabled={importing}
        >
          {importing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryButtonText}>Importar archivo .pmtiles local</Text>
          )}
        </Pressable>
      </View>

      {/* Installed Offline Maps */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          2. Cartas instaladas en el teléfono ({installed.length})
        </Text>
        {installed.length === 0 ? (
          <Text style={styles.emptyText}>
            Aún no hay cartas .pmtiles instaladas. Importa un archivo local o descarga una región
            desde GitHub Releases.
          </Text>
        ) : (
          installed.map((file) => {
            const isActive = activeFile?.fileName === file.fileName;
            return (
              <View key={file.fileName} style={styles.installedRow}>
                <View style={styles.rowInfo}>
                  <Text style={styles.fileName}>{file.fileName}</Text>
                  <Text style={styles.fileMeta}>
                    {formatBytes(file.sizeBytes)}
                    {file.nauticalSizeBytes
                      ? ` + Náutica (${formatBytes(file.nauticalSizeBytes)})`
                      : ''}
                    {file.bathySizeBytes
                      ? ` + Prof (${formatBytes(file.bathySizeBytes)})`
                      : ''}
                    {file.satSizeBytes
                      ? ` + Sat (${formatBytes(file.satSizeBytes)})`
                      : ''}
                    {isActive ? ' · ACTIVA' : ''}
                  </Text>
                </View>
                <View style={styles.rowActions}>
                  <Pressable
                    style={[styles.smallButton, isActive && styles.activeButton]}
                    onPress={() => {
                      setActivePmtiles(file);
                      router.push('/');
                    }}
                  >
                    <Text style={styles.smallButtonText}>{isActive ? 'Activa' : 'Usar'}</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.smallButton, styles.deleteButton]}
                    onPress={() => handleDelete(file)}
                  >
                    <Text style={styles.smallButtonText}>Borrar</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* GitHub Releases Config & Region Catalog */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>3. Descargar desde GitHub Releases</Text>
        <Text style={styles.helperText}>
          Configura el repositorio donde alojes los paquetes .pmtiles de Chile e islas:
        </Text>

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={ghOwner}
            onChangeText={setGhOwner}
            placeholder="Usuario GitHub"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            value={ghRepo}
            onChangeText={setGhRepo}
            placeholder="Repositorio"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
        </View>
        <TextInput
          style={styles.input}
          value={ghTag}
          onChangeText={setGhTag}
          placeholder="Tag del release (ej. maps-v0.1.0)"
          placeholderTextColor="#64748B"
          autoCapitalize="none"
        />

        {CHILE_REGIONS.map((region) => {
          const isInstalled = installedNames.has(region.fileName);
          const isDownloading = downloadingId === region.id;
          return (
            <View key={region.id} style={styles.regionRow}>
              <View style={styles.rowInfo}>
                <Text style={styles.regionName}>
                  {region.name} {region.isDefault ? '★' : ''}
                </Text>
                <Text style={styles.regionSubtitle}>{region.subtitle}</Text>
                <Text style={styles.fileMeta}>
                  {region.fileName} · ~{region.estimatedSizeMb} MB
                </Text>
              </View>

              <Pressable
                style={[
                  styles.downloadButton,
                  isInstalled && styles.installedButton,
                  isDownloading && styles.buttonDisabled,
                ]}
                onPress={() => handleDownloadRegion(region)}
                disabled={downloadingId !== null}
              >
                {isDownloading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.smallButtonText}>
                    {isInstalled ? 'Actualizar' : 'Descargar'}
                  </Text>
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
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
    gap: 14,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 10,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  helperText: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 18,
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 13,
    fontStyle: 'italic',
  },
  primaryButton: {
    backgroundColor: '#0284C7',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  installedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    gap: 8,
  },
  regionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    gap: 10,
  },
  rowInfo: {
    flex: 1,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 6,
  },
  fileName: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  regionName: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  regionSubtitle: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
  },
  fileMeta: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  smallButton: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  activeButton: {
    backgroundColor: '#15803D',
  },
  deleteButton: {
    backgroundColor: '#B91C1C',
  },
  downloadButton: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 88,
    alignItems: 'center',
  },
  installedButton: {
    backgroundColor: '#475569',
  },
  smallButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
});
