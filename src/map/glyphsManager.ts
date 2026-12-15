import { Directory, File, Paths } from 'expo-file-system';

const REMOTE_GLYPHS_BASE = 'https://protomaps.github.io/basemaps-assets/fonts';
const FONT_STACKS = ['Noto Sans Regular', 'Noto Sans Medium'] as const;
const RANGES = ['0-255', '256-511'] as const;

function getFontsRootDir(): Directory {
  const dir = new Directory(Paths.document, 'fonts');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function hasLocalGlyphs(): boolean {
  try {
    const root = getFontsRootDir();
    for (const font of FONT_STACKS) {
      const checkFile = new File(new Directory(root, font), '0-255.pbf');
      if (!checkFile.exists || (checkFile.size ?? 0) === 0) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns a local file:// glyph template when cached offline, otherwise falls back
 * to the public Protomaps font CDN (which MapLibre also caches natively).
 */
export function getGlyphsUrlTemplate(): string {
  if (hasLocalGlyphs()) {
    const rootUri = getFontsRootDir().uri.replace(/\/+$/, '');
    return `${rootUri}/{fontstack}/{range}.pbf`;
  }
  return `${REMOTE_GLYPHS_BASE}/{fontstack}/{range}.pbf`;
}

/**
 * Pre-downloads Latin/Spanish PBF font glyphs (~300 KB total) so coastal place names
 * render 100% offline even in Airplane Mode. Safe to call silently on app startup.
 */
export async function ensureOfflineGlyphs(): Promise<boolean> {
  if (hasLocalGlyphs()) {
    return true;
  }

  try {
    const root = getFontsRootDir();
    for (const font of FONT_STACKS) {
      const fontDir = new Directory(root, font);
      if (!fontDir.exists) {
        fontDir.create({ intermediates: true, idempotent: true });
      }
      for (const range of RANGES) {
        const dest = new File(fontDir, `${range}.pbf`);
        if (dest.exists && (dest.size ?? 0) > 0) continue;
        const url = `${REMOTE_GLYPHS_BASE}/${encodeURIComponent(font)}/${range}.pbf`;
        await File.downloadFileAsync(url, dest, { idempotent: true });
      }
    }
    return hasLocalGlyphs();
  } catch {
    // Offline on first launch — will retry next time online
    return false;
  }
}
