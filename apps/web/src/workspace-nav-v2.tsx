// T121 navigation: desktop sidebar (Home, World, Upload, folders), account menu
// on the photo (Profile, Settings, Log out) and the phone tab bar
// (Home, World, +, Folders, You). Views and routes stay in WorkspaceV2.
import React,{useEffect,useRef,useState} from 'react';
import {Folder,FolderPlus,PanelLeftClose,PanelLeftOpen,Plus,UserRound,Settings,LogOut} from 'lucide-react';
import './workspace-nav-v2.css';

export type NavViewV2='library'|'discover'|'upload'|'account'|'edit-profile'|'profile';
export type NavItemV2={id:NavViewV2;label:string;icon:React.ReactNode};
export type NavFolderV2={id:string;title:string;count:number};
type Account={name?:string|null;username?:string|null};

const collapsedKey='onece:sidebar-collapsed';
export function readSidebarCollapsedV2(){try{return localStorage.getItem(collapsedKey)==='1';}catch{return false;}}
export function saveSidebarCollapsedV2(value:boolean){try{localStorage.setItem(collapsedKey,value?'1':'0');}catch{/* keep the choice for this visit only */}}

/** Closes a popup on outside pointer or Escape. */
function useDismiss(open:boolean,root:React.RefObject<HTMLElement|null>,close:()=>void){
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))close();};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')close();};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape);};
 },[open,root,close]);
}

function NewFolderForm({onCreate,onDone}:{onCreate:(title:string)=>Promise<void>;onDone:()=>void}){
 const [name,setName]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const submit=async(event:React.FormEvent)=>{
  event.preventDefault();
  const title=name.trim();
  if(!title||busy)return;
  setBusy(true);setError('');
  try{await onCreate(title);onDone();}
  catch(caught){setError(caught instanceof Error?caught.message:'Unable to create folder');}
  finally{setBusy(false);}
 };
 return <form className="v2-nav-folder-form" onSubmit={event=>void submit(event)}>
  <input autoFocus aria-label="Folder name" placeholder="Folder name" maxLength={80} value={name} disabled={busy}
   onChange={event=>setName(event.target.value)} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();onDone();}}}/>
  <button type="submit" disabled={busy||!name.trim()}>{busy?'…':'Create'}</button>
  {error&&<p role="alert">{error}</p>}
 </form>;
}

export function SidebarV2({items,view,folders,activeFolder,collapsed,onToggle,onNavigate,onFolder,onCreateFolder}:{
 items:NavItemV2[];view:NavViewV2;folders:NavFolderV2[];activeFolder:string|null;collapsed:boolean;
 onToggle:()=>void;onNavigate:(view:NavViewV2)=>void;onFolder:(id:string|null)=>void;onCreateFolder:(title:string)=>Promise<void>;
}){
 const [creating,setCreating]=useState(false);
 return <aside className={'v2-sidebar'+(collapsed?' is-collapsed':'')} aria-label="Sidebar">
  <div className="v2-sidebar-top">
   <button type="button" className="v2-sidebar-logo" aria-label="Go to Home" title="Home" onClick={()=>{onFolder(null);onNavigate('library');}}><img src="/1ce-logo.png" alt="1CE"/></button>
   <button type="button" className="v2-sidebar-collapse" aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} title={collapsed?'Expand sidebar':'Collapse sidebar'} aria-expanded={!collapsed} onClick={onToggle}>
    {collapsed?<PanelLeftOpen size={18} aria-hidden="true"/>:<PanelLeftClose size={18} aria-hidden="true"/>}
   </button>
  </div>
  <nav className="v2-sidebar-nav" aria-label="Main navigation">
   {items.map(item=>{
    const on=view===item.id&&!(item.id==='library'&&activeFolder);
    return <button key={item.id} type="button" className={'v2-sidebar-item'+(on?' is-on':'')} aria-current={on?'page':undefined} title={item.label}
     onClick={()=>{if(item.id==='library')onFolder(null);onNavigate(item.id);}}>{item.icon}<span>{item.label}</span></button>;
   })}
  </nav>
  <div className="v2-sidebar-folders" role="group" aria-label="Folders">
   <p className="v2-sidebar-heading">Folders</p>
   {folders.map(folder=>{
    const on=view==='library'&&activeFolder===folder.id;
    return <button key={folder.id} type="button" className={'v2-sidebar-folder'+(on?' is-on':'')} aria-current={on?'page':undefined} title={folder.title}
     onClick={()=>{onFolder(folder.id);onNavigate('library');}}><Folder size={17} aria-hidden="true"/><span>{folder.title}</span><small>{folder.count}</small></button>;
   })}
   {creating&&!collapsed?<NewFolderForm onCreate={async title=>{await onCreateFolder(title);onNavigate('library');}} onDone={()=>setCreating(false)}/>:
    <button type="button" className="v2-sidebar-folder is-new" title="New folder" onClick={()=>{if(collapsed)onToggle();setCreating(true);}}><FolderPlus size={17} aria-hidden="true"/><span>New folder</span></button>}
  </div>
 </aside>;
}

