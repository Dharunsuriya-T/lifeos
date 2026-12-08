import { describe, it, expect } from "vitest";
import {
  appendPendingDeletions,
  applySyncResponseWithDeletions,
  reconcilePendingDeletions,
} from "./syncDeletionHelper";
import type { SyncDeletion, SyncResponse } from "../types/lifeOs";

describe("Frontend syncDeletionHelper", () => {
  it("removes locally deleted and server-propagated deleted items so they never reappear", () => {
    const goal1 = { id: "g1", title: "Keep", description: "", priority: "HIGH" as const, status: "IN_PROGRESS" as const, progressPercentage: 0, lifeArea: "Work", motivation: "", updatedAt: "2026-08-01T10:00:00Z" };
    const goal2 = { id: "g2", title: "Deleted on Mobile", description: "", priority: "LOW" as const, status: "NOT_STARTED" as const, progressPercentage: 0, lifeArea: "Work", motivation: "", updatedAt: "2026-08-01T10:00:00Z" };

    const response: SyncResponse = {
      syncTime: "2026-08-01T10:05:00Z",
      goals: [goal1, goal2],
      roadmaps: [], roadmapNodes: [], tasks: [], projects: [], projectMilestones: [],
      learningItems: [], notes: [], journals: [], habits: [], habitLogs: [],
      timetables: [], timetableActivities: [], weeklySchedules: [], timetableOverrides: [], timetableAssignments: [],
      deletions: [
        { entityType: "GOAL", entityId: "g2", deletedAt: "2026-08-01T10:04:00Z" },
      ],
    };

    const merged = applySyncResponseWithDeletions(
      {
        goals: [goal1, goal2],
        roadmaps: [], roadmapNodes: [], tasks: [], projects: [], projectMilestones: [],
        learningItems: [], notes: [], journals: [], habits: [], habitLogs: [],
        timetables: [], timetableActivities: [], weeklySchedules: [], timetableOverrides: [], timetableAssignments: [],
      },
      response,
      []
    );

    expect(merged.goals.map((g) => g.id)).toEqual(["g1"]);
  });

  it("reconciles acknowledged deletions while preserving deletions queued during in-flight sync", () => {
    const d1: SyncDeletion = { entityType: "NOTE", entityId: "n1", deletedAt: "2026-08-01T10:00:00Z" };
    const d2: SyncDeletion = { entityType: "TASK", entityId: "t1", deletedAt: "2026-08-01T10:00:05Z" };
    const combined = appendPendingDeletions([d1], [d2]);
    expect(reconcilePendingDeletions(combined, [d1])).toEqual([d2]);
  });
});
