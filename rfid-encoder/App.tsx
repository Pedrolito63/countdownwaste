import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppNavigator } from './src/navigation/AppNavigator';
import { DatabaseService } from './src/services/DatabaseService';
import { trackt00Theme, COLORS } from './src/theme/theme';

export default function App() {
  useEffect(() => {
    DatabaseService.init().catch(e => console.error('[App] DB init failed:', e));
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PaperProvider theme={trackt00Theme}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.surface} />
        <AppNavigator />
      </PaperProvider>
    </GestureHandlerRootView>
  );
}
