// T123: "Receive files" window of a folder (owner only). Turns the upload
// portal on/off, copies a link, sets the size limits and lists what arrived.
import React,{useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Copy,Check,LoaderCircle,Inbox} from 'lucide-react';
import {GlassDialogOverlayV2,GlassDialogSurfaceV2} from './glass-dialog-v2';
import './share-panel-v2.css';
import './folder-picker-v2.css';
import './folder-portal-dialog-v2.css';

type ReceivedV2={id:string;name:string;email:string|null;title:string;kind:'beat'|'pack'|null;files:number;createdAt:string};
type PortalViewV2={portal:{active:boolean;maxFileMb:number;maxSubmissionMb:number;links:number}|null;received:ReceivedV2[]};
const FILE_MB=[25,50,100,150],SEND_MB=[100,250,500,1000,2000];
const api=import.meta.env.VITE_API_URL as string|undefined;
const ago=(value:string)=>{
 const minutes=Math.max(0,Math.round((Date.now()-new Date(value).getTime())/60000));
 return minutes<1?'now':minutes<60?minutes+' min ago':minutes<1440?Math.round(minutes/60)+' h ago':new Date(value).toLocaleDateString('en-US',{month:'short',day:'2-digit'});
};
export const portalUrlV2=(token:string)=>window.location.origin+'/send/'+token;

export default function FolderPortalDialogV2({folder,onClose,onChanged}:{folder:{id:string;title:string};onClose:()=>void;onChanged?:()=>void}){
 const [view,setView]=useState<PortalViewV2|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [link,setLink]=useState('');
 const [copied,setCopied]=useState(false);
 const [notice,setNotice]=useState('');
 const path=(api||'')+'/api/library/folders/'+folder.id+'/portal';
 const request=async(url:string,method:string,body?:unknown)=>{
  const response=await fetch(url,{method,credentials:'include',cache:'no-store',headers:body===undefined?undefined:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw Error(data&&typeof data.error==='string'?data.error:'Unable to update file receiving');
  return data;
 };
 const read=(data:unknown):PortalViewV2=>{
  const value=(data&&typeof data==='object'?data:{}) as Partial<PortalViewV2>;
  return {portal:value.portal??null,received:Array.isArray(value.received)?value.received:[]};
 };
 useEffect(()=>{
  if(!api){setError('File receiving is unavailable.');return;}
  let live=true;
  request(path,'GET').then(data=>{if(live)setView(read(data));}).catch(caught=>{if(live)setError(caught instanceof Error?caught.message:'Unable to load');});
  return()=>{live=false;};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[path]);
 const run=async(work:()=>Promise<void>)=>{
  if(busy)return;
  setBusy(true);setError('');setNotice('');
  try{await work();}catch(caught){setError(caught instanceof Error?caught.message:'Unable to update file receiving');}
  finally{setBusy(false);}
 };
 const copyLink=()=>run(async()=>{
  const data=await request(path+'/links','POST');
  const url=portalUrlV2(String(data.token));
  setLink(url);setView(read(data));
  try{await navigator.clipboard.writeText(url);setCopied(true);setTimeout(()=>setCopied(false),1800);}catch{setNotice('Copy the link above.');}
  onChanged?.();
 });
 const patch=(body:Record<string,unknown>)=>run(async()=>{setView(read(await request(path,'PATCH',body)));});
 const reset=()=>run(async()=>{
  await request(path+'/links','DELETE');
  setLink('');setView(current=>current?.portal?{...current,portal:{...current.portal,links:0}}:current);
  setNotice('Old links stopped working. Copy a new link to share again.');
 });
 const portal=view?.portal??null;
 const on=Boolean(portal?.active);
 const switchButton=<button type="button" role="switch" aria-checked={on} aria-label="Receiving files" className={'v2-share-switch'+(on?' is-on':'')}
  disabled={busy||!portal} onClick={()=>void patch({active:!on})}><span/></button>;

 // On the body, above the player, the Add file button and the mobile tab bar.
 return createPortal(<GlassDialogOverlayV2 className="v2-folder-overlay v2-portal-overlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)onClose()}}>
  <GlassDialogSurfaceV2 className="v2-share-dialog v2-portal-dialog" role="dialog" aria-modal="true" aria-label={'Receive files in '+folder.title} busy={busy} onDismiss={onClose}>
   <header className="v2-share-header"><div><h2>Receive files</h2><p style={{textTransform:'none'}}>{folder.title}</p></div><button type="button" aria-label="Close" disabled={busy} onClick={onClose}>×</button></header>
   {!view?<p className="v2-folder-help" role="status">{error||'Loading…'}</p>:<div className="v2-share-body">
    <p className="v2-folder-help">Anyone with the link can send MP3, WAV or ZIP files to this folder without an account. Files go to your private storage and count toward your space.</p>
    <div className="v2-share-linkrow">
     <span className="v2-share-link" title={link||undefined}>{link||(portal?.links?'Link created. Copy a new one to share it again.':'No link yet')}</span>
     <button type="button" className="v2-share-btn is-primary" disabled={busy} onClick={()=>void copyLink()}>{busy?<LoaderCircle size={14} className="v2-portal-spin"/>:copied?<Check size={14}/>:<Copy size={14}/>}{copied?'Copied':'Copy link'}</button>
    </div>
    <div className="v2-share-opt"><div><b>Receiving files</b><small>{portal?'Turn off to stop every link of this folder.':'Copy a link to start receiving.'}</small></div>{switchButton}</div>
    <div className="v2-share-opt is-column"><div><b>Limits</b><small>Per file and per send. Each send becomes one beat, or one pack for 2+ files.</small></div>
     <div className="v2-portal-limits">
      <select aria-label="Limit per file" disabled={busy||!portal} value={portal?.maxFileMb??150} onChange={event=>void patch({maxFileMb:Number(event.target.value)})}>
       {FILE_MB.map(value=><option key={value} value={value}>{value} MB / file</option>)}
      </select>
      <select aria-label="Limit per send" disabled={busy||!portal} value={portal?.maxSubmissionMb??500} onChange={event=>void patch({maxSubmissionMb:Number(event.target.value)})}>
       {SEND_MB.map(value=><option key={value} value={value}>{value>=1000?value/1000+' GB':value+' MB'} / send</option>)}
      </select>
     </div>
    </div>
    {portal&&portal.links>0&&<div className="v2-share-opt"><div><b>Reset links</b><small>Every link shared so far stops working.</small></div><button type="button" className="v2-share-btn" disabled={busy} onClick={()=>void reset()}>Reset</button></div>}
    {notice&&<p className="v2-folder-help" role="status">{notice}</p>}
    {error&&<p className="v2-folder-error" role="alert">{error}</p>}
    <div className="v2-share-opt is-column"><div><b>Received</b><small>{view.received.length?'Latest sends to this folder.':'Nothing received yet.'}</small></div>
     {view.received.length>0&&<ul className="v2-portal-received">
      {view.received.map(item=><li key={item.id}><Inbox size={14} aria-hidden="true"/><div><b>{item.title}</b><small>Submitted by {item.name}{item.email?' · '+item.email:''} · {item.files} file{item.files===1?'':'s'} · {ago(item.createdAt)}</small></div></li>)}
     </ul>}
    </div>
   </div>}
  </GlassDialogSurfaceV2>
 </GlassDialogOverlayV2>,document.body);
}
