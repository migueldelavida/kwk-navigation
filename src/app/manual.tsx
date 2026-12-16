import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

interface ManualSection {
  id: string;
  title: string;
  items: string[];
}

const MANUAL_SECTIONS: ManualSection[] = [
  {
    id: 'start',
    title: '1. Primeros pasos y Mapas Offline',
    items: [
      'Ve a la pestaña "Mapas" con conexión Wi-Fi y descarga tu región (por ejemplo, IV Región / Norte Chico o Zona Central).',
      'Al descargar una región se guardan automáticamente el mapa base, la Capa 1 Náutica (faros, boyas, roqueríos, playas, caletas, acantilados) y la Capa 2 Profundidades (sombreado e isóbatas 10m–2000m), además de las fuentes de texto para nombres offline.',
      'También puedes copiar archivos .pmtiles por cable USB a tu teléfono y tocar "Importar archivo .pmtiles local".',
      'Una vez descargados los mapas, la app funciona 100% en Modo Avión usando el chip GPS/GNSS de tu teléfono (en exteriores con cielo despejado, el primer fix puede tardar 15–45 segundos).',
    ],
  },
  {
    id: 'layers',
    title: '2. Capas del Mapa y Modo Noche',
    items: [
      'Náutica: ON/OFF — Activa o desactiva faros (magenta), boyas (rojo), roqueríos/bajos/rompientes (naranja), acantilados no desembarcables (línea marrón discontinua), playas (arena), rampas/marinas (turquesa) y nombres costeros detallados.',
      'Prof: ON/OFF — Muestra el sombreado degradado de profundidades y las líneas isóbatas etiquetadas (10m, 20m, 50m, 100m, 200m...) basadas en NOAA ETOPO 2022.',
      'Sat: ON/OFF — Muestra fotos satelitales reales para inspeccionar playas, roqueríos y accesos (usa tu archivo *-sat.pmtiles offline si existe, o imágenes satelitales ESRI con Wi-Fi para planificación previa).',
      'DÍA / NOCHE — Cambia la paleta completa a luz roja de bajo brillo para preservar la visión nocturna al amanecer o atardecer.',
    ],
  },
  {
    id: 'routes',
    title: '3. Crear, Modificar y Comentar Rutas en el Mapa',
    items: [
      'En "Mapa", toca "+ Ruta" para crear una ruta nueva o toca "Editar" en una ruta activa (o desde la pestaña "Rutas") para modificarla directamente sin salir del mapa.',
      'Agregar puntos: toca cualquier lugar del mapa para añadir waypoints. Las distancias se muestran en kilómetros (km) y la velocidad de paleo en km/h (ajustable de 3.5 a 8.5 km/h).',
      'Mover un punto: mantén presionado un waypoint sobre el mapa (o selecciónalo y toca "✋ Mover") y luego toca la nueva ubicación donde deseas reubicarlo.',
      'Comentarios / Tips por punto: toca cualquier waypoint mientras editas para darle nombre y escribir recomendaciones (ej. "rompiente en marea baja", "playa de resguardo"). Al navegar, el tip aparece automáticamente en el HUD (💡) y se conserva al exportar/importar GPX.',
    ],
  },
  {
    id: 'tracks',
    title: '4. Tracks, Puntos de Kayak y GPX',
    items: [
      'Toca "+ Punto" en el mapa para marcar sitios clave: Embarque (verde), Desembarco (azul), Escape de emergencia (amarillo) o Peligro (rojo).',
      'Toca "● REC" para grabar tu recorrido GPS real sobre el agua y "■ STOP" al terminar para guardarlo.',
      'En la pestaña "Rutas" puedes gestionar tus rutas, tracks y puntos, exportar cualquiera a archivo .gpx para compartir, o importar rutas .gpx creadas en computador/Wikiloc/OpenCPN.',
    ],
  },
  {
    id: 'tides',
    title: '5. Mareas Offline y Parte de Marejada',
    items: [
      'En la pestaña "Mareas", selecciona tu estación costera de Chile (ej. Coquimbo, Caldera, Valparaíso, Talcahuano, Puerto Montt, Punta Arenas).',
      'La altura actual, tendencia (subiendo/bajando), curva de 24h y próximas pleamares/bajamares se calculan 100% offline en tu teléfono.',
      'Antes de salir al mar (con Wi-Fi), toca "Actualizar parte marino" para guardar en caché las próximas 72 horas de viento, ráfagas, altura de ola y período de marejada (swell). En la costa chilena, períodos ≥ 13 segundos indican rompientes fuertes.',
    ],
  },
  {
    id: 'safety',
    title: '6. Seguridad: Bloqueo Agua, SOS / VHF y Aviso Legal',
    items: [
      'Bloqueo Agua (🔒): activa una capa protectora para que las gotas de mar no muevan el mapa ni presionen botones. Para desbloquear, mantén pulsado el botón amarillo superior durante 1.5 segundos.',
      'Botón SOS (rojo): abre una pantalla de alto contraste con tus coordenadas en formato VHF (DD° MM.MMM′ S / W), rumbo y distancia a tu punto de escape más cercano, guion listo para Canal 16 VHF (Armada de Chile) y acceso directo al 137 (Emergencias Marítimas).',
      'AVISO LEGAL: KWK-Navegante es un proyecto open-source de apoyo a la navegación. NO sustituye cartas náuticas oficiales del SHOA, Tablas de Mareas Pub. 3009, brújula de cubierta, radio VHF ni el criterio del navegante.',
    ],
  },
];

export default function ManualScreen() {
  const [openId, setOpenId] = useState<string>('start');

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>Manual de Uso · KWK-Navegante</Text>
        <Text style={styles.heroSubtitle}>
          Guía rápida 100% offline para navegación en kayak de mar en Chile. Toca cualquier sección
          para expandir.
        </Text>
      </View>

      {MANUAL_SECTIONS.map((sec) => {
        const isOpen = openId === sec.id;
        return (
          <View key={sec.id} style={styles.card}>
            <Pressable
              style={styles.cardHeader}
              onPress={() => setOpenId(isOpen ? '' : sec.id)}
            >
              <Text style={styles.cardTitle}>{sec.title}</Text>
              <Text style={styles.chevron}>{isOpen ? '▲' : '▼'}</Text>
            </Pressable>
            {isOpen && (
              <View style={styles.body}>
                {sec.items.map((text, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{text}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    padding: 14,
    gap: 10,
    paddingBottom: 32,
  },
  heroCard: {
    backgroundColor: '#0B2545',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#38BDF8',
    gap: 4,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
  },
  heroSubtitle: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 17,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
  },
  chevron: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '800',
  },
  body: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingTop: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bulletDot: {
    color: '#38BDF8',
    fontSize: 14,
    fontWeight: '900',
  },
  bulletText: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 13,
    lineHeight: 19,
  },
});
