// T134/T143/T150: the theme migrations (030, 032, 033) accept exactly the ids
// the API accepts. 033 is the latest and allows the light versions; 030 and 032
// keep the dark ids only. Since T156 only the migration runner applies them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {LEGACY_THEME_IDS_V2,THEME_IDS_V2} from '../dist/theme-preferences.js';

const LATEST='033_theme_light_variants.sql';
const migrationNames=['030_theme_preferences.sql','032_theme_ids_english.sql',LATEST];
const DARK_IDS=THEME_IDS_V2.filter(id=>!id.endsWith('-light'));
const readMigrations=()=>Promise.all(migrationNames.map(name=>readFile(new URL('../../../history/database/'+name,import.meta.url),'utf8')));
const CHECK=/CHECK\s*\(\s*theme IS NULL OR theme IN \(([^)]*)\)\s*\)/i;
const quoted=list=>[...list.matchAll(/'([^']+)'/g)].map(item=>item[1]);

test('theme migrations declare the column, CHECK and values the API accepts',async()=>{
 for(const [index,sql] of (await readMigrations()).entries()){
  const ids=migrationNames[index]===LATEST?[...THEME_IDS_V2]:DARK_IDS;
  const check=sql.match(CHECK);
  assert.ok(check,'migration must declare the theme CHECK');
  assert.deepEqual(quoted(check[1]),ids,migrationNames[index]);
  for(const piece of [
   'ALTER TABLE account_users ADD COLUMN IF NOT EXISTS theme TEXT',
   "ALTER TABLE account_users ALTER COLUMN theme SET DEFAULT 'original'",
   'ALTER TABLE account_users DROP CONSTRAINT IF EXISTS account_users_theme_check',
   'ALTER TABLE account_users ADD CONSTRAINT account_users_theme_check',
   "SET LOCAL lock_timeout = '5s'"
  ])assert.ok(sql.includes(piece),migrationNames[index]+' is missing: '+piece);
  const update=sql.match(/UPDATE account_users SET theme='original'[\s\S]*?NOT IN \(([^)]*)\)/i);
  assert.ok(update,'normalization UPDATE not found');
  assert.deepEqual(quoted(update[1]),ids);
  // Old Portuguese ids are renamed before the normalization can reset them.
  const rename=sql.match(/UPDATE account_users SET theme=CASE theme ([\s\S]*?) END\s+WHERE theme IN \(([^)]*)\)/i);
  assert.ok(rename,'legacy rename UPDATE not found');
  assert.deepEqual(Object.fromEntries([...rename[1].matchAll(/WHEN '([^']+)' THEN '([^']+)'/g)].map(item=>[item[1],item[2]])),{...LEGACY_THEME_IDS_V2});
  assert.deepEqual(quoted(rename[2]),Object.keys(LEGACY_THEME_IDS_V2));
  assert.ok(sql.indexOf('DROP CONSTRAINT IF EXISTS')<sql.indexOf('SET theme=CASE')&&sql.indexOf('SET theme=CASE')<sql.indexOf("SET theme='original'"),'drop CHECK, rename, then normalize');
 }
});
