import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Goal,
  Habit,
  HabitLog,
  HorizonGoal,
  Journal,
  LearningItem,
  Note,
  Project,
  ProjectMilestone,
  Roadmap,
  RoadmapNode,
  Task,
  Timetable,
  TimetableActivity,
  TimetableAssignment,
  TimetableOverride,
  WeeklySchedule,
} from '../types/lifeOs';
import { generateUuid, isValidUuid } from './uuid';

export const UUID_MIGRATION_MARKER_KEY = 'lifeos_uuid_migration_v1';

export interface MobileStorageSnapshot {
  goals: Goal[];
  roadmaps: Roadmap[];
  roadmapNodes: RoadmapNode[];
  tasks: Task[];
  projects: Project[];
  projectMilestones: ProjectMilestone[];
  learningItems: LearningItem[];
  notes: Note[];
  journals: Journal[];
  habits: Habit[];
  habitLogs: HabitLog[];
  timetables: Timetable[];
  timetableActivities: TimetableActivity[];
  weeklySchedules: WeeklySchedule[];
  timetableOverrides: TimetableOverride[];
  timetableAssignments: TimetableAssignment[];
  horizonGoals: HorizonGoal[];
  activeManualTimetableId?: string | null;
}

export interface MigrationOutcome {
  migrated: boolean;
  idMap: Record<string, string>;
  data: MobileStorageSnapshot;
}

/**
 * Pure, idempotent migration transforming all legacy non-UUID IDs and foreign-key
 * references across synchronized mobile entities into valid RFC 4122 v4 UUIDs.
 * Already-valid UUIDs are never remapped.
 */
export function migrateLegacySyncData(snapshot: MobileStorageSnapshot): MigrationOutcome {
  const idMap = new Map<string, string>();
  let migrated = false;

  const mapRequiredId = (id: string | undefined | null): string => {
    if (isValidUuid(id)) {
      return id;
    }
    migrated = true;
    if (!id) {
      return generateUuid();
    }
    const existing = idMap.get(id);
    if (existing) {
      return existing;
    }
    const next = generateUuid();
    idMap.set(id, next);
    return next;
  };

  const mapOptionalId = (id: string | undefined | null): string | undefined => {
    if (id === undefined || id === null || id === '') {
      return undefined;
    }
    return mapRequiredId(id);
  };

  // Pre-register all primary entity IDs first for clarity, though mapRequiredId handles any order.
  const goals = snapshot.goals.map((g) => ({
    ...g,
    id: mapRequiredId(g.id),
  }));

  const roadmaps = snapshot.roadmaps.map((r) => ({
    ...r,
    id: mapRequiredId(r.id),
    goalId: mapOptionalId(r.goalId),
    parentRoadmapNodeId: mapOptionalId(r.parentRoadmapNodeId),
  }));

  const roadmapNodes = snapshot.roadmapNodes.map((n) => ({
    ...n,
    id: mapRequiredId(n.id),
    roadmapId: mapRequiredId(n.roadmapId),
    parentNodeId: mapOptionalId(n.parentNodeId),
  }));

  const projects = snapshot.projects.map((p) => ({
    ...p,
    id: mapRequiredId(p.id),
    goalId: mapOptionalId(p.goalId),
  }));

  const projectMilestones = snapshot.projectMilestones.map((m) => ({
    ...m,
    id: mapRequiredId(m.id),
    projectId: mapRequiredId(m.projectId),
  }));

  const learningItems = snapshot.learningItems.map((l) => ({
    ...l,
    id: mapRequiredId(l.id),
    goalId: mapOptionalId(l.goalId),
    roadmapNodeId: mapOptionalId(l.roadmapNodeId),
  }));

  const tasks = snapshot.tasks.map((t) => ({
    ...t,
    id: mapRequiredId(t.id),
    goalId: mapOptionalId(t.goalId),
    projectId: mapOptionalId(t.projectId),
    roadmapNodeId: mapOptionalId(t.roadmapNodeId),
    parentTaskId: mapOptionalId(t.parentTaskId),
    dependencyIds: t.dependencyIds ? t.dependencyIds.map((depId) => mapRequiredId(depId)) : undefined,
  }));

  const notes = snapshot.notes.map((n) => ({
    ...n,
    id: mapRequiredId(n.id),
    goalId: mapOptionalId(n.goalId),
    taskId: mapOptionalId(n.taskId),
    projectId: mapOptionalId(n.projectId),
    roadmapNodeId: mapOptionalId(n.roadmapNodeId),
    learningItemId: mapOptionalId(n.learningItemId),
  }));

  const journals = snapshot.journals.map((j) => ({
    ...j,
    id: mapRequiredId(j.id),
  }));

  const habits = snapshot.habits.map((h) => ({
    ...h,
    id: mapRequiredId(h.id),
  }));

  const habitLogs = snapshot.habitLogs.map((l) => ({
    ...l,
    id: mapRequiredId(l.id),
    habitId: mapRequiredId(l.habitId),
  }));

  const timetables = snapshot.timetables.map((t) => ({
    ...t,
    id: mapRequiredId(t.id),
  }));

  const timetableActivities = snapshot.timetableActivities.map((a) => ({
    ...a,
    id: mapRequiredId(a.id),
    timetableId: mapRequiredId(a.timetableId),
  }));

  const weeklySchedules = snapshot.weeklySchedules.map((w) => ({
    ...w,
    id: mapRequiredId(w.id),
    timetableId: mapRequiredId(w.timetableId),
  }));

  const timetableOverrides = snapshot.timetableOverrides.map((o) => ({
    ...o,
    id: mapRequiredId(o.id),
    timetableId: mapOptionalId(o.timetableId),
  }));

  const timetableAssignments = snapshot.timetableAssignments.map((a) => ({
    ...a,
    id: mapRequiredId(a.id),
    timetableId: mapRequiredId(a.timetableId),
  }));

  // HorizonGoal remains local-only; only update goalId if it points to a migrated Goal.
  const horizonGoals = snapshot.horizonGoals.map((h) => ({
    ...h,
    goalId: h.goalId && idMap.has(h.goalId) ? idMap.get(h.goalId) : h.goalId,
  }));

  const activeManualTimetableId = snapshot.activeManualTimetableId
    ? mapOptionalId(snapshot.activeManualTimetableId) || null
    : null;

  return {
    migrated,
    idMap: Object.fromEntries(idMap.entries()),
    data: {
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
      horizonGoals,
      activeManualTimetableId,
    },
  };
}

