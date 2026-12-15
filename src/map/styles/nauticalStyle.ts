import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { getGlyphsUrlTemplate } from '../glyphsManager';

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
    textMain: '#0F172A',
    textWater: '#1D4E89',
    textPoi: '#7C2D12',
    textHalo: '#FFFFFF',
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
    textMain: '#FF5C52',
    textWater: '#CC3B33',
    textPoi: '#FF7A70',
    textHalo: '#070B10',
  },
};

/**
 * Generates an offline-first MapLibre StyleSpecification with coastal place labels.
 * - Uses local cached PBF glyphs (`file://.../fonts/{fontstack}/{range}.pbf`) when available
 *   so place names, bays, islands, beaches, and ports render 100% offline.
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
    glyphs: getGlyphsUrlTemplate(),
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
          'circle-radius': 4.5,
          'circle-color': c.seamark,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 1.4,
        },
      },
      // --- COASTAL & NAUTICAL PLACE LABELS ---
      {
        id: 'water-name-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'water_name',
        layout: {
          'text-field': ['coalesce', ['get', 'name:es'], ['get', 'name']],
          'text-font': ['Noto Sans Medium'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 6, 11, 12, 14],
          'text-max-width': 8,
        },
        paint: {
          'text-color': c.textWater,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.6,
        },
      },
      {
        id: 'place-islands-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        filter: ['in', 'class', 'island', 'islet'],
        layout: {
          'text-field': ['coalesce', ['get', 'name:es'], ['get', 'name']],
          'text-font': ['Noto Sans Medium'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 7, 11, 13, 14],
          'text-max-width': 8,
        },
        paint: {
          'text-color': c.textMain,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.8,
        },
      },
      {
        id: 'place-settlements-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        filter: [
          'in',
          'class',
          'city',
          'town',
          'village',
          'hamlet',
          'suburb',
          'neighbourhood',
          'isolated_dwelling',
        ],
        layout: {
          'text-field': ['coalesce', ['get', 'name:es'], ['get', 'name']],
          'text-font': ['Noto Sans Medium'],
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            6,
            11,
            10,
            13,
            14,
            15,
          ],
          'text-max-width': 8,
        },
        paint: {
          'text-color': c.textMain,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.8,
        },
      },
      {
        id: 'coastal-poi-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'poi',
        minzoom: 11,
        filter: [
          'in',
          'class',
          'harbor',
          'marina',
          'lighthouse',
          'ferry_terminal',
          'beach',
          'campsite',
          'park',
        ],
        layout: {
          'text-field': ['coalesce', ['get', 'name:es'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-offset': [0, 1.1],
          'text-anchor': 'top',
          'text-max-width': 9,
        },
        paint: {
          'text-color': c.textPoi,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'mountain-peak-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'mountain_peak',
        minzoom: 11,
        layout: {
          'text-field': ['coalesce', ['get', 'name:es'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10.5,
          'text-max-width': 8,
        },
        paint: {
          'text-color': c.textMain,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.4,
        },
      },
    ],
  };
}
