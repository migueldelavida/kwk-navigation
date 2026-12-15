import { distanceNm } from '../navigation/geodesic';
import { CHILE_TIDE_STATIONS, type TideStation } from './stationsChile';

/** Angular speeds in degrees per hour for principal tidal constituents */
const SPEEDS_DEG_PER_HOUR: Record<'M2' | 'S2' | 'N2' | 'K1' | 'O1', number> = {
  M2: 28.9841042,
  S2: 30.0,
  N2: 28.4397295,
  K1: 15.0410686,
  O1: 13.9430356,
};

/** Reference astronomical equilibrium phase (V0 in degrees) at J2000 (2000-01-01T00:00:00Z) */
const V0_J2000_DEG: Record<'M2' | 'S2' | 'N2' | 'K1' | 'O1', number> = {
  M2: 198.4,
  S2: 0.0,
  N2: 145.2,
  K1: 10.5,
  O1: 187.9,
};

const J2000_MS = Date.UTC(2000, 0, 1, 0, 0, 0);
const DEG_TO_RAD = Math.PI / 180;

export interface TideSample {
  timestamp: number;
  heightM: number;
}

export interface TideExtreme {
  type: 'high' | 'low';
  timestamp: number;
  heightM: number;
}

export interface TideSummary {
  currentHeightM: number;
  trend: 'rising' | 'falling';
  rateCmPerHour: number;
  hourly24h: TideSample[];
  extremes: TideExtreme[];
}

/** Predict astronomical tide height in meters at a given UTC timestamp (100% offline). */
export function predictTideHeightM(station: TideStation, timestampMs: number): number {
  const hoursSinceJ2000 = (timestampMs - J2000_MS) / 3600000;
  let h = station.datumOffset;

  for (const c of station.constituents) {
    const argDeg = V0_J2000_DEG[c.name] + SPEEDS_DEG_PER_HOUR[c.name] * hoursSinceJ2000 - c.phase;
    h += c.amp * Math.cos(argDeg * DEG_TO_RAD);
  }

  return Math.max(0, Number(h.toFixed(2)));
}

/** Computes current tide status, 24h curve, and next 36h high/low extremes offline. */
export function computeTideSummary(station: TideStation, nowMs = Date.now()): TideSummary {
  const currentHeightM = predictTideHeightM(station, nowMs);
  const next15m = predictTideHeightM(station, nowMs + 15 * 60000);
  const deltaPerHour = (next15m - currentHeightM) * 4;
  const trend: 'rising' | 'falling' = deltaPerHour >= 0 ? 'rising' : 'falling';

  // 24h curve sampled every hour starting from the current hour
  const startHourMs = Math.floor(nowMs / 3600000) * 3600000;
  const hourly24h: TideSample[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = startHourMs + i * 3600000;
    hourly24h.push({ timestamp: t, heightM: predictTideHeightM(station, t) });
  }

  // Find high/low extremes over the next 36 hours (10-minute step)
  const stepMs = 10 * 60000;
  const steps = Math.floor((36 * 3600000) / stepMs);
  const extremes: TideExtreme[] = [];

  let prev = predictTideHeightM(station, nowMs - stepMs);
  let curr = predictTideHeightM(station, nowMs);

  for (let i = 1; i <= steps; i++) {
    const t = nowMs + i * stepMs;
    const next = predictTideHeightM(station, t);

    if (curr > prev && curr >= next) {
      extremes.push({ type: 'high', timestamp: t - stepMs, heightM: curr });
    } else if (curr < prev && curr <= next) {
      extremes.push({ type: 'low', timestamp: t - stepMs, heightM: curr });
    }

    prev = curr;
    curr = next;
  }

  return {
    currentHeightM,
    trend,
    rateCmPerHour: Math.round(Math.abs(deltaPerHour) * 100),
    hourly24h,
    extremes: extremes.slice(0, 6),
  };
}

export function findNearestTideStation(lat: number, lng: number): TideStation {
  let best = CHILE_TIDE_STATIONS[0];
  let bestDist = Infinity;
  for (const s of CHILE_TIDE_STATIONS) {
    const d = distanceNm({ lat, lng }, { lat: s.lat, lng: s.lng });
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}
