// T123 upload portal, sender side: read the chosen files (ZIPs are opened here),
// check the folder's limits, then send each MP3/WAV through the portal API
// (reserve -> PUT to private storage -> verify). No account and no cookies.
import {readZipAudioV2} from './zip-reader-v2';

export type PortalLimitsV2={maxFileMb:number;maxSubmissionMb:number;maxFiles:number};
export type PortalInfoV2={folder:{title:string};owner:{username:string|null;name:string|null};limits:PortalLimitsV2};
export type PortalTrackV2={name:string;size:number;load:()=>Promise<File>};
export type PortalTrackStateV2={status:'waiting'|'sending'|'added'|'duplicate'|'failed';message?:string};
export type PortalResultV2={added:number;duplicates:number;failed:number};
type Fetcher=(input:string,init?:RequestInit)=>Promise<Pick<Response,'ok'|'status'|'json'>>;

const MB=1024*1024;
export class PortalGoneErrorV2 extends Error{}
export const validPortalTokenV2=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value);
const record=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const positive=(value:unknown,fallback:number)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>0?value:fallback;
const wait=(ms:number,signal?:AbortSignal)=>new Promise<void>((resolve,reject)=>{
 const timer=setTimeout(resolve,ms);
 signal?.addEventListener('abort',()=>{clearTimeout(timer);reject(signal.reason);},{once:true});
});
export const formatPortalSizeV2=(bytes:number)=>bytes>=MB?(bytes/MB).toFixed(bytes>=100*MB?0:1)+' MB':Math.max(1,Math.round(bytes/1024))+' KB';

export async function fetchPortalV2(api:string,token:string,signal?:AbortSignal,fetcher:Fetcher=fetch):Promise<PortalInfoV2>{
 const response=await fetcher(api+'/api/public/portal/'+encodeURIComponent(token),{cache:'no-store',credentials:'omit',signal});
 const data=record(await response.json().catch(()=>null));
 if(response.status===404)throw new PortalGoneErrorV2(typeof data.error==='string'?data.error:'This upload link is off or no longer exists.');
 if(!response.ok)throw Error(typeof data.error==='string'?data.error:'Unable to open this upload link');
 const folder=record(data.folder),owner=record(data.owner),limits=record(data.limits);
 return {
  folder:{title:typeof folder.title==='string'&&folder.title?folder.title:'Folder'},
  owner:{username:typeof owner.username==='string'?owner.username:null,name:typeof owner.name==='string'?owner.name:null},
  limits:{maxFileMb:positive(limits.maxFileMb,150),maxSubmissionMb:positive(limits.maxSubmissionMb,500),maxFiles:positive(limits.maxFiles,50)}
 };
}

/** Turns the chosen files into tracks: MP3/WAV as they are, ZIPs opened here. */
export async function collectPortalTracksV2(files:readonly File[]):Promise<{tracks:PortalTrackV2[];skipped:number;title:string|null}>{
 const tracks:PortalTrackV2[]=[];let skipped=0,zips=0,loose=0,zipName='';
 for(const file of files){
  if(/\.zip$/i.test(file.name)){
   const zip=await readZipAudioV2(file);
   zips++;zipName=file.name.replace(/\.zip$/i,'').trim();
   tracks.push(...zip.tracks.map(entry=>({name:entry.name,size:entry.size,load:entry.extract})));
   skipped+=zip.skipped;
  }else if(/\.(mp3|wav)$/i.test(file.name)&&file.size>0){loose++;tracks.push({name:file.name,size:file.size,load:async()=>file});}
  else skipped++;
 }
 // One ZIP becomes a pack named after it; the server names other sends.
 return {tracks,skipped,title:zips===1&&loose===0&&zipName?zipName.slice(0,180):null};
}

export function portalLimitProblemV2(tracks:readonly PortalTrackV2[],limits:PortalLimitsV2):string|null{
 if(!tracks.length)return 'Choose MP3 or WAV files, or a ZIP with them.';
 if(tracks.length>limits.maxFiles)return 'Send up to '+limits.maxFiles+' files at a time.';
 const big=tracks.find(track=>track.size>limits.maxFileMb*MB);
 if(big)return big.name+' is larger than '+limits.maxFileMb+' MB.';
 if(tracks.reduce((total,track)=>total+track.size,0)>limits.maxSubmissionMb*MB)return 'One send can have up to '+limits.maxSubmissionMb+' MB.';
 return null;
}

