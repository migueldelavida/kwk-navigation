import * as SunCalc from 'suncalc';

export interface LatLngPoint {
  lat: number;
  lng: number;
  name?: string;
  timestamp?: number;
}

const EARTH_RADIUS_NM = 3440.065;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** Great-circle distance in nautical miles (nm) using Haversine formula. */
export function distanceNm(a: LatLngPoint, b: LatLngPoint): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial true bearing from point `a` to point `b` in degrees [0, 360). */
export function bearingDeg(a: LatLngPoint, b: LatLngPoint): number {
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) * RAD_TO_DEG + 360) % 360;
}

/** Total distance in nautical miles along an ordered sequence of points. */
export function totalDistanceNm(points: LatLngPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceNm(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Signed Cross-Track Error (XTE) in nautical miles from `pos` to the leg `start -> end`.
 * Positive = right of course (steer Left/Port); Negative = left of course (steer Right/Starboard).
 */
export function crossTrackErrorNm(
  pos: LatLngPoint,
  start: LatLngPoint,
  end: LatLngPoint
): number {
  const d13 = distanceNm(start, pos) / EARTH_RADIUS_NM;
  const theta13 = bearingDeg(start, pos) * DEG_TO_RAD;
  const theta12 = bearingDeg(start, end) * DEG_TO_RAD;
  return Math.asin(Math.sin(d13) * Math.sin(theta13 - theta12)) * EARTH_RADIUS_NM;
}

export function formatXte(xteNm: number): string {
  const absMeters = Math.round(Math.abs(xteNm) * 1852);
  if (absMeters < 5) return 'EN RUTA';
  const side = xteNm > 0 ? 'DER' : 'IZQ';
  if (absMeters >= 1000) {
    return `${Math.abs(xteNm).toFixed(2)}nm ${side}`;
  }
  return `${absMeters}m ${side}`;
}

export function formatEta(distNm: number, speedKnots: number): string {
  if (distNm <= 0 || speedKnots <= 0.1) return '--';
  const totalMinutes = Math.round((distNm / speedKnots) * 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

/** Offline local sunset time (HH:MM) for given coordinates using SunCalc. */
export function getLocalSunsetLabel(lat: number, lng: number, date = new Date()): string {
  const times = SunCalc.getTimes(date, lat, lng);
  if (!times.sunset || Number.isNaN(times.sunset.getTime())) {
    return '--:--';
  }
  const hh = String(times.sunset.getHours()).padStart(2, '0');
  const mm = String(times.sunset.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
