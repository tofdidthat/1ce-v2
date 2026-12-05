import {COVER_TEMPLATE_CATALOG_V2,type CoverTemplateCatalogEntryV2,type CoverTemplateFieldV2,type CoverTemplateKindV2} from './cover-templates-catalog-v2.ts';

export type {CoverTemplateFieldV2,CoverTemplateKindV2};
export type CoverTemplateMetaV2=CoverTemplateCatalogEntryV2;

// Coverless beats and packs: a fixed dark, low-saturation colour per item
// ("Paleta 1 - Escuros foscos", approved by the owner) under the white logo.
export const COVER_PALETTE_V2=[
 {id:'plum',name:'Plum',h:268,s:24,l:26},
 {id:'navy',name:'Navy',h:222,s:30,l:25},
 {id:'petrol',name:'Petrol',h:188,s:28,l:22},
 {id:'moss',name:'Moss',h:152,s:20,l:21},
 {id:'olive',name:'Olive',h:78,s:16,l:23},
 {id:'caramel',name:'Caramel',h:36,s:24,l:28},
 {id:'brick',name:'Brick',h:14,s:32,l:27},
 {id:'wine',name:'Wine',h:350,s:28,l:26},
 {id:'slate',name:'Slate',h:212,s:12,l:28},
 {id:'graphite',name:'Graphite',h:0,s:0,l:20}
] as const;
export type CoverPaletteIdV2=typeof COVER_PALETTE_V2[number]['id'];
export type CoverColorV2=typeof COVER_PALETTE_V2[number];
export type CoverColorChoiceV2='auto'|CoverPaletteIdV2;

export const COVER_TEMPLATES_V2=COVER_TEMPLATE_CATALOG_V2;
export const DEFAULT_CD_TEMPLATE_V2='boss-cd-fosco';
export const DEFAULT_PACK_TEMPLATE_V2='boss-pack-sai-gira';

const templatesById=new Map(COVER_TEMPLATE_CATALOG_V2.map(entry=>[entry.id,entry]));
const paletteById=new Map<string,CoverColorV2>(COVER_PALETTE_V2.map(color=>[color.id,color]));

export function coverTemplateKindForProjectV2(projectKind:'beat'|'pack'):CoverTemplateKindV2{
 return projectKind==='pack'?'pack-frame':'cd';
}
export function getCoverTemplateV2(id:unknown):CoverTemplateMetaV2|undefined{
 return typeof id==='string'?templatesById.get(id):undefined;
}
export function isCoverTemplateIdV2(id:unknown,kind?:CoverTemplateKindV2):id is string{
 const entry=getCoverTemplateV2(id);
 return Boolean(entry&&(!kind||entry.kind===kind));
}
export function coverTemplatesForKindV2(kind:CoverTemplateKindV2):readonly CoverTemplateMetaV2[]{
 return COVER_TEMPLATE_CATALOG_V2.filter(entry=>entry.kind===kind);
}
// An unknown, removed or wrong-kind template falls back to the default look.
export function resolveCoverTemplateIdV2(kind:CoverTemplateKindV2,id?:string|null):string{
 return isCoverTemplateIdV2(id,kind)?id:kind==='pack-frame'?DEFAULT_PACK_TEMPLATE_V2:DEFAULT_CD_TEMPLATE_V2;
}

export function isCoverPaletteIdV2(value:unknown):value is CoverPaletteIdV2{
 return typeof value==='string'&&paletteById.has(value);
}
// Stable across sessions, devices and viewers: the same item always gets the
// same colour in Home, the open pack, the player and the shared link.
export function autoCoverColorV2(seed:string|number):CoverColorV2{
 let hash=0x811c9dc5;
 for(const char of String(seed)){
  hash^=char.codePointAt(0)??0;
  hash=Math.imul(hash,0x01000193)>>>0;
 }
 return COVER_PALETTE_V2[hash%COVER_PALETTE_V2.length];
}
export function resolveCoverColorV2(choice:unknown,seed:string|number):CoverColorV2{
 return isCoverPaletteIdV2(choice)?paletteById.get(choice)!:autoCoverColorV2(seed);
}
export function coverColorCssV2(color:CoverColorV2,shift=0):string{
 return 'hsl('+color.h+' '+color.s+'% '+Math.max(0,Math.min(100,color.l+shift))+'%)';
}

// Per-item choice saved by the Edit window. Anything unexpected (old rows,
// tampered requests, removed templates) normalizes to the safe default.
export type CoverStyleV2={color:CoverColorChoiceV2;template:string|null;showTitle:boolean};
export const DEFAULT_COVER_STYLE_V2:CoverStyleV2=Object.freeze({color:'auto',template:null,showTitle:true});
export function normalizeCoverStyleV2(input:unknown,kind?:CoverTemplateKindV2):CoverStyleV2{
 const value=input&&typeof input==='object'&&!Array.isArray(input)?input as Record<string,unknown>:{};
 return {
  color:isCoverPaletteIdV2(value.color)?value.color:'auto',
  template:isCoverTemplateIdV2(value.template,kind)?value.template:null,
  showTitle:typeof value.showTitle==='boolean'?value.showTitle:true
 };
}

// User text reaches templates only as a CSS string value (inline custom
// property) or textContent, never as markup.
export function coverCssStringV2(value:unknown,max=120):string{
 const text=typeof value==='string'||typeof value==='number'?String(value):'';
 const clean=Array.from(text.replace(/[\u0000-\u001f\u007f]+/g,' ').trim()).slice(0,max).join('');
 return '"'+clean.replace(/[\\"]/g,'\\$&')+'"';
}

export type CoverTemplateFieldValuesV2={title?:string|null;author?:string|null;bpm?:string|number|null;count?:number|null};
const pad=(value:number)=>String(value).padStart(2,'0');
const cleanText=(value:unknown,max=80)=>Array.from((typeof value==='string'||typeof value==='number'?String(value):'').replace(/[\u0000-\u001f\u007f]+/g,' ').trim()).slice(0,max).join('');
export function coverTemplateFieldTextV2(field:CoverTemplateFieldV2,values:CoverTemplateFieldValuesV2):string{
 const author=cleanText(values.author);
 const bpm=cleanText(values.bpm,16);
 const count=Number.isSafeInteger(values.count)&&Number(values.count)>0?Number(values.count):0;
 switch(field){
  case 'prod-author':return author?'prod. '+author:'';
  case 'author-upper':return (author||'1CE').toUpperCase();
  case 'count-beats':return count?count+(count===1?' BEAT':' BEATS'):'';
  case 'bpm-label':return bpm?bpm+' BPM':'';
  case 'count-fraction':return count?'01 / '+pad(count):'';
  case 'side-count':return count?'A / '+pad(count):'A';
  case 'orbit':{
   const title=cleanText(values.title).toUpperCase()||'1CE';
   const parts=author?[title,author.toUpperCase(),title,author.toUpperCase()]:[title,title,title,title];
   return parts.join(' ✦ ')+' ✦ ';
  }
 }
}
