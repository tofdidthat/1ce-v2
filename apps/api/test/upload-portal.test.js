// T123: upload portal per folder. In-memory database only; no PostgreSQL, R2 or users.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {handleUploadPortal,portalClientIpV2,portalLimitsV2} from '../dist/upload-portal.js';
import {handleProjectSharing} from '../dist/project-sharing.js';
import {t123SchemaStatements} from '../dist/t123-schema.js';

const OWNER=7,OTHER=11,MB=1024*1024,GIB=1024*MB;
const FOLDER='f0f0f0f0-1111-4222-8333-444455556666';
const sha=value=>createHash('sha256').update(value).digest('hex');
const hex=char=>char.repeat(64);

function portalDb({active=true,fileMb=150,submissionMb=500,quota=10*GIB,reserved=0}={}){
 const s={folders:[{id:FOLDER,user_id:OWNER,title:'Demos'}],portals:[],links:[],submissions:[],subFiles:[],
  files:[],beats:[],packs:[],packBeats:[],folderItems:[],events:[],rate:new Map(),quota,reserved,nextFile:500};
 if(active!==null)s.portals.push({folder_id:FOLDER,owner_id:OWNER,active,max_file_mb:fileMb,max_submission_mb:submissionMb});
 const rows=list=>({rows:list,rowCount:list.length});
 const sub=id=>s.submissions.find(x=>x.id===id);
 const db={state:s,calls:[],
  async query(sql,a=[]){
   db.calls.push({sql,args:a});
   const q=sql.replace(/\s+/g,' ').trim();
   if(/^(BEGIN|COMMIT|ROLLBACK|SELECT pg_advisory_xact_lock|CREATE )/.test(q))return rows([]);
   if(q.startsWith('INSERT INTO v2_api_rate_limits')){const key=a[0]+':'+a[1];const hits=(s.rate.get(key)||0)+1;s.rate.set(key,hits);return rows([{hits}]);}
   if(q.startsWith('SELECT p.folder_id,p.owner_id,p.max_file_mb')){
    const link=s.links.find(l=>l.token_hash===a[0]);const p=link&&s.portals.find(x=>x.folder_id===link.folder_id&&x.active);
    const f=p&&s.folders.find(x=>x.id===p.folder_id&&x.user_id===p.owner_id);
    return rows(f?[{folder_id:p.folder_id,owner_id:p.owner_id,max_file_mb:p.max_file_mb,max_submission_mb:p.max_submission_mb,title:f.title}]:[]);
   }
   if(q.startsWith('SELECT username,name FROM account_users'))return rows([{username:'owner',name:'Owner'}]);
   if(q.startsWith('SELECT COALESCE(sum(byte_size)'))return rows([{reserved:String(s.reserved)}]);
   if(q.startsWith('SELECT storage_limit_bytes'))return rows([{storage_limit_bytes:s.quota}]);
   if(q.startsWith('SELECT count(*) FILTER (WHERE status=\'pending\''))return rows([{pending_count:s.files.filter(f=>f.status==='pending').length,reserved_bytes:String(s.reserved)}]);
   if(q.startsWith('INSERT INTO v2_portal_submissions')){
    s.submissions.push({id:a[0],folder_id:a[1],owner_id:a[2],ticket_hash:a[3],sender_name:a[4],sender_email:a[5],title:a[6],declared_files:a[7],declared_bytes:a[8],kind:null,project_id:null,status:'open'});
    return rows([]);
   }
   if(q.startsWith('SELECT id,title,declared_files')){
    const x=s.submissions.find(x=>x.id===a[0]&&x.owner_id===a[1]&&x.ticket_hash===a[2]&&x.folder_id===a[4]);
    return rows(x?[{...x,fresh:true}]:[]);
   }
   if(q.startsWith('SELECT count(*)::int AS files')){
    const mine=s.subFiles.filter(f=>f.submission_id===a[0]);
    return rows([{files:mine.length,bytes:String(mine.reduce((t,f)=>t+f.byte_size,0)),taken:mine.some(f=>f.position===a[1])}]);
   }
   if(q.startsWith('SELECT count(*)::int AS total FROM v2_portal_submission_files sf JOIN library_files'))
    return rows([{total:s.subFiles.filter(sf=>s.files.find(f=>f.id===Number(sf.file_id)&&f.status==='pending')).length}]);
   if(q.startsWith("SELECT id FROM library_files WHERE user_id=$1 AND kind=$2 AND sha256=$3 AND status='ready'"))
    return rows(s.files.filter(f=>f.user_id===a[0]&&f.kind===a[1]&&f.sha256===a[2]&&f.status==='ready').map(f=>({id:f.id})));
   if(q.startsWith('INSERT INTO library_files')){
    const id=s.nextFile++;s.files.push({id,user_id:a[0],kind:a[1],object_key:a[2],original_name:a[3],content_type:a[4],byte_size:a[5],status:'pending',sha256:a[6]});
    return rows([{id}]);
   }
   if(q.startsWith('INSERT INTO v2_portal_submission_files')){
    if(s.subFiles.some(f=>f.submission_id===a[0]&&(String(f.file_id)===String(a[1])||f.position===a[2])))return rows([]);
    s.subFiles.push({submission_id:a[0],file_id:String(a[1]),position:a[2],title:a[3],byte_size:a[4],beat_id:null,outcome:null});
    return rows([{file_id:a[1]}]);
   }
   if(q.startsWith('SELECT position,title,byte_size FROM v2_portal_submission_files'))
    return rows(s.subFiles.filter(f=>f.submission_id===a[0]&&f.file_id===String(a[1])));
   if(q.startsWith('SELECT id,kind,sha256,object_key,content_type,byte_size,status FROM library_files'))
    return rows(s.files.filter(f=>String(f.id)===String(a[0])&&f.user_id===a[1]));
   if(q.startsWith('SELECT beat_id,outcome FROM v2_portal_submission_files'))
    return rows(s.subFiles.filter(f=>f.submission_id===a[0]&&f.file_id===String(a[1])));
   if(q.startsWith("SELECT 1 FROM library_files WHERE id=$1 AND user_id=$2 AND kind='audio' AND status='ready'"))
    return rows(s.files.filter(f=>String(f.id)===String(a[0])&&f.user_id===a[1]&&f.status==='ready'));
   if(q.startsWith('SELECT 1 FROM library_packs WHERE id=$1'))return rows(s.packs.filter(p=>p.id===a[0]&&!p.deleted_at));
   if(q.startsWith('SELECT 1 FROM library_beats WHERE id=$1'))return rows(s.beats.filter(b=>b.id===a[0]&&!b.deleted_at));
   if(q.startsWith('SELECT id,deleted_at FROM library_beats WHERE user_id=$1 AND audio_file_id=$2'))
    return rows(s.beats.filter(b=>b.user_id===a[0]&&String(b.audio_file_id)===String(a[1])));
   if(q.startsWith('INSERT INTO library_beats')){s.beats.push({id:a[0],user_id:a[1],title:a[2],audio_file_id:a[3],library_visible:a[4]});return rows([]);}
   if(q.startsWith('INSERT INTO library_packs')){s.packs.push({id:a[0],user_id:a[1],title:a[2]});return rows([]);}
   if(q.startsWith('INSERT INTO library_pack_beats')){s.packBeats.push({pack_id:a[0],beat_id:a[1],position:a[2]});return rows([]);}
   if(q.startsWith('UPDATE v2_portal_submissions SET kind')){Object.assign(sub(a[0]),{kind:a[1],project_id:a[2]});return rows([]);}
   if(q.startsWith('SELECT 1 FROM library_folders WHERE id=$1 AND user_id=$2')||q.startsWith('SELECT id FROM library_folders WHERE id=$1 AND user_id=$2'))
    return rows(s.folders.filter(f=>f.id===a[0]&&f.user_id===a[1]).map(f=>({id:f.id})));
   if(q.startsWith('INSERT INTO library_folder_items')){s.folderItems.push({folder_id:a[0],user_id:a[1],kind:a[2],project_id:a[3]});return rows([]);}
   if(q.startsWith('INSERT INTO v2_share_events')){s.events.push({owner_id:a[0],kind:a[1],project_id:a[2],event:'upload'});return rows([]);}
   if(q.startsWith('UPDATE v2_portal_submission_files SET beat_id')){
    const f=s.subFiles.find(f=>f.submission_id===a[0]&&f.file_id===String(a[1]));Object.assign(f,{beat_id:a[2],outcome:a[3]});return rows([]);
   }
   if(q.startsWith('SELECT count(*) FILTER (WHERE outcome')){
    const mine=s.subFiles.filter(f=>f.submission_id===a[0]);
    return rows([{added:mine.filter(f=>f.outcome==='added').length,duplicates:mine.filter(f=>f.outcome==='duplicate').length}]);
   }
   if(q.startsWith("UPDATE v2_portal_submissions SET status='done'")){sub(a[0]).status='done';return rows([]);}
   // Owner routes
   if(q.startsWith('SELECT active,max_file_mb,max_submission_mb,(SELECT count(*)'))
    return rows(s.portals.filter(p=>p.folder_id===a[0]&&p.owner_id===a[1]).map(p=>({...p,links:s.links.filter(l=>l.folder_id===p.folder_id).length})));
   if(q.startsWith('SELECT s.id,s.sender_name'))return rows(s.submissions.filter(x=>x.owner_id===a[0]&&x.folder_id===a[1]&&x.project_id).map(x=>({...x,files:1})));
   if(q.startsWith('SELECT active,max_file_mb,max_submission_mb FROM v2_folder_portals'))return rows(s.portals.filter(p=>p.folder_id===a[0]&&p.owner_id===a[1]));
   if(q.startsWith('INSERT INTO v2_folder_portals')){
    const current=s.portals.find(p=>p.folder_id===a[0]);
    if(!current)s.portals.push({folder_id:a[0],owner_id:a[1],active:a.length===5?a[2]:true,max_file_mb:a.length===5?a[3]:a[2],max_submission_mb:a.length===5?a[4]:a[3]});
    else if(q.includes('DO UPDATE')&&current.owner_id===a[1])Object.assign(current,{active:a[2],max_file_mb:a[3],max_submission_mb:a[4]});
    return rows([]);
   }
   if(q.startsWith('DELETE FROM v2_folder_portal_links WHERE folder_id=$1 AND owner_id=$2 AND token_hash IN')){
    const mine=s.links.filter(l=>l.folder_id===a[0]&&l.owner_id===a[1]).reverse().slice(a[2]);
    s.links=s.links.filter(l=>!mine.includes(l));return rows([]);
   }
   if(q.startsWith('INSERT INTO v2_folder_portal_links')){s.links.push({token_hash:a[0],folder_id:a[1],owner_id:a[2]});return rows([]);}
   if(q.startsWith('DELETE FROM v2_folder_portal_links')){const before=s.links.length;s.links=s.links.filter(l=>!(l.folder_id===a[0]&&l.owner_id===a[1]));return {rows:[],rowCount:before-s.links.length};}
   throw Error('Unexpected SQL in test: '+q.slice(0,120));
  },
  async connect(){return {query:(sql,args)=>db.query(sql,args),release(){}};}
 };
 return db;
}
const signUrl=async()=>'https://acct.r2.cloudflarestorage.com/bucket/staging?sig=1';
async function call(db,path,{method='GET',viewer=null,body,ip='203.0.113.5'}={}){
 const req=Readable.from(body===undefined?[]:[JSON.stringify(body)]);
 req.method=method;req.headers={'x-forwarded-for':ip};req.url=path;
 const res={status:0,chunks:[],writeHead(status){this.status=status;},end(chunk){if(chunk)this.chunks.push(Buffer.from(chunk));}};
 const handled=await handleUploadPortal(req,res,path,db,async()=>viewer===null?null:{id:viewer},{storageFactory:()=>({s3:{async send(){throw Error('R2 must not be reached in this test');}},bucket:'unit'}),signUrl});
 let json=null;try{json=JSON.parse(Buffer.concat(res.chunks).toString('utf8'));}catch{}
 return {handled,status:res.status,body:json};
}
async function openPortal(db){
 const link=await call(db,'/api/library/folders/'+FOLDER+'/portal/links',{method:'POST',viewer:OWNER});
 assert.equal(link.status,201);
 return '/api/public/portal/'+link.body.token;
}
const mp3=(name,size)=>({name,size});
async function startSubmission(db,base,files,extra={}){
 return call(db,base+'/submissions',{method:'POST',body:{name:'Ana Lima',email:'ana@example.com',files,...extra},...extra.options});
}

