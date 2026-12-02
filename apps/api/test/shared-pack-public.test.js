import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {handlePublicProfiles} from '../dist/public-profiles.js';

const token='A'.repeat(43);
const tokenHash=createHash('sha256').update(token).digest('hex');
const packId='e2c0e2e6-2e40-4cdf-a207-1ba6cc66cc2a';
const beatId='bbf80bde-7b6a-4b18-8b1f-4e52eb98f776';
const secondId='aa01aa01-7b6a-4b18-8b1f-4e52eb98f776';

function fixture({kind='pack',revoked=false}={}){
 const calls=[];
 const db={calls,async query(sql,args=[]){
  calls.push({sql,args});
  if(sql.startsWith('SELECT owner_id,kind,project_id FROM v2_project_share_links')){
   if(revoked)return {rowCount:0,rows:[]};
   return {rowCount:1,rows:[{owner_id:7,kind,project_id:packId}]};
  }
  if(sql.includes('FROM library_packs p')&&sql.includes('WHERE p.user_id=')){
   return {rowCount:1,rows:[{id:packId,title:'Private pack',owner_id:7,cover_file_id:30}]};
  }
  if(sql.includes('FROM library_pack_beats pb')){
   return {rowCount:2,rows:[
    {id:beatId,title:'First',owner_id:7,audio_file_id:11,cover_file_id:12,stems_file_id:null},
    {id:secondId,title:'Second',owner_id:7,audio_file_id:21,cover_file_id:null,stems_file_id:null}
   ]};
  }
  return {rowCount:0,rows:[]};
 }};
 return db;
}
async function request(db,path,viewerId=null){
 const req=Readable.from([]);req.method='GET';req.headers={};
 const res={status:null,body:null,headers:null,writeHead(status,headers){this.status=status;this.headers=headers;},end(value){this.body=value?JSON.parse(value):null;}};
 const handled=await handlePublicProfiles(req,res,'/api/public/'+path,db,async()=>viewerId==null?null:{id:viewerId});
 assert.equal(handled,true);
 return res;
}

test('a guest opens a private pack by link token and receives only that pack manifest',async()=>{
 const db=fixture();
 const res=await request(db,'shared/'+token);
 assert.equal(res.status,200);
 assert.equal(res.body.project.owner_id,7);
 assert.equal(res.body.project.id,packId);
 assert.equal(res.body.project.title,'Private pack');
 assert.deepEqual(res.body.project.tracks.map(t=>t.id),[beatId,secondId]);
 assert.ok(res.body.project.tracks.every(t=>t.stems_file_id===null),'No stems to a guest');
 assert.equal(res.body.catalog,undefined);
 assert.equal(res.body.saves,undefined);
 assert.ok(db.calls.some(c=>c.sql.includes('v2_project_share_links link')),'Token checked again by the manifest query');
 assert.equal(db.calls.some(c=>c.sql.includes('s.saved_at AS published_at')),false,'No owner Saves listing');
 assert.equal(db.calls.some(c=>c.sql.startsWith('SELECT id,name,picture,username')),false,'No profile or catalog listing');
});

test('a revoked, malformed or non-pack token exposes no project or owner catalog',async()=>{
 for(const [options,tokenValue] of [[{revoked:true},token],[{kind:'beat'},token],[{},'short']]){
  const db=fixture(options);
  const res=await request(db,'shared/'+tokenValue);
  assert.equal(res.status,404);
  assert.equal(res.body.catalog,undefined);
  assert.equal(db.calls.some(c=>c.sql.includes('FROM library_packs p')),false,'Revoked token never reaches project data');
 }
});

test('a signed-in viewer can use the same token without changing the manifest',async()=>{
 const db=fixture();
 const res=await request(db,'shared/'+token,7);
 assert.equal(res.status,200);
 assert.ok(db.calls.some(c=>c.args[2]===7),'Viewer identity is still passed for other access paths');
});
