import type { StyleSpecification } from '@maplibre/maplibre-react-native';

export type MapThemeMode = 'day' | 'night';

const PALETTES = {
  day: {
    ocean: '#B8D8F0',
    land: '#F2EFE6',
    park: '#D7E8CE',
    waterway: '#7EB8E2',
    road: '#D6D0C4',
    coastline: '#2B5B84',
    boundary: '#6E7F91',
    seamark: '#D9381E',
  },
  night: {
    ocean: '#070B10',
    land: '#1A0B0B',
    park: '#240E0E',
    waterway: '#111924',
    road: '#3B1616',
    coastline: '#B32424',
    boundary: '#7A1C1C',
    seamark: '#FF3B30',
  },
};

/**
 * Generates an offline-first MapLibre StyleSpecification.
 * - If `pmtilesUrl` is provided (`pmtiles://file:///...`), renders vector layers
 *   compatible with OpenMapTiles / Planetiler exports (OSM + OpenSeaMap).
 * - If no `.pmtiles` is loaded yet, renders a clean ocean canvas so the app works
 *   offline without network errors while guiding the user to load a map pack.
 */
export function buildNauticalStyle(
  pmtilesUrl: string | null,
  theme: MapThemeMode = 'day'
): StyleSpecification {
  const c = PALETTES[theme];

  if (!pmtilesUrl) {
    return {
      version: 8,
      name: `kwk-empty-${theme}`,
      sources: {},
      layers: [
        {
          id: 'ocean-background',
          type: 'background',
          paint: {
            'background-color': c.ocean,
          },
        },
      ],
    };
  }

  return {
    version: 8,
    name: `kwk-nautical-${theme}`,
    sources: {
      openmaptiles: {
        type: 'vector',
        url: pmtilesUrl,
      },
    },
    layers: [
      {
        id: 'land-background',
        type: 'background',
        paint: {
          'background-color': c.land,
        },
      },
      {
        id: 'landcover',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        paint: {
          'fill-color': c.park,
          'fill-opacity': 0.55,
        },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: {
          'fill-color': c.ocean,
        },
      },
      {
        id: 'water-outline',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: {
          'line-color': c.coastline,
          'line-width': 1.4,
        },
      },
      {
        id: 'waterway',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'waterway',
        paint: {
          'line-color': c.waterway,
          'line-width': 1.2,
        },
      },
      {
        id: 'transportation',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 10,
        paint: {
          'line-color': c.road,
          'line-width': 1.1,
        },
      },
      {
        id: 'boundary',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'boundary',
        paint: {
          'line-color': c.boundary,
          'line-width': 1,
          'line-dasharray': [3, 2],
        },
      },
      {
        id: 'seamark-points',
        type: 'circle',
        source: 'openmaptiles',
        'source-layer': 'poi',
        filter: ['in', 'class', 'harbor', 'marina', 'lighthouse', 'ferry_terminal'],
        paint: {
          'circle-radius': 5,
          'circle-color': c.seamark,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 1.5,
        },
      },
    ],
  };
}
