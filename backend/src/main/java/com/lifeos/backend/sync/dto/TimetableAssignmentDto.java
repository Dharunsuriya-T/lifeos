package com.lifeos.backend.sync.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record TimetableAssignmentDto(
    UUID id,
    UUID timetableId,
    LocalDate startDate,
    LocalDate endDate,
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {}
