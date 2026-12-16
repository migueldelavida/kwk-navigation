import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

/**
 * Downloads open-license EOX Sentinel-2 Cloudless satellite tiles (CC-BY-SA)
 * for a regional bounding box (z6–z12) and packs them into an MBTiles file,
 * ready to be converted to `.pmtiles` via `pmtiles convert`.
 *
 * Usage:
 *   node build-satellite-mbtiles.mjs <regionId> <west,south,east,north> <output.mbtiles> [maxZoom=12]
 */

const [regionId, boundsArg, outPath, maxZoomArg] = process.argv.slice(2);
if (!regionId || !boundsArg || !outPath) {
  console.error(
    'Usage: node build-satellite-mbtiles.mjs <regionId> <west,south,east,north> <output.mbtiles> [maxZoom=12]'
  );
  process.exit(1);
}

const [west, south, east, north] = boundsArg.split(',').map(Number);
const minZoom = 6;
const maxZoom = Number(maxZoomArg || 12);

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

const tileList = [];
for (let z = minZoom; z <= maxZoom; z++) {
  const xMin = lon2tile(west, z);
  const xMax = lon2tile(east, z);
  const yMin = lat2tile(north, z);
  const yMax = lat2tile(south, z);

  for (let x = xMin; x <= xMax; x++) {
    for (let y = yMin; y <= yMax; y++) {
      tileList.push({ z, x, y });
    }
  }
}

console.log(
  `[${regionId}] Building offline Sentinel-2 satellite MBTiles (${tileList.length} tiles, z${minZoom}–z${maxZoom})...`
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
insertMeta.run('center', `${centerLng},${centerLat},9`);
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

const CONCURRENCY = 12;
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
