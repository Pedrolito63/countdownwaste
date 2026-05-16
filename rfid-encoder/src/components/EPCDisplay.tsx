import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { COLORS } from '../theme/theme';
import { decodeEPC } from '../services/EPCService';

interface EPCDisplayProps {
  epcHex: string | null;
}

export function EPCDisplay({ epcHex }: EPCDisplayProps) {
  if (!epcHex) {
    return (
      <Surface style={styles.container}>
        <Text style={styles.placeholder}>EPC non généré</Text>
      </Surface>
    );
  }

  const decoded = decodeEPC(epcHex);
  const formatted = epcHex.match(/.{1,4}/g)?.join(' ') ?? epcHex;

  return (
    <Surface style={styles.container}>
      <Text style={styles.label}>EPC SGTIN-96</Text>
      <Text style={styles.hex}>{formatted}</Text>
      <View style={styles.decoded}>
        <DecodedRow label="Filtre" value={String(decoded.filter)} />
        <DecodedRow label="Préfixe" value={decoded.companyPrefix} />
        <DecodedRow label="Réf article" value={decoded.itemRef} />
        <DecodedRow label="Série" value={String(decoded.serial)} />
      </View>
    </Surface>
  );
}

function DecodedRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceVariant,
    gap: 8,
  },
  label: {
    fontSize: 11,
    color: COLORS.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  hex: {
    fontFamily: 'monospace',
    fontSize: 18,
    color: COLORS.monospace,
    letterSpacing: 2,
  },
  placeholder: {
    color: COLORS.onSurfaceVariant,
    fontStyle: 'italic',
  },
  decoded: {
    marginTop: 4,
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowLabel: {
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
  },
  rowValue: {
    fontSize: 12,
    color: COLORS.onSurface,
    fontFamily: 'monospace',
  },
});