test('migration 028 equals the schema module and every statement is idempotent',async()=>{
 const raw=await readFile(new URL('../../../history/database/028_t123_upload_portals.sql',import.meta.url),'utf8');
 const normalize=statement=>statement.replace(/\s+/g,' ').replace(/\s*([(),])\s*/g,'$1').trim();
 const fromFile=raw.split('\n').filter(line=>!line.trim().startsWith('--')).join('\n')
  .split(';').map(normalize).filter(statement=>statement&&!/^(BEGIN|COMMIT|SET LOCAL)/.test(statement));
 assert.deepEqual(t123SchemaStatements.map(normalize),fromFile);
 assert.ok(fromFile.every(statement=>/IF NOT EXISTS/.test(statement)));
});

test('only the folder owner manages the portal; off or reset links stop senders',async()=>{
 const db=portalDb({active:null});
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal')).status,401);
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal',{viewer:OTHER})).status,404);
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal/links',{method:'POST',viewer:OTHER})).status,404);
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal',{method:'PATCH',viewer:OTHER,body:{active:false}})).status,404);
 assert.equal(db.state.links.length,0);
 const base=await openPortal(db);
 const open=await call(db,base);
 assert.equal(open.status,200);
 assert.equal(open.body.folder.title,'Demos');
 assert.deepEqual(open.body.limits.types,['mp3','wav','zip']);
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal',{method:'PATCH',viewer:OWNER,body:{active:false}})).status,200);
 assert.equal((await call(db,base)).status,404,'portal off');
 assert.equal((await startSubmission(db,base,[mp3('a.mp3',MB)])).status,404,'portal off refuses sends');
 assert.equal(db.state.submissions.length,0);
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal',{method:'PATCH',viewer:OWNER,body:{active:true}})).status,200);
 assert.equal((await call(db,base)).status,200);
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal',{method:'PATCH',viewer:OWNER,body:{maxFileMb:200}})).status,400,'above the 150 MB file cap');
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal',{method:'PATCH',viewer:OWNER,body:{maxFileMb:100,maxSubmissionMb:50}})).status,400,'per send below per file');
 assert.equal((await call(db,'/api/library/folders/'+FOLDER+'/portal/links',{method:'DELETE',viewer:OWNER})).status,200);
 assert.equal((await call(db,base)).status,404,'reset links');
 assert.equal((await call(db,'/api/public/portal/short')).status,404);
});

