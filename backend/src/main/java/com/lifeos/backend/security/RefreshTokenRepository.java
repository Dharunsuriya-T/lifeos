package com.lifeos.backend.security;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository
        extends JpaRepository<RefreshToken, UUID> {

    @Query("""
    SELECT rt
    FROM RefreshToken rt
    JOIN FETCH rt.user
    WHERE rt.tokenHash = :tokenHash
""")
    Optional<RefreshToken> findByTokenHash(
            @Param("tokenHash") String tokenHash
    );

    Optional<RefreshToken> findByIdAndUserId(UUID id, UUID userId);

    List<RefreshToken> findByUserIdAndRevokedFalseAndExpiresAtAfter(UUID userId, Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
    UPDATE RefreshToken rt
    SET rt.revoked = true, rt.revokedAt = :now
    WHERE rt.tokenFamilyId = :familyId AND rt.revoked = false
""")
    int revokeFamily(@Param("familyId") UUID familyId, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
    UPDATE RefreshToken rt
    SET rt.revoked = true, rt.revokedAt = :now
    WHERE rt.user.id = :userId AND rt.revoked = false
""")
    int revokeAllByUserId(@Param("userId") UUID userId, @Param("now") Instant now);
}
