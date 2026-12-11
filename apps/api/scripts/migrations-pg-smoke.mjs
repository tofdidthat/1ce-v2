// T156: the startup migration runner on real PostgreSQL. CI only: it creates its
// own throwaway databases (onece_t156_*_ci) next to onece_s2_ci and never
// touches onece_s2_ci or any other database.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import pg from 'pg';
import {MIGRATIONS_DIR,BASELINE_LAST,migrationFiles,runMigrations} from '../dist/migrations.js';

const ci=process.env.S2_TEST_DATABASE_URL;
const ciUrl=ci?new URL(ci):null;
if(process.env.CI!=='true'||process.env.GITHUB_ACTIONS!=='true'||!ciUrl||
 !['localhost','127.0.0.1'].includes(ciUrl.hostname)||ciUrl.pathname!=='/onece_s2_ci')
 throw Error('Refusing non-disposable PostgreSQL migration run');

const quiet={log(){}};
const all=migrationFiles();
const sql=name=>readFileSync(join(MIGRATIONS_DIR,name),'utf8');
const pools=[];
async function freshDatabase(name){
 assert.match(name,/^onece_t156_[a-z]+_ci$/);
 const admin=new pg.Client({connectionString:ci});
 await admin.connect();
 try{
  await admin.query(`DROP DATABASE IF EXISTS ${name}`);
  await admin.query(`CREATE DATABASE ${name}`);
 }finally{await admin.end();}
 const url=new URL(ci);url.pathname='/'+name;
 const pool=new pg.Pool({connectionString:url.toString(),max:6});
 pools.push(pool);
 return pool;
}
const recorded=async pool=>(await pool.query('SELECT name,baseline FROM schema_migrations ORDER BY name')).rows;

try{
 // 1. Fresh database: every file once, in filename order; the next start applies nothing.
 const fresh=await freshDatabase('onece_t156_fresh_ci');
 assert.deepEqual(await runMigrations(fresh,quiet),all);
 assert.deepEqual(await runMigrations(fresh,quiet),[]);
 assert.deepEqual((await recorded(fresh)).map(row=>row.name),all);
 assert.ok((await recorded(fresh)).every(row=>row.baseline===false));

 // 2. Production today: every file up to 033 already applied by hand or by the
 // old runtime code, no tracking table, real saved data. The first start records
 // the old files without re-running them and runs only what comes after.
 const prod=await freshDatabase('onece_t156_baseline_ci');
 for(const name of all.filter(file=>file<='033_theme_light_variants.sql'))await prod.query(sql(name));
 const owner=(await prod.query("INSERT INTO account_users(email,theme) VALUES('t156-owner@ci.invalid','gold-light') RETURNING id")).rows[0].id;
 const instagramId='17841405309211844';
 await prod.query(`INSERT INTO v2_instagram_connections(user_id,instagram_user_id,username,access_cipher,expires_at,generation)
  VALUES($1,$2,'fixture','fixture-cipher',clock_timestamp()+interval '30 days',$3::uuid)`,[owner,instagramId,randomUUID()]);
 const applied=await runMigrations(prod,quiet);
 assert.deepEqual(applied,all.filter(file=>file>BASELINE_LAST),'only files after the baseline run');
 const rows=await recorded(prod);
 assert.deepEqual(rows.map(row=>row.name),all);
 assert.ok(rows.filter(row=>row.name<=BASELINE_LAST).every(row=>row.baseline===true));
 assert.equal((await prod.query('SELECT theme FROM account_users WHERE id=$1',[owner])).rows[0].theme,'gold-light','a saved light theme survives');
 const digest=createHash('sha256').update('instagram-meta-subject:'+instagramId).digest('hex');
 assert.equal((await prod.query('SELECT 1 FROM v2_instagram_compliance_subjects WHERE user_id=$1 AND instagram_user_id_hash=$2',[owner,digest])).rowCount,1,
  '034 writes the same digest as the API');
 assert.deepEqual(await runMigrations(prod,quiet),[]);

 // 3. A database that only has the operator files (001-012): the baseline records
 // those and runs every later file, because their tables are missing.
 const partial=await freshDatabase('onece_t156_partial_ci');
 for(const name of all.filter(file=>file<'015'))await partial.query(sql(name));
 assert.deepEqual(await runMigrations(partial,quiet),all.filter(file=>file>='015'));
 assert.ok(await partial.query("SELECT 1 FROM information_schema.columns WHERE table_name='account_users' AND column_name='theme'").then(r=>r.rowCount===1));

 // 4. A failing file rolls back alone and stops the start; a lock timeout too.
 const dir=mkdtempSync(join(tmpdir(),'onece-t156-'));
 try{
  for(const name of all)writeFileSync(join(dir,name),sql(name));
  writeFileSync(join(dir,'998_t156_ok.sql'),'CREATE TABLE IF NOT EXISTS t156_ok (id int);');
  writeFileSync(join(dir,'999_t156_bad.sql'),'CREATE TABLE IF NOT EXISTS t156_half (id int);\nSELECT * FROM t156_missing_table;');
  await assert.rejects(runMigrations(fresh,{dir,...quiet}),/Migration 999_t156_bad\.sql failed/);
  assert.equal((await fresh.query("SELECT to_regclass('public.t156_ok')::text AS t")).rows[0].t,'t156_ok');
  assert.equal((await fresh.query("SELECT to_regclass('public.t156_half')::text AS t")).rows[0].t,null,'the failed file left nothing behind');
  assert.ok(!(await recorded(fresh)).some(row=>row.name==='999_t156_bad.sql'));
  // The advisory lock was released: another start can take it right away.
  assert.equal((await fresh.query('SELECT pg_try_advisory_lock(7215560156) AS ok')).rows[0].ok,true);
  await fresh.query('SELECT pg_advisory_unlock(7215560156)');
  // 033 under a held table lock hits its 5s lock_timeout and is not recorded.
  await fresh.query("DELETE FROM schema_migrations WHERE name='033_theme_light_variants.sql'");
  rmSync(join(dir,'999_t156_bad.sql'));
  const locker=await fresh.connect();
  try{
   await locker.query('BEGIN');
   await locker.query('LOCK TABLE account_users IN ACCESS EXCLUSIVE MODE');
   await assert.rejects(runMigrations(fresh,{dir,...quiet}),/Migration 033_theme_light_variants\.sql failed/);
   await locker.query('ROLLBACK');
  }finally{locker.release();}
  assert.deepEqual(await runMigrations(fresh,{dir,...quiet}),['033_theme_light_variants.sql']);
 }finally{rmSync(dir,{recursive:true,force:true});}

 // 5. Several API instances starting together: each file still runs exactly once.
 const race=await freshDatabase('onece_t156_race_ci');
 const results=await Promise.all([runMigrations(race,quiet),runMigrations(race,quiet),runMigrations(race,quiet)]);
 assert.deepEqual(results.flat().sort(),all);
 assert.deepEqual((await recorded(race)).map(row=>row.name),all);

 console.log(`T156 migrations on PostgreSQL: PASS (fresh ${all.length} files, production baseline up to ${BASELINE_LAST}, partial, failure rollback, lock timeout, concurrent starts)`);
}finally{
 for(const pool of pools)await pool.end();
}