test('senders can send only MP3/WAV, within the per-file and per-send limits',async()=>{
 const db=portalDb({fileMb:10,submissionMb:25});
 const base=await openPortal(db);
 const refuse=async(files,status,extra)=>assert.equal((await startSubmission(db,base,files,extra)).status,status,JSON.stringify(files).slice(0,80));
 await refuse([mp3('setup.exe',MB)],415);
 await refuse([mp3('beats.zip',MB)],415);
 await refuse([mp3('cover.png',MB)],415);
 await refuse([mp3('big.wav',11*MB)],413);
 await refuse([mp3('a.mp3',9*MB),mp3('b.mp3',9*MB),mp3('c.mp3',9*MB)],413);
 await refuse(Array.from({length:51},(_,i)=>mp3(i+'.mp3',1000)),400);
 await refuse([mp3('a.mp3',MB)],400,{name:'  '});
 await refuse([mp3('a.mp3',MB)],400,{email:'not-an-email'});
 assert.equal(db.state.submissions.length,0);
 const started=await startSubmission(db,base,[mp3('a.mp3',8*MB),mp3('b.wav',8*MB)],{email:''});
 assert.equal(started.status,201);
 assert.equal(db.state.submissions[0].sender_email,null);
 assert.notEqual(db.state.submissions[0].ticket_hash,started.body.ticket,'only the ticket hash is stored');
 const files=base+'/submissions/'+started.body.id+'/files';
 const send=(body)=>call(db,files,{method:'POST',body:{ticket:started.body.ticket,sha256:hex('a'),...body}});
 assert.equal((await send({name:'a.mp3',contentType:'audio/wav',size:MB,position:0})).status,415,'MIME must match the extension');
 assert.equal((await send({name:'a.zip',contentType:'application/zip',size:MB,position:0})).status,415);
 assert.equal((await send({name:'a.mp3',contentType:'audio/mpeg',size:11*MB,position:0})).status,413);
 assert.equal((await send({name:'a.mp3',contentType:'audio/mpeg',size:MB,position:2})).status,400,'only the declared files');
 const first=await send({name:'a.mp3',contentType:'audio/mpeg',size:9*MB,position:0});
 assert.equal(first.status,200);
 assert.match(first.body.uploadUrl,/r2\.cloudflarestorage\.com/);
 const pending=db.state.files[0];
 assert.equal(pending.user_id,OWNER,'stored in the owner account');
 assert.match(pending.object_key,new RegExp('^staging/users/'+OWNER+'/assets/audio/'));
 assert.equal((await send({name:'b.wav',contentType:'audio/wav',size:9*MB,position:1,sha256:hex('b')})).status,413,'more than declared for this send');
 assert.equal((await call(db,files,{method:'POST',body:{ticket:'x'.repeat(43),name:'b.wav',contentType:'audio/wav',size:MB,position:1,sha256:hex('b')}})).status,404,'wrong ticket');
});

