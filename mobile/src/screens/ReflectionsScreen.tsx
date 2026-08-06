import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Image } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import HabitsScreen from './HabitsScreen';
import JournalScreen from './JournalScreen';
import NotesScreen from './NotesScreen';
import { useTheme } from '../hooks/ThemeContext';

interface Props {
  sync: any;
  navigation: any;
  onNavigate: (screen: string, params?: any) => void;
  route?: any;
}

type SubTab = 'HABITS' | 'JOURNAL' | 'NOTES';

export default function ReflectionsScreen({ sync, navigation, onNavigate, route }: Props) {
  const { colors } = useTheme();

  // Read subTab parameter from route navigate arguments dynamically
  const initialTab = route?.params?.subTab || 'HABITS';
  const [activeTab, setActiveTab] = useState<SubTab>(initialTab);

  useEffect(() => {
    if (route?.params?.subTab) {
      setActiveTab(route.params.subTab);
    }
  }, [route?.params?.subTab]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Top Segmented Tabs & Branding Header */}
      <View style={[styles.tabBar, { backgroundColor: colors.surface, borderBottomColor: colors.surfaceBorder }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, width: '100%', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Image
              source={require('../../assets/logo.png')}
              style={{ width: 22, height: 22, borderRadius: 5 }}
            />
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>Crow Reflections</Text>
          </View>

        </View>

        <View style={{ flexDirection: 'row', gap: 6, width: '100%' }}>
          {(['HABITS', 'JOURNAL', 'NOTES'] as SubTab[]).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[
                styles.tabBtn,
                { backgroundColor: colors.bg, borderColor: colors.surfaceBorder },
                activeTab === tab && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
              ]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[
                styles.tabText,
                { color: colors.textMuted },
                activeTab === tab && { color: colors.primary }
              ]}>
                {tab === 'HABITS' ? 'Habits' : tab === 'JOURNAL' ? 'Journal' : 'Notes'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Renders Active Sub-Screen */}
      <View style={styles.screenContainer}>
        {activeTab === 'HABITS' && <HabitsScreen sync={sync} />}
        {activeTab === 'JOURNAL' && <JournalScreen sync={sync} />}
        {activeTab === 'NOTES' && <NotesScreen sync={sync} onNavigate={onNavigate} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'column',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    paddingTop: 46, // Extra safe area margin
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  tabText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  screenContainer: {
    flex: 1,
  },
});
