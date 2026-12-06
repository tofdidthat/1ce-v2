import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import './styles.css';
import './theme-v2.css';
import { TermsPage, PrivacyPage } from './legal';
import DesktopUploadConsent from './desktop-upload-consent';
import { LoginPage } from './login';
import WorkspaceV2 from './workspace-v1';
import {isAccountUserV2,type AccountUserV2} from './account-identity-v2';
import {normalizeThemeV2,readStoredThemeV2,storeThemeV2,type ThemeIdV2} from './theme-v2';
import {notifyV2DataChanged} from './data-refresh-v2';
import {validShareTokenV2,sharedProjectDestinationV2,rememberSharedReturnV2} from './shared-project-navigation-v2';
import SharedPackPageV2 from './shared-pack-page-v2';
import {fetchSharedLinkV2,withShareKeyV2,SharedLinkLockedErrorV2,type SharedLinkV2} from './shared-link-v2';
import SharedUnlockV2 from './shared-unlock-v2';
import UploadPortalPageV2 from './upload-portal-page-v2';
import LandingPageV2 from './landing-v2';
import RegisterPageV2 from './register-v2';
import AdminRouteV2 from './admin-v2';
function UploadPortalRoute(){const {token}=useParams();return <UploadPortalPageV2 token={token}/>}

