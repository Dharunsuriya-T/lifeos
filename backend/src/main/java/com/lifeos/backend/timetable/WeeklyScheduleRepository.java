package com.lifeos.backend.timetable;

import com.lifeos.backend.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WeeklyScheduleRepository extends JpaRepository<WeeklySchedule, UUID> {
    List<WeeklySchedule> findByUser(User user);
    List<WeeklySchedule> findByUserAndUpdatedAtAfter(User user, Instant updatedAt);
    Optional<WeeklySchedule> findByIdAndUserId(UUID id, UUID userId);
}
