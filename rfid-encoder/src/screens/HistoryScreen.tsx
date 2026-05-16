import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, FlatList, Share, Alert } from 'react-native';
import { Text, Surface, IconButton, Searchbar, Chip } from 'react-native-paper';
import { DatabaseService, EncodingRecord } from '../services/DatabaseService';
import { COLORS } from '../theme/theme';

export function HistoryScreen() {
  const [records, setRecords] = useState<EncodingRecord[]>([]);
  const [filtered, setFiltered] = useState<EncodingRecord[]>([]);
  const [query, setQuery] = useState('');
  const [filterVerified, setFilterVerified] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    const data = await DatabaseService.getRecentEncodings(500);
    setRecords(data);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let result = records;
    if (query.trim()) {
      const q = query.toLowerCase();
      result = result.filter(r =>
        r.productName.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.lotNumber.toLowerCase().includes(q) ||
        r.epc.toLowerCase().includes(q),
      );
    }
    if (filterVerified !== null) {
      result = result.filter(r => r.verified === filterVerified);
    }
    setFiltered(result);
  }, [records, query, filterVerified]);

  async function handleExport() {
    try {
      const csv = await DatabaseService.exportCSV();
      await Share.share({ title: 'Trackt00 RFID History', message: csv });
    } catch (e) {
      Alert.alert('Erreur', 'Impossible d\'exporter l\'historique');
    }
  }

  async function handleDelete(id: number) {
    Alert.alert('Supprimer', 'Supprimer cet enregistrement ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await DatabaseService.deleteEncoding(id);
          load();
        },
      },
    ]);
  }

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <Searchbar
          placeholder="Rechercher produit, SKU, lot, EPC…"
          value={query}
          onChangeText={setQuery}
          style={styles.search}
          inputStyle={{ color: COLORS.onSurface }}
          iconColor={COLORS.onSurfaceVariant}
        />
        <IconButton
          icon="export-variant"
          iconColor={COLORS.primary}
          size={28}
          onPress={handleExport}
        />
      </View>

      <View style={styles.filters}>
        <Chip
          selected={filterVerified === null}
          onPress={() => setFilterVerified(null)}
          style={styles.chip}
          textStyle={{ color: COLORS.onSurface }}
        >
          Tous
        </Chip>
        <Chip
          selected={filterVerified === true}
          onPress={() => setFilterVerified(true)}
          style={styles.chip}
          textStyle={{ color: COLORS.onSurface }}
        >
          Vérifiés
        </Chip>
        <Chip
          selected={filterVerified === false}
          onPress={() => setFilterVerified(false)}
          style={styles.chip}
          textStyle={{ color: COLORS.onSurface }}
        >
          Non vérifiés
        </Chip>
        <Text style={styles.count}>{filtered.length} tag{filtered.length !== 1 ? 's' : ''}</Text>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Surface style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardProduct}>{item.productName || item.sku}</Text>
              <View style={styles.cardRight}>
                <View style={[styles.dot, { backgroundColor: item.verified ? COLORS.success : COLORS.onSurfaceVariant }]} />
                <IconButton
                  icon="delete-outline"
                  size={18}
                  iconColor={COLORS.error}
                  onPress={() => item.id && handleDelete(item.id)}
                />
              </View>
            </View>

            <Text style={styles.cardEpc} numberOfLines={1} selectable>{item.epc}</Text>

            <View style={styles.cardMeta}>
              <MetaChip label={`Lot ${item.lotNumber}`} />
              <MetaChip label={`Exp ${item.expiryDate}`} />
              <MetaChip label={`#${item.serial}`} />
            </View>

            <Text style={styles.cardDate}>
              {new Date(item.encodedAt).toLocaleString('fr-FR')}
            </Text>
          </Surface>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Aucun résultat</Text>
          </View>
        }
      />
    </View>
  );
}

function MetaChip({ label }: { label: string }) {
  return (
    <View style={styles.metaChip}>
      <Text style={styles.metaChipText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 12 },
  search: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 10 },
  filters: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  chip: { backgroundColor: COLORS.surfaceVariant },
  count: { marginLeft: 'auto', color: COLORS.onSurfaceVariant, fontSize: 13 },
  list: { padding: 12, gap: 8 },
  card: { padding: 14, borderRadius: 12, backgroundColor: COLORS.surface },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  cardProduct: { fontSize: 15, fontWeight: '600', color: COLORS.onSurface, flex: 1 },
  cardRight: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cardEpc: { fontFamily: 'monospace', fontSize: 11, color: COLORS.monospace, marginBottom: 6 },
  cardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  metaChip: {
    backgroundColor: COLORS.surfaceVariant,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaChipText: { fontSize: 11, color: COLORS.onSurfaceVariant },
  cardDate: { fontSize: 11, color: COLORS.onSurfaceVariant },
  empty: { flex: 1, alignItems: 'center', paddingTop: 60 },
  emptyText: { color: COLORS.onSurfaceVariant, fontStyle: 'italic' },
});
