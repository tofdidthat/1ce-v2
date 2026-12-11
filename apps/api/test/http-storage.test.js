// T157: the shared JSON reply, body reader and R2 client.
import test from 'node:test';
import assert from 'node:assert/strict';
import {sendJson,readBodyBytes,readJsonObject} from '../dist/http.js';
import {r2Storage} from '../dist/storage.js';

const request=(chunks,headers={})=>({headers,async *[Symbol.asyncIterator](){for(const chunk of chunks)yield chunk;}});

test('sendJson replies with uncached JSON and lets a module override headers',()=>{
 const out={};
 const res={writeHead(status,headers){out.status=status;out.headers=headers;},end(body){out.body=body;}};
 sendJson(res,201,{ok:true});
 assert.equal(out.status,201);
 assert.deepEqual(out.headers,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 assert.equal(out.body,'{"ok":true}');
 sendJson(res,503,{},{'Cache-Control':'private, no-store','Retry-After':'3'});
 assert.equal(out.headers['Cache-Control'],'private, no-store');
 assert.equal(out.headers['Retry-After'],'3');
});

test('the body reader counts bytes, keeps split UTF-8 intact and refuses large bodies early',async()=>{
 const euro=Buffer.from('{"a":"€"}');
 // The euro sign is 3 bytes; split it across two chunks.
 assert.deepEqual(await readJsonObject(request([euro.subarray(0,7),euro.subarray(7)]),64),{a:'€'});
 assert.equal(await readBodyBytes(request(['x'.repeat(11)]),10),null);
 assert.equal(await readBodyBytes(request(['{}'],{'content-length':'99'}),10),null,'declared size over the limit');
 assert.equal((await readBodyBytes(request(['ab','c']),10)).toString(),'abc');
});

test('readJsonObject accepts only a JSON object; an empty body is {}',async()=>{
 assert.deepEqual(await readJsonObject(request([]),10),{});
 for(const body of ['[]','null','1','"x"','{bad'])assert.equal(await readJsonObject(request([body]),10),null,body);
});

test('r2Storage needs every setting and reuses one client while they stay the same',()=>{
 const names=['R2_ACCOUNT_ID','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','R2_BUCKET_NAME'];
 const saved=names.map(name=>process.env[name]);
 try{
  for(const name of names)delete process.env[name];
  assert.equal(r2Storage(),null);
  Object.assign(process.env,{R2_ACCOUNT_ID:'acct',R2_ACCESS_KEY_ID:'key',R2_SECRET_ACCESS_KEY:'secret'});
  assert.equal(r2Storage(),null,'bucket missing');
  process.env.R2_BUCKET_NAME='media';
  const first=r2Storage();
  assert.equal(first.bucket,'media');
  assert.equal(r2Storage(),first);
  process.env.R2_BUCKET_NAME='other';
  const second=r2Storage();
  assert.notEqual(second,first);
  assert.equal(second.bucket,'other');
 }finally{
  names.forEach((name,i)=>{if(saved[i]===undefined)delete process.env[name];else process.env[name]=saved[i];});
 }
});
