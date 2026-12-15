export interface MapRegion {
  id: string;
  name: string;
  subtitle: string;
  fileName: string;
  /** Companion Layer 1 nautical/coastal overlay .pmtiles filename */
  nauticalFileName: string;
  /** Companion Layer 2 bathymetry/isobaths overlay .pmtiles filename */
  bathyFileName: string;
  /** [west, south, east, north] in WGS84 degrees */
  bbox: [number, number, number, number];
  /** [lng, lat] default camera center */
  center: [number, number];
  defaultZoom: number;
  estimatedSizeMb: number;
  isPilot?: boolean;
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
    id: 'cl-norte-chico',
    name: 'IV Región / Norte Chico (Atacama – Coquimbo)',
    subtitle: 'Caldera, Punta de Choros, Isla Damas, Coquimbo, Tongoy · Náutica + Profundidades',
    fileName: 'cl-norte-chico.pmtiles',
    nauticalFileName: 'cl-norte-chico-nautical.pmtiles',
    bathyFileName: 'cl-norte-chico-bathy.pmtiles',
    bbox: [-72.0, -32.2, -70.4, -25.8],
    center: [-71.34, -29.95],
    defaultZoom: 9,
    estimatedSizeMb: 46,
    isPilot: true,
  },
  {
    id: 'cl-centro',
    name: 'Zona Central (Valparaíso – Maule)',
    subtitle: 'Papudo, Valparaíso, Quintay, Algarrobo, Pichilemu · Náutica + Profundidades',
    fileName: 'cl-centro.pmtiles',
    nauticalFileName: 'cl-centro-nautical.pmtiles',
    bathyFileName: 'cl-centro-bathy.pmtiles',
    bbox: [-72.9, -36.0, -71.0, -32.0],
    center: [-71.6273, -33.0458],
    defaultZoom: 10,
    estimatedSizeMb: 62,
    isPilot: true,
  },
  {
    id: 'cl-norte-grande',
    name: 'Norte Grande (Arica – Antofagasta)',
    subtitle: 'Arica, Iquique, Mejillones, Antofagasta',
    fileName: 'cl-norte-grande.pmtiles',
    nauticalFileName: 'cl-norte-grande-nautical.pmtiles',
    bathyFileName: 'cl-norte-grande-bathy.pmtiles',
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
    bbox: [-75.8, -56.0, -66.4, -48.4],
    center: [-70.917, -53.1638],
    defaultZoom: 7,
    estimatedSizeMb: 90,
  },
  {
    id: 'cl-rapa-nui',
    name: 'Isla de Pascua (Rapa Nui)',
    subtitle: 'Territorio insular (opcional)',
    fileName: 'cl-rapa-nui.pmtiles',
    nauticalFileName: 'cl-rapa-nui-nautical.pmtiles',
    bathyFileName: 'cl-rapa-nui-bathy.pmtiles',
    bbox: [-109.52, -27.25, -109.18, -27.01],
    center: [-109.3497, -27.1127],
    defaultZoom: 11,
    estimatedSizeMb: 10,
  },
  {
    id: 'cl-juan-fernandez',
    name: 'Archipiélago de Juan Fernández',
    subtitle: 'Robinson Crusoe, Santa Clara y Alejandro Selkirk (opcional)',
    fileName: 'cl-juan-fernandez.pmtiles',
    nauticalFileName: 'cl-juan-fernandez-nautical.pmtiles',
    bathyFileName: 'cl-juan-fernandez-bathy.pmtiles',
    bbox: [-80.86, -33.86, -78.75, -33.58],
    center: [-78.8333, -33.6414],
    defaultZoom: 11,
    estimatedSizeMb: 14,
  },
];
