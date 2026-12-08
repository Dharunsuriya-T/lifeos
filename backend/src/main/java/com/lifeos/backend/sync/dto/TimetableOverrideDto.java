package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record TimetableOverrideDto(
    UUID id,
    LocalDate overrideDate,
    UUID timetableId,
    String customActivities,
    Instant createdAt,
    Instant updatedAt
) {}
