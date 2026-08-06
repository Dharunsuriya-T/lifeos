import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Alert } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Habit, HabitLog } from '../types/lifeOs';
import { calculateHabitStreak } from '../utils/calculators';
import { useTheme } from '../hooks/ThemeContext';

interface Props {
  sync: any;
}

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function HabitsScreen({ sync }: Props) {
  const { habits, habitLogs, saveHabit, deleteEntity } = sync;
  const { colors } = useTheme();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<'DAILY' | 'WEEKLY'>('DAILY');

  // Get last 7 days strings in local time YYYY-MM-DD
  const getLast7Days = () => {
    const dates = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dayName = DAYS_OF_WEEK[d.getDay()];
      dates.push({
        dateStr: `${yyyy}-${mm}-${dd}`,
        dayName,
        dayNum: d.getDate(),
      });
    }
    return dates;
  };

  const last7Days = getLast7Days();

  const handleOpenAdd = () => {
    setEditingHabit(null);
    setTitle('');
    setDescription('');
    setFrequency('DAILY');
    setModalVisible(true);
  };

  const handleOpenEdit = (habit: Habit) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setDescription(habit.description || '');
    setFrequency(habit.frequency || 'DAILY');
    setModalVisible(true);
  };

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a habit title.');
      return;
    }

    const habitData: Habit = {
      id: editingHabit?.id || 'habit_' + Math.random().toString(36).substr(2, 9),
      title: title.trim(),
      description: description.trim(),
      frequency,
      streak: editingHabit?.streak || 0,
      createdAt: editingHabit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveHabit(habitData);
    setModalVisible(false);
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Habit', 'Are you sure you want to delete this habit and all its logs?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteEntity('habits', id),
      },
    ]);
  };

  const handleToggleDay = (habitId: string, dateStr: string) => {
    const existingLog = habitLogs.find(
      (log: HabitLog) => log.habitId === habitId && log.completedDate === dateStr
    );

    const logData: HabitLog = {
      id: existingLog?.id || 'log_' + Math.random().toString(36).substr(2, 9),
      habitId,
      completedDate: dateStr,
      isCompleted: existingLog ? !existingLog.isCompleted : true,
      createdAt: existingLog?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const logsToSave = [logData];
    const targetHabit = habits.find((h: Habit) => h.id === habitId);
    
    if (targetHabit) {
      const otherLogs = habitLogs.filter(
        (l: HabitLog) => !(l.habitId === habitId && l.completedDate === dateStr)
      );
      const simulatedLogs = [...otherLogs, logData];
      const newStreak = calculateHabitStreak(habitId, simulatedLogs);
      
      saveHabit({
        ...targetHabit,
        streak: newStreak,
        updatedAt: new Date().toISOString(),
      }, logsToSave);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.surfaceBorder }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>Daily Habits</Text>
          <Text style={[styles.subtext, { color: colors.textMuted }]}>Build consistency through execution.</Text>
        </View>
        <TouchableOpacity style={[styles.addButton, { backgroundColor: colors.primary }]} onPress={handleOpenAdd}>
          <Text style={styles.addButtonText}>+ New</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {habits.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>No habits defined yet.</Text>
            <TouchableOpacity style={[styles.createBtn, { borderColor: colors.primary }]} onPress={handleOpenAdd}>
              <Text style={[styles.createBtnText, { color: colors.primary }]}>Create first habit</Text>
            </TouchableOpacity>
          </View>
        ) : (
          habits.map((habit: Habit) => {
            const currentStreak = calculateHabitStreak(habit.id, habitLogs);
            return (
              <View key={habit.id} style={[styles.habitCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                <View style={styles.habitHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.habitTitle, { color: colors.text }]}>{habit.title}</Text>
                    {habit.description ? (
                      <Text style={[styles.habitDesc, { color: colors.textMuted }]}>{habit.description}</Text>
                    ) : null}
                  </View>
                  <View style={[styles.streakBadge, { backgroundColor: colors.warning + '15', borderColor: colors.warning + '30' }]}>
                    <Text style={[styles.streakText, { color: colors.warning }]}>Streak: {currentStreak}d</Text>
                  </View>
                </View>

                {/* Week Row */}
                <View style={[styles.weekRow, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                  {last7Days.map((day) => {
                    const isCompleted = habitLogs.some(
                      (log: HabitLog) =>
                        log.habitId === habit.id &&
                        log.completedDate === day.dateStr &&
                        log.isCompleted
                    );
                    const isToday = day.dateStr === new Date().toISOString().split('T')[0];

                    return (
                      <TouchableOpacity
                        key={day.dateStr}
                        style={styles.dayCol}
                        onPress={() => handleToggleDay(habit.id, day.dateStr)}
                      >
                        <Text style={[styles.dayName, { color: colors.textMuted }, isToday && { color: colors.primary }]}>
                          {day.dayName}
                        </Text>
                        <View
                          style={[
                            styles.checkboxCircle,
                            { backgroundColor: colors.surface, borderColor: colors.surfaceBorder },
                            isCompleted && { backgroundColor: colors.success, borderColor: colors.success },
                            isToday && { borderColor: colors.primary },
                          ]}
                        >
                          {isCompleted ? (
                            <Svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                              <Path d="M20 6 9 17l-5-5" />
                            </Svg>
                          ) : null}
                        </View>
                        <Text style={[styles.dayNum, { color: colors.textMuted }]}>{day.dayNum}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Footer Edit/Delete actions */}
                <View style={[styles.cardActions, { borderTopColor: colors.surfaceBorder }]}>
                  <TouchableOpacity onPress={() => handleOpenEdit(habit)} style={styles.actionBtn}>
                    <Text style={[styles.actionText, { color: colors.textMuted }]}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(habit.id)} style={styles.actionBtn}>
                    <Text style={[styles.actionText, { color: colors.danger }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Habit Creation/Edition Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{editingHabit ? 'Edit Habit' : 'New Habit'}</Text>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Habit Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text }]}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Read for 30 minutes"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Description</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder, color: colors.text, height: 60 }]}
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
                placeholder="Details or intentions..."
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Frequency</Text>
              <View style={styles.pickerRow}>
                {(['DAILY', 'WEEKLY'] as const).map((freq) => (
                  <TouchableOpacity
                    key={freq}
                    style={[
                      styles.pickerBtn, 
                      { backgroundColor: colors.bg, borderColor: colors.surfaceBorder },
                      frequency === freq && { backgroundColor: colors.primary, borderColor: colors.primary }
                    ]}
                    onPress={() => setFrequency(freq)}
                  >
                    <Text style={[
                      styles.pickerBtnText, 
                      { color: colors.textMuted },
                      frequency === freq && { color: '#ffffff' }
                    ]}>
                      {freq === 'DAILY' ? 'Daily' : 'Weekly'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  subtext: {
    fontSize: 12,
    marginTop: 2,
  },
  addButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 16,
  },
  emptyText: {
    fontSize: 16,
  },
  createBtn: {
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  createBtnText: {
    fontWeight: 'bold',
  },
  habitCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  habitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  habitTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  habitDesc: {
    fontSize: 12,
    marginTop: 4,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  streakText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  dayCol: {
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  dayName: {
    fontSize: 9.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  checkboxCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayNum: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 12,
  },
  actionBtn: {
    paddingHorizontal: 4,
  },
  actionText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 13, 22, 0.75)',
  },
  modalContent: {
    width: '90%',
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    gap: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  formGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pickerBtn: {
    flex: 1,
    height: 36,
    borderWidth: 1,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 12,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  cancelBtnText: {
    fontWeight: '600',
  },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  saveBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
});