test('rate limits apply per link token and per client IP (last proxy hop)',async()=>{
 const db=portalDb();
 const base=await openPortal(db);
 const one=[mp3('a.mp3',MB)];
 for(let i=0;i<portalLimitsV2.ipSubmissions;i++)assert.equal((await startSubmission(db,base,one,{options:{ip:'198.51.100.7'}})).status,201);
 assert.equal((await startSubmission(db,base,one,{options:{ip:'198.51.100.7'}})).status,429,'per IP');
 assert.equal((await startSubmission(db,base,one,{options:{ip:'10.0.0.1, 198.51.100.7'}})).status,429,'a spoofed first hop does not reset the limit');
 assert.equal((await startSubmission(db,base,one,{options:{ip:'198.51.100.8'}})).status,201,'another IP still sends');
 // Fresh IPs every time: only the per-token budget can stop them.
 let status=201,ip=20;
 while(status===201&&ip<200)status=(await startSubmission(db,base,one,{options:{ip:'192.0.2.'+(ip++)}})).status;
 assert.equal(status,429,'per token');
 assert.ok(db.state.submissions.length<=portalLimitsV2.tokenSubmissions);
 assert.equal(portalClientIpV2({headers:{'x-forwarded-for':'2001:db8:1:2:3:4:5:6'}}),'2001:db8:1:2::/64');
 assert.equal(portalClientIpV2({headers:{'x-forwarded-for':'2001:db8::9'}}),'2001:db8:0:0::/64');
 assert.equal(portalClientIpV2({headers:{},socket:{remoteAddress:'::ffff:203.0.113.9'}}),'203.0.113.9');
});

