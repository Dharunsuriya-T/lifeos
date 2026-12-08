package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record HabitLogDto(
    UUID id,
    UUID habitId,
    LocalDate completedDate,
    boolean isCompleted,
    Instant createdAt,
    Instant updatedAt
) {}
