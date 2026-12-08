package com.lifeos.backend.sync;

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
public interface SyncDeletionRepository extends JpaRepository<SyncDeletion, UUID> {

    Optional<SyncDeletion> findByUserIdAndEntityTypeAndEntityId(
            UUID userId,
            SyncEntityType entityType,
            UUID entityId
    );

    List<SyncDeletion> findByUserId(UUID userId);

    @Query("SELECT sd FROM SyncDeletion sd WHERE (sd.user = :user OR sd.isPublic = true) AND sd.deletedAt > :timestamp")
    List<SyncDeletion> findByUserOrPublicAndDeletedAtAfter(
            @Param("user") User user,
            @Param("timestamp") Instant timestamp
    );
}
