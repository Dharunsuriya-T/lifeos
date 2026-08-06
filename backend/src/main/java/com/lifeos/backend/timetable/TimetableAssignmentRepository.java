package com.lifeos.backend.timetable;

import com.lifeos.backend.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface TimetableAssignmentRepository extends JpaRepository<TimetableAssignment, UUID> {
    List<TimetableAssignment> findByUser(User user);
    List<TimetableAssignment> findByUserAndUpdatedAtAfter(User user, LocalDateTime updatedAt);
}
