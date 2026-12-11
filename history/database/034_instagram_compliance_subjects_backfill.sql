-- T156: the backfill the API used to run in code at startup, now a migration.
-- Every live Instagram connection keeps its pseudonymous identity link, so later
-- Meta callbacks still find the 1CE owner. Same digest as the API
-- (instagram-connection.ts): hex sha256 of 'instagram-meta-subject:' || id.
-- FOR SHARE skips a connection that a concurrent data deletion removes, so a
-- completed deletion is never undone. Idempotent: safe to run again.
INSERT INTO v2_instagram_compliance_subjects(user_id,instagram_user_id_hash)
SELECT user_id,encode(sha256(convert_to('instagram-meta-subject:'||instagram_user_id,'UTF8')),'hex')
FROM v2_instagram_connections FOR SHARE
ON CONFLICT(user_id,instagram_user_id_hash) DO NOTHING;
