// Keeps the multi-platform video draft (audio and editor settings) in this browser
// so a reload does not lose it. Stored per account in IndexedDB; never sent anywhere.
// Media and settings live under separate keys so editing does not rewrite large files.
// T126: front and background media are never kept. The editor opens without media;
// only files the user picks in this visit are used.
import type {VideoEditorState} from './video-editor-v2';

export type VideoAudioMode='original'|'replace';
export type UploadMediaDraftV2={audio:File|null};
export type UploadSettingsDraftV2={editor:VideoEditorState;videoAudioMode:VideoAudioMode};
export type UploadDraftV2=UploadMediaDraftV2&UploadSettingsDraftV2;

const DATABASE='onece-upload-draft-v2',STORE='drafts';

function openDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  if(typeof indexedDB==='undefined'){reject(Error('IndexedDB unavailable'));return;}
  const request=indexedDB.open(DATABASE,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}

async function run<T>(mode:IDBTransactionMode,work:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await openDatabase();
 try{
  return await new Promise<T>((resolve,reject)=>{
   const request=work(db.transaction(STORE,mode).objectStore(STORE));
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error);
  });
 }finally{db.close();}
}

const settingsKey=(userId:number)=>'user:'+userId;
const mediaKey=(userId:number)=>'user:'+userId+':media';
const file=(item:unknown)=>item instanceof File?item:null;
const record=(value:unknown)=>value&&typeof value==='object'?value as Record<string,unknown>:null;

export async function loadUploadDraftV2(userId:number):Promise<UploadDraftV2|null>{
 try{
  const settings=record(await run<unknown>('readonly',store=>store.get(settingsKey(userId))));
  if(!settings||!record(settings.editor))return null;
  // Drafts saved before the split kept the audio next to the settings. Any cover,
  // video or background saved by older versions is ignored.
  const media=record(await run<unknown>('readonly',store=>store.get(mediaKey(userId))))||settings;
  return {
   audio:file(media.audio),
   editor:settings.editor as VideoEditorState,
   videoAudioMode:settings.videoAudioMode==='replace'?'replace':'original'
  };
 }catch{return null;}
}

export async function saveUploadSettingsV2(userId:number,settings:UploadSettingsDraftV2):Promise<void>{
 try{await run('readwrite',store=>store.put(settings,settingsKey(userId)));}catch{/* storage full or blocked: keep working without a draft */}
}

/** Replaces the stored media, which also drops images or videos kept by older versions. */
export async function saveUploadMediaV2(userId:number,media:UploadMediaDraftV2):Promise<void>{
 try{await run('readwrite',store=>store.put({audio:media.audio},mediaKey(userId)));}catch{/* storage full or blocked: keep working without a draft */}
}
