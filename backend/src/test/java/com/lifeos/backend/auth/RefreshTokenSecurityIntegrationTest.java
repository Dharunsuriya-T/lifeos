package com.lifeos.backend.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.backend.security.JwtService;
import com.lifeos.backend.security.RefreshToken;
import com.lifeos.backend.security.RefreshTokenRepository;
import com.lifeos.backend.support.AbstractPostgresIntegrationTest;
import com.lifeos.backend.user.AuthProvider;
import com.lifeos.backend.user.Role;
import com.lifeos.backend.user.User;
import com.lifeos.backend.user.UserRepository;
import com.lifeos.backend.user.dto.AccessTokenResponse;
import com.lifeos.backend.user.dto.LoginRequest;
import com.lifeos.backend.user.dto.LoginResponse;
import com.lifeos.backend.user.dto.RefreshTokenRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class RefreshTokenSecurityIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RefreshTokenRepository refreshTokenRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private JdbcTemplate jdbcTemplate;

    private User user;
    private User otherUser;

    @BeforeEach
    void setUp() {
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();

        user = createUser("rt-user@example.com", true);
        otherUser = createUser("rt-other@example.com", true);
    }

    private User createUser(String email, boolean enabled) {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("StrongPass123!"));
        u.setFirstName("Refresh");
        u.setLastName("User");
        u.setRole(Role.USER);
        u.setAuthProvider(AuthProvider.LOCAL);
        u.setEnabled(enabled);
        return userRepository.save(u);
    }

    private LoginResponse loginAs(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, "StrongPass123!"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readValue(res.getResponse().getContentAsString(), LoginResponse.class);
    }

    @Test
    void storesHashedOpaqueTokenAndRotatesWithReuseDetection() throws Exception {
        LoginResponse login = loginAs(user.getEmail());
        String r1 = login.refreshToken();

        // Raw opaque token must not be stored in DB; only SHA-256 hash is stored
        List<String> dbHashes = jdbcTemplate.queryForList("SELECT token_hash FROM refresh_tokens", String.class);
        assertThat(dbHashes).hasSize(1);
        assertThat(dbHashes.get(0)).isNotEqualTo(r1);
        assertThat(dbHashes.get(0)).isEqualTo(jwtService.hashRefreshToken(r1));
        assertThat(dbHashes.get(0)).hasSize(64);

        // Rotate R1 -> R2
        MvcResult refreshRes = mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(r1))))
                .andExpect(status().isOk())
                .andReturn();
        AccessTokenResponse rotated = objectMapper.readValue(refreshRes.getResponse().getContentAsString(), AccessTokenResponse.class);
        String r2 = rotated.refreshToken();
        assertThat(r2).isNotBlank().isNotEqualTo(r1);
        assertThat(rotated.accessToken()).isNotBlank();

        // Reuse of old R1 must fail AND revoke the entire token family (including R2)
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(r1))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(r2))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsExpiredAndRevokedTokens() throws Exception {
        LoginResponse login = loginAs(user.getEmail());
        RefreshToken rt = refreshTokenRepository.findByTokenHash(jwtService.hashRefreshToken(login.refreshToken())).orElseThrow();
        rt.setExpiresAt(Instant.now().minus(5, ChronoUnit.MINUTES));
        refreshTokenRepository.save(rt);

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(login.refreshToken()))))
                .andExpect(status().isUnauthorized());

        LoginResponse login2 = loginAs(user.getEmail());
        mockMvc.perform(post("/api/v1/auth/logout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(login2.refreshToken()))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(login2.refreshToken()))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void supportsIndividualSessionRevocationAndLogoutAllSessions() throws Exception {
        LoginResponse s1 = loginAs(user.getEmail());
        LoginResponse s2 = loginAs(user.getEmail());
        LoginResponse sOther = loginAs(otherUser.getEmail());

        MvcResult listRes = mockMvc.perform(get("/api/v1/auth/sessions")
                        .header("Authorization", "Bearer " + s1.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        List<?> sessions = objectMapper.readValue(listRes.getResponse().getContentAsString(), List.class);
        assertThat(sessions).hasSize(2);

        RefreshToken token1 = refreshTokenRepository.findByTokenHash(jwtService.hashRefreshToken(s1.refreshToken())).orElseThrow();
        RefreshToken tokenOther = refreshTokenRepository.findByTokenHash(jwtService.hashRefreshToken(sOther.refreshToken())).orElseThrow();

        // Other user cannot revoke user's session
        mockMvc.perform(delete("/api/v1/auth/sessions/" + token1.getId())
                        .header("Authorization", "Bearer " + sOther.accessToken()))
                .andExpect(status().isForbidden());

        // User can revoke their own session 1
        mockMvc.perform(delete("/api/v1/auth/sessions/" + token1.getId())
                        .header("Authorization", "Bearer " + s1.accessToken()))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(s1.refreshToken()))))
                .andExpect(status().isUnauthorized());

        // Session 2 still valid until logout-all
        mockMvc.perform(post("/api/v1/auth/logout-all")
                        .header("Authorization", "Bearer " + s2.accessToken()))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(s2.refreshToken()))))
                .andExpect(status().isUnauthorized());

        // Other user's session remains unaffected
        assertThat(refreshTokenRepository.findById(tokenOther.getId()).orElseThrow().isRevoked()).isFalse();
    }

    @Test
    void disabledAccountCannotLoginRefreshOrUseAccessToken() throws Exception {
        LoginResponse login = loginAs(user.getEmail());

        user.setEnabled(false);
        userRepository.save(user);

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(user.getEmail(), "StrongPass123!"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(login.refreshToken()))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + login.accessToken()))
                .andExpect(status().isUnauthorized());
    }
}
