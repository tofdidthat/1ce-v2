// T124 draft: three top-bar navigations close to the pre-T121 header.
// No sidebar and no phone tab bar. Profile, Upload, Settings and the bell stay
// visible in the top bar; folders and the Home/World searches move per option:
//  a) Home/World tabs in the bar; search and folder chips stay on the page.
//  b) icons only, like before; Folders dropdown and a search toggle in the bar.
//  c) Home/World links plus one search field in the bar; folder shortcuts on Home.
import React,{useEffect,useRef,useState} from 'react';
import {ChevronDown,ChevronLeft,Folder,FolderPlus,Search,X} from 'lucide-react';
import NotificationsBellV2 from './notifications-bell-v2';
import './workspace-topnav-v2.css';

export type NavDraftV2='a'|'b'|'c';
type View='library'|'discover'|'upload'|'account'|'edit-profile'|'profile';
type FolderEntry={id:string;title:string;count:number};
type Icons={home:React.ReactNode;world:React.ReactNode;upload:React.ReactNode;settings:React.ReactNode};

const draftKey='onece:t124-nav';
/** ?nav=a|b|c picks the draft and keeps it for the next visits. */
export function readNavDraftV2():NavDraftV2{
 try{
  const fromUrl=new URLSearchParams(window.location.search).get('nav');
  if(fromUrl==='a'||fromUrl==='b'||fromUrl==='c'){localStorage.setItem(draftKey,fromUrl);return fromUrl;}
  const saved=localStorage.getItem(draftKey);
  return saved==='b'||saved==='c'?saved:'a';
 }catch{return 'a';}
}

function useDismiss(open:boolean,root:React.RefObject<HTMLElement|null>,close:()=>void){
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))close();};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')close();};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape);};
 },[open,root,close]);
}

function SearchField({value,onChange,placeholder,inputRef,autoFocus,onEscape}:{value:string;onChange:(value:string)=>void;placeholder:string;inputRef?:React.RefObject<HTMLInputElement|null>;autoFocus?:boolean;onEscape?:()=>void}){
 return <label className="v2-topnav-search" role="search">
  <Search size={16} aria-hidden="true"/>
  <input ref={inputRef} type="search" aria-label={placeholder} placeholder={placeholder} maxLength={120} value={value} autoFocus={autoFocus}
   onChange={event=>onChange(event.target.value)} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();if(value)onChange('');else onEscape?.();}}}/>
  {value?<button type="button" aria-label="Clear search" onClick={()=>onChange('')}><X size={15}/></button>:<kbd aria-hidden="true">/</kbd>}
 </label>;
}

function FoldersMenu({folders,activeFolder,onFolder,onCreateFolder}:{folders:FolderEntry[];activeFolder:string|null;onFolder:(id:string|null)=>void;onCreateFolder:(title:string)=>Promise<void>}){
 const [open,setOpen]=useState(false);
 const [creating,setCreating]=useState(false);
 const [name,setName]=useState('');
 const [error,setError]=useState('');
 const root=useRef<HTMLDivElement|null>(null);
 const close=React.useCallback(()=>{setOpen(false);setCreating(false);setName('');setError('');},[]);
 useDismiss(open,root,close);
 const active=folders.find(folder=>folder.id===activeFolder);
 const pick=(id:string|null)=>{onFolder(id);close();};
 const create=async(event:React.FormEvent)=>{
  event.preventDefault();
  const title=name.trim();if(!title)return;
  try{await onCreateFolder(title);close();}catch(caught){setError(caught instanceof Error?caught.message:'Unable to create folder');}
 };
 return <div className="v2-topnav-folders" ref={root}>
  <button type="button" className={'library-settings v2-topnav-folders-trigger'+(active?' is-on':'')} aria-haspopup="menu" aria-expanded={open}
   aria-label={active?'Folders, '+active.title+' open':'Folders'} title="Folders" onClick={()=>setOpen(value=>!value)}>
   <Folder aria-hidden="true"/><ChevronDown className="v2-topnav-caret" aria-hidden="true"/>
  </button>
  {open&&<div className="v2-topnav-popup" role="menu" aria-label="Folders">
   <p className="v2-topnav-popup-heading">Folders</p>
   <button type="button" role="menuitemradio" aria-checked={!activeFolder} className={!activeFolder?'is-on':''} onClick={()=>pick(null)}><Folder size={16} aria-hidden="true"/><span>All</span></button>
   {folders.map(folder=><button type="button" role="menuitemradio" aria-checked={folder.id===activeFolder} key={folder.id} className={folder.id===activeFolder?'is-on':''} onClick={()=>pick(folder.id)}>
    <Folder size={16} aria-hidden="true"/><span>{folder.title}</span><small>{folder.count}</small></button>)}
   {creating?<form className="v2-topnav-folder-form" onSubmit={event=>void create(event)}>
    <input autoFocus aria-label="Folder name" placeholder="Folder name" maxLength={80} value={name} onChange={event=>setName(event.target.value)}/>
    <button type="submit" disabled={!name.trim()}>Create</button>
    {error&&<p role="alert">{error}</p>}
   </form>:<button type="button" role="menuitem" className="is-new" onClick={()=>setCreating(true)}><FolderPlus size={16} aria-hidden="true"/><span>New folder</span></button>}
  </div>}
 </div>;
}

