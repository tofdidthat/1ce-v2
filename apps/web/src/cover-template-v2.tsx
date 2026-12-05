import React,{useEffect,useId,useInsertionEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {COVER_TEMPLATE_LOADERS_V2} from './cover-template-loaders-v2.ts';
import {
 COVER_TEMPLATE_BASE_CSS_V2,COVER_TEMPLATE_SHARED_CSS_V2,coverTemplateClassNameV2,coverTemplateFieldTextV2,coverTemplateStyleV2,
 resolveCoverTemplateIdV2,type CoverTemplateAssetV2,type CoverTemplateFieldV2,type CoverTemplateFieldValuesV2,type CoverTemplateOptionsV2
} from './cover-templates-v2.ts';

// Template artwork and CSS are static, generated from the 1ce-templates
// repository, and loaded on demand (one chunk per template). They never
// contain user data: item text is set through textContent or CSS strings.
const loadedAssets=new Map<string,CoverTemplateAssetV2>();
const pendingAssets=new Map<string,Promise<CoverTemplateAssetV2>>();

export function loadCoverTemplateV2(id:string):Promise<CoverTemplateAssetV2>{
 const ready=loadedAssets.get(id);
 if(ready)return Promise.resolve(ready);
 const pending=pendingAssets.get(id);
 if(pending)return pending;
 const loader=COVER_TEMPLATE_LOADERS_V2[id];
 if(!loader)return Promise.reject(Error('Unknown cover template'));
 const promise=loader().then(module=>{
  loadedAssets.set(id,module.default);pendingAssets.delete(id);return module.default;
 },error=>{pendingAssets.delete(id);throw error;}); // a later render retries a failed chunk
 pendingAssets.set(id,promise);
 return promise;
}

/** Complete standalone CSS for one template (base + shared + template), e.g. for SVG foreignObject. */
export async function coverTemplateCssV2(id:string):Promise<string>{
 const asset=await loadCoverTemplateV2(id);
 return COVER_TEMPLATE_BASE_CSS_V2+COVER_TEMPLATE_SHARED_CSS_V2+asset.css;
}

function injectStyleV2(key:string,css:string){
 if(typeof document==='undefined'||document.head.querySelector('style[data-v2-tpl="'+key+'"]'))return;
 const style=document.createElement('style');
 style.dataset.v2Tpl=key;style.textContent=css;
 document.head.appendChild(style);
}
const injectBaseStylesV2=()=>injectStyleV2('base',COVER_TEMPLATE_BASE_CSS_V2+COVER_TEMPLATE_SHARED_CSS_V2);

/** Loads a template and applies its CSS to the page (e.g. on hover in the Edit picker). */
export async function preloadCoverTemplateV2(id:string):Promise<CoverTemplateAssetV2>{
 injectBaseStylesV2();
 const asset=await loadCoverTemplateV2(id);
 injectStyleV2(id,asset.css);
 return asset;
}

function useTemplateMarkupV2(id:string):string|null{
 const [,setRevision]=useState(0);
 const ready=loadedAssets.get(id);
 useInsertionEffect(()=>{
  injectBaseStylesV2();
  if(ready)injectStyleV2(id,ready.css);
 },[id,ready]);
 useEffect(()=>{
  if(loadedAssets.has(id))return;
  let alive=true;
  preloadCoverTemplateV2(id).then(()=>{if(alive)setRevision(value=>value+1);},()=>{/* keep the colour fallback */});
  return()=>{alive=false;};
 },[id]);
 return ready?ready.markup:null;
}

function orbitNodesV2(doc:Document,text:string):Node[]{
 const parts=text.split('✦');
 return parts.flatMap((part,index)=>{
  const nodes:Node[]=part?[doc.createTextNode(part)]:[];
  if(index<parts.length-1){
   const star=doc.createElementNS('http://www.w3.org/2000/svg','tspan');
   star.setAttribute('class','st');star.textContent='✦';nodes.push(star);
  }
  return nodes;
 });
}
/** Writes the item's text into the template's data-field slots (text only, never HTML). */
export function fillCoverTemplateFieldsV2(root:Element,values:CoverTemplateFieldValuesV2){
 const doc=root.ownerDocument;
 for(const element of Array.from(root.querySelectorAll('[data-field]'))){
  const field=element.getAttribute('data-field') as CoverTemplateFieldV2;
  const text=coverTemplateFieldTextV2(field,values);
  if(field==='orbit')element.replaceChildren(...orbitNodesV2(doc,text));
  else element.textContent=text;
 }
}

let snapshotCounter=0;
/**
 * Builds a detached, fully filled template element (same output as the
 * component) for canvas/video rendering. Serialize it with XMLSerializer and
 * pair it with coverTemplateCssV2(id) inside an SVG foreignObject.
 */
export async function createCoverTemplateElementV2(options:CoverTemplateOptionsV2,doc:Document=document):Promise<HTMLDivElement>{
 const id=resolveCoverTemplateIdV2(options.kind,options.templateId);
 const asset=await loadCoverTemplateV2(id);
 const uid='s'+(++snapshotCounter);
 const root=doc.createElement('div');
 root.className=coverTemplateClassNameV2(options,false);
 root.dataset.tpl=id;root.dataset.kind=options.kind;
 for(const [name,value] of Object.entries(coverTemplateStyleV2(options,uid)))root.style.setProperty(name,value);
 root.setAttribute('aria-hidden','true');
 root.innerHTML=asset.markup.split('__UID__').join(uid);
 fillCoverTemplateFieldsV2(root,{title:options.title,author:options.author,bpm:options.fields?.bpm,count:options.fields?.count});
 return root;
}

export type CoverTemplateV2Props=CoverTemplateOptionsV2;

// Fills 100% of its parent's square (see `fit` for disc/sleeve). Wrap it in the
// existing cover box; the parent should clip (overflow:hidden) for disc/sleeve.
export default function CoverTemplateV2(props:CoverTemplateV2Props){
 const {kind,templateId,title,author,fields,label}=props;
 const id=resolveCoverTemplateIdV2(kind,templateId);
 const raw=useTemplateMarkupV2(id);
 // Per-instance SVG ids so filters, gradients and text paths never collide.
 const uid='t'+useId().replace(/[^a-zA-Z0-9]/g,'');
 const markup=useMemo(()=>raw===null?null:raw.split('__UID__').join(uid),[raw,uid]);
 const root=useRef<HTMLDivElement|null>(null);
 const bpm=fields?.bpm??null,count=fields?.count??null;
 useLayoutEffect(()=>{
  if(root.current&&markup!==null)fillCoverTemplateFieldsV2(root.current,{title,author,bpm,count});
 },[markup,title,author,bpm,count]);
 return <div ref={root} className={coverTemplateClassNameV2(props,markup===null)} data-tpl={id} data-kind={kind}
  style={coverTemplateStyleV2(props,uid) as React.CSSProperties}
  role={label?'img':undefined} aria-label={label||undefined} aria-hidden={label?undefined:true}
  dangerouslySetInnerHTML={{__html:markup??''}}/>;
}

export {CoverTemplateV2};
