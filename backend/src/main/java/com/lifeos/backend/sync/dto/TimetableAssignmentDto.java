package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record TimetableAssignmentDto(
    UUID id,
    UUID timetableId,
    LocalDate startDate,
    LocalDate endDate,
    Instant createdAt,
    Instant updatedAt
) {}
