// T146: trimming replaces the beat audio in place and retires the original.
// Mock database only; no PostgreSQL, R2 or users.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {handleLibraryOrganization} from '../dist/library-organization.js';

const OWNER=7,OTHER=11;
const beatId='bbf80bde-7b6a-4b18-8b1f-4e52eb98f776';
const path='/api/library/beats/'+beatId+'/trim';

function fakeDb(handlers){
 const calls=[];
 const db={calls,
  async query(sql,args=[]){
   calls.push({sql,args});
   for(const handler of handlers){const rows=handler(sql,args);if(rows!==undefined)return {rows,rowCount:rows.length};}
   return {rows:[],rowCount:0};
  },
  async connect(){return {query:(sql,args)=>db.query(sql,args),release(){}};}
 };
 return db;
}
async function trim(db,viewer,body,storage=null){
 const req=Readable.from([JSON.stringify(body)]);req.method='POST';req.headers={};req.url=path;
 const res={status:0,chunks:[],writeHead(status){this.status=status;},end(chunk){if(chunk)this.chunks.push(Buffer.from(chunk));}};
 await handleLibraryOrganization(req,res,path,db,async()=>viewer===null?null:{id:viewer},{storageFactory:()=>storage});
 return {status:res.status,body:JSON.parse(Buffer.concat(res.chunks).toString('utf8')||'null')};
}
function trimDb({retire=true,used=false}={}){
 const beat={id:beatId,audio_file_id:11};
 return {beat,db:fakeDb([
  (sql,args)=>sql.startsWith('SELECT id,audio_file_id FROM library_beats WHERE id=$1 AND user_id=$2')?(args[1]===OWNER?[beat]:[]):undefined,
  (sql,args)=>sql.startsWith("SELECT id FROM library_files WHERE id=$1 AND user_id=$2 AND kind='audio'")?(args[0]===31&&args[1]===OWNER?[{id:31}]:[]):undefined,
  (sql)=>sql.startsWith('SELECT 1 FROM library_beats WHERE audio_file_id=$1')?(used?[{'?column?':1}]:[]):undefined,
  (sql,args)=>{if(sql.startsWith('UPDATE library_beats SET audio_file_id=$1')){beat.audio_file_id=args[0];return [];}},
  (sql)=>sql.startsWith('WITH retired AS (DELETE FROM library_files')?(retire?[{id:1}]:[]):undefined,
  (sql,args)=>sql.startsWith('SELECT id,object_key FROM v2_r2_delete_jobs')||sql.startsWith('WITH next AS')?[]:undefined
 ])};
}

test('trim swaps the beat audio in place, shifts comments and retires the original',async()=>{
 const {beat,db}=trimDb();
 const ok=await trim(db,OWNER,{audioFileId:31,start:2.5,end:60});
 assert.equal(ok.status,200);
 assert.deepEqual(ok.body,{beatId,audioFileId:31,originalRemoved:true});
 assert.equal(beat.audio_file_id,31,'same beat, new audio');
 const sql=db.calls.map(c=>c.sql);
 assert.ok(sql.some(s=>s.startsWith('UPDATE library_beat_versions SET audio_file_id=$1')),'active version follows');
 const shift=db.calls.find(c=>c.sql.startsWith('UPDATE v2_track_comments SET at_seconds=GREATEST(0,at_seconds-$3)'));
 assert.deepEqual(shift.args,[OWNER,beatId,2.5]);
 const drop=db.calls.find(c=>c.sql.startsWith('DELETE FROM v2_track_comments'));
 assert.deepEqual(drop.args,[OWNER,beatId,2.5,60]);
 const retire=db.calls.find(c=>c.sql.startsWith('WITH retired AS (DELETE FROM library_files'));
 assert.deepEqual(retire.args,[OWNER,'11'],'only the original file');
 assert.match(retire.sql,/NOT EXISTS \(SELECT 1 FROM library_beats b WHERE b\.audio_file_id=f\.id\)/);
 assert.match(retire.sql,/INSERT INTO v2_r2_delete_jobs/);
 assert.ok(sql.includes('SAVEPOINT trim_retire'));
 assert.ok(db.calls.some(c=>c.sql.startsWith('SELECT pg_advisory_xact_lock')&&c.args[0]===OWNER));
 assert.equal(sql.at(-1),'COMMIT');
});

test('trim refuses other owners, bad selections and audio already in use',async()=>{
 assert.equal((await trim(trimDb().db,OTHER,{audioFileId:31,start:0,end:10})).status,404);
 assert.equal((await trim(trimDb().db,null,{audioFileId:31,start:0,end:10})).status,401);
 assert.equal((await trim(trimDb().db,OWNER,{audioFileId:99,start:0,end:10})).status,400);
 assert.equal((await trim(trimDb().db,OWNER,{audioFileId:31,start:5,end:5.2})).status,400);
 assert.equal((await trim(trimDb().db,OWNER,{audioFileId:31,start:-1,end:5})).status,400);
 const used=trimDb({used:true});
 assert.equal((await trim(used.db,OWNER,{audioFileId:31,start:0,end:10})).status,409);
 assert.equal(used.beat.audio_file_id,11);
 assert.ok(used.db.calls.some(c=>c.sql==='ROLLBACK'));
});

test('an original still used elsewhere is kept, the trim still applies',async()=>{
 const {beat,db}=trimDb({retire:false});
 const ok=await trim(db,OWNER,{audioFileId:31,start:0,end:10});
 assert.equal(ok.status,200);
 assert.equal(ok.body.originalRemoved,false);
 assert.equal(beat.audio_file_id,31);
});
