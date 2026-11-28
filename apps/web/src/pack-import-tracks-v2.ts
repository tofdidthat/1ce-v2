import type {LibraryBeatV2} from './project-read-v2';

export type PackImportTrackV2={
 audio:File;stems?:File;audioFileId?:number;stemsFileId?:number;attachmentAttempted?:boolean;
};
type TrackRequests={
 upload:(file:File,kind:'audio'|'stems')=>Promise<number>;
 attach:(audioFileId:number,stemsFileId:number|null)=>Promise<number>;
 read:()=>Promise<LibraryBeatV2[]>;
 signal:AbortSignal;
};

export async function importPackTrackV2(entry:PackImportTrackV2,tracks:LibraryBeatV2[],{upload,attach,read,signal}:TrackRequests){
 const audioFileId=entry.audioFileId??=await upload(entry.audio,'audio');
 const known=tracks.find(beat=>beat.audio_file_id===audioFileId);
 const retrying=entry.attachmentAttempted===true;
 const duplicateNotice=(beat:LibraryBeatV2)=>entry.audio.name+': same audio as '+beat.title+'. Kept one beat in the pack.'+
  (entry.stems?' The selected stems ZIP was not attached.':'');
 if(known&&!retrying)return {tracks,notice:duplicateNotice(known)};

 if(entry.stems)entry.stemsFileId??=await upload(entry.stems,'stems');
 signal.throwIfAborted();
 const stemsFileId=entry.stemsFileId??null;
 let added:number|undefined;
 let attachmentError:unknown;
 if(!known){
  entry.attachmentAttempted=true;
  try{added=await attach(audioFileId,stemsFileId)}
  catch(error){attachmentError=error}
  signal.throwIfAborted();
 }
 // A failed response may follow a committed association. Read the owner pack
 // before offering a retry. Repeating the same attachment is idempotent.
 let confirmed:LibraryBeatV2[];
 try{confirmed=known?tracks:await read()}
 catch(error){throw attachmentError??error}
 const beat=confirmed.find(item=>item.audio_file_id===audioFileId);
 if(!beat)throw attachmentError??Error('Unable to confirm beat in the pack');
 if(!retrying&&added===0)return {tracks:confirmed,notice:duplicateNotice(beat)};
 const notice=stemsFileId!==null&&beat.stems_file_id!==stemsFileId
  ?entry.audio.name+': the selected stems ZIP was not attached. The existing beat and its stems were kept.'
  :undefined;
 return {tracks:confirmed,notice};
}