test('a full owner quota refuses the send before anything is stored',async()=>{
 const db=portalDb({quota:GIB,reserved:GIB-MB});
 const base=await openPortal(db);
 const denied=await startSubmission(db,base,[mp3('a.mp3',2*MB)]);
 assert.equal(denied.status,507);
 assert.doesNotMatch(denied.body.error,/\d/,'does not reveal the owner storage numbers');
 assert.equal(db.state.submissions.length,0);
 // Quota filled while the send runs: the file reservation is refused too.
 db.state.reserved=0;
 const started=await startSubmission(db,base,[mp3('a.mp3',2*MB)]);
 assert.equal(started.status,201);
 db.state.reserved=GIB-MB;
 const file=await call(db,base+'/submissions/'+started.body.id+'/files',{method:'POST',body:{ticket:started.body.ticket,name:'a.mp3',contentType:'audio/mpeg',size:2*MB,position:0,sha256:hex('c')}});
 assert.equal(file.status,507);
 assert.equal(db.state.files.length,0);
});

test('senders share a few pending slots so the owner can still upload',async()=>{
 const db=portalDb();
 const base=await openPortal(db);
 const started=await startSubmission(db,base,Array.from({length:6},(_,i)=>mp3(i+'.mp3',MB)));
 const send=i=>call(db,base+'/submissions/'+started.body.id+'/files',{method:'POST',body:{ticket:started.body.ticket,name:i+'.mp3',contentType:'audio/mpeg',size:MB,position:i,sha256:hex(String(i))}});
 for(let i=0;i<portalLimitsV2.maxPendingPerOwner;i++)assert.equal((await send(i)).status,200);
 assert.equal((await send(5)).status,429);
});

async function sendReady(db,base,files,{existingBeat=false}={}){
 // Audio identical to a verified file resolves to it (no PUT); completion then attaches it.
 for(const [index,file] of files.entries())db.state.files.push({id:900+index,user_id:OWNER,kind:'audio',sha256:hex(String(index+1)),status:'ready',byte_size:file.size,object_key:'users/7/assets/audio/verified/x.mp3',content_type:'audio/mpeg'});
 if(existingBeat)db.state.beats.push({id:'b0b0b0b0-1111-4222-8333-444455556666',user_id:OWNER,title:'Mine',audio_file_id:900,library_visible:true});
 const started=await startSubmission(db,base,files);
 assert.equal(started.status,201);
 const out=[];
 for(const [index,file] of files.entries()){
  const init=await call(db,base+'/submissions/'+started.body.id+'/files',{method:'POST',body:{ticket:started.body.ticket,name:file.name,contentType:/wav$/.test(file.name)?'audio/wav':'audio/mpeg',size:file.size,position:index,sha256:hex(String(index+1))}});
  assert.equal(init.status,200);assert.equal(init.body.reused,true);
  const done=await call(db,base+'/submissions/'+started.body.id+'/files/'+init.body.fileId+'/complete',{method:'POST',body:{ticket:started.body.ticket}});
  assert.equal(done.status,200);out.push(done.body);
 }
 const finish=await call(db,base+'/submissions/'+started.body.id+'/finish',{method:'POST',body:{ticket:started.body.ticket}});
 return {started,out,finish};
}

