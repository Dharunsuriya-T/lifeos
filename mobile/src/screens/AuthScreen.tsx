import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  ScrollView,
  Alert
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../hooks/ThemeContext';
import { setAccessToken, setRefreshToken, getServerUrl } from '../utils/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import axios from 'axios';

interface Props {
  onLoginSuccess: () => void;
}

export default function AuthScreen({ onLoginSuccess }: Props) {
  const { colors } = useTheme();

  // Screen modes: 'LOGIN' | 'REGISTER'
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');

  // Input states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Pre-warm backend on mount
  useEffect(() => {
    const prewarm = async () => {
      try {
        const serverUrl = await getServerUrl();
        axios.get(`${serverUrl}/health`).catch(() => {});
      } catch (err) {
        console.warn('Failed to pre-warm backend', err);
      }
    };
    prewarm();
  }, []);

  const toggleMode = () => {
    setMode(prev => prev === 'LOGIN' ? 'REGISTER' : 'LOGIN');
    setErrorMessage(null);
  };

  const handleStandardAuth = async () => {
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please fill in all fields.');
      return;
    }
    if (mode === 'REGISTER' && !name.trim()) {
      setErrorMessage('Please enter your name.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const serverUrl = await getServerUrl();
      if (mode === 'LOGIN') {
        const response = await axios.post(`${serverUrl}/auth/login`, {
          email: email.trim(),
          password,
        });
        if (response.data?.accessToken && response.data?.refreshToken) {
          await setAccessToken(response.data.accessToken);
          await setRefreshToken(response.data.refreshToken);
          onLoginSuccess();
        } else {
          setErrorMessage('Authentication response is missing tokens.');
        }
      } else {
        const parts = name.trim().split(/\s+/);
        const firstName = parts[0] || name.trim();
        const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
        await axios.post(`${serverUrl}/auth/register`, {
          email: email.trim(),
          password,
          firstName,
          lastName,
        });
        const loginRes = await axios.post(`${serverUrl}/auth/login`, {
          email: email.trim(),
          password,
        });
        if (loginRes.data?.accessToken && loginRes.data?.refreshToken) {
          await setAccessToken(loginRes.data.accessToken);
          await setRefreshToken(loginRes.data.refreshToken);
          onLoginSuccess();
        } else {
          setErrorMessage('Registration succeeded, please sign in.');
          setMode('LOGIN');
        }
      }
    } catch (err: any) {
      console.error(err);
      const msg = err.response?.data?.message || 'Connection failed. Please check your credentials or server URL.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await GoogleSignin.hasPlayServices();
      const userInfo = (await GoogleSignin.signIn()) as any;
      
      // Support both new structure (userInfo.data.idToken) and legacy (userInfo.idToken)
      const idToken = userInfo.data?.idToken || userInfo.idToken;
      if (!idToken) {
        throw new Error('Google Sign-In returned no ID Token.');
      }
      
      const serverUrl = await getServerUrl();
      const response = await axios.post(`${serverUrl}/auth/google`, { idToken });
      
      if (response.data?.accessToken) {
        await setAccessToken(response.data.accessToken);
        if (response.data.refreshToken) {
          await setRefreshToken(response.data.refreshToken);
        }
        onLoginSuccess();
      } else {
        setErrorMessage('Authentication response is missing access token.');
      }
    } catch (error: any) {
      console.warn('Google sign-in error:', error);
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        setErrorMessage('Sign in cancelled by user.');
      } else if (error.code === statusCodes.IN_PROGRESS) {
        setErrorMessage('Google Sign-in already in progress.');
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        setErrorMessage('Google Play services not available.');
      } else {
        const msg = error.response?.data?.message || error.message || 'Google sign-in failed.';
        setErrorMessage(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestOfflineMode = async () => {
    Alert.alert(
      'Guest Mode',
      'Would you like to continue in Offline Guest mode? Data will only save locally on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue Offline',
          onPress: async () => {
            await setAccessToken('guest_local_token');
            onLoginSuccess();
          }
        }
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        {/* Brand Header */}
        <View style={styles.brandContainer}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logo}
          />
          <Text style={[styles.brandTitle, { color: colors.text }]}>Crow</Text>
          <Text style={[styles.brandTagline, { color: colors.textMuted }]}>
            Where life's chaos becomes clarity.
          </Text>
        </View>

        {/* Card Forms */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            {mode === 'LOGIN' ? 'Welcome Back' : 'Create Account'}
          </Text>

          {errorMessage && (
            <View style={[styles.errorBox, { backgroundColor: colors.danger + '10', borderColor: colors.danger + '30' }]}>
              <Text style={[styles.errorText, { color: colors.danger }]}>{errorMessage}</Text>
            </View>
          )}

          {mode === 'REGISTER' && (
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                placeholder="Your Name"
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Email Address</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
              placeholder="name@domain.com"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Password</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {isLoading ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 16 }} />
          ) : (
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary }]}
              onPress={handleStandardAuth}
            >
              <Text style={styles.submitBtnText}>
                {mode === 'LOGIN' ? 'Sign In' : 'Sign Up'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.toggleBtn} onPress={toggleMode}>
            <Text style={[styles.toggleBtnText, { color: colors.primary }]}>
              {mode === 'LOGIN' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Separator Divider */}
        <View style={styles.dividerRow}>
          <View style={[styles.dividerLine, { backgroundColor: colors.surfaceBorder }]} />
          <Text style={[styles.dividerText, { color: colors.textMuted }]}>OR</Text>
          <View style={[styles.dividerLine, { backgroundColor: colors.surfaceBorder }]} />
        </View>

        {/* OAuth Buttons */}
        <TouchableOpacity
          style={[styles.googleBtn, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
          onPress={handleGoogleAuth}
        >
          <Svg width="18" height="18" viewBox="0 0 24 24" style={{ marginRight: 10 }}>
            <Path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <Path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <Path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              fill="#FBBC05"
            />
            <Path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              fill="#EA4335"
            />
          </Svg>
          <Text style={[styles.googleBtnText, { color: colors.text }]}>Sign In with Google</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.guestBtn} onPress={handleGuestOfflineMode}>
          <Text style={[styles.guestBtnText, { color: colors.textMuted }]}>Continue Offline as Guest</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  content: {
    alignItems: 'center',
    width: '100%',
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 18,
    marginBottom: 12,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandTagline: {
    fontSize: 13,
    marginTop: 4,
    fontWeight: '500',
    textAlign: 'center',
  },
  card: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  errorBox: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 14,
    width: '100%',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  submitBtn: {
    height: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  toggleBtn: {
    marginTop: 14,
    alignItems: 'center',
  },
  toggleBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
    width: '100%',
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 12,
    fontWeight: '700',
  },
  googleBtn: {
    flexDirection: 'row',
    width: '100%',
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  guestBtn: {
    marginTop: 20,
    paddingVertical: 8,
  },
  guestBtnText: {
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
