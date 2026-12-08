import { describe, it, expect } from 'vitest';
import {
  appendPendingDeletions,
  applySyncResponseWithDeletions,
  reconcilePendingDeletions,
} from './syncDeletionHelper';
import type { SyncDeletion, SyncResponse } from '../types/lifeOs';

describe('Mobile syncDeletionHelper', () => {
  it('propagates web deletions to mobile state without resurrecting deleted items', () => {
    const noteKeep = { id: '11111111-1111-4111-8111-111111111111', title: 'Keep', content: '', category: 'Tech', isArchived: false, isPinned: false, isFavorite: false, updatedAt: '2026-08-01T10:00:00Z' };
    const noteDeletedOnWeb = { id: '22222222-2222-4222-8222-222222222222', title: 'Deleted on Web', content: '', category: 'Tech', isArchived: false, isPinned: false, isFavorite: false, updatedAt: '2026-08-01T10:00:00Z' };

    const response: SyncResponse = {
      syncTime: '2026-08-01T10:05:00Z',
      goals: [], roadmaps: [], roadmapNodes: [], tasks: [], projects: [], projectMilestones: [],
      learningItems: [],
      notes: [noteKeep, noteDeletedOnWeb],
      journals: [], habits: [], habitLogs: [],
      timetables: [], timetableActivities: [], weeklySchedules: [], timetableOverrides: [], timetableAssignments: [],
      deletions: [
        { entityType: 'NOTE', entityId: noteDeletedOnWeb.id, deletedAt: '2026-08-01T10:04:00Z' },
      ],
    };

    const merged = applySyncResponseWithDeletions(
      {
        goals: [], roadmaps: [], roadmapNodes: [], tasks: [], projects: [], projectMilestones: [],
        learningItems: [], notes: [noteKeep, noteDeletedOnWeb], journals: [], habits: [], habitLogs: [],
        timetables: [], timetableActivities: [], weeklySchedules: [], timetableOverrides: [], timetableAssignments: [],
      },
      response,
      []
    );

    expect(merged.notes.map((n) => n.id)).toEqual([noteKeep.id]);
  });

  it('retains offline deletions until acknowledged by sync', () => {
    const del: SyncDeletion = { entityType: 'TASK', entityId: '33333333-3333-4333-8333-333333333333', deletedAt: '2026-08-01T10:00:00Z' };
    const list = appendPendingDeletions([], [del]);
    expect(list).toHaveLength(1);
    expect(reconcilePendingDeletions(list, [del])).toEqual([]);
  });
});
