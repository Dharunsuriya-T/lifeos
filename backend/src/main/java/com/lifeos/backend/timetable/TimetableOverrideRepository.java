package com.lifeos.backend.timetable;

import com.lifeos.backend.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TimetableOverrideRepository extends JpaRepository<TimetableOverride, UUID> {
    List<TimetableOverride> findByUser(User user);
    List<TimetableOverride> findByUserAndUpdatedAtAfter(User user, Instant updatedAt);
    Optional<TimetableOverride> findByIdAndUserId(UUID id, UUID userId);
}
