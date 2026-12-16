import * as SunCalc from 'suncalc';

export interface LatLngPoint {
  lat: number;
  lng: number;
  name?: string;
  /** Optional user tip, recommendation, or hazard note for this waypoint */
  notes?: string;
  timestamp?: number;
}

const EARTH_RADIUS_KM = 6371.0088;
const EARTH_RADIUS_NM = 3440.065;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** Great-circle distance in kilometers (km) using Haversine formula. */
export function distanceKm(a: LatLngPoint, b: LatLngPoint): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Great-circle distance in nautical miles (nm). */
export function distanceNm(a: LatLngPoint, b: LatLngPoint): number {
  return (distanceKm(a, b) / EARTH_RADIUS_KM) * EARTH_RADIUS_NM;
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

/** Total distance in kilometers along an ordered sequence of points. */
export function totalDistanceKm(points: LatLngPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceKm(points[i - 1], points[i]);
  }
  return total;
}

/** Total distance in nautical miles along an ordered sequence of points. */
export function totalDistanceNm(points: LatLngPoint[]): number {
  return (totalDistanceKm(points) / EARTH_RADIUS_KM) * EARTH_RADIUS_NM;
}

/**
 * Signed Cross-Track Error (XTE) in kilometers from `pos` to the leg `start -> end`.
 * Positive = right of course (steer Left); Negative = left of course (steer Right).
 */
export function crossTrackErrorKm(
  pos: LatLngPoint,
  start: LatLngPoint,
  end: LatLngPoint
): number {
  const d13 = distanceKm(start, pos) / EARTH_RADIUS_KM;
  const theta13 = bearingDeg(start, pos) * DEG_TO_RAD;
  const theta12 = bearingDeg(start, end) * DEG_TO_RAD;
  return Math.asin(Math.sin(d13) * Math.sin(theta13 - theta12)) * EARTH_RADIUS_KM;
}

export function formatDistanceKm(distKm: number): string {
  if (distKm < 1) {
    return `${Math.round(distKm * 1000)} m`;
  }
  return `${distKm.toFixed(2)} km`;
}

export function formatXteKm(xteKm: number): string {
  const absMeters = Math.round(Math.abs(xteKm) * 1000);
  if (absMeters < 5) return 'EN RUTA';
  const side = xteKm > 0 ? 'DER' : 'IZQ';
  if (absMeters >= 1000) {
    return `${Math.abs(xteKm).toFixed(2)}km ${side}`;
  }
  return `${absMeters}m ${side}`;
}

export function formatEtaKm(distKm: number, speedKmh: number): string {
  if (distKm <= 0 || speedKmh <= 0.1) return '--';
  const totalMinutes = Math.round((distKm / speedKmh) * 60);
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
