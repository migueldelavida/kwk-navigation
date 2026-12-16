import { useEffect, useState } from 'react';
import {
  deleteMarker as dbDeleteMarker,
  deleteRoute as dbDeleteRoute,
  deleteTrack as dbDeleteTrack,
  listMarkers,
  listRoutes,
  listTracks,
  saveMarker as dbSaveMarker,
  saveRoute as dbSaveRoute,
  saveTrack as dbSaveTrack,
  type KayakMarker,
  type KayakMarkerCategory,
  type SavedRoute,
  type SavedTrack,
} from '../db/storage';
import { totalDistanceKm, type LatLngPoint } from '../navigation/geodesic';

export interface NavigationStoreState {
  routes: SavedRoute[];
  tracks: SavedTrack[];
  markers: KayakMarker[];
  activeRouteId: string | null;
  activeWaypointIndex: number;
  viewedTrackId: string | null;
  /** Default kayak cruising speed in km/h (5.5 km/h ≈ 3.0 kn) */
  defaultPaddleSpeedKmh: number;
  /** Request to open an existing route directly in the map route editor */
  pendingEditRouteId: string | null;
  pendingEditNonce: number;
}

let state: NavigationStoreState = {
  routes: [],
  tracks: [],
  markers: [],
  activeRouteId: null,
  activeWaypointIndex: 0,
  viewedTrackId: null,
  defaultPaddleSpeedKmh: 5.5,
  pendingEditRouteId: null,
  pendingEditNonce: 0,
};

const listeners = new Set<() => void>();
const editRouteListeners = new Set<(routeId: string) => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function subscribeEditRouteRequests(callback: (routeId: string) => void): () => void {
  editRouteListeners.add(callback);
  return () => {
    editRouteListeners.delete(callback);
  };
}

export function reloadNavigationData(): void {
  state = {
    ...state,
    routes: listRoutes(),
    tracks: listTracks(),
    markers: listMarkers(),
  };
  notify();
}

export function createSavedRoute(
  name: string,
  points: LatLngPoint[],
  paddleSpeedKmh = state.defaultPaddleSpeedKmh
): SavedRoute {
  const route: SavedRoute = {
    id: `rte_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || `Ruta ${new Date().toLocaleDateString()}`,
    points,
    // Column stores cruising speed value (km/h in v0.6+)
    paddleSpeedKn: paddleSpeedKmh,
    createdAt: Date.now(),
  };
  dbSaveRoute(route);
  state = {
    ...state,
    routes: listRoutes(),
    activeRouteId: route.id,
    activeWaypointIndex: 0,
  };
  notify();
  return route;
}

export function updateSavedRoute(
  id: string,
  name: string,
  points: LatLngPoint[],
  paddleSpeedKmh = state.defaultPaddleSpeedKmh
): SavedRoute {
  const existing = state.routes.find((r) => r.id === id);
  const updated: SavedRoute = {
    id,
    name: name.trim() || existing?.name || `Ruta ${new Date().toLocaleDateString()}`,
    points,
    paddleSpeedKn: paddleSpeedKmh,
    createdAt: existing?.createdAt ?? Date.now(),
  };
  dbSaveRoute(updated);
  state = {
    ...state,
    routes: listRoutes(),
    activeRouteId: updated.id,
    activeWaypointIndex: Math.min(state.activeWaypointIndex, Math.max(0, points.length - 1)),
  };
  notify();
  return updated;
}

export function requestEditRouteOnMap(routeId: string): void {
  state = {
    ...state,
    activeRouteId: routeId,
    pendingEditRouteId: routeId,
    pendingEditNonce: state.pendingEditNonce + 1,
  };
  notify();
  editRouteListeners.forEach((fn) => fn(routeId));
}

export function clearPendingEditRoute(): void {
  if (!state.pendingEditRouteId) return;
  state = {
    ...state,
    pendingEditRouteId: null,
  };
  notify();
}

export function removeSavedRoute(id: string): void {
  dbDeleteRoute(id);
  state = {
    ...state,
    routes: listRoutes(),
    activeRouteId: state.activeRouteId === id ? null : state.activeRouteId,
    activeWaypointIndex: state.activeRouteId === id ? 0 : state.activeWaypointIndex,
  };
  notify();
}

export function setActiveRoute(routeId: string | null): void {
  state = {
    ...state,
    activeRouteId: routeId,
    activeWaypointIndex: 0,
  };
  notify();
}

export function setActiveWaypointIndex(index: number): void {
  const activeRoute = state.routes.find((r) => r.id === state.activeRouteId);
  if (!activeRoute || activeRoute.points.length === 0) return;
  const clamped = Math.max(0, Math.min(index, activeRoute.points.length - 1));
  state = {
    ...state,
    activeWaypointIndex: clamped,
  };
  notify();
}

export function createSavedTrack(
  name: string,
  points: LatLngPoint[],
  startedAt: number,
  endedAt: number
): SavedTrack {
  const track: SavedTrack = {
    id: `trk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || `Track ${new Date(startedAt).toLocaleString()}`,
    points,
    // Stored as km in v0.6+
    distanceNm: totalDistanceKm(points),
    startedAt,
    endedAt,
  };
  dbSaveTrack(track);
  state = {
    ...state,
    tracks: listTracks(),
    viewedTrackId: track.id,
  };
  notify();
  return track;
}

export function removeSavedTrack(id: string): void {
  dbDeleteTrack(id);
  state = {
    ...state,
    tracks: listTracks(),
    viewedTrackId: state.viewedTrackId === id ? null : state.viewedTrackId,
  };
  notify();
}

export function setViewedTrack(trackId: string | null): void {
  state = {
    ...state,
    viewedTrackId: trackId,
  };
  notify();
}

export function createKayakMarker(
  name: string,
  category: KayakMarkerCategory,
  lat: number,
  lng: number,
  notes = ''
): KayakMarker {
  const marker: KayakMarker = {
    id: `mkr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || categoryLabel(category),
    category,
    lat,
    lng,
    notes,
    createdAt: Date.now(),
  };
  dbSaveMarker(marker);
  state = {
    ...state,
    markers: listMarkers(),
  };
  notify();
  return marker;
}

export function removeKayakMarker(id: string): void {
  dbDeleteMarker(id);
  state = {
    ...state,
    markers: listMarkers(),
  };
  notify();
}

export function setDefaultPaddleSpeedKmh(speedKmh: number): void {
  state = {
    ...state,
    defaultPaddleSpeedKmh: Math.max(2.5, Math.min(10.0, Number(speedKmh.toFixed(1)))),
  };
  notify();
}

/** Normalizes legacy routes saved with <= 4.5 kn into realistic km/h if needed. */
export function routeSpeedKmh(route: SavedRoute): number {
  return route.paddleSpeedKn > 0 ? route.paddleSpeedKn : 5.5;
}

export function categoryLabel(category: KayakMarkerCategory): string {
  switch (category) {
    case 'launch':
      return 'Embarque';
    case 'landing':
      return 'Desembarco';
    case 'bailout':
      return 'Escape';
    case 'hazard':
      return 'Peligro';
  }
}

export function categoryColor(category: KayakMarkerCategory): string {
  switch (category) {
    case 'launch':
      return '#16A34A';
    case 'landing':
      return '#0284C7';
    case 'bailout':
      return '#F59E0B';
    case 'hazard':
      return '#DC2626';
  }
}

export function useNavigationStore(): NavigationStoreState {
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick((t) => t + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return state;
}
