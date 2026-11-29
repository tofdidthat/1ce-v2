import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {handleProjectActions} from '../dist/project-actions.js';

const beat='75f80bde-7b6a-4b18-8b1f-4e52eb98f776';
const second='5fd06bbc-c6a7-43f6-9205-bac180ba9273';
const pack='e2c0e2e6-2e40-4cdf-a207-1ba6cc66cc2a';
const pack2='36a40238-f0d5-47d5-8193-36b9309c53b7';

function fixture({owner=1,missing=false,missingSecond=false,badCover=false,missingAudio=false,missingStems=false,existingAudio=false,trashedAudio=false,members=[],homeEligible=true,otherActivePack=false,hiddenBeat=true,cascadedBeats=[],stemsFileId=null}={}){
 const calls=[];
 const rows={
  beat:{id:beat,title:'Original',cover_file_id:15},
  pack:{id:pack,title:'Original pack',cover_file_id:15}
 };
 const ctx={
  calls,query:async(sql,args=[])=>{
   calls.push({sql,args});
   if(sql==='BEGIN'||sql==='COMMIT'||sql==='ROLLBACK')return {rowCount:0,rows:[]};
   if(sql.includes('FOR UPDATE')){
    const type=sql.includes('library_beats')?'beat':'pack';
    const correct=Number(args[1])===owner&&(!missing)&&(type==='beat'?(args[0]===beat||args[0]===second&&!missingSecond):args[0]===pack||args[0]===pack2);
    return {rowCount:correct?1:0,rows:correct?[rows[type]]:[]};
   }
   if(sql.startsWith("SELECT id FROM library_files")){
    const unavailable=badCover||missingAudio||(missingStems&&sql.includes("kind='stems'"));
    return {rowCount:unavailable?0:1,rows:unavailable?[]:[{id:100}]};
   }
   if(sql.startsWith('SELECT id,deleted_at FROM library_beats'))return {rowCount:existingAudio?1:0,rows:existingAudio?[{id:beat,deleted_at:trashedAudio?'2026-11-18':null}]:[]};
   if(sql.startsWith('SELECT id FROM library_beats')){const unavailable=missing||(missingSecond&&args[0]===second);return {rowCount:unavailable?0:1,rows:unavailable?[]:[{id:args[0]}]};}
   if(sql.includes('SELECT b.id FROM library_packs'))return {rowCount:missing?0:2,rows:missing?[]:[{id:beat},{id:second}]};
   if(sql.startsWith('DELETE FROM library_pack_beats')){
    const i=members.findIndex(row=>String(row.beat_id)===String(args[1]));
    return i<0?{rowCount:0,rows:[]}:{rowCount:1,rows:[members.splice(i,1)[0]]};
   }
   if(sql.startsWith('SELECT b.id FROM library_beats b')&&sql.includes('AND EXISTS'))return {rowCount:homeEligible?args[1].length:0,rows:homeEligible?args[1].map(id=>({id})):[]};
   if(sql.startsWith('UPDATE library_beats SET library_visible=$3'))return {rowCount:args[1].length,rows:args[1].map(id=>({id}))};
   if(sql.startsWith('UPDATE library_beats b SET library_visible=TRUE'))
    return {rowCount:!otherActivePack&&hiddenBeat?1:0,rows:!otherActivePack&&hiddenBeat?[{id:beat}]:[]};
   if(sql.startsWith('SELECT beat_id,position FROM library_pack_beats'))return {rowCount:members.length,rows:members};
   if(sql.startsWith('SELECT beat_id FROM library_pack_beats'))return {rowCount:members.length,rows:members};
   if(sql.startsWith('UPDATE library_beats b SET deleted_at=p.deleted_at'))return {rowCount:cascadedBeats.length,rows:cascadedBeats.map(id=>({id}))};
   if(sql.includes('SET deleted_at=now()'))return {rowCount:missing?0:1,rows:missing?[]:[{id:args[1]}]};
   if(sql.startsWith('UPDATE library_beats SET stems_file_id=')&&sql.includes('AND stems_file_id IS NULL')){
    if(stemsFileId!==null)return {rowCount:0,rows:[]};
    stemsFileId=args[0];
    return {rowCount:1,rows:[{...rows.beat,stems_file_id:stemsFileId}]};
   }
   if(sql.startsWith('UPDATE library_'))return {rowCount:1,rows:[{id:args[1],title:args[0]??'Original',cover_file_id:args[0]}]};
   return {rowCount:1,rows:[]};
  },connect:async()=>({query:(...args)=>ctx.query(...args),release(){calls.push({sql:'RELEASE'})}})};
 return ctx;
}
async function invoke(pool,method,path,body,user={id:1},contentType='application/json'){
 const req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);
 req.method=method;req.headers={'content-type':contentType};
 const response={status:null,body:null,writeHead(status){this.status=status;},end(body){this.body=body?JSON.parse(body):null;}};
 const handled=await handleProjectActions(req,response,'/api/library/projects/'+path,pool,async()=>user);
 assert.equal(handled,true);
 return response;
}
test('rejects anonymous and non-owner access without leaking project info',async()=>{
 const db=fixture({owner:1,missing:true});
 assert.equal((await invoke(db,'PATCH','beat/'+beat,{title:'X'},null)).status,401);
 assert.equal((await invoke(db,'DELETE','beat/'+beat)).status,404);
 assert.equal(db.calls.some(x=>x.sql.startsWith('DELETE FROM')),false);
});
test('rename validates input and changes only the owner project title',async()=>{
 const db=fixture();
 assert.equal((await invoke(db,'PATCH','beat/'+beat,{title:''})).status,400);
 const out=await invoke(db,'PATCH','beat/'+beat,{title:'  Fresh title  '});
 assert.equal(out.status,200);
 const update=db.calls.find(x=>x.sql.includes('UPDATE library_beats'));
 assert.deepEqual(update.args,['Fresh title',beat,1]);
 assert.equal(update.sql.includes('title=$1'),true);
 assert.equal(db.calls.at(-2).sql,'COMMIT');
});
test('cover change requires ready owner cover and permits explicit null',async()=>{
 const denied=fixture({badCover:true});
 assert.equal((await invoke(denied,'PATCH','beat/'+beat,{coverFileId:100})).status,400);
 assert.equal(denied.calls.some(x=>x.sql.includes('UPDATE library_')),false);
 const db=fixture();
 assert.equal((await invoke(db,'PATCH','pack/'+pack,{coverFileId:null})).status,200);
 const update=db.calls.find(x=>x.sql.includes('UPDATE library_packs'));
 assert.equal(update.args[0],null);
 assert.equal(update.sql.includes('cover_file_id=$1'),true);
});
test('add a beat to existing pack adds only missing references in transaction',async()=>{
 const db=fixture();
 const result=await invoke(db,'POST','pack/'+pack+'/add',{sourceKind:'beat',sourceId:beat});
 assert.equal(result.status,200);
 assert.equal(result.body.added,1);
 assert.equal(db.calls.filter(x=>x.sql.startsWith('INSERT INTO library_pack_beats')).length,1);
 assert.equal(db.calls.some(x=>x.sql.includes('INSERT INTO library_files')),false);
 assert.equal(db.calls.at(-2).sql,'COMMIT');
});
test('pack-to-pack Add to flattens ordered beat references, never nests packs',async()=>{
 const db=fixture({members:[{beat_id:beat,position:0}]});
 const result=await invoke(db,'POST','pack/'+pack2+'/add',{sourceKind:'pack',sourceId:pack});
 assert.equal(result.status,200);
 assert.equal(result.body.added,1);
 const inserted=db.calls.filter(x=>x.sql.startsWith('INSERT INTO library_pack_beats'));
 assert.equal(inserted.length,1);
 assert.equal(inserted[0].args[1],second);
 assert.equal(db.calls.some(x=>x.sql.includes('INSERT INTO library_packs')),false);
 assert.equal((await invoke(db,'POST','pack/'+pack+'/add',{sourceKind:'pack',sourceId:pack})).status,400);
});
test('dragging two owned beats creates a pack with both references in one transaction',async()=>{
 const db=fixture();
 const out=await invoke(db,'POST','packs/pair',{firstBeatId:beat,secondBeatId:second,title:'  Beat combo  '});
 assert.equal(out.status,201);assert.equal(out.body.track_count,2);
 assert.equal(out.body.title,'Beat combo');
 const inserts=db.calls.filter(c=>c.sql.startsWith('INSERT INTO library_pack_beats'));
 assert.equal(inserts.length,2);
 assert.deepEqual(inserts.map(c=>c.args[1]),[beat,second]);
 assert.equal(db.calls.filter(c=>c.sql.startsWith('INSERT INTO library_packs')).length,1);
 assert.equal(db.calls.filter(c=>c.sql.startsWith('INSERT INTO library_files')).length,0);
 assert.equal(db.calls.at(-2).sql,'COMMIT');
});
test('pair creation refuses duplicates and foreign/missing beats without leaving an empty pack',async()=>{
 const bad=fixture();
 for(const body of [
  {firstBeatId:beat,secondBeatId:beat,title:'Same'},
  {firstBeatId:beat,secondBeatId:second,title:''},
  {firstBeatId:'bad',secondBeatId:second,title:'Bad'}
 ])assert.equal((await invoke(bad,'POST','packs/pair',body)).status,400);
 assert.equal(bad.calls.filter(c=>c.sql.startsWith('INSERT INTO library_packs')).length,0);
 const missing=fixture({missingSecond:true});
 const out=await invoke(missing,'POST','packs/pair',{firstBeatId:beat,secondBeatId:second,title:'Not allowed'});
 assert.equal(out.status,404);
 assert.equal(missing.calls.some(c=>c.sql.startsWith('INSERT INTO library_packs')),false);
 assert.equal(missing.calls.at(-2).sql,'ROLLBACK');
});
test('remove from pack unlinks membership without deleting media and exposes a last-pack-only beat in Home',async()=>{
 const db=fixture({members:[{beat_id:beat,position:0}]});
 const out=await invoke(db,'DELETE','pack/'+pack+'/beat/'+beat);
 assert.equal(out.status,200);assert.deepEqual(out.body,{removed:true,madeStandalone:true});
 const removal=db.calls.find(x=>x.sql.startsWith('DELETE FROM library_pack_beats'));
 assert.deepEqual(removal.args,[pack,beat]);
 const visible=db.calls.find(x=>x.sql.startsWith('UPDATE library_beats b SET library_visible=TRUE'));
 assert.deepEqual(visible.args,[beat,1]);
 assert.match(visible.sql,/NOT EXISTS/);
 assert.match(visible.sql,/p.deleted_at IS NULL/);
 assert.equal(db.calls.at(-2).sql,'COMMIT');
 for(const table of ['library_beats','library_files','library_packs'])
  assert.equal(db.calls.some(x=>x.sql.startsWith('DELETE FROM '+table)),false,table);
 assert.equal(db.calls.some(x=>x.sql.startsWith('UPDATE library_beats b SET deleted_at')),false);
});
test('removing beat from one of several packs preserves other memberships and standalone visibility state',async()=>{
 const shared=fixture({members:[{beat_id:beat,position:0}],otherActivePack:true});
 const result=await invoke(shared,'DELETE','pack/'+pack+'/beat/'+beat);
 assert.equal(result.status,200);assert.equal(result.body.madeStandalone,false);
 const alreadyVisible=fixture({members:[{beat_id:beat,position:1}],hiddenBeat:false});
 const next=await invoke(alreadyVisible,'DELETE','pack/'+pack+'/beat/'+beat);
 assert.equal(next.status,200);assert.equal(next.body.madeStandalone,false);
 assert.equal(alreadyVisible.calls.filter(x=>x.sql.startsWith('DELETE FROM library_pack_beats')).length,1);
});
test('remove from pack requires both projects to be owned and existing membership',async()=>{
 const none=fixture();
 const absent=await invoke(none,'DELETE','pack/'+pack+'/beat/'+beat);
 assert.equal(absent.status,404);
 assert.equal(none.calls.some(x=>x.sql.startsWith('UPDATE library_beats b SET library_visible=TRUE')),false);
 assert.equal(none.calls.at(-2).sql,'ROLLBACK');
 const other=fixture({members:[{beat_id:beat,position:0}]});
 assert.equal((await invoke(other,'DELETE','pack/'+pack+'/beat/'+beat,undefined,{id:2})).status,404);
 assert.equal(other.calls.some(x=>x.sql.startsWith('DELETE FROM library_pack_beats')),false);
 const invalid=await invoke(other,'DELETE','pack/'+pack+'/beat/invalid');
 assert.equal(invalid.status,404);
 assert.equal(other.calls.some(x=>x.sql.startsWith('DELETE FROM library_files')),false);
});
test('new project creates a pack with references even from a single beat',async()=>{
 const db=fixture();
 const result=await invoke(db,'POST','packs/from',{sourceKind:'beat',sourceId:beat,title:'New project'});
 assert.equal(result.status,201);
 assert.equal(result.body.track_count,1);
 assert.equal(db.calls.filter(x=>x.sql.startsWith('INSERT INTO library_packs')).length,1);
 assert.equal(db.calls.filter(x=>x.sql.startsWith('INSERT INTO library_pack_beats')).length,1);
 assert.equal(db.calls.filter(x=>x.sql.includes('library_files')&&x.sql.startsWith('INSERT')).length,0);
});
test('delete beat moves it to Trash, revokes public edges and retains media and membership',async()=>{
 const db=fixture();
 const response=await invoke(db,'DELETE','beat/'+beat);
 assert.equal(response.status,200);
 assert.equal(response.body.trashed,true);
 assert.equal(response.body.restoreDays,30);
 const queries=db.calls.map(x=>x.sql);
 assert.equal(queries.some(sql=>sql.startsWith("UPDATE library_beats SET deleted_at=now()")),true);
 for(const table of ['v2_public_projects','v2_public_saves','v2_project_access','v2_project_share_links'])
  assert.equal(queries.some(sql=>sql.startsWith('DELETE FROM '+table)),true,table);
 for(const table of ['library_beats','library_pack_beats','library_files'])
  assert.equal(queries.some(sql=>sql.startsWith('DELETE FROM '+table)),false,table);
});
test('delete pack moves the pack to Trash while preserving beats and R2 objects',async()=>{
 const db=fixture();
 const response=await invoke(db,'DELETE','pack/'+pack);
 assert.equal(response.status,200);
 assert.equal(response.body.trashed,true);
 assert.equal(db.calls.some(x=>x.sql.startsWith("UPDATE library_packs SET deleted_at=now()")),true);
 assert.equal(db.calls.some(x=>x.sql.startsWith('DELETE FROM library_packs')),false);
 assert.equal(db.calls.some(x=>x.sql.startsWith('DELETE FROM library_beats')),false);
 assert.equal(db.calls.some(x=>x.sql.startsWith('DELETE FROM library_files')),false);
});

