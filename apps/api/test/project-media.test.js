import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveAuthorizedMediaFile} from '../dist/project-media.js';

// An isolated, deterministic PG adapter. It evaluates the intended fixture
// relationships and captures the production queries without using R2 or v1.
// SQL execution against PostgreSQL is a separate integration-test gate.
function fixture({
 files=[{id:11,owner:1,kind:'audio',ready:true},{id:12,owner:1,kind:'cover',ready:true},{id:13,owner:1,kind:'stems',ready:true}],
 beats=[{id:'beat-a',owner:1,audio:11,cover:12,stems:13}],
 packs=[],published=[],grants=[],saves=[],shares=[]
}={}){
 const calls=[];
 return {
  calls,
  async query(sql,params){
   calls.push({sql,params});
   if(sql.startsWith('SELECT f.object_key')){
    const [id,owner,kind]=params;
    const f=files.find(x=>x.id===id&&x.owner===owner&&x.kind===kind&&x.ready);
    return {rowCount:f?1:0,rows:f?[{object_key:'users/'+owner+'/assets/'+kind+'/'+id,content_type:kind==='cover'?'image/png':'audio/mpeg',byte_size:2000}]:[]};
   }
   if(sql.startsWith('SELECT 1 FROM (')){
    const [id,owner,kind,viewer,shareHash]=params;
    const linked=[
     ...beats.filter(x=>x.owner===owner&&(kind==='audio'&&x.audio===id||kind==='cover'&&x.cover===id)).map(x=>({kind:'beat',id:x.id})),
     ...packs.filter(x=>x.owner===owner&&kind==='cover'&&x.cover===id).map(x=>({kind:'pack',id:x.id})),
     ...packs.filter(p=>p.owner===owner&&beats.some(b=>
      b.owner===owner&&(p.beatIds||[]).includes(b.id)&&
      (kind==='audio'&&b.audio===id||kind==='cover'&&b.cover===id)
     )).map(x=>({kind:'pack',id:x.id}))
    ];
    const canRead=linked.some(p=>
     published.some(x=>x.owner===owner&&x.kind===p.kind&&x.id===p.id)||
     viewer!==null&&(grants.some(x=>x.owner===owner&&x.viewer===viewer&&x.kind===p.kind&&x.id===p.id)||
      saves.some(x=>x.owner===owner&&x.saver===viewer&&x.kind===p.kind&&x.id===p.id))||
     shareHash!==null&&shares.some(x=>x.owner===owner&&x.hash===shareHash&&x.kind===p.kind&&x.id===p.id)
    );
    return {rowCount:canRead?1:0,rows:canRead?[{'?column?':1}]:[]};
   }
   throw Error('Unexpected SQL query: '+sql.slice(0,60));
  }
 };
}
const read=(pool,kind,fileId,viewerId=null,ownerId=1,shareTokenHash=null)=>
 resolveAuthorizedMediaFile(pool,{ownerId,viewerId,fileId,kind,shareTokenHash});
const packId='e2c0e2e6-2e40-4cdf-a207-1ba6cc66cc2a';
const otherPackId='7a1a1a1a-2e40-4cdf-a207-1ba6cc66cc2b';
const tokenHash='a'.repeat(64);

test('owner reads original audio, cover and stems through one resolver',async()=>{
 const pool=fixture();
 for(const [kind,id] of [['audio',11],['cover',12],['stems',13]]){
  const media=await read(pool,kind,id,1);
  assert.equal(media?.object_key,'users/1/assets/'+kind+'/'+id);
 }
 assert.equal(pool.calls.length,3);
 assert.ok(pool.calls.every(call=>call.sql.includes("f.status='ready'")));
});

test('owner can still read an unattached, ready upload during compatibility migration',async()=>{
 const pool=fixture({files:[{id:44,owner:1,kind:'cover',ready:true}],beats:[]});
 assert.ok(await read(pool,'cover',44,1));
 assert.equal(pool.calls.length,1);
});

