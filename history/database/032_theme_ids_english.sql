-- T143 theme ids in English. The nine themes first shipped with Portuguese ids
-- (030); saved choices are renamed, so nobody's theme changes. Idempotent: safe
-- to run again. The API applies the same schema at runtime
-- (apps/api/src/theme-preferences.ts); keep them in sync.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE account_users ADD COLUMN IF NOT EXISTS theme TEXT;
ALTER TABLE account_users ALTER COLUMN theme SET DEFAULT 'original';
ALTER TABLE account_users DROP CONSTRAINT IF EXISTS account_users_theme_check;
UPDATE account_users SET theme=CASE theme WHEN 'prata' THEN 'silver' WHEN 'preto' THEN 'black' WHEN 'azul-gelo' THEN 'ice-blue' WHEN 'verde-limao' THEN 'lime' WHEN 'verde' THEN 'green' WHEN 'dourado' THEN 'gold' WHEN 'vermelho' THEN 'red' WHEN 'rosa' THEN 'pink' END
 WHERE theme IN ('prata','preto','azul-gelo','verde-limao','verde','dourado','vermelho','rosa');
UPDATE account_users SET theme='original'
 WHERE theme IS NOT NULL AND theme NOT IN ('original','silver','black','ice-blue','lime','green','gold','red','pink');
ALTER TABLE account_users ADD CONSTRAINT account_users_theme_check
 CHECK (theme IS NULL OR theme IN ('original','silver','black','ice-blue','lime','green','gold','red','pink'));
COMMIT;
