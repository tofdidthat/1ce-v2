import React,{useEffect,useRef,useState} from 'react';
import {Pause,Play,Download,LoaderCircle,Music2} from 'lucide-react';
import './shared-pack-page-v2.css';
import {safeMp3NameV2,type PlayableProjectV2} from './public-project-actions-v2';
import {sharedMediaUrlV2,sharedDownloadUrlV2,reportSharedPlayV2,type SharedLinkInfoV2} from './shared-link-v2';
import SharedTrackCommentsV2 from './shared-track-comments-v2';
import {zipArchiveV2} from './zip-archive-v2';
import CoverTemplateV2 from './cover-template-v2';
import {normalizeCoverStyleV2,resolveCoverColorV2} from './cover-templates-v2';

const allLink:SharedLinkInfoV2={downloads:'all',comments:true,protected:false};
const playId=()=>typeof crypto.randomUUID==='function'?crypto.randomUUID():'00000000-0000-4000-8000-'+String(Date.now()).slice(-12).padStart(12,'0');

// Anonymous preview opened from a revocable share link. Playback, downloads and
// comments use token-scoped URLs (plus the unlock key of a password link);
// nothing from the owner's library is listed and no account screen is shown.
export default function SharedPackPageV2({token,manifest,link=allLink,downloadable}:{token:string;manifest:PlayableProjectV2;link?:SharedLinkInfoV2;downloadable?:ReadonlySet<string>}){
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const abortRef=useRef<AbortController|null>(null);
 const playRef=useRef<{beatId:string;playId:string;reported:number}|null>(null);
 const [current,setCurrent]=useState<number|null>(manifest.tracks.length===1?0:null);
 const [playing,setPlaying]=useState(false);
 const [started,setStarted]=useState(false);
 const [elapsed,setElapsed]=useState(0);
 const [duration,setDuration]=useState(0);
 const [busy,setBusy]=useState<string|null>(null);
 const [progress,setProgress]=useState('');
 const [error,setError]=useState('');
 const [coverFailed,setCoverFailed]=useState(false);
 const coverId=manifest.cover_file_id;
 const tracks=manifest.tracks;
 const canDownload=(trackId:string)=>downloadable?downloadable.has(trackId):link.downloads!=='none';
 const anyDownload=tracks.some(track=>canDownload(track.id));
 const coverUrl=coverId?sharedMediaUrlV2(token,'cover',coverId):null;
 const coverStyle=normalizeCoverStyleV2(manifest.cover_style,'pack-frame');
 const coverColor=resolveCoverColorV2(coverStyle.color,manifest.id+':'+manifest.owner_id);
 const isBeat=manifest.kind==='beat';

 useEffect(()=>{document.title=manifest.title+' — 1CE'},[manifest.title]);
 useEffect(()=>()=>{abortRef.current?.abort()},[]);

 // How far the visitor listened goes to the owner's Activity (best effort).
 const report=(force=false)=>{
  const audio=audioRef.current,play=playRef.current;
  if(!audio||!play)return;
  const seconds=audio.currentTime;
  if(!force&&seconds-play.reported<15)return;
  play.reported=seconds;
  reportSharedPlayV2(token,{beatId:play.beatId,playId:play.playId,seconds,duration:Number.isFinite(audio.duration)?audio.duration:0});
 };
 const load=(index:number)=>{
  const audio=audioRef.current;
  if(!audio)return null;
  report(true);
  setError('');setCurrent(index);setElapsed(0);setDuration(0);setStarted(true);
  audio.src=sharedMediaUrlV2(token,'audio',tracks[index].audio_file_id);
  playRef.current={beatId:tracks[index].id,playId:playId(),reported:0};
  return audio;
 };
 const playTrack=(index:number)=>{
  const audio=audioRef.current;
  if(!audio)return;
  if(index===current&&audio.src){
   if(audio.paused){void audio.play().catch(()=>setError('This browser could not play the audio.'));}
   else audio.pause();
   return;
  }
  void load(index)?.play().catch(()=>{setPlaying(false);setError('This browser could not play the audio.');});
 };
 const seek=(seconds:number)=>{
  const audio=audioRef.current;
  if(!audio||current===null)return;
  if(!audio.src)load(current);
  audio.currentTime=seconds;
  if(audio.paused)void audio.play().catch(()=>{});
 };
 const nextTrack=()=>{
  report(true);
  if(current==null)return;
  const next=current+1;
  if(next<tracks.length)playTrack(next);
  else setPlaying(false);
 };
 const downloadTrack=(trackId:string)=>{
  // The server checks the per-track rule and sends the file as an attachment.
  const anchor=document.createElement('a');
  anchor.href=sharedDownloadUrlV2(token,trackId);anchor.rel='noopener';
  document.body.appendChild(anchor);anchor.click();anchor.remove();
 };
 const downloadAll=async()=>{
  if(busy)return;
  const controller=new AbortController();
  abortRef.current?.abort();
  abortRef.current=controller;
  setBusy('all');setError('');setProgress('');
  try{
   const allowed=tracks.filter(track=>canDownload(track.id));
   const entries:{name:string;body:Blob}[]=[];
   for(let index=0;index<allowed.length;index++){
    if(controller.signal.aborted)throw Error('Download cancelled');
    setProgress((index+1)+' of '+allowed.length);
    const response=await fetch(sharedDownloadUrlV2(token,allowed[index].id),{credentials:'include',cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error(response.status===403?'Downloads are off for '+allowed[index].title:'Unable to download '+allowed[index].title);
    const blob=await response.blob();
    if(!blob.size)throw Error('Empty audio file');
    const wav=/wav/i.test(response.headers.get('content-type')||'');
    entries.push({name:String(index+1).padStart(2,'0')+' '+safeMp3NameV2(allowed[index].title).replace(/\.mp3$/i,wav?'.wav':'.mp3'),body:blob});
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
 const activeTrack=current===null?null:tracks[current]??null;
 return <div className="onece-shared-page">
  <header className="onece-shared-header">
   <a href="/" className="onece-shared-brand" aria-label="1CE home"><img src="/1ce-logo.png" alt="1CE"/></a>
   <span className="onece-shared-badge">{isBeat?'Shared beat':'Shared pack'}</span>
  </header>
  <main className="onece-shared-main">
   <section className="onece-shared-pack" aria-label={manifest.title}>
    <div className="onece-shared-cover">
     {coverUrl&&!coverFailed?<img src={coverUrl} alt="" loading="lazy" onError={()=>setCoverFailed(true)}/>:
      coverStyle.template?
       <CoverTemplateV2 kind="pack-frame" templateId={coverStyle.template} color={coverColor} title={manifest.title}
        showTitle={coverStyle.showTitle} fit="sleeve" playing={playing} label={manifest.title+' cover'}/>:
       <span className="onece-shared-cover-fallback" style={{background:'linear-gradient(150deg,hsl('+coverColor.h+' '+coverColor.s+'% '+Math.min(80,coverColor.l+12)+'%),hsl('+coverColor.h+' '+coverColor.s+'% '+coverColor.l+'%) 55%,hsl('+coverColor.h+' '+coverColor.s+'% '+Math.max(6,coverColor.l-10)+'%)'}}><Music2 size={34} aria-hidden="true"/></span>}
    </div>
    <div className="onece-shared-info">
     <p className="onece-shared-eyebrow">{tracks.length} {tracks.length===1?'beat':'beats'}</p>
     <h1>{manifest.title}</h1>
     <p className="onece-shared-note">{anyDownload?'Listen and download. No account needed.':'Listen here. Downloads are off for this link.'}</p>
     {anyDownload&&tracks.length>1&&<button type="button" className="onece-shared-download-all" onClick={()=>void downloadAll()} disabled={!!busy}>
      {busy==='all'?<LoaderCircle size={16} className="onece-shared-spin" aria-hidden="true"/>:<Download size={16} aria-hidden="true"/>}
      {busy==='all'?(progress?('Downloading '+progress):'Preparing'):'Download all'}
     </button>}
    </div>
   </section>
   <audio className="onece-shared-audio-player" ref={audioRef} preload="metadata" controls={started}
    onPlay={()=>setPlaying(true)} onPause={()=>{setPlaying(false);report(true);}} onEnded={nextTrack}
    onTimeUpdate={event=>{setElapsed(event.currentTarget.currentTime);report();}}
    onLoadedMetadata={event=>setDuration(Number.isFinite(event.currentTarget.duration)?event.currentTarget.duration:0)}
    aria-label={isBeat?'Beat player':'Pack player'}/>
   {activeTrack&&link.comments&&<SharedTrackCommentsV2 key={activeTrack.id} token={token} beatId={activeTrack.id} elapsed={elapsed} duration={duration} onSeek={seek}/>}
   <ol className="onece-shared-tracks">
    {tracks.map((track,index)=>{
     const active=index===current;
     return <li key={track.id} className={active?'is-active':''}>
      <button type="button" className="onece-shared-track-play" onClick={()=>playTrack(index)}
       aria-label={(active&&playing?'Pause ':'Play ')+track.title} aria-pressed={active&&playing}>
       {active&&playing?<Pause size={18} aria-hidden="true"/>:<Play size={18} aria-hidden="true"/>}
      </button>
      <span className="onece-shared-track-title">{track.title}</span>
      {canDownload(track.id)&&<button type="button" className="onece-shared-track-download" onClick={()=>downloadTrack(track.id)}
       disabled={!!busy} aria-label={'Download '+track.title}>
       <Download size={17} aria-hidden="true"/>
      </button>}
     </li>;
    })}
   </ol>
   {error&&<p className="onece-shared-error" role="alert">{error}</p>}
  </main>
  <footer className="onece-shared-footer"><span>© 2026 1CE</span><nav><a href="/terms">Terms</a><a href="/privacy">Privacy</a></nav></footer>
 </div>;
}
