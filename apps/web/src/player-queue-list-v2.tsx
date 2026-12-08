// Upcoming tracks in the player's queue popup: play, remove, and reorder by
// dragging the grip (or ArrowUp/ArrowDown on it). The owner keeps the queue.
import React,{useRef,useState} from 'react';
import {GripVertical,X} from 'lucide-react';
import {packTrackDragPositionV2,packTrackRowOffsetV2,type PackTrackBoxV2} from './pack-track-order-v2';
import {queueTrackKeyV2,type PlaybackQueueTrackV2} from './playback-queue-v2';

type Drag={key:string;pointerId:number;startY:number;from:number;to:number;offset:number;boxes:PackTrackBoxV2[]};

export default function PlayerQueueListV2({tracks,onPlay,onRemove,onMove}:{
 tracks:PlaybackQueueTrackV2[];
 onPlay:(track:PlaybackQueueTrackV2)=>void;
 onRemove:(key:string)=>void;
 onMove:(fromKey:string,toKey:string)=>void;
}){
 const list=useRef<HTMLOListElement|null>(null);
 const [drag,setDrag]=useState<Drag|null>(null);
 const start=(event:React.PointerEvent<HTMLButtonElement>,index:number)=>{
  if(event.button!==0||!list.current||tracks.length<2)return;
  event.preventDefault();
  const boxes=Array.from(list.current.children,row=>{const box=row.getBoundingClientRect();return {top:box.top,height:box.height};});
  event.currentTarget.setPointerCapture(event.pointerId);
  setDrag({key:queueTrackKeyV2(tracks[index]),pointerId:event.pointerId,startY:event.clientY,from:index,to:index,offset:0,boxes});
 };
 const move=(event:React.PointerEvent<HTMLButtonElement>)=>{
  if(!drag||event.pointerId!==drag.pointerId)return;
  const {offset,to}=packTrackDragPositionV2(drag.boxes,drag.from,event.clientY-drag.startY);
  setDrag({...drag,offset,to});
 };
 const end=(event:React.PointerEvent<HTMLButtonElement>,drop:boolean)=>{
  if(!drag||event.pointerId!==drag.pointerId)return;
  if(drop&&drag.to!==drag.from&&tracks[drag.to])onMove(drag.key,queueTrackKeyV2(tracks[drag.to]));
  setDrag(null);
 };
 const keyMove=(event:React.KeyboardEvent<HTMLButtonElement>,index:number)=>{
  const target=event.key==='ArrowUp'?index-1:event.key==='ArrowDown'?index+1:-1;
  if(target<0||target>=tracks.length)return;
  event.preventDefault();
  onMove(queueTrackKeyV2(tracks[index]),queueTrackKeyV2(tracks[target]));
 };
 return <ol ref={list} className={drag?'onece-queue-reordering':undefined}>
  {tracks.map((track,index)=>{
   const key=queueTrackKeyV2(track),dragging=drag?.key===key;
   const shift=drag?(dragging?drag.offset:packTrackRowOffsetV2(drag.boxes,drag.from,drag.to,index)):0;
   return <li key={key} className={dragging?'is-dragging':undefined} style={shift?{transform:'translateY('+shift+'px)'}:undefined}>
    <button type="button" className="onece-player-icon onece-queue-grip" title="Drag to reorder" aria-label={'Reorder '+track.title+', position '+(index+1)+' of '+tracks.length}
     onPointerDown={event=>start(event,index)} onPointerMove={move} onPointerUp={event=>end(event,true)} onPointerCancel={event=>end(event,false)}
     onKeyDown={event=>keyMove(event,index)}><GripVertical/></button>
    <button type="button" className="onece-queue-track" onClick={()=>onPlay(track)}><span>{String(index+1).padStart(2,'0')}</span><span>{track.title}</span></button>
    <button type="button" className="onece-player-icon onece-queue-remove" title="Remove from queue" aria-label={'Remove '+track.title+' from queue'} onClick={()=>onRemove(key)}><X/></button>
   </li>;
  })}
 </ol>;
}
