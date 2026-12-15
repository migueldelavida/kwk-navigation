#!/usr/bin/env bash
set -euo pipefail

# Genera paquetes .pmtiles piloto para Chile (Rapa Nui, Juan Fernández, Zona Central y Norte Chico / IV Región)
# usando Planetiler vía Docker.
# Uso: ./tools/tiles-pipeline/build-pilot-tiles.sh [cl-rapa-nui|cl-juan-fernandez|cl-centro|cl-norte-chico|all]

TARGET="${1:-all}"
OUT_DIR="$(pwd)/tools/tiles-pipeline/out"
DATA_DIR="$(pwd)/tools/tiles-pipeline/data"

mkdir -p "$OUT_DIR" "$DATA_DIR"

build_region() {
  local id="$1"
  local bounds="$2"
  local out_file="/out/${id}.pmtiles"

  echo "==> Generando ${id}.pmtiles (bounds=${bounds})..."
  docker run --rm \
    -v "$DATA_DIR:/data" \
    -v "$OUT_DIR:/out" \
    ghcr.io/onthegomap/planetiler:latest \
    --download \
    --area=chile \
    --bounds="$bounds" \
    --maxzoom=14 \
    --force \
    --output="$out_file"

  echo "✅ Generado: ${OUT_DIR}/${id}.pmtiles"
}

case "$TARGET" in
  cl-rapa-nui)
    build_region "cl-rapa-nui" "-109.52,-27.25,-109.18,-27.01"
    ;;
  cl-juan-fernandez)
    build_region "cl-juan-fernandez" "-80.86,-33.86,-78.75,-33.58"
    ;;
  cl-centro)
    build_region "cl-centro" "-72.9,-36.0,-71.0,-32.0"
    ;;
  cl-norte-chico)
    build_region "cl-norte-chico" "-72.0,-32.2,-70.4,-25.8"
    ;;
  all)
    build_region "cl-rapa-nui" "-109.52,-27.25,-109.18,-27.01"
    build_region "cl-juan-fernandez" "-80.86,-33.86,-78.75,-33.58"
    build_region "cl-centro" "-72.9,-36.0,-71.0,-32.0"
    build_region "cl-norte-chico" "-72.0,-32.2,-70.4,-25.8"
    ;;
  *)
    echo "Región desconocida: $TARGET"
    echo "Opciones: cl-rapa-nui | cl-juan-fernandez | cl-centro | cl-norte-chico | all"
    exit 1
    ;;
esac
