-- T150 light themes. Every theme gets a light version with the id
-- `<base>-light`; the CHECK now accepts the nine dark ids and the nine light
-- ids. Saved choices do not change. Idempotent: safe to run again, and also
-- after 030/032 (which still rename the Portuguese ids first). The API applies
-- the same schema at runtime (apps/api/src/theme-preferences.ts); keep them in
-- sync. Note: re-running 030 or 032 after this file would reset light choices
-- to Original, so run this file last.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE account_users ADD COLUMN IF NOT EXISTS theme TEXT;
ALTER TABLE account_users ALTER COLUMN theme SET DEFAULT 'original';
ALTER TABLE account_users DROP CONSTRAINT IF EXISTS account_users_theme_check;
UPDATE account_users SET theme=CASE theme WHEN 'prata' THEN 'silver' WHEN 'preto' THEN 'black' WHEN 'azul-gelo' THEN 'ice-blue' WHEN 'verde-limao' THEN 'lime' WHEN 'verde' THEN 'green' WHEN 'dourado' THEN 'gold' WHEN 'vermelho' THEN 'red' WHEN 'rosa' THEN 'pink' END
 WHERE theme IN ('prata','preto','azul-gelo','verde-limao','verde','dourado','vermelho','rosa');
UPDATE account_users SET theme='original'
 WHERE theme IS NOT NULL AND theme NOT IN ('original','silver','black','ice-blue','lime','green','gold','red','pink','original-light','silver-light','black-light','ice-blue-light','lime-light','green-light','gold-light','red-light','pink-light');
ALTER TABLE account_users ADD CONSTRAINT account_users_theme_check
 CHECK (theme IS NULL OR theme IN ('original','silver','black','ice-blue','lime','green','gold','red','pink','original-light','silver-light','black-light','ice-blue-light','lime-light','green-light','gold-light','red-light','pink-light'));
COMMIT;
