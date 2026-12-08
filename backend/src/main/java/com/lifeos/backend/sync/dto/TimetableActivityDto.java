package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.util.UUID;

public record TimetableActivityDto(
    UUID id,
    UUID timetableId,
    int dayOfWeek,
    String title,
    String startTime,
    String endTime,
    String location,
    String notes,
    String color,
    String repeatSettings,
    Integer reminderOffset,
    Instant createdAt,
    Instant updatedAt
) {}
