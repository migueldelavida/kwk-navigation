import fs from 'node:fs';
import readline from 'node:readline';

/**
 * Classifies filtered OSM/OpenSeaMap GeoJSONSeq features into clean nautical/coastal
 * properties for MapLibre (`kwk_kind`, `kwk_name`, `kwk_sub`) before Tippecanoe tiling.
 *
 * Usage: node classify-nautical.mjs <input.geojsonl> <output.geojsonl>
 */

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath) {
  console.error('Usage: node classify-nautical.mjs <input.geojsonl> <output.geojsonl>');
  process.exit(1);
}

function pickName(p) {
  const base =
    p['seamark:name'] ||
    p['name:es'] ||
    p.name ||
    p.alt_name ||
    '';

  const lightChar = p['seamark:light:character'];
  const lightPeriod = p['seamark:light:period'];
  const lightRange = p['seamark:light:range'];

  if (lightChar) {
    const parts = [lightChar];
    if (lightPeriod) parts.push(`${lightPeriod}s`);
    if (lightRange) parts.push(`${lightRange}M`);
    const spec = parts.join(' ');
    return base ? `${base} (${spec})` : spec;
  }

  return base;
}

function classify(p) {
  const seamarkType = p['seamark:type'] || '';
  const natural = p.natural || '';
  const place = p.place || '';
  const manMade = p.man_made || '';
  const leisure = p.leisure || '';

  // 1. Lighthouses & major/minor lights
  if (
    manMade === 'lighthouse' ||
    seamarkType === 'light_major' ||
    seamarkType === 'light_minor' ||
    seamarkType === 'light_vessel' ||
    seamarkType === 'lighthouse'
  ) {
    return { kind: 'lighthouse', sub: seamarkType || 'lighthouse' };
  }

  // 2. Buoys, beacons & general seamarks
  if (
    seamarkType.startsWith('buoy_') ||
    seamarkType.startsWith('beacon_') ||
    seamarkType === 'landmark' ||
    seamarkType === 'anchorage' ||
    seamarkType === 'harbour' ||
    seamarkType === 'small_craft_facility'
  ) {
    return { kind: 'seamark', sub: seamarkType };
  }

  // 3. Hazards: reefs, shoals, rocks, wrecks, obstructions (surf/breaking zones)
  if (
    natural === 'reef' ||
    natural === 'shoal' ||
    natural === 'rock' ||
    seamarkType === 'rock' ||
    seamarkType === 'wreck' ||
    seamarkType === 'obstruction' ||
    seamarkType === 'underwater_rock'
  ) {
    return { kind: 'hazard', sub: seamarkType || natural };
  }

  // 4. Cliffs (non-landable coast for sea kayaks)
  if (natural === 'cliff') {
    return { kind: 'cliff', sub: 'cliff' };
  }

  // 5. Beaches (landing sites)
  if (natural === 'beach') {
    return { kind: 'beach', sub: p.surface || 'beach' };
  }

  // 6. Slipways, marinas, harbours (kayak launch/shelter)
  if (leisure === 'slipway' || leisure === 'marina' || p.harbour || p.waterway === 'dock') {
    return { kind: 'slipway', sub: leisure || 'harbour' };
  }

  // 7. Piers & breakwaters
  if (manMade === 'pier' || manMade === 'breakwater' || manMade === 'groyne') {
    return { kind: 'pier', sub: manMade };
  }

  // 8. Bays & straits (water coastal names)
  if (natural === 'bay' || natural === 'strait') {
    return { kind: 'water_place', sub: natural };
  }

  // 9. Capes, headlands, peninsulas, islands, islets, coastal settlements/caletas
  if (
    natural === 'cape' ||
    natural === 'headland' ||
    natural === 'peninsula' ||
    place === 'island' ||
    place === 'islet' ||
    place === 'hamlet' ||
    place === 'village' ||
    place === 'locality'
  ) {
    return { kind: 'coastal_place', sub: natural || place };
  }

  return null;
}

const rl = readline.createInterface({
  input: fs.createReadStream(inputPath, { encoding: 'utf8' }),
  crlfDelay: Infinity,
});

const out = fs.createWriteStream(outputPath, { encoding: 'utf8' });
let kept = 0;

for await (const rawLine of rl) {
  const line = rawLine.replace(/^\x1e/, '').trim();
  if (!line) continue;

  try {
    const feat = JSON.parse(line);
    const props = feat.properties || {};
    const cls = classify(props);
    if (!cls) continue;

    const name = pickName(props);
    // Drop unnamed generic places so labels stay clean
    if ((cls.kind === 'coastal_place' || cls.kind === 'water_place') && !name) {
      continue;
    }

    const cleanFeature = {
      type: 'Feature',
      geometry: feat.geometry,
      properties: {
        kwk_kind: cls.kind,
        kwk_sub: cls.sub,
        ...(name ? { kwk_name: name } : {}),
      },
    };

    out.write(`${JSON.stringify(cleanFeature)}\n`);
    kept += 1;
  } catch {
    // Skip malformed lines
  }
}

out.end();
console.log(`Classified ${kept} nautical/coastal features -> ${outputPath}`);
