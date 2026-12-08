package com.lifeos.backend.sync;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.backend.goal.Goal;
import com.lifeos.backend.goal.GoalPriority;
import com.lifeos.backend.goal.GoalRepository;
import com.lifeos.backend.goal.GoalStatus;
import com.lifeos.backend.habit.Habit;
import com.lifeos.backend.habit.HabitFrequency;
import com.lifeos.backend.habit.HabitLog;
import com.lifeos.backend.habit.HabitLogRepository;
import com.lifeos.backend.habit.HabitRepository;
import com.lifeos.backend.journal.Journal;
import com.lifeos.backend.journal.JournalRepository;
import com.lifeos.backend.project.Project;
import com.lifeos.backend.project.ProjectMilestone;
import com.lifeos.backend.project.ProjectMilestoneRepository;
import com.lifeos.backend.project.ProjectRepository;
import com.lifeos.backend.project.ProjectStatus;
import com.lifeos.backend.roadmap.Roadmap;
import com.lifeos.backend.roadmap.RoadmapNode;
import com.lifeos.backend.roadmap.RoadmapNodeRepository;
import com.lifeos.backend.roadmap.RoadmapNodeStatus;
import com.lifeos.backend.roadmap.RoadmapRepository;
import com.lifeos.backend.security.JwtService;
import com.lifeos.backend.support.AbstractPostgresIntegrationTest;
import com.lifeos.backend.sync.dto.*;
import com.lifeos.backend.task.Task;
import com.lifeos.backend.task.TaskPriority;
import com.lifeos.backend.task.TaskRepository;
import com.lifeos.backend.task.TaskStatus;
import com.lifeos.backend.timetable.*;
import com.lifeos.backend.user.AuthProvider;
import com.lifeos.backend.user.Role;
import com.lifeos.backend.user.User;
import com.lifeos.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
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
class SyncOwnershipIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private GoalRepository goalRepository;
    @Autowired private RoadmapRepository roadmapRepository;
    @Autowired private RoadmapNodeRepository roadmapNodeRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectMilestoneRepository projectMilestoneRepository;
    @Autowired private TaskRepository taskRepository;
    @Autowired private JournalRepository journalRepository;
    @Autowired private HabitRepository habitRepository;
    @Autowired private HabitLogRepository habitLogRepository;
    @Autowired private TimetableRepository timetableRepository;
    @Autowired private TimetableActivityRepository timetableActivityRepository;
    @Autowired private WeeklyScheduleRepository weeklyScheduleRepository;
    @Autowired private TimetableOverrideRepository timetableOverrideRepository;
    @Autowired private TimetableAssignmentRepository timetableAssignmentRepository;

    private User userA;
    private User userB;
    private String tokenA;
    private String tokenB;

    @BeforeEach
    void setUp() {
        taskRepository.deleteAll();
        projectMilestoneRepository.deleteAll();
        projectRepository.deleteAll();
        roadmapNodeRepository.deleteAll();
        roadmapRepository.deleteAll();
        goalRepository.deleteAll();
        journalRepository.deleteAll();
        habitLogRepository.deleteAll();
        habitRepository.deleteAll();
        timetableAssignmentRepository.deleteAll();
        timetableOverrideRepository.deleteAll();
        weeklyScheduleRepository.deleteAll();
        timetableActivityRepository.deleteAll();
        timetableRepository.deleteAll();
        userRepository.deleteAll();

        userA = createUser("usera@example.com", "User", "A");
        userB = createUser("userb@example.com", "User", "B");
        tokenA = jwtService.generateAccessToken(userA.getEmail());
        tokenB = jwtService.generateAccessToken(userB.getEmail());
    }

    private User createUser(String email, String firstName, String lastName) {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Password123!"));
        u.setFirstName(firstName);
        u.setLastName(lastName);
        u.setRole(Role.USER);
        u.setAuthProvider(AuthProvider.LOCAL);
        u.setEnabled(true);
        return userRepository.save(u);
    }

    private SyncRequest emptySyncRequest() {
        return new SyncRequest(
                null,
                List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of()
        );
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    @Test
    void userBCannotModifyUserAGoalAndTransactionRollsBackCleanly() throws Exception {
        UUID goalId = UUID.randomUUID();
        Instant now = Instant.now();

        SyncRequest userARequest = new SyncRequest(
                null,
                List.of(new GoalDto(goalId, "User A Secret Goal", "Private desc", GoalPriority.HIGH, GoalStatus.IN_PROGRESS, 20, null, "Health", "Stay fit", now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of()
        );

        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userARequest)))
                .andExpect(status().isOk());

        UUID userBGoalId = UUID.randomUUID();
        Instant future = now.plus(1, ChronoUnit.HOURS);
        SyncRequest userBAttack = new SyncRequest(
                null,
                List.of(
                        new GoalDto(userBGoalId, "User B Valid Goal", "Should rollback", GoalPriority.LOW, GoalStatus.NOT_STARTED, 0, null, "Work", "", future, future),
                        new GoalDto(goalId, "Hacked by User B", "Tampered", GoalPriority.LOW, GoalStatus.COMPLETED, 100, null, "Work", "", future, future)
                ),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of()
        );

        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userBAttack)))
                .andExpect(status().isForbidden());

        Goal untouched = goalRepository.findById(goalId).orElseThrow();
        assertThat(untouched.getTitle()).isEqualTo("User A Secret Goal");
        assertThat(untouched.getUser().getId()).isEqualTo(userA.getId());
        assertThat(goalRepository.findById(userBGoalId)).isEmpty();
    }

    @Test
    void userBCannotAttachTaskToUserAProject() throws Exception {
        UUID projectId = UUID.randomUUID();
        Instant now = Instant.now();

        SyncRequest userARequest = new SyncRequest(
                null,
                List.of(), List.of(), List.of(), List.of(),
                List.of(new ProjectDto(projectId, null, "User A Project", "Secret", ProjectStatus.IN_PROGRESS, null, now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );

        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userARequest)))
                .andExpect(status().isOk());

        UUID taskBId = UUID.randomUUID();
        SyncRequest userBAttack = new SyncRequest(
                null,
                List.of(), List.of(), List.of(),
                List.of(new TaskDto(taskBId, null, projectId, null, "Spy Task", "Attach to A project", null,
                        TaskPriority.HIGH, TaskStatus.TODO, false, null, null, 10, 0, "Work", Set.of(), now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );

        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userBAttack)))
                .andExpect(status().isForbidden());

        assertThat(taskRepository.findById(taskBId)).isEmpty();
    }

    @Test
    void userBCanReadPublicRoadmapButCannotModifyOrAttachToIt() throws Exception {
        UUID goalAId = UUID.randomUUID();
        UUID roadmapId = UUID.randomUUID();
        UUID nodeId = UUID.randomUUID();
        Instant now = Instant.now();

        SyncRequest userARequest = new SyncRequest(
                null,
                List.of(new GoalDto(goalAId, "A Goal", "", GoalPriority.HIGH, GoalStatus.IN_PROGRESS, 0, null, "Tech", "", now, now)),
                List.of(new RoadmapDto(roadmapId, goalAId, null, "Public Java Roadmap", "Learn Java", true, true, now, now)),
                List.of(new RoadmapNodeDto(nodeId, roadmapId, null, "Step 1", "Basics", "", RoadmapNodeStatus.NOT_STARTED, 0, null, 0, now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );

        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userARequest)))
                .andExpect(status().isOk());

        // 1. User B CAN read the public roadmap via sync (and private goalId is not leaked)
        MvcResult readResult = mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emptySyncRequest())))
                .andExpect(status().isOk())
                .andReturn();

        SyncResponse readResp = objectMapper.readValue(readResult.getResponse().getContentAsString(), SyncResponse.class);
        assertThat(readResp.roadmaps()).extracting(RoadmapDto::id).contains(roadmapId);
        assertThat(readResp.roadmaps().stream().filter(r -> r.id().equals(roadmapId)).findFirst().orElseThrow().goalId()).isNull();
        assertThat(readResp.roadmapNodes()).extracting(RoadmapNodeDto::id).contains(nodeId);

        // 2. User B echoing unmodified public roadmap in subsequent sync does NOT fail
        SyncRequest echoReq = new SyncRequest(
                null, List.of(), readResp.roadmaps(), readResp.roadmapNodes(),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(echoReq)))
                .andExpect(status().isOk());

        // 3. User B CANNOT modify User A's public roadmap
        Instant later = now.plus(2, ChronoUnit.HOURS);
        SyncRequest modifyPublicRoadmap = new SyncRequest(
                null, List.of(),
                List.of(new RoadmapDto(roadmapId, null, null, "Hijacked Title", "Tampered", true, true, now, later)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(modifyPublicRoadmap)))
                .andExpect(status().isForbidden());
        assertThat(roadmapRepository.findById(roadmapId).orElseThrow().getTitle()).isEqualTo("Public Java Roadmap");

        // 4. User B CANNOT add a node to User A's public roadmap
        UUID rogueNodeId = UUID.randomUUID();
        SyncRequest addNodeToPublicRoadmap = new SyncRequest(
                null, List.of(), List.of(),
                List.of(new RoadmapNodeDto(rogueNodeId, roadmapId, null, "Injected Node", "Evil", "", RoadmapNodeStatus.NOT_STARTED, 1, null, 0, later, later)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(addNodeToPublicRoadmap)))
                .andExpect(status().isForbidden());
        assertThat(roadmapNodeRepository.findById(rogueNodeId)).isEmpty();

        // 5. User B CANNOT link a task to User A's roadmap node
        UUID taskBId = UUID.randomUUID();
        SyncRequest attachTaskToPublicNode = new SyncRequest(
                null, List.of(), List.of(), List.of(),
                List.of(new TaskDto(taskBId, null, null, nodeId, "Task on A Node", "", null,
                        TaskPriority.MEDIUM, TaskStatus.TODO, false, null, null, 0, 0, "Tech", Set.of(), later, later)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(attachTaskToPublicNode)))
                .andExpect(status().isForbidden());
        assertThat(taskRepository.findById(taskBId)).isEmpty();
    }

    @Test
    void userBCannotAddTaskDependencyOrParentReferencingUserATask() throws Exception {
        UUID taskAId = UUID.randomUUID();
        Instant now = Instant.now();

        SyncRequest userARequest = new SyncRequest(
                null, List.of(), List.of(), List.of(),
                List.of(new TaskDto(taskAId, null, null, null, "User A Task", "", null,
                        TaskPriority.MEDIUM, TaskStatus.TODO, false, null, null, 0, 0, "Work", Set.of(), now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userARequest)))
                .andExpect(status().isOk());

        UUID taskBId = UUID.randomUUID();
        SyncRequest depAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(),
                List.of(new TaskDto(taskBId, null, null, null, "User B Task", "", null,
                        TaskPriority.MEDIUM, TaskStatus.TODO, false, null, null, 0, 0, "Work", Set.of(taskAId), now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(depAttack)))
                .andExpect(status().isForbidden());
        assertThat(taskRepository.findById(taskBId)).isEmpty();

        UUID taskBParentAttackId = UUID.randomUUID();
        SyncRequest parentAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(),
                List.of(new TaskDto(taskBParentAttackId, null, null, null, "User B Child Task", "", null,
                        TaskPriority.MEDIUM, TaskStatus.TODO, false, null, taskAId, 0, 0, "Work", Set.of(), now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(parentAttack)))
                .andExpect(status().isForbidden());
        assertThat(taskRepository.findById(taskBParentAttackId)).isEmpty();
    }

    @Test
    void userBCannotModifyUserAJournal() throws Exception {
        UUID journalId = UUID.randomUUID();
        Instant now = Instant.now();

        SyncRequest userARequest = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(new JournalDto(journalId, LocalDate.of(2026, 8, 1), "Won", "Hard", "Learned", "Grateful", "4", "4", "Day 1", false, "daily", now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userARequest)))
                .andExpect(status().isOk());

        Instant later = now.plus(1, ChronoUnit.HOURS);
        SyncRequest userBAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(new JournalDto(journalId, LocalDate.of(2026, 8, 1), "Hacked", "Hacked", "Hacked", "Hacked", "1", "1", "Tampered", false, "hack", later, later)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userBAttack)))
                .andExpect(status().isForbidden());

        Journal untouched = journalRepository.findById(journalId).orElseThrow();
        assertThat(untouched.getTitle()).isEqualTo("Day 1");
        assertThat(untouched.getWins()).isEqualTo("Won");
    }

    @Test
    void userBCannotModifyUserAHabitsOrHabitLogs() throws Exception {
        UUID habitId = UUID.randomUUID();
        UUID logId = UUID.randomUUID();
        Instant now = Instant.now();

        SyncRequest userARequest = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(new HabitDto(habitId, "Meditate", "10 mins", HabitFrequency.DAILY, 5, "Mind", now, now)),
                List.of(new HabitLogDto(logId, habitId, LocalDate.now(), true, now, now)),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userARequest)))
                .andExpect(status().isOk());

        Instant later = now.plus(1, ChronoUnit.HOURS);

        // Attack 1: modify User A's habit
        SyncRequest habitAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(new HabitDto(habitId, "Hacked Habit", "Tampered", HabitFrequency.WEEKLY, 0, "Hack", later, later)),
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(habitAttack)))
                .andExpect(status().isForbidden());

        // Attack 2: modify User A's habit log
        SyncRequest logAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(new HabitLogDto(logId, habitId, LocalDate.now(), false, later, later)),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(logAttack)))
                .andExpect(status().isForbidden());

        // Attack 3: attach new habit log to User A's habit
        UUID rogueLogId = UUID.randomUUID();
        SyncRequest attachLogAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(new HabitLogDto(rogueLogId, habitId, LocalDate.now().minusDays(2), true, later, later)),
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(attachLogAttack)))
                .andExpect(status().isForbidden());

        assertThat(habitRepository.findById(habitId).orElseThrow().getTitle()).isEqualTo("Meditate");
        assertThat(habitLogRepository.findById(logId).orElseThrow().isCompleted()).isTrue();
        assertThat(habitLogRepository.findById(rogueLogId)).isEmpty();
    }

    @Test
    void userBCannotManipulateUserATimetableRecords() throws Exception {
        UUID ttId = UUID.randomUUID();
        UUID actId = UUID.randomUUID();
        UUID wsId = UUID.randomUUID();
        UUID ovId = UUID.randomUUID();
        UUID assignId = UUID.randomUUID();
        Instant now = Instant.now();

        SyncRequest userARequest = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(new TimetableDto(ttId, "Deep Work", "Focus", "#111111", "clock", false, now, now)),
                List.of(new TimetableActivityDto(actId, ttId, 1, "Coding", "09:00", "11:00", "Desk", "", "#111111", null, null, now, now)),
                List.of(new WeeklyScheduleDto(wsId, 1, ttId, now, now)),
                List.of(new TimetableOverrideDto(ovId, LocalDate.of(2026, 8, 20), ttId, "[]", now, now)),
                List.of(new TimetableAssignmentDto(assignId, ttId, LocalDate.of(2026, 8, 1), LocalDate.of(2026, 8, 31), now, now))
        );
        mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", bearer(tokenA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(userARequest)))
                .andExpect(status().isOk());

        Instant later = now.plus(1, ChronoUnit.HOURS);

        // 1. Modify User A's timetable
        SyncRequest ttAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(new TimetableDto(ttId, "Hacked TT", "", "#000", "x", false, later, later)),
                List.of(), List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync").header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(ttAttack)))
                .andExpect(status().isForbidden());

        // 2. Attach new activity to User A's timetable
        UUID rogueActId = UUID.randomUUID();
        SyncRequest actAttachAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(),
                List.of(new TimetableActivityDto(rogueActId, ttId, 2, "Injected", "10:00", "11:00", "", "", "#000", null, null, later, later)),
                List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync").header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(actAttachAttack)))
                .andExpect(status().isForbidden());

        // 3. Modify User A's activity
        SyncRequest actModifyAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(),
                List.of(new TimetableActivityDto(actId, ttId, 1, "Hacked Coding", "09:00", "11:00", "", "", "#000", null, null, later, later)),
                List.of(), List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync").header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(actModifyAttack)))
                .andExpect(status().isForbidden());

        // 4. Attach weekly schedule to User A's timetable
        UUID rogueWsId = UUID.randomUUID();
        SyncRequest wsAttachAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(),
                List.of(new WeeklyScheduleDto(rogueWsId, 3, ttId, later, later)),
                List.of(), List.of()
        );
        mockMvc.perform(post("/api/v1/sync").header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(wsAttachAttack)))
                .andExpect(status().isForbidden());

        // 5. Modify User A's override
        SyncRequest ovAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(),
                List.of(new TimetableOverrideDto(ovId, LocalDate.of(2026, 8, 20), ttId, "[\"hack\"]", later, later)),
                List.of()
        );
        mockMvc.perform(post("/api/v1/sync").header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(ovAttack)))
                .andExpect(status().isForbidden());

        // 6. Attach assignment to User A's timetable
        UUID rogueAssignId = UUID.randomUUID();
        SyncRequest assignAttack = new SyncRequest(
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), List.of(),
                List.of(new TimetableAssignmentDto(rogueAssignId, ttId, LocalDate.of(2026, 9, 1), null, later, later))
        );
        mockMvc.perform(post("/api/v1/sync").header("Authorization", bearer(tokenB))
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(assignAttack)))
                .andExpect(status().isForbidden());

        assertThat(timetableRepository.findById(ttId).orElseThrow().getName()).isEqualTo("Deep Work");
        assertThat(timetableActivityRepository.findById(actId).orElseThrow().getTitle()).isEqualTo("Coding");
        assertThat(timetableActivityRepository.findById(rogueActId)).isEmpty();
        assertThat(weeklyScheduleRepository.findById(rogueWsId)).isEmpty();
        assertThat(timetableOverrideRepository.findById(ovId).orElseThrow().getCustomActivities()).isEqualTo("[]");
        assertThat(timetableAssignmentRepository.findById(rogueAssignId)).isEmpty();
    }
}
