import test from 'node:test';
import assert from 'node:assert/strict';
import {resolvePlayableProject} from '../dist/project-media.js';

const beatId='bbf80bde-7b6a-4b18-8b1f-4e52eb98f776';
const extraBeatId='aa01aa01-7b6a-4b18-8b1f-4e52eb98f776';
const packId='e2c0e2e6-2e40-4cdf-a207-1ba6cc66cc2a';
const tokenHash='a'.repeat(64);
function fixture({published=[],grants=[],saves=[],shares=[],ready=true,cover=12,stems=13}={}){
 const calls=[];
 const beats=[
  {id:beatId,title:'Original beat',user_id:1,owner_id:1,audio_file_id:11,cover_file_id:cover,stems_file_id:stems},
  {id:extraBeatId,title:'Original second beat',user_id:1,owner_id:1,audio_file_id:21,cover_file_id:null,stems_file_id:null}
 ];
 const packs=[{id:packId,title:'Original pack',user_id:1,owner_id:1,cover_file_id:30,beatIds:[beatId,extraBeatId]}];
 function allowed(kind,id,viewer,shareHash=null){
  return viewer===1||published.some(p=>p.kind===kind&&p.id===id)||
   (viewer!=null&&(grants.some(g=>g.kind===kind&&g.id===id&&g.viewer===viewer)||
      saves.some(s=>s.kind===kind&&s.id===id&&s.saver===viewer)))||
   (shareHash!==null&&shares.some(s=>s.kind===kind&&s.id===id&&s.hash===shareHash));
 }
 return {calls,async query(sql,args){
  calls.push({sql,args});
  if(sql.includes('FROM library_beats b')&&sql.includes('JOIN library_files file')){
   const [owner,id,viewer,share]=args;
   const beat=beats.find(b=>b.id===id&&b.user_id===owner);
   const match=ready&&beat&&allowed('beat',id,viewer,share??null);
   return {rowCount:match?1:0,rows:match?[{...beat,stems_file_id:viewer===owner?beat.stems_file_id:null}]:[]};
  }
  if(sql.includes('FROM library_packs p')&&sql.includes('WHERE p.user_id=')){
   const [owner,id,viewer,share]=args;
   const pack=packs.find(p=>p.id===id&&p.user_id===owner&&allowed('pack',id,viewer,share??null));
   return {rowCount:pack?1:0,rows:pack?[pack]:[]};
  }
  if(sql.includes('FROM library_pack_beats pb')){
   const [id,owner,viewer]=args;
   const pack=packs.find(p=>p.id===id&&p.user_id===owner);
   const rows=ready&&pack?pack.beatIds.map(memberId=>beats.find(b=>b.id===memberId))
    .filter(Boolean).map(b=>({...b,stems_file_id:viewer===owner?b.stems_file_id:null})):[];
   return {rowCount:rows.length,rows};
  }
  throw Error('Unexpected SQL '+sql.slice(0,100));
 }};
}
const resolve=(pool,kind,projectId,viewerId=null)=>resolvePlayableProject(pool,{ownerId:1,viewerId,kind,projectId});

test('owner and published visitors resolve one canonical playable beat',async()=>{
 const pool=fixture({published:[{kind:'beat',id:beatId}]});
 const project=await resolve(pool,'beat',beatId);
 assert.equal(project.owner_id,1);
 assert.equal(project.id,beatId);
 assert.equal(project.kind,'beat');
 assert.deepEqual(project.tracks.map(t=>t.id),[beatId]);
 assert.equal(project.tracks[0].audio_file_id,11);
 assert.equal(project.tracks[0].stems_file_id,null);
 assert.ok(!JSON.stringify(project).includes('object_key'));
 const sql=pool.calls[0].sql;
 for(const constraint of ['v2_public_projects','v2_project_access',"file.status='ready'","file.user_id=b.user_id"]){
  assert.ok(sql.includes(constraint),'Missing authorization SQL: '+constraint);
 }
 const owner=await resolve(pool,'beat',beatId,1);
 assert.equal(owner.tracks[0].stems_file_id,13);
});
test('private projects are denied to strangers without their own save or grant',async()=>{
 const pool=fixture();
 assert.equal(await resolve(pool,'beat',beatId,2),null);
 assert.equal(await resolve(pool,'pack',packId,2),null);
 assert.equal(await resolve(pool,'beat',beatId),null);
 assert.equal(pool.calls.length,3);
 assert.ok(pool.calls.some(c=>c.sql.includes('v2_public_saves')));
});
test('private beat remains playable to the saver, not a third party, after Unpublish',async()=>{
 const pool=fixture({saves:[{kind:'beat',id:beatId,saver:2}]});
 const saved=await resolve(pool,'beat',beatId,2);
 assert.equal(saved?.id,beatId);
 assert.equal(saved.tracks[0].audio_file_id,11);
 assert.equal(saved.tracks[0].stems_file_id,null);
 assert.equal(await resolve(pool,'beat',beatId,3),null);
 assert.equal(await resolve(pool,'beat',beatId),null);
 assert.match(pool.calls[0].sql,/v2_public_saves saved/);
 assert.match(pool.calls[0].sql,/saved\.user_id=\$3/);
});

