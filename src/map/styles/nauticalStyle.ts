import type { LayerSpecification, StyleSpecification } from '@maplibre/maplibre-react-native';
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
    lighthouse: '#C026D3',
    hazard: '#EA580C',
    beach: '#FDE68A',
    cliff: '#78350F',
    pier: '#334155',
    slipway: '#0D9488',
    isobathLine: '#1E6091',
    isobathLabel: '#0C4A6E',
    textMain: '#0F172A',
    textWater: '#1D4E89',
    textPoi: '#7C2D12',
    textLighthouse: '#86198F',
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
    lighthouse: '#FF2D55',
    hazard: '#FF6B35',
    beach: '#4A2B0A',
    cliff: '#8C2D19',
    pier: '#7F1D1D',
    slipway: '#B91C1C',
    isobathLine: '#7F1D1D',
    isobathLabel: '#EF4444',
    textMain: '#FF5C52',
    textWater: '#CC3B33',
    textPoi: '#FF7A70',
    textLighthouse: '#FF453A',
    textHalo: '#070B10',
  },
};

export interface NauticalStyleOptions {
  pmtilesUrl: string | null;
  nauticalPmtilesUrl?: string | null;
  showNauticalLayer?: boolean;
  bathyPmtilesUrl?: string | null;
  showBathyLayer?: boolean;
  satPmtilesUrl?: string | null;
  showSatelliteLayer?: boolean;
  theme?: MapThemeMode;
}

const ESRI_SATELLITE_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/**
 * Generates an offline-first MapLibre StyleSpecification combining:
 * 1. Base map (.pmtiles from Planetiler/OpenMapTiles) OR Satellite imagery (offline *-sat.pmtiles or online ESRI)
 * 2. Optional Layer 2 Bathymetry overlay (*-bathy.pmtiles from NOAA ETOPO 2022 15s)
 * 3. Optional Layer 1 Nautical & Coastal overlay (*-nautical.pmtiles from OSM + OpenSeaMap)
 */
