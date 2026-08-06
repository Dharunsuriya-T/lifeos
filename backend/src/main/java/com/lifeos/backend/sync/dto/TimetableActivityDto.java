package com.lifeos.backend.sync.dto;

import java.time.LocalDateTime;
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
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {}
