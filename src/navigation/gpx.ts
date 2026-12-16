import type { LatLngPoint } from './geodesic';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unescapeXml(value: string): string {
  return value
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

export function exportRouteToGpx(name: string, points: LatLngPoint[]): string {
  const rtepts = points
    .map((p, idx) => {
      const wpName = escapeXml(p.name || `WP ${idx + 1}`);
      const descTag = p.notes?.trim() ? `<desc>${escapeXml(p.notes.trim())}</desc>` : '';
      return `    <rtept lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}"><name>${wpName}</name>${descTag}</rtept>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="KWK-Navegante" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(name)}</name>
    <time>${new Date().toISOString()}</time>
  </metadata>
  <rte>
    <name>${escapeXml(name)}</name>
${rtepts}
  </rte>
</gpx>
`;
}

export function exportTrackToGpx(name: string, points: LatLngPoint[]): string {
  const trkpts = points
    .map((p) => {
      const timeTag = p.timestamp ? `<time>${new Date(p.timestamp).toISOString()}</time>` : '';
      return `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}">${timeTag}</trkpt>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="KWK-Navegante" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(name)}</name>
    <time>${new Date().toISOString()}</time>
  </metadata>
  <trk>
    <name>${escapeXml(name)}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>
`;
}

export interface ParsedGpxResult {
  name: string;
  points: LatLngPoint[];
}

/**
 * Lightweight GPX 1.1 parser supporting <rtept>, <trkpt>, and fallback <wpt>,
 * preserving waypoint <name> and <desc>/<cmt> tips.
 */
export function parseGpxXml(xml: string, fallbackName = 'Ruta importada GPX'): ParsedGpxResult {
  const nameMatch = xml.match(/<(?:rte|trk)[^>]*>[\s\S]*?<name>([^<]+)<\/name>/i);
  const metaNameMatch = xml.match(/<name>([^<]+)<\/name>/i);
  const name = unescapeXml((nameMatch?.[1] || metaNameMatch?.[1] || fallbackName).trim());

  const extractTagPoints = (tag: 'rtept' | 'trkpt' | 'wpt'): LatLngPoint[] => {
    const regex = new RegExp(`<${tag}([^>]*)>([\\s\\S]*?)<\\/${tag}>|<${tag}([^>]*)\\/>`, 'gi');
    const pts: LatLngPoint[] = [];
    let match: RegExpExecArray | null;

    while ((match = regex.exec(xml)) !== null) {
      const attrs = match[1] ?? match[3] ?? '';
      const inner = match[2] ?? '';
      const latM = attrs.match(/lat=["']([^"']+)["']/i);
      const lonM = attrs.match(/lon=["']([^"']+)["']/i);
      if (!latM || !lonM) continue;

      const lat = Number(latM[1]);
      const lng = Number(lonM[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const wpNameM = inner.match(/<name>([^<]+)<\/name>/i);
      const wpDescM = inner.match(/<(?:desc|cmt)>([^<]+)<\/(?:desc|cmt)>/i);
      pts.push({
        lat,
        lng,
        ...(wpNameM ? { name: unescapeXml(wpNameM[1].trim()) } : {}),
        ...(wpDescM ? { notes: unescapeXml(wpDescM[1].trim()) } : {}),
      });
    }
    return pts;
  };

  let points = extractTagPoints('rtept');
  if (points.length === 0) points = extractTagPoints('trkpt');
  if (points.length === 0) points = extractTagPoints('wpt');

  return { name, points };
}
