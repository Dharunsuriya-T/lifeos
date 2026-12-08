# Journal Encryption Migration & Key Rotation Procedure

## Overview

Journal sensitive fields (`wins`, `challenges`, `lessons_learned`, `gratitude`) are encrypted at rest using **AES-256-GCM** with:

- Versioned ciphertext envelope: `enc:v1:<keyId>:<base64(12-byte IV || ciphertext || 128-bit GCM tag)>`
- Cryptographically random 12-byte nonce per encryption (`SecureRandom`)
- 256-bit (32-byte) keys configured via environment variables (`LIFEOS_ENCRYPTION_KEY`)
- Explicit key rotation (`LIFEOS_ENCRYPTION_KEY_ID` + `LIFEOS_ENCRYPTION_PREVIOUS_KEYS`)
- Explicit legacy AES/ECB and legacy plaintext compatibility (`LIFEOS_ENCRYPTION_LEGACY_KEY`, `LIFEOS_ENCRYPTION_ALLOW_LEGACY_PLAINTEXT`)

## Pre-Migration Checklist (Mandatory)

1. **Back up the PostgreSQL database before making any changes:**
   ```bash
   pg_dump "$DATABASE_URL" --format=custom --file="lifeos_pre_encryption_migration_$(date -u +%Y%m%dT%H%M%SZ).dump"
   ```
2. **Verify the backup can be restored** to a staging database or inspected with `pg_restore --list`.
3. **Generate a strong 256-bit active key** (never commit keys to Git):
   ```bash
   openssl rand -base64 32
   # Set as: LIFEOS_ENCRYPTION_KEY=base64:<generated_output>
   ```
4. **Configure environment variables:**
   - `LIFEOS_ENCRYPTION_KEY`: `base64:<32-byte-key>` (or exact 32-byte UTF-8 key)
   - `LIFEOS_ENCRYPTION_KEY_ID`: e.g. `k1` (increment to `k2` when rotating)
   - `LIFEOS_ENCRYPTION_LEGACY_KEY`: (if existing rows were encrypted with an older AES/ECB key)
   - `LIFEOS_ENCRYPTION_ALLOW_LEGACY_PLAINTEXT=true` during migration

## Executing the Safe Migration

1. Deploy the application with the configuration above. All newly created or updated journals are immediately written in `enc:v1:<keyId>:...` format, while existing legacy plaintext, legacy AES/ECB, and previous-key rows remain readable.
2. Run `JournalEncryptionMigrationService.migrateAllJournals()` inside a maintenance/migration job (wrapped in a database transaction; verifies round-trip decryption before updating each row).
3. Verify no unmigrated rows remain:
   ```sql
   SELECT COUNT(*) FROM journals
   WHERE (wins IS NOT NULL AND wins NOT LIKE 'enc:v1:k1:%')
      OR (challenges IS NOT NULL AND challenges NOT LIKE 'enc:v1:k1:%')
      OR (lessons_learned IS NOT NULL AND lessons_learned NOT LIKE 'enc:v1:k1:%')
      OR (gratitude IS NOT NULL AND gratitude NOT LIKE 'enc:v1:k1:%');
   ```
4. Once `0` rows remain, set `LIFEOS_ENCRYPTION_ALLOW_LEGACY_PLAINTEXT=false` and remove `LIFEOS_ENCRYPTION_LEGACY_KEY`.

## Key Rotation Procedure

1. Take a fresh `pg_dump` backup.
2. Generate a new 256-bit key (`k2`).
3. Set:
   - `LIFEOS_ENCRYPTION_KEY_ID=k2`
   - `LIFEOS_ENCRYPTION_KEY=base64:<new_k2_key>`
   - `LIFEOS_ENCRYPTION_PREVIOUS_KEYS=k1=base64:<old_k1_key>`
4. Run `JournalEncryptionMigrationService.migrateAllJournals()` to re-encrypt `k1` rows under `k2`.
5. Verify zero rows remain with `enc:v1:k1:%`, then remove `k1` from `LIFEOS_ENCRYPTION_PREVIOUS_KEYS`.
