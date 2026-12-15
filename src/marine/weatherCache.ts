import { loadWeatherCache, saveWeatherCache } from '../db/storage';

export interface MarineForecastHour {
  timeIso: string;
  windKnots: number;
  windGustKnots: number;
  windDirDeg: number;
  waveHeightM: number;
  swellHeightM: number;
  swellPeriodS: number;
  swellDirDeg: number;
}

export interface CachedMarineForecast {
  stationId: string;
  stationName: string;
  lat: number;
  lng: number;
  fetchedAt: number;
  hours: MarineForecastHour[];
}

export function compassDirectionLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export function kayakSafetyLevel(hour: MarineForecastHour): {
  level: 'ok' | 'caution' | 'danger';
  label: string;
} {
  if (hour.windKnots >= 18 || hour.waveHeightM >= 2.2 || hour.swellPeriodS >= 15) {
    return { level: 'danger', label: 'ALERTA KAYAK' };
  }
  if (hour.windKnots >= 12 || hour.waveHeightM >= 1.5 || hour.swellPeriodS >= 12) {
    return { level: 'caution', label: 'PRECAUCIÓN' };
  }
  return { level: 'ok', label: 'FAVORABLE' };
}

export function getCachedMarineForecast(stationId: string): CachedMarineForecast | null {
  try {
    const row = loadWeatherCache(stationId);
    if (!row) return null;
    return JSON.parse(row.payloadJson) as CachedMarineForecast;
  } catch {
    return null;
  }
}

/**
 * Downloads a 72h pre-departure marine forecast (wind + swell height/period/direction)
 * from Open-Meteo (free, open, no API key) and caches it in SQLite for offline Airplane Mode use.
 */
export async function fetchAndCacheMarineForecast(
  stationId: string,
  stationName: string,
  lat: number,
  lng: number
): Promise<CachedMarineForecast> {
  const marineUrl =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&hourly=wave_height,swell_wave_height,swell_wave_period,swell_wave_direction&forecast_days=3&timezone=auto`;

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=kn&forecast_days=3&timezone=auto`;

  const [marineRes, weatherRes] = await Promise.all([fetch(marineUrl), fetch(weatherUrl)]);

  if (!marineRes.ok || !weatherRes.ok) {
    throw new Error(`Error al consultar Open-Meteo (${marineRes.status}/${weatherRes.status})`);
  }

  const marineData = (await marineRes.json()) as {
    hourly?: {
      time?: string[];
      wave_height?: (number | null)[];
      swell_wave_height?: (number | null)[];
      swell_wave_period?: (number | null)[];
      swell_wave_direction?: (number | null)[];
    };
  };

  const weatherData = (await weatherRes.json()) as {
    hourly?: {
      time?: string[];
      wind_speed_10m?: (number | null)[];
      wind_gusts_10m?: (number | null)[];
      wind_direction_10m?: (number | null)[];
    };
  };

  const times = weatherData.hourly?.time ?? marineData.hourly?.time ?? [];
  const hours: MarineForecastHour[] = [];

  for (let i = 0; i < times.length; i++) {
    hours.push({
      timeIso: times[i],
      windKnots: Number(weatherData.hourly?.wind_speed_10m?.[i] ?? 0),
      windGustKnots: Number(weatherData.hourly?.wind_gusts_10m?.[i] ?? 0),
      windDirDeg: Number(weatherData.hourly?.wind_direction_10m?.[i] ?? 0),
      waveHeightM: Number(marineData.hourly?.wave_height?.[i] ?? 0),
      swellHeightM: Number(marineData.hourly?.swell_wave_height?.[i] ?? 0),
      swellPeriodS: Number(marineData.hourly?.swell_wave_period?.[i] ?? 0),
      swellDirDeg: Number(marineData.hourly?.swell_wave_direction?.[i] ?? 0),
    });
  }

  const forecast: CachedMarineForecast = {
    stationId,
    stationName,
    lat,
    lng,
    fetchedAt: Date.now(),
    hours,
  };

  saveWeatherCache(stationId, JSON.stringify(forecast), forecast.fetchedAt);
  return forecast;
}
