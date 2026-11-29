// Phase 4C: exercise real PostgreSQL schema/transactions with compiled API.
// Runs only in GitHub Actions or CircleCI against the existing disposable S2 CI DB.
// Fake signer/storage forbid accidental external R2 network calls.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import pg from 'pg';
import {handleLibraryFiles} from '../dist/library-files.js';
import {handleProjectActions} from '../dist/project-actions.js';
import {handleTrash} from '../dist/trash.js';
import {resolvePlayableProject} from '../dist/project-media.js';

const connectionString=process.env.S2_TEST_DATABASE_URL;
const address=connectionString?new URL(connectionString):null;
if(process.env.CI!=='true'||!(process.env.GITHUB_ACTIONS==='true'||process.env.CIRCLECI==='true')||
 !address||!['postgres:','postgresql:'].includes(address.protocol)||
 !['localhost','127.0.0.1'].includes(address.hostname)||
 address.pathname!=='/onece_s2_ci'||address.port!=='5432')
 throw Error('Refusing non-disposable PostgreSQL library integration run');
const db=new pg.Pool({connectionString,max:12,connectionTimeoutMillis:5000});
const signed=[];
const storage={
 async send(){throw Error('Real R2 call forbidden in PostgreSQL-only test');}
};
const opts={
 storageFactory:()=>({s3:storage,bucket:'never-production'}),
 signUrl:async(_s3,command,options)=>{
  signed.push({key:command.input.Key,expiresIn:options.expiresIn});
  return 'https://local-signature.invalid/ci-only';
 }
};
const sha=value=>createHash('sha256').update(String(value)).digest('hex');
async function invoke(route,data,userId){
 const req=Readable.from([Buffer.from(JSON.stringify(data))]);req.method='POST';req.headers={};
 const res={status:0,body:null,writeHead(s){this.status=s;},end(raw){this.body=raw?JSON.parse(raw):null;}};
 assert.equal(await handleLibraryFiles(req,res,route,db,async()=>({id:userId}),opts),true);
 return res;
}
async function projectAction(method,path,data,userId){
 const req=Readable.from(data===undefined?[]:[Buffer.from(JSON.stringify(data))]);
 req.method=method;req.headers={'content-type':'application/json'};
 const res={status:0,body:null,writeHead(status){this.status=status;},end(raw){this.body=raw?JSON.parse(raw):null;}};
 assert.equal(await handleProjectActions(req,res,'/api/library/projects/'+path,db,async()=>userId==null?null:{id:userId}),true);
 return res;
}
const patchProject=(path,data,userId)=>projectAction('PATCH',path,data,userId);
async function getFile(path,userId){
 const req=Readable.from([]);req.method='GET';req.headers={};
 const res={status:0,headers:{},body:null,writeHead(status,headers={}){this.status=status;this.headers=headers;},end(raw){this.body=raw?JSON.parse(raw):null;}};
 assert.equal(await handleLibraryFiles(req,res,'/api/library/files/'+path,db,async()=>userId==null?null:{id:userId},opts),true);
 return res;
}
async function ready(owner,kind,label,status='ready',bytes=800){
 const key='users/'+owner+'/assets/'+kind+'/verified/'+randomUUID();
 const content=kind==='audio'?'audio/mpeg':kind==='cover'?'image/png':'application/zip';
 const result=await db.query(
  `INSERT INTO library_files(user_id,kind,object_key,original_name,content_type,byte_size,status,sha256)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
  [owner,kind,key,label,content,bytes,status,sha(label)]);
 return Number(result.rows[0].id);
}
async function count(sql,args){return Number((await db.query(sql,args)).rows[0].n);}
try{
 const a=(await db.query("INSERT INTO account_users(email) VALUES('phase4c-owner-a@ci.invalid') RETURNING id")).rows[0].id;
 const b=(await db.query("INSERT INTO account_users(email) VALUES('phase4c-owner-b@ci.invalid') RETURNING id")).rows[0].id;

 // Concurrent init: owner advisory lock serializes the ten allowed reservations.
 const attempts=await Promise.all(Array.from({length:11},(_,i)=>invoke('/api/library/files/init',{
  kind:'audio',name:'test-'+i+'.mp3',contentType:'audio/mpeg',size:1024,sha256:sha('ci-init-'+i)
 },a)));
 assert.equal(attempts.filter(x=>x.status===200).length,10);
 assert.equal(attempts.filter(x=>x.status===429).length,1);
 assert.equal(signed.length,10);
 for(const x of attempts.filter(x=>x.status===200)){
  const row=(await db.query('SELECT user_id,status,object_key FROM library_files WHERE id=$1',[x.body.id])).rows[0];
  assert.equal(row.user_id,a);
  assert.equal(row.status,'pending');
  assert.match(row.object_key,new RegExp('^staging/users/'+a+'/assets/audio/'));
  assert.equal(x.body.expiresIn,300);
 }
 assert.equal(await count("SELECT count(*)::int AS n FROM library_files WHERE user_id=$1 AND status='pending'",[a]),10);
 assert.equal((await invoke('/api/library/files/init',{
  kind:'audio',name:'another-owner.mp3',contentType:'audio/mpeg',size:1024,sha256:sha('other-account')
 },b)).status,200,'Other owner quotas must be independent');

 // Asset and beat references: only READY rows belonging to owner may be linked.
 const audioA=await ready(a,'audio','audio-a.mp3');
 const audioA2=await ready(a,'audio','audio-a2.mp3');
 const audioB=await ready(b,'audio','audio-b.mp3');
 const coverA=await ready(a,'cover','cover-a.png');
 const coverB=await ready(b,'cover','cover-b.png');
 const coverPending=await ready(a,'cover','cover-pending.png','pending');
 const stemsA=await ready(a,'stems','stems-a.zip');
 const beatEndpoint='/api/library/files/beats';
 for(const data of [
  {title:'Foreign audio',audioFileId:audioB},
  {title:'Foreign cover',audioFileId:audioA,coverFileId:coverB},
  {title:'Pending cover',audioFileId:audioA,coverFileId:coverPending}
 ]){
  const rejected=await invoke(beatEndpoint,data,a);
  assert.equal(rejected.status,400,JSON.stringify(rejected.body));
 }
 const beatOne=await invoke(beatEndpoint,{title:'Existing standalone',audioFileId:audioA,coverFileId:coverA,stemsFileId:stemsA},a);
 const beatTwo=await invoke(beatEndpoint,{title:'New pack track',audioFileId:audioA2},a);
 const beatOther=await invoke(beatEndpoint,{title:'Foreign track',audioFileId:audioB},b);
 assert.equal(beatOne.status,201);assert.equal(beatTwo.status,201);assert.equal(beatOther.status,201);
 const dedupe=await invoke(beatEndpoint,{title:'Duplicate',audioFileId:audioA},a);
 assert.equal(dedupe.status,200);assert.equal(dedupe.body.id,beatOne.body.id);
 assert.equal(dedupe.body.reused,true);
 assert.equal(await count('SELECT count(*)::int AS n FROM library_beats WHERE user_id=$1 AND audio_file_id=$2',[a,audioA]),1);

 // An account may not create a pack with a foreign beat or cover.
 const packEndpoint='/api/library/files/packs';
 const wrongBeat=await invoke(packEndpoint,{
  title:'Not allowed',beatIds:[beatOne.body.id,beatOther.body.id]
 },a);
 assert.equal(wrongBeat.status,403);
 const wrongCover=await invoke(packEndpoint,{
  title:'Not allowed',beatIds:[beatOne.body.id,beatTwo.body.id],coverFileId:coverB
 },a);
 assert.equal(wrongCover.status,403);
 const good=await invoke(packEndpoint,{
  title:'Owner only',beatIds:[beatOne.body.id,beatTwo.body.id],
  newBeatIds:[beatTwo.body.id],coverFileId:coverA
 },a);
 assert.equal(good.status,201,JSON.stringify(good.body));
 const linked=await db.query('SELECT beat_id,position FROM library_pack_beats WHERE pack_id=$1 ORDER BY position',[good.body.id]);
 assert.deepEqual(linked.rows.map(x=>x.beat_id),[beatOne.body.id,beatTwo.body.id]);
 const flags=await db.query('SELECT id,library_visible FROM library_beats WHERE id=ANY($1::uuid[])',[[beatOne.body.id,beatTwo.body.id]]);
 const visible=new Map(flags.rows.map(x=>[x.id,x.library_visible]));
 assert.equal(visible.get(beatOne.body.id),true);
 assert.equal(visible.get(beatTwo.body.id),false);
 assert.equal(await count('SELECT count(*)::int AS n FROM library_packs WHERE user_id=$1',[a]),1);

 // Pack-read security: a single authorized pack row distinguishes an empty
 // pack from an inaccessible/deleted pack. This is a disposable PostgreSQL
 // schema, never a live account or production R2 object.
 const readPack=async(packId,viewer)=>getFile('pack-tracks/'+packId,viewer);
 const ownedPack=await readPack(good.body.id,a);
 assert.equal(ownedPack.status,200);
 assert.deepEqual(ownedPack.body.beats.map(row=>row.id),[beatOne.body.id,beatTwo.body.id],
  'Canonical pack order must be unchanged');
 assert.equal((await readPack(good.body.id,b)).status,404,'Foreign owner cannot enumerate pack members');
 assert.deepEqual((await readPack(good.body.id,b)).body,{error:'Pack not found'});
 assert.equal((await readPack(randomUUID(),a)).status,404,'Missing pack cannot look like an empty pack');
 assert.equal((await readPack('f'.repeat(36),a)).status,404,'Malformed 36-character pack IDs must not reach a PostgreSQL UUID cast');
 const emptyPackId=randomUUID(),foreignPackId=randomUUID(),deletedPackId=randomUUID();
 await db.query('INSERT INTO library_packs(id,user_id,title) VALUES($1,$2,$3)',[emptyPackId,a,'Empty active pack']);
 await db.query('INSERT INTO library_packs(id,user_id,title) VALUES($1,$2,$3)',[foreignPackId,b,'Foreign private pack']);
 await db.query('INSERT INTO library_packs(id,user_id,title,deleted_at) VALUES($1,$2,$3,now())',[deletedPackId,a,'Deleted private pack']);
 assert.deepEqual((await readPack(emptyPackId,a)).body,{beats:[]},'An existing pack with zero playable tracks is valid');
 assert.equal((await readPack(foreignPackId,a)).status,404);
 assert.equal((await readPack(foreignPackId,b)).status,200);
 assert.equal((await readPack(deletedPackId,a)).status,404);

 // FKs in schema 004 protect existence, NOT owner or media kind. Simulate
 // malformed legacy references; restore them even if an assertion fails.
 const foreignStems=await ready(b,'stems','other-owner-pack-stems.zip');
 try{
  await db.query('UPDATE library_beats SET cover_file_id=$1,stems_file_id=$2 WHERE id=$3 AND user_id=$4',
   [coverB,foreignStems,beatOne.body.id,a]);
  const sanitized=await readPack(good.body.id,a);
  assert.equal(sanitized.status,200);
  assert.equal(sanitized.body.beats.length,2);
  const row=sanitized.body.beats.find(item=>item.id===beatOne.body.id);
  assert.equal(row.cover_file_id,null,'Foreign cover ID must never escape the owner boundary');
  assert.equal(row.stems_file_id,null,'Foreign stems ID must never escape the owner boundary');
 }finally{
  await db.query('UPDATE library_beats SET cover_file_id=$1,stems_file_id=$2 WHERE id=$3 AND user_id=$4',
   [coverA,stemsA,beatOne.body.id,a]);
 }
 for(const [label,fileId] of [['foreign audio',audioB],['wrong media kind',coverA]]){
  try{
   await db.query('UPDATE library_beats SET audio_file_id=$1 WHERE id=$2 AND user_id=$3',[fileId,beatTwo.body.id,a]);
   const guarded=await readPack(good.body.id,a);
   assert.equal(guarded.status,200,label);
   assert.deepEqual(guarded.body.beats.map(row=>row.id),[beatOne.body.id],
    label+' must not appear among original pack audio tracks');
  }finally{
   await db.query('UPDATE library_beats SET audio_file_id=$1 WHERE id=$2 AND user_id=$3',[audioA2,beatTwo.body.id,a]);
  }
 }
 assert.deepEqual((await readPack(good.body.id,a)).body.beats.map(row=>row.id),
  [beatOne.body.id,beatTwo.body.id],'Restored ownership and membership preserve original order');

 // Owner-scoped read contracts: real PostgreSQL, no real S3 requests.
 // These must stay stable when GET dispatch is extracted in a future PR.
 const [homeA,homeB,homeAnonymous]=await Promise.all([
  getFile('items',a),getFile('items',b),getFile('items',null)
 ]);
 assert.equal(homeA.status,200);
 assert.equal(homeB.status,200);
 assert.equal(homeAnonymous.status,401);
 assert.equal(homeA.headers['Cache-Control'],'no-store');
 assert.equal(homeB.headers['Cache-Control'],'no-store');
 assert.deepEqual(homeAnonymous.body,{error:'Not authenticated'});
 assert.deepEqual(homeA.body.beats.map(row=>row.id).sort(),[beatOne.body.id,beatTwo.body.id].sort());
 assert.deepEqual(homeB.body.beats.map(row=>row.id),[beatOther.body.id]);
 assert.deepEqual(homeA.body.packs.map(row=>row.id).sort(),[good.body.id,emptyPackId].sort());
 assert.deepEqual(homeB.body.packs.map(row=>row.id),[foreignPackId]);
 assert.equal(homeA.body.beats.find(row=>row.id===beatOne.body.id).library_visible,true);
 assert.equal(homeA.body.beats.find(row=>row.id===beatTwo.body.id).library_visible,false);
 const tracksA=await getFile('pack-tracks/'+good.body.id,a);
 const tracksB=await getFile('pack-tracks/'+good.body.id,b);
 assert.equal(tracksA.status,200);assert.equal(tracksB.status,404);
 assert.deepEqual(tracksA.body.beats.map(row=>row.id),[beatOne.body.id,beatTwo.body.id],
  'Pack membership and original order must remain unchanged');
 assert.deepEqual(tracksB.body,{error:'Pack not found'},'Unowned pack must be indistinguishable from a nonexistent pack');
 assert.equal((await getFile('pack-tracks/'+good.body.id,null)).status,401);
 const filesA=await getFile('',a);
 const filesB=await getFile('',b);
 assert.equal(filesA.status,200);assert.equal(filesB.status,200);
 assert.ok(filesA.body.files.length>0);
 assert.ok(filesA.body.files.every(row=>!('object_key' in row)), 'Never expose R2 object keys');
 assert.ok(filesA.body.files.every(row=>row.id!==String(audioB)&&row.id!==audioB),'Foreign file IDs must not appear in Home');
 assert.ok(filesB.body.files.every(row=>row.id!==String(audioA)&&row.id!==audioA),'Owner A files cannot appear for B');
 assert.equal(filesA.body.files.some(row=>row.id===String(audioA)||row.id===audioA),true);
 assert.equal(filesA.body.files.some(row=>row.id===String(coverPending)||row.id===coverPending),false,
  'Pending files must not appear in READY listing');
 assert.equal((await getFile('',null)).status,401);
 assert.equal((await getFile('no-such-route',a)).status,404);

 // PR #57 real PostgreSQL authorization: attach/replace/unlink stems on the
 // canonical beat. Never write another beat, pack, library_file or R2 object.
 const stemsA2=await ready(a,'stems','stems-replacement.zip');
 const stemsB=await ready(b,'stems','foreign-stems.zip');
 const stemsPending=await ready(a,'stems','pending-stems.zip','pending');
 const path='beat/'+beatTwo.body.id;
 const meta=async userId=>getFile('beat/'+beatTwo.body.id,userId);
 assert.equal((await meta(a)).status,200);
 assert.equal((await meta(b)).status,404,'Foreign beat IDs must be private');
 assert.equal((await meta(null)).status,401,'Beat metadata must require login');
 assert.equal((await getFile('stems/'+stemsA,b)).status,404,'Foreign stems file must be private');
 assert.equal((await getFile('stems/'+stemsA,null)).status,401,'Stems file must require login');
 for(const forbidden of [
  {stemsFileId:stemsB},{stemsFileId:stemsPending},{stemsFileId:0},
  {stemsFileId:'42'},{stemsFileId:stemsA2,title:'invalid combined mutation'}
 ]){
  const refused=await patchProject(path,forbidden,a);
  assert.equal(refused.status,400,JSON.stringify({forbidden,response:refused.body}));
 }
 assert.equal((await patchProject('pack/'+good.body.id,{stemsFileId:stemsA2},a)).status,400);
 assert.equal((await patchProject(path,{stemsFileId:stemsA2},b)).status,404);
 assert.equal((await meta(a)).body.beat.stems_file_id,null,'Unauthorized PATCH must not change stems');
 const attached=await patchProject(path,{stemsFileId:stemsA2},a);
 assert.equal(attached.status,200,JSON.stringify(attached.body));
 assert.equal(Number((await meta(a)).body.beat.stems_file_id),stemsA2);
 const replacement=await patchProject(path,{stemsFileId:stemsA},a);
 assert.equal(replacement.status,200,JSON.stringify(replacement.body));
 assert.equal(Number((await meta(a)).body.beat.stems_file_id),stemsA);
 assert.equal((await patchProject(path,{stemsFileId:null},a)).status,200);
 assert.equal((await meta(a)).body.beat.stems_file_id,null,'Unlink must persist');
 assert.equal(Number((await meta(a)).body.beat.audio_file_id),audioA2,'Audio reference must remain unchanged');
 assert.equal(await count('SELECT count(*)::int AS n FROM library_files WHERE user_id=$1 AND kind=$2 AND status=$3',[a,'stems','ready']),2,
  'Unlink must not delete original R2 file rows');
 assert.equal(await count('SELECT count(*)::int AS n FROM library_pack_beats WHERE pack_id=$1',[good.body.id]),2,
  'Stems edits must not change pack membership');
 assert.equal(Number((await getFile('beat/'+beatOne.body.id,a)).body.beat.stems_file_id),stemsA,
  'Existing beat and pack shared stems reference must remain unchanged');

 // T068 binds an empty private beat exactly once with independently verified hashes.
 const bindingPath=path+'/stems-binding';
 const binding=(method,data,owner=a)=>projectAction(method,bindingPath,data,owner);
 const firstBinding={audioFileId:String(audioA2),audioSha256:sha('audio-a2.mp3'),
  stemsFileId:String(stemsA),stemsSha256:sha('stems-a.zip')};
 const secondBinding={...firstBinding,stemsFileId:String(stemsA2),stemsSha256:sha('stems-replacement.zip')};
 assert.equal((await binding('GET',undefined,null)).status,401);
 assert.equal((await binding('GET',undefined,b)).status,404);
 assert.equal((await binding('POST',firstBinding,b)).status,404);
 assert.equal((await binding('POST',{...firstBinding,audioSha256:sha('wrong audio')})).status,409);
 assert.equal((await binding('POST',{...firstBinding,audioFileId:String(audioA)})).status,409);
 assert.equal((await binding('POST',{...firstBinding,stemsFileId:String(stemsB),stemsSha256:sha('foreign-stems.zip')})).status,400);
 assert.equal((await binding('POST',{...firstBinding,stemsFileId:String(stemsPending),stemsSha256:sha('pending-stems.zip')})).status,400);
 assert.equal((await binding('POST',{...firstBinding,stemsSha256:sha('wrong ZIP')})).status,400);
 assert.equal((await binding('GET')).body.stemsFileId,null);
 const contenders=await Promise.all([firstBinding,secondBinding].map(item=>binding('POST',item)));
 assert.deepEqual(contenders.map(value=>value.status).sort(),[200,409]);
 const winner=[firstBinding,secondBinding][contenders.findIndex(value=>value.status===200)];
 assert.deepEqual((await binding('GET')).body,{beatId:beatTwo.body.id,...winner});
 assert.equal((await binding('POST',winner)).body.reused,true);
 const rejected=winner===firstBinding?secondBinding:firstBinding;
 assert.equal((await binding('POST',rejected)).status,409);
 assert.equal(await count('SELECT count(*)::int AS n FROM library_beats WHERE user_id=$1 AND audio_file_id=$2',[a,audioA2]),1);
 await db.query("INSERT INTO v2_public_projects(user_id,kind,project_id) VALUES($1,'beat',$2)",[a,beatTwo.body.id]);
 assert.equal((await binding('GET')).status,404);
 assert.equal((await binding('POST',winner)).status,404);

 // Ready-only dedup: reinit a ready stored SHA reuses owner file without URL.
 const existing=await invoke('/api/library/files/init',{
  kind:'audio',name:'ready.mp3',contentType:'audio/mpeg',size:800,sha256:sha('audio-a.mp3')
 },a);
 assert.equal(existing.status,200);
 assert.deepEqual(existing.body,{id:String(audioA),reused:true});
 assert.equal(signed.length,11,'Reused READY asset must never issue a signed PUT');
 // Reorder real membership rows, leave a trashed beat's slot intact, and use
 // the saved sequence in both the owner reload and authorized playback read.
 const audioA3=await ready(a,'audio','audio-reorder-third.mp3');
 const audioA4=await ready(a,'audio','audio-reorder-hidden.mp3');
 const third=await invoke(beatEndpoint,{title:'Third',audioFileId:audioA3},a);
 const hidden=await invoke(beatEndpoint,{title:'Hidden',audioFileId:audioA4},a);
 assert.equal(third.status,201);
 assert.equal(hidden.status,201);
 const initial=[beatOne.body.id,beatTwo.body.id,third.body.id];
 const reordered=[third.body.id,beatOne.body.id,beatTwo.body.id];
 const target=await invoke(packEndpoint,{title:'Order fixture',beatIds:[initial[0],hidden.body.id,...initial.slice(1)]},a);
 assert.equal(target.status,201);
 const packId=target.body.id;
 await db.query('UPDATE library_beats SET deleted_at=now() WHERE id=$1',[hidden.body.id]);
 const orderPath='pack/'+packId+'/order';
 const order={previousBeatIds:initial,beatIds:reordered};
 assert.equal((await patchProject(orderPath,order,null)).status,401);
 assert.equal((await patchProject(orderPath,order,b)).status,404);
 assert.equal((await patchProject(orderPath,{...order,beatIds:[initial[0],initial[0],initial[2]]},a)).status,400);
 assert.equal((await patchProject(orderPath,{...order,beatIds:[initial[0],initial[1],beatOther.body.id]},a)).status,409);
 assert.equal((await patchProject(orderPath,{...order,previousBeatIds:reordered},a)).status,409);
 assert.deepEqual((await readPack(packId,a)).body.beats.map(row=>row.id),initial);
 assert.deepEqual((await patchProject(orderPath,order,a)).body,{beatIds:reordered});
 assert.deepEqual((await patchProject(orderPath,order,a)).body,{beatIds:reordered},'Retry cannot reorder again');
 assert.deepEqual((await readPack(packId,a)).body.beats.map(row=>row.id),reordered);
 const played=await resolvePlayableProject(db,{ownerId:Number(a),viewerId:Number(a),kind:'pack',projectId:packId});
 assert.deepEqual(played?.tracks.map(row=>row.id),reordered);
 assert.equal((await db.query('SELECT position FROM library_pack_beats WHERE pack_id=$1 AND beat_id=$2',[packId,hidden.body.id])).rows[0].position,1);
 // Multi-project writes must be all-or-nothing on real PostgreSQL.
 const batch=(action,projects,extra={},owner=a)=>projectAction('POST','batch',{action,projects,...extra},owner);
 const sources=[{kind:'beat',id:beatOne.body.id},{kind:'pack',id:good.body.id}];
 const beforeFiles=await count('SELECT count(*)::int AS n FROM library_files WHERE user_id=$1',[a]);
 const beforePacks=await count('SELECT count(*)::int AS n FROM library_packs WHERE user_id=$1',[a]);
 assert.equal((await batch('create',sources,{title:'Denied'},b)).status,404);
 assert.equal((await batch('create',[sources[0],{kind:'beat',id:beatOther.body.id}],{title:'Denied'})).status,404);
 assert.equal(await count('SELECT count(*)::int AS n FROM library_packs WHERE user_id=$1',[a]),beforePacks);
 const group=await batch('create',sources,{title:'Batch overlap'});
 assert.equal(group.status,201,JSON.stringify(group.body));
 assert.equal(group.body.track_count,2);
 const groupId=group.body.id;
 assert.deepEqual((await readPack(groupId,a)).body.beats.map(row=>row.id),[beatOne.body.id,beatTwo.body.id]);
 const add=await batch('add',[{kind:'pack',id:good.body.id},{kind:'beat',id:third.body.id}],{targetPackId:groupId});
 assert.equal(add.status,200);assert.equal(add.body.added,1);
 assert.deepEqual((await readPack(groupId,a)).body.beats.map(row=>row.id),initial);
 assert.equal((await batch('publish',[{kind:'pack',id:groupId},{kind:'beat',id:third.body.id}])).status,200);
 assert.equal(await count('SELECT count(*)::int AS n FROM v2_public_projects WHERE user_id=$1 AND project_id=ANY($2::uuid[])',[a,[groupId,third.body.id]]),2);
 assert.equal((await batch('delete',[{kind:'pack',id:groupId},{kind:'beat',id:beatOther.body.id}])).status,404);
 assert.equal((await readPack(groupId,a)).status,200);
 const removed=await batch('delete',[{kind:'pack',id:groupId},{kind:'beat',id:third.body.id}]);
 assert.equal(removed.status,200,JSON.stringify(removed.body));
 assert.deepEqual(removed.body.trashedBeatIds,[third.body.id]);
 assert.equal((await readPack(groupId,a)).status,404);
 assert.equal((await readPack(good.body.id,a)).status,200);
 assert.equal(await count('SELECT count(*)::int AS n FROM v2_public_projects WHERE user_id=$1 AND project_id=ANY($2::uuid[])',[a,[groupId,third.body.id]]),0);
 assert.equal(await count('SELECT count(*)::int AS n FROM library_files WHERE user_id=$1',[a]),beforeFiles);
 // Real PostgreSQL: Home visibility and batch restore preserve ownership and media.
 const one={kind:'beat',id:beatOne.body.id},two={kind:'beat',id:beatTwo.body.id};
 const thirdProject={kind:'beat',id:third.body.id},groupProject={kind:'pack',id:groupId};
 const visibility=async(id)=>(await db.query('SELECT library_visible FROM library_beats WHERE user_id=$1 AND id=$2',[a,id])).rows[0].library_visible;
 assert.equal((await batch('hide-home',[one,two],{},b)).status,404);
 assert.equal((await batch('hide-home',[one,two])).status,200);
 assert.equal(await visibility(one.id),false);assert.equal(await visibility(two.id),false);
 assert.deepEqual((await readPack(good.body.id,a)).body.beats.map(row=>row.id),[one.id,two.id]);
 assert.equal((await readPack(good.body.id,a)).body.beats.find(row=>row.id===one.id).library_visible,false);
 assert.equal((await batch('show-home',[one])).status,200);assert.equal(await visibility(one.id),true);
 const restoreSelection=async(projects,owner=a)=>{
  const req=Readable.from([Buffer.from(JSON.stringify({projects}))]);req.method='POST';req.headers={'content-type':'application/json'};
  const response={status:0,body:null,writeHead(status){this.status=status},end(raw){this.body=JSON.parse(raw)}};
  assert.equal(await handleTrash(req,response,'/api/library/trash/restore',db,async()=>({id:owner}),{storageFactory:()=>{throw Error('Restore must not touch R2')}}),true);
  return response;
 };
 assert.equal((await restoreSelection([thirdProject,groupProject],b)).status,404);
 assert.equal((await restoreSelection([thirdProject,{kind:'pack',id:good.body.id}])).status,404);
 assert.equal((await readPack(groupId,a)).status,404);
 const restored=await restoreSelection([groupProject,thirdProject]);
 assert.equal(restored.status,200,JSON.stringify(restored.body));assert.equal(restored.body.restored,2);
 assert.deepEqual((await readPack(groupId,a)).body.beats.map(row=>row.id),initial);
 assert.equal(await count('SELECT count(*)::int AS n FROM v2_public_projects WHERE user_id=$1 AND project_id=ANY($2::uuid[])',[a,[groupId,third.body.id]]),0);
 assert.equal(await count('SELECT count(*)::int AS n FROM library_files WHERE user_id=$1',[a]),beforeFiles);
 console.log('Home visibility and atomic Trash restore PASS');
 console.log('Batch project transactions, owner checks, deduplication and Trash revocation PASS');
 console.log('Phase 4C + PR57 + pack owner and GET contracts disposable PostgreSQL PASS: concurrent quota locks, READY dedup, per-owner grants, pack membership, stems owner-only attach/replace/unlink persistence, foreign and anonymous access denied; R2 intentionally not used');
}finally{await db.end();}
