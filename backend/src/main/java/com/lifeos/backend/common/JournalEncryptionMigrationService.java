package com.lifeos.backend.common;

import com.lifeos.backend.journal.Journal;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Idempotent batch migration service to re-encrypt legacy plaintext, legacy AES/ECB,
 * or rotated-key journal entries into the current AES-256-GCM versioned format.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class JournalEncryptionMigrationService {

    private final JournalEncryptionService encryptionService;

    @PersistenceContext
    private EntityManager entityManager;

    public record MigrationResult(int totalScanned, int migratedRecords, int alreadyCurrent) {}

    @Transactional
    public MigrationResult migrateAllJournals() {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery(
                "SELECT id, wins, challenges, lessons_learned, gratitude FROM journals"
        ).getResultList();

        int migrated = 0;
        int alreadyCurrent = 0;

        for (Object[] row : rows) {
            UUID id = (UUID) row[0];
            String rawWins = (String) row[1];
            String rawChallenges = (String) row[2];
            String rawLessons = (String) row[3];
            String rawGratitude = (String) row[4];

            boolean needsMigration = needsReEncryption(rawWins)
                    || needsReEncryption(rawChallenges)
                    || needsReEncryption(rawLessons)
                    || needsReEncryption(rawGratitude);

            if (!needsMigration) {
                alreadyCurrent++;
                continue;
            }

            String newWins = reEncryptColumn(rawWins);
            String newChallenges = reEncryptColumn(rawChallenges);
            String newLessons = reEncryptColumn(rawLessons);
            String newGratitude = reEncryptColumn(rawGratitude);

            entityManager.createNativeQuery(
                    "UPDATE journals SET wins = :wins, challenges = :challenges, " +
                    "lessons_learned = :lessons, gratitude = :gratitude WHERE id = :id"
            )
                    .setParameter("wins", newWins)
                    .setParameter("challenges", newChallenges)
                    .setParameter("lessons", newLessons)
                    .setParameter("gratitude", newGratitude)
                    .setParameter("id", id)
                    .executeUpdate();

            migrated++;
        }

        // Clear persistence context so subsequent JPA reads reload migrated columns cleanly
        entityManager.flush();
        entityManager.clear();

        log.info("Journal encryption migration completed: scanned={}, migrated={}, alreadyCurrent={}",
                rows.size(), migrated, alreadyCurrent);
        return new MigrationResult(rows.size(), migrated, alreadyCurrent);
    }

    private boolean needsReEncryption(String rawDbValue) {
        return rawDbValue != null && !encryptionService.isCurrentVersion(rawDbValue);
    }

    private String reEncryptColumn(String rawDbValue) {
        if (rawDbValue == null) {
            return null;
        }
        String plaintext = encryptionService.decrypt(rawDbValue);
        String reEncrypted = encryptionService.encrypt(plaintext);
        String verified = encryptionService.decrypt(reEncrypted);
        if (!plaintext.equals(verified)) {
            throw new IllegalStateException("Round-trip encryption verification failed during migration");
        }
        return reEncrypted;
    }
}
