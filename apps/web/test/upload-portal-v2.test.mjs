// T123 upload portal, sender side: ZIP reading, limits and the send sequence.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {build} from 'esbuild';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const bundle=async name=>{
 const compiled=await build({entryPoints:[new URL('../src/'+name,import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')],
  bundle:true,platform:'node',format:'esm',write:false});
 return import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
};
const portal=await bundle('upload-portal-v2.ts');
const MB=1024*1024;

/** Minimal ZIP writer for the tests (CRC is not checked by the reader). */
function zip(entries){
 const locals=[],centrals=[];let offset=0;
 for(const {name,data,method=0,declared}of entries){
  const nameBytes=Buffer.from(name,'utf8');
  const body=method===8?deflateRawSync(data):data;
  const size=declared??data.length;
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0x800,6);local.writeUInt16LE(method,8);
  local.writeUInt32LE(body.length,18);local.writeUInt32LE(size,22);local.writeUInt16LE(nameBytes.length,26);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(0x800,8);central.writeUInt16LE(method,10);
  central.writeUInt32LE(body.length,20);central.writeUInt32LE(size,24);central.writeUInt16LE(nameBytes.length,28);central.writeUInt32LE(offset,42);
  locals.push(local,nameBytes,body);centrals.push(central,nameBytes);
  offset+=30+nameBytes.length+body.length;
 }
 const cd=Buffer.concat(centrals);
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,cd,end]);
}
const mp3=Buffer.concat([Buffer.from('ID3'),Buffer.alloc(2000,7)]);
const wav=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(4),Buffer.from('WAVE'),Buffer.alloc(3000,1)]);

test('a ZIP is opened on the device and only its MP3/WAV tracks are listed',async()=>{
 const archive=new File([zip([
  {name:'Pack/One.mp3',data:mp3},
  {name:'Pack/two.WAV',data:wav,method:8},
  {name:'Pack/notes.txt',data:Buffer.from('hi')},
  {name:'__MACOSX/Pack/._One.mp3',data:Buffer.from('x')},
  {name:'Pack/',data:Buffer.alloc(0)}
 ])],'Summer Pack.zip',{type:'application/zip'});
 const loose=new File([mp3],'loose.mp3',{type:'audio/mpeg'});
 const single=await portal.collectPortalTracksV2([archive]);
 assert.deepEqual(single.tracks.map(t=>[t.name,t.size]),[['One.mp3',mp3.length],['two.WAV',wav.length]]);
 assert.equal(single.skipped,1,'notes.txt');
 assert.equal(single.title,'Summer Pack','one ZIP becomes a pack named after it');
 const one=await single.tracks[0].load(),two=await single.tracks[1].load();
 assert.deepEqual(Buffer.from(await one.arrayBuffer()),mp3);
 assert.deepEqual(Buffer.from(await two.arrayBuffer()),wav,'DEFLATE entry inflated');
 assert.equal(two.type,'audio/wav');
 const mixed=await portal.collectPortalTracksV2([archive,loose,new File(['x'],'cover.png')]);
 assert.equal(mixed.tracks.length,3);assert.equal(mixed.title,null);assert.equal(mixed.skipped,2);
});

test('a ZIP that lies about its sizes or is not a ZIP is refused',async()=>{
 const lying=await portal.collectPortalTracksV2([new File([zip([{name:'bomb.wav',data:Buffer.alloc(50000),method:8,declared:1000}])],'x.zip')]);
 await assert.rejects(lying.tracks[0].load(),/damaged/,'stops past the declared size');
 await assert.rejects(portal.collectPortalTracksV2([new File([Buffer.alloc(100,1)],'fake.zip')]),/not a ZIP/);
});

test('limits are checked before anything is sent',()=>{
 const limits={maxFileMb:10,maxSubmissionMb:25,maxFiles:3};
 const t=(name,size)=>({name,size,load:async()=>new File([],name)});
 assert.match(portal.portalLimitProblemV2([],limits),/Choose/);
 assert.match(portal.portalLimitProblemV2([t('a.mp3',11*MB)],limits),/larger than 10 MB/);
 assert.match(portal.portalLimitProblemV2([t('a.mp3',9*MB),t('b.mp3',9*MB),t('c.mp3',9*MB)],limits),/25 MB/);
 assert.match(portal.portalLimitProblemV2([1,2,3,4].map(i=>t(i+'.mp3',MB)),limits),/up to 3 files/);
 assert.equal(portal.portalLimitProblemV2([t('a.mp3',MB)],limits),null);
});

function fakeApi(script){
 const calls=[];
 const fetcher=async(url,init={})=>{
  const body=init.body?JSON.parse(init.body):null;
  calls.push({url,body,credentials:init.credentials});
  const reply=script(url,body,calls);
  return {ok:reply.status>=200&&reply.status<300,status:reply.status,json:async()=>reply.body};
 };
 return {calls,fetcher};
}
const tracks=names=>names.map(name=>({name,size:4,load:async()=>new File([Buffer.from('ID3!')],name)}));
const base='https://api.invalid/api/public/portal/'+'T'.repeat(43)+'/submissions';

