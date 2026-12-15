import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { ensureOfflineGlyphs } from './glyphsManager';
import { buildGitHubReleaseUrl, DEFAULT_GITHUB_RELEASES, type MapRegion } from './regions';

export interface InstalledPmtiles {
  fileName: string;
  fileUri: string;
  pmtilesUrl: string;
  sizeBytes: number;
}

function getPmtilesDirectory(): Directory {
  const dir = new Directory(Paths.document, 'pmtiles');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function toMapLibrePmtilesUrl(fileUri: string): string {
  // MapLibre Native Android expects `pmtiles://file:///...`
  if (fileUri.startsWith('pmtiles://')) {
    return fileUri;
  }
  if (fileUri.startsWith('file://')) {
    return `pmtiles://${fileUri}`;
  }
  return `pmtiles://file://${fileUri}`;
}

export function listInstalledPmtiles(): InstalledPmtiles[] {
  const dir = getPmtilesDirectory();
  const entries = dir.list();
  const results: InstalledPmtiles[] = [];

  for (const entry of entries) {
    if (entry instanceof File && entry.name.toLowerCase().endsWith('.pmtiles')) {
      results.push({
        fileName: entry.name,
        fileUri: entry.uri,
        pmtilesUrl: toMapLibrePmtilesUrl(entry.uri),
        sizeBytes: entry.size ?? 0,
      });
    }
  }

  return results.sort((a, b) => a.fileName.localeCompare(b.fileName));
}

export async function downloadRegionPmtiles(
  region: MapRegion,
  releaseConfig = DEFAULT_GITHUB_RELEASES
): Promise<InstalledPmtiles> {
  // Pre-cache offline PBF fonts (~300 KB) while online so coastal names work in Airplane Mode
  await ensureOfflineGlyphs();

  const dir = getPmtilesDirectory();
  const destination = new File(dir, region.fileName);
  const url = buildGitHubReleaseUrl(region.fileName, releaseConfig);

  const downloaded = await File.downloadFileAsync(url, destination, {
    idempotent: true,
  });

  return {
    fileName: downloaded.name,
    fileUri: downloaded.uri,
    pmtilesUrl: toMapLibrePmtilesUrl(downloaded.uri),
    sizeBytes: downloaded.size ?? 0,
  };
}

/**
 * Lets the user select a .pmtiles file manually copied to their Android device
 * (e.g., via USB cable into Downloads) and copies it into the app's offline map folder.
 */
export async function importLocalPmtilesFromPhone(): Promise<InstalledPmtiles | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const rawName = asset.name || 'custom-map.pmtiles';
  const safeName = rawName.toLowerCase().endsWith('.pmtiles')
    ? rawName.replace(/[^a-zA-Z0-9._-]/g, '_')
    : `${rawName.replace(/[^a-zA-Z0-9._-]/g, '_')}.pmtiles`;

  const dir = getPmtilesDirectory();
  const destination = new File(dir, safeName);
  if (destination.exists) {
    destination.delete();
  }

  const source = new File(asset.uri);
  source.copy(destination);

  return {
    fileName: destination.name,
    fileUri: destination.uri,
    pmtilesUrl: toMapLibrePmtilesUrl(destination.uri),
    sizeBytes: destination.size ?? 0,
  };
}

export function deleteInstalledPmtiles(fileName: string): void {
  const dir = getPmtilesDirectory();
  const target = new File(dir, fileName);
  if (target.exists) {
    target.delete();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${mb.toFixed(1)} MB`;
}
