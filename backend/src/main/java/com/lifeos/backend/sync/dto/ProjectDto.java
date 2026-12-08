package com.lifeos.backend.sync.dto;

import com.lifeos.backend.project.ProjectStatus;

import java.time.Instant;
import java.util.UUID;

public record ProjectDto(
    UUID id,
    UUID goalId,
    String title,
    String description,
    ProjectStatus status,
    Instant deadline,
    Instant createdAt,
    Instant updatedAt
) {}
