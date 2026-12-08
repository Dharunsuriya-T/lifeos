package com.lifeos.backend.goal;

import com.lifeos.backend.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GoalRepository extends JpaRepository<Goal, UUID> {
    List<Goal> findByUser(User user);
    List<Goal> findByUserAndUpdatedAtAfter(User user, Instant timestamp);
    Optional<Goal> findByIdAndUserId(UUID id, UUID userId);
}
