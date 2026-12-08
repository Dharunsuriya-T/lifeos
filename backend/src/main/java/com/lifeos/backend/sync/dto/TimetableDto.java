package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.util.UUID;

public record TimetableDto(
    UUID id,
    String name,
    String description,
    String color,
    String icon,
    boolean isArchived,
    Instant createdAt,
    Instant updatedAt
) {}
