import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { COLORS } from '../theme/theme';

type TagStatus = 'idle' | 'ready' | 'encoding' | 'success' | 'error' | 'verifying';

interface TagStatusBadgeProps {
  status: TagStatus;
}

const STATUS_CONFIG: Record<TagStatus, { label: string; color: string; bg: string; dot: boolean }> = {
  idle:      { label: 'En attente',   color: COLORS.onSurfaceVariant, bg: COLORS.surfaceVariant, dot: false },
  ready:     { label: 'Prêt',         color: COLORS.secondary,        bg: '#003740',             dot: true },
  encoding:  { label: 'Encodage…',    color: COLORS.warning,          bg: '#3E2000',             dot: true },
  success:   { label: 'Encodé ✓',     color: COLORS.success,          bg: '#1B3A1E',             dot: false },
  error:     { label: 'Erreur',       color: COLORS.error,            bg: '#3B1212',             dot: false },
  verifying: { label: 'Vérification', color: COLORS.secondary,        bg: '#003740',             dot: true },
};

export function TagStatusBadge({ status }: TagStatusBadgeProps) {
  const config = STATUS_CONFIG[status];

  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      {config.dot && <View style={[styles.dot, { backgroundColor: config.color }]} />}
      <Text style={[styles.label, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
});
