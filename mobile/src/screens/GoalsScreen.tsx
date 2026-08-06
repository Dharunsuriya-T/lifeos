import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Goal } from '../types/lifeOs';
import { calculateGoalProgress } from '../utils/calculators';
import { useTheme } from '../hooks/ThemeContext';

interface Props {
  sync: any;
  onNavigate: (screen: string, params?: any) => void;
  navigation: any;
}

const LIFE_AREAS = ["Career", "Health & Fitness", "Finance", "Learning", "Relationships", "Personal Development"];

const getGoalStructure = (goal: Goal): "SIMPLE" | "CHECKLIST" | "HIERARCHICAL" | "ROADMAP" => {
  if (goal.description?.includes("[Structure: SIMPLE]")) return "SIMPLE";
  if (goal.description?.includes("[Structure: CHECKLIST]")) return "CHECKLIST";
  if (goal.description?.includes("[Structure: HIERARCHICAL]")) return "HIERARCHICAL";
  if (goal.description?.includes("[Structure: ROADMAP]")) return "ROADMAP";
  return "SIMPLE";
};

const getCleanDescription = (goal: Goal): string => {
  if (!goal.description) return "";
  return goal.description.replace(/\[Structure: (SIMPLE|CHECKLIST|HIERARCHICAL|ROADMAP)\]\s*/, "");
};

