import React,{useState} from 'react';
import {Folder,Plus,LoaderCircle} from 'lucide-react';
import {GlassDialogOverlayV2,GlassDialogSurfaceV2} from './glass-dialog-v2';
import type {LibraryFolderV2} from './project-read-v2';
import './folder-picker-v2.css';

const api=import.meta.env.VITE_API_URL;
export type FolderTargetV2={kind:'beat'|'pack';id:string;title:string};
async function request(path:string,method:string,body?:unknown){
 if(!api)throw Error('API is not configured');
 const response=await fetch(api+path,{method,credentials:'include',cache:'no-store',
  ...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(data.error||'Unable to update folder');
 return data;
}

// Adds one project to a folder, or creates a folder that already contains it.
export default function FolderPickerV2({target,folders,onClose,onChanged}:{target:FolderTargetV2;folders:LibraryFolderV2[];onClose:()=>void;onChanged:()=>void}){
 const [name,setName]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const add=async(folderId:string)=>{
  if(busy)return;
  setBusy(true);setError('');
  try{await request('/api/library/folders/'+folderId+'/items','POST',{items:[{kind:target.kind,id:target.id}]});onChanged();onClose();}
  catch(caught){setError(caught instanceof Error?caught.message:'Unable to add to folder');}
  finally{setBusy(false);}
 };
 const create=async(event:React.FormEvent)=>{
  event.preventDefault();
  const title=name.trim();
  if(!title||busy)return;
  setBusy(true);setError('');
  try{await request('/api/library/folders','POST',{title,items:[{kind:target.kind,id:target.id}]});onChanged();onClose();}
  catch(caught){setError(caught instanceof Error?caught.message:'Unable to create folder');}
  finally{setBusy(false);}
 };
 return <GlassDialogOverlayV2 className="v2-folder-overlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)onClose()}}>
  <GlassDialogSurfaceV2 className="v2-folder-dialog" role="dialog" aria-modal="true" aria-label="Add to folder" busy={busy} onDismiss={onClose}>
   <header className="v2-folder-header"><div><h2>Add to folder</h2><p>{target.title}</p></div><button type="button" aria-label="Close" disabled={busy} onClick={onClose}>×</button></header>
   <div className="v2-folder-list">
    {folders.map(folder=><button type="button" key={folder.id} className="v2-folder-item" disabled={busy} onClick={()=>void add(folder.id)}><Folder size={16}/><span>{folder.title}</span><small>{folder.item_count}</small></button>)}
    {!folders.length&&<p className="v2-folder-help">No folders yet. Create the first one below.</p>}
   </div>
   <form className="v2-folder-new" onSubmit={event=>void create(event)}>
    <input aria-label="New folder name" maxLength={80} placeholder="New folder" value={name} disabled={busy} onChange={event=>setName(event.target.value)}/>
    <button type="submit" className="v2-folder-create" disabled={busy||!name.trim()}>{busy?<LoaderCircle size={15}/>:<Plus size={15}/>}Create</button>
   </form>
   {error&&<p className="v2-folder-error" role="alert">{error}</p>}
  </GlassDialogSurfaceV2>
 </GlassDialogOverlayV2>;
}
