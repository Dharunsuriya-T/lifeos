package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.util.List;

public record SyncRequest(
    Instant lastSyncTime,
    List<GoalDto> goals,
    List<RoadmapDto> roadmaps,
    List<RoadmapNodeDto> roadmapNodes,
    List<TaskDto> tasks,
    List<ProjectDto> projects,
    List<ProjectMilestoneDto> projectMilestones,
    List<LearningItemDto> learningItems,
    List<NoteDto> notes,
    List<JournalDto> journals,
    List<HabitDto> habits,
    List<HabitLogDto> habitLogs,
    List<TimetableDto> timetables,
    List<TimetableActivityDto> timetableActivities,
    List<WeeklyScheduleDto> weeklySchedules,
    List<TimetableOverrideDto> timetableOverrides,
    List<TimetableAssignmentDto> timetableAssignments,
    List<SyncDeletionDto> deletions
) {
    public SyncRequest(
            Instant lastSyncTime,
            List<GoalDto> goals,
            List<RoadmapDto> roadmaps,
            List<RoadmapNodeDto> roadmapNodes,
            List<TaskDto> tasks,
            List<ProjectDto> projects,
            List<ProjectMilestoneDto> projectMilestones,
            List<LearningItemDto> learningItems,
            List<NoteDto> notes,
            List<JournalDto> journals,
            List<HabitDto> habits,
            List<HabitLogDto> habitLogs,
            List<TimetableDto> timetables,
            List<TimetableActivityDto> timetableActivities,
            List<WeeklyScheduleDto> weeklySchedules,
            List<TimetableOverrideDto> timetableOverrides,
            List<TimetableAssignmentDto> timetableAssignments
    ) {
        this(
                lastSyncTime, goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones,
                learningItems, notes, journals, habits, habitLogs, timetables, timetableActivities,
                weeklySchedules, timetableOverrides, timetableAssignments, List.of()
        );
    }
}
