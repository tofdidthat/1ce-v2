import React,{useEffect,useState} from 'react';
import {ArrowLeft,Check,Play,Pause,SkipBack,SkipForward,Heart,Bell,Search,Lock,Home,Globe,Upload,Share2} from 'lucide-react';
import {THEMES_V2,themeByIdV2,themeLogoV2,type ThemeIdV2} from './theme-v2';
import './customize-settings-v2.css';

// Settings > Customize: a page of its own with a large live preview of the app.
// Hover/focus on a theme applies it to the whole app at once (the preview uses
// the same CSS variables, so it follows); leaving restores the saved theme;
// clicking saves it. Cover art keeps its own colors, as in the app.
const CARDS=[
 {cover:'01',title:'Midnight Run',meta:'Pack · 6 tracks'},
 {cover:'07',title:'Velvet Drill',meta:'Beat · 140 BPM'},
 {cover:'12',title:'Sao Paulo Nights',meta:'Pack · 8 tracks'},
 {cover:'19',title:'Chrome Heart',meta:'Beat · 92 BPM'},
];
const WAVE=[22,40,58,34,72,50,88,64,40,76,92,58,30,66,84,46,70,52,36,80,60,42,74,56,32,62,86,48,26,54,68,44,78,38,58,30];

export function ThemePreviewV2({theme}:{theme:ThemeIdV2}){
 return <div className="onece-customize-preview" aria-hidden="true">
  <div className="ocp-chrome"><span className="ocp-dots"><i/><i/><i/></span><span className="ocp-url"><Lock size={10}/>1ce.lol/app</span></div>
  <div className="ocp-body">
   <div className="ocp-header">
    <img className="ocp-logo" src={themeLogoV2(theme)} alt=""/>
    <span className="ocp-nav"><b><Home size={12}/>Home</b><span><Globe size={12}/>World</span><span><Upload size={12}/>Upload</span></span>
    <span className="ocp-tools"><span className="ocp-icon"><Bell size={13}/><i className="ocp-badge"/></span><span className="ocp-avatar"/></span>
   </div>
   <div className="ocp-title">
    <div><strong>Home</strong><small>24 projects</small></div>
    <span className="ocp-search"><Search size={12}/>Search</span>
    <span className="ocp-button ocp-primary"><Share2 size={12}/>Share</span>
    <span className="ocp-button ocp-accent"><Upload size={12}/>Upload</span>
   </div>
   <div className="ocp-folders"><span className="ocp-chip is-on">Trap 2026</span><span className="ocp-chip">Drill</span><span className="ocp-chip">Placements</span><span className="ocp-chip">Sold</span></div>
   <div className="ocp-grid">{CARDS.map((card,index)=><div className={'ocp-card'+(index===1?' is-playing':'')} key={card.cover}>
    <span className="ocp-art"><img src={`/landing/cover-${card.cover}.webp`} alt="" loading="lazy" decoding="async"/>{index===1&&<span className="ocp-art-play"><Pause size={14} fill="currentColor"/></span>}</span>
    <strong>{card.title}</strong><small>{index===1&&<span className="ocp-eq"><i/><i/><i/></span>}{card.meta}</small>
   </div>)}</div>
  </div>
  <div className="ocp-player">
   <img src="/landing/cover-07.webp" alt=""/>
   <div className="ocp-track"><strong>Velvet Drill</strong><small>140 BPM · F# minor</small></div>
   <span className="ocp-controls"><SkipBack size={14}/><span className="ocp-play"><Play size={14} fill="currentColor"/></span><SkipForward size={14}/></span>
   <span className="ocp-time">1:12</span>
   <div className="ocp-wave">{WAVE.map((height,index)=><i key={index} className={index<14?'is-played':index===14?'is-cursor':''} style={{height:height+'%'}}/>)}</div>
   <span className="ocp-time">3:05</span>
   <Heart size={14} className="ocp-heart" fill="currentColor"/>
  </div>
 </div>;
}

export default function CustomizeSettingsV2({theme,saving,error,onBack,onChange,onPreview,onPreviewEnd}:{theme:ThemeIdV2;saving:boolean;error:string;onBack:()=>void;onChange:(theme:ThemeIdV2)=>Promise<void>;onPreview:(theme:ThemeIdV2)=>void;onPreviewEnd:()=>void}){
 const [hovered,setHovered]=useState<ThemeIdV2|null>(null);
 const shown=hovered??theme;
 const preview=(id:ThemeIdV2)=>{setHovered(id);onPreview(id);};
 const end=()=>{setHovered(null);onPreviewEnd();};
 // Warm the header logos so the hover swap is instant.
 useEffect(()=>{for(const option of THEMES_V2){const image=new Image();image.src=themeLogoV2(option.id);}},[]);
 return <section className="onece-customize" aria-label="Customize">
  <header className="onece-customize-head">
   <button type="button" onClick={onBack} className="onece-trash-back" aria-label="Back to Settings"><ArrowLeft size={17}/></button>
   <div><h2>Customize</h2><p>Pick a look for the whole app. Public pages, shared links and cover art keep their own colors.</p></div>
   <button type="button" className="onece-theme-reset" disabled={saving||theme==='original'} onClick={()=>void onChange('original')}>Back to Original</button>
  </header>
  <div className="onece-customize-body">
   <div className="onece-customize-stage">
    <div className="onece-customize-now"><strong>{themeByIdV2(shown).name}</strong><span className={shown===theme?'is-current':''}>{shown===theme?'In use':'Preview'}</span></div>
    <ThemePreviewV2 theme={shown}/>
   </div>
   <div className="onece-customize-themes">
    <h3>Themes <small>{THEMES_V2.length}</small></h3>
    <div className="onece-customize-list" role="group" aria-label="Site theme">
     {THEMES_V2.map(option=><button key={option.id} type="button" className="onece-customize-option" aria-pressed={theme===option.id} disabled={saving}
      onPointerEnter={event=>{if(event.pointerType==='mouse')preview(option.id);}} onPointerLeave={event=>{if(event.pointerType==='mouse')end();}}
      onFocus={()=>preview(option.id)} onBlur={end} onClick={()=>void onChange(option.id)}>
      <span className="onece-customize-swatch" style={{background:option.tokens.background,borderColor:option.tokens.borderStrong}}>
       <i style={{background:option.tokens.surface}}/><i style={{background:option.tokens.surfaceTop}}/><b style={{background:option.tokens.accent}}/>
      </span>
      <img className="onece-theme-logo" src={option.logo} alt=""/>
      <span className="onece-theme-name">{option.name}</span>
      {theme===option.id&&<Check size={15} aria-hidden="true"/>}
     </button>)}
    </div>
   </div>
  </div>
  {error&&<p className="onece-account-error" role="alert">{error}</p>}
 </section>;
}
