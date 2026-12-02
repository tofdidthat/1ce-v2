// Shared public project read and authorized MP3 download. The token-scoped
// shared pack routes reuse the same server media resolver.
import {parsePlayableProjectV2,parseSharedPlayableProjectV2,type PlayableTrackV2,type PlayableProjectV2} from './playable-manifest-v2';
import {validShareTokenV2} from './shared-project-navigation-v2';
export type {PlayableTrackV2,PlayableProjectV2} from './playable-manifest-v2';
const api=import.meta.env.VITE_API_URL;
const mediaKind=(kind:unknown):kind is 'audio'|'cover'=>kind==='audio'||kind==='cover';
export async function fetchPlayableProjectV2(ownerId:number,kind:'beat'|'pack',id:string,signal?:AbortSignal):Promise<PlayableProjectV2>{
 if(!api||!Number.isSafeInteger(ownerId)||ownerId<1||!['beat','pack'].includes(kind)||!/^[0-9a-f-]{36}$/i.test(id))throw Error('Invalid project');
 const response=await fetch(api+'/api/public/play/'+ownerId+'/'+kind+'/'+id,{credentials:'include',cache:'no-store',signal});
 const payload:unknown=await response.json().catch(()=>null);
 if(!response.ok){
  const failure=payload&&typeof payload==='object'&&!Array.isArray(payload)?payload as Record<string,unknown>:null;
  throw Error(typeof failure?.error==='string'?failure.error:'Project not available');
 }
 return parsePlayableProjectV2(payload,{ownerId,kind,id});
}
export function publicProjectLinkV2(origin:string,ownerId:number,kind:'beat'|'pack',id:string):string{
 if(!Number.isSafeInteger(ownerId)||ownerId<1||!['beat','pack'].includes(kind)||!/^[0-9a-f-]{36}$/i.test(id))throw Error('Invalid project');
 // Public profile is the existing route. The query is navigation, not an access token.
 const url=new URL('/u/'+ownerId,origin);
 url.searchParams.set('project',kind+':'+id);
 return url.toString();
}
// Anonymous preview for one pack shared by link. The token stays the only
// credential; no profile or library request is made.
export async function fetchSharedPackV2(token:string,signal?:AbortSignal):Promise<PlayableProjectV2>{
 if(!api||!validShareTokenV2(token))throw Error('Invalid shared pack link');
 const response=await fetch(api+'/api/public/shared/'+encodeURIComponent(token),{credentials:'include',cache:'no-store',signal});
 const payload:unknown=await response.json().catch(()=>null);
 if(!response.ok)throw Error(response.status===404?'This shared pack is no longer available.':'Unable to open this shared pack');
 return parseSharedPlayableProjectV2(payload);
}
export function sharedPackMediaUrlV2(token:string,kind:'audio'|'cover',fileId:number):string{
 if(!api||!validShareTokenV2(token)||!mediaKind(kind)||!Number.isSafeInteger(fileId)||fileId<1)throw Error('Invalid shared media');
 return api+'/api/public/shared/'+encodeURIComponent(token)+'/'+kind+'/'+fileId;
}
export async function downloadSharedMp3V2(token:string,track:PlayableTrackV2,signal?:AbortSignal):Promise<void>{
 if(!Number.isSafeInteger(track.owner_id)||!Number.isSafeInteger(track.audio_file_id))throw Error('Invalid audio file');
 const response=await fetch(sharedPackMediaUrlV2(token,'audio',track.audio_file_id),{credentials:'include',cache:'no-store',signal});
 if(!response.ok)throw Error(response.status===404?'This audio is no longer available':'Unable to download MP3');
 const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 if(!['audio/mpeg','audio/mp3','audio/x-mpeg','audio/mpeg3','audio/x-mp3'].includes(mime)){
  await response.body?.cancel();
  throw Error('This project does not contain an MP3 file; conversion is not available');
 }
 const blob=await response.blob();
 if(!blob.size)throw Error('Empty audio file');
 if(signal?.aborted)throw Error('Download cancelled');
 saveBlobV2(blob,safeMp3NameV2(track.title));
}
function saveBlobV2(blob:Blob,name:string){
 const objectUrl=URL.createObjectURL(blob);
 try{
  const anchor=document.createElement('a');
  anchor.href=objectUrl;anchor.download=name;
  document.body.appendChild(anchor);anchor.click();anchor.remove();
 }finally{setTimeout(()=>URL.revokeObjectURL(objectUrl),30_000)}
}
export function safeMp3NameV2(title:string):string{
 const cleaned=title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'').replace(/[. ]+$/g,'').trim().slice(0,120);
 return (cleaned||'beat')+'.mp3';
}
export async function downloadAuthorizedMp3V2(track:PlayableTrackV2,signal?:AbortSignal):Promise<void>{
 if(!api||!Number.isSafeInteger(track.owner_id)||!Number.isSafeInteger(track.audio_file_id))throw Error('Invalid audio file');
 const response=await fetch(api+'/api/public/audio/'+track.owner_id+'/'+track.audio_file_id,{
  credentials:'include',cache:'no-store',signal
 });
 if(!response.ok)throw Error(response.status===404?'This audio is not available for download':'Unable to download MP3');
 const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 if(!['audio/mpeg','audio/mp3','audio/x-mpeg','audio/mpeg3','audio/x-mp3'].includes(mime)){
  await response.body?.cancel();
  throw Error('This project does not contain an MP3 file; conversion is not available');
 }
 const blob=await response.blob();
 if(!blob.size)throw Error('Empty audio file');
 if(signal?.aborted)throw Error('Download cancelled');
 const objectUrl=URL.createObjectURL(blob);
 try{
  const anchor=document.createElement('a');
  anchor.href=objectUrl;anchor.download=safeMp3NameV2(track.title);
  document.body.appendChild(anchor);anchor.click();anchor.remove();
 }finally{setTimeout(()=>URL.revokeObjectURL(objectUrl),30_000)}
}
