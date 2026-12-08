package com.lifeos.backend.sync.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record JournalDto(
    UUID id,
    LocalDate entryDate,
    String wins,
    String challenges,
    String lessonsLearned,
    String gratitude,
    String mood,
    String energyLevel,
    String title,
    boolean isArchived,
    String tags,
    Instant createdAt,
    Instant updatedAt
) {}
