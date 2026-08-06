import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ThemeMode = 'light' | 'dark';

export interface ColorPalette {
  bg: string;
  surface: string;
  surfaceBorder: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryLight: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
}

const lightPalette: ColorPalette = {
  bg: '#f8fafc',
  surface: '#ffffff',
  surfaceBorder: '#e2e8f0',
  text: '#0f172a',
  textMuted: '#64748b',
  primary: '#4f46e5',
  primaryLight: 'rgba(79, 70, 229, 0.08)',
  accent: '#0891b2',
  success: '#059669',
  warning: '#d97706',
  danger: '#dc2626',
};

const darkPalette: ColorPalette = {
  bg: '#090d16',
  surface: '#131b2d',
  surfaceBorder: '#1e293b',
  text: '#f8fafc',
  textMuted: '#94a3b8',
  primary: '#6366f1',
  primaryLight: 'rgba(99, 102, 241, 0.15)',
  accent: '#06b6d4',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
};

interface ThemeContextProps {
  themePreference: ThemePreference;
  theme: ThemeMode;
  colors: ColorPalette;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme(); // 'light' or 'dark'
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [theme, setTheme] = useState<ThemeMode>('dark'); // Fallback default

  useEffect(() => {
    const loadPreference = async () => {
      try {
        const storedPref = await AsyncStorage.getItem('lifeos_theme_preference');
        if (storedPref) {
          setThemePreferenceState(storedPref as ThemePreference);
        }
      } catch (e) {
        console.error('Failed to load theme preference', e);
      }
    };
    loadPreference();
  }, []);

  useEffect(() => {
    if (themePreference === 'system') {
      setTheme(systemScheme === 'light' ? 'light' : 'dark');
    } else {
      setTheme(themePreference);
    }
  }, [themePreference, systemScheme]);

  const setThemePreference = async (pref: ThemePreference) => {
    try {
      setThemePreferenceState(pref);
      await AsyncStorage.setItem('lifeos_theme_preference', pref);
    } catch (e) {
      console.error('Failed to save theme preference', e);
    }
  };

  const colors = theme === 'light' ? lightPalette : darkPalette;

  return (
    <ThemeContext.Provider value={{ themePreference, theme, colors, setThemePreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
