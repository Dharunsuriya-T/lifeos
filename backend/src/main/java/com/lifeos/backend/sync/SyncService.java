package com.lifeos.backend.sync;

import com.lifeos.backend.common.TimezoneResolver;
import com.lifeos.backend.exception.InvalidSyncReferenceException;
import com.lifeos.backend.goal.Goal;
import com.lifeos.backend.goal.GoalRepository;
import com.lifeos.backend.goal.GoalStatus;
import com.lifeos.backend.habit.Habit;
import com.lifeos.backend.habit.HabitLog;
import com.lifeos.backend.habit.HabitLogRepository;
import com.lifeos.backend.habit.HabitRepository;
import com.lifeos.backend.journal.Journal;
import com.lifeos.backend.journal.JournalRepository;
import com.lifeos.backend.learning.LearningItem;
import com.lifeos.backend.learning.LearningItemRepository;
import com.lifeos.backend.note.Note;
import com.lifeos.backend.note.NoteRepository;
import com.lifeos.backend.project.Project;
import com.lifeos.backend.project.ProjectMilestone;
import com.lifeos.backend.project.ProjectMilestoneRepository;
import com.lifeos.backend.project.ProjectRepository;
import com.lifeos.backend.roadmap.Roadmap;
import com.lifeos.backend.roadmap.RoadmapNode;
import com.lifeos.backend.roadmap.RoadmapNodeRepository;
import com.lifeos.backend.roadmap.RoadmapNodeStatus;
import com.lifeos.backend.roadmap.RoadmapRepository;
import com.lifeos.backend.sync.dto.*;
import com.lifeos.backend.task.Task;
import com.lifeos.backend.task.TaskRepository;
import com.lifeos.backend.timetable.Timetable;
import com.lifeos.backend.timetable.TimetableActivity;
import com.lifeos.backend.timetable.TimetableActivityRepository;
import com.lifeos.backend.timetable.TimetableAssignment;
import com.lifeos.backend.timetable.TimetableAssignmentRepository;
import com.lifeos.backend.timetable.TimetableOverride;
import com.lifeos.backend.timetable.TimetableOverrideRepository;
import com.lifeos.backend.timetable.TimetableRepository;
import com.lifeos.backend.timetable.WeeklySchedule;
import com.lifeos.backend.timetable.WeeklyScheduleRepository;
import com.lifeos.backend.user.User;
import com.lifeos.backend.user.UserRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SyncService {

    private final UserRepository userRepository;
    private final GoalRepository goalRepository;
    private final RoadmapRepository roadmapRepository;
    private final RoadmapNodeRepository roadmapNodeRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMilestoneRepository projectMilestoneRepository;
    private final LearningItemRepository learningItemRepository;
    private final TaskRepository taskRepository;
    private final NoteRepository noteRepository;
    private final JournalRepository journalRepository;
    private final HabitRepository habitRepository;
    private final HabitLogRepository habitLogRepository;
    private final TimetableRepository timetableRepository;
    private final TimetableActivityRepository timetableActivityRepository;
    private final WeeklyScheduleRepository weeklyScheduleRepository;
    private final TimetableOverrideRepository timetableOverrideRepository;
    private final TimetableAssignmentRepository timetableAssignmentRepository;
    private final SyncDeletionRepository syncDeletionRepository;
    private final EntityManager entityManager;

    private User getCurrentUser() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + email));
        if (!user.isEnabled()) {
            throw new AccessDeniedException("User account is disabled");
        }
        return user;
    }

    @Transactional
    public SyncResponse sync(SyncRequest request) {
        return sync(request, null);
    }

    @Transactional
    public SyncResponse sync(SyncRequest request, String timeZone) {
        User user = getCurrentUser();
        UUID userId = user.getId();
        ZoneId zoneId = TimezoneResolver.resolveZoneId(timeZone);
        Instant serverSyncTime = Instant.now();

        // 0. Process explicit deletions first (ownership-checked, transactional, idempotent)
        if (request.deletions() != null && !request.deletions().isEmpty()) {
            for (SyncDeletionDto deletion : request.deletions()) {
                if (deletion.entityType() == null || deletion.entityId() == null) {
                    throw new InvalidSyncReferenceException("Deletion entityType and entityId must not be null");
                }
                // Always stamp tombstones in server clock domain so incremental syncs (lastSyncTime) never miss deletions
                processDeletion(user, deletion.entityType(), deletion.entityId(), serverSyncTime);
            }
            entityManager.flush();
        }

        Map<String, Instant> tombstones = loadTombstoneMap(userId);

        // 1. Process Goals
        if (request.goals() != null) {
            for (GoalDto dto : request.goals()) {
                requireId(dto.id(), "Goal");
                if (isBlockedByDeletion(SyncEntityType.GOAL, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Goal> owned = goalRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    Goal goal = owned.get();
                    if (isIncomingNewer(dto.updatedAt(), goal.getUpdatedAt())) {
                        updateGoalFields(goal, dto);
                        goalRepository.save(goal);
                    }
                } else {
                    rejectIfExistsInOtherAccount(goalRepository.existsById(dto.id()), "Goal", dto.id());
                    Goal goal = new Goal();
                    goal.setId(dto.id());
                    goal.setUser(user);
                    updateGoalFields(goal, dto);
                    goalRepository.save(goal);
                }
            }
        }

        // 2. Process Roadmaps (parentRoadmapNodeId resolved after RoadmapNodes in step 3b)
        if (request.roadmaps() != null) {
            for (RoadmapDto dto : request.roadmaps()) {
                requireId(dto.id(), "Roadmap");
                if (isBlockedByDeletion(SyncEntityType.ROADMAP, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Roadmap> owned = roadmapRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    Roadmap roadmap = owned.get();
                    if (dto.goalId() != null) {
                        requireOwnedGoal(dto.goalId(), userId);
                    }
                    if (isIncomingNewer(dto.updatedAt(), roadmap.getUpdatedAt())) {
                        updateRoadmapFieldsWithoutParentNode(roadmap, dto, userId);
                        roadmapRepository.save(roadmap);
                    }
                } else {
                    Optional<Roadmap> existingAny = roadmapRepository.findById(dto.id());
                    if (existingAny.isPresent()) {
                        Roadmap existing = existingAny.get();
                        if (!existing.isPublic() || isPublicRoadmapModified(existing, dto)) {
                            throw new AccessDeniedException("Access denied to Roadmap: " + dto.id());
                        }
                        // Unmodified read-only public roadmap echoed by client sync; skip write.
                        continue;
                    }
                    Roadmap roadmap = new Roadmap();
                    roadmap.setId(dto.id());
                    roadmap.setUser(user);
                    updateRoadmapFieldsWithoutParentNode(roadmap, dto, userId);
                    roadmapRepository.save(roadmap);
                }
            }
        }

        // 3. Process Roadmap Nodes
        if (request.roadmapNodes() != null) {
            for (RoadmapNodeDto dto : request.roadmapNodes()) {
                requireId(dto.id(), "RoadmapNode");
                if (isBlockedByDeletion(SyncEntityType.ROADMAP_NODE, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<RoadmapNode> owned = roadmapNodeRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    RoadmapNode node = owned.get();
                    requireOwnedRoadmap(dto.roadmapId(), userId);
                    if (isIncomingNewer(dto.updatedAt(), node.getUpdatedAt())) {
                        updateRoadmapNodeFieldsWithoutParent(node, dto, userId);
                        roadmapNodeRepository.save(node);
                    }
                } else {
                    Optional<RoadmapNode> existingAny = roadmapNodeRepository.findById(dto.id());
                    if (existingAny.isPresent()) {
                        RoadmapNode existing = existingAny.get();
                        if (existing.getRoadmap() == null || !existing.getRoadmap().isPublic()
                                || isPublicRoadmapNodeModified(existing, dto)) {
                            throw new AccessDeniedException("Access denied to RoadmapNode: " + dto.id());
                        }
                        // Unmodified read-only public roadmap node echoed by client sync; skip write.
                        continue;
                    }
                    RoadmapNode node = new RoadmapNode();
                    node.setId(dto.id());
                    updateRoadmapNodeFieldsWithoutParent(node, dto, userId);
                    roadmapNodeRepository.save(node);
                }
            }

            // Second pass: resolve parentNodeId for owned nodes (supports out-of-order batches)
            for (RoadmapNodeDto dto : request.roadmapNodes()) {
                if (isBlockedByDeletion(SyncEntityType.ROADMAP_NODE, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<RoadmapNode> owned = roadmapNodeRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isEmpty()) {
                    continue; // Public read-only echo already handled above
                }
                RoadmapNode node = owned.get();
                if (dto.parentNodeId() != null) {
                    if (dto.parentNodeId().equals(dto.id())) {
                        throw new InvalidSyncReferenceException("RoadmapNode cannot be its own parent: " + dto.id());
                    }
                    RoadmapNode parentNode = requireOwnedRoadmapNode(dto.parentNodeId(), userId);
                    if (!parentNode.getRoadmap().getId().equals(node.getRoadmap().getId())) {
                        throw new InvalidSyncReferenceException("Parent RoadmapNode must belong to the same Roadmap");
                    }
                    if (isIncomingNewer(dto.updatedAt(), node.getUpdatedAt()) || node.getParentNode() == null) {
                        node.setParentNode(parentNode);
                        roadmapNodeRepository.save(node);
                    }
                } else if (isIncomingNewer(dto.updatedAt(), node.getUpdatedAt())) {
                    node.setParentNode(null);
                    roadmapNodeRepository.save(node);
                }
            }
        }

        // 3b. Resolve parentRoadmapNodeId for owned Roadmaps
        if (request.roadmaps() != null) {
            for (RoadmapDto dto : request.roadmaps()) {
                if (isBlockedByDeletion(SyncEntityType.ROADMAP, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Roadmap> owned = roadmapRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isEmpty()) {
                    continue; // Public read-only echo already handled above
                }
                Roadmap roadmap = owned.get();
                if (dto.parentRoadmapNodeId() != null) {
                    RoadmapNode parentNode = requireOwnedRoadmapNode(dto.parentRoadmapNodeId(), userId);
                    if (parentNode.getRoadmap().getId().equals(roadmap.getId())) {
                        throw new InvalidSyncReferenceException("Roadmap cannot reference one of its own nodes as parentRoadmapNodeId");
                    }
                    if (isIncomingNewer(dto.updatedAt(), roadmap.getUpdatedAt()) || roadmap.getParentRoadmapNodeId() == null) {
                        roadmap.setParentRoadmapNodeId(parentNode.getId());
                        roadmapRepository.save(roadmap);
                    }
                } else if (isIncomingNewer(dto.updatedAt(), roadmap.getUpdatedAt())) {
                    roadmap.setParentRoadmapNodeId(null);
                    roadmapRepository.save(roadmap);
                }
            }
        }

        // 4. Process Projects
        if (request.projects() != null) {
            for (ProjectDto dto : request.projects()) {
                requireId(dto.id(), "Project");
                if (isBlockedByDeletion(SyncEntityType.PROJECT, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Project> owned = projectRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    Project project = owned.get();
                    if (dto.goalId() != null) {
                        requireOwnedGoal(dto.goalId(), userId);
                    }
                    if (isIncomingNewer(dto.updatedAt(), project.getUpdatedAt())) {
                        updateProjectFields(project, dto, userId);
                        projectRepository.save(project);
                    }
                } else {
                    rejectIfExistsInOtherAccount(projectRepository.existsById(dto.id()), "Project", dto.id());
                    Project project = new Project();
                    project.setId(dto.id());
                    project.setUser(user);
                    updateProjectFields(project, dto, userId);
                    projectRepository.save(project);
                }
            }
        }

        // 5. Process Project Milestones
        if (request.projectMilestones() != null) {
            for (ProjectMilestoneDto dto : request.projectMilestones()) {
                requireId(dto.id(), "ProjectMilestone");
                if (isBlockedByDeletion(SyncEntityType.PROJECT_MILESTONE, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<ProjectMilestone> owned = projectMilestoneRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    ProjectMilestone milestone = owned.get();
                    requireOwnedProject(dto.projectId(), userId);
                    if (isIncomingNewer(dto.updatedAt(), milestone.getUpdatedAt())) {
                        updateProjectMilestoneFields(milestone, dto, userId);
                        projectMilestoneRepository.save(milestone);
                    }
                } else {
                    rejectIfExistsInOtherAccount(projectMilestoneRepository.existsById(dto.id()), "ProjectMilestone", dto.id());
                    ProjectMilestone milestone = new ProjectMilestone();
                    milestone.setId(dto.id());
                    updateProjectMilestoneFields(milestone, dto, userId);
                    projectMilestoneRepository.save(milestone);
                }
            }
        }

        // 6. Process Learning Items
        if (request.learningItems() != null) {
            for (LearningItemDto dto : request.learningItems()) {
                requireId(dto.id(), "LearningItem");
                if (isBlockedByDeletion(SyncEntityType.LEARNING_ITEM, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<LearningItem> owned = learningItemRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    LearningItem item = owned.get();
                    validateLearningItemReferences(dto, userId);
                    if (isIncomingNewer(dto.updatedAt(), item.getUpdatedAt())) {
                        updateLearningItemFields(item, dto, userId);
                        learningItemRepository.save(item);
                    }
                } else {
                    rejectIfExistsInOtherAccount(learningItemRepository.existsById(dto.id()), "LearningItem", dto.id());
                    LearningItem item = new LearningItem();
                    item.setId(dto.id());
                    item.setUser(user);
                    updateLearningItemFields(item, dto, userId);
                    learningItemRepository.save(item);
                }
            }
        }

        // 7. Process Tasks (parentTaskId & dependencyIds resolved in second pass)
        if (request.tasks() != null) {
            for (TaskDto dto : request.tasks()) {
                requireId(dto.id(), "Task");
                if (isBlockedByDeletion(SyncEntityType.TASK, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Task> owned = taskRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    Task task = owned.get();
                    validateTaskReferences(dto, userId);
                    if (isIncomingNewer(dto.updatedAt(), task.getUpdatedAt())) {
                        updateTaskFieldsWithoutSelfRefs(task, dto, userId);
                        taskRepository.save(task);
                    }
                } else {
                    rejectIfExistsInOtherAccount(taskRepository.existsById(dto.id()), "Task", dto.id());
                    Task task = new Task();
                    task.setId(dto.id());
                    task.setUser(user);
                    updateTaskFieldsWithoutSelfRefs(task, dto, userId);
                    taskRepository.save(task);
                }
            }

            // Second pass: resolve parentTask and task dependencies with strict ownership checks
            for (TaskDto dto : request.tasks()) {
                if (isBlockedByDeletion(SyncEntityType.TASK, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Task task = requireOwnedTask(dto.id(), userId);
                boolean shouldUpdateParent = isIncomingNewer(dto.updatedAt(), task.getUpdatedAt()) || task.getParentTask() == null;

                if (dto.parentTaskId() != null) {
                    if (dto.parentTaskId().equals(dto.id())) {
                        throw new InvalidSyncReferenceException("Task cannot be its own parent: " + dto.id());
                    }
                    Task parentTask = requireOwnedTask(dto.parentTaskId(), userId);
                    if (shouldUpdateParent) {
                        task.setParentTask(parentTask);
                    }
                } else if (isIncomingNewer(dto.updatedAt(), task.getUpdatedAt())) {
                    task.setParentTask(null);
                }

                if (dto.dependencyIds() != null) {
                    Set<Task> dependencies = new HashSet<>();
                    for (UUID depId : dto.dependencyIds()) {
                        if (depId == null) {
                            throw new InvalidSyncReferenceException("Task dependency id must not be null");
                        }
                        if (depId.equals(dto.id())) {
                            throw new InvalidSyncReferenceException("Task cannot depend on itself: " + dto.id());
                        }
                        dependencies.add(requireOwnedTask(depId, userId));
                    }
                    task.setDependencies(dependencies);
                }
                taskRepository.save(task);
            }
        }

        // 8. Process Notes
        if (request.notes() != null) {
            for (NoteDto dto : request.notes()) {
                requireId(dto.id(), "Note");
                if (isBlockedByDeletion(SyncEntityType.NOTE, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Note> owned = noteRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    Note note = owned.get();
                    validateNoteReferences(dto, userId);
                    if (isIncomingNewer(dto.updatedAt(), note.getUpdatedAt())) {
                        updateNoteFields(note, dto, userId);
                        noteRepository.save(note);
                    }
                } else {
                    rejectIfExistsInOtherAccount(noteRepository.existsById(dto.id()), "Note", dto.id());
                    Note note = new Note();
                    note.setId(dto.id());
                    note.setUser(user);
                    updateNoteFields(note, dto, userId);
                    noteRepository.save(note);
                }
            }
        }

        // 9. Process Journals
        if (request.journals() != null) {
            for (JournalDto dto : request.journals()) {
                requireId(dto.id(), "Journal");
                if (isBlockedByDeletion(SyncEntityType.JOURNAL, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Journal> owned = journalRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    Journal journal = owned.get();
                    if (isIncomingNewer(dto.updatedAt(), journal.getUpdatedAt())) {
                        updateJournalFields(journal, dto);
                        journalRepository.save(journal);
                    }
                } else {
                    rejectIfExistsInOtherAccount(journalRepository.existsById(dto.id()), "Journal", dto.id());
                    Journal journal = new Journal();
                    journal.setId(dto.id());
                    journal.setUser(user);
                    updateJournalFields(journal, dto);
                    journalRepository.save(journal);
                }
            }
        }

        // 10. Process Habits
        if (request.habits() != null) {
            for (HabitDto dto : request.habits()) {
                requireId(dto.id(), "Habit");
                if (isBlockedByDeletion(SyncEntityType.HABIT, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Habit> owned = habitRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    Habit habit = owned.get();
                    if (isIncomingNewer(dto.updatedAt(), habit.getUpdatedAt())) {
                        updateHabitFields(habit, dto);
                        habitRepository.save(habit);
                    }
                } else {
                    rejectIfExistsInOtherAccount(habitRepository.existsById(dto.id()), "Habit", dto.id());
                    Habit habit = new Habit();
                    habit.setId(dto.id());
                    habit.setUser(user);
                    updateHabitFields(habit, dto);
                    habitRepository.save(habit);
                }
            }
        }

        // 11. Process Habit Logs
        if (request.habitLogs() != null) {
            for (HabitLogDto dto : request.habitLogs()) {
                requireId(dto.id(), "HabitLog");
                if (isBlockedByDeletion(SyncEntityType.HABIT_LOG, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<HabitLog> owned = habitLogRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    HabitLog log = owned.get();
                    requireOwnedHabit(dto.habitId(), userId);
                    if (isIncomingNewer(dto.updatedAt(), log.getUpdatedAt())) {
                        updateHabitLogFields(log, dto, userId);
                        habitLogRepository.save(log);
                    }
                } else {
                    rejectIfExistsInOtherAccount(habitLogRepository.existsById(dto.id()), "HabitLog", dto.id());
                    HabitLog log = new HabitLog();
                    log.setId(dto.id());
                    updateHabitLogFields(log, dto, userId);
                    habitLogRepository.save(log);
                }
            }
        }

        // 12. Process Timetables
        if (request.timetables() != null) {
            for (TimetableDto dto : request.timetables()) {
                requireId(dto.id(), "Timetable");
                if (isBlockedByDeletion(SyncEntityType.TIMETABLE, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<Timetable> owned = timetableRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    Timetable timetable = owned.get();
                    if (isIncomingNewer(dto.updatedAt(), timetable.getUpdatedAt())) {
                        updateTimetableFields(timetable, dto);
                        timetableRepository.save(timetable);
                    }
                } else {
                    rejectIfExistsInOtherAccount(timetableRepository.existsById(dto.id()), "Timetable", dto.id());
                    Timetable timetable = new Timetable();
                    timetable.setId(dto.id());
                    timetable.setUser(user);
                    updateTimetableFields(timetable, dto);
                    timetableRepository.save(timetable);
                }
            }
        }

        // 13. Process Timetable Activities
        if (request.timetableActivities() != null) {
            for (TimetableActivityDto dto : request.timetableActivities()) {
                requireId(dto.id(), "TimetableActivity");
                if (isBlockedByDeletion(SyncEntityType.TIMETABLE_ACTIVITY, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<TimetableActivity> owned = timetableActivityRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    TimetableActivity activity = owned.get();
                    requireOwnedTimetable(dto.timetableId(), userId);
                    if (isIncomingNewer(dto.updatedAt(), activity.getUpdatedAt())) {
                        updateTimetableActivityFields(activity, dto, userId);
                        timetableActivityRepository.save(activity);
                    }
                } else {
                    rejectIfExistsInOtherAccount(timetableActivityRepository.existsById(dto.id()), "TimetableActivity", dto.id());
                    TimetableActivity activity = new TimetableActivity();
                    activity.setId(dto.id());
                    updateTimetableActivityFields(activity, dto, userId);
                    timetableActivityRepository.save(activity);
                }
            }
        }

        // 14. Process Weekly Schedules
        if (request.weeklySchedules() != null) {
            for (WeeklyScheduleDto dto : request.weeklySchedules()) {
                requireId(dto.id(), "WeeklySchedule");
                if (isBlockedByDeletion(SyncEntityType.WEEKLY_SCHEDULE, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<WeeklySchedule> owned = weeklyScheduleRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    WeeklySchedule schedule = owned.get();
                    requireOwnedTimetable(dto.timetableId(), userId);
                    if (isIncomingNewer(dto.updatedAt(), schedule.getUpdatedAt())) {
                        updateWeeklyScheduleFields(schedule, dto, userId);
                        weeklyScheduleRepository.save(schedule);
                    }
                } else {
                    rejectIfExistsInOtherAccount(weeklyScheduleRepository.existsById(dto.id()), "WeeklySchedule", dto.id());
                    WeeklySchedule schedule = new WeeklySchedule();
                    schedule.setId(dto.id());
                    schedule.setUser(user);
                    updateWeeklyScheduleFields(schedule, dto, userId);
                    weeklyScheduleRepository.save(schedule);
                }
            }
        }

        // 15. Process Timetable Overrides
        if (request.timetableOverrides() != null) {
            for (TimetableOverrideDto dto : request.timetableOverrides()) {
                requireId(dto.id(), "TimetableOverride");
                if (isBlockedByDeletion(SyncEntityType.TIMETABLE_OVERRIDE, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<TimetableOverride> owned = timetableOverrideRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    TimetableOverride override = owned.get();
                    if (dto.timetableId() != null) {
                        requireOwnedTimetable(dto.timetableId(), userId);
                    }
                    if (isIncomingNewer(dto.updatedAt(), override.getUpdatedAt())) {
                        updateTimetableOverrideFields(override, dto, userId);
                        timetableOverrideRepository.save(override);
                    }
                } else {
                    rejectIfExistsInOtherAccount(timetableOverrideRepository.existsById(dto.id()), "TimetableOverride", dto.id());
                    TimetableOverride override = new TimetableOverride();
                    override.setId(dto.id());
                    override.setUser(user);
                    updateTimetableOverrideFields(override, dto, userId);
                    timetableOverrideRepository.save(override);
                }
            }
        }

        // 16. Process Timetable Assignments
        if (request.timetableAssignments() != null) {
            for (TimetableAssignmentDto dto : request.timetableAssignments()) {
                requireId(dto.id(), "TimetableAssignment");
                if (isBlockedByDeletion(SyncEntityType.TIMETABLE_ASSIGNMENT, dto.id(), dto.updatedAt(), tombstones)) {
                    continue;
                }
                Optional<TimetableAssignment> owned = timetableAssignmentRepository.findByIdAndUserId(dto.id(), userId);
                if (owned.isPresent()) {
                    TimetableAssignment assignment = owned.get();
                    requireOwnedTimetable(dto.timetableId(), userId);
                    if (isIncomingNewer(dto.updatedAt(), assignment.getUpdatedAt())) {
                        updateTimetableAssignmentFields(assignment, dto, userId);
                        timetableAssignmentRepository.save(assignment);
                    }
                } else {
                    rejectIfExistsInOtherAccount(timetableAssignmentRepository.existsById(dto.id()), "TimetableAssignment", dto.id());
                    TimetableAssignment assignment = new TimetableAssignment();
                    assignment.setId(dto.id());
                    assignment.setUser(user);
                    updateTimetableAssignmentFields(assignment, dto, userId);
                    timetableAssignmentRepository.save(assignment);
                }
            }
        }

        // Trigger automatic progress recalculations
        recalculateProgressForUser(user, zoneId);

        // Fetch updates from database
        Instant queryTime = request.lastSyncTime() != null
                ? request.lastSyncTime()
                : Instant.EPOCH;

        List<GoalDto> dbGoals = goalRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapGoalToDto).collect(Collectors.toList());

        List<RoadmapDto> dbRoadmaps = roadmapRepository.findByUserOrPublicAndUpdatedAtAfter(user, queryTime).stream()
                .map(r -> mapRoadmapToDto(r, userId)).collect(Collectors.toList());

        List<RoadmapNodeDto> dbNodes = roadmapNodeRepository.findByUserOrPublicAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapRoadmapNodeToDto).collect(Collectors.toList());

        List<ProjectDto> dbProjects = projectRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapProjectToDto).collect(Collectors.toList());

        List<ProjectMilestoneDto> dbMilestones = projectMilestoneRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapProjectMilestoneToDto).collect(Collectors.toList());

        List<LearningItemDto> dbLearning = learningItemRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapLearningItemToDto).collect(Collectors.toList());

        List<TaskDto> dbTasks = taskRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapTaskToDto).collect(Collectors.toList());

        List<NoteDto> dbNotes = noteRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapNoteToDto).collect(Collectors.toList());

        List<JournalDto> dbJournals = journalRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapJournalToDto).collect(Collectors.toList());

        List<HabitDto> dbHabits = habitRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapHabitToDto).collect(Collectors.toList());

        List<HabitLogDto> dbHabitLogs = habitLogRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapHabitLogToDto).collect(Collectors.toList());

        List<TimetableDto> dbTimetables = timetableRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapTimetableToDto).collect(Collectors.toList());

        List<TimetableActivityDto> dbActivities = timetableActivityRepository.findByTimetableUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapTimetableActivityToDto).collect(Collectors.toList());

        List<WeeklyScheduleDto> dbSchedules = weeklyScheduleRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapWeeklyScheduleToDto).collect(Collectors.toList());

        List<TimetableOverrideDto> dbOverrides = timetableOverrideRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapTimetableOverrideToDto).collect(Collectors.toList());

        List<TimetableAssignmentDto> dbAssignments = timetableAssignmentRepository.findByUserAndUpdatedAtAfter(user, queryTime).stream()
                .map(this::mapTimetableAssignmentToDto).collect(Collectors.toList());

        List<SyncDeletionDto> dbDeletions = syncDeletionRepository.findByUserOrPublicAndDeletedAtAfter(user, queryTime).stream()
                .map(sd -> new SyncDeletionDto(sd.getEntityType(), sd.getEntityId(), sd.getDeletedAt()))
                .collect(Collectors.toList());

        return new SyncResponse(
                serverSyncTime,
                dbGoals,
                dbRoadmaps,
                dbNodes,
                dbTasks,
                dbProjects,
                dbMilestones,
                dbLearning,
                dbNotes,
                dbJournals,
                dbHabits,
                dbHabitLogs,
                dbTimetables,
                dbActivities,
                dbSchedules,
                dbOverrides,
                dbAssignments,
                dbDeletions
        );
    }

    // --- Deletion & Tombstone Helpers ---

    private Map<String, Instant> loadTombstoneMap(UUID userId) {
        Map<String, Instant> map = new HashMap<>();
        for (SyncDeletion sd : syncDeletionRepository.findByUserId(userId)) {
            map.put(sd.getEntityType().name() + ":" + sd.getEntityId(), sd.getDeletedAt());
        }
        return map;
    }

    private boolean isBlockedByDeletion(
            SyncEntityType type,
            UUID entityId,
            Instant incomingUpdatedAt,
            Map<String, Instant> tombstones
    ) {
        Instant deletedAt = tombstones.get(type.name() + ":" + entityId);
        if (deletedAt == null) {
            return false;
        }
        return incomingUpdatedAt == null || !incomingUpdatedAt.isAfter(deletedAt);
    }

    private void recordDeletion(User user, SyncEntityType entityType, UUID entityId, boolean isPublic, Instant deletedAt) {
        Optional<SyncDeletion> existing = syncDeletionRepository.findByUserIdAndEntityTypeAndEntityId(
                user.getId(), entityType, entityId);
        if (existing.isPresent()) {
            SyncDeletion sd = existing.get();
            if (deletedAt.isAfter(sd.getDeletedAt())) {
                sd.setDeletedAt(deletedAt);
            }
            sd.setPublic(sd.isPublic() || isPublic);
            syncDeletionRepository.save(sd);
            return;
        }
        SyncDeletion sd = new SyncDeletion();
        sd.setId(UUID.randomUUID());
        sd.setUser(user);
        sd.setEntityType(entityType);
        sd.setEntityId(entityId);
        sd.setPublic(isPublic);
        sd.setDeletedAt(deletedAt);
        syncDeletionRepository.save(sd);
    }

    private void processDeletion(User user, SyncEntityType entityType, UUID entityId, Instant deletedAt) {
        UUID userId = user.getId();
        switch (entityType) {
            case GOAL -> {
                Optional<Goal> owned = goalRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    deleteGoalSafely(user, owned.get(), deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(goalRepository.existsById(entityId), "Goal", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case ROADMAP -> {
                Optional<Roadmap> owned = roadmapRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    deleteRoadmapSafely(user, owned.get(), deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(roadmapRepository.existsById(entityId), "Roadmap", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case ROADMAP_NODE -> {
                Optional<RoadmapNode> owned = roadmapNodeRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    deleteRoadmapNodeSafely(user, owned.get(), deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(roadmapNodeRepository.existsById(entityId), "RoadmapNode", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case PROJECT -> {
                Optional<Project> owned = projectRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    deleteProjectSafely(user, owned.get(), deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(projectRepository.existsById(entityId), "Project", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case PROJECT_MILESTONE -> {
                Optional<ProjectMilestone> owned = projectMilestoneRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    projectMilestoneRepository.delete(owned.get());
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(projectMilestoneRepository.existsById(entityId), "ProjectMilestone", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case LEARNING_ITEM -> {
                Optional<LearningItem> owned = learningItemRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    LearningItem item = owned.get();
                    for (Note note : noteRepository.findByUser(user)) {
                        if (note.getLearningItem() != null && note.getLearningItem().getId().equals(entityId)) {
                            note.setLearningItem(null);
                            noteRepository.save(note);
                        }
                    }
                    learningItemRepository.delete(item);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(learningItemRepository.existsById(entityId), "LearningItem", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case TASK -> {
                Optional<Task> owned = taskRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    deleteTaskSafely(user, owned.get(), deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(taskRepository.existsById(entityId), "Task", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case NOTE -> {
                Optional<Note> owned = noteRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    noteRepository.delete(owned.get());
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(noteRepository.existsById(entityId), "Note", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case JOURNAL -> {
                Optional<Journal> owned = journalRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    journalRepository.delete(owned.get());
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(journalRepository.existsById(entityId), "Journal", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case HABIT -> {
                Optional<Habit> owned = habitRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    Habit habit = owned.get();
                    for (HabitLog log : habitLogRepository.findByHabit(habit)) {
                        habitLogRepository.delete(log);
                        recordDeletion(user, SyncEntityType.HABIT_LOG, log.getId(), false, deletedAt);
                    }
                    habitRepository.delete(habit);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(habitRepository.existsById(entityId), "Habit", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case HABIT_LOG -> {
                Optional<HabitLog> owned = habitLogRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    habitLogRepository.delete(owned.get());
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(habitLogRepository.existsById(entityId), "HabitLog", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case TIMETABLE -> {
                Optional<Timetable> owned = timetableRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    deleteTimetableSafely(user, owned.get(), deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(timetableRepository.existsById(entityId), "Timetable", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case TIMETABLE_ACTIVITY -> {
                Optional<TimetableActivity> owned = timetableActivityRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    timetableActivityRepository.delete(owned.get());
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(timetableActivityRepository.existsById(entityId), "TimetableActivity", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case WEEKLY_SCHEDULE -> {
                Optional<WeeklySchedule> owned = weeklyScheduleRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    weeklyScheduleRepository.delete(owned.get());
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(weeklyScheduleRepository.existsById(entityId), "WeeklySchedule", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case TIMETABLE_OVERRIDE -> {
                Optional<TimetableOverride> owned = timetableOverrideRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    timetableOverrideRepository.delete(owned.get());
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(timetableOverrideRepository.existsById(entityId), "TimetableOverride", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
            case TIMETABLE_ASSIGNMENT -> {
                Optional<TimetableAssignment> owned = timetableAssignmentRepository.findByIdAndUserId(entityId, userId);
                if (owned.isPresent()) {
                    timetableAssignmentRepository.delete(owned.get());
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                } else {
                    rejectIfExistsInOtherAccount(timetableAssignmentRepository.existsById(entityId), "TimetableAssignment", entityId);
                    recordDeletion(user, entityType, entityId, false, deletedAt);
                }
            }
        }
    }

    private void deleteGoalSafely(User user, Goal goal, Instant deletedAt) {
        UUID goalId = goal.getId();
        for (Project project : projectRepository.findByUser(user)) {
            if (project.getGoal() != null && project.getGoal().getId().equals(goalId)) {
                project.setGoal(null);
                projectRepository.save(project);
            }
        }
        for (LearningItem item : learningItemRepository.findByUser(user)) {
            if (item.getGoal() != null && item.getGoal().getId().equals(goalId)) {
                item.setGoal(null);
                learningItemRepository.save(item);
            }
        }
        for (Task task : taskRepository.findByUser(user)) {
            if (task.getGoal() != null && task.getGoal().getId().equals(goalId)) {
                task.setGoal(null);
                taskRepository.save(task);
            }
        }
        for (Note note : noteRepository.findByUser(user)) {
            if (note.getGoal() != null && note.getGoal().getId().equals(goalId)) {
                note.setGoal(null);
                noteRepository.save(note);
            }
        }
        for (Roadmap roadmap : roadmapRepository.findByUser(user)) {
            if (roadmap.getGoal() != null && roadmap.getGoal().getId().equals(goalId)) {
                deleteRoadmapSafely(user, roadmap, deletedAt);
            }
        }
        goalRepository.delete(goal);
        recordDeletion(user, SyncEntityType.GOAL, goalId, false, deletedAt);
    }

    private void deleteRoadmapSafely(User user, Roadmap roadmap, Instant deletedAt) {
        List<RoadmapNode> nodes = roadmapNodeRepository.findByRoadmap(roadmap);
        for (RoadmapNode node : nodes) {
            unlinkRoadmapNodeDependents(user, node);
            node.setParentNode(null);
            roadmapNodeRepository.save(node);
        }
        entityManager.flush();
        for (RoadmapNode node : nodes) {
            roadmapNodeRepository.delete(node);
            recordDeletion(user, SyncEntityType.ROADMAP_NODE, node.getId(), roadmap.isPublic(), deletedAt);
        }
        roadmapRepository.delete(roadmap);
        recordDeletion(user, SyncEntityType.ROADMAP, roadmap.getId(), roadmap.isPublic(), deletedAt);
    }

    private void deleteRoadmapNodeSafely(User user, RoadmapNode node, Instant deletedAt) {
        unlinkRoadmapNodeDependents(user, node);
        if (node.getRoadmap() != null) {
            for (RoadmapNode sibling : roadmapNodeRepository.findByRoadmap(node.getRoadmap())) {
                if (sibling.getParentNode() != null && sibling.getParentNode().getId().equals(node.getId())) {
                    sibling.setParentNode(null);
                    roadmapNodeRepository.save(sibling);
                }
            }
        }
        entityManager.flush();
        boolean isPublic = node.getRoadmap() != null && node.getRoadmap().isPublic();
        roadmapNodeRepository.delete(node);
        recordDeletion(user, SyncEntityType.ROADMAP_NODE, node.getId(), isPublic, deletedAt);
    }

    private void unlinkRoadmapNodeDependents(User user, RoadmapNode node) {
        UUID nodeId = node.getId();
        for (Roadmap r : roadmapRepository.findByUser(user)) {
            if (nodeId.equals(r.getParentRoadmapNodeId())) {
                r.setParentRoadmapNodeId(null);
                roadmapRepository.save(r);
            }
        }
        for (LearningItem item : learningItemRepository.findByUser(user)) {
            if (item.getRoadmapNode() != null && item.getRoadmapNode().getId().equals(nodeId)) {
                item.setRoadmapNode(null);
                learningItemRepository.save(item);
            }
        }
        for (Task task : taskRepository.findByUser(user)) {
            if (task.getRoadmapNode() != null && task.getRoadmapNode().getId().equals(nodeId)) {
                task.setRoadmapNode(null);
                taskRepository.save(task);
            }
        }
        for (Note note : noteRepository.findByUser(user)) {
            if (note.getRoadmapNode() != null && note.getRoadmapNode().getId().equals(nodeId)) {
                note.setRoadmapNode(null);
                noteRepository.save(note);
            }
        }
    }

    private void deleteProjectSafely(User user, Project project, Instant deletedAt) {
        UUID projectId = project.getId();
        for (Task task : taskRepository.findByUser(user)) {
            if (task.getProject() != null && task.getProject().getId().equals(projectId)) {
                task.setProject(null);
                taskRepository.save(task);
            }
        }
        for (Note note : noteRepository.findByUser(user)) {
            if (note.getProject() != null && note.getProject().getId().equals(projectId)) {
                note.setProject(null);
                noteRepository.save(note);
            }
        }
        for (ProjectMilestone milestone : projectMilestoneRepository.findByProject(project)) {
            projectMilestoneRepository.delete(milestone);
            recordDeletion(user, SyncEntityType.PROJECT_MILESTONE, milestone.getId(), false, deletedAt);
        }
        projectRepository.delete(project);
        recordDeletion(user, SyncEntityType.PROJECT, projectId, false, deletedAt);
    }

    private void deleteTaskSafely(User user, Task task, Instant deletedAt) {
        UUID taskId = task.getId();
        List<Task> userTasks = taskRepository.findByUser(user);
        for (Task other : userTasks) {
            if (other.getDependencies().removeIf(d -> d.getId().equals(taskId))) {
                taskRepository.save(other);
            }
        }
        for (Task child : userTasks) {
            if (child.getParentTask() != null && child.getParentTask().getId().equals(taskId)) {
                deleteTaskSafely(user, child, deletedAt);
            }
        }
        for (Note note : noteRepository.findByUser(user)) {
            if (note.getTask() != null && note.getTask().getId().equals(taskId)) {
                note.setTask(null);
                noteRepository.save(note);
            }
        }
        entityManager.flush();
        if (taskRepository.existsById(taskId)) {
            taskRepository.delete(task);
            recordDeletion(user, SyncEntityType.TASK, taskId, false, deletedAt);
        }
    }

    private void deleteTimetableSafely(User user, Timetable timetable, Instant deletedAt) {
        UUID ttId = timetable.getId();
        for (TimetableOverride override : timetableOverrideRepository.findByUser(user)) {
            if (override.getTimetable() != null && override.getTimetable().getId().equals(ttId)) {
                override.setTimetable(null);
                timetableOverrideRepository.save(override);
            }
        }
        for (TimetableActivity act : timetableActivityRepository.findByTimetable(timetable)) {
            timetableActivityRepository.delete(act);
            recordDeletion(user, SyncEntityType.TIMETABLE_ACTIVITY, act.getId(), false, deletedAt);
        }
        for (WeeklySchedule ws : weeklyScheduleRepository.findByUser(user)) {
            if (ws.getTimetable().getId().equals(ttId)) {
                weeklyScheduleRepository.delete(ws);
                recordDeletion(user, SyncEntityType.WEEKLY_SCHEDULE, ws.getId(), false, deletedAt);
            }
        }
        for (TimetableAssignment assign : timetableAssignmentRepository.findByUser(user)) {
            if (assign.getTimetable().getId().equals(ttId)) {
                timetableAssignmentRepository.delete(assign);
                recordDeletion(user, SyncEntityType.TIMETABLE_ASSIGNMENT, assign.getId(), false, deletedAt);
            }
        }
        timetableRepository.delete(timetable);
        recordDeletion(user, SyncEntityType.TIMETABLE, ttId, false, deletedAt);
    }

    // --- Ownership & Reference Validation Helpers ---

    private void requireId(UUID id, String entityName) {
        if (id == null) {
            throw new InvalidSyncReferenceException(entityName + " id must not be null");
        }
    }

    private boolean isIncomingNewer(Instant incoming, Instant existing) {
        if (incoming == null) {
            return false;
        }
        return existing == null || incoming.isAfter(existing);
    }

    private void rejectIfExistsInOtherAccount(boolean exists, String entityName, UUID id) {
        if (exists) {
            throw new AccessDeniedException("Access denied to " + entityName + ": " + id);
        }
    }

    private <T> T requireOwnedEntity(
            UUID id,
            String entityName,
            Function<UUID, Optional<T>> ownedLookup,
            Predicate<UUID> existsCheck
    ) {
        if (id == null) {
            throw new InvalidSyncReferenceException(entityName + " id must not be null");
        }
        Optional<T> owned = ownedLookup.apply(id);
        if (owned.isPresent()) {
            return owned.get();
        }
        if (existsCheck.test(id)) {
            throw new AccessDeniedException("Access denied to referenced " + entityName + ": " + id);
        }
        throw new InvalidSyncReferenceException("Referenced " + entityName + " does not exist: " + id);
    }

    private Goal requireOwnedGoal(UUID id, UUID userId) {
        return requireOwnedEntity(id, "Goal", ref -> goalRepository.findByIdAndUserId(ref, userId), goalRepository::existsById);
    }

    private Roadmap requireOwnedRoadmap(UUID id, UUID userId) {
        return requireOwnedEntity(id, "Roadmap", ref -> roadmapRepository.findByIdAndUserId(ref, userId), roadmapRepository::existsById);
    }

    private RoadmapNode requireOwnedRoadmapNode(UUID id, UUID userId) {
        return requireOwnedEntity(id, "RoadmapNode", ref -> roadmapNodeRepository.findByIdAndUserId(ref, userId), roadmapNodeRepository::existsById);
    }

    private Project requireOwnedProject(UUID id, UUID userId) {
        return requireOwnedEntity(id, "Project", ref -> projectRepository.findByIdAndUserId(ref, userId), projectRepository::existsById);
    }

    private LearningItem requireOwnedLearningItem(UUID id, UUID userId) {
        return requireOwnedEntity(id, "LearningItem", ref -> learningItemRepository.findByIdAndUserId(ref, userId), learningItemRepository::existsById);
    }

    private Task requireOwnedTask(UUID id, UUID userId) {
        return requireOwnedEntity(id, "Task", ref -> taskRepository.findByIdAndUserId(ref, userId), taskRepository::existsById);
    }

    private Habit requireOwnedHabit(UUID id, UUID userId) {
        return requireOwnedEntity(id, "Habit", ref -> habitRepository.findByIdAndUserId(ref, userId), habitRepository::existsById);
    }

    private Timetable requireOwnedTimetable(UUID id, UUID userId) {
        return requireOwnedEntity(id, "Timetable", ref -> timetableRepository.findByIdAndUserId(ref, userId), timetableRepository::existsById);
    }

    private boolean isPublicRoadmapModified(Roadmap existing, RoadmapDto dto) {
        if (isIncomingNewer(dto.updatedAt(), existing.getUpdatedAt())) {
            return true;
        }
        if (dto.goalId() != null || dto.parentRoadmapNodeId() != null) {
            return !Objects.equals(existing.getParentRoadmapNodeId(), dto.parentRoadmapNodeId()) || dto.goalId() != null;
        }
        return !Objects.equals(existing.getTitle(), dto.title())
                || !Objects.equals(existing.getDescription(), dto.description())
                || existing.isTemplate() != dto.isTemplate()
                || existing.isPublic() != dto.isPublic();
    }

    private boolean isPublicRoadmapNodeModified(RoadmapNode existing, RoadmapNodeDto dto) {
        if (isIncomingNewer(dto.updatedAt(), existing.getUpdatedAt())) {
            return true;
        }
        UUID existingRoadmapId = existing.getRoadmap() != null ? existing.getRoadmap().getId() : null;
        UUID existingParentNodeId = existing.getParentNode() != null ? existing.getParentNode().getId() : null;
        return !Objects.equals(existingRoadmapId, dto.roadmapId())
                || !Objects.equals(existingParentNodeId, dto.parentNodeId())
                || !Objects.equals(existing.getTitle(), dto.title())
                || !Objects.equals(existing.getDescription(), dto.description())
                || !Objects.equals(existing.getResources(), dto.resources())
                || existing.getStatus() != dto.status()
                || existing.getOrderIndex() != dto.orderIndex()
                || !Objects.equals(existing.getDeadline(), dto.deadline())
                || existing.getProgress() != dto.progress();
    }

    private void validateLearningItemReferences(LearningItemDto dto, UUID userId) {
        if (dto.goalId() != null) {
            requireOwnedGoal(dto.goalId(), userId);
        }
        if (dto.roadmapNodeId() != null) {
            requireOwnedRoadmapNode(dto.roadmapNodeId(), userId);
        }
    }

    private void validateTaskReferences(TaskDto dto, UUID userId) {
        if (dto.goalId() != null) {
            requireOwnedGoal(dto.goalId(), userId);
        }
        if (dto.projectId() != null) {
            requireOwnedProject(dto.projectId(), userId);
        }
        if (dto.roadmapNodeId() != null) {
            requireOwnedRoadmapNode(dto.roadmapNodeId(), userId);
        }
    }

    private void validateNoteReferences(NoteDto dto, UUID userId) {
        if (dto.goalId() != null) {
            requireOwnedGoal(dto.goalId(), userId);
        }
        if (dto.taskId() != null) {
            requireOwnedTask(dto.taskId(), userId);
        }
        if (dto.projectId() != null) {
            requireOwnedProject(dto.projectId(), userId);
        }
        if (dto.roadmapNodeId() != null) {
            requireOwnedRoadmapNode(dto.roadmapNodeId(), userId);
        }
        if (dto.learningItemId() != null) {
            requireOwnedLearningItem(dto.learningItemId(), userId);
        }
    }

    // --- Progress Recalculation ---

    private void recalculateProgressForUser(User user, ZoneId zoneId) {
        List<Goal> goals = goalRepository.findByUser(user);
        List<Roadmap> allRoadmaps = roadmapRepository.findByUser(user);
        List<Task> allTasks = taskRepository.findByUser(user);
        List<RoadmapNode> allNodes = allRoadmaps.stream()
                .flatMap(r -> roadmapNodeRepository.findByRoadmap(r).stream())
                .collect(Collectors.toList());

        for (RoadmapNode node : allNodes) {
            int newProgress = calculateNodeProgress(node, allNodes, allTasks, allRoadmaps);
            node.setProgress(newProgress);
            node.setStatus(newProgress == 100 ? RoadmapNodeStatus.COMPLETED :
                           newProgress > 0 ? RoadmapNodeStatus.IN_PROGRESS : RoadmapNodeStatus.NOT_STARTED);
            roadmapNodeRepository.save(node);
        }

        for (Goal goal : goals) {
            double totalRoadmapProgress = 0;
            int roadmapCount = 0;

            List<Roadmap> linkedRoadmaps = allRoadmaps.stream()
                    .filter(r -> r.getGoal() != null && r.getGoal().getId().equals(goal.getId()) && r.getParentRoadmapNodeId() == null)
                    .collect(Collectors.toList());

            for (Roadmap roadmap : linkedRoadmaps) {
                double roadmapProgress = calculateRoadmapProgress(roadmap, allNodes, allTasks, allRoadmaps);
                totalRoadmapProgress += roadmapProgress;
                roadmapCount++;
            }

            List<Task> directTasks = allTasks.stream()
                    .filter(t -> t.getGoal() != null && t.getGoal().getId().equals(goal.getId()) && t.getRoadmapNode() == null)
                    .collect(Collectors.toList());

            double tasksProgress = 0;
            if (!directTasks.isEmpty()) {
                long completed = directTasks.stream()
                        .filter(t -> t.getStatus() == com.lifeos.backend.task.TaskStatus.DONE)
                        .count();
                tasksProgress = ((double) completed / directTasks.size()) * 100;
            }

            List<Project> projects = projectRepository.findByUser(user).stream()
                    .filter(p -> p.getGoal() != null && p.getGoal().getId().equals(goal.getId()))
                    .collect(Collectors.toList());

            double projectsProgress = 0;
            int projectCount = 0;
            for (Project project : projects) {
                List<ProjectMilestone> milestones = projectMilestoneRepository.findByProject(project);
                if (!milestones.isEmpty()) {
                    long completedMilestones = milestones.stream().filter(ProjectMilestone::isCompleted).count();
                    projectsProgress += (((double) completedMilestones / milestones.size()) * 100);
                    projectCount++;
                }
            }
            if (projectCount > 0) {
                projectsProgress = projectsProgress / projectCount;
            }

            double compositeProgress = 0;
            int denominators = 0;

            if (roadmapCount > 0) {
                compositeProgress += (totalRoadmapProgress / roadmapCount);
                denominators++;
            }
            if (!directTasks.isEmpty()) {
                compositeProgress += tasksProgress;
                denominators++;
            }
            if (projectCount > 0) {
                compositeProgress += projectsProgress;
                denominators++;
            }

            if (denominators > 0) {
                goal.setProgressPercentage((int) (compositeProgress / denominators));
                goal.setStatus(goal.getProgressPercentage() == 100 ? GoalStatus.COMPLETED : GoalStatus.IN_PROGRESS);
                goalRepository.save(goal);
            }
        }

        List<Habit> habits = habitRepository.findByUser(user);
        for (Habit habit : habits) {
            List<HabitLog> logs = habitLogRepository.findByHabit(habit).stream()
                    .filter(HabitLog::isCompleted)
                    .sorted(Comparator.comparing(HabitLog::getCompletedDate).reversed())
                    .collect(Collectors.toList());

            int streak = 0;
            if (!logs.isEmpty()) {
                java.time.LocalDate today = java.time.LocalDate.now(zoneId);
                java.time.LocalDate expected = today;

                if (!logs.get(0).getCompletedDate().equals(today)) {
                    expected = today.minusDays(1);
                }

                for (HabitLog log : logs) {
                    if (log.getCompletedDate().equals(expected)) {
                        streak++;
                        expected = expected.minusDays(1);
                    } else if (log.getCompletedDate().isBefore(expected)) {
                        break;
                    }
                }
            }
            if (habit.getStreak() != streak) {
                habit.setStreak(streak);
                habitRepository.save(habit);
            }
        }
    }

    private int calculateNodeProgress(RoadmapNode node, List<RoadmapNode> allNodes, List<Task> allTasks, List<Roadmap> allRoadmaps) {
        Roadmap subRoadmap = allRoadmaps.stream()
                .filter(r -> r.getParentRoadmapNodeId() != null && r.getParentRoadmapNodeId().equals(node.getId()))
                .findFirst()
                .orElse(null);
        if (subRoadmap != null) {
            List<RoadmapNode> subNodes = allNodes.stream()
                    .filter(n -> n.getRoadmap() != null && n.getRoadmap().getId().equals(subRoadmap.getId()))
                    .collect(Collectors.toList());
            List<RoadmapNode> subRootNodes = subNodes.stream()
                    .filter(n -> n.getParentNode() == null)
                    .collect(Collectors.toList());
            if (!subRootNodes.isEmpty()) {
                double sumSubRootProgress = 0;
                for (RoadmapNode srn : subRootNodes) {
                    sumSubRootProgress += calculateNodeProgress(srn, allNodes, allTasks, allRoadmaps);
                }
                return (int) Math.round(sumSubRootProgress / subRootNodes.size());
            }
            return 0;
        }

        List<RoadmapNode> childNodes = allNodes.stream()
                .filter(n -> n.getParentNode() != null && n.getParentNode().getId().equals(node.getId()))
                .collect(Collectors.toList());
        if (!childNodes.isEmpty()) {
            double sumProgress = 0;
            for (RoadmapNode child : childNodes) {
                sumProgress += calculateNodeProgress(child, allNodes, allTasks, allRoadmaps);
            }
            return (int) Math.round(sumProgress / childNodes.size());
        }

        List<Task> nodeTasks = allTasks.stream()
                .filter(t -> t.getRoadmapNode() != null && t.getRoadmapNode().getId().equals(node.getId()))
                .collect(Collectors.toList());
        if (!nodeTasks.isEmpty()) {
            long completed = nodeTasks.stream()
                    .filter(t -> t.getStatus() == com.lifeos.backend.task.TaskStatus.DONE)
                    .count();
            return (int) Math.round(((double) completed / nodeTasks.size()) * 100);
        }

        if (node.getStatus() == RoadmapNodeStatus.COMPLETED) {
            return 100;
        } else if (node.getStatus() == RoadmapNodeStatus.IN_PROGRESS) {
            return 50;
        }
        return 0;
    }

    private double calculateRoadmapProgress(Roadmap roadmap, List<RoadmapNode> allNodes, List<Task> allTasks, List<Roadmap> allRoadmaps) {
        List<RoadmapNode> nodes = allNodes.stream()
                .filter(n -> n.getRoadmap() != null && n.getRoadmap().getId().equals(roadmap.getId()))
                .collect(Collectors.toList());
        List<RoadmapNode> rootNodes = nodes.stream()
                .filter(n -> n.getParentNode() == null)
                .collect(Collectors.toList());

        if (!rootNodes.isEmpty()) {
            double sumRootProgress = 0;
            for (RoadmapNode rootNode : rootNodes) {
                sumRootProgress += calculateNodeProgress(rootNode, allNodes, allTasks, allRoadmaps);
            }
            return sumRootProgress / rootNodes.size();
        }
        return 0;
    }

    // --- Helper updates (strictly ownership-validated) ---

    private void updateGoalFields(Goal goal, GoalDto dto) {
        goal.setTitle(dto.title());
        goal.setDescription(dto.description());
        goal.setPriority(dto.priority());
        goal.setStatus(dto.status());
        goal.setProgressPercentage(dto.progressPercentage());
        goal.setTargetDate(dto.targetDate());
        goal.setLifeArea(dto.lifeArea());
        goal.setMotivation(dto.motivation());
    }

    private void updateRoadmapFieldsWithoutParentNode(Roadmap roadmap, RoadmapDto dto, UUID userId) {
        roadmap.setTitle(dto.title());
        roadmap.setDescription(dto.description());
        roadmap.setTemplate(dto.isTemplate());
        roadmap.setPublic(dto.isPublic());
        roadmap.setGoal(dto.goalId() != null ? requireOwnedGoal(dto.goalId(), userId) : null);
    }

    private void updateRoadmapNodeFieldsWithoutParent(RoadmapNode node, RoadmapNodeDto dto, UUID userId) {
        node.setTitle(dto.title());
        node.setDescription(dto.description());
        node.setResources(dto.resources());
        node.setStatus(dto.status());
        node.setOrderIndex(dto.orderIndex());
        node.setDeadline(dto.deadline());
        node.setProgress(dto.progress());
        node.setRoadmap(requireOwnedRoadmap(dto.roadmapId(), userId));
    }

    private void updateProjectFields(Project project, ProjectDto dto, UUID userId) {
        project.setTitle(dto.title());
        project.setDescription(dto.description());
        project.setStatus(dto.status());
        project.setDeadline(dto.deadline());
        project.setGoal(dto.goalId() != null ? requireOwnedGoal(dto.goalId(), userId) : null);
    }

    private void updateProjectMilestoneFields(ProjectMilestone milestone, ProjectMilestoneDto dto, UUID userId) {
        milestone.setTitle(dto.title());
        milestone.setDescription(dto.description());
        milestone.setCompleted(dto.isCompleted());
        milestone.setDueDate(dto.dueDate());
        milestone.setProject(requireOwnedProject(dto.projectId(), userId));
    }

    private void updateLearningItemFields(LearningItem item, LearningItemDto dto, UUID userId) {
        item.setTitle(dto.title());
        item.setDescription(dto.description());
        item.setType(dto.type());
        item.setStatus(dto.status());
        item.setProgressPercentage(dto.progressPercentage());
        item.setTotalLessonsPages(dto.totalLessonsPages());
        item.setCompletedLessonsPages(dto.completedLessonsPages());
        item.setGoal(dto.goalId() != null ? requireOwnedGoal(dto.goalId(), userId) : null);
        item.setRoadmapNode(dto.roadmapNodeId() != null ? requireOwnedRoadmapNode(dto.roadmapNodeId(), userId) : null);
    }

    private void updateTaskFieldsWithoutSelfRefs(Task task, TaskDto dto, UUID userId) {
        task.setTitle(dto.title());
        task.setDescription(dto.description());
        task.setDueDate(dto.dueDate());
        task.setPriority(dto.priority());
        task.setStatus(dto.status());
        task.setRecurring(dto.isRecurring());
        task.setRecurrencePattern(dto.recurrencePattern());
        task.setEstimatedTime(dto.estimatedTime());
        task.setActualTime(dto.actualTime());
        task.setLifeArea(dto.lifeArea());
        task.setGoal(dto.goalId() != null ? requireOwnedGoal(dto.goalId(), userId) : null);
        task.setProject(dto.projectId() != null ? requireOwnedProject(dto.projectId(), userId) : null);
        task.setRoadmapNode(dto.roadmapNodeId() != null ? requireOwnedRoadmapNode(dto.roadmapNodeId(), userId) : null);
    }

    private void updateNoteFields(Note note, NoteDto dto, UUID userId) {
        note.setTitle(dto.title());
        note.setContent(dto.content());
        note.setCategory(dto.category());
        note.setArchived(dto.isArchived());
        note.setPinned(dto.isPinned());
        note.setFavorite(dto.isFavorite());
        note.setTags(dto.tags());
        note.setGoal(dto.goalId() != null ? requireOwnedGoal(dto.goalId(), userId) : null);
        note.setTask(dto.taskId() != null ? requireOwnedTask(dto.taskId(), userId) : null);
        note.setProject(dto.projectId() != null ? requireOwnedProject(dto.projectId(), userId) : null);
        note.setRoadmapNode(dto.roadmapNodeId() != null ? requireOwnedRoadmapNode(dto.roadmapNodeId(), userId) : null);
        note.setLearningItem(dto.learningItemId() != null ? requireOwnedLearningItem(dto.learningItemId(), userId) : null);
    }

    private void updateJournalFields(Journal journal, JournalDto dto) {
        journal.setEntryDate(dto.entryDate());
        journal.setWins(dto.wins());
        journal.setChallenges(dto.challenges());
        journal.setLessonsLearned(dto.lessonsLearned());
        journal.setGratitude(dto.gratitude());
        journal.setMood(dto.mood());
        journal.setEnergyLevel(dto.energyLevel());
        journal.setTitle(dto.title());
        journal.setArchived(dto.isArchived());
        journal.setTags(dto.tags());
    }

    private void updateHabitFields(Habit habit, HabitDto dto) {
        habit.setTitle(dto.title());
        habit.setDescription(dto.description());
        habit.setFrequency(dto.frequency());
        habit.setStreak(dto.streak());
        habit.setCategory(dto.category());
    }

    private void updateHabitLogFields(HabitLog log, HabitLogDto dto, UUID userId) {
        log.setCompletedDate(dto.completedDate());
        log.setCompleted(dto.isCompleted());
        log.setHabit(requireOwnedHabit(dto.habitId(), userId));
    }

    private void updateTimetableFields(Timetable timetable, TimetableDto dto) {
        timetable.setName(dto.name());
        timetable.setDescription(dto.description());
        timetable.setColor(dto.color());
        timetable.setIcon(dto.icon());
        timetable.setArchived(dto.isArchived());
    }

    private void updateTimetableActivityFields(TimetableActivity activity, TimetableActivityDto dto, UUID userId) {
        activity.setDayOfWeek(dto.dayOfWeek());
        activity.setTitle(dto.title());
        activity.setStartTime(dto.startTime());
        activity.setEndTime(dto.endTime());
        activity.setLocation(dto.location());
        activity.setNotes(dto.notes());
        activity.setColor(dto.color());
        activity.setRepeatSettings(dto.repeatSettings());
        activity.setReminderOffset(dto.reminderOffset());
        activity.setTimetable(requireOwnedTimetable(dto.timetableId(), userId));
    }

    private void updateWeeklyScheduleFields(WeeklySchedule schedule, WeeklyScheduleDto dto, UUID userId) {
        schedule.setDayOfWeek(dto.dayOfWeek());
        schedule.setTimetable(requireOwnedTimetable(dto.timetableId(), userId));
    }

    private void updateTimetableOverrideFields(TimetableOverride override, TimetableOverrideDto dto, UUID userId) {
        override.setOverrideDate(dto.overrideDate());
        override.setCustomActivities(dto.customActivities());
        override.setTimetable(dto.timetableId() != null ? requireOwnedTimetable(dto.timetableId(), userId) : null);
    }

    private void updateTimetableAssignmentFields(TimetableAssignment assignment, TimetableAssignmentDto dto, UUID userId) {
        assignment.setStartDate(dto.startDate());
        assignment.setEndDate(dto.endDate());
        assignment.setTimetable(requireOwnedTimetable(dto.timetableId(), userId));
    }

    // --- Helper Mappings ---

    private GoalDto mapGoalToDto(Goal goal) {
        return new GoalDto(goal.getId(), goal.getTitle(), goal.getDescription(), goal.getPriority(), goal.getStatus(),
                goal.getProgressPercentage(), goal.getTargetDate(), goal.getLifeArea(), goal.getMotivation(),
                goal.getCreatedAt(), goal.getUpdatedAt());
    }

    private RoadmapDto mapRoadmapToDto(Roadmap roadmap, UUID currentUserId) {
        boolean isOwner = roadmap.getUser() != null && roadmap.getUser().getId().equals(currentUserId);
        UUID safeGoalId = isOwner && roadmap.getGoal() != null ? roadmap.getGoal().getId() : null;
        return new RoadmapDto(roadmap.getId(), safeGoalId,
                roadmap.getParentRoadmapNodeId(), roadmap.getTitle(), roadmap.getDescription(), roadmap.isTemplate(),
                roadmap.isPublic(), roadmap.getCreatedAt(), roadmap.getUpdatedAt());
    }

    private RoadmapNodeDto mapRoadmapNodeToDto(RoadmapNode node) {
        return new RoadmapNodeDto(node.getId(), node.getRoadmap().getId(),
                node.getParentNode() != null ? node.getParentNode().getId() : null, node.getTitle(), node.getDescription(),
                node.getResources(), node.getStatus(), node.getOrderIndex(), node.getDeadline(), node.getProgress(),
                node.getCreatedAt(), node.getUpdatedAt());
    }

    private ProjectDto mapProjectToDto(Project project) {
        return new ProjectDto(project.getId(), project.getGoal() != null ? project.getGoal().getId() : null,
                project.getTitle(), project.getDescription(), project.getStatus(), project.getDeadline(),
                project.getCreatedAt(), project.getUpdatedAt());
    }

    private ProjectMilestoneDto mapProjectMilestoneToDto(ProjectMilestone milestone) {
        return new ProjectMilestoneDto(milestone.getId(), milestone.getProject().getId(), milestone.getTitle(),
                milestone.getDescription(), milestone.isCompleted(), milestone.getDueDate(),
                milestone.getCreatedAt(), milestone.getUpdatedAt());
    }

    private LearningItemDto mapLearningItemToDto(LearningItem item) {
        return new LearningItemDto(item.getId(), item.getGoal() != null ? item.getGoal().getId() : null,
                item.getRoadmapNode() != null ? item.getRoadmapNode().getId() : null, item.getTitle(), item.getDescription(),
                item.getType(), item.getStatus(), item.getProgressPercentage(), item.getTotalLessonsPages(),
                item.getCompletedLessonsPages(), item.getCreatedAt(), item.getUpdatedAt());
    }

    private TaskDto mapTaskToDto(Task task) {
        Set<UUID> dependencyIds = task.getDependencies().stream().map(Task::getId).collect(Collectors.toSet());
        return new TaskDto(task.getId(), task.getGoal() != null ? task.getGoal().getId() : null,
                task.getProject() != null ? task.getProject().getId() : null,
                task.getRoadmapNode() != null ? task.getRoadmapNode().getId() : null, task.getTitle(), task.getDescription(),
                task.getDueDate(), task.getPriority(), task.getStatus(), task.isRecurring(), task.getRecurrencePattern(),
                task.getParentTask() != null ? task.getParentTask().getId() : null, task.getEstimatedTime(),
                task.getActualTime(), task.getLifeArea(), dependencyIds, task.getCreatedAt(), task.getUpdatedAt());
    }

    private NoteDto mapNoteToDto(Note note) {
        return new NoteDto(note.getId(), note.getGoal() != null ? note.getGoal().getId() : null,
                note.getTask() != null ? note.getTask().getId() : null,
                note.getProject() != null ? note.getProject().getId() : null,
                note.getRoadmapNode() != null ? note.getRoadmapNode().getId() : null,
                note.getLearningItem() != null ? note.getLearningItem().getId() : null, note.getTitle(), note.getContent(),
                note.getCategory(), note.isArchived(), note.isPinned(), note.isFavorite(), note.getTags(),
                note.getCreatedAt(), note.getUpdatedAt());
    }

    private JournalDto mapJournalToDto(Journal journal) {
        return new JournalDto(journal.getId(), journal.getEntryDate(), journal.getWins(), journal.getChallenges(),
                journal.getLessonsLearned(), journal.getGratitude(), journal.getMood(), journal.getEnergyLevel(),
                journal.getTitle(), journal.isArchived(), journal.getTags(),
                journal.getCreatedAt(), journal.getUpdatedAt());
    }

    private HabitDto mapHabitToDto(Habit habit) {
        return new HabitDto(habit.getId(), habit.getTitle(), habit.getDescription(), habit.getFrequency(),
                habit.getStreak(), habit.getCategory(), habit.getCreatedAt(), habit.getUpdatedAt());
    }

    private HabitLogDto mapHabitLogToDto(HabitLog log) {
        return new HabitLogDto(log.getId(), log.getHabit().getId(), log.getCompletedDate(), log.isCompleted(),
                log.getCreatedAt(), log.getUpdatedAt());
    }

    private TimetableDto mapTimetableToDto(Timetable t) {
        return new TimetableDto(t.getId(), t.getName(), t.getDescription(), t.getColor(), t.getIcon(),
                t.isArchived(), t.getCreatedAt(), t.getUpdatedAt());
    }

    private TimetableActivityDto mapTimetableActivityToDto(TimetableActivity a) {
        return new TimetableActivityDto(a.getId(), a.getTimetable().getId(), a.getDayOfWeek(), a.getTitle(),
                a.getStartTime(), a.getEndTime(), a.getLocation(), a.getNotes(), a.getColor(),
                a.getRepeatSettings(), a.getReminderOffset(), a.getCreatedAt(), a.getUpdatedAt());
    }

    private WeeklyScheduleDto mapWeeklyScheduleToDto(WeeklySchedule w) {
        return new WeeklyScheduleDto(w.getId(), w.getDayOfWeek(), w.getTimetable().getId(),
                w.getCreatedAt(), w.getUpdatedAt());
    }

    private TimetableOverrideDto mapTimetableOverrideToDto(TimetableOverride o) {
        return new TimetableOverrideDto(o.getId(), o.getOverrideDate(), o.getTimetable() != null ? o.getTimetable().getId() : null,
                o.getCustomActivities(), o.getCreatedAt(), o.getUpdatedAt());
    }

    private TimetableAssignmentDto mapTimetableAssignmentToDto(TimetableAssignment a) {
        return new TimetableAssignmentDto(a.getId(), a.getTimetable().getId(), a.getStartDate(), a.getEndDate(),
                a.getCreatedAt(), a.getUpdatedAt());
    }
}