function Header() { return <header className="site-header"><Link to="/" className="brand"><img src="/1ce-logo.png" alt="1CE" className="brand-logo"/></Link><nav><Link to="/">Home</Link><Link to="/login" className="button">Log in</Link></nav></header> }
function Footer() { return <footer className="site-footer"><span>© 2026 1CE</span><nav><Link to="/terms">Terms of Service</Link><Link to="/privacy">Privacy Policy</Link></nav></footer> }
function PublicPage({children}:{children:React.ReactNode}) { return <div className="site"><Header/><main className="main">{children}</main><Footer/></div> }
function Landing() {
 const [enter,setEnter]=useState(false);
 useEffect(()=>{
  const api=import.meta.env.VITE_API_URL;
  if(!api)return;
  const controller=new AbortController();
  (async()=>{
   for(let attempt=0;attempt<2;attempt++){
    try{
     const response=await fetch(api+'/auth/me',{credentials:'include',signal:controller.signal,cache:'no-store'});
     if(response.ok){const result=await response.json();if(!controller.signal.aborted&&result?.user)setEnter(true);return;}
     if(response.status===401)return;
    }catch{if(controller.signal.aborted)return;}
    if(attempt===0)await new Promise(resolve=>setTimeout(resolve,800));
   }
  })();
  return()=>controller.abort();
 },[]);
 if(enter)return <Navigate to="/app/library" replace/>;
 return <LandingPageV2/>;
}
function WorkspaceRoute(){
 const {id}=useParams();
 const location=useLocation();
 const publicProfile=location.pathname.startsWith('/u/');
 const [session,setSession]=useState<{status:'checking'|'ready';viewer:AccountUserV2|null;theme:ThemeIdV2}>({status:'checking',viewer:null,theme:'original'});
 useEffect(()=>{
  const api=import.meta.env.VITE_API_URL;
  if(!api){setSession({status:'ready',viewer:null,theme:'original'});return;}
  const controller=new AbortController();
  // T134: fetch the saved theme in parallel with the session, so the first
  // paint of the app already uses it. If that call fails, the per-account
  // browser copy keeps the last theme instead of flashing Original.
  const fetchTheme=async():Promise<ThemeIdV2|null>=>{
   try{
    const response=await fetch(api+'/api/theme',{credentials:'include',signal:controller.signal,cache:'no-store'});
    if(!response.ok)return null;
    const data:unknown=await response.json().catch(()=>null);
    return normalizeThemeV2((data as {theme?:unknown}|null)?.theme);
   }catch{return null;}
  };
  const themePromise=fetchTheme();
  (async()=>{
   for(let attempt=0;attempt<2;attempt++){
    try{
     const response=await fetch(api+'/auth/me',{credentials:'include',signal:controller.signal,cache:'no-store'});
     if(response.ok||response.status===401){
      const result=response.ok?await response.json():null;
      const viewer=isAccountUserV2(result?.user)?result.user:null;
      let theme:ThemeIdV2='original';
      if(viewer){
       const saved=await themePromise;
       theme=saved??readStoredThemeV2(viewer.id);
       storeThemeV2(viewer.id,theme);
      }
      if(!controller.signal.aborted)setSession({status:'ready',viewer,theme});
      return;
     }
    }catch{if(controller.signal.aborted)return;}
    if(attempt===0)await new Promise(resolve=>setTimeout(resolve,800));
   }
   if(!controller.signal.aborted)setSession({status:'ready',viewer:null,theme:'original'});
  })();
  return()=>controller.abort();
 },[]);
 if(session.status==='checking')return null;
 if(!publicProfile&&!session.viewer)return <Navigate to="/login" replace/>;
 return <WorkspaceV2 user={session.viewer} profileId={publicProfile?id:undefined} initialTheme={session.theme}/>;
}
function SharedProjectPage(){
 const {token}=useParams();
 const [result,setResult]=useState<{token:string;destination?:string;error?:string}|null>(null);
 const [guest,setGuest]=useState<{token:string;shared:SharedLinkV2}|null>(null);
 const [locked,setLocked]=useState<string|null>(null);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const api=import.meta.env.VITE_API_URL;
  if(!validShareTokenV2(token)||!api)return;
  setGuest(null);setLocked(null);
  const controller=new AbortController();
  void (async()=>{
   try{
    // A password link needs this tab's unlock key for the grant as well.
    const response=await fetch(withShareKeyV2(api+'/api/public/redeem/'+encodeURIComponent(token),token),{method:'POST',credentials:'include',cache:'no-store',signal:controller.signal});
    const data:unknown=await response.json().catch(()=>null);
    if(controller.signal.aborted)return;
    if(response.status===401){
     // A guest opening a shared pack or beat needs no account. A password link
     // asks for the password first (signed in or not).
     try{
      const shared=await fetchSharedLinkV2(token,controller.signal);
      if(controller.signal.aborted)return;
      setGuest({token,shared});return;
     }catch(error){
      if(controller.signal.aborted)return;
      if(error instanceof SharedLinkLockedErrorV2){setLocked(token);return;}
     }
     if(rememberSharedReturnV2(token))setResult({token,destination:'/login'});
     else setResult({token,error:'Sign in, then open the original link again.'});
     return;
    }
    if(!response.ok)throw Error(response.status===404?'This shared project is no longer available.':'Unable to access this shared project.');
    const destination=sharedProjectDestinationV2(data);
    if(!destination)throw Error('Invalid shared project response.');
    notifyV2DataChanged(['shares']);
    setResult({token,destination});
   }catch(error){
    if(!controller.signal.aborted)setResult({token,error:error instanceof Error?error.message:'Unable to open shared project.'});
   }
  })();
  return()=>controller.abort();
 },[token,attempt]);
 const current=result?.token===token?result:null;
 const sharedPack=guest!==null&&guest.token===token?guest.shared:null;
 if(token&&locked===token)return <SharedUnlockV2 token={token} onUnlocked={()=>setAttempt(value=>value+1)}/>;
 if(sharedPack&&token)return <SharedPackPageV2 token={token} manifest={sharedPack.project} link={sharedPack.link} downloadable={sharedPack.downloadable}/>;
 if(current?.destination)return <Navigate to={current.destination} replace/>;
 const error=!validShareTokenV2(token)?'Invalid share link.':!import.meta.env.VITE_API_URL?'Shared projects are unavailable.':current?.error;
 return <div style={{minHeight:'100vh',background:'#0b0911',color:'#f6f4fa',padding:'100px 24px',textAlign:'center'}}>
  {error?<><p role="alert">{error}</p><p><Link to="/login">Sign in</Link></p></>:<p role="status">Opening project…</p>}
 </div>;
}

function App() { return <BrowserRouter><Routes><Route path="/" element={<Landing/>}/><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPageV2/>}/><Route path="/terms" element={<TermsPage/>}/><Route path="/privacy" element={<PrivacyPage/>}/><Route path="/app" element={<LoginPage/>}/><Route path="/app/desktop-upload" element={<PublicPage><DesktopUploadConsent/></PublicPage>}/><Route path="/app/library" element={<WorkspaceRoute/>}/><Route path="/app/discover" element={<WorkspaceRoute/>}/><Route path="/app/upload" element={<WorkspaceRoute/>}/><Route path="/app/settings" element={<WorkspaceRoute/>}/><Route path="/app/profile" element={<WorkspaceRoute/>}/><Route path="/app/profile/edit" element={<WorkspaceRoute/>}/><Route path="/app/admin" element={<AdminRouteV2/>}/><Route path="/u/:id" element={<WorkspaceRoute/>}/><Route path="/shared/:token" element={<SharedProjectPage/>}/><Route path="/send/:token" element={<UploadPortalRoute/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></BrowserRouter> }
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
