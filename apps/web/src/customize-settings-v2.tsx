import React,{useState} from 'react';
import {ArrowLeft,Check,Play,SkipBack,SkipForward,Heart} from 'lucide-react';
import {THEMES_V2,themeByIdV2,themeLogoV2,type ThemeIdV2} from './theme-v2';
import './customize-settings-v2.css';

// Settings > Customize: a page of its own with a large live preview of the app.
// Hover/focus on a theme applies it to the whole app at once (the preview uses
// the same CSS variables, so it follows); leaving restores the saved theme;
// clicking saves it. Cover art keeps its own colors, as in the app.
const COVERS=['01','07','12','19','24','33'];
const TITLES=['Midnight Run','Velvet Drill','Sao Paulo Nights','Chrome Heart','Lo Fi Tape','Ice Cold'];
const WAVE=[22,40,58,34,72,50,88,64,40,76,92,58,30,66,84,46,70,52,36,80,60,42,74,56,32,62,86,48,26,54];

export function ThemePreviewV2({theme}:{theme:ThemeIdV2}){
 return <div className="onece-customize-preview" aria-hidden="true">
  <div className="ocp-header"><img className="ocp-logo" src={themeLogoV2(theme)} alt=""/><span className="ocp-nav"><b>Home</b><span>World</span><span>Upload</span></span><span className="ocp-avatar"/></div>
  <div className="ocp-folders"><span className="ocp-chip is-on">Trap 2026</span><span className="ocp-chip">Drill</span><span className="ocp-chip">Placements</span></div>
  <div className="ocp-grid">{COVERS.map((cover,index)=><div className={'ocp-card'+(index===1?' is-playing':'')} key={cover}>
   <img src={`/landing/cover-${cover}.webp`} alt="" loading="lazy" decoding="async"/>
   <strong>{TITLES[index]}</strong><small>{index%2?'Beat':'Pack · 6 tracks'}</small>
  </div>)}</div>
  <div className="ocp-player">
   <img src="/landing/cover-07.webp" alt=""/>
   <div className="ocp-track"><strong>Velvet Drill</strong><small>140 BPM · F# minor</small></div>
   <span className="ocp-controls"><SkipBack size={15}/><span className="ocp-play"><Play size={15} fill="currentColor"/></span><SkipForward size={15}/></span>
   <div className="ocp-wave">{WAVE.map((height,index)=><i key={index} className={index<12?'is-played':index===12?'is-cursor':''} style={{height:height+'%'}}/>)}</div>
   <Heart size={15} className="ocp-heart"/>
  </div>
  <div className="ocp-actions"><span className="ocp-primary">Share</span><span className="ocp-accent">Publish</span><span className="ocp-danger">Delete</span></div>
 </div>;
}

export default function CustomizeSettingsV2({theme,saving,error,onBack,onChange,onPreview,onPreviewEnd}:{theme:ThemeIdV2;saving:boolean;error:string;onBack:()=>void;onChange:(theme:ThemeIdV2)=>Promise<void>;onPreview:(theme:ThemeIdV2)=>void;onPreviewEnd:()=>void}){
 const [hovered,setHovered]=useState<ThemeIdV2|null>(null);
 const shown=hovered??theme;
 const preview=(id:ThemeIdV2)=>{setHovered(id);onPreview(id);};
 const end=()=>{setHovered(null);onPreviewEnd();};
 return <section className="onece-customize" aria-label="Customize">
  <header className="onece-customize-head">
   <button type="button" onClick={onBack} className="onece-trash-back" aria-label="Back to Settings"><ArrowLeft size={17}/></button>
   <div><h2>Customize</h2><p>Pick a look for the whole app. Public pages, shared links and cover art keep their own colors.</p></div>
   <button type="button" className="onece-theme-reset" disabled={saving||theme==='original'} onClick={()=>void onChange('original')}>Back to Original</button>
  </header>
  <div className="onece-customize-body">
   <div className="onece-customize-stage">
    <ThemePreviewV2 theme={shown}/>
    <p className="onece-customize-caption">{themeByIdV2(shown).name}{shown===theme?' · in use':' · preview'}</p>
   </div>
   <div className="onece-customize-list" role="group" aria-label="Site theme">
    {THEMES_V2.map(option=><button key={option.id} type="button" className="onece-customize-option" aria-pressed={theme===option.id} disabled={saving}
     onPointerEnter={event=>{if(event.pointerType==='mouse')preview(option.id);}} onPointerLeave={event=>{if(event.pointerType==='mouse')end();}}
     onFocus={()=>preview(option.id)} onBlur={end} onClick={()=>void onChange(option.id)}>
     <span className="onece-customize-swatch">{(['background','surface','accent','text'] as const).map(token=><i key={token} style={{background:option.tokens[token]}}/>)}</span>
     <img className="onece-theme-logo" src={option.logo} alt=""/>
     <span className="onece-theme-name">{option.name}</span>
     {theme===option.id&&<Check size={15} aria-hidden="true"/>}
    </button>)}
   </div>
  </div>
  {error&&<p className="onece-account-error" role="alert">{error}</p>}
 </section>;
}
