export interface MapRegion {
  id: string;
  name: string;
  subtitle: string;
  fileName: string;
  /** Companion Layer 1 nautical/coastal overlay .pmtiles filename */
  nauticalFileName: string;
  /** Companion Layer 2 bathymetry/isobaths overlay .pmtiles filename */
  bathyFileName: string;
  /** Companion offline Satellite raster .pmtiles filename */
  satFileName: string;
  /** [west, south, east, north] in WGS84 degrees */
  bbox: [number, number, number, number];
  /** [lng, lat] default camera center */
  center: [number, number];
  defaultZoom: number;
  estimatedSizeMb: number;
  isDefault?: boolean;
}

/**
 * Default GitHub Releases repository where regional .pmtiles packages are hosted.
 * Can be overridden at runtime from the Offline Maps screen.
 */
export const DEFAULT_GITHUB_RELEASES = {
  owner: 'migueldelavida',
  repo: 'kwk-navigation',
  tag: 'maps-v0.1.0',
};

export function buildGitHubReleaseUrl(
  fileName: string,
  config = DEFAULT_GITHUB_RELEASES
): string {
  return `https://github.com/${config.owner}/${config.repo}/releases/download/${config.tag}/${fileName}`;
}

export const CHILE_REGIONS: MapRegion[] = [
  {
    id: 'cl-coquimbo',
    name: 'IV Región de Coquimbo (Por defecto)',
    subtitle: 'Punta de Choros, Isla Damas, Coquimbo, Tongoy, Los Vilos · Náutica + Prof + Sat',
    fileName: 'cl-coquimbo.pmtiles',
    nauticalFileName: 'cl-coquimbo-nautical.pmtiles',
    bathyFileName: 'cl-coquimbo-bathy.pmtiles',
    satFileName: 'cl-coquimbo-sat.pmtiles',
    bbox: [-72.0, -32.2, -70.8, -29.0],
    center: [-71.34, -29.95],
    defaultZoom: 9,
    estimatedSizeMb: 45,
    isDefault: true,
  },
  {
    id: 'cl-atacama',
    name: 'III Región de Atacama',
    subtitle: 'Pan de Azúcar, Chañaral, Caldera, Bahía Inglesa, Huasco · Náutica + Prof + Sat',
    fileName: 'cl-atacama.pmtiles',
    nauticalFileName: 'cl-atacama-nautical.pmtiles',
    bathyFileName: 'cl-atacama-bathy.pmtiles',
    satFileName: 'cl-atacama-sat.pmtiles',
    bbox: [-71.8, -29.2, -70.3, -25.8],
    center: [-70.83, -27.07],
    defaultZoom: 9,
    estimatedSizeMb: 42,
  },
  {
    id: 'cl-centro',
    name: 'Zona Central (Valparaíso – Maule)',
    subtitle: 'Papudo, Valparaíso, Quintay, Algarrobo, Pichilemu · Náutica + Prof + Sat',
    fileName: 'cl-centro.pmtiles',
    nauticalFileName: 'cl-centro-nautical.pmtiles',
    bathyFileName: 'cl-centro-bathy.pmtiles',
    satFileName: 'cl-centro-sat.pmtiles',
    bbox: [-72.9, -36.0, -71.0, -32.0],
    center: [-71.6273, -33.0458],
    defaultZoom: 10,
    estimatedSizeMb: 78,
  },
  {
    id: 'cl-norte-grande',
    name: 'Norte Grande (Arica – Antofagasta)',
    subtitle: 'Arica, Iquique, Mejillones, Antofagasta',
    fileName: 'cl-norte-grande.pmtiles',
    nauticalFileName: 'cl-norte-grande-nautical.pmtiles',
    bathyFileName: 'cl-norte-grande-bathy.pmtiles',
    satFileName: 'cl-norte-grande-sat.pmtiles',
    bbox: [-71.2, -26.0, -69.5, -18.3],
    center: [-70.4, -23.65],
    defaultZoom: 8,
    estimatedSizeMb: 48,
  },
  {
    id: 'cl-sur',
    name: 'Zona Sur (Biobío – Los Ríos)',
    subtitle: 'Talcahuano, Arauco, Valdivia, Corral',
    fileName: 'cl-sur.pmtiles',
    nauticalFileName: 'cl-sur-nautical.pmtiles',
    bathyFileName: 'cl-sur-bathy.pmtiles',
    satFileName: 'cl-sur-sat.pmtiles',
    bbox: [-74.0, -40.3, -72.2, -35.9],
    center: [-73.43, -39.88],
    defaultZoom: 8,
    estimatedSizeMb: 54,
  },
  {
    id: 'cl-patagonia-norte',
    name: 'Patagonia Norte (Chiloé – Aysén)',
    subtitle: 'Puerto Montt, Chiloé, Fiordos de Aysén',
    fileName: 'cl-patagonia-norte.pmtiles',
    nauticalFileName: 'cl-patagonia-norte-nautical.pmtiles',
    bathyFileName: 'cl-patagonia-norte-bathy.pmtiles',
    satFileName: 'cl-patagonia-norte-sat.pmtiles',
    bbox: [-75.8, -48.5, -72.0, -40.2],
    center: [-73.76, -42.48],
    defaultZoom: 7,
    estimatedSizeMb: 95,
  },
  {
    id: 'cl-magallanes',
    name: 'Patagonia Austral (Magallanes)',
    subtitle: 'Puerto Natales, Estrecho de Magallanes, Canal Beagle',
    fileName: 'cl-magallanes.pmtiles',
    nauticalFileName: 'cl-magallanes-nautical.pmtiles',
    bathyFileName: 'cl-magallanes-bathy.pmtiles',
    satFileName: 'cl-magallanes-sat.pmtiles',
    bbox: [-75.8, -56.0, -66.4, -48.4],
    center: [-70.917, -53.1638],
    defaultZoom: 7,
    estimatedSizeMb: 90,
  },
];
