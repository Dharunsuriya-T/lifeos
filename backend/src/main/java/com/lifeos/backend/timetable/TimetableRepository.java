package com.lifeos.backend.timetable;

import com.lifeos.backend.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TimetableRepository extends JpaRepository<Timetable, UUID> {
    List<Timetable> findByUser(User user);
    List<Timetable> findByUserAndUpdatedAtAfter(User user, Instant updatedAt);
    Optional<Timetable> findByIdAndUserId(UUID id, UUID userId);
}
