package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.util.UUID;

public record WeeklyScheduleDto(
    UUID id,
    int dayOfWeek,
    UUID timetableId,
    Instant createdAt,
    Instant updatedAt
) {}
