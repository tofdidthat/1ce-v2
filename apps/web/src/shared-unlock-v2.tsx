import React,{useState} from 'react';
import {LockKeyhole,LoaderCircle} from 'lucide-react';
import './shared-pack-page-v2.css';
import {unlockSharedLinkV2} from './shared-link-v2';

// Password gate of a share link. The server checks the password (hash) and
// rate-limits attempts; the returned key unlocks this tab only.
export default function SharedUnlockV2({token,onUnlocked}:{token:string;onUnlocked:()=>void}){
 const [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const submit=async(event:React.FormEvent)=>{
  event.preventDefault();
  if(!password||busy)return;
  setBusy(true);setError('');
  try{await unlockSharedLinkV2(token,password);setPassword('');onUnlocked();}
  catch(caught){setError(caught instanceof Error?caught.message:'Unable to unlock this link');}
  finally{setBusy(false);}
 };
 return <div className="onece-shared-page">
  <header className="onece-shared-header">
   <a href="/" className="onece-shared-brand" aria-label="1CE home"><img src="/1ce-logo.png" alt="1CE"/></a>
   <span className="onece-shared-badge">Protected link</span>
  </header>
  <main className="onece-shared-main">
   <form className="onece-shared-unlock" onSubmit={event=>void submit(event)}>
    <LockKeyhole size={26} aria-hidden="true"/>
    <h1>Enter the password</h1>
    <p>The owner protected this link.</p>
    <input type="password" autoFocus autoComplete="off" aria-label="Link password" placeholder="Password" maxLength={128}
     value={password} disabled={busy} onChange={event=>setPassword(event.target.value)}/>
    <button type="submit" disabled={busy||!password}>{busy?<LoaderCircle size={16} className="onece-shared-spin" aria-hidden="true"/>:null}{busy?'Checking…':'Open'}</button>
    {error&&<p className="onece-shared-error" role="alert">{error}</p>}
   </form>
  </main>
  <footer className="onece-shared-footer"><span>© 2026 1CE</span><nav><a href="/terms">Terms</a><a href="/privacy">Privacy</a></nav></footer>
 </div>;
}
