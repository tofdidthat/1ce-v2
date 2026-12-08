// T134/T143/T150: the runtime bootstrap (ensureThemeSchema) must install exactly
// the same schema as the latest theme migration (033_theme_light_variants.sql),
// and the older ones (030, 032) keep the same statements for the dark ids,
// because a deploy can run the code before (or without) the migrations, and
// any file may be run again later.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {LEGACY_THEME_IDS_V2,THEME_IDS_V2,themeSchemaStatements} from '../dist/theme-preferences.js';

const LATEST='033_theme_light_variants.sql';
const migrationNames=['030_theme_preferences.sql','032_theme_ids_english.sql',LATEST];
const DARK_IDS=THEME_IDS_V2.filter(id=>!id.endsWith('-light'));
const migrationPaths=migrationNames.map(name=>new URL('../../../history/database/'+name,import.meta.url));
const readMigrations=()=>Promise.all(migrationPaths.map(path=>readFile(path,'utf8')));
const runtimeSQL=themeSchemaStatements.join('\n');
const CHECK=/CHECK\s*\(\s*theme IS NULL OR theme IN \(([^)]*)\)\s*\)/i;
const themeIdsIn=sql=>{
 const match=sql.match(CHECK);
 return match?[...match[1].matchAll(/'([^']+)'/g)].map(item=>item[1]):null;
};

test('runtime bootstrap installs the same column, CHECK and values as migrations 030, 032 and 033',async()=>{
 assert.deepEqual(themeIdsIn(runtimeSQL),[...THEME_IDS_V2]);
 const migrations=await readMigrations();
 for(const [index,migration] of migrations.entries()){
 const latest=migrationNames[index]===LATEST;
 const ids=latest?[...THEME_IDS_V2]:DARK_IDS;
 const migrationIds=themeIdsIn(migration);
 assert.ok(migrationIds,'migration must declare the theme CHECK');
 assert.deepEqual(migrationIds,ids,migrationNames[index]);
 for(const piece of [
  'ALTER TABLE account_users ADD COLUMN IF NOT EXISTS theme TEXT',
  "ALTER TABLE account_users ALTER COLUMN theme SET DEFAULT 'original'",
  'UPDATE account_users SET theme=\'original\'',
  'ALTER TABLE account_users DROP CONSTRAINT IF EXISTS account_users_theme_check',
  'ALTER TABLE account_users ADD CONSTRAINT account_users_theme_check'
 ]){
  assert.ok(migration.includes(piece),'migration is missing: '+piece);
  assert.ok(runtimeSQL.includes(piece),'runtime bootstrap is missing: '+piece);
 }
 // Normalization uses the same approved ids in both places.
 for(const sql of [migration,runtimeSQL]){
  const update=sql.match(/UPDATE account_users SET theme='original'[\s\S]*?NOT IN \(([^)]*)\)/i);
  assert.ok(update,'normalization UPDATE not found');
  assert.deepEqual([...update[1].matchAll(/'([^']+)'/g)].map(item=>item[1]),sql===runtimeSQL?[...THEME_IDS_V2]:ids);
  // Old Portuguese ids are renamed before the normalization can reset them.
  const rename=sql.match(/UPDATE account_users SET theme=CASE theme ([\s\S]*?) END\s+WHERE theme IN \(([^)]*)\)/i);
  assert.ok(rename,'legacy rename UPDATE not found');
  assert.deepEqual(Object.fromEntries([...rename[1].matchAll(/WHEN '([^']+)' THEN '([^']+)'/g)].map(item=>[item[1],item[2]])),{...LEGACY_THEME_IDS_V2});
  assert.deepEqual([...rename[2].matchAll(/'([^']+)'/g)].map(item=>item[1]),Object.keys(LEGACY_THEME_IDS_V2));
  assert.ok(sql.indexOf('DROP CONSTRAINT IF EXISTS')<sql.indexOf('SET theme=CASE')&&sql.indexOf('SET theme=CASE')<sql.indexOf("SET theme='original'"),'drop CHECK, rename, then normalize');
 }
 }
});

test('runtime bootstrap is one DO block without explicit transaction control',()=>{
 // An explicit BEGIN/COMMIT in a pooled query would leave the connection in an
 // aborted transaction if the DDL fails; a lone DO block rolls back by itself.
 assert.equal(themeSchemaStatements.length,1);
 assert.match(runtimeSQL,/^\s*DO \$theme\$/);
 assert.match(runtimeSQL,/\$theme\$;\s*$/);
 assert.doesNotMatch(runtimeSQL,/\bBEGIN\s*;|\bCOMMIT\b|\bROLLBACK\b|SET LOCAL/i);
});

test('runtime bootstrap keeps the migration lock_timeout',async()=>{
 for(const migration of await readMigrations())assert.ok(migration.includes("SET LOCAL lock_timeout = '5s'"));
 assert.ok(runtimeSQL.includes("PERFORM set_config('lock_timeout','5s',true)"));
});

test('runtime bootstrap re-runs the DDL when the CHECK is missing or lacks any approved id',()=>{
 const gate=runtimeSQL.match(/LIKE ALL \(ARRAY\[([^\]]*)\]\)/);
 assert.ok(gate,'runtime must gate the DDL on the current CHECK definition');
 assert.deepEqual([...gate[1].matchAll(/'%''([^']+)''%'/g)].map(item=>item[1]),[...THEME_IDS_V2]);
 assert.match(runtimeSQL,/column_default LIKE '''original''%'/);
});
