import test from 'node:test';
import assert from 'node:assert/strict';
import {apiServer,apiPool} from '../dist/server.js';

// WEB_ORIGIN is unset in unit tests, so the API allows only its local default.
const web='http://localhost:5173';
const session='onece_v2_session='+'a'.repeat(64);

test('T129 CSRF: cookie writes need the web Origin; desktop, server callbacks and the portal are unaffected',{timeout:10000},async()=>{
 const queries=[],originalQuery=apiPool.query;
 apiPool.query=async(text)=>{queries.push(String(text));return {rows:[],rowCount:0};};
 try{
  await new Promise((resolve,reject)=>{apiServer.once('error',reject);apiServer.listen(0,'127.0.0.1',resolve)});
  const base='http://127.0.0.1:'+apiServer.address().port;
  const post=(path,headers={},body='{}')=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body});

  // A session cookie without Origin (or with a foreign or "null" Origin) cannot write.
  for(const headers of [{Cookie:session},{Cookie:session,Origin:'https://evil.example'},{Cookie:session,Origin:'null'}]){
   queries.length=0;
   const out=await post('/auth/logout',headers);
   assert.equal(out.status,403);assert.deepEqual(await out.json(),{error:'Origin not allowed'});
   assert.equal(queries.length,0,'refused before any database work');
  }
  for(const method of ['PATCH','DELETE']){
   const out=await fetch(base+'/api/library/folders/00000000-0000-4000-8000-000000000000',{method,headers:{Cookie:session}});
   assert.equal(out.status,403);
  }
  // The web app itself still writes.
  const logout=await post('/auth/logout',{Cookie:session,Origin:web});
  assert.equal(logout.status,200);
  // Reads with a cookie and no Origin are unchanged.
  assert.equal((await fetch(base+'/auth/me',{headers:{Cookie:session}})).status,401);
  // Desktop token exchange: no cookie, no Origin, reaches its own validation.
  const desktop=await post('/auth/desktop-upload/token',{},JSON.stringify({code:'x',codeVerifier:'y'}));
  assert.equal(desktop.status,400);
  // Public upload portal from the web page: Origin present, no cookie.
  const portal=await post('/api/public/portal/'+'b'.repeat(43)+'/submissions',{Origin:web});
  assert.equal(portal.status,404);
  // Server-to-server callback without cookie or Origin is not blocked by the CSRF rule.
  const meta=await post('/api/instagram/meta-compliance');
  assert.notEqual(meta.status,403);
 }finally{
  apiPool.query=originalQuery;
  if(apiServer.listening)await new Promise(resolve=>apiServer.close(resolve));
  await apiPool.end();
 }
});
