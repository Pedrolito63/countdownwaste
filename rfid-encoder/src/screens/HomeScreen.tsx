import React, { useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Text, Surface, FAB, Divider } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { useEncoderStore } from '../store/useEncoderStore';
import { DatabaseService } from '../services/DatabaseService';
import { RFIDService } from '../services/RFIDService';
import { ReaderStatusBar } from '../components/ReaderStatusBar';
import { COLORS } from '../theme/theme';
import type { EncodingRecord } from '../services/DatabaseService';

export function HomeScreen() {
  const navigation = useNavigation<any>();
  const {
    readerStatus, setReaderStatus,
    todayCount, monthCount, totalCount,
    recentEncodings,
    setStats, setRecentEncodings,
  } = useEncoderStore();

  const refresh = useCallback(async () => {
    try {
      const [today, month, total, recent] = await Promise.all([
        DatabaseService.getTodayCount(),
        DatabaseService.getMonthCount(),
        DatabaseService.getTotalCount(),
        DatabaseService.getRecentEncodings(5),
      ]);
      setStats(today, month, total);
      setRecentEncodings(recent);
    } catch (e) {
      console.error('[HomeScreen] refresh error', e);
    }
  }, [setStats, setRecentEncodings]);

  useEffect(() => {
    refresh();

    RFIDService.connect()
      .then(() => setReaderStatus('connected'))
      .catch(() => setReaderStatus('error'));

    return () => { RFIDService.disconnect().catch(() => {}); };
  }, [refresh, setReaderStatus]);

  return (
    <View style={styles.root}>
      <ReaderStatusBar status={readerStatus} isMockMode={RFIDService.isInMockMode()} />

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Trackt00 RFID</Text>
        <Text style={styles.subtitle}>Encodeur de produits</Text>

        <View style={styles.statsRow}>
          <StatCard label="Aujourd'hui" value={todayCount} accent={COLORS.primary} />
          <StatCard label="Ce mois" value={monthCount} accent={COLORS.secondary} />
          <StatCard label="Total" value={totalCount} accent={COLORS.onSurface} />
        </View>

        <Text style={styles.sectionTitle}>Derniers encodages</Text>

        {recentEncodings.length === 0 ? (
          <Surface style={styles.emptyCard}>
            <Text style={styles.emptyText}>Aucun encodage pour l'instant</Text>
          </Surface>
        ) : (
          recentEncodings.map(record => (
            <RecentItem key={record.id} record={record} />
          ))
        )}
      </ScrollView>

      <View style={styles.fabs}>
        <FAB
          icon="tag-multiple"
          label="Mode batch"
          style={[styles.fab, styles.fabSecondary]}
          onPress={() => navigation.navigate('Batch')}
          size="small"
        />
        <FAB
          icon="tag-plus"
          label="Encoder"
          style={styles.fab}
          onPress={() => navigation.navigate('Encode')}
        />
      </View>
    </View>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <Surface style={styles.statCard}>
      <Text style={[styles.statValue, { color: accent }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Surface>
  );
}

function RecentItem({ record }: { record: EncodingRecord }) {
  const date = new Date(record.encodedAt);
  const timeStr = `${date.toLocaleDateString('fr-FR')} ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;

  return (
    <Surface style={styles.recentItem}>
      <View style={styles.recentLeft}>
        <Text style={styles.recentName}>{record.productName || record.sku}</Text>
        <Text style={styles.recentEpc} numberOfLines={1}>{record.epc}</Text>
        <Text style={styles.recentMeta}>Lot {record.lotNumber} · {timeStr}</Text>
      </View>
      <View style={[styles.verifiedDot, { backgroundColor: record.verified ? COLORS.success : COLORS.onSurfaceVariant }]} />
    </Surface>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 16, paddingBottom: 120 },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 8,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.onSurfaceVariant,
    marginBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 28,
  },
  statCard: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.onSurfaceVariant,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionTitle: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  emptyCard: {
    padding: 20,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.onSurfaceVariant,
    fontStyle: 'italic',
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    marginBottom: 8,
  },
  recentLeft: { flex: 1 },
  recentName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.onSurface,
  },
  recentEpc: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: COLORS.monospace,
    marginTop: 2,
  },
  recentMeta: {
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
    marginTop: 4,
  },
  verifiedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: 12,
  },
  fabs: {
    position: 'absolute',
    bottom: 20,
    right: 16,
    gap: 12,
    alignItems: 'flex-end',
  },
  fab: { backgroundColor: COLORS.primary },
  fabSecondary: { backgroundColor: COLORS.surfaceVariant },
});
