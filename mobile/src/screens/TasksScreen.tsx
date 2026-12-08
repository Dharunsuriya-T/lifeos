import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Switch } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Task, Goal } from '../types/lifeOs';
import { useTheme } from '../hooks/ThemeContext';
import { generateUuid } from '../utils/uuid';
import { toIsoTimestamp } from '../utils/dateUtils';

interface Props {
  sync: any;
  navigation: any;
}

const PRIORITIES: Array<Task['priority']> = ['LOW', 'MEDIUM', 'HIGH'];

export default function TasksScreen({ sync, navigation }: Props) {
  const { tasks, goals, saveTask, deleteEntity } = sync;

  const [activeTab, setActiveTab] = useState<Task['status']>('TODO');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Task['priority']>('MEDIUM');
  const [goalId, setGoalId] = useState<string>('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('12:00');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrencePattern, setRecurrencePattern] = useState('DAILY');
  const [estimatedTime, setEstimatedTime] = useState('0');
  const [actualTime, setActualTime] = useState('0');
  const [lifeArea, setLifeArea] = useState('Personal Development');
  const [status, setStatus] = useState<Task['status']>('TODO');
  const [advancedModalVisible, setAdvancedModalVisible] = useState(false);

  const handleOpenAdd = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setPriority('MEDIUM');
    setGoalId('');
    setDueDate('');
    setDueTime('12:00');
    setIsRecurring(false);
    setRecurrencePattern('DAILY');
    setEstimatedTime('0');
    setActualTime('0');
    setLifeArea('Personal Development');
    setStatus('TODO');
    setModalVisible(true);
  };

  const handleOpenEdit = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setPriority(task.priority || 'MEDIUM');
    setGoalId(task.goalId || '');
    setDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
    setDueTime(task.dueDate && task.dueDate.split('T').length > 1 ? task.dueDate.split('T')[1].slice(0, 5) : '12:00');
    setIsRecurring(task.isRecurring || false);
    setRecurrencePattern(task.recurrencePattern || 'DAILY');
    setEstimatedTime(String(task.estimatedTime || 0));
    setActualTime(String(task.actualTime || 0));
    setLifeArea(task.lifeArea || 'Personal Development');
    setStatus(task.status || 'TODO');
    setModalVisible(true);
  };

  const handleSave = () => {
    if (!title.trim()) return;

    const taskData: Task = {
      id: editingTask?.id || generateUuid(),
      title: title.trim(),
      description: description.trim(),
      priority,
      status: status || 'TODO',
      dueDate: dueDate ? toIsoTimestamp(`${dueDate}T${dueTime || '12:00'}:00`) : undefined,
      isRecurring,
      recurrencePattern: isRecurring ? recurrencePattern : undefined,
      estimatedTime: parseInt(estimatedTime, 10) || 0,
      actualTime: parseInt(actualTime, 10) || 0,
      lifeArea: lifeArea || 'Personal Development',
      goalId: goalId || undefined,
      createdAt: editingTask?.createdAt,
      updatedAt: new Date().toISOString(),
    };

    saveTask(taskData);
    setModalVisible(false);
  };

  const toggleTaskStatus = (task: Task) => {
    saveTask({
      ...task,
      status: task.status === 'DONE' ? 'TODO' : 'DONE',
      updatedAt: new Date().toISOString(),
    });
  };

  const cycleStatus = (task: Task) => {
    let nextStatus: Task['status'] = 'TODO';
    if (task.status === 'TODO') nextStatus = 'IN_PROGRESS';
    else if (task.status === 'IN_PROGRESS') nextStatus = 'DONE';
    
    saveTask({
      ...task,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const filteredTasks = tasks.filter((t: Task) => t.status === activeTab);

  const getPriorityColor = (p: Task['priority']) => {
    if (p === 'HIGH') return '#ef4444';
    if (p === 'MEDIUM') return '#f59e0b';
    return '#10b981';
  };

  const { colors } = useTheme();
  const styles = getStyles(colors);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.surfaceBorder }]}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Tasks System</Text>
          <Text style={[styles.subtext, { color: colors.textMuted }]}>Organize your personal action list.</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TouchableOpacity style={[styles.addButton, { backgroundColor: colors.primary }]} onPress={handleOpenAdd}>
            <Text style={styles.addButtonText}>+ New</Text>
          </TouchableOpacity>

        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        {(['TODO', 'IN_PROGRESS', 'DONE'] as Task['status'][]).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.replace('_', ' ')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {filteredTasks.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No tasks in this column.</Text>
          </View>
        ) : (
          filteredTasks.map((task: Task) => {
            const goal = goals.find((g: Goal) => g.id === task.goalId);
            return (
              <View key={task.id} style={styles.taskCard}>
                <View style={styles.taskHeader}>
                  <TouchableOpacity onPress={() => toggleTaskStatus(task)} style={styles.checkbox}>
                    <View style={task.status === 'DONE' ? styles.checkboxChecked : styles.checkboxUnchecked} />
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.taskTitle, task.status === 'DONE' && styles.taskTitleDone]}>
                      {task.title}
                    </Text>
                    {task.description ? <Text style={styles.taskDesc}>{task.description}</Text> : null}
                    {task.dueDate ? (
                      <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                        Due: {new Date(task.dueDate).toLocaleDateString()}
                      </Text>
                    ) : null}
                  </View>
                  <TouchableOpacity 
                    style={[styles.cycleBtn, { borderColor: getPriorityColor(task.priority) }]}
                    onPress={() => cycleStatus(task)}
                  >
                    <Text style={[styles.cycleBtnText, { color: getPriorityColor(task.priority) }]}>
                      {task.status === 'TODO' ? 'Start' : task.status === 'IN_PROGRESS' ? 'Complete' : 'Reopen'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {goal || task.priority ? (
                  <View style={styles.cardFooter}>
                    {goal ? <Text style={styles.goalTag}>{goal.title}</Text> : null}
                    <Text style={[styles.priorityTag, { color: getPriorityColor(task.priority) }]}>
                      {task.priority}
                    </Text>
                    <View style={{ flexGrow: 1 }} />
                    <TouchableOpacity onPress={() => handleOpenEdit(task)} style={styles.footerAction}>
                      <Text style={styles.actionText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteEntity('tasks', task.id)} style={styles.footerAction}>
                      <Text style={[styles.actionText, { color: '#ef4444' }]}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Basic Task Details Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{editingTask ? 'Edit Task' : 'New Task'}</Text>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Task Title</Text>
              <TextInput
                style={[styles.input, { borderColor: colors.surfaceBorder, color: colors.text }]}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Write project specifications"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Due Date (YYYY-MM-DD)</Text>
              <TextInput
                style={[styles.input, { borderColor: colors.surfaceBorder, color: colors.text }]}
                value={dueDate}
                onChangeText={setDueDate}
                placeholder="e.g. 2026-08-15"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Priority</Text>
              <View style={styles.pickerRow}>
                {PRIORITIES.map(p => (
                  <TouchableOpacity
                    key={p}
                    style={[styles.pickerBtn, priority === p && styles.pickerBtnActive]}
                    onPress={() => setPriority(p)}
                  >
                    <Text style={[styles.pickerBtnText, priority === p && styles.pickerBtnTextActive]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <TouchableOpacity 
              style={{ paddingVertical: 12, alignItems: 'center', marginVertical: 8, borderWidth: 1, borderColor: colors.primary, borderRadius: 8 }} 
              onPress={() => setAdvancedModalVisible(true)}
            >
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13.5 }}>Advanced Settings</Text>
            </TouchableOpacity>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save Task</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Advanced Settings Bottom Sheet Modal */}
      <Modal visible={advancedModalVisible} transparent animationType="slide" onRequestClose={() => setAdvancedModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>Advanced Settings</Text>
            
            <ScrollView contentContainerStyle={{ gap: 16 }} nestedScrollEnabled>
              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.text }]}>Description</Text>
                <TextInput
                  style={[styles.input, { height: 60, color: colors.text }]}
                  multiline
                  numberOfLines={3}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Details about the task..."
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.text }]}>Status</Text>
                <View style={styles.pickerRow}>
                  {(['TODO', 'IN_PROGRESS', 'DONE'] as Task['status'][]).map(s => (
                    <TouchableOpacity
                      key={s}
                      style={[styles.pickerBtn, status === s && styles.pickerBtnActive]}
                      onPress={() => setStatus(s)}
                    >
                      <Text style={[styles.pickerBtnText, status === s && styles.pickerBtnTextActive]}>
                        {s.replace('_', ' ')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.text }]}>Life Area / Category</Text>
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  value={lifeArea}
                  onChangeText={setLifeArea}
                  placeholder="e.g. Work, Health, Personal"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.text }]}>Estimated Time (minutes)</Text>
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  keyboardType="numeric"
                  value={estimatedTime}
                  onChangeText={setEstimatedTime}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.text }]}>Actual Time Spent (minutes)</Text>
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  keyboardType="numeric"
                  value={actualTime}
                  onChangeText={setActualTime}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View style={[styles.formGroup, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 }]}>
                <Text style={[styles.label, { color: colors.text, marginBottom: 0 }]}>Recurring Task</Text>
                <Switch
                  value={isRecurring}
                  onValueChange={setIsRecurring}
                  trackColor={{ false: colors.surfaceBorder, true: colors.primary }}
                  thumbColor={isRecurring ? colors.accent : colors.textMuted}
                />
              </View>

              {isRecurring && (
                <View style={styles.formGroup}>
                  <Text style={[styles.label, { color: colors.text }]}>Recurrence Pattern</Text>
                  <View style={styles.pickerRow}>
                    {['DAILY', 'WEEKLY', 'MONTHLY'].map(pat => (
                      <TouchableOpacity
                        key={pat}
                        style={[styles.pickerBtn, recurrencePattern === pat && styles.pickerBtnActive]}
                        onPress={() => setRecurrencePattern(pat)}
                      >
                        <Text style={[styles.pickerBtnText, recurrencePattern === pat && styles.pickerBtnTextActive]}>
                          {pat}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.text }]}>Link to Goal (Optional)</Text>
                <ScrollView style={[styles.goalsScroll, { height: 100 }]} nestedScrollEnabled>
                  <TouchableOpacity
                    style={[styles.goalSelectBtn, goalId === '' && styles.goalSelectBtnActive]}
                    onPress={() => setGoalId('')}
                  >
                    <Text style={[styles.goalSelectText, goalId === '' && styles.goalSelectTextActive]}>
                      No linked goal
                    </Text>
                  </TouchableOpacity>
                  {goals.map((g: Goal) => (
                    <TouchableOpacity
                      key={g.id}
                      style={[styles.goalSelectBtn, goalId === g.id && styles.goalSelectBtnActive]}
                      onPress={() => setGoalId(g.id)}
                    >
                      <Text style={[styles.goalSelectText, goalId === g.id && styles.goalSelectTextActive]} numberOfLines={1}>
                        Goal: {g.title}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </ScrollView>

            <TouchableOpacity 
              style={[styles.saveBtn, { width: '100%', marginTop: 16 }]} 
              onPress={() => setAdvancedModalVisible(false)}
            >
              <Text style={styles.saveBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 40,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceBorder,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
  },
  subtext: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  addButton: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: 6,
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  tabBtnActive: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  tabText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: 'bold',
  },
  tabTextActive: {
    color: colors.primary,
  },
  scrollContent: {
    padding: 20,
    gap: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  taskCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkbox: {
    padding: 4,
  },
  checkboxUnchecked: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.textMuted,
  },
  checkboxChecked: {
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  taskTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  taskDesc: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  cycleBtn: {
    borderWidth: 1.5,
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  cycleBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.surfaceBorder,
    paddingTop: 10,
    gap: 8,
  },
  goalTag: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '600',
  },
  priorityTag: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  footerAction: {
    paddingHorizontal: 6,
  },
  actionText: {
    color: colors.textMuted,
    fontSize: 12,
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
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 20,
    padding: 24,
    gap: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 8,
  },
  formGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  input: {
    height: 40,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 8,
    paddingHorizontal: 12,
    color: colors.text,
    fontSize: 14,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pickerBtn: {
    flex: 1,
    height: 32,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pickerBtnText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  pickerBtnTextActive: {
    color: '#ffffff',
  },
  goalsScroll: {
    maxHeight: 100,
    backgroundColor: colors.bg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  goalSelectBtn: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceBorder,
  },
  goalSelectBtnActive: {
    backgroundColor: colors.primaryLight,
  },
  goalSelectText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  goalSelectTextActive: {
    color: colors.primary,
    fontWeight: 'bold',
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
    color: colors.textMuted,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  saveBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
});
