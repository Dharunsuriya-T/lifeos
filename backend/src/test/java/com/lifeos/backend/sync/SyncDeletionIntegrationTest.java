package com.lifeos.backend.sync;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.backend.goal.GoalPriority;
import com.lifeos.backend.goal.GoalRepository;
import com.lifeos.backend.goal.GoalStatus;
import com.lifeos.backend.habit.HabitFrequency;
import com.lifeos.backend.habit.HabitLogRepository;
import com.lifeos.backend.habit.HabitRepository;
import com.lifeos.backend.note.NoteRepository;
import com.lifeos.backend.project.ProjectMilestoneRepository;
import com.lifeos.backend.project.ProjectRepository;
import com.lifeos.backend.project.ProjectStatus;
import com.lifeos.backend.roadmap.RoadmapNodeRepository;
import com.lifeos.backend.roadmap.RoadmapRepository;
import com.lifeos.backend.security.JwtService;
import com.lifeos.backend.support.AbstractPostgresIntegrationTest;
import com.lifeos.backend.sync.dto.*;
import com.lifeos.backend.task.Task;
import com.lifeos.backend.task.TaskPriority;
import com.lifeos.backend.task.TaskRepository;
import com.lifeos.backend.task.TaskStatus;
import com.lifeos.backend.user.AuthProvider;
import com.lifeos.backend.user.Role;
import com.lifeos.backend.user.User;
import com.lifeos.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class SyncDeletionIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private JwtService jwtService;
    @Autowired private GoalRepository goalRepository;
    @Autowired private RoadmapRepository roadmapRepository;
    @Autowired private RoadmapNodeRepository roadmapNodeRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectMilestoneRepository projectMilestoneRepository;
    @Autowired private TaskRepository taskRepository;
    @Autowired private NoteRepository noteRepository;
    @Autowired private HabitRepository habitRepository;
    @Autowired private HabitLogRepository habitLogRepository;
    @Autowired private SyncDeletionRepository syncDeletionRepository;

    private User userA;
    private User userB;
    private String tokenA;
    private String tokenB;

    @BeforeEach
    void setUp() {
        syncDeletionRepository.deleteAll();
        noteRepository.deleteAll();
        taskRepository.deleteAll();
        projectMilestoneRepository.deleteAll();
        projectRepository.deleteAll();
        roadmapNodeRepository.deleteAll();
        roadmapRepository.deleteAll();
        goalRepository.deleteAll();
        habitLogRepository.deleteAll();
        habitRepository.deleteAll();
        userRepository.deleteAll();

        userA = createUser("del-a@example.com");
        userB = createUser("del-b@example.com");
        tokenA = jwtService.generateAccessToken(userA.getEmail());
        tokenB = jwtService.generateAccessToken(userB.getEmail());
    }

    private User createUser(String email) {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setEmail(email);
        u.setFirstName("Test");
        u.setLastName("User");
        u.setRole(Role.USER);
        u.setAuthProvider(AuthProvider.LOCAL);
        u.setEnabled(true);
        return userRepository.save(u);
    }

    private SyncRequest syncWith(Instant lastSync, List<NoteDto> notes, List<SyncDeletionDto> deletions) {
        return new SyncRequest(
                lastSync,
                List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), notes, List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of(),
                deletions
        );
    }

    @Test
    void webDeletionPropagatesToMobileAndPreventsStaleResurrection() throws Exception {
        UUID noteId = UUID.randomUUID();
        Instant t0 = Instant.now().minus(5, ChronoUnit.MINUTES);

        // Device 1 (Web) creates note
        MvcResult createRes = mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                syncWith(null, List.of(new NoteDto(noteId, null, null, null, null, null, "Web Note", "Body", "General", false, false, false, null, t0, t0)), List.of()))))
                .andExpect(status().isOk())
                .andReturn();
        SyncResponse webSync1 = objectMapper.readValue(createRes.getResponse().getContentAsString(), SyncResponse.class);

        // Device 2 (Mobile) performs initial sync and gets the note
        MvcResult mobileInitial = mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(syncWith(null, List.of(), List.of()))))
                .andExpect(status().isOk())
                .andReturn();
        SyncResponse mobileState1 = objectMapper.readValue(mobileInitial.getResponse().getContentAsString(), SyncResponse.class);
        assertThat(mobileState1.notes()).extracting(NoteDto::id).contains(noteId);

        // Device 1 (Web) deletes the note
        Instant tDelete = Instant.now().minusSeconds(5);
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                syncWith(webSync1.syncTime(), List.of(), List.of(new SyncDeletionDto(SyncEntityType.NOTE, noteId, tDelete))))))
                .andExpect(status().isOk());

        assertThat(noteRepository.findById(noteId)).isEmpty();

        // Device 2 (Mobile) syncs with stale local copy (still has note at t0) -> receives deletion tombstone & does NOT resurrect note
        MvcResult mobileAfterDelete = mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                syncWith(mobileState1.syncTime(), mobileState1.notes(), List.of()))))
                .andExpect(status().isOk())
                .andReturn();
        SyncResponse mobileState2 = objectMapper.readValue(mobileAfterDelete.getResponse().getContentAsString(), SyncResponse.class);

        assertThat(noteRepository.findById(noteId)).isEmpty();
        assertThat(mobileState2.notes()).extracting(NoteDto::id).doesNotContain(noteId);
        assertThat(mobileState2.deletions()).extracting(SyncDeletionDto::entityId).contains(noteId);

        // Retrying the same deletion is idempotent
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                syncWith(null, List.of(), List.of(new SyncDeletionDto(SyncEntityType.NOTE, noteId, tDelete))))))
                .andExpect(status().isOk());
        assertThat(noteRepository.findById(noteId)).isEmpty();
    }

    @Test
    void deletingParentProjectAndGoalSafelyUnlinksTasksWithoutDeletingUnrelatedTasks() throws Exception {
        UUID goalId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        UUID milestoneId = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();
        UUID habitId = UUID.randomUUID();
        UUID habitLogId = UUID.randomUUID();
        Instant now = Instant.now().minus(2, ChronoUnit.MINUTES);

        SyncRequest setupReq = new SyncRequest(
                null,
                List.of(new GoalDto(goalId, "Goal", "", GoalPriority.HIGH, GoalStatus.IN_PROGRESS, 0, null, "Work", "", now, now)),
                List.of(), List.of(),
                List.of(new TaskDto(taskId, goalId, projectId, null, "Keep Me Task", "", null, TaskPriority.MEDIUM, TaskStatus.TODO, false, null, null, 0, 0, "Work", Set.of(), now, now)),
                List.of(new ProjectDto(projectId, goalId, "Project", "", ProjectStatus.IN_PROGRESS, null, now, now)),
                List.of(new ProjectMilestoneDto(milestoneId, projectId, "M1", "", false, null, now, now)),
                List.of(), List.of(), List.of(),
                List.of(new HabitDto(habitId, "Habit", "", HabitFrequency.DAILY, 1, "Health", now, now)),
                List.of(new HabitLogDto(habitLogId, habitId, LocalDate.now(), true, now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(setupReq)))
                .andExpect(status().isOk());

        // Delete Project and Habit
        Instant delTime = Instant.now();
        SyncRequest deleteReq = syncWith(null, List.of(), List.of(
                new SyncDeletionDto(SyncEntityType.PROJECT, projectId, delTime),
                new SyncDeletionDto(SyncEntityType.HABIT, habitId, delTime)
        ));
        MvcResult delRes = mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(deleteReq)))
                .andExpect(status().isOk())
                .andReturn();
        SyncResponse resp = objectMapper.readValue(delRes.getResponse().getContentAsString(), SyncResponse.class);

        assertThat(projectRepository.findById(projectId)).isEmpty();
        assertThat(projectMilestoneRepository.findById(milestoneId)).isEmpty();
        assertThat(habitRepository.findById(habitId)).isEmpty();
        assertThat(habitLogRepository.findById(habitLogId)).isEmpty();

        // Task must still exist, with project unlinked and goal preserved
        Task remainingTask = taskRepository.findById(taskId).orElseThrow();
        assertThat(remainingTask.getProject()).isNull();
        assertThat(remainingTask.getGoal().getId()).isEqualTo(goalId);
        assertThat(resp.deletions()).extracting(SyncDeletionDto::entityId)
                .contains(projectId, milestoneId, habitId, habitLogId);
    }

    @Test
    void userBCannotDeleteUserARecord() throws Exception {
        UUID noteId = UUID.randomUUID();
        Instant now = Instant.now();

        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                syncWith(null, List.of(new NoteDto(noteId, null, null, null, null, null, "A Note", "Body", "General", false, false, false, null, now, now)), List.of()))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                syncWith(null, List.of(), List.of(new SyncDeletionDto(SyncEntityType.NOTE, noteId, now))))))
                .andExpect(status().isForbidden());

        assertThat(noteRepository.findById(noteId)).isPresent();
    }
}
