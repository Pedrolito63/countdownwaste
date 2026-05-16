import { MD3DarkTheme } from 'react-native-paper';

export const COLORS = {
  background: '#0D1117',
  surface: '#161B22',
  surfaceVariant: '#21262D',
  primary: '#4CAF50',
  primaryContainer: '#1B5E20',
  secondary: '#00BCD4',
  error: '#F44336',
  warning: '#FF9800',
  success: '#4CAF50',
  onBackground: '#E6EDF3',
  onSurface: '#C9D1D9',
  onSurfaceVariant: '#8B949E',
  border: '#30363D',
  monospace: '#79C0FF',
};

export const trackt00Theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: COLORS.primary,
    primaryContainer: COLORS.primaryContainer,
    secondary: COLORS.secondary,
    background: COLORS.background,
    surface: COLORS.surface,
    surfaceVariant: COLORS.surfaceVariant,
    error: COLORS.error,
    onBackground: COLORS.onBackground,
    onSurface: COLORS.onSurface,
    onSurfaceVariant: COLORS.onSurfaceVariant,
    outline: COLORS.border,
  },
};
