package com.lifeos.backend.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.lifeos.backend.exception.InvalidCredentialsException;
import com.lifeos.backend.security.GoogleTokenService;
import com.lifeos.backend.security.RefreshTokenRepository;
import com.lifeos.backend.support.AbstractPostgresIntegrationTest;
import com.lifeos.backend.user.AuthProvider;
import com.lifeos.backend.user.Role;
import com.lifeos.backend.user.User;
import com.lifeos.backend.user.UserRepository;
import com.lifeos.backend.user.dto.GoogleLoginRequest;
import com.lifeos.backend.user.dto.LoginRequest;
import com.lifeos.backend.user.dto.LoginResponse;
import com.lifeos.backend.user.dto.RegisterRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class GoogleAuthIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RefreshTokenRepository refreshTokenRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @MockitoBean
    private GoogleTokenService googleTokenService;

    @BeforeEach
    void setUp() {
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void validGoogleCredentialRegistersUserAndIssuesBackendTokens() throws Exception {
        GoogleIdToken.Payload payload = new GoogleIdToken.Payload();
        payload.setEmail("googleuser@gmail.com");
        payload.setEmailVerified(true);
        payload.set("given_name", "Google");
        payload.set("family_name", "User");

        when(googleTokenService.verify("valid-google-token")).thenReturn(payload);

        MvcResult result = mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GoogleLoginRequest("valid-google-token"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        LoginResponse response = objectMapper.readValue(result.getResponse().getContentAsString(), LoginResponse.class);
        assertThat(response.accessToken()).isNotBlank();
        assertThat(response.refreshToken()).isNotBlank();

        User saved = userRepository.findByEmail("googleuser@gmail.com").orElseThrow();
        assertThat(saved.getAuthProvider()).isEqualTo(AuthProvider.GOOGLE);
        assertThat(saved.getPasswordHash()).isNull();
    }

    @Test
    void invalidOrUnverifiedGoogleCredentialReturnsUnauthorized() throws Exception {
        when(googleTokenService.verify("bad-token"))
                .thenThrow(new InvalidCredentialsException("Invalid Google ID token"));

        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GoogleLoginRequest("bad-token"))))
                .andExpect(status().isUnauthorized());

        assertThat(userRepository.count()).isZero();
    }

    @Test
    void existingLocalAccountCannotBeAutoLinkedViaGoogle() throws Exception {
        User localUser = new User();
        localUser.setId(UUID.randomUUID());
        localUser.setEmail("existing@example.com");
        localUser.setPasswordHash(passwordEncoder.encode("StrongPass123!"));
        localUser.setFirstName("Local");
        localUser.setLastName("Account");
        localUser.setRole(Role.USER);
        localUser.setAuthProvider(AuthProvider.LOCAL);
        localUser.setEnabled(true);
        userRepository.save(localUser);

        GoogleIdToken.Payload payload = new GoogleIdToken.Payload();
        payload.setEmail("existing@example.com");
        payload.setEmailVerified(true);
        when(googleTokenService.verify("google-for-local")).thenReturn(payload);

        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GoogleLoginRequest("google-for-local"))))
                .andExpect(status().isConflict());

        User unchanged = userRepository.findByEmail("existing@example.com").orElseThrow();
        assertThat(unchanged.getAuthProvider()).isEqualTo(AuthProvider.LOCAL);
        assertThat(refreshTokenRepository.count()).isZero();
    }

    @Test
    void normalEmailPasswordRegistrationAndLoginArePreserved() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new RegisterRequest("normal@example.com", "StrongPass123!", "Normal", "User"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("normal@example.com"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest("normal@example.com", "StrongPass123!"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty());
    }
}
