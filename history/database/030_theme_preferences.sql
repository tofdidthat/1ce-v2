-- T134 site themes. New accounts default to 'original'; NULL (rows from before
-- the column) also means the Original look, so existing accounts keep their
-- current appearance. Idempotent: safe to run again. The API applies the same
-- schema at runtime (apps/api/src/theme-preferences.ts); keep them in sync.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE account_users ADD COLUMN IF NOT EXISTS theme TEXT;
ALTER TABLE account_users ALTER COLUMN theme SET DEFAULT 'original';
UPDATE account_users SET theme='original'
 WHERE theme IS NOT NULL AND theme NOT IN ('original','prata','preto','azul-gelo','verde-limao','verde','dourado','vermelho','rosa');
ALTER TABLE account_users DROP CONSTRAINT IF EXISTS account_users_theme_check;
ALTER TABLE account_users ADD CONSTRAINT account_users_theme_check
 CHECK (theme IS NULL OR theme IN ('original','prata','preto','azul-gelo','verde-limao','verde','dourado','vermelho','rosa'));
COMMIT;
