package com.lifeos.backend.user.service;

import com.lifeos.backend.exception.EmailAlreadyExistsException;
import com.lifeos.backend.exception.InvalidCredentialsException;
import com.lifeos.backend.exception.InvalidSyncReferenceException;
import com.lifeos.backend.security.GoogleTokenService;
import com.lifeos.backend.security.JwtService;
import com.lifeos.backend.security.RefreshToken;
import com.lifeos.backend.security.RefreshTokenRepository;
import com.lifeos.backend.user.*;
import com.lifeos.backend.user.dto.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final GoogleTokenService googleTokenService;

    public UserResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.email())) {
            throw new EmailAlreadyExistsException("Email already exists");
        }

        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail(request.email());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFirstName(request.firstName());
        user.setLastName(request.lastName());
        user.setRole(Role.USER);
        user.setAuthProvider(AuthProvider.LOCAL);
        user.setEnabled(true);

        User savedUser = userRepository.save(user);

        return new UserResponse(
                savedUser.getId(),
                savedUser.getEmail(),
                savedUser.getFirstName(),
                savedUser.getLastName()
        );
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!user.isEnabled()) {
            throw new InvalidCredentialsException("Account is disabled");
        }
        if (user.getPasswordHash() == null) {
            throw new InvalidCredentialsException("Invalid email or password");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        return issueSessionTokens(user, UUID.randomUUID());
    }

    @Transactional(noRollbackFor = InvalidCredentialsException.class)
    public AccessTokenResponse refreshAccessToken(RefreshTokenRequest request) {
        String presentedHash = jwtService.hashRefreshToken(request.refreshToken());
        RefreshToken refreshToken = refreshTokenRepository.findByTokenHash(presentedHash)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid refresh token"));

        User user = refreshToken.getUser();
        Instant now = Instant.now();

        if (!user.isEnabled()) {
            refreshTokenRepository.revokeAllByUserId(user.getId(), now);
            throw new InvalidCredentialsException("Account is disabled");
        }

        // Reuse detection: if an already-used/rotated token is presented again, revoke the entire token family.
        if (refreshToken.getUsedAt() != null || refreshToken.getReplacedByTokenHash() != null) {
            log.warn("Refresh token reuse detected for userId={} familyId={}", user.getId(), refreshToken.getTokenFamilyId());
            refreshTokenRepository.revokeFamily(refreshToken.getTokenFamilyId(), now);
            throw new InvalidCredentialsException("Refresh token reuse detected");
        }

        if (refreshToken.isRevoked() || !refreshToken.getExpiresAt().isAfter(now)) {
            throw new InvalidCredentialsException("Invalid or expired refresh token");
        }

        // Rotate refresh token: mark current token as used/revoked and issue a new one in the same family
        String newRawRefreshToken = jwtService.generateOpaqueRefreshToken();
        String newTokenHash = jwtService.hashRefreshToken(newRawRefreshToken);

        refreshToken.setUsedAt(now);
        refreshToken.setRevoked(true);
        refreshToken.setRevokedAt(now);
        refreshToken.setReplacedByTokenHash(newTokenHash);
        refreshTokenRepository.save(refreshToken);

        RefreshToken nextEntity = new RefreshToken();
        nextEntity.setId(UUID.randomUUID());
        nextEntity.setTokenHash(newTokenHash);
        nextEntity.setTokenFamilyId(refreshToken.getTokenFamilyId());
        nextEntity.setUser(user);
        nextEntity.setExpiresAt(jwtService.getRefreshTokenExpiryDate());
        nextEntity.setRevoked(false);
        refreshTokenRepository.save(nextEntity);

        String accessToken = jwtService.generateAccessToken(user.getEmail());
        return new AccessTokenResponse(accessToken, newRawRefreshToken);
    }

    @Transactional
    public void logout(RefreshTokenRequest request) {
        String presentedHash = jwtService.hashRefreshToken(request.refreshToken());
        RefreshToken refreshToken = refreshTokenRepository.findByTokenHash(presentedHash)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid refresh token"));

        if (!refreshToken.isRevoked()) {
            refreshToken.setRevoked(true);
            refreshToken.setRevokedAt(Instant.now());
            refreshTokenRepository.save(refreshToken);
        }
    }

    @Transactional
    public void logoutAll(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new InvalidCredentialsException("User not found"));
        refreshTokenRepository.revokeAllByUserId(user.getId(), Instant.now());
    }

    @Transactional(readOnly = true)
    public List<SessionResponse> listActiveSessions(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new InvalidCredentialsException("User not found"));
        return refreshTokenRepository.findByUserIdAndRevokedFalseAndExpiresAtAfter(user.getId(), Instant.now())
                .stream()
                .map(rt -> new SessionResponse(rt.getId(), rt.getCreatedAt(), rt.getExpiresAt(), rt.isRevoked()))
                .toList();
    }

    @Transactional
    public void revokeSession(String email, UUID sessionId) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new InvalidCredentialsException("User not found"));
        RefreshToken token = refreshTokenRepository.findByIdAndUserId(sessionId, user.getId())
                .orElseGet(() -> {
                    if (refreshTokenRepository.existsById(sessionId)) {
                        throw new AccessDeniedException("Access denied to session: " + sessionId);
                    }
                    throw new InvalidSyncReferenceException("Session not found: " + sessionId);
                });
        if (!token.isRevoked()) {
            token.setRevoked(true);
            token.setRevokedAt(Instant.now());
            refreshTokenRepository.save(token);
        }
    }

    @Transactional
    public LoginResponse googleLogin(GoogleLoginRequest request) {
        var payload = googleTokenService.verify(request.idToken());
        String email = payload.getEmail();

        User user = userRepository.findByEmail(email)
                .map(existingUser -> {
                    if (!existingUser.isEnabled()) {
                        throw new InvalidCredentialsException("Account is disabled");
                    }
                    if (existingUser.getAuthProvider() != AuthProvider.GOOGLE) {
                        throw new EmailAlreadyExistsException(
                                "An account with this email already exists using password login. Please sign in with your password."
                        );
                    }
                    return existingUser;
                })
                .orElseGet(() -> {
                    User newUser = new User();
                    newUser.setId(UUID.randomUUID());
                    newUser.setEmail(email);

                    String firstName = (String) payload.get("given_name");
                    if (firstName == null || firstName.trim().isEmpty()) {
                        firstName = (String) payload.get("name");
                    }
                    if (firstName == null || firstName.trim().isEmpty()) {
                        firstName = email.split("@")[0];
                    }
                    newUser.setFirstName(firstName);

                    String lastName = (String) payload.get("family_name");
                    if (lastName == null || lastName.trim().isEmpty()) {
                        lastName = "User";
                    }
                    newUser.setLastName(lastName);

                    newUser.setRole(Role.USER);
                    newUser.setAuthProvider(AuthProvider.GOOGLE);
                    newUser.setEnabled(true);
                    return userRepository.save(newUser);
                });

        return issueSessionTokens(user, UUID.randomUUID());
    }

    private LoginResponse issueSessionTokens(User user, UUID familyId) {
        String accessToken = jwtService.generateAccessToken(user.getEmail());
        String rawRefreshToken = jwtService.generateOpaqueRefreshToken();

        RefreshToken refreshTokenEntity = new RefreshToken();
        refreshTokenEntity.setId(UUID.randomUUID());
        refreshTokenEntity.setTokenHash(jwtService.hashRefreshToken(rawRefreshToken));
        refreshTokenEntity.setTokenFamilyId(familyId);
        refreshTokenEntity.setUser(user);
        refreshTokenEntity.setExpiresAt(jwtService.getRefreshTokenExpiryDate());
        refreshTokenEntity.setRevoked(false);
        refreshTokenRepository.save(refreshTokenEntity);

        return new LoginResponse(accessToken, rawRefreshToken);
    }
}
