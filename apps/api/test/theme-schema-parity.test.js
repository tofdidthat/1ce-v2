// T134: the runtime bootstrap (ensureThemeSchema) must install exactly the same
// schema as history/database/030_theme_preferences.sql, because a deploy can run
// the code before (or without) the migration.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {THEME_IDS_V2,themeSchemaStatements} from '../dist/theme-preferences.js';

const migrationPath=new URL('../../../history/database/030_theme_preferences.sql',import.meta.url);
const runtimeSQL=themeSchemaStatements.join('\n');
const CHECK=/CHECK\s*\(\s*theme IS NULL OR theme IN \(([^)]*)\)\s*\)/i;
const themeIdsIn=sql=>{
 const match=sql.match(CHECK);
 return match?[...match[1].matchAll(/'([^']+)'/g)].map(item=>item[1]):null;
};

test('runtime bootstrap installs the same column, CHECK and values as migration 030',async()=>{
 const migration=await readFile(migrationPath,'utf8');
 const migrationIds=themeIdsIn(migration);
 assert.ok(migrationIds,'migration must declare the theme CHECK');
 assert.deepEqual(migrationIds,[...THEME_IDS_V2]);
 assert.deepEqual(themeIdsIn(runtimeSQL),migrationIds);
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
  assert.deepEqual([...update[1].matchAll(/'([^']+)'/g)].map(item=>item[1]),[...THEME_IDS_V2]);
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
 const migration=await readFile(migrationPath,'utf8');
 assert.ok(migration.includes("SET LOCAL lock_timeout = '5s'"));
 assert.ok(runtimeSQL.includes("PERFORM set_config('lock_timeout','5s',true)"));
});

test('runtime bootstrap re-runs the DDL when the CHECK is missing or lacks any approved id',()=>{
 const gate=runtimeSQL.match(/LIKE ALL \(ARRAY\[([^\]]*)\]\)/);
 assert.ok(gate,'runtime must gate the DDL on the current CHECK definition');
 assert.deepEqual([...gate[1].matchAll(/'%''([^']+)''%'/g)].map(item=>item[1]),[...THEME_IDS_V2]);
 assert.match(runtimeSQL,/column_default LIKE '''original''%'/);
});