test('sending: reserve, PUT to private storage, verify, then finish; no cookies',async()=>{
 let busy=1;const puts=[];
 const api=fakeApi((url,body)=>{
  if(url===base)return {status:201,body:{id:'s1',ticket:'k'.repeat(43)}};
  if(url.endsWith('/files')){
   if(body.position===1&&busy-->0)return {status:429,body:{error:'Many people are sending files right now. Try again in a minute.'}};
   // A fresh reservation and signed URL for every file, whatever its hash.
   return {status:200,body:{fileId:String(10+body.position),uploadUrl:'https://acct.r2.cloudflarestorage.com/b/k',expiresIn:600}};
  }
  if(url.endsWith('/complete'))return {status:200,body:{ok:true,received:true}};
  if(url.endsWith('/finish'))return {status:200,body:{ok:true,received:3}};
  return {status:500,body:{}};
 });
 const states=[];
 const result=await portal.sendPortalTracksV2({api:'https://api.invalid',token:'T'.repeat(43),sender:{name:'Ana',email:' '},title:'Summer',tracks:tracks(['a.mp3','b.wav','c.mp3']),
  signal:new AbortController().signal,onTrack:(i,s)=>states.push([i,s.status]),fetcher:api.fetcher,
  put:async(url,file)=>{puts.push([url,file.type]);return {ok:true,status:200};},hash:async()=>'a'.repeat(64),pause:async()=>{}});
 assert.deepEqual(result,{sent:3,failed:0});
 assert.deepEqual(api.calls[0].body,{name:'Ana',email:null,title:'Summer',files:[{name:'a.mp3',size:4},{name:'b.wav',size:4},{name:'c.mp3',size:4}]});
 assert.ok(api.calls.every(call=>call.credentials==='omit'),'the portal never sends the visitor cookies');
 assert.deepEqual(puts,[['https://acct.r2.cloudflarestorage.com/b/k','audio/mpeg'],['https://acct.r2.cloudflarestorage.com/b/k','audio/wav'],['https://acct.r2.cloudflarestorage.com/b/k','audio/mpeg']],'every file uploads its own bytes');
 assert.equal(api.calls.filter(call=>call.url.endsWith('/files')).length,4,'one wait-and-retry for a busy slot');
 assert.ok(api.calls.at(-1).url.endsWith('/s1/finish'));
 assert.deepEqual(states.filter(([,s])=>s!=='sending'),[[0,'sent'],[1,'sent'],[2,'sent']]);
});

test('sending stops when the link is off or the owner has no space; bad storage URLs are refused',async()=>{
 const api=fakeApi((url,body)=>{
  if(url===base)return {status:201,body:{id:'s1',ticket:'k'.repeat(43)}};
  if(url.endsWith('/files'))return body.position===0?{status:200,body:{fileId:'1',uploadUrl:'https://evil.example.com/x'}}:{status:507,body:{error:'This folder cannot receive files right now.'}};
  if(url.endsWith('/finish'))return {status:200,body:{ok:true}};
  return {status:500,body:{}};
 });
 const states={};
 const result=await portal.sendPortalTracksV2({api:'https://api.invalid',token:'T'.repeat(43),sender:{name:'Ana',email:''},title:null,tracks:tracks(['a.mp3','b.mp3','c.mp3']),
  signal:new AbortController().signal,onTrack:(i,s)=>{states[i]=s;},fetcher:api.fetcher,put:async()=>{throw Error('no PUT expected');},hash:async()=>'a'.repeat(64),pause:async()=>{}});
 assert.deepEqual(result,{sent:0,failed:3});
 assert.match(states[0].message,/Invalid storage address/);
 assert.match(states[2].message,/cannot receive/,'the rest stop with the same reason');
 assert.equal(api.calls.filter(call=>call.url.endsWith('/files')).length,2);
 const gone=fakeApi(()=>({status:404,body:{error:'This upload link is off or no longer exists.'}}));
 await assert.rejects(portal.sendPortalTracksV2({api:'https://api.invalid',token:'T'.repeat(43),sender:{name:'Ana',email:''},title:null,tracks:tracks(['a.mp3']),
  signal:new AbortController().signal,onTrack:()=>{},fetcher:gone.fetcher}),error=>error instanceof portal.PortalGoneErrorV2);
});

test('the owner opens it from the folder; senders get a public page without referrer',()=>{
 assert.match(read('src/main.tsx'),/<Route path="\/send\/:token" element=\{<UploadPortalRoute\/>\}\/>/);
 const home=read('src/library-items-v2.tsx');
 assert.match(home,/className="v2-folder-receive"[^>]*>.*Receive files/);
 assert.match(home,/<FolderPortalDialogV2 folder=\{portalFolder\}/);
 assert.match(read('src/project-card-v2.tsx'),/Submitted by \{project\.submitted_by\}/);
 assert.match(read('src/notifications-bell-v2.tsx'),/event==='upload'\?'submitted'/);
 const vercel=JSON.parse(read('vercel.json'));
 const headers=vercel.headers.find(rule=>rule.source==='/send/(.*)')?.headers||[];
 assert.ok(headers.some(h=>h.key==='Referrer-Policy'&&h.value==='no-referrer'),'the link token never leaks as a referrer');
 assert.ok(headers.some(h=>h.key==='X-Robots-Tag'&&/noindex/.test(h.value)));
});
