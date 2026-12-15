import fs from 'node:fs';

/**
 * Normalizes GDAL contour GeoJSON outputs (depth bands + isobath lines)
 * into clean GeoJSONSeq files for Tippecanoe (`bathy_bands` & `isobaths`).
 *
 * Usage:
 *   node prepare-bathy-geojson.mjs bands <in.geojson> <out.geojsonl>
 *   node prepare-bathy-geojson.mjs lines <in.geojson> <out.geojsonl>
 */

const [mode, inputPath, outputPath] = process.argv.slice(2);
if (!mode || !inputPath || !outputPath) {
  console.error('Usage: node prepare-bathy-geojson.mjs <bands|lines> <in.geojson> <out.geojsonl>');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const features = Array.isArray(raw.features) ? raw.features : [];
const out = fs.createWriteStream(outputPath, { encoding: 'utf8' });
let count = 0;

for (const feat of features) {
  if (!feat || !feat.geometry) continue;
  const props = feat.properties || {};

  if (mode === 'bands') {
    const elevMax = Number(props.elev_max);
    const elevMin = Number(props.elev_min);
    // Keep only underwater bands (elev_max <= 0)
    if (!Number.isFinite(elevMax) || elevMax > 0) continue;

    // Positive depth in meters at the shallow edge of the band (0, 10, 20, 50, 100, 200, 500, 1000, 2000)
    const depthMin = Math.max(0, Math.round(-elevMax));
    const depthMax = Number.isFinite(elevMin) ? Math.max(depthMin, Math.round(-elevMin)) : depthMin;

    out.write(
      `${JSON.stringify({
        type: 'Feature',
        geometry: feat.geometry,
        properties: {
          depth_min: depthMin,
          depth_max: depthMax,
        },
      })}\n`
    );
    count += 1;
  } else if (mode === 'lines') {
    const elev = Number(props.elev);
    if (!Number.isFinite(elev) || elev >= 0) continue;

    const depth = Math.round(-elev);
    out.write(
      `${JSON.stringify({
        type: 'Feature',
        geometry: feat.geometry,
        properties: {
          depth,
          label: `${depth}m`,
        },
      })}\n`
    );
    count += 1;
  }
}

out.end();
console.log(`Prepared ${count} bathymetry ${mode} features -> ${outputPath}`);
