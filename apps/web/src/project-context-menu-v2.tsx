import React from 'react';
import {ShoppingBag,Bookmark,Eye,EyeOff,ListPlus,FolderPlus,Pencil,Image as ImageIcon,Download,Layers,FolderMinus,Trash2,ChevronRight} from 'lucide-react';
import type {ContextProject,ProjectAction} from './project-action-dialog-v2';
import './project-context-menu-v2.css';
import CopyLinkIconV2 from './copy-link-icon-v2';
import {useOwnedStemsV2} from './use-owned-stems-v2';
export default function ProjectContextMenuV2({project,x,y,preferAbove=false,owner,published,saved,onPublish,onSave,onShare,onQueue,onDownload,onRemoveFromPack,onHomeVisibility,homeVisible,onAction}:{project:ContextProject;x?:number;y?:number;preferAbove?:boolean;owner:boolean;published:boolean;saved:boolean;onPublish?:()=>void;onSave?:()=>void;onShare?:()=>void;onQueue?:()=>void;onDownload?:()=>void;onRemoveFromPack?:()=>void;onHomeVisibility?:()=>void;homeVisible?:boolean;onAction:(action:ProjectAction)=>void}){
 const inline=x===undefined||y===undefined;
 const ownsBeat=owner&&project.kind==='beat';
 const {state:stems,refresh}=useOwnedStemsV2(ownsBeat?project.id:undefined);
 const menuRef=React.useRef<HTMLDivElement|null>(null);
 React.useLayoutEffect(()=>{
  if(!preferAbove||inline||x===undefined||y===undefined||!menuRef.current)return;
  const node=menuRef.current;
  const place=()=>{
   const bounds=node.getBoundingClientRect();
   node.style.top=Math.max(8,Math.min(y-bounds.height-6,window.innerHeight-bounds.height-8))+'px';
   node.style.left=Math.max(8,Math.min(x,window.innerWidth-bounds.width-8))+'px';
  };
  place();
  const observer=new ResizeObserver(place);observer.observe(node);
  return()=>observer.disconnect();
 },[preferAbove,inline,x,y]);
 const item=(label:string,icon:React.ReactNode,click?:()=>void,disabled=false,danger=false,trailingIcon?:React.ReactNode)=><button type="button" role={inline?undefined:'menuitem'} className={'v2-context-action'+(danger?' v2-context-danger':'')} disabled={disabled} onClick={click}>{icon}<span>{label}</span>{trailingIcon}</button>;
 return <div ref={menuRef} className={'v2-context-menu'+(inline?' v2-context-inline':'')} role={inline?'group':'menu'} aria-label={'Actions for '+project.title} style={inline?undefined:preferAbove?{position:'fixed',left:8,top:8,maxHeight:'calc(100dvh - 16px)',overflowY:'auto',zIndex:10050}:{position:'fixed',left:Math.max(8,Math.min(x,window.innerWidth-280)),top:Math.max(8,Math.min(y,window.innerHeight-460)),zIndex:1000}} onPointerDown={e=>e.stopPropagation()} onContextMenu={e=>e.preventDefault()}>
  {!owner&&project.kind==='beat'&&<>{item('Buy',<ShoppingBag size={17}/>,undefined,true)}<div className="v2-context-separator" role="separator"/></>}
  {owner&&<>{item(published?'Unpublish':'Publish',published?<EyeOff size={17}/>:<Eye size={17}/>,onPublish,!onPublish)}<div className="v2-context-separator"/></>}
  {item(saved?'Unsave':'Save',<Bookmark size={17} fill={saved?'currentColor':'none'}/>,onSave,!onSave)}
  {item('Copy link',<CopyLinkIconV2 size={17}/>,onShare,!onShare)}
  {item('Add to queue',<ListPlus size={17}/>,onQueue,!onQueue)}
  {!owner&&<><div className="v2-context-separator"/>{item('Download MP3',<Download size={17}/>,onDownload,!onDownload)}</>}
  {owner&&<>{item('Add to...',<FolderPlus size={17}/>,()=>onAction('add'),false,false,<ChevronRight className="v2-context-chevron" size={15}/>)}
   <div className="v2-context-separator"/>
   {item('Rename',<Pencil size={17}/>,()=>onAction('rename'))}
   {item('Change cover',<ImageIcon size={17}/>,()=>onAction('cover'))}
   {item(project.kind==='pack'?'Download':'Download MP3',<Download size={17}/>,onDownload,!onDownload)}
   {ownsBeat&&(stems.status==='ready'
    ?item(stems.fileId===null?'Upload Stems':'Download Stems',<Layers size={17}/>,()=>onAction('stems'))
    :stems.status==='error'
     ?item('Retry loading stems',<Layers size={17}/>,refresh)
     :item('Checking stems…',<Layers size={17}/>,undefined,true))}
   {ownsBeat&&onRemoveFromPack&&item('Remove from pack',<FolderMinus size={17}/>,onRemoveFromPack)}
   <div className="v2-context-separator"/>
   {ownsBeat&&onHomeVisibility&&item(homeVisible===false?'Add to Home':'Remove from Home',homeVisible===false?<Eye size={17}/>:<EyeOff size={17}/>,onHomeVisibility)}
   {item('Delete',<Trash2 size={17}/>,()=>onAction('delete'),false,true)}</>}
 </div>;
}
