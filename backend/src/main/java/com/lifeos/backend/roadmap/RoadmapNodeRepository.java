package com.lifeos.backend.roadmap;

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
public interface RoadmapNodeRepository extends JpaRepository<RoadmapNode, UUID> {
    List<RoadmapNode> findByRoadmap(Roadmap roadmap);

    @Query("SELECT rn FROM RoadmapNode rn JOIN rn.roadmap r WHERE rn.id = :id AND r.user.id = :userId")
    Optional<RoadmapNode> findByIdAndUserId(@Param("id") UUID id, @Param("userId") UUID userId);

    @Query("SELECT rn FROM RoadmapNode rn JOIN rn.roadmap r WHERE r.user = :user AND rn.updatedAt > :timestamp")
    List<RoadmapNode> findByUserAndUpdatedAtAfter(@Param("user") User user, @Param("timestamp") Instant timestamp);

    @Query("SELECT rn FROM RoadmapNode rn JOIN rn.roadmap r WHERE (r.user = :user OR r.isPublic = true) AND rn.updatedAt > :timestamp")
    List<RoadmapNode> findByUserOrPublicAndUpdatedAtAfter(@Param("user") User user, @Param("timestamp") Instant timestamp);
}
