import React,{useEffect,useRef,useState} from 'react';
import {Pause,Play,Download,LoaderCircle,Music2} from 'lucide-react';
import './shared-pack-page-v2.css';
import {sharedPackMediaUrlV2,downloadSharedMp3V2,safeMp3NameV2,type PlayableProjectV2,type PlayableTrackV2} from './public-project-actions-v2';
import {zipArchiveV2} from './zip-archive-v2';
import CoverTemplateV2 from './cover-template-v2';
import {normalizeCoverStyleV2,resolveCoverColorV2} from './cover-templates-v2';

// Anonymous pack preview opened from a revocable share link. Playback and
// downloads use token-scoped media URLs; nothing from the owner's library is
// listed and no account screen is shown.
export default function SharedPackPageV2({token,manifest}:{token:string;manifest:PlayableProjectV2}){
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const abortRef=useRef<AbortController|null>(null);
 const [current,setCurrent]=useState<number|null>(null);
 const [playing,setPlaying]=useState(false);
 const [busy,setBusy]=useState<string|null>(null);
 const [progress,setProgress]=useState('');
 const [error,setError]=useState('');
 const [coverFailed,setCoverFailed]=useState(false);
 const coverId=manifest.cover_file_id;
 const tracks=manifest.tracks;
 const coverUrl=coverId?sharedPackMediaUrlV2(token,'cover',coverId):null;
 const coverStyle=normalizeCoverStyleV2(manifest.cover_style,'pack-frame');
 const coverColor=resolveCoverColorV2(coverStyle.color,manifest.id+':'+manifest.owner_id);

 useEffect(()=>{document.title=manifest.title+' — 1CE'},[manifest.title]);
 useEffect(()=>()=>{abortRef.current?.abort()},[]);

 const playTrack=(index:number)=>{
  const audio=audioRef.current;
  if(!audio)return;
  if(index===current){
   if(audio.paused){void audio.play().catch(()=>setError('This browser could not play the audio.'));}
   else audio.pause();
   return;
  }
  setError('');
  setCurrent(index);
  audio.src=sharedPackMediaUrlV2(token,'audio',tracks[index].audio_file_id);
  void audio.play().catch(()=>{setPlaying(false);setError('This browser could not play the audio.');});
 };
 const nextTrack=()=>{
  if(current==null)return;
  const next=current+1;
  if(next<tracks.length)playTrack(next);
  else{setPlaying(false);setCurrent(null);}
 };
 const downloadTrack=async(track:PlayableTrackV2)=>{
  const controller=new AbortController();
  abortRef.current?.abort();
  abortRef.current=controller;
  setBusy(track.id);setError('');
  try{await downloadSharedMp3V2(token,track,controller.signal);}
  catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Unable to download MP3');}
  finally{if(abortRef.current===controller){abortRef.current=null;setBusy(null);}}
 };
 const downloadAll=async()=>{
  if(busy)return;
  const controller=new AbortController();
  abortRef.current?.abort();
  abortRef.current=controller;
  setBusy('all');setError('');setProgress('');
  try{
   const entries:{name:string;body:Blob}[]=[];
   for(let index=0;index<tracks.length;index++){
    if(controller.signal.aborted)throw Error('Download cancelled');
    setProgress((index+1)+' of '+tracks.length);
    const response=await fetch(sharedPackMediaUrlV2(token,'audio',tracks[index].audio_file_id),{credentials:'include',cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error('Unable to download '+tracks[index].title);
    const blob=await response.blob();
    if(!blob.size)throw Error('Empty audio file');
    entries.push({name:String(index+1).padStart(2,'0')+' '+safeMp3NameV2(tracks[index].title),body:blob});
   }
   setProgress('Packing');
   const archive=await zipArchiveV2(entries,controller.signal);
   const objectUrl=URL.createObjectURL(archive);
   try{
    const anchor=document.createElement('a');
    anchor.href=objectUrl;anchor.download=safeMp3NameV2(manifest.title).replace(/\.mp3$/i,'')+'.zip';
    document.body.appendChild(anchor);anchor.click();anchor.remove();
   }finally{setTimeout(()=>URL.revokeObjectURL(objectUrl),30_000)}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Unable to download the pack');}
  finally{if(abortRef.current===controller){abortRef.current=null;setBusy(null);setProgress('');}}
 };
 return <div className="onece-shared-page">
  <header className="onece-shared-header">
   <a href="/" className="onece-shared-brand" aria-label="1CE home"><img src="/1ce-logo.png" alt="1CE"/></a>
   <span className="onece-shared-badge">Shared pack</span>
  </header>
  <main className="onece-shared-main">
   <section className="onece-shared-pack" aria-label={manifest.title}>
    <div className="onece-shared-cover">
     {coverUrl&&!coverFailed?<img src={coverUrl} alt="" loading="lazy" onError={()=>setCoverFailed(true)}/>:
      coverStyle.template?
       <CoverTemplateV2 kind="pack-frame" templateId={coverStyle.template} color={coverColor} title={manifest.title}
        showTitle={coverStyle.showTitle} fit="sleeve" label={manifest.title+' cover'}/>:
       <span className="onece-shared-cover-fallback" style={{background:'linear-gradient(150deg,hsl('+coverColor.h+' '+coverColor.s+'% '+Math.min(80,coverColor.l+12)+'%),hsl('+coverColor.h+' '+coverColor.s+'% '+coverColor.l+'%) 55%,hsl('+coverColor.h+' '+coverColor.s+'% '+Math.max(6,coverColor.l-10)+'%)'}}><Music2 size={34} aria-hidden="true"/></span>}
    </div>
    <div className="onece-shared-info">
     <p className="onece-shared-eyebrow">{tracks.length} {tracks.length===1?'beat':'beats'}</p>
     <h1>{manifest.title}</h1>
     <p className="onece-shared-note">Listen and download the MP3 files. No account needed.</p>
     <button type="button" className="onece-shared-download-all" onClick={()=>void downloadAll()} disabled={!!busy}>
      {busy==='all'?<LoaderCircle size={16} className="onece-shared-spin" aria-hidden="true"/>:<Download size={16} aria-hidden="true"/>}
      {busy==='all'?(progress?('Downloading '+progress):'Preparing'):'Download all'}
     </button>
    </div>
   </section>
   <ol className="onece-shared-tracks">
    {tracks.map((track,index)=>{
     const active=index===current;
     return <li key={track.id} className={active?'is-active':''}>
      <button type="button" className="onece-shared-track-play" onClick={()=>playTrack(index)}
       aria-label={(active&&playing?'Pause ':'Play ')+track.title} aria-pressed={active&&playing}>
       {active&&playing?<Pause size={18} aria-hidden="true"/>:<Play size={18} aria-hidden="true"/>}
      </button>
      <span className="onece-shared-track-title">{track.title}</span>
      <button type="button" className="onece-shared-track-download" onClick={()=>void downloadTrack(track)}
       disabled={!!busy} aria-label={'Download '+track.title+' MP3'}>
       {busy===track.id?<LoaderCircle size={17} className="onece-shared-spin" aria-hidden="true"/>:<Download size={17} aria-hidden="true"/>}
      </button>
     </li>;
    })}
   </ol>
   {error&&<p className="onece-shared-error" role="alert">{error}</p>}
   <audio ref={audioRef} preload="metadata" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
    onEnded={nextTrack} aria-label="Pack player"/>
  </main>
  <footer className="onece-shared-footer"><span>© 2026 1CE</span><nav><a href="/terms">Terms</a><a href="/privacy">Privacy</a></nav></footer>
 </div>;
}
