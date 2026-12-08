package com.lifeos.backend.sync;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.backend.goal.Goal;
import com.lifeos.backend.goal.GoalRepository;
import com.lifeos.backend.security.JwtService;
import com.lifeos.backend.support.AbstractPostgresIntegrationTest;
import com.lifeos.backend.task.TaskRepository;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class TimestampContractIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private JwtService jwtService;
    @Autowired private GoalRepository goalRepository;
    @Autowired private TaskRepository taskRepository;

    private String token;

    @BeforeEach
    void setUp() {
        taskRepository.deleteAll();
        goalRepository.deleteAll();
        userRepository.deleteAll();

        User u = new User();
        u.setId(UUID.randomUUID());
        u.setEmail("tz-user@example.com");
        u.setFirstName("TZ");
        u.setLastName("User");
        u.setRole(Role.USER);
        u.setAuthProvider(AuthProvider.LOCAL);
        u.setEnabled(true);
        userRepository.save(u);
        token = jwtService.generateAccessToken(u.getEmail());
    }

    @Test
    void acceptsBrowserUtcAndOffsetIsoTimestampsAndReturnsConsistentUtcInstants() throws Exception {
        UUID goalUtcId = UUID.randomUUID();
        UUID goalOffsetId = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();

        String payload = """
                {
                  "lastSyncTime": "2026-01-01T00:00:00.000Z",
                  "goals": [
                    {
                      "id": "%s",
                      "title": "UTC Goal",
                      "description": "",
                      "priority": "HIGH",
                      "status": "IN_PROGRESS",
                      "progressPercentage": 0,
                      "targetDate": "2026-12-31T23:59:59.000Z",
                      "lifeArea": "Tech",
                      "motivation": "",
                      "createdAt": "2026-08-01T10:00:00.123Z",
                      "updatedAt": "2026-08-01T10:00:00.123Z"
                    },
                    {
                      "id": "%s",
                      "title": "IST Offset Goal",
                      "description": "",
                      "priority": "MEDIUM",
                      "status": "NOT_STARTED",
                      "progressPercentage": 0,
                      "targetDate": "2026-12-31T18:30:00+05:30",
                      "lifeArea": "Health",
                      "motivation": "",
                      "createdAt": "2026-08-01T15:30:00+05:30",
                      "updatedAt": "2026-08-01T15:30:00+05:30"
                    }
                  ],
                  "roadmaps": [],
                  "roadmapNodes": [],
                  "tasks": [
                    {
                      "id": "%s",
                      "goalId": "%s",
                      "title": "Mobile Task",
                      "description": "",
                      "dueDate": "2026-08-15T12:00:00Z",
                      "priority": "MEDIUM",
                      "status": "TODO",
                      "isRecurring": false,
                      "estimatedTime": 30,
                      "actualTime": 0,
                      "lifeArea": "Tech",
                      "dependencyIds": [],
                      "createdAt": "2026-08-01T10:00:00Z",
                      "updatedAt": "2026-08-01T10:00:00Z"
                    }
                  ],
                  "projects": [],
                  "projectMilestones": [],
                  "learningItems": [],
                  "notes": [],
                  "journals": [],
                  "habits": [],
                  "habitLogs": [],
                  "timetables": [],
                  "timetableActivities": [],
                  "weeklySchedules": [],
                  "timetableOverrides": [],
                  "timetableAssignments": [],
                  "deletions": []
                }
                """.formatted(goalUtcId, goalOffsetId, taskId, goalUtcId);

        MvcResult res = mockMvc.perform(post("/api/v1/sync")
                        .header("Authorization", "Bearer " + token)
                        .header("X-Timezone", "Asia/Kolkata")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode root = objectMapper.readTree(res.getResponse().getContentAsString());
        assertThat(root.get("syncTime").asText()).endsWith("Z");

        Goal offsetGoal = goalRepository.findById(goalOffsetId).orElseThrow();
        // 2026-12-31T18:30:00+05:30 == 2026-12-31T13:00:00Z
        assertThat(offsetGoal.getTargetDate()).isEqualTo(Instant.parse("2026-12-31T13:00:00Z"));
    }

    @Test
    void rejectsInvalidIanaTimezoneHeader() throws Exception {
        mockMvc.perform(get("/api/v1/dashboard")
                        .header("Authorization", "Bearer " + token)
                        .header("X-Timezone", "Invalid/Zone_Name"))
                .andExpect(status().isBadRequest());
    }
}
