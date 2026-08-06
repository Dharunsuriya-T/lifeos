import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Svg, { Circle, Rect, Path, Line } from 'react-native-svg';

import { useMobileSync } from './src/hooks/useMobileSync';
import { ThemeProvider, useTheme } from './src/hooks/ThemeContext';
import DashboardScreen from './src/screens/DashboardScreen';
import GoalsScreen from './src/screens/GoalsScreen';
import TasksScreen from './src/screens/TasksScreen';
import ReflectionsScreen from './src/screens/ReflectionsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import TimetableScreen from './src/screens/TimetableScreen';

// Stack details
import NoteEditorScreen from './src/screens/NoteEditorScreen';
import GoalWorkspaceScreen from './src/screens/GoalWorkspaceScreen';
import AnalyticsScreen from './src/screens/AnalyticsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function MainTabs({ sync, onLoginStateChange, navigation }: any) {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.surfaceBorder,
          height: 64,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerShown: false,
        tabBarIcon: ({ color, size }) => {
          if (route.name === 'Dashboard') {
            return (
              <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <Rect x="3" y="3" width="7" height="9" rx="1" />
                <Rect x="14" y="3" width="7" height="5" rx="1" />
                <Rect x="14" y="12" width="7" height="9" rx="1" />
                <Rect x="3" y="16" width="7" height="5" rx="1" />
              </Svg>
            );
          } else if (route.name === 'Goals') {
            return (
              <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <Circle cx="12" cy="12" r="10" />
                <Circle cx="12" cy="12" r="6" />
                <Circle cx="12" cy="12" r="2" />
              </Svg>
            );
          } else if (route.name === 'Tasks') {
            return (
              <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <Rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <Path d="m9 16 2 2 4-4" />
                <Line x1="3" y1="10" x2="21" y2="10" />
              </Svg>
            );
          } else if (route.name === 'Timetable') {
            return (
              <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <Rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <Path d="M12 14v4" />
                <Path d="M8 16h8" />
                <Line x1="16" y1="2" x2="16" y2="6" />
                <Line x1="8" y1="2" x2="8" y2="6" />
                <Line x1="3" y1="10" x2="21" y2="10" />
              </Svg>
            );
          } else if (route.name === 'Reflections') {
            return (
              <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <Path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
                <Path d="M6 6h10" />
                <Path d="M6 10h10" />
              </Svg>
            );
          }
          return null;
        },
      })}
    >
      <Tab.Screen name="Dashboard">
        {props => (
          <DashboardScreen
            {...props}
            sync={sync}
            navigation={navigation}
            onNavigate={(screen, params) => navigation.navigate(screen, params)}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Goals">
        {props => (
          <GoalsScreen
            {...props}
            sync={sync}
            navigation={navigation}
            onNavigate={(screen, params) => navigation.navigate(screen, params)}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Tasks">
        {props => <TasksScreen {...props} sync={sync} navigation={navigation} />}
      </Tab.Screen>
      <Tab.Screen name="Timetable">
        {props => (
          <TimetableScreen
            {...props}
            sync={sync}
            navigation={navigation}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Reflections">
        {props => (
          <ReflectionsScreen
            {...props}
            sync={sync}
            navigation={navigation}
            onNavigate={(screen, params) => navigation.navigate(screen, params)}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

import { getAccessToken } from './src/utils/auth';
import AuthScreen from './src/screens/AuthScreen';

function AppContent() {
  const sync = useMobileSync();
  const { theme, colors } = useTheme();
  const [userToken, setUserToken] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const checkAuthToken = async () => {
    const token = await getAccessToken();
    setUserToken(token);
    setCheckingAuth(false);
  };

  React.useEffect(() => {
    checkAuthToken();
  }, [sync.syncStatus]);

  const handleLoginSuccess = () => {
    checkAuthToken();
  };

  const handleLogoutSuccess = () => {
    setUserToken(null);
  };

  if (sync.isLoading || checkingAuth) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!userToken ? (
          <Stack.Screen name="Auth">
            {props => <AuthScreen {...props} onLoginSuccess={handleLoginSuccess} />}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="MainTabs">
              {props => (
                <MainTabs
                  {...props}
                  sync={sync}
                  onLoginStateChange={handleLoginSuccess}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="NoteEditor">
              {props => <NoteEditorScreen {...props} sync={sync} />}
            </Stack.Screen>
            <Stack.Screen name="GoalWorkspace">
              {props => <GoalWorkspaceScreen {...props} sync={sync} />}
            </Stack.Screen>
            <Stack.Screen name="Analytics">
              {props => <AnalyticsScreen {...props} sync={sync} />}
            </Stack.Screen>
            <Stack.Screen name="Settings">
              {props => (
                <SettingsScreen
                  {...props}
                  sync={sync}
                  onLoginStateChange={handleLogoutSuccess}
                />
              )}
            </Stack.Screen>
          </>
        )}
      </Stack.Navigator>
      <StatusBar style={theme === 'light' ? 'dark' : 'light'} />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
