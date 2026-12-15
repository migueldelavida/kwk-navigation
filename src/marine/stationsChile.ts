export interface HarmonicConstituent {
  /** Constituent name (M2, S2, N2, K1, O1) */
  name: 'M2' | 'S2' | 'N2' | 'K1' | 'O1';
  /** Amplitude in meters */
  amp: number;
  /** Greenwich phase lag (g) in degrees */
  phase: number;
}

export interface TideStation {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  /** Mean sea level above chart datum (meters) */
  datumOffset: number;
  constituents: HarmonicConstituent[];
}

/**
 * Representative astronomical harmonic constituents (M2, S2, N2, K1, O1)
 * for Chilean coastal reference stations (derived from open oceanographic datasets).
 * For reference/planning only — does not replace official SHOA Pub. 3009 Tide Tables.
 */
export const CHILE_TIDE_STATIONS: TideStation[] = [
  {
    id: 'coquimbo',
    name: 'Coquimbo (IV Región)',
    region: 'Norte Chico',
    lat: -29.9533,
    lng: -71.3395,
    datumOffset: 0.92,
    constituents: [
      { name: 'M2', amp: 0.48, phase: 44 },
      { name: 'S2', amp: 0.16, phase: 60 },
      { name: 'N2', amp: 0.11, phase: 22 },
      { name: 'K1', amp: 0.14, phase: 356 },
      { name: 'O1', amp: 0.09, phase: 325 },
    ],
  },
  {
    id: 'caldera',
    name: 'Caldera (Atacama)',
    region: 'Norte Chico',
    lat: -27.067,
    lng: -70.824,
    datumOffset: 0.9,
    constituents: [
      { name: 'M2', amp: 0.45, phase: 38 },
      { name: 'S2', amp: 0.15, phase: 54 },
      { name: 'N2', amp: 0.1, phase: 16 },
      { name: 'K1', amp: 0.14, phase: 352 },
      { name: 'O1', amp: 0.09, phase: 322 },
    ],
  },
  {
    id: 'valparaiso',
    name: 'Valparaíso (V Región)',
    region: 'Zona Central',
    lat: -33.033,
    lng: -71.628,
    datumOffset: 0.95,
    constituents: [
      { name: 'M2', amp: 0.51, phase: 52 },
      { name: 'S2', amp: 0.17, phase: 72 },
      { name: 'N2', amp: 0.12, phase: 30 },
      { name: 'K1', amp: 0.15, phase: 2 },
      { name: 'O1', amp: 0.1, phase: 332 },
    ],
  },
  {
    id: 'san-antonio',
    name: 'San Antonio (V Región)',
    region: 'Zona Central',
    lat: -33.583,
    lng: -71.617,
    datumOffset: 0.95,
    constituents: [
      { name: 'M2', amp: 0.51, phase: 54 },
      { name: 'S2', amp: 0.17, phase: 74 },
      { name: 'N2', amp: 0.12, phase: 32 },
      { name: 'K1', amp: 0.15, phase: 4 },
      { name: 'O1', amp: 0.1, phase: 334 },
    ],
  },
  {
    id: 'arica',
    name: 'Arica',
    region: 'Norte Grande',
    lat: -18.476,
    lng: -70.324,
    datumOffset: 0.85,
    constituents: [
      { name: 'M2', amp: 0.42, phase: 24 },
      { name: 'S2', amp: 0.13, phase: 38 },
      { name: 'N2', amp: 0.09, phase: 4 },
      { name: 'K1', amp: 0.14, phase: 344 },
      { name: 'O1', amp: 0.09, phase: 314 },
    ],
  },
  {
    id: 'antofagasta',
    name: 'Antofagasta',
    region: 'Norte Grande',
    lat: -23.653,
    lng: -70.405,
    datumOffset: 0.88,
    constituents: [
      { name: 'M2', amp: 0.44, phase: 32 },
      { name: 'S2', amp: 0.14, phase: 48 },
      { name: 'N2', amp: 0.1, phase: 10 },
      { name: 'K1', amp: 0.14, phase: 348 },
      { name: 'O1', amp: 0.09, phase: 318 },
    ],
  },
  {
    id: 'talcahuano',
    name: 'Talcahuano (Biobío)',
    region: 'Zona Sur',
    lat: -36.712,
    lng: -73.106,
    datumOffset: 1.0,
    constituents: [
      { name: 'M2', amp: 0.54, phase: 66 },
      { name: 'S2', amp: 0.18, phase: 88 },
      { name: 'N2', amp: 0.12, phase: 44 },
      { name: 'K1', amp: 0.16, phase: 10 },
      { name: 'O1', amp: 0.1, phase: 340 },
    ],
  },
  {
    id: 'corral',
    name: 'Corral / Valdivia (Los Ríos)',
    region: 'Zona Sur',
    lat: -39.883,
    lng: -73.428,
    datumOffset: 1.05,
    constituents: [
      { name: 'M2', amp: 0.58, phase: 80 },
      { name: 'S2', amp: 0.2, phase: 104 },
      { name: 'N2', amp: 0.13, phase: 58 },
      { name: 'K1', amp: 0.17, phase: 16 },
      { name: 'O1', amp: 0.11, phase: 348 },
    ],
  },
  {
    id: 'puerto-montt',
    name: 'Puerto Montt (Seno Reloncaví)',
    region: 'Patagonia Norte',
    lat: -41.483,
    lng: -72.956,
    datumOffset: 3.6,
    constituents: [
      { name: 'M2', amp: 2.38, phase: 132 },
      { name: 'S2', amp: 0.78, phase: 164 },
      { name: 'N2', amp: 0.48, phase: 106 },
      { name: 'K1', amp: 0.26, phase: 38 },
      { name: 'O1', amp: 0.18, phase: 12 },
    ],
  },
  {
    id: 'punta-arenas',
    name: 'Punta Arenas (Estrecho Magallanes)',
    region: 'Patagonia Austral',
    lat: -53.166,
    lng: -70.908,
    datumOffset: 1.25,
    constituents: [
      { name: 'M2', amp: 0.62, phase: 148 },
      { name: 'S2', amp: 0.22, phase: 196 },
      { name: 'N2', amp: 0.14, phase: 120 },
      { name: 'K1', amp: 0.24, phase: 72 },
      { name: 'O1', amp: 0.18, phase: 42 },
    ],
  },
];