test('pack delete cascades hidden-only beats and revokes their public edges',async()=>{
 const db=fixture({cascadedBeats:[beat]});
 const response=await invoke(db,'DELETE','pack/'+pack);
 assert.equal(response.status,200);
 const cascade=db.calls.find(x=>x.sql.startsWith('UPDATE library_beats b SET deleted_at=p.deleted_at'));
 assert.ok(cascade);
 assert.match(cascade.sql,/b.library_visible=FALSE/);
 assert.match(cascade.sql,/other.deleted_at IS NULL/);
 assert.deepEqual(cascade.args,[1,pack]);
 for(const edge of ['v2_public_projects','v2_public_saves','v2_project_access','v2_project_share_links']){
  const calls=db.calls.filter(x=>x.sql.startsWith('DELETE FROM '+edge));
  assert.equal(calls.length,2);
  assert.match(calls[1].sql,/kind='beat'/);
  assert.deepEqual(calls[1].args,[1,[beat]]);
 }
 assert.equal(db.calls.some(x=>x.sql.startsWith('DELETE FROM library_files')),false);
});

test('another account cannot rename, recolor or attach to the owner pack',async()=>{
 const db=fixture({owner:1});
 const outsider={id:2};
 assert.equal((await invoke(db,'PATCH','beat/'+beat,{title:'Stolen title'},outsider)).status,404);
 assert.equal((await invoke(db,'PATCH','pack/'+pack,{coverFileId:100},outsider)).status,404);
 assert.equal((await invoke(db,'POST','pack/'+pack+'/add',{sourceKind:'beat',sourceId:beat},outsider)).status,404);
 assert.equal(db.calls.some(c=>/^(UPDATE|INSERT|DELETE) library_/.test(c.sql)),false);
 assert.ok(db.calls.filter(c=>c.sql==='ROLLBACK').length>=3);
});

