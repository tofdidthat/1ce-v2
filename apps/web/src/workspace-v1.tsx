// Ported from v1 src/workspace/WorkspaceShell.jsx and src/playback.jsx.
// Deliberately isolated from all v1 services, storage keys and databases.
import React,{useEffect,useState,useRef} from 'react';
import {House} from 'lucide-react';
import {ChevronLeft} from 'lucide-react';
import {useNavigate,useLocation} from 'react-router-dom';
import './workspace-v1.css';
import LibraryUploadV2,{type PackImportV2} from './library-upload-v1';
import {subscribeV2DataChanges,subscribeV2Resume,notifyV2DataChanged} from './data-refresh-v2';
import LibraryItemsV2 from './library-items-v2';
import {parseProjectDeepLinkV2} from './shared-project-navigation-v2';
import PublicProfileV2 from './public-profile-v2';
import WorldV2 from './world-v2';
import NotificationsBellV2 from './notifications-bell-v2';
import {ProjectFlagsProviderV2} from './project-flags-v2';
import {ProjectCoverCacheProviderV2} from './project-cover-v2';
import {ProjectMergeDragProviderV2} from './project-merge-drag-v2';
import AccountSettingsV2 from './account-settings-v2';
import {profilePictureV2} from './profile-picture-v2';
import {isAccountUserV2,type AccountUserV2} from './account-identity-v2';
import {SidebarV2,AvatarMenuV2,MobileTabBarV2,readSidebarCollapsedV2,saveSidebarCollapsedV2,type NavFolderV2} from './workspace-nav-v2';
type WorkspaceView='library'|'discover'|'upload'|'account'|'edit-profile'|'profile';
function HomeMark() {
  // Home navigation uses a house. The Catalog tab retains its own 3-stroke glyph.
  return <House className="w-5 h-5" size={22} strokeWidth={1.7} aria-hidden="true"/>;
}
function GlobeMark({ className = 'w-5 h-5' }:{className?:string}) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></svg>
}
function UploadMark() {
  return <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V3" /><path d="m7 8 5-5 5 5" /><path d="M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></svg>
}
function SettingsMark(){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831 2.34 2.34 0 0 1 2.33-4.033 2.34 2.34 0 0 0 3.32-1.915" /><circle cx="12" cy="12" r="3" /></svg>}

function HeaderV2({view,user,onNavigate,showBack,onBack,onLogout}:{view:WorkspaceView;user:AccountUserV2|null;onNavigate:(next:WorkspaceView)=>void;showBack:boolean;onBack:()=>void;onLogout:()=>Promise<void>}){
 const picture=profilePictureV2(user);
 return <>
 <style>{`.onece-workspace-header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 50;
  box-sizing: border-box;
  height: calc(80px + env(safe-area-inset-top));
  padding: calc(18px + env(safe-area-inset-top)) max(64px, env(safe-area-inset-right)) 18px max(64px, env(safe-area-inset-left));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  background: transparent;
  isolation: isolate;
}
.onece-workspace-header::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: rgba(9, 8, 14, .94);
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 calc(100% - 20px), rgba(0, 0, 0, .85) calc(100% - 14px), rgba(0, 0, 0, .3) calc(100% - 7px), transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, #000 calc(100% - 20px), rgba(0, 0, 0, .85) calc(100% - 14px), rgba(0, 0, 0, .3) calc(100% - 7px), transparent 100%);
}
@supports ((backdrop-filter: blur(10px)) or (-webkit-backdrop-filter: blur(10px))) {
  .onece-workspace-header::before {
    background: linear-gradient(to bottom, rgba(9, 8, 14, .92) 0%, rgba(9, 8, 14, .82) calc(100% - 20px));
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
  }
}
.onece-workspace-brand { display: flex; align-items: center; gap: 14px; width: auto; height: 48px; min-width: 0; flex: 0 1 auto; transform: translateY(6px); }
.onece-workspace-brand img { display: block; width: 120px; height: 44px; max-width: 100%; object-fit: contain; object-position: left center; }
.onece-workspace-logo-home { display: flex; align-items: center; justify-content: flex-start; width: 120px; max-width: min(120px, 30vw); height: 48px; padding: 0; margin: 0; border: 0; background: transparent; color: inherit; cursor: pointer; }
.onece-workspace-logo-home:focus-visible { outline: 2px solid #a78bfa; outline-offset: 4px; border-radius: 4px; }
.onece-workspace-actions { display: flex; align-items: center; flex: 0 0 auto; gap: 12px; height: 48px; transform: translateY(6px); }
 .onece-workspace-header .onece-workspace-back { color:#e0dce8; }
 .onece-workspace-header .onece-workspace-back svg { width:19px;height:19px; }
.onece-workspace-header .library-profile-trigger > img { display: block; flex-shrink: 0; width: 22px; height: 22px; border-radius: 50%; object-fit: cover; }
.onece-workspace-shell .library-page > .library-header { visibility: hidden; pointer-events: none; }
.onece-workspace-shell:not(.onece-library-view) > main { padding-top: calc(80px + env(safe-area-inset-top)); }
/* Apply the approved Profile reference geometry to all desktop workspaces. */
@media (min-width: 681px) {
  .onece-workspace-header {
    padding-left: max(80px, env(safe-area-inset-left));
    padding-right: max(80px, env(safe-area-inset-right));
  }
  .onece-workspace-brand, .onece-workspace-actions { transform: translateY(18px); }
  .onece-workspace-actions { gap: 8px; }
}
@media (max-width: 600px) {
  .onece-workspace-header { height: calc(76px + env(safe-area-inset-top)); padding: calc(16px + env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) 16px max(16px, env(safe-area-inset-left)); gap: 12px; }
  .onece-workspace-shell:not(.onece-library-view) > main { padding-top: calc(76px + env(safe-area-inset-top)); }
  .onece-workspace-brand, .onece-workspace-actions { transform: translateY(4px); }
}
`}</style>
 {view==='profile'?null:<header className="onece-workspace-header" aria-label="Workspace header">
 <div className="onece-workspace-brand">{view==='edit-profile'&&showBack&&<button type="button" className="library-settings onece-workspace-back" aria-label="Go back" title="Back" onClick={onBack}><ChevronLeft aria-hidden="true"/></button>}<button type="button" className="onece-workspace-logo-home" aria-label="Go to Home" title="Home" onClick={()=>onNavigate('library')}><img src="/1ce-logo.png" alt="1CE"/></button></div>
 <div className="onece-workspace-actions">
 <NotificationsBellV2 userId={user?.id} onNavigate={()=>onNavigate('library')}/>
 {/* T121: only the bell and the photo; the photo opens Profile, Settings and Log out. */}
 <AvatarMenuV2 user={user} picture={picture} onNavigate={onNavigate} onLogout={onLogout}/></div></header>}</>;
}
// Sidebar (desktop) and tab bar (phone): Home, World, Upload. Settings lives in the photo menu.
const NAV_ITEMS:Array<{id:WorkspaceView;label:string;icon:React.ReactNode}>=[
    { id: 'library', label: 'Home', icon: <HomeMark /> },
    { id: 'discover', label: 'World', icon: <GlobeMark /> },
    { id: 'upload', label: 'Upload', icon: <UploadMark /> }
];
function EmptyLibrary({onUpload}:{onUpload:()=>void}){
 return <section className="beat-profile library-page onece-v2-library">
  <div className="beat-profile-content">
   <div className="library-items">
    <div className="library-empty"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 4v16M9 4v16M14 4l4 16"/></svg><h2>Your Home is empty</h2><button type="button" className="library-add-audio" onClick={onUpload}>Add Audio</button></div>
   </div>
  </div>
 </section>;
}
export default function WorkspaceV2({user,profileId}:{user:AccountUserV2|null;profileId?:string}){
 const navigate=useNavigate();const location=useLocation();
 const [account,setAccount]=useState<AccountUserV2|null>(user);
 useEffect(()=>setAccount(user),[user?.id]);
 // Revalidate identity when another tab updates the avatar/username, or
 // after returning from a different browser window. Never overwrite a
 // different signed-in account during an in-flight request.
 useEffect(()=>{
  const id=account?.id;
  if(!id)return;
  const api=import.meta.env.VITE_API_URL;
  if(!api)return;
  let alive=true;
  let generation=0;
  const refresh=async()=>{
   const request=++generation;
   try{
    const response=await fetch(api+'/auth/me',{credentials:'include',cache:'no-store'});
    if(!response.ok)return;
    const data=await response.json();
    const updated=data.user||data;
    if(alive&&request===generation&&isAccountUserV2(updated)&&updated.id===id){
     setAccount(current=>current?.id===id?updated:current);
    }
   }catch{ /* leave previous identity visible until the next revalidation */ }
  };
  const unsubscribe=subscribeV2DataChanges(['identity'],()=>void refresh(),id);
  const unsubscribeFocus=subscribeV2Resume(()=>void refresh());
  return()=>{alive=false;generation++;unsubscribe();unsubscribeFocus();};
 },[account?.id]);
 const logout=async()=>{const api=import.meta.env.VITE_API_URL;if(!api)throw Error('API is not configured');const response=await fetch(api+'/auth/logout',{method:'POST',credentials:'include'});if(!response.ok)throw Error('Could not log out');window.location.assign('/login');};
 const [playerVisible,setPlayerVisible]=useState(false);
 const [profilePackVisible,setProfilePackVisible]=useState(false);
 const [homePackVisible,setHomePackVisible]=useState(false);
 const [packImport,setPackImport]=useState<PackImportV2|null>(null);
 const [playRequest,setPlayRequest]=useState<{ownerId:number;kind:'beat'|'pack';id:string;nonce:number}|null>(null);
 const [queueRequest,setQueueRequest]=useState<{ownerId:number;kind:'beat'|'pack';id:string;nonce:number}|null>(null);
 const [openRequest,setOpenRequest]=useState<{ownerId:number;kind:'beat'|'pack';id:string;nonce:number}|null>(null);
 const [playback,setPlayback]=useState<{ownerId:number;kind:'beat'|'pack';id:string;playing:boolean;trackOwnerId:number;trackId:string}|null>(null);
 const requestPlayback=(ownerId:number,kind:'beat'|'pack',id:string)=>setPlayRequest(previous=>({ownerId,kind,id,nonce:(previous?.nonce||0)+1}));
 const requestQueue=(ownerId:number,kind:'beat'|'pack',id:string)=>setQueueRequest(previous=>({ownerId,kind,id,nonce:(previous?.nonce||0)+1}));
 const requestOpen=(ownerId:number,kind:'beat'|'pack',id:string)=>setOpenRequest(previous=>({ownerId,kind,id,nonce:(previous?.nonce||0)+1}));
 // Cancel stale cross-page commands when a different account signs in.
 useEffect(()=>{setPlayRequest(null);setQueueRequest(null);setOpenRequest(null);setPlayback(null);setPackImport(null);},[account?.id]);
 const view:WorkspaceView=profileId?'profile':location.pathname==='/app/library'?'library':location.pathname.endsWith('/discover')?'discover':location.pathname.endsWith('/upload')?'upload':location.pathname.endsWith('/settings')?'account':location.pathname.endsWith('/profile/edit')?'edit-profile':'profile';
 // Open links through the exact same authorized manifest path as card clicks.
 // Runs after the account reset effect, never relies on Catalog visibility.
 useEffect(()=>{
  const project=parseProjectDeepLinkV2(profileId,location.search);
  if(project)setOpenRequest(previous=>({...project,nonce:(previous?.nonce||0)+1}));
 },[profileId,location.key,location.search,account?.id]);
 const ownedImport=packImport?.pack.owner_id===account?.id?packImport:null;
 // Keep up to three recent profile read-models mounted, but without offscreen
 // cards/image leases. The one Workspace cover cache supplies immediate URLs
 // on Back; each returned profile still refetches authorized metadata.
 const activeProfileKey=view==='profile'?(profileId?'public:'+profileId:'own'):null;
 const [recentProfiles,setRecentProfiles]=useState<string[]>(()=>activeProfileKey?[activeProfileKey]:[]);
 useEffect(()=>{
  if(!activeProfileKey)return;
  setRecentProfiles(previous=>{
   if(previous[previous.length-1]===activeProfileKey)return previous;
   return [...previous.filter(key=>key!==activeProfileKey),activeProfileKey].slice(-3);
  });
 },[activeProfileKey]);
 useEffect(()=>{
  // A different authenticated account must not retain earlier private metadata.
  setRecentProfiles(activeProfileKey?[activeProfileKey]:[]);
 },[account?.id]);
 const visibleProfileKeys=activeProfileKey&&!recentProfiles.includes(activeProfileKey)?
  [...recentProfiles.slice(-2),activeProfileKey]:recentProfiles;
 // The logo already returns Home, so an extra Back arrow adds no value
 // when this history entry was opened directly from Home.
 const previousWorkspacePath=typeof location.state?.oneceFromPath==='string'?location.state.oneceFromPath:null;
 const showContextBack=previousWorkspacePath!=='/app/library';
 const onNavigate=(next:WorkspaceView)=>navigate(next==='library'?'/app/library':next==='account'?'/app/settings':next==='edit-profile'?'/app/profile/edit':'/app/'+next,{state:{oneceFromPath:location.pathname}});
 const onWorkspaceBack=()=>{
  if(previousWorkspacePath&&typeof window.history.state?.idx==='number'&&window.history.state.idx>0)navigate(-1);
  else onNavigate('library');
 };
 useEffect(()=>{document.title=({library:'Home',discover:'World',upload:'Upload',account:'Settings',profile:'Profile','edit-profile':'Edit Profile'}[view]||'Home')+' — 1CE'},[view]);
 // T121 navigation: folders come from the Home read model; the sidebar and the
 // phone Folders sheet select them. The body class lets portaled surfaces
 // (player dock) leave room for the sidebar and the tab bar.
 const [folders,setFolders]=useState<NavFolderV2[]>([]);
 const [activeFolder,setActiveFolder]=useState<string|null>(null);
 const [sidebarCollapsed,setSidebarCollapsed]=useState(readSidebarCollapsedV2);
 useEffect(()=>{setFolders([]);setActiveFolder(null);},[account?.id]);
 const signedIn=Boolean(account?.id);
 useEffect(()=>{
  if(!signedIn)return;
  document.body.classList.add('v2-nav-shell');
  document.body.classList.toggle('v2-sidebar-collapsed',sidebarCollapsed);
  return()=>{document.body.classList.remove('v2-nav-shell','v2-sidebar-collapsed');};
 },[signedIn,sidebarCollapsed]);
 const createFolder=async(title:string)=>{
  const api=import.meta.env.VITE_API_URL;
  if(!api)throw Error('API is not configured');
  const response=await fetch(api+'/api/library/folders',{method:'POST',credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({title})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(payload.error||'Unable to create folder');
  const id=typeof payload?.folder?.id==='string'?payload.folder.id:typeof payload?.id==='string'?payload.id:null;
  notifyV2DataChanged(['library'],account?.id);
  if(id)setActiveFolder(id);
 };
 const packDetailVisible=(view==='library'&&homePackVisible)||(view==='profile'&&profilePackVisible);
 return <ProjectCoverCacheProviderV2 viewerId={Number(account?.id)||null}><ProjectFlagsProviderV2 viewerId={Number(account?.id)||null}><ProjectMergeDragProviderV2 viewerId={account?.id}><div className={'onece-workspace-shell'+(view==='library'&&!homePackVisible?' onece-library-view':'')+(packDetailVisible?' onece-pack-scroll-contained':'')+(packDetailVisible&&playerVisible?' onece-pack-player-visible':'')}>
 <style>{`.onece-library-inactive{position:static!important;padding:0!important;margin:0!important;min-height:0!important;height:0!important;overflow:visible!important}.onece-library-inactive>.beat-profile-content{display:none!important}`}</style>
 {signedIn&&<SidebarV2 items={NAV_ITEMS} view={view} folders={folders} activeFolder={activeFolder} collapsed={sidebarCollapsed}
  onToggle={()=>setSidebarCollapsed(value=>{saveSidebarCollapsedV2(!value);return !value;})} onNavigate={onNavigate} onFolder={setActiveFolder} onCreateFolder={createFolder}/>}
 {!(view==='library'&&homePackVisible)&&<HeaderV2 view={view} user={account} onNavigate={onNavigate} showBack={showContextBack} onBack={onWorkspaceBack} onLogout={logout}/>}
 {packDetailVisible&&<div className="v2-pack-header-surface" aria-hidden="true"/>}
 <main className="onece-v2-workspace-main">
 <LibraryItemsV2 active={view==='library'} packImport={ownedImport} playRequest={playRequest} queueRequest={queueRequest} openRequest={openRequest} profileRouteKey={view==='profile'?(profileId||'own'):null} onProfilePackVisibility={setProfilePackVisible} onHomePackVisibility={setHomePackVisible} userId={account?.id} viewerName={account?.username?'@'+account.username:account?.name||undefined} onUpload={()=>onNavigate('upload')} onPlayerVisibility={setPlayerVisible} onPlaybackChange={setPlayback}
  activeFolder={activeFolder} onActiveFolder={setActiveFolder} onFolders={setFolders}/>
 {visibleProfileKeys.map(profileKey=><PublicProfileV2 key={String(account?.id||'anonymous')+':'+profileKey}
  active={activeProfileKey===profileKey&&!profilePackVisible} user={account} showBack profileId={profileKey==='own'?undefined:profileKey.slice('public:'.length)}
  playback={playback} onPlayProject={requestPlayback} onQueueProject={requestQueue} onOpenProject={requestOpen}
  onIdentityUpdated={updated=>{
   if(!isAccountUserV2(updated))return;
    const oldHandle=String(account?.username||'').toLowerCase();
    setAccount(updated);
    if(profileId&&oldHandle&&profileId.toLowerCase()===oldHandle&&updated?.username&&
       String(updated.username).toLowerCase()!==oldHandle){
      navigate('/u/'+encodeURIComponent(updated.username),{replace:true});
    }
   }}
  onBack={()=>{const index=window.history.state?.idx;if(typeof index==='number'&&index>0)navigate(-1);else navigate(account?.id?'/app/library':'/');}}
  onLogin={()=>navigate('/login')}
  onOpenProfile={identifier=>navigate('/u/'+encodeURIComponent(identifier),{state:{oneceFromPath:location.pathname}})}/>)}
 <WorldV2 active={view==='discover'} userId={account?.id} onOpenProfile={identifier=>navigate('/u/'+encodeURIComponent(identifier),{state:{oneceFromPath:location.pathname}})} onOpenProject={({ownerId,kind,id})=>{onNavigate('library');requestOpen(ownerId,kind,id);}}/>
 {(view==='upload'||ownedImport?.pending||ownedImport?.retry)&&<LibraryUploadV2 active={view==='upload'} userId={account?.id} key={account?.id||'anonymous'} onPackImport={(value,open)=>{
  setPackImport(value);
  if(open)navigate('/app/library',{replace:true});
 }}/>}
 {view==='library'||view==='profile'||view==='discover'||view==='upload'?null:
 view==='account'&&account?<AccountSettingsV2 user={account} onUserChange={setAccount} onViewProfile={()=>onNavigate('profile')} onLogout={logout}/>:
view==='edit-profile'?<section className="onece-workspace-placeholder"><h1>Edit Profile</h1><p>Profile editing is not yet available in v2.</p></section>:
 <section className="onece-workspace-placeholder"><h1>Settings</h1><p>Sign in to manage account settings.</p></section>}
 </main>
 {signedIn&&<MobileTabBarV2 view={view} picture={profilePictureV2(account)} folders={folders} activeFolder={activeFolder} onNavigate={onNavigate}
  onFolder={setActiveFolder} onCreateFolder={createFolder} onLogout={logout} homeIcon={<HomeMark/>} worldIcon={<GlobeMark/>}/>}
 {view==='library'&&!playerVisible&&<div className="onece-player-dock" aria-label="Add audio"><button type="button" className="onece-global-player" style={{display:'flex',justifyContent:'center',gap:10,width:'fit-content',maxWidth:'100%',marginInline:'auto',padding:'7px 26px',color:'inherit',font:'inherit',fontSize:13,cursor:'pointer'}} onClick={()=>onNavigate('upload')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add file</span></button></div>}
 </div></ProjectMergeDragProviderV2></ProjectFlagsProviderV2></ProjectCoverCacheProviderV2>;
}
