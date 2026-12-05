-- T121: link controls, activity, comments, collaborators, folders, beat versions,
-- coverless artwork style and World likes. Additive and idempotent: safe to run
-- again. The API also applies the same statements on first use (t121-schema.ts).
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Coverless artwork: {color:'auto'|paletteId, template:id|null, showTitle:boolean}
ALTER TABLE library_beats ADD COLUMN IF NOT EXISTS cover_style JSONB;
ALTER TABLE library_packs ADD COLUMN IF NOT EXISTS cover_style JSONB;

-- One settings row per shared project. No row means: link active, no password,
-- downloads allowed, comments on. Applies to every token of that project.
CREATE TABLE IF NOT EXISTS v2_project_share_settings (
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('beat','pack')),
 project_id UUID NOT NULL,
 link_active BOOLEAN NOT NULL DEFAULT true,
 password_hash TEXT,
 password_version INTEGER NOT NULL DEFAULT 0,
 downloads TEXT NOT NULL DEFAULT 'all' CHECK(downloads IN ('all','none','custom')),
 comments_enabled BOOLEAN NOT NULL DEFAULT true,
 notify BOOLEAN NOT NULL DEFAULT true,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,kind,project_id)
);
-- Per-track download choice used when downloads='custom'. No row = allowed.
CREATE TABLE IF NOT EXISTS v2_project_share_track_downloads (
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 pack_id UUID NOT NULL,
 beat_id UUID NOT NULL,
 allowed BOOLEAN NOT NULL,
 PRIMARY KEY(owner_id,pack_id,beat_id)
);
-- Password unlocks: random key handed to the visitor, stored hashed, bound to
-- the password version so changing the password revokes every unlock.
CREATE TABLE IF NOT EXISTS v2_share_unlocks (
 key_hash TEXT PRIMARY KEY,
 token_hash TEXT NOT NULL,
 password_version INTEGER NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS v2_share_unlocks_token_idx ON v2_share_unlocks(token_hash);

-- Activity by link: opens, plays (how far), downloads. viewer_id NULL = visitor.
CREATE TABLE IF NOT EXISTS v2_share_events (
 id BIGSERIAL PRIMARY KEY,
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('beat','pack')),
 project_id UUID NOT NULL,
 viewer_id INTEGER REFERENCES account_users(id) ON DELETE SET NULL,
 event TEXT NOT NULL CHECK(event IN ('open','play','download','comment','upload')),
 beat_id UUID,
 play_id UUID,
 seconds INTEGER,
 duration INTEGER,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS v2_share_events_owner_idx ON v2_share_events(owner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS v2_share_events_project_idx ON v2_share_events(owner_id,kind,project_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS v2_share_events_play_idx ON v2_share_events(play_id) WHERE play_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS v2_notification_reads (
 user_id INTEGER PRIMARY KEY REFERENCES account_users(id) ON DELETE CASCADE,
 seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Time-stamped comments on a track, made through a link (name only, no account).
CREATE TABLE IF NOT EXISTS v2_track_comments (
 id BIGSERIAL PRIMARY KEY,
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('beat','pack')),
 project_id UUID NOT NULL,
 beat_id UUID NOT NULL,
 author_name TEXT NOT NULL CHECK(char_length(author_name) BETWEEN 1 AND 40),
 author_id INTEGER REFERENCES account_users(id) ON DELETE SET NULL,
 at_seconds NUMERIC(8,2) NOT NULL CHECK(at_seconds>=0),
 body TEXT NOT NULL CHECK(char_length(body) BETWEEN 1 AND 500),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS v2_track_comments_beat_idx ON v2_track_comments(owner_id,beat_id,at_seconds);

-- Collaborators by @username. listen < download < edit.
CREATE TABLE IF NOT EXISTS v2_project_collaborators (
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('beat','pack')),
 project_id UUID NOT NULL,
 user_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 permission TEXT NOT NULL CHECK(permission IN ('listen','download','edit')),
 added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,kind,project_id,user_id)
);
CREATE INDEX IF NOT EXISTS v2_project_collaborators_user_idx ON v2_project_collaborators(user_id);

-- Folders above packs and beats (organization only; nothing is copied).
CREATE TABLE IF NOT EXISTS library_folders (
 id UUID PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK(char_length(title) BETWEEN 1 AND 80),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS library_folders_user_idx ON library_folders(user_id,created_at);
CREATE TABLE IF NOT EXISTS library_folder_items (
 folder_id UUID NOT NULL REFERENCES library_folders(id) ON DELETE CASCADE,
 user_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('beat','pack')),
 project_id UUID NOT NULL,
 added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(folder_id,kind,project_id)
);
CREATE INDEX IF NOT EXISTS library_folder_items_project_idx ON library_folder_items(user_id,kind,project_id);

-- Beat versions. library_beats.audio_file_id stays the active version, so links,
-- packs and playback keep working unchanged. RESTRICT keeps media referenced.
CREATE TABLE IF NOT EXISTS library_beat_versions (
 beat_id UUID NOT NULL,
 user_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 version INTEGER NOT NULL CHECK(version>=1),
 audio_file_id BIGINT NOT NULL REFERENCES library_files(id) ON DELETE RESTRICT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(beat_id,version)
);
CREATE INDEX IF NOT EXISTS library_beat_versions_file_idx ON library_beat_versions(audio_file_id);

-- World: likes and short comments on public cards.
CREATE TABLE IF NOT EXISTS v2_project_likes (
 user_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('beat','pack')),
 project_id UUID NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,owner_id,kind,project_id)
);
CREATE INDEX IF NOT EXISTS v2_project_likes_project_idx ON v2_project_likes(owner_id,kind,project_id);
CREATE TABLE IF NOT EXISTS v2_project_comments (
 id BIGSERIAL PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 owner_id INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('beat','pack')),
 project_id UUID NOT NULL,
 body TEXT NOT NULL CHECK(char_length(body) BETWEEN 1 AND 300),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS v2_project_comments_project_idx ON v2_project_comments(owner_id,kind,project_id,created_at DESC);

COMMIT;
