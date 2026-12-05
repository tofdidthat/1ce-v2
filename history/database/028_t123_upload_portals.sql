-- T123: upload portal per folder. People without an account send MP3/WAV
-- (a ZIP is opened in their browser and only its MP3/WAV tracks are sent) into
-- the folder owner's private R2 storage, counted in the owner's quota.
-- Idempotent: safe to run again. The API applies the same statements on boot
-- (apps/api/src/t123-schema.ts; a test keeps both equal).
BEGIN;
SET LOCAL lock_timeout = '5s';

-- One portal per folder: on/off and the owner's size limits.
CREATE TABLE IF NOT EXISTS v2_folder_portals (
 folder_id UUID PRIMARY KEY REFERENCES library_folders(id) ON DELETE CASCADE,
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 active BOOLEAN NOT NULL DEFAULT true,
 max_file_mb INTEGER NOT NULL DEFAULT 150 CHECK(max_file_mb BETWEEN 1 AND 150),
 max_submission_mb INTEGER NOT NULL DEFAULT 500 CHECK(max_submission_mb BETWEEN 1 AND 2000),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS v2_folder_portals_owner_idx ON v2_folder_portals(owner_id);

-- Link tokens (only their SHA-256 is stored). Several links may point to one
-- portal, like share links; "Reset links" deletes them all.
CREATE TABLE IF NOT EXISTS v2_folder_portal_links (
 token_hash TEXT PRIMARY KEY,
 folder_id UUID NOT NULL REFERENCES v2_folder_portals(folder_id) ON DELETE CASCADE,
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS v2_folder_portal_links_folder_idx ON v2_folder_portal_links(folder_id);

-- One submission = one item in the folder (a beat, or a pack for 2+ tracks).
-- The sender holds a secret ticket (hash stored) for its own uploads only.
-- Each verified file joins the item at once, so nothing is left unseen in the
-- owner's storage if the sender stops halfway.
CREATE TABLE IF NOT EXISTS v2_portal_submissions (
 id UUID PRIMARY KEY,
 folder_id UUID REFERENCES library_folders(id) ON DELETE SET NULL,
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 ticket_hash TEXT NOT NULL UNIQUE,
 sender_name TEXT NOT NULL CHECK(char_length(sender_name) BETWEEN 1 AND 60),
 sender_email TEXT CHECK(sender_email IS NULL OR char_length(sender_email) BETWEEN 3 AND 254),
 title TEXT NOT NULL CHECK(char_length(title) BETWEEN 1 AND 180),
 declared_files INTEGER NOT NULL CHECK(declared_files BETWEEN 1 AND 50),
 declared_bytes BIGINT NOT NULL CHECK(declared_bytes > 0),
 kind TEXT CHECK(kind IN ('beat','pack')),
 project_id UUID,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','done')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 finished_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS v2_portal_submissions_project_idx ON v2_portal_submissions(owner_id,kind,project_id);
CREATE INDEX IF NOT EXISTS v2_portal_submissions_open_idx ON v2_portal_submissions(owner_id,status,created_at);

CREATE TABLE IF NOT EXISTS v2_portal_submission_files (
 submission_id UUID NOT NULL REFERENCES v2_portal_submissions(id) ON DELETE CASCADE,
 file_id BIGINT NOT NULL REFERENCES library_files(id) ON DELETE CASCADE,
 position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 49),
 title TEXT NOT NULL CHECK(char_length(title) BETWEEN 1 AND 180),
 byte_size BIGINT NOT NULL CHECK(byte_size > 0),
 beat_id UUID,
 outcome TEXT CHECK(outcome IS NULL OR outcome IN ('added','duplicate')),
 PRIMARY KEY(submission_id,file_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS v2_portal_submission_files_position_idx ON v2_portal_submission_files(submission_id,position);
CREATE INDEX IF NOT EXISTS v2_portal_submission_files_file_idx ON v2_portal_submission_files(file_id);

COMMIT;
