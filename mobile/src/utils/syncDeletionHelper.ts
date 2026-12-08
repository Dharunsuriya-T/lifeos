import type { SyncDeletion, SyncEntityType, SyncResponse } from '../types/lifeOs';

export const DELETED_ENTITIES_STORAGE_KEY = 'lifeos_deleted_entities';

export function deletionKey(d: Pick<SyncDeletion, 'entityType' | 'entityId'>): string {
  return `${d.entityType}:${d.entityId}`;
}

export function appendPendingDeletions(
  existing: SyncDeletion[],
  additions: SyncDeletion[]
): SyncDeletion[] {
  const map = new Map<string, SyncDeletion>();
  for (const item of existing) {
    map.set(deletionKey(item), item);
  }
  for (const item of additions) {
    const k = deletionKey(item);
    const prev = map.get(k);
    if (!prev || item.deletedAt >= prev.deletedAt) {
      map.set(k, item);
    }
  }
  return Array.from(map.values());
}

export function reconcilePendingDeletions(
  current: SyncDeletion[],
  acknowledged: SyncDeletion[]
): SyncDeletion[] {
  if (acknowledged.length === 0) return current;
  const ackSet = new Set(acknowledged.map((d) => `${d.entityType}:${d.entityId}:${d.deletedAt}`));
  return current.filter((d) => !ackSet.has(`${d.entityType}:${d.entityId}:${d.deletedAt}`));
}

export function buildDeletedIdLookup(deletions: SyncDeletion[]): Record<SyncEntityType, Set<string>> {
  const lookup: Record<SyncEntityType, Set<string>> = {
    GOAL: new Set(),
    ROADMAP: new Set(),
    ROADMAP_NODE: new Set(),
    PROJECT: new Set(),
    PROJECT_MILESTONE: new Set(),
    LEARNING_ITEM: new Set(),
    TASK: new Set(),
    NOTE: new Set(),
    JOURNAL: new Set(),
    HABIT: new Set(),
    HABIT_LOG: new Set(),
    TIMETABLE: new Set(),
    TIMETABLE_ACTIVITY: new Set(),
    WEEKLY_SCHEDULE: new Set(),
    TIMETABLE_OVERRIDE: new Set(),
    TIMETABLE_ASSIGNMENT: new Set(),
  };
  for (const d of deletions) {
    if (d.entityType && d.entityId && lookup[d.entityType]) {
      lookup[d.entityType].add(d.entityId);
    }
  }
  return lookup;
}

export function mergeWithDeletions<T extends { id: string; updatedAt?: string; createdAt?: string }>(
  localList: T[],
  serverList: T[] | undefined,
  deletedIds: Set<string>
): T[] {
  const map = new Map<string, T>();
  for (const item of localList) {
    if (!deletedIds.has(item.id)) {
      map.set(item.id, item);
    }
  }
  for (const serverItem of serverList || []) {
    if (deletedIds.has(serverItem.id)) {
      continue;
    }
    const localItem = map.get(serverItem.id);
    if (!localItem) {
      map.set(serverItem.id, serverItem);
    } else {
      const localTime = localItem.updatedAt || localItem.createdAt || '';
      const serverTime = serverItem.updatedAt || serverItem.createdAt || '';
      if (serverTime >= localTime) {
        map.set(serverItem.id, serverItem);
      }
    }
  }
  return Array.from(map.values());
}

export function applySyncResponseWithDeletions<
  TState extends {
    goals: SyncResponse['goals'];
    roadmaps: SyncResponse['roadmaps'];
    roadmapNodes: SyncResponse['roadmapNodes'];
    tasks: SyncResponse['tasks'];
    projects: SyncResponse['projects'];
    projectMilestones: SyncResponse['projectMilestones'];
    learningItems: SyncResponse['learningItems'];
    notes: SyncResponse['notes'];
    journals: SyncResponse['journals'];
    habits: SyncResponse['habits'];
    habitLogs: SyncResponse['habitLogs'];
    timetables: SyncResponse['timetables'];
    timetableActivities: SyncResponse['timetableActivities'];
    weeklySchedules: SyncResponse['weeklySchedules'];
    timetableOverrides: SyncResponse['timetableOverrides'];
    timetableAssignments: SyncResponse['timetableAssignments'];
  }
>(local: TState, response: SyncResponse, sentDeletions: SyncDeletion[]): TState {
  const allDeletions = [...sentDeletions, ...(response.deletions || [])];
  const deleted = buildDeletedIdLookup(allDeletions);

  return {
    goals: mergeWithDeletions(local.goals, response.goals, deleted.GOAL),
    roadmaps: mergeWithDeletions(local.roadmaps, response.roadmaps, deleted.ROADMAP),
    roadmapNodes: mergeWithDeletions(local.roadmapNodes, response.roadmapNodes, deleted.ROADMAP_NODE),
    tasks: mergeWithDeletions(local.tasks, response.tasks, deleted.TASK),
    projects: mergeWithDeletions(local.projects, response.projects, deleted.PROJECT),
    projectMilestones: mergeWithDeletions(local.projectMilestones, response.projectMilestones, deleted.PROJECT_MILESTONE),
    learningItems: mergeWithDeletions(local.learningItems, response.learningItems, deleted.LEARNING_ITEM),
    notes: mergeWithDeletions(local.notes, response.notes, deleted.NOTE),
    journals: mergeWithDeletions(local.journals, response.journals, deleted.JOURNAL),
    habits: mergeWithDeletions(local.habits, response.habits, deleted.HABIT),
    habitLogs: mergeWithDeletions(local.habitLogs, response.habitLogs, deleted.HABIT_LOG),
    timetables: mergeWithDeletions(local.timetables, response.timetables, deleted.TIMETABLE),
    timetableActivities: mergeWithDeletions(local.timetableActivities, response.timetableActivities, deleted.TIMETABLE_ACTIVITY),
    weeklySchedules: mergeWithDeletions(local.weeklySchedules, response.weeklySchedules, deleted.WEEKLY_SCHEDULE),
    timetableOverrides: mergeWithDeletions(local.timetableOverrides, response.timetableOverrides, deleted.TIMETABLE_OVERRIDE),
    timetableAssignments: mergeWithDeletions(local.timetableAssignments, response.timetableAssignments, deleted.TIMETABLE_ASSIGNMENT),
  } as TState;
}