test('one file becomes a beat in the folder, submitted by the sender, with one notification',async()=>{
 const db=portalDb();
 const base=await openPortal(db);
 const {started,out,finish}=await sendReady(db,base,[mp3('Night_drive.mp3',MB)]);
 assert.equal(out[0].outcome,'added');
 assert.equal(db.state.beats.length,1);
 assert.equal(db.state.beats[0].title,'Night drive');
 assert.equal(db.state.beats[0].library_visible,true);
 assert.deepEqual(db.state.folderItems,[{folder_id:FOLDER,user_id:OWNER,kind:'beat',project_id:db.state.beats[0].id}]);
 assert.equal(db.state.events.length,1);
 assert.equal(db.state.submissions[0].project_id,db.state.beats[0].id,'"Submitted by" reads this row');
 assert.equal(finish.body.added,1);
 assert.equal(db.state.submissions[0].status,'done');
 const closed=await call(db,base+'/submissions/'+started.body.id+'/files',{method:'POST',body:{ticket:started.body.ticket,name:'b.mp3',contentType:'audio/mpeg',size:MB,position:0,sha256:hex('z')}});
 assert.equal(closed.status,410,'a finished send takes no more files');
});

test('several files become one pack with hidden tracks; owner audio is never relabeled',async()=>{
 const db=portalDb();
 const base=await openPortal(db);
 const {out,finish}=await sendReady(db,base,[mp3('one.mp3',MB),mp3('two.wav',MB),mp3('three.mp3',MB)],{existingBeat:true});
 assert.deepEqual(out.map(x=>x.outcome),['duplicate','added','added']);
 assert.equal(db.state.packs.length,1);
 assert.equal(db.state.packs[0].title,'Files from Ana Lima');
 assert.equal(db.state.beats.length,3,'the owner beat is reused, two are new');
 assert.equal(db.state.beats.find(b=>b.title==='Mine').library_visible,true,'owner beat unchanged');
 assert.ok(db.state.beats.filter(b=>b.title!=='Mine').every(b=>b.library_visible===false));
 assert.deepEqual(db.state.packBeats.map(x=>x.position),[0,1,2]);
 assert.equal(db.state.folderItems.length,1);
 assert.equal(db.state.folderItems[0].kind,'pack');
 assert.equal(db.state.events.length,1);
 assert.equal(finish.body.added,2);assert.equal(finish.body.duplicates,1);
});

test('a single file the owner already has adds nothing and notifies nobody',async()=>{
 const db=portalDb();
 const base=await openPortal(db);
 const {out,finish}=await sendReady(db,base,[mp3('one.mp3',MB)],{existingBeat:true});
 assert.equal(out[0].outcome,'duplicate');
 assert.equal(db.state.beats.length,1);
 assert.equal(db.state.folderItems.length,0);
 assert.equal(db.state.events.length,0);
 assert.equal(finish.body.item,null);
});

test('the bell and Activity show the sender name for portal uploads',async()=>{
 const rows=[{id:1,event:'upload',kind:'beat',project_id:'b1',beat_id:null,seconds:null,duration:null,created_at:'2026-12-05T10:00:00Z',viewer_username:null,viewer_name:null,project_title:'Night drive',beat_title:null,sender_name:'Ana Lima'}];
 const db={async query(sql){if(sql.includes('FROM v2_share_events e'))return {rows,rowCount:1};return {rows:[],rowCount:0};},async connect(){return {query:this.query,release(){}};}};
 const req=Readable.from([]);req.method='GET';req.headers={};req.url='/api/notifications';
 const res={status:0,chunks:[],writeHead(status){this.status=status;},end(chunk){if(chunk)this.chunks.push(Buffer.from(chunk));}};
 await handleProjectSharing(req,res,'/api/notifications',db,async()=>({id:OWNER}));
 const body=JSON.parse(Buffer.concat(res.chunks).toString('utf8'));
 assert.equal(res.status,200);
 assert.deepEqual(body.items[0].viewer,{username:null,name:'Ana Lima'});
 assert.equal(body.items[0].event,'upload');
});
