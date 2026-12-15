# KWK Navigation 🛶🌊

Aplicación móvil *open-source* (sin fines de lucro) para navegación marítima en **kayak de mar 100% offline**, enfocada en la **costa de Chile**, **Isla de Pascua (Rapa Nui)** y **Archipiélago de Juan Fernández**.

> **Aviso de seguridad:** Esta aplicación es una herramienta de apoyo a la navegación y **no reemplaza** cartas náuticas oficiales del SHOA, brújula de cubierta ni el criterio del navegante.

---

## Estado actual: Fase 0 (PoC Offline PMTiles + GPS)

Incluye:
- Visor cartográfico nativo **MapLibre** (`@maplibre/maplibre-react-native`) con soporte directo `pmtiles://file://` sin servidor HTTP local.
- **Modo Día (alto contraste)** y **Modo Noche (luz roja)**.
- **HUD GNSS offline** (`expo-location`, funciona en Modo Avión): `SOG` (nudos), `COG` (°), precisión y coordenadas en **formato VHF (`DD° MM.MMM' S / W`)**.
- **Gestor de Mapas Offline (`Mapas Offline`)**:
  - **Importación manual** de archivos `.pmtiles` copiados directamente al teléfono Android.
  - **Descarga directa desde GitHub Releases** para las 8 regiones de Chile + Rapa Nui + Juan Fernández.
- **Pipeline reproducible de mapas** (`tools/tiles-pipeline/` y `.github/workflows/build-pmtiles.yml`) basado en **Planetiler** (OpenStreetMap).

---

## 1. Generar y publicar los mapas `.pmtiles` piloto

### Opción A: En la nube con GitHub Actions (sin instalar Docker)
1. Sube este repositorio a tu cuenta de GitHub.
2. Ve a **Actions → Build & Publish Chile PMTiles (GitHub Releases) → Run workflow**.
3. Elige `all-pilots` y un tag (por ejemplo `maps-v0.1.0`).
4. El workflow generará `cl-rapa-nui.pmtiles`, `cl-juan-fernandez.pmtiles` y `cl-centro.pmtiles` y los publicará automáticamente en **GitHub Releases**.

### Opción B: Local con Docker
```bash
chmod +x tools/tiles-pipeline/build-pilot-tiles.sh
./tools/tiles-pipeline/build-pilot-tiles.sh cl-rapa-nui
```
Los archivos quedarán en `tools/tiles-pipeline/out/` listos para copiarlos por USB a tu teléfono Android o subirlos a un GitHub Release.

---

## 2. Compilar e instalar la app en Android

> **Importante:** Al incluir el motor nativo de MapLibre (`@maplibre/maplibre-react-native`), **no funciona en Expo Go**. Requiere un **Android Development Build** o APK compilado con EAS.

### Opción A: Compilar APK en la nube con EAS Build (sin instalar Android Studio)
```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile development
```
Al terminar, descarga e instala el `.apk` en tu teléfono Android.

### Opción B: Compilar localmente (requiere Java JDK 17 + Android SDK)
```bash
npx expo run:android
```

---

## 3. Verificación en Modo Avión (Prueba Fase 0)
1. Abre la pestaña **Mapas Offline**.
2. Descarga `cl-rapa-nui.pmtiles` / `cl-juan-fernandez.pmtiles` desde tu GitHub Release **o** toca **"Importar archivo .pmtiles local"** si lo copiaste manualmente al teléfono.
3. Activa el **Modo Avión** en tu Android (manteniendo el GPS encendido).
4. Abre la pestaña **Navegación**: verifica el renderizado fluido del mapa offline, el cambio **DÍA / NOCHE** y la lectura de `SOG`, `COG` y coordenadas VHF.

---

## Comandos de desarrollo

```bash
npm run typecheck   # Verificación de tipos TypeScript
npm run lint        # Linter de Expo
npm start           # Servidor de desarrollo Metro
```
