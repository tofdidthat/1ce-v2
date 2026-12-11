import type {DragEvent} from 'react';
import {uploadPublishingFile} from './upload-file-v2';
import {apiBase,apiFetch} from './api-client-v2';

export function isAudioFileDrag(event:DragEvent):boolean{
 return Array.from(event.dataTransfer.types).includes('Files');
}
export async function addFilesToOwnedPack(packId:string,files:File[],signal:AbortSignal,onProgress:(message:string)=>void):Promise<{added:number;errors:string[]}>{
 if(!apiBase)throw Error('Upload API is not configured');
 let added=0;const errors:string[]=[];
 for(const [index,file] of files.entries()){
  if(signal.aborted)break;
  if(!/\.(mp3|wav)$/i.test(file.name)){errors.push(file.name+': MP3 or WAV required');continue;}
  try{
   onProgress('Adding '+(index+1)+'/'+files.length+': '+file.name);
   const audioFileId=await uploadPublishingFile(apiBase,file,'audio',signal,onProgress);
   const title=file.name.replace(/\.(mp3|wav)$/i,'').trim();
   const result=await apiFetch('/api/library/projects/pack/'+encodeURIComponent(packId)+'/audio',{
    method:'POST',signal,json:{audioFileId,title},error:'Unable to add beat to pack'});
   if(typeof result.added!=='number')throw Error(result.error||'Unable to add beat to pack');
   added+=result.added;
  }catch(error){
   if(signal.aborted)break;
   errors.push(file.name+': '+(error instanceof Error?error.message:'Upload failed'));
  }
 }
 return {added,errors};
}