async function sha256(file:Blob):Promise<string>{
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}
class PortalStopV2 extends Error{}
type SendOptions={
 api:string;token:string;sender:{name:string;email:string};title:string|null;tracks:readonly PortalTrackV2[];
 signal:AbortSignal;onTrack:(index:number,state:PortalTrackStateV2)=>void;
 fetcher?:Fetcher;put?:(url:string,file:File,signal:AbortSignal)=>Promise<{ok:boolean;status:number}>;
 hash?:(file:Blob)=>Promise<string>;pause?:(ms:number,signal:AbortSignal)=>Promise<void>;
};

/** Sends every track; a failed track does not stop the others unless the link or space ran out. */
export async function sendPortalTracksV2({api,token,sender,title,tracks,signal,onTrack,fetcher=fetch,
 put=(url,file,abort)=>fetch(url,{method:'PUT',headers:{'Content-Type':file.type},body:file,signal:abort}),hash=sha256,pause=wait}:SendOptions):Promise<PortalResultV2>{
 const base=api+'/api/public/portal/'+encodeURIComponent(token)+'/submissions';
 const post=async(path:string,body:unknown)=>{
  const response=await fetcher(base+path,{method:'POST',credentials:'omit',cache:'no-store',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return {status:response.status,ok:response.ok,data:record(await response.json().catch(()=>null))};
 };
 const started=await post('',{name:sender.name,email:sender.email.trim()||null,title,files:tracks.map(track=>({name:track.name,size:track.size}))});
 if(!started.ok){
  const message=typeof started.data.error==='string'?started.data.error:'Unable to start the upload';
  if(started.status===404)throw new PortalGoneErrorV2(message);
  throw Error(message);
 }
 const id=String(started.data.id),ticket=String(started.data.ticket);
 let added=0,duplicates=0,failed=0,stopped:string|null=null;
 for(const [index,track] of tracks.entries()){
  signal.throwIfAborted();
  if(stopped){failed++;onTrack(index,{status:'failed',message:stopped});continue;}
  onTrack(index,{status:'sending'});
  try{
   const file=await track.load();
   const type=/\.wav$/i.test(track.name)?'audio/wav':'audio/mpeg';
   const body={ticket,name:track.name,contentType:type,size:file.size,position:index,sha256:await hash(file)};
   let init=await post('/'+id+'/files',body);
   // Senders share a few upload slots; wait for one instead of failing.
   for(let attempt=0;init.status===429&&/right now/i.test(String(init.data.error))&&attempt<6;attempt++){await pause(10000,signal);init=await post('/'+id+'/files',body);}
   if(!init.ok){
    const message=typeof init.data.error==='string'?init.data.error:'Unable to send this file';
    if([404,410,507].includes(init.status))throw new PortalStopV2(message);
    throw Error(message);
   }
   const fileId=String(init.data.fileId);
   if(init.data.reused!==true){
    let signed:URL;
    try{signed=new URL(String(init.data.uploadUrl));}catch{throw Error('Invalid storage address');}
    if(signed.protocol!=='https:'||!signed.hostname.endsWith('.r2.cloudflarestorage.com')||signed.username||signed.password)throw Error('Invalid storage address');
    const sent=await put(signed.href,new File([file],track.name,{type}),signal);
    if(!sent.ok)throw Error('The storage refused this file (HTTP '+sent.status+')');
   }
   let done=await post('/'+id+'/files/'+fileId+'/complete',{ticket});
   for(let attempt=0;(done.status===409&&/retry/i.test(String(done.data.error))||done.status===503)&&attempt<5;attempt++){await pause(2000,signal);done=await post('/'+id+'/files/'+fileId+'/complete',{ticket});}
   if(!done.ok){
    const message=typeof done.data.error==='string'?done.data.error:'Unable to check this file';
    if([404,410].includes(done.status))throw new PortalStopV2(message);
    throw Error(message);
   }
   if(done.data.outcome==='duplicate'){duplicates++;onTrack(index,{status:'duplicate',message:'The owner already has this file'});}
   else{added++;onTrack(index,{status:'added'});}
  }catch(error){
   if(signal.aborted)throw error;
   failed++;
   const message=error instanceof Error?error.message:'Unable to send this file';
   onTrack(index,{status:'failed',message});
   if(error instanceof PortalStopV2)stopped=message;
  }
 }
 await post('/'+id+'/finish',{ticket}).catch(()=>null);
 return {added,duplicates,failed};
}