export function buildNauticalStyle(options: NauticalStyleOptions): StyleSpecification {
  const {
    pmtilesUrl,
    nauticalPmtilesUrl = null,
    showNauticalLayer = true,
    bathyPmtilesUrl = null,
    showBathyLayer = true,
    satPmtilesUrl = null,
    showSatelliteLayer = false,
    theme = 'day',
  } = options;
  const c = PALETTES[theme];

  if (!pmtilesUrl && !showSatelliteLayer) {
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

  const sources: StyleSpecification['sources'] = {};
  if (pmtilesUrl) {
    sources.openmaptiles = {
      type: 'vector',
      url: pmtilesUrl,
    };
  }

  if (showSatelliteLayer) {
    if (satPmtilesUrl) {
      // Offline Sentinel-2 base satellite layer (always available in Airplane Mode)
      sources.satellite_offline = {
        type: 'raster',
        url: satPmtilesUrl,
        tileSize: 256,
      };
    }
    // High-resolution ESRI World Imagery overlay (z13–z17, ~0.5m/px) for crisp beaches & rocks;
    // MapLibre automatically caches viewed HD tiles on device for offline reuse!
    sources.satellite_hd = {
      type: 'raster',
      tiles: [ESRI_SATELLITE_TILES],
      tileSize: 256,
      maxzoom: 17,
    };
  }

  const hasBathy = Boolean(bathyPmtilesUrl && showBathyLayer);
  if (hasBathy && bathyPmtilesUrl) {
    sources.bathy = {
      type: 'vector',
      url: bathyPmtilesUrl,
    };
  }

  const hasNautical = Boolean(nauticalPmtilesUrl && showNauticalLayer);
  if (hasNautical && nauticalPmtilesUrl) {
    sources.nautical = {
      type: 'vector',
      url: nauticalPmtilesUrl,
    };
  }

  const layers: LayerSpecification[] = [
    {
      id: 'land-background',
      type: 'background',
      paint: {
        'background-color': showSatelliteLayer ? '#0B2545' : c.land,
      },
    },
  ];

  if (showSatelliteLayer) {
    if (satPmtilesUrl) {
      layers.push({
        id: 'satellite-offline-imagery',
        type: 'raster',
        source: 'satellite_offline',
        paint: {
          'raster-opacity': theme === 'night' ? 0.45 : 1.0,
          'raster-saturation': theme === 'night' ? -0.8 : 0,
        },
      });
    }
    layers.push({
      id: 'satellite-hd-imagery',
      type: 'raster',
      source: 'satellite_hd',
      minzoom: satPmtilesUrl ? 13 : 0,
      paint: {
        'raster-opacity': theme === 'night' ? 0.45 : 1.0,
        'raster-saturation': theme === 'night' ? -0.8 : 0,
      },
    });
  } else if (pmtilesUrl) {
    layers.push(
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
      }
    );
  }

  // --- LAYER 2 BATHYMETRY: DEPTH BANDS + ISOBATHS (NOAA ETOPO 2022) ---
  if (hasBathy) {
    layers.push(
      {
        id: 'bathy-depth-bands',
        type: 'fill',
        source: 'bathy',
        'source-layer': 'bathy_bands',
        paint: {
          'fill-color':
            theme === 'day'
              ? [
                  'step',
                  ['get', 'depth_min'],
                  '#D4F1F9', // 0-10m (very shallow)
                  10,
                  '#BAE6FD', // 10-20m
                  20,
                  '#93C5FD', // 20-50m
                  50,
                  '#7DD3FC', // 50-100m
                  100,
                  '#60A5FA', // 100-200m
                  200,
                  '#3B82F6', // 200-500m
                  500,
                  '#2563EB', // 500-1000m
                  1000,
                  '#1D4ED8', // 1000-2000m
                  2000,
                  '#1E3A8A', // >2000m deep ocean
                ]
              : [
                  'step',
                  ['get', 'depth_min'],
                  '#181214',
                  20,
                  '#130D10',
                  100,
                  '#0E0A0D',
                  500,
                  '#09070A',
                  1000,
                  '#050408',
                ],
          'fill-opacity': showSatelliteLayer ? 0.22 : theme === 'day' ? 0.55 : 0.75,
        },
      },
      {
        id: 'bathy-isobaths-line',
        type: 'line',
        source: 'bathy',
        'source-layer': 'isobaths',
        minzoom: 7,
        paint: {
          'line-color': c.isobathLine,
          'line-width': ['case', ['<=', ['get', 'depth'], 50], 1.2, 0.8],
          'line-opacity': 0.75,
        },
      }
    );
  }

  // Coastline, waterways, roads, boundaries on top of bathymetry
  if (pmtilesUrl) {
    layers.push(
      {
        id: 'water-outline',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: {
          'line-color': c.coastline,
          'line-width': 1.5,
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
          'circle-radius': 4,
          'circle-color': c.seamark,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 1.2,
        },
      }
    );
  }

  // --- LAYER 1 NAUTICAL & COASTAL OVERLAY (OSM + OpenSeaMap) ---
  if (hasNautical) {
    layers.push(
      {
        id: 'nautical-beaches-fill',
        type: 'fill',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['get', 'kwk_kind'], 'beach']],
        paint: {
          'fill-color': c.beach,
          'fill-opacity': 0.7,
        },
      },
      {
        id: 'nautical-cliffs-line',
        type: 'line',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['==', ['get', 'kwk_kind'], 'cliff'],
        minzoom: 10,
        paint: {
          'line-color': c.cliff,
          'line-width': 2.2,
          'line-dasharray': [2, 1.5],
        },
      },
      {
        id: 'nautical-piers-line',
        type: 'line',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['==', ['get', 'kwk_kind'], 'pier'],
        minzoom: 11,
        paint: {
          'line-color': c.pier,
          'line-width': 2.5,
        },
      },
      {
        id: 'nautical-hazards-circle',
        type: 'circle',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['==', ['get', 'kwk_kind'], 'hazard'],
        minzoom: 10,
        paint: {
          'circle-radius': 4.5,
          'circle-color': c.hazard,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 1.3,
        },
      },
      {
        id: 'nautical-slipways-circle',
        type: 'circle',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['==', ['get', 'kwk_kind'], 'slipway'],
        minzoom: 10,
        paint: {
          'circle-radius': 5,
          'circle-color': c.slipway,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 1.5,
        },
      },
      {
        id: 'nautical-seamarks-circle',
        type: 'circle',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['==', ['get', 'kwk_kind'], 'seamark'],
        minzoom: 9,
        paint: {
          'circle-radius': 4.5,
          'circle-color': c.seamark,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 1.3,
        },
      },
      {
        id: 'nautical-lighthouses-circle',
        type: 'circle',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['==', ['get', 'kwk_kind'], 'lighthouse'],
        minzoom: 7,
        paint: {
          'circle-radius': 6,
          'circle-color': c.lighthouse,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 2,
        },
      }
    );
  }

  // --- ISOBATH DEPTH LABELS (Layer 2) ---
  if (hasBathy) {
    layers.push({
      id: 'bathy-isobaths-labels',
      type: 'symbol',
      source: 'bathy',
      'source-layer': 'isobaths',
      minzoom: 8,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['get', 'label'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 10,
        'symbol-spacing': 260,
      },
      paint: {
        'text-color': c.isobathLabel,
        'text-halo-color': c.textHalo,
        'text-halo-width': 1.4,
      },
    });
  }

  // --- BASE COASTAL & PLACE LABELS ---
  if (pmtilesUrl) {
    layers.push(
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
          'text-size': ['interpolate', ['linear'], ['zoom'], 6, 11, 10, 13, 14, 15],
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
      }
    );
  }

  // --- LAYER 1 DETAILED COASTAL & NAUTICAL LABELS ---
  if (hasNautical) {
    layers.push(
      {
        id: 'nautical-water-labels',
        type: 'symbol',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['all', ['==', ['get', 'kwk_kind'], 'water_place'], ['has', 'kwk_name']],
        minzoom: 8,
        layout: {
          'text-field': ['get', 'kwk_name'],
          'text-font': ['Noto Sans Medium'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10.5, 13, 13.5],
          'text-max-width': 9,
        },
        paint: {
          'text-color': c.textWater,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.7,
        },
      },
      {
        id: 'nautical-coastal-place-labels',
        type: 'symbol',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['all', ['==', ['get', 'kwk_kind'], 'coastal_place'], ['has', 'kwk_name']],
        minzoom: 8,
        layout: {
          'text-field': ['get', 'kwk_name'],
          'text-font': ['Noto Sans Medium'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10.5, 13, 13],
          'text-max-width': 9,
        },
        paint: {
          'text-color': c.textMain,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.7,
        },
      },
      {
        id: 'nautical-beach-labels',
        type: 'symbol',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['all', ['==', ['get', 'kwk_kind'], 'beach'], ['has', 'kwk_name']],
        minzoom: 10,
        layout: {
          'text-field': ['get', 'kwk_name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11.5,
          'text-max-width': 9,
        },
        paint: {
          'text-color': c.textPoi,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.6,
        },
      },
      {
        id: 'nautical-hazard-labels',
        type: 'symbol',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: ['all', ['==', ['get', 'kwk_kind'], 'hazard'], ['has', 'kwk_name']],
        minzoom: 11,
        layout: {
          'text-field': ['get', 'kwk_name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10.5,
          'text-offset': [0, 1.0],
          'text-anchor': 'top',
          'text-max-width': 8,
        },
        paint: {
          'text-color': c.hazard,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'nautical-lighthouse-labels',
        type: 'symbol',
        source: 'nautical',
        'source-layer': 'nautical',
        filter: [
          'all',
          ['in', ['get', 'kwk_kind'], ['literal', ['lighthouse', 'seamark', 'slipway']]],
          ['has', 'kwk_name'],
        ],
        minzoom: 9,
        layout: {
          'text-field': ['get', 'kwk_name'],
          'text-font': ['Noto Sans Medium'],
          'text-size': 11,
          'text-offset': [0, 1.1],
          'text-anchor': 'top',
          'text-max-width': 10,
        },
        paint: {
          'text-color': c.textLighthouse,
          'text-halo-color': c.textHalo,
          'text-halo-width': 1.6,
        },
      }
    );
  }

  return {
    version: 8,
    name: `kwk-nautical-${theme}`,
    glyphs: getGlyphsUrlTemplate(),
    sources,
    layers,
  };
}
