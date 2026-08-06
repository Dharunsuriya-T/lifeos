package com.lifeos.backend.sync.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record WeeklyScheduleDto(
    UUID id,
    int dayOfWeek,
    UUID timetableId,
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {}
