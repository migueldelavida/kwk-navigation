import * as SQLite from 'expo-sqlite';
import type { LatLngPoint } from '../navigation/geodesic';

export type KayakMarkerCategory = 'launch' | 'landing' | 'bailout' | 'hazard';

export interface SavedRoute {
  id: string;
  name: string;
  points: LatLngPoint[];
  paddleSpeedKn: number;
  createdAt: number;
}

export interface SavedTrack {
  id: string;
  name: string;
  points: LatLngPoint[];
  distanceNm: number;
  startedAt: number;
  endedAt: number;
}

export interface KayakMarker {
  id: string;
  name: string;
  category: KayakMarkerCategory;
  lat: number;
  lng: number;
  notes: string;
  createdAt: number;
}

let dbInstance: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync('kwk_navigation.db');
  }
  return dbInstance;
}

export function initDatabase(): void {
  const db = getDb();
  db.execSync(`
    CREATE TABLE IF NOT EXISTS routes (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      points_json TEXT NOT NULL,
      paddle_speed_kn REAL NOT NULL DEFAULT 3.0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tracks (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      points_json TEXT NOT NULL,
      distance_nm REAL NOT NULL DEFAULT 0,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS markers (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS weather_cache (
      station_id TEXT PRIMARY KEY NOT NULL,
      payload_json TEXT NOT NULL,
      fetched_at INTEGER NOT NULL
    );
  `);
}

export function listRoutes(): SavedRoute[] {
  const db = getDb();
  const rows = db.getAllSync<{
    id: string;
    name: string;
    points_json: string;
    paddle_speed_kn: number;
    created_at: number;
  }>('SELECT * FROM routes ORDER BY created_at DESC');

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    points: JSON.parse(r.points_json) as LatLngPoint[],
    paddleSpeedKn: r.paddle_speed_kn,
    createdAt: r.created_at,
  }));
}

export function saveRoute(route: SavedRoute): void {
  const db = getDb();
  db.runSync(
    'INSERT OR REPLACE INTO routes (id, name, points_json, paddle_speed_kn, created_at) VALUES (?, ?, ?, ?, ?)',
    [route.id, route.name, JSON.stringify(route.points), route.paddleSpeedKn, route.createdAt]
  );
}

export function deleteRoute(id: string): void {
  getDb().runSync('DELETE FROM routes WHERE id = ?', [id]);
}

export function listTracks(): SavedTrack[] {
  const db = getDb();
  const rows = db.getAllSync<{
    id: string;
    name: string;
    points_json: string;
    distance_nm: number;
    started_at: number;
    ended_at: number;
  }>('SELECT * FROM tracks ORDER BY started_at DESC');

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    points: JSON.parse(r.points_json) as LatLngPoint[],
    distanceNm: r.distance_nm,
    startedAt: r.started_at,
    endedAt: r.ended_at,
  }));
}

export function saveTrack(track: SavedTrack): void {
  const db = getDb();
  db.runSync(
    'INSERT OR REPLACE INTO tracks (id, name, points_json, distance_nm, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?)',
    [
      track.id,
      track.name,
      JSON.stringify(track.points),
      track.distanceNm,
      track.startedAt,
      track.endedAt,
    ]
  );
}

export function deleteTrack(id: string): void {
  getDb().runSync('DELETE FROM tracks WHERE id = ?', [id]);
}

export function listMarkers(): KayakMarker[] {
  const db = getDb();
  const rows = db.getAllSync<{
    id: string;
    name: string;
    category: KayakMarkerCategory;
    lat: number;
    lng: number;
    notes: string;
    created_at: number;
  }>('SELECT * FROM markers ORDER BY created_at DESC');

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    lat: r.lat,
    lng: r.lng,
    notes: r.notes,
    createdAt: r.created_at,
  }));
}

export function saveMarker(marker: KayakMarker): void {
  const db = getDb();
  db.runSync(
    'INSERT OR REPLACE INTO markers (id, name, category, lat, lng, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      marker.id,
      marker.name,
      marker.category,
      marker.lat,
      marker.lng,
      marker.notes,
      marker.createdAt,
    ]
  );
}

export function deleteMarker(id: string): void {
  getDb().runSync('DELETE FROM markers WHERE id = ?', [id]);
}

export function saveWeatherCache(stationId: string, payloadJson: string, fetchedAt: number): void {
  getDb().runSync(
    'INSERT OR REPLACE INTO weather_cache (station_id, payload_json, fetched_at) VALUES (?, ?, ?)',
    [stationId, payloadJson, fetchedAt]
  );
}

export function loadWeatherCache(
  stationId: string
): { payloadJson: string; fetchedAt: number } | null {
  const row = getDb().getFirstSync<{ payload_json: string; fetched_at: number }>(
    'SELECT payload_json, fetched_at FROM weather_cache WHERE station_id = ?',
    [stationId]
  );
  if (!row) return null;
  return { payloadJson: row.payload_json, fetchedAt: row.fetched_at };
}
