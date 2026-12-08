package com.lifeos.backend.timetable;

import com.lifeos.backend.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TimetableActivityRepository extends JpaRepository<TimetableActivity, UUID> {
    List<TimetableActivity> findByTimetable(Timetable timetable);
    List<TimetableActivity> findByTimetableUserAndUpdatedAtAfter(User user, Instant updatedAt);

    @Query("SELECT ta FROM TimetableActivity ta JOIN ta.timetable t WHERE ta.id = :id AND t.user.id = :userId")
    Optional<TimetableActivity> findByIdAndUserId(@Param("id") UUID id, @Param("userId") UUID userId);
}