test('owner can attach ready private stems to an original beat, with no media copy',async()=>{
 const db=fixture();
 const response=await invoke(db,'PATCH','beat/'+beat,{stemsFileId:100});
 assert.equal(response.status,200);
 const check=db.calls.find(c=>c.sql.includes("kind='stems' AND status='ready'"));
 assert.deepEqual(check.args,[100,1]);
 const change=db.calls.find(c=>c.sql.startsWith('UPDATE library_beats SET stems_file_id='));
 assert.ok(change);
 assert.deepEqual(change.args,[100,beat,1]);
 assert.ok(change.sql.includes('RETURNING id,title,cover_file_id,stems_file_id'));
 assert.equal(db.calls.some(c=>c.sql.startsWith('INSERT INTO library_files')),false);
 assert.equal(db.calls.at(-2).sql,'COMMIT');
});
test('stems changes reject wrong kind, invalid IDs and foreign/unready objects',async()=>{
 const db=fixture();
 for(const body of [{stemsFileId:0},{stemsFileId:1.5},{stemsFileId:'42'},{stemsFileId:undefined},{title:'X',stemsFileId:100}]){
  assert.equal((await invoke(db,'PATCH','beat/'+beat,body)).status,400);
 }
 assert.equal((await invoke(db,'PATCH','pack/'+pack,{stemsFileId:100})).status,400);
 assert.equal(db.calls.some(c=>c.sql.startsWith('UPDATE library_')&&c.sql.includes('stems_file_id')),false);
 const foreign=fixture({badCover:true});
 assert.equal((await invoke(foreign,'PATCH','beat/'+beat,{stemsFileId:100})).status,400);
 assert.equal(foreign.calls.some(c=>c.sql.startsWith('UPDATE library_')),false);
 const other=fixture({missing:true});
 assert.equal((await invoke(other,'PATCH','beat/'+beat,{stemsFileId:100})).status,404);
});
test('attach-only allows the first owner ZIP and rejects a later replacement under the owner lock',async()=>{
 const db=fixture();
 const path='beat/'+beat+'/stems-attach';
 const first=await invoke(db,'POST',path,{stemsFileId:100});
 assert.equal(first.status,200);
 assert.equal(first.body.stemsFileId,100);
 const second=await invoke(db,'POST',path,{stemsFileId:101});
 assert.equal(second.status,409);
 assert.match(second.body.error,/existing stems were kept/);
 assert.equal(db.calls.filter(c=>c.sql.includes('pg_advisory_xact_lock')).length,2);
 assert.equal(db.calls.at(-2).sql,'ROLLBACK');
 assert.equal((await invoke(db,'POST',path,{stemsFileId:null})).status,400);
 assert.equal((await invoke(db,'POST',path,{stemsFileId:102},null)).status,401);
 assert.equal((await invoke(db,'POST',path,{stemsFileId:102},{id:2})).status,404);
 assert.equal((await invoke(db,'POST',path,{stemsFileId:102},{id:1},'text/plain')).status,415);
 assert.equal((await invoke(fixture({badCover:true}),'POST',path,{stemsFileId:102})).status,400);
});
test('owner can detach stems without deleting original R2 bytes',async()=>{
 const db=fixture();
 const response=await invoke(db,'PATCH','beat/'+beat,{stemsFileId:null});
 assert.equal(response.status,200);
 const update=db.calls.find(c=>c.sql.startsWith('UPDATE library_beats SET stems_file_id='));
 assert.deepEqual(update.args,[null,beat,1]);
 assert.equal(db.calls.some(c=>c.sql.startsWith('DELETE FROM library_files')),false);
});