export function TopNavV2({draft,view,userId,picture,icons,onNavigate,showBack,onBack,folders,activeFolder,onFolder,onCreateFolder,query,onQuery}:{
 draft:NavDraftV2;view:View;userId?:number;picture:string|null;icons:Icons;onNavigate:(view:View)=>void;showBack:boolean;onBack:()=>void;
 folders:FolderEntry[];activeFolder:string|null;onFolder:(id:string|null)=>void;onCreateFolder:(title:string)=>Promise<void>;
 query:string;onQuery:(value:string)=>void;
}){
 const [searchOpen,setSearchOpen]=useState(false);
 const searchInput=useRef<HTMLInputElement|null>(null);
 const world=view==='discover';
 // Short labels fit the phone bar; the scope is in the name.
 const placeholder=world?'Search World':'Search Home';
 // "/" focuses the bar search in b and c (the page search is gone there).
 useEffect(()=>{
  if(draft==='a')return;
  const focus=(event:KeyboardEvent)=>{
   const target=event.target as HTMLElement|null;
   if(event.key!=='/'||event.metaKey||event.ctrlKey||event.altKey||target?.closest('input,textarea,select,[contenteditable=true]'))return;
   event.preventDefault();
   if(draft==='b')setSearchOpen(true);
   requestAnimationFrame(()=>searchInput.current?.focus());
  };
  document.addEventListener('keydown',focus);
  return()=>document.removeEventListener('keydown',focus);
 },[draft]);
 useEffect(()=>{if(query)setSearchOpen(true);},[query]);
 const tab=(id:'library'|'discover',label:string,icon:React.ReactNode,iconOnly=false)=>{
  const on=view===id;
  return <button type="button" className={'v2-topnav-tab'+(on?' is-on':'')} aria-current={on?'page':undefined} aria-label={iconOnly?label:undefined} title={label}
   onClick={()=>{if(id==='library')onFolder(null);onNavigate(id);}}>{icon}<span>{label}</span></button>;
 };
 const iconButton=(id:View,label:string,icon:React.ReactNode,extra='')=>
  <button type="button" className={'library-settings v2-topnav-icon'+(view===id?' is-on':'')+extra} aria-label={label} title={label} aria-current={view===id?'page':undefined}
   onClick={()=>{if(id==='library')onFolder(null);onNavigate(id);}}>{icon}</button>;
 return <header className={'onece-workspace-header v2-topnav v2-topnav-'+draft+(draft==='b'&&searchOpen?' has-search-row':'')} aria-label="Workspace header">
  <div className="onece-workspace-brand">
   {view==='edit-profile'&&showBack&&<button type="button" className="library-settings onece-workspace-back" aria-label="Go back" title="Back" onClick={onBack}><ChevronLeft aria-hidden="true"/></button>}
   <button type="button" className="onece-workspace-logo-home" aria-label="Go to Home" title="Home" onClick={()=>{onFolder(null);onNavigate('library');}}><img src="/1ce-logo.png" alt="1CE"/></button>
  </div>
  {draft==='a'&&<nav className="v2-topnav-tabs" aria-label="Main navigation">{tab('library','Home',icons.home)}{tab('discover','World',icons.world)}</nav>}
  {draft==='c'&&<div className="v2-topnav-middle">
   <nav className="v2-topnav-tabs is-links" aria-label="Main navigation">{tab('library','Home',icons.home)}{tab('discover','World',icons.world)}</nav>
   <SearchField value={query} onChange={value=>{onQuery(value);if(view!=='library'&&view!=='discover')onNavigate('library');}} placeholder={placeholder} inputRef={searchInput}/>
  </div>}
  <div className="onece-workspace-actions">
   {draft==='b'&&<>
    <button type="button" className={'library-settings v2-topnav-icon'+(searchOpen?' is-on':'')} aria-label={world?'Search World':'Search Home'} title="Search" aria-expanded={searchOpen}
     onClick={()=>{setSearchOpen(value=>!value);if(searchOpen)onQuery('');else requestAnimationFrame(()=>searchInput.current?.focus());}}><Search aria-hidden="true"/></button>
    {iconButton('library','Home',icons.home,' v2-topnav-home')}
    {iconButton('discover','World',icons.world)}
    <FoldersMenu folders={folders} activeFolder={activeFolder} onFolder={id=>{onFolder(id);onNavigate('library');}} onCreateFolder={onCreateFolder}/>
    <span className="v2-topnav-divider" aria-hidden="true"/>
   </>}
   <NotificationsBellV2 userId={userId} onNavigate={()=>onNavigate('library')}/>
   {iconButton('upload','Upload',icons.upload)}
   {iconButton('account','Settings',icons.settings)}
   <button type="button" className={'library-settings library-profile-trigger v2-topnav-icon'+(view==='profile'?' is-on':'')} title="My Profile" aria-label="My Profile" onClick={()=>onNavigate('profile')}>
    {picture?<img src={picture} alt="" referrerPolicy="no-referrer"/>:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2Z"/></svg>}
   </button>
  </div>
  {draft==='b'&&searchOpen&&<div className="v2-topnav-search-row">
   <SearchField value={query} onChange={value=>{onQuery(value);if(view!=='library'&&view!=='discover')onNavigate('library');}} placeholder={placeholder} inputRef={searchInput} onEscape={()=>setSearchOpen(false)}/>
  </div>}
 </header>;
}