test('saving an unpublished pack does not directly publish member beats',async()=>{
 const pool=fixture({saves:[{kind:'pack',id:packId,saver:2}]});
 const pack=await resolve(pool,'pack',packId,2);
 assert.deepEqual(pack.tracks.map(track=>track.id),[beatId,extraBeatId]);
 assert.equal(await resolve(pool,'beat',beatId,2),null);
 assert.equal(await resolve(pool,'pack',packId,3),null);
});

test('explicit share grants the original beat, not its R2 stems',async()=>{
 const pool=fixture({grants:[{kind:'beat',id:beatId,viewer:2}]});
 assert.equal((await resolve(pool,'beat',beatId,2)).tracks[0].audio_file_id,11);
 assert.equal((await resolve(pool,'beat',beatId,2)).tracks[0].stems_file_id,null);
 assert.equal(await resolve(pool,'beat',beatId,3),null);
});
test('published pack retains ordered original member references without publishing beats',async()=>{
 const pool=fixture({published:[{kind:'pack',id:packId}]});
 const pack=await resolve(pool,'pack',packId,2);
 assert.equal(pack.id,packId);
 assert.equal(pack.cover_file_id,30);
 assert.deepEqual(pack.tracks.map(t=>t.id),[beatId,extraBeatId]);
 assert.deepEqual(pack.tracks.map(t=>t.audio_file_id),[11,21]);
 assert.equal(pack.tracks[1].cover_file_id,null);
 assert.equal(pack.tracks[0].stems_file_id,null);
 assert.equal(await resolve(pool,'beat',beatId,2),null,'Published pack must not publish the beat');
 assert.ok(pool.calls.at(-2).sql.includes('ORDER BY pb.position ASC'));
});
test('shared pack is playable only for authorized recipient',async()=>{
 const pool=fixture({grants:[{kind:'pack',id:packId,viewer:2}]});
 assert.equal((await resolve(pool,'pack',packId,2)).tracks.length,2);
 assert.equal(await resolve(pool,'pack',packId,3),null);
});
test('a link token resolves a private pack for a guest without a login or library listing',async()=>{
 const pool=fixture({shares:[{kind:'pack',id:packId,hash:tokenHash}]});
 const pack=await resolvePlayableProject(pool,{ownerId:1,viewerId:null,kind:'pack',projectId:packId,shareTokenHash:tokenHash});
 assert.equal(pack.id,packId);
 assert.deepEqual(pack.tracks.map(t=>t.id),[beatId,extraBeatId]);
 assert.ok(pack.tracks.every(t=>t.stems_file_id===null));
 assert.deepEqual(pool.calls[0].args,[1,packId,null,tokenHash]);
 assert.match(pool.calls[0].sql,/v2_project_share_links link/);
 assert.match(pool.calls[0].sql,/link\.token_hash=\$4/);
 assert.equal(await resolvePlayableProject(pool,{ownerId:1,viewerId:null,kind:'pack',projectId:packId,shareTokenHash:'b'.repeat(64)}),null);
 assert.equal(await resolvePlayableProject(pool,{ownerId:1,viewerId:null,kind:'pack',projectId:packId,shareTokenHash:'not-a-hash'}),null);
});

test('invalid and nonexistent references never expose private media',async()=>{
 const pool=fixture({ready:false});
 assert.equal(await resolve(pool,'beat',beatId,1),null);
 assert.equal(await resolve(pool,'beat','not-uuid',1),null);
 assert.equal(await resolvePlayableProject(pool,{ownerId:'1 OR 1=1',kind:'beat',projectId:beatId,viewerId:1}),null);
 assert.equal(pool.calls.length,1);
});