test('anonymous visitors may read linked published audio and cover, not private media',async()=>{
 const pool=fixture({published:[{owner:1,kind:'beat',id:'beat-a'}]});
 assert.ok(await read(pool,'audio',11));
 assert.ok(await read(pool,'cover',12));
 assert.equal(pool.calls[1].params[3],null);
 const privatePool=fixture();
 assert.equal(await read(privatePool,'cover',12),null);
});

test('an authorized recipient can read a shared private beat, other visitors cannot',async()=>{
 const pool=fixture({grants:[{owner:1,viewer:2,kind:'beat',id:'beat-a'}]});
 assert.ok(await read(pool,'cover',12,2));
 assert.ok(await read(pool,'audio',11,2));
 assert.equal(await read(pool,'cover',12,3),null);
});

test('a private beat is denied to viewers who neither own, saved, nor received it',async()=>{
 const pool=fixture();
 assert.equal(await read(pool,'audio',11,2),null);
 assert.equal(await read(pool,'cover',12,2),null);
});

test('a saved project retains personal audio and cover access after Unpublish',async()=>{
 const pool=fixture({saves:[{owner:1,saver:2,kind:'beat',id:'beat-a'}]});
 assert.ok(await read(pool,'audio',11,2));
 assert.ok(await read(pool,'cover',12,2));
 assert.equal(await read(pool,'audio',11,3),null,'A third party cannot borrow the saver permission');
 assert.equal(await read(pool,'cover',12,3),null);
 assert.equal(await read(pool,'audio',11),null,'Anonymous visitors are denied');
 assert.equal(await read(pool,'stems',13,2),null,'Saved relation never grants stems');
 const authorization=pool.calls.find(c=>c.sql.startsWith('SELECT 1 FROM (')).sql;
 assert.match(authorization,/v2_public_saves saved/);
 assert.match(authorization,/saved\.owner_id=\$2 AND saved\.user_id=\$4/);
 assert.match(authorization,/saved\.kind=project\.kind AND saved\.project_id=project\.project_id/);
});

test('Unsave removes the saver’s retained permission unless another grant remains',async()=>{
 const before=fixture({saves:[{owner:1,saver:2,kind:'beat',id:'beat-a'}]});
 assert.ok(await read(before,'audio',11,2));
 const after=fixture();
 assert.equal(await read(after,'audio',11,2),null);
});

test('stems remain owner-only pending explicit product policy, even for published/shared beats',async()=>{
 const pool=fixture({published:[{owner:1,kind:'beat',id:'beat-a'}],grants:[{owner:1,viewer:2,kind:'beat',id:'beat-a'}]});
 assert.equal(await read(pool,'stems',13,2),null);
 assert.equal(await read(pool,'stems',13),null);
 assert.ok(await read(pool,'stems',13,1));
 assert.equal(pool.calls.filter(c=>c.sql.startsWith('SELECT 1 FROM (')).length,0);
});

test('published pack cover is permitted, but an unrelated cover is not',async()=>{
 const pool=fixture({
  files:[{id:20,owner:1,kind:'cover',ready:true},{id:21,owner:1,kind:'cover',ready:true}],
  beats:[],
  packs:[{id:'pack-a',owner:1,cover:20}],
  published:[{owner:1,kind:'pack',id:'pack-a'}]
 });
 assert.ok(await read(pool,'cover',20));
 assert.equal(await read(pool,'cover',21),null);
});

test('a published pack grants playback and cover of member beats without publishing those beats',async()=>{
 const pool=fixture({
  packs:[{id:'pack-a',owner:1,cover:20,beatIds:['beat-a']}],
  published:[{owner:1,kind:'pack',id:'pack-a'}]
 });
 assert.ok(await read(pool,'audio',11));
 assert.ok(await read(pool,'cover',12));
 assert.equal(await read(pool,'stems',13),null);
 assert.ok(pool.calls.some(c=>c.sql.includes('JOIN library_pack_beats pb')));
});

test('a private pack share grants only authorized recipients its member media',async()=>{
 const pool=fixture({
  packs:[{id:'pack-a',owner:1,beatIds:['beat-a']}],
  grants:[{owner:1,viewer:2,kind:'pack',id:'pack-a'}]
 });
 assert.ok(await read(pool,'audio',11,2));
 assert.ok(await read(pool,'cover',12,2));
 assert.equal(await read(pool,'audio',11,3),null);
});