const getRemainingDays = (targetDate?: string) => {
  if (!targetDate) return null;
  const target = new Date(targetDate);
  const today = new Date();
  target.setHours(23, 59, 59, 999);
  today.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const getAllocatedDays = (createdAt?: string, targetDate?: string) => {
  if (!targetDate) return null;
  const start = createdAt ? new Date(createdAt) : new Date();
  const target = new Date(targetDate);
  start.setHours(0, 0, 0, 0);
  target.setHours(23, 59, 59, 999);
  const diffTime = target.getTime() - start.getTime();
  return Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
};


export default function GoalsScreen({ sync, onNavigate }: Props) {
  const { goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, saveGoal, deleteEntity } = sync;

  const [modalVisible, setModalVisible] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [lifeArea, setLifeArea] = useState(LIFE_AREAS[0]);
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [motivation, setMotivation] = useState('');
  const [structureType, setStructureType] = useState<'SIMPLE' | 'CHECKLIST' | 'HIERARCHICAL' | 'ROADMAP'>('SIMPLE');

  // Expanded Workspace States
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [newChecklistText, setNewChecklistText] = useState<{[key: string]: string}>({});

  // Subgoal Tree Modals
  const [subgoalModalVisible, setSubgoalModalVisible] = useState(false);
  const [subgoalTitle, setSubgoalTitle] = useState("");
  const [subgoalParentId, setSubgoalParentId] = useState<string | undefined>(undefined);
  const [subgoalGoalId, setSubgoalGoalId] = useState("");

  const handleOpenAdd = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setLifeArea(LIFE_AREAS[0]);
    setPriority('MEDIUM');
    setMotivation('');
    setStructureType('SIMPLE');
    setModalVisible(true);
  };

  const handleOpenEdit = (goal: Goal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setDescription(getCleanDescription(goal));
    setLifeArea(goal.lifeArea || LIFE_AREAS[0]);
    setPriority(goal.priority || 'MEDIUM');
    setMotivation(goal.motivation || '');
    setStructureType(getGoalStructure(goal));
    setModalVisible(true);
  };

  const handleSave = () => {
    if (!title.trim()) return;

    const goalData: Goal = {
      id: editingGoal?.id || 'goal_' + Math.random().toString(36).substr(2, 9),
      title,
      description: `[Structure: ${structureType}] ${description}`,
      lifeArea,
      priority,
      status: editingGoal?.status || 'NOT_STARTED',
      progressPercentage: editingGoal?.progressPercentage || 0,
      motivation,
      createdAt: editingGoal?.createdAt,
      updatedAt: new Date().toISOString(),
    };

    saveGoal(goalData);
    setModalVisible(false);
  };

  const handleAutoRescheduleMilestones = (goalId: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const goalMilestones = tasks
      .filter((t: any) => t.goalId === goalId && t.title.startsWith("[Milestone]") && t.dueDate && t.status !== "DONE")
      .sort((a: any, b: any) => (a.dueDate || "").localeCompare(b.dueDate || ""));

    if (goalMilestones.length === 0) return;

    let shiftDays = 0;
    const updatedTasks: any[] = [];

    goalMilestones.forEach((milestone: any) => {
      const milestoneDate = new Date(milestone.dueDate!);
      milestoneDate.setHours(0, 0, 0, 0);

      if (shiftDays > 0) {
        const newDate = new Date(milestoneDate);
        newDate.setDate(newDate.getDate() + shiftDays);
        updatedTasks.push({
          ...milestone,
          dueDate: newDate.toISOString().replace(".000Z", "").split(".")[0],
          updatedAt: new Date().toISOString(),
        });
      } else if (milestoneDate < today) {
        const diffTime = today.getTime() - milestoneDate.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays > 0) {
          shiftDays = diffDays;
          const newDate = new Date(milestoneDate);
          newDate.setDate(newDate.getDate() + shiftDays);
          updatedTasks.push({
            ...milestone,
            dueDate: newDate.toISOString().replace(".000Z", "").split(".")[0],
            updatedAt: new Date().toISOString(),
          });
        }
      }
    });

    if (updatedTasks.length > 0) {
      updatedTasks.forEach((task) => sync.saveTask(task));
      alert(`GPS Reschedule: Milestone delay detected! Shifting remaining milestones forward by ${shiftDays} days.`);
    }
  };

  const toggleExpandGoal = (goalId: string) => {
    if (expandedGoalId === goalId) {
      setExpandedGoalId(null);
    } else {
      setExpandedGoalId(goalId);
      handleAutoRescheduleMilestones(goalId);
    }
  };

  const handleAddChecklistTask = (goalId: string) => {
    const text = newChecklistText[goalId];
    if (!text || !text.trim()) return;

    sync.saveTask({
      id: 'task_' + Math.random().toString(36).substr(2, 9),
      goalId,
      title: text.trim(),
      description: "",
      status: "TODO",
      priority: "MEDIUM",
      isRecurring: false,
      estimatedTime: 0,
      actualTime: 0,
      lifeArea: "Personal Development",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    setNewChecklistText({ ...newChecklistText, [goalId]: "" });
  };

  const handleSaveSubgoal = () => {
    if (!subgoalTitle.trim() || !subgoalGoalId) return;
    
    sync.saveTask({
      id: 'task_' + Math.random().toString(36).substr(2, 9),
      goalId: subgoalGoalId,
      parentTaskId: subgoalParentId,
      title: subgoalTitle.trim(),
      description: "",
      status: "TODO",
      priority: "MEDIUM",
      isRecurring: false,
      estimatedTime: 0,
      actualTime: 0,
      lifeArea: "Personal Development",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    
    setSubgoalTitle("");
    setSubgoalModalVisible(false);
  };

  const renderTreeNodes = (goalId: string, parentTaskId: string | undefined, depth: number = 0) => {
    const childTasks = tasks.filter(
      (t: any) => t.goalId === goalId && !t.title.startsWith("[Milestone]") && t.parentTaskId === parentTaskId
    );
    if (childTasks.length === 0) return null;

    return (
      <View style={{ marginLeft: depth > 0 ? 12 : 0, borderLeftWidth: depth > 0 ? 1 : 0, borderLeftColor: '#334155', paddingLeft: depth > 0 ? 8 : 0 }}>
        {childTasks.map((task: any) => (
          <View key={task.id} style={{ marginVertical: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
                onPress={() => sync.saveTask({
                  ...task,
                  status: task.status === 'DONE' ? 'TODO' : 'DONE',
                  updatedAt: new Date().toISOString()
                })}
              >
                <View style={[styles.checkboxTiny, task.status === 'DONE' && styles.checkboxTinyChecked]} />
                <Text style={[styles.subgoalText, task.status === 'DONE' && styles.lineThrough]}>
                  {task.title}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.treeAddBtn}
                onPress={() => {
                  setSubgoalParentId(task.id);
                  setSubgoalGoalId(goalId);
                  setSubgoalModalVisible(true);
                }}
              >
                <Text style={styles.treeAddBtnText}>+ Sub</Text>
              </TouchableOpacity>
            </View>
            {renderTreeNodes(goalId, task.id, depth + 1)}
          </View>
        ))}
      </View>
    );
  };

  const { colors } = useTheme();
  const styles = getStyles(colors);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.surfaceBorder }]}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Goals System</Text>
          <Text style={[styles.subtext, { color: colors.textMuted }]}>Define target transformations.</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TouchableOpacity style={[styles.addButton, { backgroundColor: colors.primary }]} onPress={handleOpenAdd}>
            <Text style={styles.addButtonText}>+ New</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {goals.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No goals defined yet.</Text>
            <TouchableOpacity style={styles.createBtn} onPress={handleOpenAdd}>
              <Text style={styles.createBtnText}>Create first goal</Text>
            </TouchableOpacity>
          </View>
        ) : (
          goals.map((goal: Goal) => {
            const { progress, status } = calculateGoalProgress(
              goal,
              roadmaps,
              roadmapNodes,
              tasks,
              projects,
              projectMilestones
            );

            return (
              <View key={goal.id} style={styles.goalCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.tagRow}>
                    <Text style={styles.tag}>{goal.lifeArea}</Text>
                    <Text style={[
                      styles.statusTag,
                      status === 'COMPLETED' && styles.statusCompleted,
                      status === 'IN_PROGRESS' && styles.statusInProgress
                    ]}>
                      {status.replace('_', ' ')}
                    </Text>
                  </View>
                  <View style={styles.actions}>
                    <TouchableOpacity onPress={() => handleOpenEdit(goal)} style={styles.actionBtn}>
                      <Text style={styles.actionText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteEntity('goals', goal.id)} style={styles.actionBtn}>
                      <Text style={[styles.actionText, { color: '#ef4444' }]}>Del</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={styles.goalTitle}>{goal.title}</Text>
                {goal.description ? <Text style={styles.goalDesc}>{getCleanDescription(goal)}</Text> : null}
                {goal.motivation ? (
                  <View style={styles.motivationBox}>
                    <Text style={styles.motivationText}>" {goal.motivation} "</Text>
                  </View>
                ) : null}

                {goal.targetDate ? (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 4 }}>
                    {(() => {
                      const remaining = getRemainingDays(goal.targetDate);
                      const allocated = getAllocatedDays(goal.createdAt, goal.targetDate);
                      return (
                        <>
                          <Text style={{ color: '#94a3b8', fontSize: 12 }}>
                            {remaining !== null ? `${remaining} days remaining` : ''}
                            {allocated !== null ? ` (of ${allocated} total)` : ''}
                          </Text>
                          <Text style={{ color: '#cbd5e1', fontSize: 12, fontWeight: 'bold' }}>
                            Target: {new Date(goal.targetDate).toLocaleDateString()}
                          </Text>
                        </>
                      );
                    })()}
                  </View>
                ) : null}

                <View style={styles.progressSection}>

                  <View style={styles.progressLabelRow}>
                    <Text style={styles.progressLabel}>Progress</Text>
                    <Text style={styles.progressValue}>{progress}%</Text>
                  </View>
                  <View style={styles.progressBarContainer}>
                    <View style={[styles.progressBar, { width: `${progress}%` }]} />
                  </View>
                </View>

                {/* Open Goal Space Button */}
                <TouchableOpacity
                  style={styles.workspaceBtn}
                  onPress={() => onNavigate('GoalWorkspace', { goalId: goal.id })}
                >
                  <Text style={styles.workspaceBtnText}>
                    Open Goal Workspace →
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Goal Add/Edit Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{editingGoal ? 'Edit Goal' : 'New Goal'}</Text>
            
            <View style={styles.formGroup}>
              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Run a Marathon"
                placeholderTextColor="#64748b"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, { height: 60 }]}
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
                placeholder="Explain what success looks like..."
                placeholderTextColor="#64748b"
              />
            </View>

            {!editingGoal && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>Goal Structure</Text>
                <View style={styles.pickerRow}>
                  {['SIMPLE', 'CHECKLIST', 'HIERARCHICAL', 'ROADMAP'].map(struct => (
                    <TouchableOpacity
                      key={struct}
                      style={[styles.pickerBtn, structureType === struct && styles.pickerBtnActive]}
                      onPress={() => setStructureType(struct as any)}
                    >
                      <Text style={[styles.pickerBtnText, structureType === struct && styles.pickerBtnTextActive]}>{struct}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.formGroup}>
              <Text style={styles.label}>Life Area</Text>
              <View style={styles.pickerRow}>
                {LIFE_AREAS.slice(0, 3).map(area => (
                  <TouchableOpacity
                    key={area}
                    style={[styles.pickerBtn, lifeArea === area && styles.pickerBtnActive]}
                    onPress={() => setLifeArea(area)}
                  >
                    <Text style={[styles.pickerBtnText, lifeArea === area && styles.pickerBtnTextActive]}>{area}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={[styles.pickerRow, { marginTop: 8 }]}>
                {LIFE_AREAS.slice(3).map(area => (
                  <TouchableOpacity
                    key={area}
                    style={[styles.pickerBtn, lifeArea === area && styles.pickerBtnActive]}
                    onPress={() => setLifeArea(area)}
                  >
                    <Text style={[styles.pickerBtnText, lifeArea === area && styles.pickerBtnTextActive]}>{area}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Motivation / Core Why</Text>
              <TextInput
                style={styles.input}
                value={motivation}
                onChangeText={setMotivation}
                placeholder="Why do you want to achieve this?"
                placeholderTextColor="#64748b"
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Subgoal Tree Modal */}
      <Modal visible={subgoalModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { width: '80%', padding: 20 }]}>
            <Text style={styles.modalTitle}>Add Sub-goal</Text>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.input}
                value={subgoalTitle}
                onChangeText={setSubgoalTitle}
                placeholder="Enter subgoal title..."
                placeholderTextColor="#64748b"
              />
            </View>
            <View style={[styles.modalActions, { marginTop: 16 }]}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setSubgoalTitle(""); setSubgoalModalVisible(false); }}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSubgoal}>
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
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
    color: colors.textMuted,
    fontSize: 16,
  },
  createBtn: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  createBtnText: {
    color: colors.primary,
    fontWeight: 'bold',
  },
  goalCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tagRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tag: {
    backgroundColor: colors.primaryLight,
    color: colors.primary,
    fontSize: 10,
    fontWeight: 'bold',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 20,
    textTransform: 'uppercase',
  },
  statusTag: {
    backgroundColor: colors.bg,
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: 'bold',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 20,
    textTransform: 'uppercase',
  },
  statusCompleted: {
    backgroundColor: colors.success + '20',
    color: colors.success,
  },
  statusInProgress: {
    backgroundColor: colors.primaryLight,
    color: colors.primary,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  actionText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  goalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  goalDesc: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
  },
  motivationBox: {
    backgroundColor: colors.primaryLight,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    padding: 10,
    borderRadius: 4,
  },
  motivationText: {
    color: colors.primary,
    fontStyle: 'italic',
    fontSize: 12,
  },
  progressSection: {
    gap: 6,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 12,
    color: colors.textMuted,
  },
  progressValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.text,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: colors.bg,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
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
  workspaceBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  workspaceBtnText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  expandedWorkspace: {
    borderTopWidth: 1,
    borderTopColor: colors.surfaceBorder,
    paddingTop: 12,
    marginTop: 8,
    gap: 12,
  },
  workspaceSection: {
    gap: 8,
  },
  workspaceSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 4,
  },
  checkItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 4,
  },
  checkboxTiny: {
    width: 16,
    height: 16,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxTinyUnchecked: {
    width: 10,
    height: 10,
  },
  checkboxTinyChecked: {
    width: 10,
    height: 10,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  checkItemText: {
    color: colors.text,
    fontSize: 13,
    flex: 1,
  },
  lineThrough: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  addInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  tinyInput: {
    flex: 1,
    height: 32,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 6,
    paddingHorizontal: 8,
    color: colors.text,
    fontSize: 12,
  },
  tinyAddBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tinyAddBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  subgoalText: {
    color: colors.text,
    fontSize: 13,
    marginLeft: 6,
  },
  treeAddBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
    backgroundColor: colors.bg,
  },
  treeAddBtnText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '600',
  },
  addRootBtn: {
    backgroundColor: colors.bg,
    borderRadius: 6,
    paddingVertical: 6,
    alignItems: 'center',
    marginTop: 8,
  },
  addRootBtnText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  roadmapItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: 8,
  },
  roadmapItemTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  roadmapItemActive: {
    color: colors.primary,
    fontSize: 10,
  },
  emptyTextTiny: {
    color: colors.textMuted,
    fontSize: 12,
    fontStyle: 'italic',
  },
});
