import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncWithServer } from '../api/lifeOsApi';
import { generateUuid } from '../utils/uuid';
import { migrateAsyncStorageLegacyIds } from '../utils/legacyIdMigration';
import type {
  Goal,
  Roadmap,
  RoadmapNode,
  Task,
  Project,
  ProjectMilestone,
  LearningItem,
  Note,
  Journal,
  Habit,
  HabitLog,
  SyncRequest,
  HorizonGoal,
  Timetable,
  TimetableActivity,
  WeeklySchedule,
  TimetableOverride,
  TimetableAssignment,
  SyncDeletion,
} from '../types/lifeOs';
import {
  appendPendingDeletions,
  applySyncResponseWithDeletions,
  DELETED_ENTITIES_STORAGE_KEY,
  reconcilePendingDeletions,
} from '../utils/syncDeletionHelper';

export function useMobileSync() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [roadmapNodes, setRoadmapNodes] = useState<RoadmapNode[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectMilestones, setProjectMilestones] = useState<ProjectMilestone[]>([]);
  const [learningItems, setLearningItems] = useState<LearningItem[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [journals, setJournals] = useState<Journal[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [horizonGoals, setHorizonGoals] = useState<HorizonGoal[]>([]);
  const [timetables, setTimetables] = useState<Timetable[]>([]);
  const [timetableActivities, setTimetableActivities] = useState<TimetableActivity[]>([]);
  const [weeklySchedules, setWeeklySchedules] = useState<WeeklySchedule[]>([]);
  const [timetableOverrides, setTimetableOverrides] = useState<TimetableOverride[]>([]);
  const [timetableAssignments, setTimetableAssignments] = useState<TimetableAssignment[]>([]);
  const [pendingDeletions, setPendingDeletions] = useState<SyncDeletion[]>([]);

  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadLocalData = useCallback(async () => {
    try {
      setIsLoading(true);
      const migration = await migrateAsyncStorageLegacyIds();
      const data = migration.data;
      const storedLastSync = await AsyncStorage.getItem('lifeos_last_sync_time');
      const storedDeletions = await AsyncStorage.getItem(DELETED_ENTITIES_STORAGE_KEY);

      setGoals(data.goals);
      setRoadmaps(data.roadmaps);
      setRoadmapNodes(data.roadmapNodes);
      setTasks(data.tasks);
      setProjects(data.projects);
      setProjectMilestones(data.projectMilestones);
      setLearningItems(data.learningItems);
      setNotes(data.notes);
      setJournals(data.journals);
      setHabits(data.habits);
      setHabitLogs(data.habitLogs);
      setHorizonGoals(data.horizonGoals);
      setTimetables(data.timetables);
      setTimetableActivities(data.timetableActivities);
      setWeeklySchedules(data.weeklySchedules);
      setTimetableOverrides(data.timetableOverrides);
      setTimetableAssignments(data.timetableAssignments);

      if (storedDeletions) setPendingDeletions(JSON.parse(storedDeletions));
      if (storedLastSync) setLastSyncTime(storedLastSync);
    } catch (e) {
      console.error('Failed to load local data', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocalData();
  }, [loadLocalData]);

  const saveAllLocal = async (
    newGoals: Goal[],
    newRoadmaps: Roadmap[],
    newNodes: RoadmapNode[],
    newTasks: Task[],
    newProjects: Project[],
    newMilestones: ProjectMilestone[],
    newLearning: LearningItem[],
    newNotes: Note[],
    newJournals: Journal[],
    newHabits: Habit[],
    newLogs: HabitLog[],
    syncTime?: string,
    newHorizonGoals?: HorizonGoal[],
    newTimetables?: Timetable[],
    newActivities?: TimetableActivity[],
    newSchedules?: WeeklySchedule[],
    newOverrides?: TimetableOverride[],
    newAssignments?: TimetableAssignment[],
    newDeletions?: SyncDeletion[]
  ) => {
    try {
      const horizonToSave = newHorizonGoals !== undefined ? newHorizonGoals : horizonGoals;
      const timetablesToSave = newTimetables !== undefined ? newTimetables : timetables;
      const activitiesToSave = newActivities !== undefined ? newActivities : timetableActivities;
      const schedulesToSave = newSchedules !== undefined ? newSchedules : weeklySchedules;
      const overridesToSave = newOverrides !== undefined ? newOverrides : timetableOverrides;
      const assignmentsToSave = newAssignments !== undefined ? newAssignments : timetableAssignments;
      const deletionsToSave = newDeletions !== undefined ? newDeletions : pendingDeletions;

      await AsyncStorage.multiSet([
        ['lifeos_goals', JSON.stringify(newGoals)],
        ['lifeos_roadmaps', JSON.stringify(newRoadmaps)],
        ['lifeos_roadmap_nodes', JSON.stringify(newNodes)],
        ['lifeos_tasks', JSON.stringify(newTasks)],
        ['lifeos_projects', JSON.stringify(newProjects)],
        ['lifeos_project_milestones', JSON.stringify(newMilestones)],
        ['lifeos_learning_items', JSON.stringify(newLearning)],
        ['lifeos_notes', JSON.stringify(newNotes)],
        ['lifeos_journals', JSON.stringify(newJournals)],
        ['lifeos_habits', JSON.stringify(newHabits)],
        ['lifeos_habit_logs', JSON.stringify(newLogs)],
        ['lifeos_horizon_goals', JSON.stringify(horizonToSave)],
        ['lifeos_timetables', JSON.stringify(timetablesToSave)],
        ['lifeos_timetable_activities', JSON.stringify(activitiesToSave)],
        ['lifeos_weekly_schedules', JSON.stringify(schedulesToSave)],
        ['lifeos_timetable_overrides', JSON.stringify(overridesToSave)],
        ['lifeos_timetable_assignments', JSON.stringify(assignmentsToSave)],
        [DELETED_ENTITIES_STORAGE_KEY, JSON.stringify(deletionsToSave)],
      ]);
      
      if (syncTime) {
        await AsyncStorage.setItem('lifeos_last_sync_time', syncTime);
        setLastSyncTime(syncTime);
      }

      setGoals(newGoals);
      setRoadmaps(newRoadmaps);
      setRoadmapNodes(newNodes);
      setTasks(newTasks);
      setProjects(newProjects);
      setProjectMilestones(newMilestones);
      setLearningItems(newLearning);
      setNotes(newNotes);
      setJournals(newJournals);
      setHabits(newHabits);
      setHabitLogs(newLogs);
      setHorizonGoals(horizonToSave);
      setTimetables(timetablesToSave);
      setTimetableActivities(activitiesToSave);
      setWeeklySchedules(schedulesToSave);
      setTimetableOverrides(overridesToSave);
      setTimetableAssignments(assignmentsToSave);
      setPendingDeletions(deletionsToSave);
    } catch (e) {
      console.error('Failed to save data locally', e);
    }
  };

  const triggerSync = useCallback(async () => {
    setSyncStatus('syncing');
    try {
      const localLastSync = await AsyncStorage.getItem('lifeos_last_sync_time');

      const filterUpdated = <T extends { updatedAt?: string; createdAt?: string }>(list: T[]): T[] => {
        if (!localLastSync) return list;
        return list.filter((item) => {
          const itemTime = item.updatedAt || item.createdAt;
          return !itemTime || new Date(itemTime) > new Date(localLastSync);
        });
      };

      const storedDeletionsRaw = await AsyncStorage.getItem(DELETED_ENTITIES_STORAGE_KEY);
      const storedDeletions: SyncDeletion[] = storedDeletionsRaw ? JSON.parse(storedDeletionsRaw) : [];
      const deletionsToSend = appendPendingDeletions(storedDeletions, pendingDeletions);

      const requestPayload: SyncRequest = {
        lastSyncTime: localLastSync || undefined,
        goals: filterUpdated(goals),
        roadmaps: filterUpdated(roadmaps),
        roadmapNodes: filterUpdated(roadmapNodes),
        tasks: filterUpdated(tasks),
        projects: filterUpdated(projects),
        projectMilestones: filterUpdated(projectMilestones),
        learningItems: filterUpdated(learningItems),
        notes: filterUpdated(notes),
        journals: filterUpdated(journals),
        habits: filterUpdated(habits),
        habitLogs: filterUpdated(habitLogs),
        timetables: filterUpdated(timetables),
        timetableActivities: filterUpdated(timetableActivities),
        weeklySchedules: filterUpdated(weeklySchedules),
        timetableOverrides: filterUpdated(timetableOverrides),
        timetableAssignments: filterUpdated(timetableAssignments),
        deletions: deletionsToSend,
      };

      const response = await syncWithServer(requestPayload);

      const merged = applySyncResponseWithDeletions(
        {
          goals,
          roadmaps,
          roadmapNodes,
          tasks,
          projects,
          projectMilestones,
          learningItems,
          notes,
          journals,
          habits,
          habitLogs,
          timetables,
          timetableActivities,
          weeklySchedules,
          timetableOverrides,
          timetableAssignments,
        },
        response,
        deletionsToSend
      );

      const latestStoredRaw = await AsyncStorage.getItem(DELETED_ENTITIES_STORAGE_KEY);
      const latestStored: SyncDeletion[] = latestStoredRaw ? JSON.parse(latestStoredRaw) : [];
      const remainingDeletions = reconcilePendingDeletions(
        appendPendingDeletions(latestStored, deletionsToSend),
        deletionsToSend
      );

      await saveAllLocal(
        merged.goals,
        merged.roadmaps,
        merged.roadmapNodes,
        merged.tasks,
        merged.projects,
        merged.projectMilestones,
        merged.learningItems,
        merged.notes,
        merged.journals,
        merged.habits,
        merged.habitLogs,
        response.syncTime,
        horizonGoals,
        merged.timetables,
        merged.timetableActivities,
        merged.weeklySchedules,
        merged.timetableOverrides,
        merged.timetableAssignments,
        remainingDeletions
      );

      setSyncStatus('synced');
    } catch (e) {
      console.error('Sync failed, operating in offline-first mode', e);
      setSyncStatus('error');
    }
  }, [goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, timetables, timetableActivities, weeklySchedules, timetableOverrides, timetableAssignments, pendingDeletions]);

  const saveGoal = async (goal: Goal) => {
    const updated = {
      ...goal,
      id: goal.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: goal.createdAt || new Date().toISOString(),
    };
    const newGoals = goals.some((g) => g.id === updated.id)
      ? goals.map((g) => (g.id === updated.id ? updated : g))
      : [...goals, updated];

    await saveAllLocal(
      newGoals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveTask = async (task: Task) => {
    const updated = {
      ...task,
      id: task.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: task.createdAt || new Date().toISOString(),
    };
    const newTasks = tasks.some((t) => t.id === updated.id)
      ? tasks.map((t) => (t.id === updated.id ? updated : t))
      : [...tasks, updated];

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      newTasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveHorizonGoal = async (item: HorizonGoal) => {
    const updated = {
      ...item,
      id: item.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: item.createdAt || new Date().toISOString(),
    };
    const newHorizonGoals = horizonGoals.some((h) => h.id === updated.id)
      ? horizonGoals.map((h) => (h.id === updated.id ? updated : h))
      : [...horizonGoals, updated];

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      newHorizonGoals
    );
  };

  const saveJournal = async (journal: Journal) => {
    const updated = {
      ...journal,
      id: journal.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: journal.createdAt || new Date().toISOString(),
    };
    const newJournals = journals.some((j) => j.id === updated.id)
      ? journals.map((j) => (j.id === updated.id ? updated : j))
      : [...journals, updated];

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      newJournals,
      habits,
      habitLogs
    );
  };

  const saveNote = async (note: Note) => {
    const updated = {
      ...note,
      id: note.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: note.createdAt || new Date().toISOString(),
    };
    const newNotes = notes.some((n) => n.id === updated.id)
      ? notes.map((n) => (n.id === updated.id ? updated : n))
      : [...notes, updated];

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      newNotes,
      journals,
      habits,
      habitLogs
    );
  };

  const saveHabit = async (habit: Habit, logs?: HabitLog[]) => {
    const updatedHabit = {
      ...habit,
      id: habit.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: habit.createdAt || new Date().toISOString(),
    };

    const newHabits = habits.some((h) => h.id === updatedHabit.id)
      ? habits.map((h) => (h.id === updatedHabit.id ? updatedHabit : h))
      : [...habits, updatedHabit];

    let newLogs = habitLogs;
    if (logs) {
      const updatedLogs = logs.map((l) => ({
        ...l,
        id: l.id || generateUuid(),
        habitId: updatedHabit.id,
        updatedAt: new Date().toISOString(),
        createdAt: l.createdAt || new Date().toISOString(),
      }));

      const filteredLogs = habitLogs.filter((l) => l.habitId !== updatedHabit.id);
      newLogs = [...filteredLogs, ...updatedLogs];
    }

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      newHabits,
      newLogs
    );
  };

  const saveTimetable = async (timetable: Timetable, activities: TimetableActivity[]) => {
    const updatedTimetable = {
      ...timetable,
      id: timetable.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: timetable.createdAt || new Date().toISOString(),
    };

    const newTimetables = timetables.some((t) => t.id === updatedTimetable.id)
      ? timetables.map((t) => (t.id === updatedTimetable.id ? updatedTimetable : t))
      : [...timetables, updatedTimetable];

    const updatedActivities = activities.map((act) => ({
      ...act,
      id: act.id || generateUuid(),
      timetableId: updatedTimetable.id,
      updatedAt: new Date().toISOString(),
      createdAt: act.createdAt || new Date().toISOString(),
    }));

    const filteredActivities = timetableActivities.filter((act) => act.timetableId !== updatedTimetable.id);
    const newActivities = [...filteredActivities, ...updatedActivities];
    const keptActIds = new Set(updatedActivities.map((a) => a.id));
    const nowIso = new Date().toISOString();
    const removedActDeletions: SyncDeletion[] = timetableActivities
      .filter((act) => act.timetableId === updatedTimetable.id && !keptActIds.has(act.id))
      .map((act) => ({ entityType: 'TIMETABLE_ACTIVITY', entityId: act.id, deletedAt: nowIso }));
    const nextDeletions = appendPendingDeletions(pendingDeletions, removedActDeletions);

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      newTimetables,
      newActivities,
      undefined,
      undefined,
      undefined,
      nextDeletions
    );
  };

  const saveRoadmap = async (roadmap: Roadmap, nodes: RoadmapNode[]) => {
    const updatedRoadmap = {
      ...roadmap,
      id: roadmap.id || generateUuid(),
      createdAt: roadmap.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const otherRoadmaps = roadmaps.filter((r) => r.id !== updatedRoadmap.id);
    const newRoadmaps = [...otherRoadmaps, updatedRoadmap];

    const normalizedNodes = nodes.map((n) => ({
      ...n,
      id: n.id || generateUuid(),
      roadmapId: updatedRoadmap.id,
      createdAt: n.createdAt || new Date().toISOString(),
      updatedAt: n.updatedAt || new Date().toISOString(),
    }));
    const otherNodes = roadmapNodes.filter((n) => n.roadmapId !== updatedRoadmap.id);
    const newNodes = [...otherNodes, ...normalizedNodes];
    const keptNodeIds = new Set(normalizedNodes.map((n) => n.id));
    const nowIso = new Date().toISOString();
    const removedNodeDeletions: SyncDeletion[] = roadmapNodes
      .filter((n) => n.roadmapId === updatedRoadmap.id && !keptNodeIds.has(n.id))
      .map((n) => ({ entityType: 'ROADMAP_NODE', entityId: n.id, deletedAt: nowIso }));
    const nextDeletions = appendPendingDeletions(pendingDeletions, removedNodeDeletions);

    await saveAllLocal(
      goals,
      newRoadmaps,
      newNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      timetables,
      timetableActivities,
      weeklySchedules,
      timetableOverrides,
      timetableAssignments,
      nextDeletions
    );
  };

  const saveWeeklySchedule = async (schedule: WeeklySchedule) => {
    const updated = {
      ...schedule,
      id: schedule.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: schedule.createdAt || new Date().toISOString(),
    };

    const filteredSchedules = weeklySchedules.filter((ws) => ws.dayOfWeek !== updated.dayOfWeek && ws.id !== updated.id);
    const newSchedules = [...filteredSchedules, updated];

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      timetables,
      timetableActivities,
      newSchedules
    );
  };

  const saveTimetableOverride = async (override: TimetableOverride) => {
    const updated = {
      ...override,
      id: override.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: override.createdAt || new Date().toISOString(),
    };

    const newOverrides = timetableOverrides.some((o) => o.id === updated.id || o.overrideDate === updated.overrideDate)
      ? timetableOverrides.map((o) => (o.id === updated.id || o.overrideDate === updated.overrideDate ? updated : o))
      : [...timetableOverrides, updated];

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      timetables,
      timetableActivities,
      weeklySchedules,
      newOverrides
    );
  };

  const saveTimetableAssignment = async (assignment: TimetableAssignment) => {
    const updated = {
      ...assignment,
      id: assignment.id || generateUuid(),
      updatedAt: new Date().toISOString(),
      createdAt: assignment.createdAt || new Date().toISOString(),
    };

    const newAssignments = timetableAssignments.some((a) => a.id === updated.id)
      ? timetableAssignments.map((a) => (a.id === updated.id ? updated : a))
      : [...timetableAssignments, updated];

    await saveAllLocal(
      goals,
      roadmaps,
      roadmapNodes,
      tasks,
      projects,
      projectMilestones,
      learningItems,
      notes,
      journals,
      habits,
      habitLogs,
      undefined,
      horizonGoals,
      timetables,
      timetableActivities,
      weeklySchedules,
      timetableOverrides,
      newAssignments
    );
  };

  const deleteEntity = async (
    type: 'goals' | 'roadmaps' | 'tasks' | 'projects' | 'learningItems' | 'notes' | 'journals' | 'habits' | 'horizonGoals' | 'timetables' | 'timetableOverrides' | 'timetableAssignments',
    id: string
  ) => {
    const nowIso = new Date().toISOString();
    if (type === 'goals') {
      const deletedRoadmaps = roadmaps.filter(r => r.goalId === id);
      const deletedRoadmapIds = new Set(deletedRoadmaps.map(r => r.id));
      const deletedNodes = roadmapNodes.filter(n => deletedRoadmapIds.has(n.roadmapId));
      const additions: SyncDeletion[] = [
        { entityType: 'GOAL', entityId: id, deletedAt: nowIso },
        ...deletedRoadmaps.map(r => ({ entityType: 'ROADMAP' as const, entityId: r.id, deletedAt: nowIso })),
        ...deletedNodes.map(n => ({ entityType: 'ROADMAP_NODE' as const, entityId: n.id, deletedAt: nowIso })),
      ];
      const nextDeletions = appendPendingDeletions(pendingDeletions, additions);
      await saveAllLocal(
        goals.filter(g => g.id !== id),
        roadmaps.filter(r => r.goalId !== id),
        roadmapNodes.filter(n => !deletedRoadmapIds.has(n.roadmapId)),
        tasks.map(t => (t.goalId === id ? { ...t, goalId: undefined } : t)),
        projects.map(p => (p.goalId === id ? { ...p, goalId: undefined } : p)),
        projectMilestones,
        learningItems.map(l => (l.goalId === id ? { ...l, goalId: undefined } : l)),
        notes.map(n => (n.goalId === id ? { ...n, goalId: undefined } : n)),
        journals, habits, habitLogs, undefined, undefined, undefined, undefined, undefined, undefined, undefined, nextDeletions
      );
    }
    if (type === 'roadmaps') {
      const deletedNodes = roadmapNodes.filter(n => n.roadmapId === id);
      const additions: SyncDeletion[] = [
        { entityType: 'ROADMAP', entityId: id, deletedAt: nowIso },
        ...deletedNodes.map(n => ({ entityType: 'ROADMAP_NODE' as const, entityId: n.id, deletedAt: nowIso })),
      ];
      const nextDeletions = appendPendingDeletions(pendingDeletions, additions);
      await saveAllLocal(goals, roadmaps.filter(r => r.id !== id), roadmapNodes.filter(n => n.roadmapId !== id), tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, undefined, undefined, undefined, undefined, undefined, undefined, nextDeletions);
    }
    if (type === 'tasks') {
      const removedIds = new Set<string>([id]);
      let added = true;
      while (added) {
        added = false;
        for (const t of tasks) {
          if (t.parentTaskId && removedIds.has(t.parentTaskId) && !removedIds.has(t.id)) {
            removedIds.add(t.id);
            added = true;
          }
        }
      }
      const nextDeletions = appendPendingDeletions(
        pendingDeletions,
        Array.from(removedIds).map(tid => ({ entityType: 'TASK' as const, entityId: tid, deletedAt: nowIso }))
      );
      await saveAllLocal(
        goals, roadmaps, roadmapNodes,
        tasks.filter(t => !removedIds.has(t.id)).map(t => t.dependencyIds ? { ...t, dependencyIds: t.dependencyIds.filter(d => !removedIds.has(d)) } : t),
        projects, projectMilestones, learningItems,
        notes.map(n => (n.taskId && removedIds.has(n.taskId) ? { ...n, taskId: undefined } : n)),
        journals, habits, habitLogs, undefined, undefined, undefined, undefined, undefined, undefined, undefined, nextDeletions
      );
    }
    if (type === 'projects') {
      const deletedMilestones = projectMilestones.filter(m => m.projectId === id);
      const nextDeletions = appendPendingDeletions(pendingDeletions, [
        { entityType: 'PROJECT', entityId: id, deletedAt: nowIso },
        ...deletedMilestones.map(m => ({ entityType: 'PROJECT_MILESTONE' as const, entityId: m.id, deletedAt: nowIso })),
      ]);
      await saveAllLocal(
        goals, roadmaps, roadmapNodes,
        tasks.map(t => (t.projectId === id ? { ...t, projectId: undefined } : t)),
        projects.filter(p => p.id !== id),
        projectMilestones.filter(m => m.projectId !== id),
        learningItems,
        notes.map(n => (n.projectId === id ? { ...n, projectId: undefined } : n)),
        journals, habits, habitLogs, undefined, undefined, undefined, undefined, undefined, undefined, undefined, nextDeletions
      );
    }
    if (type === 'learningItems') {
      const nextDeletions = appendPendingDeletions(pendingDeletions, [{ entityType: 'LEARNING_ITEM', entityId: id, deletedAt: nowIso }]);
      await saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems.filter(l => l.id !== id), notes.map(n => (n.learningItemId === id ? { ...n, learningItemId: undefined } : n)), journals, habits, habitLogs, undefined, undefined, undefined, undefined, undefined, undefined, undefined, nextDeletions);
    }
    if (type === 'notes') {
      const nextDeletions = appendPendingDeletions(pendingDeletions, [{ entityType: 'NOTE', entityId: id, deletedAt: nowIso }]);
      await saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes.filter(n => n.id !== id), journals, habits, habitLogs, undefined, undefined, undefined, undefined, undefined, undefined, undefined, nextDeletions);
    }
    if (type === 'journals') {
      const nextDeletions = appendPendingDeletions(pendingDeletions, [{ entityType: 'JOURNAL', entityId: id, deletedAt: nowIso }]);
      await saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals.filter(j => j.id !== id), habits, habitLogs, undefined, undefined, undefined, undefined, undefined, undefined, undefined, nextDeletions);
    }
    if (type === 'habits') {
      const deletedLogs = habitLogs.filter(l => l.habitId === id);
      const nextDeletions = appendPendingDeletions(pendingDeletions, [
        { entityType: 'HABIT', entityId: id, deletedAt: nowIso },
        ...deletedLogs.map(l => ({ entityType: 'HABIT_LOG' as const, entityId: l.id, deletedAt: nowIso })),
      ]);
      await saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits.filter(h => h.id !== id), habitLogs.filter(l => l.habitId !== id), undefined, undefined, undefined, undefined, undefined, undefined, undefined, nextDeletions);
    }
    if (type === 'horizonGoals') await saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, horizonGoals.filter(h => h.id !== id));
    
    if (type === 'timetables') {
      const newTimetables = timetables.filter((t) => t.id !== id);
      const deletedActivities = timetableActivities.filter((act) => act.timetableId === id);
      const newActivities = timetableActivities.filter((act) => act.timetableId !== id);
      const deletedSchedules = weeklySchedules.filter((ws) => ws.timetableId === id);
      const newSchedules = weeklySchedules.filter((ws) => ws.timetableId !== id);
      const newOverrides = timetableOverrides.map((o) => (o.timetableId === id ? { ...o, timetableId: undefined } : o));
      const deletedAssignments = timetableAssignments.filter((a) => a.timetableId === id);
      const newAssignments = timetableAssignments.filter((a) => a.timetableId !== id);
      const nextDeletions = appendPendingDeletions(pendingDeletions, [
        { entityType: 'TIMETABLE', entityId: id, deletedAt: nowIso },
        ...deletedActivities.map(a => ({ entityType: 'TIMETABLE_ACTIVITY' as const, entityId: a.id, deletedAt: nowIso })),
        ...deletedSchedules.map(s => ({ entityType: 'WEEKLY_SCHEDULE' as const, entityId: s.id, deletedAt: nowIso })),
        ...deletedAssignments.map(a => ({ entityType: 'TIMETABLE_ASSIGNMENT' as const, entityId: a.id, deletedAt: nowIso })),
      ]);
      await saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, horizonGoals, newTimetables, newActivities, newSchedules, newOverrides, newAssignments, nextDeletions);
    }
    if (type === 'timetableOverrides') {
      const newOverrides = timetableOverrides.filter((o) => o.id !== id);
      const nextDeletions = appendPendingDeletions(pendingDeletions, [{ entityType: 'TIMETABLE_OVERRIDE', entityId: id, deletedAt: nowIso }]);
      await saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, horizonGoals, timetables, timetableActivities, weeklySchedules, newOverrides, undefined, nextDeletions);
    }
    if (type === 'timetableAssignments') {
      const newAssignments = timetableAssignments.filter((a) => a.id !== id);
      const nextDeletions = appendPendingDeletions(pendingDeletions, [{ entityType: 'TIMETABLE_ASSIGNMENT', entityId: id, deletedAt: nowIso }]);
      await saveAllLocal(goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, learningItems, notes, journals, habits, habitLogs, undefined, horizonGoals, timetables, timetableActivities, weeklySchedules, timetableOverrides, newAssignments, nextDeletions);
    }
  };

  const clearAllData = useCallback(() => {
    setGoals([]);
    setRoadmaps([]);
    setRoadmapNodes([]);
    setTasks([]);
    setProjects([]);
    setProjectMilestones([]);
    setLearningItems([]);
    setNotes([]);
    setJournals([]);
    setHabits([]);
    setHabitLogs([]);
    setHorizonGoals([]);
    setTimetables([]);
    setTimetableActivities([]);
    setWeeklySchedules([]);
    setTimetableOverrides([]);
    setTimetableAssignments([]);
    setPendingDeletions([]);
    setLastSyncTime(null);
  }, []);

  return {
    goals,
    roadmaps,
    roadmapNodes,
    tasks,
    projects,
    projectMilestones,
    learningItems,
    notes,
    journals,
    habits,
    habitLogs,
    horizonGoals,
    timetables,
    timetableActivities,
    weeklySchedules,
    timetableOverrides,
    timetableAssignments,
    syncStatus,
    lastSyncTime,
    isLoading,
    triggerSync,
    saveGoal,
    saveTask,
    saveJournal,
    saveNote,
    saveHabit,
    saveHorizonGoal,
    saveTimetable,
    saveWeeklySchedule,
    saveTimetableOverride,
    saveTimetableAssignment,
    deleteEntity,
    saveRoadmap,
    clearAllData,
  };
}