function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

/**
 * Reads AsyncStorage, migrates any legacy prefixed IDs to UUID v4 while preserving
 * all relationships, and writes the migrated payload in one multiSet call.
 * Safe and idempotent across restarts.
 */
export async function migrateAsyncStorageLegacyIds(): Promise<MigrationOutcome> {
  const keys = [
    'lifeos_goals',
    'lifeos_roadmaps',
    'lifeos_roadmap_nodes',
    'lifeos_tasks',
    'lifeos_projects',
    'lifeos_project_milestones',
    'lifeos_learning_items',
    'lifeos_notes',
    'lifeos_journals',
    'lifeos_habits',
    'lifeos_habit_logs',
    'lifeos_timetables',
    'lifeos_timetable_activities',
    'lifeos_weekly_schedules',
    'lifeos_timetable_overrides',
    'lifeos_timetable_assignments',
    'lifeos_horizon_goals',
    'active_manual_timetable_id',
    UUID_MIGRATION_MARKER_KEY,
  ];

  const entries = await AsyncStorage.multiGet(keys);
  const map = new Map(entries);

  const snapshot: MobileStorageSnapshot = {
    goals: parseJsonArray(map.get('lifeos_goals')),
    roadmaps: parseJsonArray(map.get('lifeos_roadmaps')),
    roadmapNodes: parseJsonArray(map.get('lifeos_roadmap_nodes')),
    tasks: parseJsonArray(map.get('lifeos_tasks')),
    projects: parseJsonArray(map.get('lifeos_projects')),
    projectMilestones: parseJsonArray(map.get('lifeos_project_milestones')),
    learningItems: parseJsonArray(map.get('lifeos_learning_items')),
    notes: parseJsonArray(map.get('lifeos_notes')),
    journals: parseJsonArray(map.get('lifeos_journals')),
    habits: parseJsonArray(map.get('lifeos_habits')),
    habitLogs: parseJsonArray(map.get('lifeos_habit_logs')),
    timetables: parseJsonArray(map.get('lifeos_timetables')),
    timetableActivities: parseJsonArray(map.get('lifeos_timetable_activities')),
    weeklySchedules: parseJsonArray(map.get('lifeos_weekly_schedules')),
    timetableOverrides: parseJsonArray(map.get('lifeos_timetable_overrides')),
    timetableAssignments: parseJsonArray(map.get('lifeos_timetable_assignments')),
    horizonGoals: parseJsonArray(map.get('lifeos_horizon_goals')),
    activeManualTimetableId: map.get('active_manual_timetable_id') ?? null,
  };

  const markerDone = map.get(UUID_MIGRATION_MARKER_KEY) === 'done';
  const outcome = migrateLegacySyncData(snapshot);

  if (outcome.migrated || !markerDone) {
    const pairs: [string, string][] = [
      ['lifeos_goals', JSON.stringify(outcome.data.goals)],
      ['lifeos_roadmaps', JSON.stringify(outcome.data.roadmaps)],
      ['lifeos_roadmap_nodes', JSON.stringify(outcome.data.roadmapNodes)],
      ['lifeos_tasks', JSON.stringify(outcome.data.tasks)],
      ['lifeos_projects', JSON.stringify(outcome.data.projects)],
      ['lifeos_project_milestones', JSON.stringify(outcome.data.projectMilestones)],
      ['lifeos_learning_items', JSON.stringify(outcome.data.learningItems)],
      ['lifeos_notes', JSON.stringify(outcome.data.notes)],
      ['lifeos_journals', JSON.stringify(outcome.data.journals)],
      ['lifeos_habits', JSON.stringify(outcome.data.habits)],
      ['lifeos_habit_logs', JSON.stringify(outcome.data.habitLogs)],
      ['lifeos_timetables', JSON.stringify(outcome.data.timetables)],
      ['lifeos_timetable_activities', JSON.stringify(outcome.data.timetableActivities)],
      ['lifeos_weekly_schedules', JSON.stringify(outcome.data.weeklySchedules)],
      ['lifeos_timetable_overrides', JSON.stringify(outcome.data.timetableOverrides)],
      ['lifeos_timetable_assignments', JSON.stringify(outcome.data.timetableAssignments)],
      ['lifeos_horizon_goals', JSON.stringify(outcome.data.horizonGoals)],
      [UUID_MIGRATION_MARKER_KEY, 'done'],
    ];
    if (outcome.data.activeManualTimetableId) {
      pairs.push(['active_manual_timetable_id', outcome.data.activeManualTimetableId]);
    }
    await AsyncStorage.multiSet(pairs);
  }

  return outcome;
}
