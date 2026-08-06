package com.lifeos.backend.sync.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record TimetableDto(
    UUID id,
    String name,
    String description,
    String color,
    String icon,
    boolean isArchived,
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {}
