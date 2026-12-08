package com.lifeos.backend.common;

import com.lifeos.backend.journal.Journal;
import com.lifeos.backend.journal.JournalRepository;
import com.lifeos.backend.support.AbstractPostgresIntegrationTest;
import com.lifeos.backend.user.AuthProvider;
import com.lifeos.backend.user.Role;
import com.lifeos.backend.user.User;
import com.lifeos.backend.user.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class JournalEncryptionIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired private JournalRepository journalRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private JournalEncryptionMigrationService migrationService;
    @Autowired private JournalEncryptionService encryptionService;
    @Autowired private EntityManager entityManager;

    private User user;

    @BeforeEach
    void setUp() {
        journalRepository.deleteAll();
        userRepository.deleteAll();

        user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("journal@example.com");
        user.setFirstName("Journal");
        user.setLastName("User");
        user.setRole(Role.USER);
        user.setAuthProvider(AuthProvider.LOCAL);
        user.setEnabled(true);
        user = userRepository.save(user);
    }

    @Test
    void storesVersionedAesGcmCiphertextInPostgresAndDecryptsOnRead() {
        UUID id = UUID.randomUUID();
        Journal j = new Journal();
        j.setId(id);
        j.setUser(user);
        j.setEntryDate(LocalDate.of(2026, 8, 10));
        j.setWins("Shipped encryption 🚀");
        j.setChallenges("Legacy compatibility");
        j.setLessonsLearned("Use AEAD");
        j.setGratitude("Team support");
        j.setMood("5");
        j.setEnergyLevel("4");
        journalRepository.saveAndFlush(j);

        String rawWins = jdbcTemplate.queryForObject(
                "SELECT wins FROM journals WHERE id = ?", String.class, id);
        assertThat(rawWins).startsWith("enc:v1:k1:");
        assertThat(rawWins).doesNotContain("Shipped encryption");

        entityManager.clear();
        Journal loaded = journalRepository.findById(id).orElseThrow();
        assertThat(loaded.getWins()).isEqualTo("Shipped encryption 🚀");
        assertThat(loaded.getChallenges()).isEqualTo("Legacy compatibility");
        assertThat(loaded.getLessonsLearned()).isEqualTo("Use AEAD");
        assertThat(loaded.getGratitude()).isEqualTo("Team support");
    }

    @Test
    void migratesLegacyPlaintextRowsIdempotentlyWithoutDataLoss() {
        UUID legacyId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO journals (id, user_id, entry_date, wins, challenges, lessons_learned, gratitude, is_archived, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                legacyId, user.getId(), LocalDate.of(2026, 7, 1),
                "Plaintext win", "Plaintext challenge", "Plaintext lesson", "Plaintext gratitude"
        );

        JournalEncryptionMigrationService.MigrationResult first = migrationService.migrateAllJournals();
        assertThat(first.totalScanned()).isEqualTo(1);
        assertThat(first.migratedRecords()).isEqualTo(1);
        assertThat(first.alreadyCurrent()).isZero();

        String rawWins = jdbcTemplate.queryForObject(
                "SELECT wins FROM journals WHERE id = ?", String.class, legacyId);
        assertThat(encryptionService.isCurrentVersion(rawWins)).isTrue();

        Journal loaded = journalRepository.findById(legacyId).orElseThrow();
        assertThat(loaded.getWins()).isEqualTo("Plaintext win");
        assertThat(loaded.getChallenges()).isEqualTo("Plaintext challenge");
        assertThat(loaded.getLessonsLearned()).isEqualTo("Plaintext lesson");
        assertThat(loaded.getGratitude()).isEqualTo("Plaintext gratitude");

        // Second run must be idempotent
        JournalEncryptionMigrationService.MigrationResult second = migrationService.migrateAllJournals();
        assertThat(second.migratedRecords()).isZero();
        assertThat(second.alreadyCurrent()).isEqualTo(1);
    }
}
