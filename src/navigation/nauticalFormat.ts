const MPS_TO_KMH = 3.6;
const MPS_TO_KNOTS = 1.9438444924406;

/** Convert meters/second from GNSS to km/h. */
export function mpsToKmh(speedMps: number | null | undefined): string {
  if (speedMps == null || speedMps < 0 || Number.isNaN(speedMps)) {
    return '0.0';
  }
  return (speedMps * MPS_TO_KMH).toFixed(1);
}

/** Convert meters/second from GNSS to nautical knots (kn). */
export function mpsToKnots(speedMps: number | null | undefined): string {
  if (speedMps == null || speedMps < 0 || Number.isNaN(speedMps)) {
    return '0.0';
  }
  return (speedMps * MPS_TO_KNOTS).toFixed(1);
}

/** Format heading/COG in 3-digit degrees (e.g., 045°). */
export function formatHeading(degrees: number | null | undefined): string {
  if (degrees == null || degrees < 0 || Number.isNaN(degrees)) {
    return '---°';
  }
  const normalized = ((Math.round(degrees) % 360) + 360) % 360;
  return `${String(normalized).padStart(3, '0')}°`;
}

/**
 * Format latitude or longitude in VHF marine standard: Degrees and Decimal Minutes
 * Example: 33° 02.748' S   /   071° 37.638' W
 */
export function formatVhfCoord(value: number, isLat: boolean): string {
  const hemi = isLat ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const min = (abs - deg) * 60;
  const degWidth = isLat ? 2 : 3;
  return `${String(deg).padStart(degWidth, '0')}° ${min.toFixed(3).padStart(6, '0')}' ${hemi}`;
}
