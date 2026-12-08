package com.lifeos.backend.auth;

import com.lifeos.backend.user.dto.*;
import com.lifeos.backend.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserService userService;

    @PostMapping("/register")
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        log.debug("Processing registration request");
        return userService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return userService.login(request);
    }

    @PostMapping("/refresh")
    public AccessTokenResponse refresh(@Valid @RequestBody RefreshTokenRequest request) {
        return userService.refreshAccessToken(request);
    }

    @PostMapping("/logout")
    public void logout(@Valid @RequestBody RefreshTokenRequest request) {
        userService.logout(request);
    }

    @PostMapping("/logout-all")
    public void logoutAll(Authentication authentication) {
        userService.logoutAll(authentication.getName());
    }

    @GetMapping("/sessions")
    public List<SessionResponse> listSessions(Authentication authentication) {
        return userService.listActiveSessions(authentication.getName());
    }

    @DeleteMapping("/sessions/{sessionId}")
    public void revokeSession(@PathVariable UUID sessionId, Authentication authentication) {
        userService.revokeSession(authentication.getName(), sessionId);
    }

    @PostMapping("/google")
    public LoginResponse googleLogin(@Valid @RequestBody GoogleLoginRequest request) {
        return userService.googleLogin(request);
    }
}
