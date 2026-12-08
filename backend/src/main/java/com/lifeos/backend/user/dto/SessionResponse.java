package com.lifeos.backend.user.dto;

import java.time.Instant;
import java.util.UUID;

public record SessionResponse(
        UUID id,
        Instant createdAt,
        Instant expiresAt,
        boolean revoked
) {}
