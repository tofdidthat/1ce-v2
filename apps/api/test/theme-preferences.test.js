import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {THEME_IDS_V2,normalizeThemeV2,handleThemePreferences,resetThemeSchemaForTests} from '../dist/theme-preferences.js';

function request(method,body=null){
 const text=body===null?'':JSON.stringify(body);
 const req=Readable.from(text?[Buffer.from(text)]:[]);
 req.method=method;req.headers=text?{'content-type':'application/json','content-length':String(Buffer.byteLength(text))}:{};
 return req;
}
function response(){
 const result={status:0,headers:{},chunks:[]};
 result.writeHead=(status,headers={})=>{result.status=status;result.headers=headers;};
 result.write=chunk=>result.chunks.push(Buffer.from(chunk));
 result.end=chunk=>{if(chunk)result.chunks.push(Buffer.from(chunk));};
 result.json=()=>JSON.parse(Buffer.concat(result.chunks).toString('utf8'));
 return result;
}
function fakeBackend(){
 const state={theme:null};
 const pool={
  async query(sql,args=[]){
   if(sql.includes('ADD COLUMN IF NOT EXISTS theme'))return {rowCount:0,rows:[]};
   if(sql.includes('SELECT theme FROM account_users'))return {rowCount:1,rows:[{theme:state.theme}]};
   if(sql.includes('UPDATE account_users SET theme=')){state.theme=args[0];return {rowCount:1,rows:[]};}
   throw Error('Unexpected query: '+sql);
  }
 };
 const currentUser=async()=>({id:42});
 return {state,pool,currentUser};
}
const call=(h,method,path,body=null)=>handleThemePreferences(request(method,body),response0(),path,h.pool,h.currentUser);
let last;
function response0(){last=response();return last;}

test('the nine themes and their light versions are the only accepted ids',()=>{
 const dark=['original','silver','black','ice-blue','lime','green','gold','red','pink'];
 assert.deepEqual([...THEME_IDS_V2],[...dark,...dark.map(id=>id+'-light')]);
 // T150: light versions are `<base>-light`; nothing else with that suffix.
 assert.equal(normalizeThemeV2('original-light'),'original-light');
 assert.equal(normalizeThemeV2('ice-blue-light'),'ice-blue-light');
 assert.equal(normalizeThemeV2('neon-light'),null);
 assert.equal(normalizeThemeV2('dourado-light'),null);
 assert.equal(normalizeThemeV2('-light'),null);
 assert.equal(normalizeThemeV2('gold'),'gold');
 // T143: a web build that still sends an old Portuguese id gets the English one.
 assert.equal(normalizeThemeV2('dourado'),'gold');
 assert.equal(normalizeThemeV2('azul-gelo'),'ice-blue');
 assert.equal(normalizeThemeV2('constructor'),null);
 assert.equal(normalizeThemeV2('neon'),null);
 assert.equal(normalizeThemeV2(''),null);
 assert.equal(normalizeThemeV2(7),null);
});

test('GET returns Original for a new account and for a stored invalid value',async()=>{
 resetThemeSchemaForTests();
 const h=fakeBackend();
 await call(h,'GET','/api/theme');assert.equal(last.status,200);assert.equal(last.json().theme,'original');
 h.state.theme='legacy-purple';await call(h,'GET','/api/theme');assert.equal(last.json().theme,'original');
 h.state.theme='lime';await call(h,'GET','/api/theme');assert.equal(last.json().theme,'lime');
});

test('PATCH saves an approved theme and rejects anything else',async()=>{
 resetThemeSchemaForTests();
 const h=fakeBackend();
 await call(h,'PATCH','/api/theme',{theme:'gold-light'});
 assert.equal(last.status,200);assert.equal(last.json().theme,'gold-light');assert.equal(h.state.theme,'gold-light');
 await call(h,'GET','/api/theme');assert.equal(last.json().theme,'gold-light');
 await call(h,'PATCH','/api/theme',{theme:'rosa'});
 assert.equal(last.status,200);assert.equal(last.json().theme,'pink');assert.equal(h.state.theme,'pink');
 await call(h,'PATCH','/api/theme',{theme:'neon'});
 assert.equal(last.status,400);assert.equal(h.state.theme,'pink');
 await call(h,'PATCH','/api/theme',{});
 assert.equal(last.status,400);
 await call(h,'PATCH','/api/theme',{theme:'PRETO'});
 assert.equal(last.status,400);
});

test('theme routes require a session and the exact path',async()=>{
 resetThemeSchemaForTests();
 const h=fakeBackend();
 const res=response();
 assert.equal(await handleThemePreferences(request('GET'),res,'/api/theme',h.pool,async()=>null),true);
 assert.equal(res.status,401);
 const other=response();
 assert.equal(await handleThemePreferences(request('GET'),other,'/api/theme/other',h.pool,h.currentUser),false);
});
