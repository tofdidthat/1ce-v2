-- Invite codes: every account has one personal code (created on first use) that
-- lets up to max_uses people join the beta right away from /register. The admin
-- can change max_uses per account. v2_beta_invites.invited_by records who invited.
-- Idempotent: safe to run again. The API applies the same statements on first use
-- (apps/api/src/invite-codes-schema.ts; a test keeps both equal).
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS v2_invite_codes (
 user_id INTEGER PRIMARY KEY REFERENCES account_users(id) ON DELETE CASCADE,
 code TEXT NOT NULL UNIQUE CHECK(code ~ '^[A-HJ-NP-Z2-9]{8}$'),
 max_uses INTEGER NOT NULL DEFAULT 3 CHECK(max_uses BETWEEN 0 AND 1000),
 used INTEGER NOT NULL DEFAULT 0 CHECK(used >= 0),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE v2_beta_invites ADD COLUMN IF NOT EXISTS invited_by INTEGER REFERENCES account_users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS v2_beta_invites_invited_by_idx ON v2_beta_invites(invited_by,created_at DESC) WHERE invited_by IS NOT NULL;

COMMIT;
