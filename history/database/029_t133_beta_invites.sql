-- T133: beta invite requests from /register and per-account beta revocation.
-- Approving a request lets that e-mail create its account with Google (next to
-- WEB_BETA_GOOGLE_EMAILS). Revoking keeps the account and its data, but blocks
-- sign-in and ends its sessions. Idempotent: safe to run again. The API applies
-- the same statements on first use (apps/api/src/t133-schema.ts; a test keeps both equal).
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS v2_beta_invites (
 id BIGSERIAL PRIMARY KEY,
 email TEXT NOT NULL UNIQUE CHECK(email=lower(email) AND char_length(email) BETWEEN 3 AND 254),
 name TEXT NOT NULL CHECK(char_length(name) BETWEEN 1 AND 80),
 instagram TEXT CHECK(instagram IS NULL OR instagram ~ '^[a-z0-9._]{1,30}$'),
 about TEXT NOT NULL CHECK(char_length(about) BETWEEN 1 AND 300),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','revoked')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 decided_at TIMESTAMPTZ,
 decided_by INTEGER REFERENCES account_users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS v2_beta_invites_status_idx ON v2_beta_invites(status,created_at DESC);

-- One row per account whose beta access was revoked. The account is not deleted.
CREATE TABLE IF NOT EXISTS v2_beta_revocations (
 user_id INTEGER PRIMARY KEY REFERENCES account_users(id) ON DELETE CASCADE,
 revoked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 revoked_by INTEGER REFERENCES account_users(id) ON DELETE SET NULL
);

COMMIT;