test('pack audio creates a hidden beat and membership atomically using owned verified media',async()=>{
 const db=fixture();
 const response=await invoke(db,'POST','pack/'+pack+'/audio',{audioFileId:100,title:'New drop'});
 assert.equal(response.status,200);
 assert.equal(response.body.added,1);
 assert.equal(response.body.reused,false);
 const insert=db.calls.find(c=>c.sql.startsWith('INSERT INTO library_beats('));
 assert.ok(insert);
 assert.match(insert.sql,/stems_file_id,library_visible\) VALUES\(\$1,\$2,\$3,\$4,\$5,FALSE\)/);
 assert.equal(insert.args[1],1);
 assert.equal(insert.args[2],'New drop');
 assert.equal(insert.args[4],null);
 assert.equal(db.calls.filter(c=>c.sql.startsWith('INSERT INTO library_pack_beats')).length,1);
 assert.equal(db.calls.at(-2).sql,'COMMIT');
});
test('progressive pack links ready owner stems on creation and preserves existing beat stems',async()=>{
 const payload={audioFileId:100,title:'With stems',stemsFileId:200};
 const db=fixture();
 assert.equal((await invoke(db,'POST','pack/'+pack+'/audio',payload)).status,200);
 assert.equal(db.calls.find(c=>c.sql.startsWith('INSERT INTO library_beats(')).args[4],200);
 const existing=fixture({existingAudio:true,stemsFileId:300});
 assert.equal((await invoke(existing,'POST','pack/'+pack+'/audio',payload)).body.reused,true);
 assert.equal(existing.calls.some(c=>/^(INSERT INTO|UPDATE) library_beats/.test(c.sql)),false);
 const missing=fixture({missingStems:true});
 assert.equal((await invoke(missing,'POST','pack/'+pack+'/audio',payload)).status,400);
 assert.equal(missing.calls.some(c=>c.sql.startsWith('INSERT INTO')),false);
});
test('pack audio reuses an existing beat without hiding its standalone Home card',async()=>{
 const db=fixture({existingAudio:true});
 const response=await invoke(db,'POST','pack/'+pack+'/audio',{audioFileId:100,title:'Already in Home'});
 assert.equal(response.status,200);
 assert.equal(response.body.beatId,beat);
 assert.equal(response.body.reused,true);
 assert.equal(db.calls.some(c=>c.sql.startsWith('INSERT INTO library_beats')),false);
 assert.equal(db.calls.some(c=>c.sql.includes('UPDATE library_beats SET library_visible')),false);
 assert.equal(db.calls.filter(c=>c.sql.startsWith('INSERT INTO library_pack_beats')).length,1);
});
test('pack audio denies additions to another account pack before any media mutation',async()=>{
 const db=fixture({owner:1});
 const response=await invoke(db,'POST','pack/'+pack+'/audio',{audioFileId:100,title:'Illegal'}, {id:2});
 assert.equal(response.status,404);
 assert.equal(db.calls.some(c=>c.sql.startsWith('INSERT INTO library_beats')),false);
 assert.equal(db.calls.some(c=>c.sql.startsWith('INSERT INTO library_pack_beats')),false);
 assert.equal(db.calls.some(c=>c.sql.startsWith('SELECT id FROM library_files')),false);
 assert.equal(db.calls.at(-2).sql,'ROLLBACK');
});
test('pack audio rejects unverified media, trashed beats and full packs atomically',async()=>{
 const missing=fixture({missingAudio:true});
 assert.equal((await invoke(missing,'POST','pack/'+pack+'/audio',{audioFileId:100,title:'A'})).status,400);
 const trash=fixture({existingAudio:true,trashedAudio:true});
 assert.equal((await invoke(trash,'POST','pack/'+pack+'/audio',{audioFileId:100,title:'A'})).status,409);
 const full=fixture({members:Array.from({length:100},(_,position)=>({beat_id:'other-'+position,position}))});
 assert.equal((await invoke(full,'POST','pack/'+pack+'/audio',{audioFileId:100,title:'A'})).status,400);
 for(const db of [missing,trash,full]){
  assert.equal(db.calls.some(c=>c.sql.startsWith('INSERT INTO library_beats')),false);
  assert.equal(db.calls.some(c=>c.sql.startsWith('INSERT INTO library_pack_beats')),false);
  assert.equal(db.calls.at(-2).sql,'ROLLBACK');
 }
});

