package com.lifeos.backend.timetable;

import com.lifeos.backend.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface TimetableActivityRepository extends JpaRepository<TimetableActivity, UUID> {
    List<TimetableActivity> findByTimetable(Timetable timetable);
    List<TimetableActivity> findByTimetableUserAndUpdatedAtAfter(User user, LocalDateTime updatedAt);
}
