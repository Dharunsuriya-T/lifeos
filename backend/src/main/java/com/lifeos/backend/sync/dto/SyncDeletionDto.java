package com.lifeos.backend.sync.dto;

import com.lifeos.backend.sync.SyncEntityType;

import java.time.Instant;
import java.util.UUID;

public record SyncDeletionDto(
    SyncEntityType entityType,
    UUID entityId,
    Instant deletedAt
) {}
