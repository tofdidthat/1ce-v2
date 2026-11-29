import React from 'react';
import {Bookmark,Download,Eye,EyeOff,FolderPlus,ListPlus,ShoppingBag,X} from 'lucide-react';
import CopyLinkIconV2 from './copy-link-icon-v2';
import ProjectCoverV2 from './project-cover-v2';
import type {LibraryBeatV2} from './project-read-v2';

type Props={
 beat:LibraryBeatV2;
 owner:boolean;
 published:boolean;
 saved:boolean;
 playing:boolean;
 error:string;
 onClose:()=>void;
 onPublish?:()=>void;
 onSave?:()=>void;
 onShare:()=>void;
 onQueue:()=>void;
 onDownload?:()=>void;
 onEdit:(action:'add'|'rename'|'cover')=>void;
};

export default function SingleBeatDetailV2({beat,owner,published,saved,playing,error,onClose,onPublish,onSave,onShare,onQueue,onDownload,onEdit}:Props){
 const action=(label:string,icon:React.ReactNode,click?:()=>void)=>(
  <button type="button" aria-label={label} title={label} onClick={click} disabled={!click}>{icon}</button>
 );
 const cover=<div className={'mask'+(playing?' is-playing':'')}>
  <div className="spin"><ProjectCoverV2 ownerId={beat.owner_id} fileId={beat.cover_file_id} title={beat.title} className="v2-item-cover"/></div>
  <div className="hole"><div className="hole-inner"/></div>
  {owner&&<button type="button" className="v2-beat-cover-edit" aria-label="Change beat cover" title="Change beat cover" onClick={()=>onEdit('cover')}/>}
 </div>;
 return <div className="beat-player-overlay v2-beat-overlay" onClick={onClose}>
  <div className="beat-player-widget v2-beat-widget" role="dialog" aria-label={beat.title} onClick={event=>event.stopPropagation()}>
   <button type="button" className="beat-player-close v2-beat-close" aria-label="Close beat details" title="Close beat details" autoFocus onClick={onClose}><X size={16} strokeWidth={1.8}/></button>
   <div className="card v2-music-card">
    {cover}
    <div className="info">
     <div className="track-info">
      <p className="artist">1CE</p>
      <h2 className="track">{owner?<button type="button" className="v2-beat-title-edit" aria-label={'Rename beat: '+beat.title} title="Rename beat" onClick={()=>onEdit('rename')}>{beat.title}</button>:beat.title}</h2>
     </div>
     <div className="v2-single-beat-actions" role="group" aria-label={'Actions for '+beat.title}>
      {owner?action(published?'Unpublish':'Publish',published?<EyeOff/>:<Eye/>,onPublish):action('Buy',<ShoppingBag/>)}
      {action(saved?'Unsave':'Save',<Bookmark fill={saved?'currentColor':'none'}/>,onSave)}
      {action('Copy Link',<CopyLinkIconV2/>,onShare)}
      {action('Add to Queue',<ListPlus/>,onQueue)}
      {owner&&action('Add To',<FolderPlus/>,()=>onEdit('add'))}
      {action(owner?'Download':'Download MP3',<Download/>,onDownload)}
     </div>
     {error&&<p className="v2-library-status" role="alert">{error}</p>}
    </div>
   </div>
  </div>
 </div>;
}
