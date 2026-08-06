package com.lifeos.backend.sync.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record TimetableOverrideDto(
    UUID id,
    LocalDate overrideDate,
    UUID timetableId,
    String customActivities,
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {}
