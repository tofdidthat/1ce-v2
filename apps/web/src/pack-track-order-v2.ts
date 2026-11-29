import type {PlaybackQueueTrackV2} from './playback-queue-v2';

const api=import.meta.env.VITE_API_URL;

export function movePackTrackV2<T extends {id:string}>(tracks:T[],fromId:string,toId:string):T[]{
 const from=tracks.findIndex(track=>track.id===fromId),to=tracks.findIndex(track=>track.id===toId);
 if(from===-1||to===-1||from===to)return tracks;
 const next=[...tracks];
 const [track]=next.splice(from,1);
 next.splice(to,0,track);
 return next;
}

export type PackTrackBoxV2={top:number;height:number};
export function packTrackDragPositionV2(boxes:PackTrackBoxV2[],from:number,delta:number){
 const source=boxes[from],last=boxes[boxes.length-1];
 const offset=Math.max(boxes[0].top-source.top,Math.min(delta,last.top+last.height-source.height-source.top));
 const leadingEdge=source.top+(offset>0?source.height:0)+offset;
 let to=from;
 if(offset<0){
  while(to>0&&leadingEdge<=boxes[to-1].top+boxes[to-1].height/2)to--;
 }else if(offset>0){
  while(to<boxes.length-1&&leadingEdge>=boxes[to+1].top+boxes[to+1].height/2)to++;
 }
 return {offset,to};
}

export function packTrackRowOffsetV2(boxes:PackTrackBoxV2[],from:number,to:number,index:number){
 const source=boxes[from],target=boxes[to];
 if(index===from)return target.top-source.top+(to>from?target.height-source.height:0);
 if(from<index&&index<=to)return -source.height;
 if(to<=index&&index<from)return source.height;
 return 0;
}

export async function savePackTrackOrderV2(packId:string,previousBeatIds:string[],beatIds:string[],signal:AbortSignal){
 if(!api)throw Error('Library API is not configured');
 const response=await fetch(api+'/api/library/projects/pack/'+encodeURIComponent(packId)+'/order',{
  method:'PATCH',credentials:'include',signal,headers:{'Content-Type':'application/json'},
  body:JSON.stringify({previousBeatIds,beatIds})
 });
 const result=await response.json().catch(()=>null);
 if(!response.ok||!Array.isArray(result?.beatIds)||result.beatIds.length!==beatIds.length||
  !beatIds.every((id,index)=>id===result.beatIds[index]))throw Error(result?.error||'Unable to save the track order');
}

export function syncPackPlaybackOrderV2(queue:PlaybackQueueTrackV2[],ownerId:number,packId:string,beatIds:string[]){
 const belongs=(track:PlaybackQueueTrackV2)=>track.owner_id===ownerId&&track.queue_pack_id===packId;
 const members=new Map(queue.filter(belongs).map(track=>[track.id,track]));
 if(members.size<2)return queue;
 const ordered=beatIds.flatMap(id=>members.has(id)?[members.get(id)!]:[]);
 if(ordered.length!==members.size)return queue;
 let index=0;
 return queue.map(track=>belongs(track)?ordered[index++]:track);
}
