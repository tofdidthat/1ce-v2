import React,{useEffect,useRef,useState} from 'react';
import {Upload,Check,LoaderCircle,History} from 'lucide-react';
import {GlassDialogOverlayV2,GlassDialogSurfaceV2} from './glass-dialog-v2';
import './beat-versions-v2.css';

const api=import.meta.env.VITE_API_URL;
type VersionV2={version:number;audioFileId:number;createdAt:string;name:string|null;size:number|null;active:boolean};
export type VersionBeatV2={id:string;title:string;version?:number|null;file?:File};
// A dropped MP3/WAV becomes a new version only when it is a plain audio file.
export const isVersionAudioFileV2=(file:File|undefined|null):file is File=>Boolean(file&&/\.(mp3|wav)$/i.test(file.name)&&file.size>0);

const dateLabel=(iso:string)=>{const date=new Date(iso);return Number.isFinite(date.getTime())?date.toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'}):''};
const sizeLabel=(bytes:number|null)=>bytes===null?'':bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(bytes/1024))+' KB';

// Beat versions: upload a new mix without changing the shared link, then switch
// between previous takes. Only the active version plays everywhere.
export default function BeatVersionsV2({beat,onClose,onChanged}:{beat:VersionBeatV2;onClose:()=>void;onChanged:()=>void}){
 const [versions,setVersions]=useState<VersionV2[]>([]);
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [progress,setProgress]=useState('');
 const fileRef=useRef<HTMLInputElement|null>(null);
 const root='/api/library/beats/'+beat.id+'/versions';
 const read=async(response:Response)=>{const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Unable to load versions');return data;};
 const load=()=>{
  if(!api){setError('API is not configured');setStatus('error');return;}
  setStatus('loading');setError('');
  fetch(api+root,{credentials:'include',cache:'no-store'}).then(read)
   .then(data=>{setVersions(Array.isArray(data.versions)?data.versions:[]);setStatus('ready');})
   .catch(caught=>{setError(caught instanceof Error?caught.message:'Unable to load versions');setStatus('error');});
 };
 useEffect(load,[root]);
 const activate=async(version:VersionV2)=>{
  if(busy||version.active||!api)return;
  setBusy(true);setError('');
  try{
   const data=await read(await fetch(api+root+'/'+version.version+'/activate',{method:'POST',credentials:'include'}));
   setVersions(Array.isArray(data.versions)?data.versions:[]);onChanged();
  }catch(caught){setError(caught instanceof Error?caught.message:'Unable to switch version');}
  finally{setBusy(false);}
 };
 const upload=async(file:File)=>{
  if(!api||busy)return;
  setBusy(true);setError('');setProgress('Uploading…');
  try{
   const mime=file.name.toLowerCase().endsWith('.mp3')?'audio/mpeg':'audio/wav';
   const bytes=await file.arrayBuffer();
   const digest=await crypto.subtle.digest('SHA-256',bytes);
   const sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
   const init=await read(await fetch(api+'/api/library/files/init',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'audio',name:file.name,contentType:mime,size:file.size,sha256})}));
   let audioFileId=Number(init.id);
   if(!init.reused){
    if(typeof init.uploadUrl!=='string')throw Error('Upload location was not returned');
    const put=await fetch(init.uploadUrl,{method:'PUT',headers:{'Content-Type':mime},body:file});
    if(!put.ok)throw Error('Storage upload failed ('+put.status+')');
    const completion=await read(await fetch(api+'/api/library/files/'+init.id+'/complete',{method:'POST',credentials:'include'}));
    audioFileId=Number(completion.id);
   }
   setProgress('Saving version…');
   const data=await read(await fetch(api+root,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({audioFileId})}));
   setVersions(Array.isArray(data.versions)?data.versions:[]);onChanged();
  }catch(caught){setError(caught instanceof Error?caught.message:'Unable to upload version');}
  finally{setBusy(false);setProgress('');if(fileRef.current)fileRef.current.value='';}
 };
 // Dropping a file on a beat card opens this window and uploads it once.
 const dropped=useRef(false);
 useEffect(()=>{
  if(status!=='ready'||dropped.current||!isVersionAudioFileV2(beat.file))return;
  dropped.current=true;void upload(beat.file);
 },[status,beat.file]);
 return <GlassDialogOverlayV2 className="v2-versions-overlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)onClose()}}>
  <GlassDialogSurfaceV2 className="v2-versions-dialog" role="dialog" aria-modal="true" aria-label="Versions" busy={busy} onDismiss={onClose}>
   <header className="v2-versions-header"><div><h2>Versions</h2><p>{beat.title}</p></div><button type="button" aria-label="Close" disabled={busy} onClick={onClose}>×</button></header>
   <p className="v2-versions-help">The shared link always plays the active version. Old takes stay here.</p>
   {status==='loading'&&<p className="v2-versions-status" role="status"><LoaderCircle size={15} className="v2-versions-spin"/> Loading versions…</p>}
   {status==='error'&&<div className="v2-versions-status" role="alert">{error}<button type="button" onClick={load}>Retry</button></div>}
   {status==='ready'&&<div className="v2-versions-list">{versions.map(version=><div className={'v2-version'+(version.active?' is-active':'')} key={version.version}>
    <span className="v2-version-num">v{version.version}</span>
    <span className="v2-version-meta"><b>{version.name||'Original mix'}</b><small>{dateLabel(version.createdAt)}{version.size!==null?' · '+sizeLabel(version.size):''}</small></span>
    {version.active?<span className="v2-version-active"><Check size={14}/>Active</span>:
     <button type="button" className="v2-version-activate" disabled={busy} onClick={()=>void activate(version)}>Use this</button>}
   </div>)}</div>}
   <div className="v2-versions-upload">
    <input ref={fileRef} type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" hidden onChange={event=>{const file=event.target.files?.[0];if(file)void upload(file)}}/>
    <button type="button" className="v2-versions-add" disabled={busy} onClick={()=>fileRef.current?.click()}>{busy?<LoaderCircle size={15} className="v2-versions-spin"/>:<Upload size={15}/>}Upload new version</button>
    {progress&&<span className="v2-versions-progress" role="status">{progress}</span>}
   </div>
   {error&&status!=='error'&&<p className="v2-versions-error" role="alert">{error}</p>}
   <footer className="v2-versions-footer"><History size={14}/><span>{versions.length} version{versions.length===1?'':'s'}</span><button type="button" className="v2-versions-done" disabled={busy} onClick={onClose}>Done</button></footer>
  </GlassDialogSurfaceV2>
 </GlassDialogOverlayV2>;
}
