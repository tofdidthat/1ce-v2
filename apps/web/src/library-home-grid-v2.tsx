// Home grid: loading/empty states, folder chips and the pack/beat cards.
// It receives state from the data, player and multi-selection hooks.
import React from 'react';
import {Inbox} from 'lucide-react';
import ProjectCardV2 from './project-card-v2';
import type {LibraryBeatV2,LibraryPackV2} from './project-read-v2';
import type {useLibraryHomeDataV2} from './use-library-home-data-v2';
import type {useLibraryPlayerV2} from './use-library-player-v2';
import type {useHomeMultiSelectionV2} from './home-multi-selection-v2';

type BeatItem=LibraryBeatV2;
type PackItem=LibraryPackV2;

export default function LibraryHomeGridV2({home,player,multi,userId,active,onUpload,onOpenPack,onPlayPack,onOpenBeat,onPlayBeat,onShowPackMenu,onShowBeatMenu,onVersionFile,onWarmWaveform,onOpenPortal}:{
 home:ReturnType<typeof useLibraryHomeDataV2>;
 player:ReturnType<typeof useLibraryPlayerV2>;
 multi:ReturnType<typeof useHomeMultiSelectionV2>;
 userId?:number;
 active:boolean;
 onUpload:()=>void;
 onOpenPack:(pack:PackItem)=>void;
 onPlayPack:(pack:PackItem)=>void;
 onOpenBeat:(beat:BeatItem)=>void;
 onPlayBeat:(beat:BeatItem)=>void;
 onShowPackMenu:(event:React.MouseEvent,pack:PackItem)=>void;
 onShowBeatMenu:(event:React.MouseEvent,beat:BeatItem)=>void;
 onVersionFile:(beat:BeatItem,file:File)=>void;
 onWarmWaveform:(beat:BeatItem)=>void;
 onOpenPortal:(folder:{id:string;title:string})=>void;
}){
 const {visibleData,shownPacks,shownBeats,shownFolders,activeFolder,activeFolderItem,folderSize,folderBusy,deleteFolder,setActiveFolder,loading,error,empty,loadedViewerId}=home;
 if(loadedViewerId!==Number(userId))return loading||!error?<p className="v2-library-status">Loading your Home…</p>:null;
 if(empty)return <div className="library-empty"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 4v16M9 4v16M14 4l4 16"/></svg><h2>Your Home is empty</h2><button type="button" className="library-add-audio" onClick={onUpload}>Add Audio</button></div>;
 return <div className="v2-library-contents" ref={multi.grid} {...multi.handlers}>
  {(shownFolders.length>0||activeFolderItem)&&<div className="v2-folder-strip" role="navigation" aria-label="Folders">
   {shownFolders.map(folder=><span className={'v2-folder-chip-wrap'+(activeFolder===folder.id?' is-on':'')} key={folder.id}>
    <button type="button" className="v2-folder-chip" aria-pressed={activeFolder===folder.id} onClick={()=>setActiveFolder(current=>current===folder.id?null:folder.id)}>{folder.title}<small>{folderSize(folder.id)}</small></button>
    <button type="button" className="v2-folder-chip-remove" aria-label={'Delete folder '+folder.title} title="Delete folder" disabled={folderBusy} onClick={()=>void deleteFolder(folder)}>×</button>
   </span>)}
   {activeFolderItem&&<button type="button" className="v2-folder-receive" onClick={()=>onOpenPortal({id:activeFolderItem.id,title:activeFolderItem.title})}><Inbox size={13} aria-hidden="true"/>Receive files</button>}
  </div>}
 {multi.count>0&&<p className="v2-multi-count" role="status"><strong>{multi.count}</strong>{' '}<span>selected</span></p>}
 {!shownPacks.length&&!shownBeats.length&&<p className="v2-library-status v2-home-search-empty" role="status">{'This folder is empty. Use “Add to folder” on a beat or pack, or “Receive files” to get files from other people.'}</p>}
 <div className="beat-pack-grid">
  {shownPacks.map((p,index)=><ProjectCardV2 key={'pack-'+p.id} variant="library" selected={multi.selected.has('pack:'+p.id)} className={multi.dropTarget==='pack:'+p.id?'v2-multi-drop-target':''} project={{...p,kind:'pack'}} ownerId={userId} tone={index%3} secondary={p.track_count+' beats'} mergeEnabled={Boolean(active&&userId)} playing={player.activePackId===p.id&&player.current?.owner_id===p.owner_id&&player.playing} packCurrent={player.activePackId===p.id&&player.current?.owner_id===p.owner_id}
   onContextMenu={e=>onShowPackMenu(e,p)} onOpen={()=>onOpenPack(p)} onPlay={()=>onPlayPack(p)}/>)}
  {shownBeats.map((b,index)=><ProjectCardV2 key={'beat-'+b.id} variant="library" className={"beat-single-card"+(multi.dropTarget==='beat:'+b.id?" v2-multi-drop-target":"")} selected={multi.selected.has('beat:'+b.id)} project={{...b,kind:'beat'}} ownerId={userId} tone={(visibleData.packs.length+index)%3} secondary={b.created_at?new Date(b.created_at).toLocaleDateString('en-US',{month:'short',day:'2-digit'}):'Beat'} mergeEnabled={Boolean(active&&userId)} playing={player.current?.id===b.id&&player.playing} spinning={!!player.current&&player.current.id===b.id&&(player.current.owner_id??userId)===(b.owner_id??userId)}
   onContextMenu={e=>onShowBeatMenu(e,b)} onOpen={()=>onOpenBeat(b)} onPlay={()=>onPlayBeat(b)}
   onFileDrop={b.owner_id===userId?file=>onVersionFile(b,file):undefined}
   onPointerEnter={()=>onWarmWaveform(b)}
   onFocusCapture={()=>onWarmWaveform(b)}/>)}
 </div>
 </div>;
}
