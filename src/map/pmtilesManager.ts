import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { ensureOfflineGlyphs } from './glyphsManager';
import { buildGitHubReleaseUrl, DEFAULT_GITHUB_RELEASES, type MapRegion } from './regions';

export interface InstalledPmtiles {
  fileName: string;
  fileUri: string;
  pmtilesUrl: string;
  sizeBytes: number;
  nauticalFileName?: string;
  nauticalPmtilesUrl?: string;
  nauticalSizeBytes?: number;
  bathyFileName?: string;
  bathyPmtilesUrl?: string;
  bathySizeBytes?: number;
  satFileName?: string;
  satPmtilesUrl?: string;
  satSizeBytes?: number;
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

export function getCompanionNauticalName(baseFileName: string): string {
  return baseFileName.replace(/\.pmtiles$/i, '-nautical.pmtiles');
}

export function getCompanionBathyName(baseFileName: string): string {
  return baseFileName.replace(/\.pmtiles$/i, '-bathy.pmtiles');
}

export function getCompanionSatName(baseFileName: string): string {
  return baseFileName.replace(/\.pmtiles$/i, '-sat.pmtiles');
}

function isCompanionOverlayFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return (
    lower.endsWith('-nautical.pmtiles') ||
    lower.endsWith('-bathy.pmtiles') ||
    lower.endsWith('-sat.pmtiles')
  );
}

export function listInstalledPmtiles(): InstalledPmtiles[] {
  const dir = getPmtilesDirectory();
  const entries = dir.list();
  const allFiles = new Map<string, File>();

  for (const entry of entries) {
    if (entry instanceof File && entry.name.toLowerCase().endsWith('.pmtiles')) {
      allFiles.set(entry.name, entry);
    }
  }

  const results: InstalledPmtiles[] = [];

  for (const [name, file] of allFiles.entries()) {
    if (isCompanionOverlayFile(name)) {
      continue;
    }

    const nauticalFile = allFiles.get(getCompanionNauticalName(name));
    const bathyFile = allFiles.get(getCompanionBathyName(name));
    const satFile = allFiles.get(getCompanionSatName(name));

    results.push({
      fileName: name,
      fileUri: file.uri,
      pmtilesUrl: toMapLibrePmtilesUrl(file.uri),
      sizeBytes: file.size ?? 0,
      ...(nauticalFile
        ? {
            nauticalFileName: nauticalFile.name,
            nauticalPmtilesUrl: toMapLibrePmtilesUrl(nauticalFile.uri),
            nauticalSizeBytes: nauticalFile.size ?? 0,
          }
        : {}),
      ...(bathyFile
        ? {
            bathyFileName: bathyFile.name,
            bathyPmtilesUrl: toMapLibrePmtilesUrl(bathyFile.uri),
            bathySizeBytes: bathyFile.size ?? 0,
          }
        : {}),
      ...(satFile
        ? {
            satFileName: satFile.name,
            satPmtilesUrl: toMapLibrePmtilesUrl(satFile.uri),
            satSizeBytes: satFile.size ?? 0,
          }
        : {}),
    });
  }

  return results.sort((a, b) => a.fileName.localeCompare(b.fileName));
}

async function tryDownloadOptionalOverlay(
  dir: Directory,
  fileName: string,
  releaseConfig = DEFAULT_GITHUB_RELEASES
): Promise<File | null> {
  try {
    const dest = new File(dir, fileName);
    const url = buildGitHubReleaseUrl(fileName, releaseConfig);
    return await File.downloadFileAsync(url, dest, { idempotent: true });
  } catch {
    return null;
  }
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

  // Download Layer 1 Nautical, Layer 2 Bathymetry & Offline Satellite overlays if published
  const [nauticalFile, bathyFile, satFile] = await Promise.all([
    tryDownloadOptionalOverlay(dir, region.nauticalFileName, releaseConfig),
    tryDownloadOptionalOverlay(dir, region.bathyFileName, releaseConfig),
    tryDownloadOptionalOverlay(dir, region.satFileName, releaseConfig),
  ]);

  return {
    fileName: downloaded.name,
    fileUri: downloaded.uri,
    pmtilesUrl: toMapLibrePmtilesUrl(downloaded.uri),
    sizeBytes: downloaded.size ?? 0,
    ...(nauticalFile
      ? {
          nauticalFileName: nauticalFile.name,
          nauticalPmtilesUrl: toMapLibrePmtilesUrl(nauticalFile.uri),
          nauticalSizeBytes: nauticalFile.size ?? 0,
        }
      : {}),
    ...(bathyFile
      ? {
          bathyFileName: bathyFile.name,
          bathyPmtilesUrl: toMapLibrePmtilesUrl(bathyFile.uri),
          bathySizeBytes: bathyFile.size ?? 0,
        }
      : {}),
    ...(satFile
      ? {
          satFileName: satFile.name,
          satPmtilesUrl: toMapLibrePmtilesUrl(satFile.uri),
          satSizeBytes: satFile.size ?? 0,
        }
      : {}),
  };
}

/**
 * Lets the user select a .pmtiles file manually copied to their Android device
 * (e.g., via USB cable into Downloads) and copies it into the app's offline map folder.
 * Supports base maps as well as companion `*-nautical.pmtiles` and `*-bathy.pmtiles` overlays.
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

  if (isCompanionOverlayFile(safeName)) {
    const baseName = safeName.replace(/-(?:nautical|bathy|sat)\.pmtiles$/i, '.pmtiles');
    const matchedBase = listInstalledPmtiles().find((m) => m.fileName === baseName);
    if (matchedBase) {
      return matchedBase;
    }
  }

  const refreshed = listInstalledPmtiles().find((m) => m.fileName === destination.name);
  if (refreshed) {
    return refreshed;
  }

  return {
    fileName: destination.name,
    fileUri: destination.uri,
    pmtilesUrl: toMapLibrePmtilesUrl(destination.uri),
    sizeBytes: destination.size ?? 0,
  };
}

export function deleteInstalledPmtiles(fileName: string): void {
  const dir = getPmtilesDirectory();
  const candidates = [
    fileName,
    getCompanionNauticalName(fileName),
    getCompanionBathyName(fileName),
    getCompanionSatName(fileName),
  ];
  for (const name of candidates) {
    const file = new File(dir, name);
    if (file.exists) {
      file.delete();
    }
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
