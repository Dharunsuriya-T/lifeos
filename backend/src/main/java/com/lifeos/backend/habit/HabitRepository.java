package com.lifeos.backend.habit;

import com.lifeos.backend.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface HabitRepository extends JpaRepository<Habit, UUID> {
    List<Habit> findByUser(User user);
    List<Habit> findByUserAndUpdatedAtAfter(User user, Instant timestamp);
    Optional<Habit> findByIdAndUserId(UUID id, UUID userId);
}
