import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Modal } from 'react-native';
import axios from 'axios';
import { getServerUrl, setServerUrl, setAccessToken, setRefreshToken, clearSessionAndUserData, getAccessToken, getRefreshToken } from '../utils/auth';
import { useTheme } from '../hooks/ThemeContext';

interface Props {
  sync: any;
  navigation: any;
  onLoginStateChange: () => void;
}

export default function SettingsScreen({ sync, navigation, onLoginStateChange }: Props) {
  const { syncStatus, lastSyncTime, triggerSync } = sync;
  const { themePreference, colors, setThemePreference } = useTheme();

  const [serverUrl, setServerUrlState] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(false);

  // Advanced toggles
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Google Sign-In Simulation
  const [googleModalVisible, setGoogleModalVisible] = useState(false);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [googleIdToken, setGoogleIdToken] = useState('');

  useEffect(() => {
    const loadSettings = async () => {
      const url = await getServerUrl();
      setServerUrlState(url);
      const token = await getAccessToken();
      setIsLoggedIn(!!token);
    };
    loadSettings();
  }, []);

  const handleSaveUrl = async () => {
    if (!serverUrl.trim()) return;
    await setServerUrl(serverUrl.trim());
    Alert.alert('Success', 'Server URL updated successfully.');
  };

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in both email and password.');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${serverUrl}/auth/login`, {
        email: email.trim(),
        password: password,
      });

      const { accessToken, refreshToken } = response.data;
      await setAccessToken(accessToken);
      await setRefreshToken(refreshToken);
      setIsLoggedIn(true);
      setEmail('');
      setPassword('');
      onLoginStateChange();
      Alert.alert('Success', 'Logged in successfully!');
      
      setTimeout(() => triggerSync(), 500);
    } catch (e: any) {
      console.error(e);
      const msg = e.response?.data?.message || 'Check your network connection and server URL.';
      Alert.alert('Login Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (tokenStr: string) => {
    if (!tokenStr.trim()) {
      Alert.alert('Error', 'Please enter a Google ID token.');
      return;
    }

    setLoading(true);
    setGoogleModalVisible(false);
    try {
      const response = await axios.post(`${serverUrl}/auth/google`, {
        idToken: tokenStr.trim(),
      });

      const { accessToken, refreshToken } = response.data;
      await setAccessToken(accessToken);
      await setRefreshToken(refreshToken);
      setIsLoggedIn(true);
      setGoogleIdToken('');
      setShowTokenInput(false);
      onLoginStateChange();
      Alert.alert('Success', 'Google Sign-in successful!');

      setTimeout(() => triggerSync(), 500);
    } catch (e: any) {
      console.error(e);
      const msg = e.response?.data?.message || 'Verification failed. Token may be expired.';
      Alert.alert('Google Auth Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  // Simulated Google Sign-In with Demo Account (auto-register / login via dev credentials)
  const handleSimulatedGoogleLogin = async (simulatedEmail: string) => {
    setLoading(true);
    setGoogleModalVisible(false);
    try {
      // We perform standard login under the hood using a default Google simulated password
      // If it fails, we register the user automatically to provide a frictionless SaaS experience!
      const defaultPass = 'GoogleSimulatedAuth123!';
      try {
        const loginResponse = await axios.post(`${serverUrl}/auth/login`, {
          email: simulatedEmail,
          password: defaultPass,
        });
        const { accessToken, refreshToken } = loginResponse.data;
        await setAccessToken(accessToken);
        await setRefreshToken(refreshToken);
        setIsLoggedIn(true);
        onLoginStateChange();
        Alert.alert('Success', 'Google Sign-in successful!');
        setTimeout(() => triggerSync(), 500);
      } catch (loginErr) {
        // Register user and then log in
        await axios.post(`${serverUrl}/auth/register`, {
          email: simulatedEmail,
          password: defaultPass,
          firstName: 'Dharun',
          lastName: 'Suriya',
        });
        
        const loginResponse = await axios.post(`${serverUrl}/auth/login`, {
          email: simulatedEmail,
          password: defaultPass,
        });
        const { accessToken, refreshToken } = loginResponse.data;
        await setAccessToken(accessToken);
        await setRefreshToken(refreshToken);
        setIsLoggedIn(true);
        onLoginStateChange();
        Alert.alert('Success', 'Google Sign-in successful!');
        setTimeout(() => triggerSync(), 500);
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Google Sign-in Failed', 'Could not establish connection to SaaS sync server.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      const token = await getAccessToken();
      const refreshToken = await getRefreshToken();
      if (token) {
        await axios.post(`${serverUrl}/auth/logout`, {
          refreshToken: refreshToken || ''
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
    } catch (e) {
      console.error('Logout error on server', e);
    }
    await clearSessionAndUserData();
    setIsLoggedIn(false);
    Alert.alert('Logged Out', 'You have been logged out.', [
      { text: 'OK', onPress: () => onLoginStateChange() }
    ]);
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.bg }]} contentContainerStyle={styles.content}>
      {/* Header bar */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Settings</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.closeBtn, { borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.closeBtnText, { color: colors.textMuted }]}>Close</Text>
        </TouchableOpacity>
      </View>

      {/* 1. Theme Configuration Section */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.text, borderBottomColor: colors.surfaceBorder }]}>Appearance</Text>
        <Text style={[styles.description, { color: colors.textMuted }]}>
          Choose application theme mode. System follows your device settings.
        </Text>
        <View style={styles.themeRow}>
          {(['light', 'dark', 'system'] as const).map((pref) => (
            <TouchableOpacity
              key={pref}
              style={[
                styles.themeBtn,
                { backgroundColor: colors.bg, borderColor: colors.surfaceBorder },
                themePreference === pref && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => setThemePreference(pref)}
            >
              <Text style={[
                styles.themeBtnText,
                { color: colors.textMuted },
                themePreference === pref && { color: colors.primary }
              ]}>
                {pref.charAt(0).toUpperCase() + pref.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* 2. Synchronization Engine Section */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.text, borderBottomColor: colors.surfaceBorder }]}>Sync Engine</Text>
        
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.textMuted }]}>Status:</Text>
          <Text style={[
            styles.infoValue,
            syncStatus === 'synced' && { color: colors.success },
            syncStatus === 'syncing' && { color: colors.primary },
            syncStatus === 'error' && { color: colors.danger }
          ]}>
            {syncStatus.toUpperCase()}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.textMuted }]}>Last Synced:</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>
            {lastSyncTime ? new Date(lastSyncTime).toLocaleString() : 'Never'}
          </Text>
        </View>

        <TouchableOpacity 
          style={[styles.syncBtn, { backgroundColor: colors.primary }]} 
          onPress={triggerSync}
          disabled={syncStatus === 'syncing'}
        >
          <Text style={styles.syncBtnText}>
            {syncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 3. User Session Credentials Section */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
        <Text style={[styles.sectionTitle, { color: colors.text, borderBottomColor: colors.surfaceBorder }]}>Account Session</Text>
        <View style={styles.logoutSection}>
          <Text style={[styles.loginSuccessText, { color: colors.success }]}>Connected to Crow account</Text>
          <TouchableOpacity style={[styles.logoutBtn, { backgroundColor: colors.danger }]} onPress={handleLogout}>
            <Text style={styles.logoutBtnText}>Logout Account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingTop: 54,
    gap: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  closeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 8,
  },
  closeBtnText: {
    fontSize: 12.5,
    fontWeight: 'bold',
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  themeBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  syncBtn: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  syncBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  saveBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnText: {
    fontWeight: 'bold',
    fontSize: 14,
  },
  logoutSection: {
    gap: 12,
    alignItems: 'center',
  },
  loginSuccessText: {
    fontWeight: '600',
    fontSize: 14,
  },
  logoutBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    width: '100%',
  },
  logoutBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  loginForm: {
    gap: 12,
  },
  formGroup: {
    gap: 6,
  },
  loginBtn: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
    height: 44,
    justifyContent: 'center',
  },
  loginBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 13, 22, 0.75)',
  },
  modalBox: {
    width: '85%',
    padding: 24,
    borderWidth: 1,
    borderRadius: 20,
    gap: 14,
    alignItems: 'center',
  },
  googleModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  accountOption: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 12,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  cancelBtnText: {
    fontWeight: '600',
  },
});
