ALTER TABLE refresh_tokens RENAME COLUMN token TO token_hash;

-- Hash and revoke any pre-existing unhashed tokens before tightening format
UPDATE refresh_tokens
SET token_hash = encode(digest(token_hash, 'sha256'), 'hex'),
    revoked = TRUE
WHERE length(token_hash) > 64;

ALTER TABLE refresh_tokens ALTER COLUMN token_hash TYPE VARCHAR(128);

ALTER TABLE refresh_tokens ADD COLUMN token_family_id UUID;
UPDATE refresh_tokens SET token_family_id = gen_random_uuid() WHERE token_family_id IS NULL;
ALTER TABLE refresh_tokens ALTER COLUMN token_family_id SET NOT NULL;

ALTER TABLE refresh_tokens ADD COLUMN replaced_by_token_hash VARCHAR(128);
ALTER TABLE refresh_tokens ADD COLUMN used_at TIMESTAMP;
ALTER TABLE refresh_tokens ADD COLUMN revoked_at TIMESTAMP;

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_family_id ON refresh_tokens(token_family_id);
