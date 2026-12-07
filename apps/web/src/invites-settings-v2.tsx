import React,{useEffect,useState} from 'react';
import {ArrowLeft,Copy,Check,Ticket} from 'lucide-react';
import './invites-settings-v2.css';

// Settings > Invites: the account's personal code. Whoever joins the beta with
// it from /register gets in at once, up to the code's uses.
type InvitesV2={code:string;maxUses:number;used:number;remaining:number;invited:Array<{name:string;joined:boolean;invitedAt:string|null}>};
const api=import.meta.env.VITE_API_URL;

export function inviteLinkV2(code:string,origin=window.location.origin){return origin.replace(/\/+$/,'')+'/register?invite='+encodeURIComponent(code);}
export function formatInviteCodeV2(code:string){return code.length===8?code.slice(0,4)+'-'+code.slice(4):code;}

export default function InvitesSettingsV2({onBack}:{onBack:()=>void}){
 const [data,setData]=useState<InvitesV2|null>(null);
 const [error,setError]=useState('');
 const [copied,setCopied]=useState<'code'|'link'|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(api+'/api/invites/me',{credentials:'include',cache:'no-store',signal:controller.signal})
   .then(async response=>{const body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||'Unable to load your invites.');setData(body as InvitesV2);})
   .catch(caught=>{if(!controller.signal.aborted)setError(caught instanceof Error?caught.message:'Unable to load your invites.');});
  return()=>controller.abort();
 },[]);
 async function copy(kind:'code'|'link'){
  if(!data)return;
  try{await navigator.clipboard.writeText(kind==='code'?formatInviteCodeV2(data.code):inviteLinkV2(data.code));setCopied(kind);window.setTimeout(()=>setCopied(null),1600);}
  catch{setError('Copy is blocked in this browser. Select the code and copy it by hand.');}
 }
 return <section className="onece-account-card onece-invites" aria-label="Invites">
  <header className="onece-trash-heading">
   <button type="button" onClick={onBack} className="onece-trash-back" aria-label="Back to Settings"><ArrowLeft size={17}/></button>
   <div><h2><Ticket size={16} aria-hidden="true"/> Invites</h2><p>Share your code. Whoever joins the beta with it gets in right away.</p></div>
  </header>
  {!data&&!error&&<p className="onece-invites-muted" role="status">Loading your invites…</p>}
  {data&&<>
   <div className="onece-invites-code">
    <span className="onece-invites-label">Your code</span>
    <strong aria-label={'Invite code '+data.code.split('').join(' ')}>{formatInviteCodeV2(data.code)}</strong>
    <div className="onece-invites-actions">
     <button type="button" onClick={()=>void copy('code')}>{copied==='code'?<Check size={15}/>:<Copy size={15}/>} {copied==='code'?'Copied':'Copy code'}</button>
     <button type="button" className="is-primary" onClick={()=>void copy('link')}>{copied==='link'?<Check size={15}/>:<Copy size={15}/>} {copied==='link'?'Copied':'Copy invite link'}</button>
    </div>
   </div>
   <p className="onece-invites-count"><strong>{data.remaining}</strong> of {data.maxUses} invites left</p>
   <h3 className="onece-invites-heading">Joined with your code <span>{data.invited.length}</span></h3>
   {data.invited.length?<ul className="onece-invites-list">{data.invited.map((person,index)=><li key={index}>
    <span>{person.name}</span><small className={person.joined?'is-joined':''}>{person.joined?'Joined':'Approved · not signed in yet'}</small>
   </li>)}</ul>:<p className="onece-invites-muted">Nobody yet. Send your link to a producer friend.</p>}
  </>}
  {error&&<p className="onece-account-error" role="alert">{error}</p>}
 </section>;
}
