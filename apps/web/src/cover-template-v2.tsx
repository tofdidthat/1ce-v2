import React,{useEffect,useId,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {COVER_TEMPLATE_MARKUP_LOADERS_V2} from './cover-template-loaders-v2.ts';
import {coverCssStringV2,coverTemplateFieldTextV2,getCoverTemplateV2,resolveCoverTemplateIdV2,type CoverColorV2,type CoverTemplateFieldV2,type CoverTemplateKindV2} from './cover-templates-v2.ts';
import './cover-template-v2.css';
import './cover-templates-v2.css';

// Template artwork is static, generated from the 1ce-templates repository and
// loaded once per template; it never contains user data.
const loadedMarkup=new Map<string,string>();
const pendingMarkup=new Map<string,Promise<string>>();

export function preloadCoverTemplateV2(id:string):Promise<string>{
 const ready=loadedMarkup.get(id);
 if(ready!==undefined)return Promise.resolve(ready);
 const pending=pendingMarkup.get(id);
 if(pending)return pending;
 const loader=COVER_TEMPLATE_MARKUP_LOADERS_V2[id];
 if(!loader)return Promise.reject(Error('Unknown cover template'));
 const promise=loader().then(module=>{
  loadedMarkup.set(id,module.default);pendingMarkup.delete(id);return module.default;
 },error=>{pendingMarkup.delete(id);throw error;}); // a later render retries a failed chunk
 pendingMarkup.set(id,promise);
 return promise;
}

function useTemplateMarkupV2(id:string):string|null{
 const [,setRevision]=useState(0);
 useEffect(()=>{
  if(loadedMarkup.has(id))return;
  let alive=true;
  preloadCoverTemplateV2(id).then(()=>{if(alive)setRevision(value=>value+1);},()=>{/* keep the colour fallback */});
  return()=>{alive=false;};
 },[id]);
 return loadedMarkup.get(id)??null;
}

function orbitNodesV2(text:string):Node[]{
 const parts=text.split('✦');
 return parts.flatMap((part,index)=>{
  const nodes:Node[]=part?[document.createTextNode(part)]:[];
  if(index<parts.length-1){
   const star=document.createElementNS('http://www.w3.org/2000/svg','tspan');
   star.setAttribute('class','st');star.textContent='✦';nodes.push(star);
  }
  return nodes;
 });
}

export type CoverTemplateV2Props={
 kind:CoverTemplateKindV2;
 /** null/unknown/wrong kind uses the default look for the kind. */
 templateId?:string|null;
 color:CoverColorV2;
 title?:string|null;
 author?:string|null;
 showTitle?:boolean;
 /** Animated templates only move while playing (and on hover when enabled). */
 playing?:boolean;
 animateOnHover?:boolean;
 spinSeconds?:number|null;
 fields?:{bpm?:string|number|null;key?:string|null;count?:number|null};
 className?:string;
 /** Accessible name; without it the artwork is decorative. */
 label?:string;
};

// Fills 100% of its parent's square. Wrap it in the existing cover box.
export default function CoverTemplateV2({kind,templateId,color,title,author,showTitle=true,playing=false,animateOnHover=false,spinSeconds,fields,className,label}:CoverTemplateV2Props){
 const id=resolveCoverTemplateIdV2(kind,templateId);
 const meta=getCoverTemplateV2(id);
 const raw=useTemplateMarkupV2(id);
 // Per-instance SVG ids so filters, gradients and text paths never collide.
 const uid='t'+useId().replace(/[^a-zA-Z0-9]/g,'');
 const markup=useMemo(()=>raw===null?null:raw.split('__UID__').join(uid),[raw,uid]);
 const root=useRef<HTMLDivElement|null>(null);
 const bpm=fields?.bpm??null,count=fields?.count??null;
 useLayoutEffect(()=>{
  const node=root.current;
  if(!node||markup===null)return;
  for(const element of Array.from(node.querySelectorAll('[data-field]'))){
   const field=element.getAttribute('data-field') as CoverTemplateFieldV2;
   const text=coverTemplateFieldTextV2(field,{title,author,bpm,count});
   if(field==='orbit')element.replaceChildren(...orbitNodesV2(text));
   else element.textContent=text;
  }
 },[markup,title,author,bpm,count]);
 const style:Record<string,string>={
  '--h':String(color.h),'--s':color.s+'%','--l':color.l+'%',
  '--title':showTitle?coverCssStringV2(title):'""',
  '--author':coverCssStringV2(author),
  '--bpm':coverCssStringV2(bpm,16),
  '--key':coverCssStringV2(fields?.key,8)
 };
 if(!showTitle)style['--title-display']='none';
 if(typeof spinSeconds==='number'&&Number.isFinite(spinSeconds)&&spinSeconds>0)style['--spin-duration']=spinSeconds+'s';
 for(const urlId of meta?.urlIds??[])style['--v2tpl-u-'+urlId]='url(#'+urlId+'-'+uid+')';
 const classes=['v2-tpl',markup===null&&'is-loading',playing&&'is-playing',animateOnHover&&'is-hover-play',!showTitle&&'is-untitled',className].filter(Boolean).join(' ');
 return <div ref={root} className={classes} data-tpl={id} data-kind={kind} style={style as React.CSSProperties}
  role={label?'img':undefined} aria-label={label||undefined} aria-hidden={label?undefined:true}
  dangerouslySetInnerHTML={{__html:markup??''}}/>;
}

export {CoverTemplateV2};
