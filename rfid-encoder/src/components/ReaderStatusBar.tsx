import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { COLORS } from '../theme/theme';
import { ReaderStatus } from '../store/useEncoderStore';

interface ReaderStatusBarProps {
  status: ReaderStatus;
  isMockMode?: boolean;
}

const STATUS_LABELS: Record<ReaderStatus, string> = {
  disconnected: 'Déconnecté',
  connecting:   'Connexion…',
  connected:    'Connecté',
  error:        'Erreur lecteur',
};

const STATUS_COLORS: Record<ReaderStatus, string> = {
  disconnected: COLORS.onSurfaceVariant,
  connecting:   COLORS.warning,
  connected:    COLORS.success,
  error:        COLORS.error,
};

export function ReaderStatusBar({ status, isMockMode }: ReaderStatusBarProps) {
  const color = STATUS_COLORS[status];

  return (
    <View style={styles.bar}>
      <View style={[styles.indicator, { backgroundColor: color }]} />
      <Text style={[styles.label, { color }]}>
        Lecteur RFID · {STATUS_LABELS[status]}
      </Text>
      {isMockMode && (
        <View style={styles.mockBadge}>
          <Text style={styles.mockText}>SIMULATION</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: COLORS.surfaceVariant,
    gap: 8,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 13,
    flex: 1,
  },
  mockBadge: {
    backgroundColor: '#3E2000',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mockText: {
    color: COLORS.warning,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
