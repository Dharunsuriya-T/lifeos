package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.util.UUID;

public record ProjectMilestoneDto(
    UUID id,
    UUID projectId,
    String title,
    String description,
    boolean isCompleted,
    Instant dueDate,
    Instant createdAt,
    Instant updatedAt
) {}
