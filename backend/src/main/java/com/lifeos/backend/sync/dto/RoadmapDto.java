package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.util.UUID;

public record RoadmapDto(
    UUID id,
    UUID goalId,
    UUID parentRoadmapNodeId,
    String title,
    String description,
    boolean isTemplate,
    boolean isPublic,
    Instant createdAt,
    Instant updatedAt
) {}