export function AvatarMenuV2({user,picture,onNavigate,onLogout}:{user:Account|null;picture:string|null;onNavigate:(view:NavViewV2)=>void;onLogout:()=>Promise<void>}){
 const [open,setOpen]=useState(false);
 const [error,setError]=useState('');
 const root=useRef<HTMLDivElement|null>(null);
 const close=React.useCallback(()=>setOpen(false),[]);
 useDismiss(open,root,close);
 const go=(view:NavViewV2)=>{setOpen(false);onNavigate(view);};
 return <div className="v2-avatar-menu" ref={root}>
  <button type="button" className="library-settings library-profile-trigger" title="Account" aria-label="Account menu" aria-haspopup="menu" aria-expanded={open} onClick={()=>{setError('');setOpen(value=>!value);}}>
   {picture ? <img src={picture} alt="" referrerPolicy="no-referrer"/> : <UserRound size={22} strokeWidth={1.7} aria-hidden="true"/>}
  </button>
  {open&&<div className="v2-avatar-popup" role="menu" aria-label="Account">
   {(user?.name||user?.username)&&<div className="v2-avatar-who"><b>{user?.name||user?.username}</b>{user?.username&&<small>@{user.username}</small>}</div>}
   <button type="button" role="menuitem" onClick={()=>go('profile')}><UserRound size={16} aria-hidden="true"/>Profile</button>
   <button type="button" role="menuitem" onClick={()=>go('account')}><Settings size={16} aria-hidden="true"/>Settings</button>
   <button type="button" role="menuitem" className="is-danger" onClick={()=>{setError('');void onLogout().catch(caught=>setError(caught instanceof Error?caught.message:'Could not log out'));}}><LogOut size={16} aria-hidden="true"/>Log out</button>
   {error&&<p className="v2-avatar-error" role="alert">{error}</p>}
  </div>}
 </div>;
}