test('a shared pack token grants its member audio and covers to a guest, never stems or another pack',async()=>{
 const pool=fixture({
  files:[{id:11,owner:1,kind:'audio',ready:true},{id:12,owner:1,kind:'cover',ready:true},{id:13,owner:1,kind:'stems',ready:true},
   {id:31,owner:1,kind:'cover',ready:true}],
  packs:[{id:packId,owner:1,cover:31,beatIds:['beat-a']},{id:otherPackId,owner:1,cover:31,beatIds:[]}],
  shares:[{owner:1,kind:'pack',id:packId,hash:tokenHash}]
 });
 assert.ok(await read(pool,'audio',11,null,1,tokenHash));
 assert.ok(await read(pool,'cover',12,null,1,tokenHash));
 assert.ok(await read(pool,'cover',31,null,1,tokenHash));
 assert.equal(await read(pool,'stems',13,null,1,tokenHash),null,'Share token never grants stems');
 assert.equal(await read(pool,'audio',11,null,1,'b'.repeat(64)),null,'Another token is not a credential');
 assert.match(pool.calls[1].sql,/v2_project_share_links link/);
 assert.match(pool.calls[1].sql,/link\.token_hash=\$5/);
 assert.equal(pool.calls[1].params[4],tokenHash);
});

test('owner, file type, missing file and readiness are checked before access grants',async()=>{
 const pool=fixture({files:[{id:12,owner:1,kind:'cover',ready:false}]});
 assert.equal(await read(pool,'cover',12,1),null);
 assert.equal(await read(pool,'audio',12,1),null);
 assert.equal(await read(pool,'cover',12,1,2),null);
 assert.equal(pool.calls.length,3);
});

test('invalid identifiers and unknown file kinds never reach the database',async()=>{
 const pool=fixture();
 assert.equal(await read(pool,'cover','1 OR 1=1',1),null);
 assert.equal(await read(pool,'cover',-1,1),null);
 assert.equal(await read(pool,'video',12,1),null);
 assert.equal(await read(pool,'cover',12,1,'not-an-id'),null);
 assert.equal(pool.calls.length,0);
});

test('authorization SQL binds published, granted and personal saved access to original projects',async()=>{
 const pool=fixture({published:[{owner:1,kind:'beat',id:'beat-a'}]});
 await read(pool,'cover',12,2);
 const authSql=pool.calls[1].sql;
 for(const name of ['library_beats','library_packs','v2_public_projects','v2_project_access','project_id','cover_file_id','audio_file_id']){
  assert.ok(authSql.includes(name),'missing authorization condition: '+name);
 }
 assert.match(authSql,/v2_public_saves saved/);
 assert.match(authSql,/saved\.user_id=\$4/);
 assert.deepEqual(pool.calls[1].params,[12,1,'cover',2,null]);
});

test('malformed viewer identifiers never confer owner, saved or share access to private media',async()=>{
 const pool=fixture();
 for(const viewerId of ['01','1.0','1 OR 1=1','',0,-1,1.5]){
  assert.equal(await resolveAuthorizedMediaFile(pool,{
   ownerId:1,viewerId,fileId:11,kind:'audio'
  }),null);
 }
 const accessChecks=pool.calls.filter(c=>c.sql.startsWith('SELECT 1 FROM ('));
 assert.equal(accessChecks.length,7);
 assert.ok(accessChecks.every(c=>c.params[3]===null));
});

test('malformed ready media database metadata fails closed before providing R2 keys',async()=>{
 const cases=[
  {object_key:null,content_type:'audio/mpeg',byte_size:100},
  {object_key:'users/1/assets/audio/x',content_type:12,byte_size:100},
  {object_key:'users/1/assets/audio/x',content_type:'audio/mpeg',byte_size:'nan'},
  {object_key:'users/1/assets/audio/x',content_type:'audio/mpeg',byte_size:-1}
 ];
 for(const row of cases){
  const db={async query(sql){assert.match(sql,/f.status='ready'/);return {rowCount:1,rows:[row]};}};
  await assert.rejects(()=>read(db,'audio',11,1),/Invalid ready media metadata/);
 }
});
