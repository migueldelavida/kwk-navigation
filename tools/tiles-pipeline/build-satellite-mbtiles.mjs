import fs from 'node:fs';
import readline from 'node:readline';
import { DatabaseSync } from 'node:sqlite';

/**
 * Downloads open-license EOX Sentinel-2 Cloudless satellite tiles (CC-BY-SA)
 * and packs them into an MBTiles file for conversion to `.pmtiles`:
 * - z6–z11: full regional bounding box (fast overview)
 * - z12–z14: ONLY coastal corridor tiles (within ~1-tile buffer of OSM `natural=coastline`)
 *   so beaches, coves, islands, and cliffs get 4x sharper native 10m/px imagery without
 *   wasting space on inland desert or deep open ocean!
 *
 * Usage:
 *   node build-satellite-mbtiles.mjs <regionId> <west,south,east,north> <output.mbtiles> [coastline.geojsonl] [maxZoom=14]
 */

const [regionId, boundsArg, outPath, coastlinePath, maxZoomArg] = process.argv.slice(2);
if (!regionId || !boundsArg || !outPath) {
  console.error(
    'Usage: node build-satellite-mbtiles.mjs <regionId> <west,south,east,north> <output.mbtiles> [coastline.geojsonl] [maxZoom=14]'
  );
  process.exit(1);
}

const [west, south, east, north] = boundsArg.split(',').map(Number);
const minZoom = 6;
const overviewMaxZoom = 11;
const maxZoom = Number(maxZoomArg || 14);

const TILE_URLS = [
  (z, x, y) =>
    `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/${z}/${y}/${x}.jpg`,
  (z, x, y) =>
    `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2021_3857/default/GoogleMapsCompatible/${z}/${y}/${x}.jpg`,
];

function lon2tile(lon, zoom) {
  return Math.floor(((lon + 180) / 360) * 2 ** zoom);
}

function lat2tile(lat, zoom) {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** zoom
  );
}

/** Collect coastline [lng, lat] sample points from GeoJSONSeq to build the coastal corridor. */
async function loadCoastlinePoints(filePath) {
  const pts = [];
  if (!filePath || !fs.existsSync(filePath)) return pts;

  const rl = readline.createInterface({
    input: fs.createReadStream(filePath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  const pushCoords = (coords) => {
    if (!Array.isArray(coords) || coords.length === 0) return;
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      pts.push([coords[0], coords[1]]);
      return;
    }
    for (const child of coords) {
      pushCoords(child);
    }
  };

  for await (const rawLine of rl) {
    const line = rawLine.replace(/^\x1e/, '').trim();
    if (!line) continue;
    try {
      const feat = JSON.parse(line);
      if (feat?.geometry?.coordinates) {
        pushCoords(feat.geometry.coordinates);
      }
    } catch {
      // Skip malformed line
    }
  }
  return pts;
}

const tileSet = new Set();
const tileList = [];

function addTile(z, x, y) {
  const maxIdx = 2 ** z - 1;
  if (x < 0 || y < 0 || x > maxIdx || y > maxIdx) return;
  const key = `${z}/${x}/${y}`;
  if (!tileSet.has(key)) {
    tileSet.add(key);
    tileList.push({ z, x, y });
  }
}

// 1. Overview zooms (z6–z11): full bounding box
for (let z = minZoom; z <= Math.min(overviewMaxZoom, maxZoom); z++) {
  const xMin = lon2tile(west, z);
  const xMax = lon2tile(east, z);
  const yMin = lat2tile(north, z);
  const yMax = lat2tile(south, z);

  for (let x = xMin; x <= xMax; x++) {
    for (let y = yMin; y <= yMax; y++) {
      addTile(z, x, y);
    }
  }
}

// 2. High-detail coastal corridor zooms (z12–z14): only tiles near coastline
const coastPts = await loadCoastlinePoints(coastlinePath);
if (coastPts.length > 0) {
  for (let z = overviewMaxZoom + 1; z <= maxZoom; z++) {
    // 1-tile buffer around coastline (~4.8 km at z13, ~2.4 km at z14)
    const buffer = z >= 14 ? 1 : 1;
    for (const [lng, lat] of coastPts) {
      if (lng < west || lng > east || lat < south || lat > north) continue;
      const cx = lon2tile(lng, z);
      const cy = lat2tile(lat, z);
      for (let dx = -buffer; dx <= buffer; dx++) {
        for (let dy = -buffer; dy <= buffer; dy++) {
          addTile(z, cx + dx, cy + dy);
        }
      }
    }
  }
} else {
  // Fallback if no coastline file was provided: cap at z12 full bbox
  const z = 12;
  const xMin = lon2tile(west, z);
  const xMax = lon2tile(east, z);
  const yMin = lat2tile(north, z);
  const yMax = lat2tile(south, z);
  for (let x = xMin; x <= xMax; x++) {
    for (let y = yMin; y <= yMax; y++) {
      addTile(z, x, y);
    }
  }
}

console.log(
  `[${regionId}] Building coastal Sentinel-2 satellite MBTiles (${tileList.length} tiles, z${minZoom}–z${maxZoom}, coastPts=${coastPts.length})...`
);

if (fs.existsSync(outPath)) {
  fs.unlinkSync(outPath);
}

const db = new DatabaseSync(outPath);
db.exec(`
  CREATE TABLE metadata (name TEXT, value TEXT);
  CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB);
  CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row);
`);

const insertMeta = db.prepare('INSERT INTO metadata (name, value) VALUES (?, ?)');
const centerLng = ((west + east) / 2).toFixed(4);
const centerLat = ((south + north) / 2).toFixed(4);
insertMeta.run('name', `${regionId}-satellite`);
insertMeta.run('format', 'jpg');
insertMeta.run('bounds', `${west},${south},${east},${north}`);
insertMeta.run('center', `${centerLng},${centerLat},10`);
insertMeta.run('minzoom', String(minZoom));
insertMeta.run('maxzoom', String(maxZoom));
insertMeta.run('attribution', 'Sentinel-2 cloudless by EOX IT Services GmbH (CC-BY-SA 4.0)');

const insertTile = db.prepare(
  'INSERT OR REPLACE INTO tiles (zoom_level, tile_column, tile_row, tile_data) VALUES (?, ?, ?, ?)'
);

async function fetchTileBuffer(z, x, y) {
  for (const buildUrl of TILE_URLS) {
    try {
      const res = await fetch(buildUrl(z, x, y), {
        headers: { 'User-Agent': 'KWK-Navegante/0.7 (open-source sea kayak app)' },
        signal: AbortSignal.timeout(12000),
      });
      if (res.ok) {
        const arr = await res.arrayBuffer();
        if (arr.byteLength > 200) {
          return Buffer.from(arr);
        }
      }
    } catch {
      // Try next mirror/year
    }
  }
  return null;
}

const CONCURRENCY = 16;
let cursor = 0;
let okCount = 0;

async function worker() {
  while (cursor < tileList.length) {
    const idx = cursor++;
    const { z, x, y } = tileList[idx];
    const buf = await fetchTileBuffer(z, x, y);
    if (buf) {
      // MBTiles uses TMS Y-axis (flipped)
      const tmsY = 2 ** z - 1 - y;
      insertTile.run(z, x, tmsY, buf);
      okCount += 1;
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
db.close();

console.log(`[${regionId}] Wrote ${okCount}/${tileList.length} satellite tiles -> ${outPath}`);
if (okCount === 0) {
  process.exit(1);
}
