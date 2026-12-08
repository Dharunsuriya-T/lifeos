CREATE TABLE sync_deletions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_sync_deletion UNIQUE (user_id, entity_type, entity_id)
);

CREATE INDEX idx_sync_deletions_user_deleted_at ON sync_deletions(user_id, deleted_at);
CREATE INDEX idx_sync_deletions_public_deleted_at ON sync_deletions(is_public, deleted_at) WHERE is_public = TRUE;
