import React,{useRef,useState} from 'react';
import {GripVertical} from 'lucide-react';
import type {LibraryBeatV2} from './project-read-v2';

type Props={
 tracks:LibraryBeatV2[];
 current:LibraryBeatV2|null;
 playing:boolean;
 reorderDisabled:boolean;
 onPlay:(beat:LibraryBeatV2)=>void;
 onOpen:(beat:LibraryBeatV2)=>void;
 onMenu:(event:React.MouseEvent,beat:LibraryBeatV2)=>void;
 onReorder?:(fromId:string,toId:string)=>void;
};
export default function PackTrackListV2({tracks,current,playing,reorderDisabled,onPlay,onOpen,onMenu,onReorder}:Props){
 const list=useRef<HTMLOListElement|null>(null);
 const drag=useRef<{pointerId:number;fromId:string}|null>(null);
 const [target,setTarget]=useState<string|null>(null);
 const targetAt=(x:number,y:number)=>{
  const row=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-pack-track]');
  return row?.parentElement===list.current?row?.dataset.packTrack:undefined;
 };
 const resetDrag=()=>{drag.current=null;setTarget(null);};
 return <ol className="beat-track-list" ref={list}>{tracks.map((beat,index)=>{
  const active=current?.id===beat.id&&current?.owner_id===beat.owner_id;
  return <li key={beat.id} data-pack-track={beat.id} onContextMenu={event=>onMenu(event,beat)}
   className={[active?'beat-track-active':'',target===beat.id?'v2-track-drop-target':''].filter(Boolean).join(' ')}>
   {onReorder&&tracks.length>1&&<button type="button" className="v2-track-reorder" disabled={reorderDisabled}
    aria-label={'Reorder '+beat.title} title="Drag to reorder or use the arrow keys"
    onKeyDown={event=>{
     if(event.key!=='ArrowUp'&&event.key!=='ArrowDown')return;
     event.preventDefault();
     const next=tracks[index+(event.key==='ArrowUp'?-1:1)];
     if(next)onReorder(beat.id,next.id);
    }}
    onPointerDown={event=>{
     if(event.button!==0||!event.isPrimary||reorderDisabled)return;
     event.currentTarget.setPointerCapture(event.pointerId);
     drag.current={pointerId:event.pointerId,fromId:beat.id};
    }}
    onPointerMove={event=>{
     if(drag.current?.pointerId!==event.pointerId)return;
     const id=targetAt(event.clientX,event.clientY);
     setTarget(id&&id!==drag.current.fromId?id:null);
    }}
    onPointerUp={event=>{
     const activeDrag=drag.current;
     if(activeDrag?.pointerId!==event.pointerId)return;
     const id=targetAt(event.clientX,event.clientY);
     resetDrag();
     if(id&&id!==activeDrag.fromId)onReorder(activeDrag.fromId,id);
    }}
    onLostPointerCapture={resetDrag}>
    <GripVertical size={16} aria-hidden="true"/>
   </button>}
   <button type="button" className="beat-track-play" onClick={()=>onPlay(beat)} aria-label={(active&&playing?'Pause ':'Play ')+beat.title}>
    <span className="beat-track-number">{active&&playing?'▥':index+1}</span><span><strong>{beat.title}</strong></span>
   </button>
   <div className="beat-track-menu"><button type="button" aria-label={'Open '+beat.title} onClick={()=>onOpen(beat)}>•••</button></div>
  </li>;
 })}</ol>;
}
