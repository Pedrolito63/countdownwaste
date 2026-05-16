import React from 'react';
import { StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { HomeScreen } from '../screens/HomeScreen';
import { EncodeScreen } from '../screens/EncodeScreen';
import { BatchScreen } from '../screens/BatchScreen';
import { VerifyScreen } from '../screens/VerifyScreen';
import { HistoryScreen } from '../screens/HistoryScreen';
import { COLORS } from '../theme/theme';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, string> = {
            Home: 'home',
            Encode: 'tag-plus',
            Batch: 'tag-multiple',
            Verify: 'check-circle',
            History: 'history',
          };
          return <MaterialCommunityIcons name={icons[route.name] ?? 'circle'} size={size} color={color} />;
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 60,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11 },
        headerStyle: { backgroundColor: COLORS.surface },
        headerTintColor: COLORS.onSurface,
        headerShadowVisible: false,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Accueil', headerTitle: 'Trackt00 RFID' }} />
      <Tab.Screen name="Encode" component={EncodeScreen} options={{ title: 'Encoder', headerTitle: 'Encoder un produit' }} />
      <Tab.Screen name="Batch" component={BatchScreen} options={{ title: 'Lot', headerTitle: 'Mode batch' }} />
      <Tab.Screen name="Verify" component={VerifyScreen} options={{ title: 'Vérifier', headerTitle: 'Vérifier un tag' }} />
      <Tab.Screen name="History" component={HistoryScreen} options={{ title: 'Historique', headerTitle: 'Historique des encodages' }} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Main" component={TabNavigator} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
