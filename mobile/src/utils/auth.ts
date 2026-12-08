import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

GoogleSignin.configure({
  webClientId: '855484496450-kr1ole20afeh7sb6tahqjnvj76gge44n.apps.googleusercontent.com',
  offlineAccess: true,
});

const ACCESS_TOKEN_KEY = 'lifeos_access_token';
const REFRESH_TOKEN_KEY = 'lifeos_refresh_token';
const SERVER_URL_KEY = 'lifeos_server_url';

export const getAccessToken = async (): Promise<string | null> => {
  return await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
};

export const setAccessToken = async (token: string): Promise<void> => {
  await AsyncStorage.setItem(ACCESS_TOKEN_KEY, token);
};

export const getRefreshToken = async (): Promise<string | null> => {
  return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
};

export const setRefreshToken = async (token: string): Promise<void> => {
  await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
};

export const clearTokens = async (): Promise<void> => {
  await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
  await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
};

export const clearSessionAndUserData = async (): Promise<void> => {
  await clearTokens();
  
  // Revoke Google Sign-in session if signed in
  try {
    const signedIn = await (GoogleSignin as any).isSignedIn();
    if (signedIn) {
      await GoogleSignin.signOut();
    }
  } catch (e) {
    console.warn('Google Sign-in sign out error during logout', e);
  }

  const keysToRemove = [
    'lifeos_last_sync_time',
    'lifeos_goals',
    'lifeos_tasks',
    'lifeos_notes',
    'lifeos_journals',
    'lifeos_habits',
    'lifeos_habit_logs',
    'lifeos_roadmaps',
    'lifeos_roadmap_nodes',
    'lifeos_projects',
    'lifeos_project_milestones',
    'lifeos_learning_items',
    'lifeos_timetables',
    'lifeos_timetable_activities',
    'lifeos_weekly_schedules',
    'lifeos_timetable_overrides',
    'lifeos_google_access_token',
    'lifeos_google_token_expiry',
    'lifeos_custom_categories',
    'lifeos_notifications',
    'active_manual_timetable_id',
    'lifeos_timetable_assignments',
    'lifeos_deleted_entities',
    'lifeos_uuid_migration_v1'
  ];
  try {
    await AsyncStorage.multiRemove(keysToRemove);
  } catch (e) {
    console.error('Failed to clear session and user data', e);
  }
};

export const getServerUrl = async (): Promise<string> => {
  const url = await AsyncStorage.getItem(SERVER_URL_KEY);
  return url || 'https://lifeos-backend-xltl.onrender.com/api/v1';
};

export const setServerUrl = async (url: string): Promise<void> => {
  await AsyncStorage.setItem(SERVER_URL_KEY, url);
};
