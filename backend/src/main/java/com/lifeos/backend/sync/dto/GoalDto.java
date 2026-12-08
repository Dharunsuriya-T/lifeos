package com.lifeos.backend.sync.dto;

import com.lifeos.backend.goal.GoalPriority;
import com.lifeos.backend.goal.GoalStatus;

import java.time.Instant;
import java.util.UUID;

public record GoalDto(
    UUID id,
    String title,
    String description,
    GoalPriority priority,
    GoalStatus status,
    int progressPercentage,
    Instant targetDate,
    String lifeArea,
    String motivation,
    Instant createdAt,
    Instant updatedAt
) {}
