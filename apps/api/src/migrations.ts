// T156: the single place that applies the database schema. At startup the API
// applies every numbered file in history/database once, in filename order, and
// records it in schema_migrations. Feature modules never create tables.
// A new schema change = a new NNN_name.sql file; nothing else to wire up.
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import type {Pool,PoolClient} from 'pg';

/** Works from both src/ and the compiled dist/ (same depth). */
export const MIGRATIONS_DIR=fileURLToPath(new URL('../../../history/database/',import.meta.url));

/** The guarded psql copy of 012 (psql meta-commands, same schema as 012). */
export const NOT_MIGRATIONS=new Set(['012_trash_and_r2_delete_outbox_safe_psql.sql']);

/**
 * Databases created before this runner already hold these files: operators
 * applied 001-012 and the API applied 015-032 itself at runtime. On such a
 * database a file is recorded, not re-run, when every table and column it adds
 * already exists, because some files are not safe to repeat (005 adds a
 * constraint, 006 backfills visibility, 030/032 would reset light themes). A
 * file with a missing table or column runs: it was never applied. Files after
 * this one always run once (033 is idempotent and restates the theme check).
 */
export const BASELINE_LAST='032_theme_ids_english.sql';

/** Arbitrary constant: concurrent API starts apply migrations one at a time. */
const LOCK_KEY=7215560156;

export function migrationFiles(dir:string=MIGRATIONS_DIR):string[]{
 return readdirSync(dir).filter(name=>/^\d{3}_[a-z0-9_]+\.sql$/.test(name)&&!NOT_MIGRATIONS.has(name)).sort();
}

/** Files written for psql wrap themselves in BEGIN/COMMIT; the runner owns the transaction. */
export function migrationBody(sql:string):string{
 return sql.replace(/^[ \t]*(BEGIN|COMMIT)[ \t]*;[ \t]*\r?$/gim,'');
}

function bare(name:string):string{return name.toLowerCase().replace(/^public\./,'');}

export function createdTables(sql:string):string[]{
 return [...sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z0-9_.]+)/gi)].map(match=>bare(match[1]));
}

/** [table, column] for every `ALTER TABLE t ADD COLUMN IF NOT EXISTS c`. */
export function addedColumns(sql:string):[string,string][]{
 const found:[string,string][]=[];
 for(const statement of sql.matchAll(/ALTER TABLE\s+(?:IF EXISTS\s+)?(?:ONLY\s+)?([a-z0-9_.]+)([^;]*)/gi)){
  for(const column of statement[2].matchAll(/ADD COLUMN IF NOT EXISTS\s+([a-z0-9_]+)/gi))found.push([bare(statement[1]),column[1].toLowerCase()]);
 }
 return found;
}

async function alreadyApplied(client:PoolClient,sql:string):Promise<boolean>{
 const tables=createdTables(sql);
 if(tables.length){
  const missing=await client.query("SELECT 1 FROM unnest($1::text[]) AS name WHERE to_regclass('public.'||name) IS NULL",[tables]);
  if(missing.rows.length)return false;
 }
 const columns=addedColumns(sql);
 if(columns.length){
  const missing=await client.query(`SELECT 1 FROM unnest($1::text[],$2::text[]) AS added(t,c)
   WHERE NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name=added.t AND column_name=added.c)`,[columns.map(([t])=>t),columns.map(([,c])=>c)]);
  if(missing.rows.length)return false;
 }
 return true;
}

type RunOptionsV2={dir?:string;log?:(line:string)=>void};

/** Applies pending migrations; returns the names applied in this call. */
export async function runMigrations(pool:Pick<Pool,'connect'>,{dir=MIGRATIONS_DIR,log=line=>console.log(line)}:RunOptionsV2={}):Promise<string[]>{
 const files=migrationFiles(dir);
 const read=(name:string)=>readFileSync(join(dir,name),'utf8');
 const applied:string[]=[];
 const client=await pool.connect();
 try{
  await client.query('SELECT pg_advisory_lock($1)',[LOCK_KEY]);
  try{
   await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    baseline BOOLEAN NOT NULL DEFAULT FALSE
   )`);
   const done=new Set((await client.query('SELECT name FROM schema_migrations')).rows.map(row=>String(row.name)));
   const existing=(await client.query("SELECT to_regclass('public.account_users') IS NOT NULL AS found")).rows[0]?.found===true;
   if(!done.size&&existing){
    const recorded:string[]=[];
    await client.query('BEGIN');
    try{
     for(const name of files.filter(file=>file<=BASELINE_LAST)){
      if(!await alreadyApplied(client,read(name)))continue;
      await client.query('INSERT INTO schema_migrations(name,baseline) VALUES($1,TRUE)',[name]);
      recorded.push(name);
     }
     await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
    for(const name of recorded)done.add(name);
    log(`schema_migrations: recorded ${recorded.length} existing migrations`);
   }
   for(const name of files){
    if(done.has(name))continue;
    await client.query('BEGIN');
    try{
     await client.query(migrationBody(read(name)));
     await client.query('INSERT INTO schema_migrations(name) VALUES($1)',[name]);
     await client.query('COMMIT');
    }catch(error){
     await client.query('ROLLBACK').catch(()=>{});
     throw new Error(`Migration ${name} failed: ${(error as Error)?.message||error}`);
    }
    applied.push(name);
    log('schema_migrations: applied '+name);
   }
  }finally{
   await client.query('SELECT pg_advisory_unlock($1)',[LOCK_KEY]).catch(()=>{});
  }
 }finally{client.release();}
 return applied;
}
