import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateUuid, isValidUuid } from './uuid';
import {
  migrateAsyncStorageLegacyIds,
  migrateLegacySyncData,
  UUID_MIGRATION_MARKER_KEY,
  type MobileStorageSnapshot,
} from './legacyIdMigration';

const storage = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => storage.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      storage.set(key, value);
    }),
    multiGet: vi.fn(async (keys: string[]) => keys.map((k) => [k, storage.get(k) ?? null] as [string, string | null])),
    multiSet: vi.fn(async (pairs: [string, string][]) => {
      for (const [k, v] of pairs) {
        storage.set(k, v);
      }
    }),
    multiRemove: vi.fn(async (keys: string[]) => {
      for (const k of keys) {
        storage.delete(k);
      }
    }),
  },
}));

describe('Mobile UUID generation & legacy AsyncStorage migration', () => {
  beforeEach(() => {
    storage.clear();
    vi.clearAllMocks();
  });

  it('generates valid RFC 4122 v4 UUIDs', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const id = generateUuid();
      expect(isValidUuid(id)).toBe(true);
      expect(id[14]).toBe('4');
      ids.add(id);
    }
    expect(ids.size).toBe(50);
  });

  it('migrates all legacy prefixed IDs while preserving parent-child, dependency, and cross-entity relationships', async () => {
    const legacySnapshot: MobileStorageSnapshot = {
      goals: [
        { id: 'goal_abc1', title: 'Master Backend', description: '', priority: 'HIGH', status: 'IN_PROGRESS', progressPercentage: 10, lifeArea: 'Tech', motivation: '' },
      ],
      roadmaps: [
        { id: 'roadmap_r1', goalId: 'goal_abc1', parentRoadmapNodeId: 'node_n1', title: 'RM', description: '', isTemplate: false, isPublic: false },
      ],
      roadmapNodes: [
        { id: 'node_n1', roadmapId: 'roadmap_r1', title: 'Root', description: '', resources: '', status: 'NOT_STARTED', orderIndex: 0, progress: 0 },
        { id: 'node_n2', roadmapId: 'roadmap_r1', parentNodeId: 'node_n1', title: 'Child', description: '', resources: '', status: 'NOT_STARTED', orderIndex: 1, progress: 0 },
      ],
      projects: [
        { id: 'proj_p1', goalId: 'goal_abc1', title: 'Proj', description: '', status: 'PLANNING' },
      ],
      projectMilestones: [
        { id: 'ms_m1', projectId: 'proj_p1', title: 'M1', description: '', isCompleted: false },
      ],
      learningItems: [
        { id: 'learn_l1', goalId: 'goal_abc1', roadmapNodeId: 'node_n2', title: 'Book', description: '', type: 'BOOK', status: 'IN_PROGRESS', progressPercentage: 50 },
      ],
      tasks: [
        { id: 'task_t1', goalId: 'goal_abc1', projectId: 'proj_p1', roadmapNodeId: 'node_n1', title: 'Parent', description: '', priority: 'HIGH', status: 'TODO', isRecurring: false, estimatedTime: 30, actualTime: 0, lifeArea: 'Tech' },
        { id: 'task_t2', goalId: 'goal_abc1', parentTaskId: 'task_t1', dependencyIds: ['task_t1'], title: 'Child', description: '', priority: 'MEDIUM', status: 'TODO', isRecurring: false, estimatedTime: 15, actualTime: 0, lifeArea: 'Tech' },
      ],
      notes: [
        { id: 'note_n1', goalId: 'goal_abc1', taskId: 'task_t1', projectId: 'proj_p1', roadmapNodeId: 'node_n2', learningItemId: 'learn_l1', title: 'Note', content: 'Body', category: 'Tech', isArchived: false, isPinned: false, isFavorite: false },
      ],
      journals: [
        { id: 'journal_j1', entryDate: '2026-08-01', wins: 'Win', challenges: '', lessonsLearned: '', gratitude: '', mood: '4', energyLevel: '4', isArchived: false },
      ],
      habits: [
        { id: 'habit_h1', title: 'Read', description: '', frequency: 'DAILY', streak: 3 },
      ],
      habitLogs: [
        { id: 'log_hl1', habitId: 'habit_h1', completedDate: '2026-08-01', isCompleted: true },
      ],
      timetables: [
        { id: 'timetable_tt1', name: 'Weekday', color: '#000', isArchived: false },
      ],
      timetableActivities: [
        { id: 'activity_a1', timetableId: 'timetable_tt1', dayOfWeek: 1, title: 'Code', startTime: '09:00', endTime: '11:00', color: '#000' },
      ],
      weeklySchedules: [
        { id: 'ws_1', dayOfWeek: 1, timetableId: 'timetable_tt1' },
      ],
      timetableOverrides: [
        { id: 'override_1', overrideDate: '2026-08-15', timetableId: 'timetable_tt1' },
      ],
      timetableAssignments: [
        { id: 'assignment_1', timetableId: 'timetable_tt1', startDate: '2026-08-01' },
      ],
      horizonGoals: [
        { id: 'horizon_1', goalId: 'goal_abc1', title: 'This Week', period: 'WEEKLY', status: 'TODO' },
      ],
      activeManualTimetableId: 'timetable_tt1',
    };

    storage.set('lifeos_goals', JSON.stringify(legacySnapshot.goals));
    storage.set('lifeos_roadmaps', JSON.stringify(legacySnapshot.roadmaps));
    storage.set('lifeos_roadmap_nodes', JSON.stringify(legacySnapshot.roadmapNodes));
    storage.set('lifeos_projects', JSON.stringify(legacySnapshot.projects));
    storage.set('lifeos_project_milestones', JSON.stringify(legacySnapshot.projectMilestones));
    storage.set('lifeos_learning_items', JSON.stringify(legacySnapshot.learningItems));
    storage.set('lifeos_tasks', JSON.stringify(legacySnapshot.tasks));
    storage.set('lifeos_notes', JSON.stringify(legacySnapshot.notes));
    storage.set('lifeos_journals', JSON.stringify(legacySnapshot.journals));
    storage.set('lifeos_habits', JSON.stringify(legacySnapshot.habits));
    storage.set('lifeos_habit_logs', JSON.stringify(legacySnapshot.habitLogs));
    storage.set('lifeos_timetables', JSON.stringify(legacySnapshot.timetables));
    storage.set('lifeos_timetable_activities', JSON.stringify(legacySnapshot.timetableActivities));
    storage.set('lifeos_weekly_schedules', JSON.stringify(legacySnapshot.weeklySchedules));
    storage.set('lifeos_timetable_overrides', JSON.stringify(legacySnapshot.timetableOverrides));
    storage.set('lifeos_timetable_assignments', JSON.stringify(legacySnapshot.timetableAssignments));
    storage.set('lifeos_horizon_goals', JSON.stringify(legacySnapshot.horizonGoals));
    storage.set('active_manual_timetable_id', legacySnapshot.activeManualTimetableId!);

    const firstRun = await migrateAsyncStorageLegacyIds();
    expect(firstRun.migrated).toBe(true);
    expect(storage.get(UUID_MIGRATION_MARKER_KEY)).toBe('done');

    const { data } = firstRun;
    const goalUuid = data.goals[0].id;
    const roadmapUuid = data.roadmaps[0].id;
    const rootNodeUuid = data.roadmapNodes[0].id;
    const childNodeUuid = data.roadmapNodes[1].id;
    const projectUuid = data.projects[0].id;
    const learningUuid = data.learningItems[0].id;
    const parentTaskUuid = data.tasks[0].id;
    const childTaskUuid = data.tasks[1].id;
    const habitUuid = data.habits[0].id;
    const timetableUuid = data.timetables[0].id;

    // All entity IDs are valid UUIDs
    [
      goalUuid, roadmapUuid, rootNodeUuid, childNodeUuid, projectUuid,
      data.projectMilestones[0].id, learningUuid, parentTaskUuid, childTaskUuid,
      data.notes[0].id, data.journals[0].id, habitUuid, data.habitLogs[0].id,
      timetableUuid, data.timetableActivities[0].id, data.weeklySchedules[0].id,
      data.timetableOverrides[0].id, data.timetableAssignments[0].id,
    ].forEach((id) => expect(isValidUuid(id)).toBe(true));

    // Relationships preserved
    expect(data.roadmaps[0].goalId).toBe(goalUuid);
    expect(data.roadmaps[0].parentRoadmapNodeId).toBe(rootNodeUuid);
    expect(data.roadmapNodes[0].roadmapId).toBe(roadmapUuid);
    expect(data.roadmapNodes[1].parentNodeId).toBe(rootNodeUuid);
    expect(data.projects[0].goalId).toBe(goalUuid);
    expect(data.projectMilestones[0].projectId).toBe(projectUuid);
    expect(data.learningItems[0].goalId).toBe(goalUuid);
    expect(data.learningItems[0].roadmapNodeId).toBe(childNodeUuid);
    expect(data.tasks[0].projectId).toBe(projectUuid);
    expect(data.tasks[1].parentTaskId).toBe(parentTaskUuid);
    expect(data.tasks[1].dependencyIds).toEqual([parentTaskUuid]);
    expect(data.notes[0].taskId).toBe(parentTaskUuid);
    expect(data.notes[0].learningItemId).toBe(learningUuid);
    expect(data.habitLogs[0].habitId).toBe(habitUuid);
    expect(data.timetableActivities[0].timetableId).toBe(timetableUuid);
    expect(data.weeklySchedules[0].timetableId).toBe(timetableUuid);
    expect(data.timetableOverrides[0].timetableId).toBe(timetableUuid);
    expect(data.timetableAssignments[0].timetableId).toBe(timetableUuid);
    expect(data.activeManualTimetableId).toBe(timetableUuid);
    expect(data.horizonGoals[0].id).toBe('horizon_1'); // HorizonGoal stays local-only
    expect(data.horizonGoals[0].goalId).toBe(goalUuid);

    // Second launch / restart: idempotent, does NOT remap UUIDs
    const secondRun = await migrateAsyncStorageLegacyIds();
    expect(secondRun.migrated).toBe(false);
    expect(secondRun.data.goals[0].id).toBe(goalUuid);
    expect(secondRun.data.tasks[1].dependencyIds).toEqual([parentTaskUuid]);
  });

  it('migrateLegacySyncData leaves already-valid UUIDs untouched', () => {
    const existingUuid = generateUuid();
    const result = migrateLegacySyncData({
      goals: [{ id: existingUuid, title: 'G', description: '', priority: 'LOW', status: 'TODO' as never, progressPercentage: 0, lifeArea: '', motivation: '' }],
      roadmaps: [], roadmapNodes: [], tasks: [], projects: [], projectMilestones: [],
      learningItems: [], notes: [], journals: [], habits: [], habitLogs: [],
      timetables: [], timetableActivities: [], weeklySchedules: [], timetableOverrides: [],
      timetableAssignments: [], horizonGoals: [],
    });
    expect(result.migrated).toBe(false);
    expect(result.data.goals[0].id).toBe(existingUuid);
  });
});