test('malformed viewer identities never gain a private playback manifest',async()=>{
 const pool=fixture({grants:[{kind:'beat',id:beatId,viewer:2}]});
 for(const viewerId of ['02','2 OR 1=1','2.0',0,-1,2.5]){
  assert.equal(await resolvePlayableProject(pool,{
   ownerId:1,viewerId,kind:'beat',projectId:beatId
  }),null);
 }
 assert.equal(pool.calls.length,6);
 assert.ok(pool.calls.every(c=>c.args[2]===null));
});

test('a pack row is decoded as pack metadata, not coerced into a beat',async()=>{
 const pool=fixture({published:[{kind:'pack',id:packId}]});
 const result=await resolve(pool,'pack',packId,2);
 assert.equal(result.id,packId);
 assert.deepEqual(result.tracks.map(track=>track.audio_file_id),[11,21]);
 assert.equal(result.tracks[0].stems_file_id,null);
});
test('invalid database beat and pack rows cannot become playable manifests',async()=>{
 const dbFor=badRow=>({async query(sql){
  if(sql.includes('FROM library_beats b')||sql.includes('FROM library_packs p'))
   return {rowCount:1,rows:[badRow]};
  throw Error('Unexpected secondary query');
 }});
 await assert.rejects(()=>resolve(dbFor({id:beatId,title:'Test',owner_id:2,audio_file_id:11,cover_file_id:null,stems_file_id:null}),'beat',beatId,1),/Invalid database beat metadata/);
 await assert.rejects(()=>resolve(dbFor({id:beatId,title:'Test',owner_id:1,audio_file_id:'11oops',cover_file_id:null,stems_file_id:null}),'beat',beatId,1),/Invalid database beat metadata/);
 await assert.rejects(()=>resolve(dbFor({id:packId,title:'Pack',owner_id:2,cover_file_id:null}),'pack',packId,1),/Invalid database pack metadata/);
 await assert.rejects(()=>resolve(dbFor({id:packId,title:'Pack',owner_id:1,cover_file_id:'30oops'}),'pack',packId,1),/Invalid database pack metadata/);
});

test('PostgreSQL BIGINT strings decode to safe numeric manifest IDs without weakening owner/grant checks',async()=>{
 const pool=fixture({grants:[{kind:'pack',id:packId,viewer:2},{kind:'beat',id:beatId,viewer:2}]});
 const realisticPg={
  async query(sql,args){
   const result=await pool.query(sql,args);
   return {...result,rows:result.rows.map(row=>({
    ...row,
    ...(row.audio_file_id==null?{}:{audio_file_id:String(row.audio_file_id)}),
    ...(row.cover_file_id==null?{}:{cover_file_id:String(row.cover_file_id)}),
    ...(row.stems_file_id==null?{}:{stems_file_id:String(row.stems_file_id)})
   }))};
  }
 };
 const own=await resolve(realisticPg,'pack',packId,1);
 assert.equal(own.cover_file_id,30);
 assert.deepEqual(own.tracks.map(track=>track.audio_file_id),[11,21]);
 assert.deepEqual(own.tracks.map(track=>track.cover_file_id),[12,null]);
 assert.ok(own.tracks.every(track=>typeof track.audio_file_id==='number'));
 const granted=await resolve(realisticPg,'pack',packId,2);
 assert.equal(granted.cover_file_id,30);
 assert.equal(granted.tracks[0].stems_file_id,null);
 assert.equal(await resolve(realisticPg,'pack',packId,3),null);
 const beat=await resolve(realisticPg,'beat',beatId,1);
 assert.equal(beat.tracks[0].stems_file_id,13);
 assert.equal((await resolve(realisticPg,'beat',beatId,2)).tracks[0].stems_file_id,null);
 assert.equal(await resolve(realisticPg,'beat',beatId,3),null);
});

test('invalid and unsafe BIGINT representations fail closed without fabricating media access',async()=>{
 const invalid=['', '0','01','-5','2.1','2e3','not-an-id','9007199254740993',Infinity,1.25,undefined];
 for(const value of invalid){
  const beat={id:beatId,title:'Beat',owner_id:1,audio_file_id:value,cover_file_id:null,stems_file_id:null};
  const pool={async query(){return {rowCount:1,rows:[beat]}}};
  await assert.rejects(()=>resolve(pool,'beat',beatId,1),/Invalid database beat metadata/);
 }
 for(const value of invalid){
  const pack={id:packId,title:'Pack',owner_id:1,cover_file_id:value};
  const pool={async query(){return {rowCount:1,rows:[pack]}}};
  await assert.rejects(()=>resolve(pool,'pack',packId,1),/Invalid database pack metadata/);
 }
});
