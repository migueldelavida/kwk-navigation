import type { LatLngPoint } from './geodesic';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportRouteToGpx(name: string, points: LatLngPoint[]): string {
  const rtepts = points
    .map(
      (p, idx) =>
        `    <rtept lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}"><name>${escapeXml(
          p.name || `WP ${idx + 1}`
        )}</name></rtept>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="KWK Navigation" xmlns="http://www.topografix.com/GPX/1/1">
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
<gpx version="1.1" creator="KWK Navigation" xmlns="http://www.topografix.com/GPX/1/1">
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
 * Lightweight GPX 1.1 parser supporting <rtept>, <trkpt>, and fallback <wpt>.
 * Works 100% offline with zero native XML parser dependencies.
 */
export function parseGpxXml(xml: string, fallbackName = 'Ruta importada GPX'): ParsedGpxResult {
  const nameMatch = xml.match(/<(?:rte|trk)[^>]*>[\s\S]*?<name>([^<]+)<\/name>/i);
  const metaNameMatch = xml.match(/<name>([^<]+)<\/name>/i);
  const name = (nameMatch?.[1] || metaNameMatch?.[1] || fallbackName).trim();

  const extractTagPoints = (tag: 'rtept' | 'trkpt' | 'wpt'): LatLngPoint[] => {
    const regex = new RegExp(
      `<${tag}[^>]*lat=["']([^"']+)["'][^>]*lon=["']([^"']+)["'][^>]*>|<${tag}[^>]*lon=["']([^"']+)["'][^>]*lat=["']([^"']+)["'][^>]*>`,
      'gi'
    );
    const pts: LatLngPoint[] = [];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(xml)) !== null) {
      const lat = Number(match[1] ?? match[4]);
      const lng = Number(match[2] ?? match[3]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        pts.push({ lat, lng });
      }
    }
    return pts;
  };

  let points = extractTagPoints('rtept');
  if (points.length === 0) points = extractTagPoints('trkpt');
  if (points.length === 0) points = extractTagPoints('wpt');

  return { name, points };
}
