import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import './admin.css';

// 1CE admin panel: its own site (admin.1ce.lol), apart from the app. The server
// decides who is admin (ADMIN_USER_IDS / ADMIN_EMAILS on Railway), accepts this
// site's origin on /api/admin/* only (ADMIN_ORIGIN) and answers 404 to everyone
// else; this page mirrors that answer and shows nothing before the server confirms.
const api=import.meta.env.VITE_API_URL;
const web=(import.meta.env.VITE_WEB_URL||'https://1ce.lol').replace(/\/+$/,'');
type Status='pending'|'approved'|'declined'|'revoked';
type InviteRequest={id:string;email:string;name:string;instagram:string|null;about:string;status:Status;createdAt:string;decidedAt:string|null;hasAccount:boolean;invitedBy:{userId:number;name:string}|null};
type BetaAccount={userId:number;email:string;name:string|null;username:string|null;createdAt:string;status:'active'|'revoked';admin:boolean;invites:{maxUses:number;used:number}};
type InvitedOnly={inviteId:string;email:string;name:string;approvedAt:string|null};
const filters:Array<Status|'all'>=['pending','approved','declined','revoked','all'];
const label=(value:string)=>value[0].toUpperCase()+value.slice(1);
const day=(iso:string|null)=>{if(!iso)return '';const date=new Date(iso);return Number.isFinite(date.getTime())?date.toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'}):'';};

async function call<T>(path:string,init?:RequestInit):Promise<T>{
 const response=await fetch(api+path,{credentials:'include',cache:'no-store',...init,headers:init?.body?{'Content-Type':'application/json'}:undefined});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(typeof data.error==='string'?data.error:'Request failed');
 return data as T;
}

/** Signed-in owner only; the server answers 404 to anyone else. */
export function useBetaAdminV2(enabled=true){
 const [state,setState]=useState<'checking'|'admin'|'no'>('checking');
 useEffect(()=>{
  if(!enabled||!api){setState('no');return;}
  const controller=new AbortController();
  fetch(api+'/api/admin/me',{credentials:'include',cache:'no-store',signal:controller.signal})
   .then(response=>setState(response.ok?'admin':'no')).catch(()=>{if(!controller.signal.aborted)setState('no');});
  return()=>controller.abort();
 },[enabled]);
 return state;
}

function HeaderV2(){
 return <header className="ad-header"><a href={web+'/app/library'} className="ad-logo" aria-label="Open 1CE"><img src="/logo-450.webp" width={450} height={233} alt="1CE"/></a><span className="ad-site">Admin</span><a href={web+'/app/library'} className="ad-back">Open 1CE</a></header>;
}

export default function AdminAppV2(){
 const access=useBetaAdminV2();
 if(access==='checking')return <div className="ad"><HeaderV2/></div>;
 // Not signed in, or not the owner: nothing about the data, only the way in.
 if(access!=='admin')return <div className="ad"><HeaderV2/><main className="ad-main ad-gate">
  <h1>Admin</h1><p>Log in to 1CE with the owner account, then come back to this page.</p>
  <a className="ad-approve" href={web+'/login'}>Log in to 1CE</a>
 </main></div>;
 return <AdminPageV2/>;
}

function AdminPageV2(){
 const [tab,setTab]=useState<'requests'|'accounts'>('requests');
 return <div className="ad">
  <HeaderV2/>
  <main className="ad-main">
   <h1>Admin</h1>
   <div className="ad-tabs" role="tablist">
    <button type="button" role="tab" aria-selected={tab==='requests'} onClick={()=>setTab('requests')}>Invite requests</button>
    <button type="button" role="tab" aria-selected={tab==='accounts'} onClick={()=>setTab('accounts')}>Beta accounts</button>
   </div>
   {tab==='requests'?<RequestsV2/>:<AccountsV2/>}
  </main>
 </div>;
}

function RequestsV2(){
 const [filter,setFilter]=useState<Status|'all'>('pending');
 const [rows,setRows]=useState<InviteRequest[]>([]);
 const [counts,setCounts]=useState<Record<string,number>>({});
 const [busy,setBusy]=useState<string|null>(null);
 const [error,setError]=useState('');
 const [approval,setApproval]=useState<{email:string;message:string}|null>(null);
 const [copied,setCopied]=useState(false);
 const load=useCallback(()=>{
  setError('');
  call<{requests:InviteRequest[];counts:Record<string,number>}>('/api/admin/beta-requests?status='+filter)
   .then(data=>{setRows(data.requests);setCounts(data.counts);}).catch(caught=>setError(caught.message));
 },[filter]);
 useEffect(load,[load]);
 async function decide(row:InviteRequest,action:'approve'|'decline'){
  setBusy(row.id);setError('');
  try{
   const data=await call<{request:InviteRequest;message:string|null}>('/api/admin/beta-requests/'+row.id+'/'+action,{method:'POST',body:'{}'});
   if(data.message){setApproval({email:data.request.email,message:data.message});setCopied(false);}
   load();
  }catch(caught){setError(caught instanceof Error?caught.message:'Request failed');}
  finally{setBusy(null);}
 }
 async function copy(){
  if(!approval)return;
  try{await navigator.clipboard.writeText(approval.message);setCopied(true);}catch{setCopied(false);}
 }
 return <section aria-label="Invite requests">
  <div className="ad-filters">{filters.map(value=><button type="button" key={value} className={filter===value?'is-on':''} onClick={()=>setFilter(value)}>
   {label(value)}{value!=='all'&&<span>{counts[value]??0}</span>}</button>)}</div>
  {approval&&<div className="ad-approval" role="status">
   <div><b>Approved {approval.email}.</b> No e-mail was sent. Copy this message and send it yourself:</div>
   <textarea readOnly value={approval.message} rows={3} onFocus={event=>event.currentTarget.select()}/>
   <div className="ad-approval-actions"><button type="button" onClick={()=>void copy()}><Copy size={15}/>{copied?'Copied':'Copy message'}</button><button type="button" className="ad-ghost" onClick={()=>setApproval(null)}>Close</button></div>
  </div>}
  {error&&<p className="ad-error" role="alert">{error}</p>}
  {rows.length===0?<p className="ad-empty">No {filter==='all'?'':filter+' '}requests.</p>:
  <ul className="ad-list">{rows.map(row=><li key={row.id} className="ad-row">
   <div className="ad-who"><b>{row.name}</b><span>{row.email}</span>{row.instagram&&<a href={'https://www.instagram.com/'+encodeURIComponent(row.instagram)+'/'} target="_blank" rel="noreferrer noopener">@{row.instagram}</a>}</div>
   <p className="ad-about">{row.about}</p>
   <div className="ad-meta"><span className={'ad-badge ad-'+row.status}>{label(row.status)}</span><time>{day(row.createdAt)}</time>{row.hasAccount&&<span className="ad-note">has an account</span>}{row.invitedBy&&<span className="ad-note">invited by {row.invitedBy.name}</span>}</div>
   <div className="ad-actions">
    {row.status!=='approved'&&<button type="button" className="ad-approve" disabled={busy===row.id} onClick={()=>void decide(row,'approve')}><Check size={15}/>Approve</button>}
    {row.status!=='declined'&&row.status!=='revoked'&&<button type="button" className="ad-decline" disabled={busy===row.id} onClick={()=>void decide(row,'decline')}><X size={15}/>Decline</button>}
   </div>
  </li>)}</ul>}
 </section>;
}

// Invites used / allowed for one account; the owner can change the allowance.
function InviteLimitV2({account,onSaved}:{account:BetaAccount;onSaved:()=>void}){
 const [value,setValue]=useState(String(account.invites.maxUses));
 const [state,setState]=useState<'idle'|'saving'|'error'>('idle');
 useEffect(()=>setValue(String(account.invites.maxUses)),[account.invites.maxUses]);
 const number=Number(value),valid=/^\d{1,4}$/.test(value)&&number<=1000,changed=valid&&number!==account.invites.maxUses;
 async function save(){
  if(!changed)return;
  setState('saving');
  try{await call('/api/admin/invite-codes/'+account.userId,{method:'PATCH',body:JSON.stringify({maxUses:number})});setState('idle');onSaved();}
  catch{setState('error');}
 }
 return <form className="ad-invites" onSubmit={event=>{event.preventDefault();void save();}}>
  <span>Invites {account.invites.used} /</span>
  <input aria-label={'Invites allowed for '+account.email} inputMode="numeric" value={value} onChange={event=>{setValue(event.target.value.trim());setState('idle');}} aria-invalid={!valid}/>
  {changed&&<button type="submit" className="ad-ghost" disabled={state==='saving'}>Save</button>}
  {state==='error'&&<span className="ad-error-inline">Not saved</span>}
 </form>;
}

function AccountsV2(){
 const [accounts,setAccounts]=useState<BetaAccount[]>([]);
 const [invited,setInvited]=useState<InvitedOnly[]>([]);
 const [busy,setBusy]=useState<string|null>(null);
 const [error,setError]=useState('');
 const load=useCallback(()=>{
  setError('');
  call<{accounts:BetaAccount[];invited:InvitedOnly[]}>('/api/admin/beta-accounts')
   .then(data=>{setAccounts(data.accounts);setInvited(data.invited);}).catch(caught=>setError(caught.message));
 },[]);
 useEffect(load,[load]);
 async function change(email:string,action:'revoke'|'restore'){
  if(action==='revoke'&&!window.confirm('Revoke beta access for '+email+'? The account and its files stay; it can no longer log in and open sessions end now.'))return;
  setBusy(email);setError('');
  try{await call('/api/admin/beta-accounts/'+action,{method:'POST',body:JSON.stringify({email})});load();}
  catch(caught){setError(caught instanceof Error?caught.message:'Request failed');}
  finally{setBusy(null);}
 }
 return <section aria-label="Beta accounts">
  {error&&<p className="ad-error" role="alert">{error}</p>}
  <h2>Accounts <span>{accounts.filter(row=>row.status==='active').length} with access</span></h2>
  <ul className="ad-list">{accounts.map(row=><li key={row.userId} className="ad-row ad-account">
   <div className="ad-who"><b>{row.username?'@'+row.username:row.name||'—'}</b><span>{row.email}</span></div>
   <div className="ad-meta"><span className={'ad-badge ad-'+(row.admin?'admin':row.status)}>{row.admin?'Admin':row.status==='active'?'Active':'Revoked'}</span><time>since {day(row.createdAt)}</time></div>
   <InviteLimitV2 account={row} onSaved={load}/>
   <div className="ad-actions">{!row.admin&&(row.status==='active'?
    <button type="button" className="ad-decline" disabled={busy===row.email} onClick={()=>void change(row.email,'revoke')}>Revoke</button>:
    <button type="button" className="ad-approve" disabled={busy===row.email} onClick={()=>void change(row.email,'restore')}>Restore</button>)}</div>
  </li>)}</ul>
  {invited.length>0&&<><h2>Approved, not signed in yet <span>{invited.length}</span></h2>
  <ul className="ad-list">{invited.map(row=><li key={row.inviteId} className="ad-row ad-account">
   <div className="ad-who"><b>{row.name}</b><span>{row.email}</span></div>
   <div className="ad-meta"><span className="ad-badge ad-approved">Invited</span><time>{day(row.approvedAt)}</time></div>
   <div className="ad-actions"><button type="button" className="ad-decline" disabled={busy===row.email} onClick={()=>void change(row.email,'revoke')}>Revoke</button></div>
  </li>)}</ul></>}
 </section>;
}