test('batch pack creation flattens overlaps once and preserves originals',async()=>{
 const db=fixture();
 const out=await invoke(db,'POST','batch',{action:'create',title:'Batch',projects:[{kind:'beat',id:beat},{kind:'pack',id:pack}]});
 assert.equal(out.status,201);assert.equal(out.body.track_count,2);
 assert.deepEqual(db.calls.filter(x=>x.sql.startsWith('INSERT INTO library_pack_beats')).map(x=>x.args[1]),[beat,second]);
 assert.equal(db.calls.some(x=>x.sql.startsWith('INSERT INTO library_files')),false);
 assert.equal(db.calls.at(-2).sql,'COMMIT');
});
test('batch validates every owner before mutating and rejects repeated or self-target projects',async()=>{
 const db=fixture({missingSecond:true});
 const projects=[{kind:'beat',id:beat},{kind:'beat',id:second}];
 for(const action of ['create','publish','delete']){
  const out=await invoke(db,'POST','batch',{action,title:'Batch',projects});
  assert.equal(out.status,404);assert.equal(db.calls.at(-2).sql,'ROLLBACK');
 }
 assert.equal(db.calls.some(x=>/^(INSERT|UPDATE|DELETE) /.test(x.sql)),false);
 assert.equal((await invoke(db,'POST','batch',{action:'create',title:'Batch',projects:[projects[0],projects[0]]})).status,400);
 assert.equal((await invoke(db,'POST','batch',{action:'add',targetPackId:pack,projects:[{kind:'pack',id:pack}]})).status,400);
});
test('batch add respects existing memberships; publish is idempotent; trash uses existing revocation path',async()=>{
 const db=fixture({members:[{beat_id:beat,position:0}]});
 const projects=[{kind:'beat',id:beat},{kind:'beat',id:second}];
 const add=await invoke(db,'POST','batch',{action:'add',targetPackId:pack,projects});
 assert.equal(add.status,200);assert.equal(add.body.added,1);
 assert.equal((await invoke(db,'POST','batch',{action:'publish',projects})).status,200);
 assert.equal(db.calls.filter(x=>x.sql.includes('INSERT INTO v2_public_projects')&&x.sql.includes('ON CONFLICT DO NOTHING')).length,2);
 assert.equal((await invoke(db,'POST','batch',{action:'delete',projects})).status,200);
 assert.equal(db.calls.filter(x=>x.sql.includes('SET deleted_at=now()')).length,2);
 assert.equal(db.calls.some(x=>x.sql.startsWith('DELETE FROM library_files')),false);
});

