import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const compiled=await build({entryPoints:[fileURLToPath(new URL('../src/api-client-v2.ts',import.meta.url))],
 bundle:true,platform:'node',format:'esm',write:false,define:{'import.meta.env.VITE_API_URL':JSON.stringify('https://api.invalid')}});
const client=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));

const original=globalThis.fetch;
let calls=[],reply;
globalThis.fetch=async(url,init)=>{calls.push({url,init});return reply();};
after(()=>{globalThis.fetch=original;});
const answer=(status,body)=>()=>({ok:status>=200&&status<300,status,json:async()=>body});
const empty=status=>()=>({ok:status>=200&&status<300,status,json:async()=>{throw SyntaxError('Unexpected end of JSON input');}});
const last=()=>calls[calls.length-1];

test('requests go to the API base with the session cookie, unless the caller says otherwise',async()=>{
 reply=answer(200,{});
 assert.equal(client.apiBase,'https://api.invalid');
 assert.equal(client.apiUrl('/auth/me'),'https://api.invalid/auth/me');
 await client.apiRequest('/auth/me',{cache:'no-store'});
 assert.equal(last().url,'https://api.invalid/auth/me');
 assert.deepEqual(last().init,{credentials:'include',cache:'no-store'});
 await client.apiRequest('/api/beta/requests',{method:'POST',credentials:'same-origin'});
 assert.equal(last().init.credentials,'same-origin');
 assert.equal(last().init.method,'POST');
});

test('a json body is sent as JSON with its content type, next to the caller headers',async()=>{
 reply=answer(200,{});
 await client.apiRequest('/api/library/folders',{method:'PATCH',json:{name:'Drafts'},headers:{'X-Upload-Id':'7'}});
 assert.equal(last().init.body,'{"name":"Drafts"}');
 assert.deepEqual(last().init.headers,{'Content-Type':'application/json','X-Upload-Id':'7'});
 assert.equal('json' in last().init,false);
 const form=new FormData();
 await client.apiRequest('/api/profile/picture',{method:'POST',body:form});
 assert.equal(last().init.body,form);
 assert.equal(last().init.headers,undefined);
});

test('apiFetch resolves the parsed body, or an empty object when there is none',async()=>{
 reply=answer(200,{ok:true,items:[1]});
 assert.deepEqual(await client.apiFetch('/api/library/home',{error:'Unable to load Home'}),{ok:true,items:[1]});
 assert.equal('error' in last().init,false);
 reply=empty(204);
 assert.deepEqual(await client.apiFetch('/api/library/projects/pack/1',{method:'DELETE'}),{});
 reply=answer(200,null);
 assert.deepEqual(await client.apiFetch('/api/notifications'),{});
});

test('a failed request throws an ApiError with the API message, else the caller message',async()=>{
 reply=answer(409,{error:'That name is taken',field:'name'});
 const taken=await client.apiFetch('/api/profile',{method:'PATCH',json:{name:'x'},error:'Unable to save'}).catch(error=>error);
 assert.ok(taken instanceof client.ApiError);
 assert.equal(taken.message,'That name is taken');
 assert.equal(taken.status,409);
 assert.deepEqual(taken.data,{error:'That name is taken',field:'name'});
 reply=empty(502);
 const down=await client.apiFetch('/api/profile',{error:'Unable to save'}).catch(error=>error);
 assert.equal(down.message,'Unable to save');
 assert.equal(down.status,502);
 assert.deepEqual(down.data,{});
 reply=answer(500,{error:''});
 await assert.rejects(client.apiFetch('/api/profile'),{name:'Error',message:'Request failed',status:500});
});

test('a network failure reaches the caller unchanged',async()=>{
 const failure=new TypeError('fetch failed');
 reply=()=>{throw failure;};
 await assert.rejects(client.apiFetch('/api/library/home'),error=>error===failure);
});

test('outside Vite the module still loads, with no API base',async()=>{
 const plain=await import('../src/api-client-v2.ts');
 assert.equal(plain.apiBase,'');
 assert.equal(plain.apiUrl('/auth/me'),'/auth/me');
});
