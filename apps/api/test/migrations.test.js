// T156: the startup migration runner. No PostgreSQL here; the real database run
// (fresh, baseline, failure, concurrent starts) is scripts/migrations-pg-smoke.mjs (CI).
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {MIGRATIONS_DIR,NOT_MIGRATIONS,BASELINE_LAST,migrationFiles,migrationBody,createdTables,addedColumns,runMigrations} from '../dist/migrations.js';

const read=name=>readFileSync(join(MIGRATIONS_DIR,name),'utf8');

test('every numbered SQL file is a migration, except the psql copy of 012',()=>{
 const numbered=readdirSync(MIGRATIONS_DIR).filter(name=>/^\d{3}_.*\.sql$/.test(name));
 const files=migrationFiles();
 assert.deepEqual([...files,...NOT_MIGRATIONS].sort(),numbered.sort());
 assert.deepEqual(files,[...files].sort());
 assert.ok(files.includes(BASELINE_LAST));
 assert.ok(files.at(-1)>BASELINE_LAST,'files after the baseline always run');
});

test('the runner owns the transaction: file BEGIN/COMMIT lines go, DO-block BEGIN stays',()=>{
 const body=migrationBody('BEGIN;\nSET LOCAL lock_timeout = \'5s\';\nDO $$\nBEGIN\n  ALTER TABLE t ADD CONSTRAINT c CHECK (true);\nEXCEPTION WHEN duplicate_object THEN NULL;\nEND $$;\n  commit ;\n');
 assert.doesNotMatch(body,/^\s*(BEGIN|COMMIT)\s*;/im);
 assert.match(body,/^BEGIN$/m);
 assert.match(body,/SET LOCAL lock_timeout/);
 for(const name of migrationFiles())assert.doesNotMatch(migrationBody(read(name)),/^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/im,name);
});

test('no migration needs to run outside a transaction',()=>{
 for(const name of migrationFiles())assert.doesNotMatch(read(name),/CONCURRENTLY|VACUUM|^\s*\\/im,name);
});

test('the baseline never records a file blindly: each one adds a table or a column',()=>{
 for(const name of migrationFiles().filter(file=>file<=BASELINE_LAST)){
  const sql=read(name);
  assert.ok(createdTables(sql).length+addedColumns(sql).length>0,name);
 }
 assert.deepEqual(addedColumns('ALTER TABLE public.Jobs\n ADD COLUMN IF NOT EXISTS a INT,\n ADD COLUMN IF NOT EXISTS b INT;\nALTER TABLE x ADD COLUMN y INT;'),[['jobs','a'],['jobs','b']]);
 assert.deepEqual(createdTables('CREATE TABLE IF NOT EXISTS public.one (id int);\ncreate table if not exists two (id int);'),['one','two']);
});

test('backfill 034 uses the same identity digest as the API',()=>{
 const sql=read('034_instagram_compliance_subjects_backfill.sql');
 assert.match(sql,/sha256\(convert_to\('instagram-meta-subject:'\|\|instagram_user_id,'UTF8'\)\)/);
 assert.match(sql,/ON CONFLICT\(user_id,instagram_user_id_hash\) DO NOTHING/);
});

function fakePool({done=[],existing=true,missingTables=[],missingColumns=[],failOn=null}={}){
 const calls=[],recorded=[...done];let released=0;
 const client={
  async query(sql,args){
   calls.push(sql.trim().split('\n')[0]);
   if(sql==='SELECT name FROM schema_migrations')return {rows:recorded.map(name=>({name}))};
   if(sql.includes("to_regclass('public.account_users')"))return {rows:[{found:existing}]};
   if(sql.includes("to_regclass('public.'||name)"))return {rows:args[0].filter(name=>missingTables.includes(name)).map(()=>({}))};
   if(sql.includes('information_schema.columns'))return {rows:args[0].map((t,i)=>t+'.'+args[1][i]).filter(item=>missingColumns.includes(item)).map(()=>({}))};
   if(sql.startsWith('INSERT INTO schema_migrations'))recorded.push(args[0]);
   if(failOn&&sql.includes(failOn))throw Object.assign(new Error('synthetic failure'),{code:'XX000'});
   return {rows:[],rowCount:0};
  },
  release(){released++;}
 };
 return {pool:{async connect(){return client;}},calls,recorded,released:()=>released};
}

function tempMigrations(files){
 const dir=mkdtempSync(join(tmpdir(),'onece-t156-'));
 for(const [name,sql] of Object.entries(files))writeFileSync(join(dir,name),sql);
 return dir;
}

test('a fresh database runs every file in order, each in its own transaction',async()=>{
 const dir=tempMigrations({'002_b.sql':'CREATE TABLE IF NOT EXISTS b (id int);','001_a.sql':'BEGIN;\nCREATE TABLE IF NOT EXISTS account_users (id int);\nCOMMIT;','notes.sql':'DROP TABLE x;'});
 try{
  const db=fakePool({existing:false});
  assert.deepEqual(await runMigrations(db.pool,{dir,log(){}}),['001_a.sql','002_b.sql']);
  assert.deepEqual(db.recorded,['001_a.sql','002_b.sql']);
  assert.equal(db.calls.filter(sql=>sql==='BEGIN').length,2);
  assert.equal(db.calls.filter(sql=>sql==='COMMIT').length,2);
  assert.ok(db.calls[0].includes('pg_advisory_lock'));
  assert.ok(db.calls.at(-1).includes('pg_advisory_unlock'));
  assert.equal(db.released(),1);
  const again=fakePool({done:db.recorded});
  assert.deepEqual(await runMigrations(again.pool,{dir,log(){}}),[]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('an existing database records what it already has and runs only what is missing',async()=>{
 const dir=tempMigrations({
  '001_auth.sql':'CREATE TABLE IF NOT EXISTS account_users (id int);',
  '005_dedup.sql':'ALTER TABLE files ADD COLUMN IF NOT EXISTS sha256 TEXT;\nALTER TABLE files ADD CONSTRAINT fmt CHECK (true);',
  '009_links.sql':'CREATE TABLE IF NOT EXISTS links (id int);',
  [BASELINE_LAST]:'ALTER TABLE account_users ADD COLUMN IF NOT EXISTS theme TEXT;',
  '999_next.sql':'SELECT 1;'
 });
 try{
  const db=fakePool({missingTables:['links']});
  assert.deepEqual(await runMigrations(db.pool,{dir,log(){}}),['009_links.sql','999_next.sql']);
  assert.deepEqual(db.recorded,['001_auth.sql','005_dedup.sql',BASELINE_LAST,'009_links.sql','999_next.sql']);
  assert.ok(!db.calls.some(sql=>sql.startsWith('ALTER TABLE files')),'005 was recorded, not re-run');
  const column=fakePool({missingColumns:['files.sha256']});
  assert.deepEqual(await runMigrations(column.pool,{dir,log(){}}),['005_dedup.sql','999_next.sql']);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('a failed migration rolls back, is not recorded and stops the start',async()=>{
 const dir=tempMigrations({'001_a.sql':'CREATE TABLE IF NOT EXISTS account_users (id int);','002_bad.sql':'SELECT broken;','003_c.sql':'SELECT 3;'});
 try{
  const db=fakePool({existing:false,failOn:'broken'});
  await assert.rejects(runMigrations(db.pool,{dir,log(){}}),/Migration 002_bad\.sql failed: synthetic failure/);
  assert.deepEqual(db.recorded,['001_a.sql']);
  assert.ok(db.calls.includes('ROLLBACK'));
  assert.ok(db.calls.at(-1).includes('pg_advisory_unlock'));
  assert.equal(db.released(),1);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
