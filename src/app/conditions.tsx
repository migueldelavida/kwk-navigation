import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CHILE_TIDE_STATIONS, type TideStation } from '../marine/stationsChile';
import { computeTideSummary } from '../marine/tidesEngine';
import {
  compassDirectionLabel,
  fetchAndCacheMarineForecast,
  getCachedMarineForecast,
  kayakSafetyLevel,
  type CachedMarineForecast,
} from '../marine/weatherCache';

function formatShortTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDayShort(ts: number): string {
  const d = new Date(ts);
  const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  return `${days[d.getDay()]} ${d.getDate()}`;
}

export default function ConditionsScreen() {
  const [station, setStation] = useState<TideStation>(CHILE_TIDE_STATIONS[0]);
  const [forecast, setForecast] = useState<CachedMarineForecast | null>(() =>
    getCachedMarineForecast(CHILE_TIDE_STATIONS[0].id)
  );
  const [loadingWeather, setLoadingWeather] = useState(false);

  const tide = useMemo(() => computeTideSummary(station), [station]);

  const maxTide = useMemo(
    () => Math.max(1.5, ...tide.hourly24h.map((h) => h.heightM)),
    [tide.hourly24h]
  );

  const handleSelectStation = (next: TideStation) => {
    setStation(next);
    setForecast(getCachedMarineForecast(next.id));
  };

  const handleRefreshForecast = async () => {
    try {
      setLoadingWeather(true);
      const updated = await fetchAndCacheMarineForecast(
        station.id,
        station.name,
        station.lat,
        station.lng
      );
      setForecast(updated);
    } catch (error) {
      Alert.alert(
        'Sin conexión o error de red',
        `Para descargar el parte marino de 72h necesitas conexión antes de embarcar.\n\nDetalle: ${String(error)}`
      );
    } finally {
      setLoadingWeather(false);
    }
  };

  // Sample forecast every 3 hours starting from current hour
  const sampledForecast = useMemo(() => {
    if (!forecast) return [];
    const nowIso = new Date().toISOString().slice(0, 13);
    const startIdx = Math.max(
      0,
      forecast.hours.findIndex((h) => h.timeIso >= nowIso)
    );
    const result = [];
    for (let i = startIdx; i < forecast.hours.length && result.length < 16; i += 3) {
      result.push(forecast.hours[i]);
    }
    return result;
  }, [forecast]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Station Picker */}
      <Text style={styles.sectionLabel}>Estación costera de Chile</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stationScroll}>
        <View style={styles.stationRow}>
          {CHILE_TIDE_STATIONS.map((s) => {
            const active = s.id === station.id;
            return (
              <Pressable
                key={s.id}
                style={[styles.stationChip, active && styles.stationChipActive]}
                onPress={() => handleSelectStation(s)}
              >
                <Text style={[styles.stationChipText, active && styles.stationChipTextActive]}>
                  {s.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Offline Tides Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Mareas 100% Offline</Text>
          <Text style={styles.offlineTag}>CÁLCULO LOCAL</Text>
        </View>

        <View style={styles.tideNowRow}>
          <View>
            <Text style={styles.tideNowValue}>{tide.currentHeightM.toFixed(2)} m</Text>
            <Text style={styles.tideTrend}>
              {tide.trend === 'rising' ? '▲ Subiendo' : '▼ Bajando'} ({tide.rateCmPerHour} cm/h)
            </Text>
          </View>
          <Text style={styles.stationCoords}>
            {station.lat.toFixed(2)}°, {station.lng.toFixed(2)}°
          </Text>
        </View>

        {/* 24h Tide Bar Curve */}
        <View style={styles.chartBox}>
          {tide.hourly24h.map((pt, idx) => {
            const pct = Math.max(8, Math.round((pt.heightM / maxTide) * 100));
            return (
              <View key={pt.timestamp} style={styles.barCol}>
                <View
                  style={[
                    styles.barFill,
                    { height: `${pct}%` },
                    idx === 0 && styles.barFillNow,
                  ]}
                />
                {idx % 6 === 0 && (
                  <Text style={styles.barHour}>{new Date(pt.timestamp).getHours()}h</Text>
                )}
              </View>
            );
          })}
        </View>

        {/* High / Low Extremes */}
        <View style={styles.extremesList}>
          {tide.extremes.map((ex) => (
            <View key={ex.timestamp} style={styles.extremeRow}>
              <Text style={styles.extremeType}>
                {ex.type === 'high' ? '▲ Pleamar' : '▼ Bajamar'}
              </Text>
              <Text style={styles.extremeTime}>
                {formatDayShort(ex.timestamp)} · {formatShortTime(ex.timestamp)}
              </Text>
              <Text style={styles.extremeHeight}>{ex.heightM.toFixed(2)} m</Text>
            </View>
          ))}
        </View>

        <Text style={styles.disclaimer}>
          Predicción astronómica armónica referencial. No sustituye las Tablas de Mareas oficiales
          del SHOA (Pub. 3009).
        </Text>
      </View>

      {/* Pre-Departure Marine Forecast Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Viento y Marejada (Pre-salida 72h)</Text>
        </View>
        <Text style={styles.helperText}>
          Descarga el parte con Wi-Fi antes de embarcar para consultarlo en Modo Avión. En Chile,
          marejadas con período ≥ 13s hacen peligrosos los desembarcos.
        </Text>

        <Pressable
          style={[styles.refreshBtn, loadingWeather && styles.btnDisabled]}
          onPress={handleRefreshForecast}
          disabled={loadingWeather}
        >
          {loadingWeather ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.refreshBtnText}>Actualizar parte marino (Open-Meteo)</Text>
          )}
        </Pressable>

        {!forecast ? (
          <Text style={styles.emptyText}>
            Sin parte guardado para {station.name}. Toca el botón superior con conexión a internet.
          </Text>
        ) : (
          <View style={styles.forecastList}>
            <Text style={styles.cacheTimestamp}>
              Guardado offline: {new Date(forecast.fetchedAt).toLocaleString()}
            </Text>
            {sampledForecast.map((h) => {
              const safety = kayakSafetyLevel(h);
              const badgeStyle =
                safety.level === 'danger'
                  ? styles.badgeDanger
                  : safety.level === 'caution'
                    ? styles.badgeCaution
                    : styles.badgeOk;
              const dateLabel = h.timeIso.slice(5, 10) + ' ' + h.timeIso.slice(11, 16);
              return (
                <View key={h.timeIso} style={styles.forecastRow}>
                  <View style={styles.forecastTop}>
                    <Text style={styles.forecastTime}>{dateLabel}</Text>
                    <View style={[styles.safetyBadge, badgeStyle]}>
                      <Text style={styles.safetyBadgeText}>{safety.label}</Text>
                    </View>
                  </View>
                  <Text style={styles.forecastMetrics}>
                    Viento: {h.windKnots.toFixed(0)} kn (ráf. {h.windGustKnots.toFixed(0)}) ·{' '}
                    {compassDirectionLabel(h.windDirDeg)}
                  </Text>
                  <Text style={styles.forecastMetrics}>
                    Ola: {h.waveHeightM.toFixed(1)}m · Swell: {h.swellHeightM.toFixed(1)}m /{' '}
                    {h.swellPeriodS.toFixed(0)}s ({compassDirectionLabel(h.swellDirDeg)})
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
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
    gap: 12,
    paddingBottom: 32,
  },
  sectionLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  stationScroll: {
    flexGrow: 0,
  },
  stationRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stationChip: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#334155',
  },
  stationChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#7DD3FC',
  },
  stationChipText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  stationChipTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  offlineTag: {
    backgroundColor: '#15803D',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tideNowRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  tideNowValue: {
    color: '#38BDF8',
    fontSize: 28,
    fontWeight: '900',
  },
  tideTrend: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
  stationCoords: {
    color: '#94A3B8',
    fontSize: 11,
  },
  chartBox: {
    height: 86,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    paddingTop: 8,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  barCol: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '100%',
    backgroundColor: '#0284C7',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  barFillNow: {
    backgroundColor: '#FACC15',
  },
  barHour: {
    position: 'absolute',
    bottom: -15,
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: '700',
  },
  extremesList: {
    gap: 6,
  },
  extremeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148,163,184,0.12)',
  },
  extremeType: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
    width: 90,
  },
  extremeTime: {
    color: '#CBD5E1',
    fontSize: 13,
    flex: 1,
  },
  extremeHeight: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '800',
  },
  disclaimer: {
    color: '#94A3B8',
    fontSize: 11,
    fontStyle: 'italic',
  },
  helperText: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 17,
  },
  refreshBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  refreshBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 12,
    fontStyle: 'italic',
  },
  cacheTimestamp: {
    color: '#94A3B8',
    fontSize: 11,
  },
  forecastList: {
    gap: 8,
  },
  forecastRow: {
    backgroundColor: '#0F172A',
    borderRadius: 9,
    padding: 10,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 3,
  },
  forecastTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  forecastTime: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '800',
  },
  safetyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeOk: {
    backgroundColor: '#15803D',
  },
  badgeCaution: {
    backgroundColor: '#D97706',
  },
  badgeDanger: {
    backgroundColor: '#DC2626',
  },
  safetyBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  forecastMetrics: {
    color: '#CBD5E1',
    fontSize: 12,
  },
});