test('Home visibility only changes standalone display for owned beats with a live pack',async()=>{
 const projects=[{kind:'beat',id:beat},{kind:'beat',id:second}];
 const db=fixture();
 assert.equal((await invoke(db,'POST','batch',{action:'hide-home',projects})).status,200);
 const change=db.calls.find(x=>x.sql.startsWith('UPDATE library_beats SET library_visible=$3'));
 assert.deepEqual(change.args,[1,[beat,second],false]);
 assert.match(db.calls.find(x=>x.sql.startsWith('SELECT b.id FROM library_beats b')).sql,/p.user_id=b.user_id AND p.deleted_at IS NULL/);
 assert.equal(db.calls.some(x=>/^(DELETE|INSERT) /.test(x.sql)),false);
 assert.equal((await invoke(db,'POST','batch',{action:'show-home',projects})).status,200);
 const noPack=fixture({homeEligible:false});
 assert.equal((await invoke(noPack,'POST','batch',{action:'hide-home',projects})).status,409);
 assert.equal(noPack.calls.some(x=>x.sql.startsWith('UPDATE')),false);
 assert.equal(noPack.calls.at(-2).sql,'ROLLBACK');
 assert.equal((await invoke(db,'POST','batch',{action:'hide-home',projects:[{kind:'pack',id:pack}]})).status,400);
});
