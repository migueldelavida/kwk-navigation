import { useEffect, useState } from 'react';
import { CHILE_REGIONS, type MapRegion } from '../map/regions';
import { listInstalledPmtiles, type InstalledPmtiles } from '../map/pmtilesManager';

interface ActiveMapState {
  activeFile: InstalledPmtiles | null;
  targetCenter: [number, number];
  targetZoom: number;
  cameraNonce: number;
}

const DEFAULT_REGION = CHILE_REGIONS[0]; // Rapa Nui pilot

let state: ActiveMapState = {
  activeFile: null,
  targetCenter: DEFAULT_REGION.center,
  targetZoom: DEFAULT_REGION.defaultZoom,
  cameraNonce: 0,
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function initActiveMapFromDisk(): void {
  const installed = listInstalledPmtiles();
  if (installed.length > 0 && !state.activeFile) {
    const first = installed[0];
    const matched = CHILE_REGIONS.find((r) => r.fileName === first.fileName);
    state = {
      activeFile: first,
      targetCenter: matched ? matched.center : state.targetCenter,
      targetZoom: matched ? matched.defaultZoom : 11,
      cameraNonce: state.cameraNonce + 1,
    };
    notify();
  }
}

export function setActivePmtiles(file: InstalledPmtiles | null, region?: MapRegion): void {
  const matched =
    region ?? (file ? CHILE_REGIONS.find((r) => r.fileName === file.fileName) : undefined);

  state = {
    activeFile: file,
    targetCenter: matched ? matched.center : state.targetCenter,
    targetZoom: matched ? matched.defaultZoom : state.targetZoom,
    cameraNonce: state.cameraNonce + 1,
  };
  notify();
}

export function focusMapLocation(center: [number, number], zoom = 11): void {
  state = {
    ...state,
    targetCenter: center,
    targetZoom: zoom,
    cameraNonce: state.cameraNonce + 1,
  };
  notify();
}

export function useActiveMapState(): ActiveMapState {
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