export function MobileTabBarV2({view,picture,folders,activeFolder,onNavigate,onFolder,onCreateFolder,onLogout,homeIcon,worldIcon}:{
 view:NavViewV2;picture:string|null;folders:NavFolderV2[];activeFolder:string|null;
 onNavigate:(view:NavViewV2)=>void;onFolder:(id:string|null)=>void;onCreateFolder:(title:string)=>Promise<void>;onLogout:()=>Promise<void>;
 homeIcon:React.ReactNode;worldIcon:React.ReactNode;
}){
 const [sheet,setSheet]=useState<'folders'|'you'|null>(null);
 const [creating,setCreating]=useState(false);
 const [error,setError]=useState('');
 const root=useRef<HTMLDivElement|null>(null);
 const close=React.useCallback(()=>{setSheet(null);setCreating(false);},[]);
 useDismiss(sheet!==null,root,close);
 useEffect(close,[view,close]);
 const go=(next:NavViewV2)=>{close();onNavigate(next);};
 const tab=(id:string,label:string,icon:React.ReactNode,on:boolean,onClick:()=>void,extra:Record<string,unknown>={})=>
  <button type="button" className={'v2-mobile-tab'+(on?' is-active':'')} aria-current={on&&!extra['aria-expanded']?'page':undefined} onClick={onClick} {...extra} key={id}>{icon}<span>{label}</span></button>;
 return <div className="v2-mobile-nav" ref={root}>
  {sheet==='folders'&&<div className="v2-mobile-sheet" role="dialog" aria-label="Folders">
   <p className="v2-sidebar-heading">Folders</p>
   <button type="button" className={'v2-sidebar-folder'+(view==='library'&&!activeFolder?' is-on':'')} onClick={()=>{onFolder(null);go('library');}}><Folder size={17} aria-hidden="true"/><span>All</span></button>
   {folders.map(folder=><button key={folder.id} type="button" className={'v2-sidebar-folder'+(view==='library'&&activeFolder===folder.id?' is-on':'')} onClick={()=>{onFolder(folder.id);go('library');}}><Folder size={17} aria-hidden="true"/><span>{folder.title}</span><small>{folder.count}</small></button>)}
   {creating?<NewFolderForm onCreate={async title=>{await onCreateFolder(title);go('library');}} onDone={()=>setCreating(false)}/>:
    <button type="button" className="v2-sidebar-folder is-new" onClick={()=>setCreating(true)}><FolderPlus size={17} aria-hidden="true"/><span>New folder</span></button>}
  </div>}
  {sheet==='you'&&<div className="v2-mobile-sheet" role="menu" aria-label="You">
   <button type="button" role="menuitem" className="v2-sidebar-folder" onClick={()=>go('profile')}><UserRound size={17} aria-hidden="true"/><span>Profile</span></button>
   <button type="button" role="menuitem" className="v2-sidebar-folder" onClick={()=>go('account')}><Settings size={17} aria-hidden="true"/><span>Settings</span></button>
   <button type="button" role="menuitem" className="v2-sidebar-folder is-danger" onClick={()=>{setError('');void onLogout().catch(caught=>setError(caught instanceof Error?caught.message:'Could not log out'));}}><LogOut size={17} aria-hidden="true"/><span>Log out</span></button>
   {error&&<p className="v2-avatar-error" role="alert">{error}</p>}
  </div>}
  <nav className="v2-mobile-tabbar" aria-label="Primary">
   {tab('library','Home',homeIcon,view==='library'&&sheet===null,()=>{onFolder(null);go('library');})}
   {tab('discover','World',worldIcon,view==='discover'&&sheet===null,()=>go('discover'))}
   <button type="button" className={'v2-mobile-tab v2-mobile-tab-plus'+(view==='upload'?' is-active':'')} aria-label="Upload" aria-current={view==='upload'?'page':undefined} onClick={()=>go('upload')}><span className="v2-mobile-plus"><Plus size={20} aria-hidden="true"/></span></button>
   {tab('folders','Folders',<Folder size={21} strokeWidth={1.7} aria-hidden="true"/>,sheet==='folders',()=>{setCreating(false);setSheet(value=>value==='folders'?null:'folders');},{'aria-expanded':sheet==='folders','aria-haspopup':'dialog'})}
   {tab('you','You',picture?<img className="v2-mobile-avatar" src={picture} alt="" referrerPolicy="no-referrer"/>:<UserRound size={21} strokeWidth={1.7} aria-hidden="true"/>,sheet==='you'||view==='profile'||view==='account',()=>setSheet(value=>value==='you'?null:'you'),{'aria-expanded':sheet==='you','aria-haspopup':'menu'})}
  </nav>
 </div>;
}
