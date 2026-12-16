import { useEffect, useState } from 'react';
import { CHILE_REGIONS, type MapRegion } from '../map/regions';
import { listInstalledPmtiles, type InstalledPmtiles } from '../map/pmtilesManager';

interface ActiveMapState {
  activeFile: InstalledPmtiles | null;
  targetCenter: [number, number];
  targetZoom: number;
  cameraNonce: number;
}

// Default region on startup: IV Región de Coquimbo
const DEFAULT_REGION = CHILE_REGIONS.find((r) => r.isDefault) ?? CHILE_REGIONS[0];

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
    // Prefer IV Región de Coquimbo (or legacy cl-norte-chico.pmtiles) by default
    const preferred =
      installed.find((f) => f.fileName === 'cl-coquimbo.pmtiles') ??
      installed.find((f) => f.fileName === 'cl-norte-chico.pmtiles') ??
      installed[0];
    const matched =
      CHILE_REGIONS.find((r) => r.fileName === preferred.fileName) ?? DEFAULT_REGION;
    state = {
      activeFile: preferred,
      targetCenter: matched.center,
      targetZoom: matched.defaultZoom,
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
