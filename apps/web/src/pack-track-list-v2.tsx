import React,{useEffect,useRef,useState} from 'react';
import type {LibraryBeatV2} from './project-read-v2';
import {packTrackDragPositionV2,packTrackRowOffsetV2,type PackTrackBoxV2} from './pack-track-order-v2';

type Props={
 tracks:LibraryBeatV2[];
 current:LibraryBeatV2|null;
 playing:boolean;
 reorderDisabled:boolean;
 onPlay:(beat:LibraryBeatV2)=>void;
 onOpen:(beat:LibraryBeatV2)=>void;
 onMenu:(event:React.MouseEvent,beat:LibraryBeatV2)=>void;
 onReorder?:(fromId:string,toId:string)=>void;
 /** T144: replaces the "•••" open button (share link page: per-track download). */
 renderAction?:(beat:LibraryBeatV2)=>React.ReactNode;
};
type Drag={
 pointerId:number;startY:number;from:number;to:number;row:HTMLLIElement;
 tracks:LibraryBeatV2[];boxes:PackTrackBoxV2[]|null;
};
type Preview={tracks:LibraryBeatV2[];boxes:PackTrackBoxV2[];from:number;to:number;settling:boolean};
const dragThreshold=6;

export default function PackTrackListV2({tracks,current,playing,reorderDisabled,onPlay,onOpen,onMenu,onReorder,renderAction}:Props){
 const list=useRef<HTMLOListElement|null>(null);
 const drag=useRef<Drag|null>(null);
 const suppressClick=useRef(false);
 const [preview,setPreview]=useState<Preview|null>(null);
 const visiblePreview=preview?.tracks===tracks?preview:null;
 const reorderable=Boolean(onReorder&&tracks.length>1&&!reorderDisabled);
 useEffect(()=>{
  if(!reorderDisabled&&!drag.current)setPreview(null);
 },[tracks,reorderDisabled]);

 const finishPointer=(pointerId:number,drop:boolean)=>{
  const active=drag.current;
  if(active?.pointerId!==pointerId)return;
  drag.current=null;
  const {row,boxes,from,to}=active;
  if(!boxes)return;
  suppressClick.current=true;
  row.style.removeProperty('--v2-track-pointer-offset');
  if(!drop||!reorderable||active.tracks!==tracks||from===to){setPreview(null);return;}
  setPreview({tracks,boxes,from,to,settling:true});
  onReorder?.(tracks[from].id,tracks[to].id);
 };
 const movePointer=(event:React.PointerEvent<HTMLButtonElement>)=>{
  const active=drag.current;
  if(active?.pointerId!==event.pointerId||!list.current||!reorderable||active.tracks!==tracks)return;
  const delta=event.pageY-active.startY;
  const starting=!active.boxes;
  if(starting&&Math.abs(delta)<dragThreshold)return;
  const boxes=active.boxes??Array.from(list.current.children,row=>{
   const rect=row.getBoundingClientRect();
   return {top:rect.top,height:rect.height};
  });
  active.boxes=boxes;
  const {offset,to}=packTrackDragPositionV2(boxes,active.from,delta);
  active.row.style.setProperty('--v2-track-pointer-offset',offset+'px');
  if(starting||to!==active.to){
   active.to=to;
   setPreview({tracks,boxes,from:active.from,to,settling:false});
  }
 };

 return <ol className={'beat-track-list'+(visiblePreview?' v2-track-reordering':'')} ref={list}>{tracks.map((beat,index)=>{
  const active=current?.id===beat.id&&current?.owner_id===beat.owner_id;
  const lifted=visiblePreview?.from===index;
  const followingPointer=lifted&&!visiblePreview.settling;
  const offset=visiblePreview?packTrackRowOffsetV2(visiblePreview.boxes,visiblePreview.from,visiblePreview.to,index):0;
  const rowClass=[active?'beat-track-active':'',lifted?'v2-track-lifted':'',followingPointer?'v2-track-following-pointer':''].filter(Boolean).join(' ');
  return <li key={beat.id} onContextMenu={event=>onMenu(event,beat)} className={rowClass}
   style={visiblePreview?{'--v2-track-offset':offset+'px'} as React.CSSProperties:undefined}>
   <button type="button" className={'beat-track-play'+(reorderable?' v2-track-title-draggable':'')}
    aria-label={(active&&playing?'Pause ':'Play ')+beat.title}
    aria-keyshortcuts={reorderable?'ArrowUp ArrowDown':undefined}
    title={reorderable?'Drag to reorder or use the arrow keys':undefined}
    onClick={event=>{
     if(suppressClick.current&&event.detail>0){suppressClick.current=false;return;}
     onPlay(beat);
    }}
    onKeyDown={event=>{
     if(event.key==='Escape'&&drag.current){
      const {pointerId}=drag.current;
      finishPointer(pointerId,false);
      if(event.currentTarget.hasPointerCapture(pointerId))event.currentTarget.releasePointerCapture(pointerId);
      return;
     }
     if(!reorderable||(event.key!=='ArrowUp'&&event.key!=='ArrowDown'))return;
     event.preventDefault();
     const next=tracks[index+(event.key==='ArrowUp'?-1:1)];
     if(next)onReorder?.(beat.id,next.id);
    }}
    onPointerDown={event=>{
     suppressClick.current=false;
     const row=event.currentTarget.closest('li');
     if(!reorderable||event.button!==0||!event.isPrimary||!row)return;
     event.currentTarget.setPointerCapture(event.pointerId);
     drag.current={pointerId:event.pointerId,startY:event.pageY,from:index,to:index,row,tracks,boxes:null};
    }}
    onPointerMove={movePointer}
    onPointerUp={event=>{movePointer(event);finishPointer(event.pointerId,true);}}
    onLostPointerCapture={event=>finishPointer(event.pointerId,false)}>
    <span className="beat-track-number">{active&&playing
     ?<span className="v2-track-mini-wave" aria-hidden="true"><span/><span/><span/><span/></span>
     :index+1}</span><span><strong>{beat.title}</strong>{Number(beat.version)>1&&<span className="v2-version-badge" title={'Version '+beat.version}>v{beat.version}</span>}</span>
   </button>
   <div className="beat-track-menu">{renderAction?renderAction(beat):<button type="button" aria-label={'Open '+beat.title} onClick={()=>onOpen(beat)}>•••</button>}</div>
  </li>;
 })}</ol>;
}
