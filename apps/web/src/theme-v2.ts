// T134 site themes, generated from the approved T132 tokens (30 per theme).
// The Original theme is the current look; it must keep every existing visual.
export type ThemeIdV2='original'|'silver'|'black'|'ice-blue'|'lime'|'green'|'gold'|'red'|'pink';
export type ThemeV2={id:ThemeIdV2;name:string;logo:string;preview:string;tokens:Record<string,string>};
export const THEMES_V2:readonly ThemeV2[]=[
  {id:'original',name:'Original',logo:'/themes/logos/original.webp',preview:'/themes/previews/original.webp',tokens:{
    'background':'#09080e',
    'surface':'#1b1b1e',
    'surfaceTop':'#353537',
    'surfaceAlt':'#26242c',
    'control':'#121117',
    'input':'#19191c',
    'text':'#f5f3ff',
    'textMuted':'#a1a1a6',
    'accent':'#a78bfa',
    'accentHover':'#c4b5fd',
    'accentText':'#150f24',
    'accentSoft':'#a78bfa14',
    'focus':'#8b5cf6',
    'selection':'#efeff0',
    'buttonPrimary':'#efeff0',
    'buttonPrimaryText':'#171719',
    'waveIdle':'#69646f',
    'wavePlayed':'#a78bfa',
    'waveCursor':'#c4b5fd',
    'coverFallback':'#241c32',
    'discFallback':'#514c59',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }},
  {id:'silver',name:'Silver',logo:'/themes/logos/silver.webp',preview:'/themes/previews/silver.webp',tokens:{
    'background':'#06080c',
    'surface':'#14171c',
    'surfaceTop':'#2a2e34',
    'surfaceAlt':'#1c2126',
    'control':'#0e1115',
    'input':'#0f1215',
    'text':'#f4f7fc',
    'textMuted':'#a9b2be',
    'accent':'#cbd2da',
    'accentHover':'#e3e9f0',
    'accentText':'#121416',
    'accentSoft':'#cbd2da1f',
    'focus':'#cbd2da',
    'selection':'#cbd2da',
    'buttonPrimary':'#cbd2da',
    'buttonPrimaryText':'#121416',
    'waveIdle':'#59616c',
    'wavePlayed':'#cbd2da',
    'waveCursor':'#e3e9f0',
    'coverFallback':'#1f2329',
    'discFallback':'#51565c',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }},
  {id:'black',name:'Black',logo:'/themes/logos/black.webp',preview:'/themes/previews/black.webp',tokens:{
    'background':'#000000',
    'surface':'#101011',
    'surfaceTop':'#1f1f21',
    'surfaceAlt':'#18181a',
    'control':'#0c0c0d',
    'input':'#0b0b0c',
    'text':'#f7f7f7',
    'textMuted':'#b1b1b1',
    'accent':'#f4f4f5',
    'accentHover':'#ffffff',
    'accentText':'#0a0a0a',
    'accentSoft':'#f4f4f51f',
    'focus':'#f4f4f5',
    'selection':'#f4f4f5',
    'buttonPrimary':'#f4f4f5',
    'buttonPrimaryText':'#0a0a0a',
    'waveIdle':'#606060',
    'wavePlayed':'#f4f4f5',
    'waveCursor':'#ffffff',
    'coverFallback':'#1c1c1e',
    'discFallback':'#3d3d40',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }},
  {id:'ice-blue',name:'Ice Blue',logo:'/themes/logos/ice-blue.webp',preview:'/themes/previews/ice-blue.webp',tokens:{
    'background':'#05090c',
    'surface':'#13181c',
    'surfaceTop':'#282f34',
    'surfaceAlt':'#1a2226',
    'control':'#0c1115',
    'input':'#0e1215',
    'text':'#f2f8fc',
    'textMuted':'#a5b3be',
    'accent':'#6cc4f4',
    'accentHover':'#96d9ff',
    'accentText':'#011622',
    'accentSoft':'#6cc4f41f',
    'focus':'#6cc4f4',
    'selection':'#6cc4f4',
    'buttonPrimary':'#6cc4f4',
    'buttonPrimaryText':'#011622',
    'waveIdle':'#55636c',
    'wavePlayed':'#6cc4f4',
    'waveCursor':'#96d9ff',
    'coverFallback':'#0a2636',
    'discFallback':'#435867',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }},
  {id:'lime',name:'Lime',logo:'/themes/logos/lime.webp',preview:'/themes/previews/lime.webp',tokens:{
    'background':'#070905',
    'surface':'#161813',
    'surfaceTop':'#2c2f28',
    'surfaceAlt':'#1f221a',
    'control':'#0f110c',
    'input':'#11120e',
    'text':'#f5f8f2',
    'textMuted':'#aeb4a5',
    'accent':'#c6f432',
    'accentHover':'#dcff89',
    'accentText':'#101700',
    'accentSoft':'#c6f4321f',
    'focus':'#c6f432',
    'selection':'#c6f432',
    'buttonPrimary':'#c6f432',
    'buttonPrimaryText':'#101700',
    'waveIdle':'#5d6355',
    'wavePlayed':'#c6f432',
    'waveCursor':'#dcff89',
    'coverFallback':'#1e270d',
    'discFallback':'#515944',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }},
  {id:'green',name:'Green',logo:'/themes/logos/green.webp',preview:'/themes/previews/green.webp',tokens:{
    'background':'#060906',
    'surface':'#141915',
    'surfaceTop':'#29302a',
    'surfaceAlt':'#1c221d',
    'control':'#0d120e',
    'input':'#0f130f',
    'text':'#f3f8f4',
    'textMuted':'#a8b5aa',
    'accent':'#5ad87e',
    'accentHover':'#86eb9e',
    'accentText':'#011a07',
    'accentSoft':'#5ad87e1f',
    'focus':'#5ad87e',
    'selection':'#5ad87e',
    'buttonPrimary':'#5ad87e',
    'buttonPrimaryText':'#011a07',
    'waveIdle':'#58645a',
    'wavePlayed':'#5ad87e',
    'waveCursor':'#86eb9e',
    'coverFallback':'#112917',
    'discFallback':'#485b4b',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }},
  {id:'gold',name:'Gold',logo:'/themes/logos/gold.webp',preview:'/themes/previews/gold.webp',tokens:{
    'background':'#0b0804',
    'surface':'#1a1712',
    'surfaceTop':'#312d27',
    'surfaceAlt':'#242019',
    'control':'#13100b',
    'input':'#14110d',
    'text':'#faf6f1',
    'textMuted':'#b9b0a2',
    'accent':'#ebb34b',
    'accentHover':'#fccc79',
    'accentText':'#1d1100',
    'accentSoft':'#ebb34b1f',
    'focus':'#ebb34b',
    'selection':'#ebb34b',
    'buttonPrimary':'#ebb34b',
    'buttonPrimaryText':'#1d1100',
    'waveIdle':'#675f53',
    'wavePlayed':'#ebb34b',
    'waveCursor':'#fccc79',
    'coverFallback':'#2f2006',
    'discFallback':'#60533f',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }},
  {id:'red',name:'Red',logo:'/themes/logos/red.webp',preview:'/themes/previews/red.webp',tokens:{
    'background':'#0c0706',
    'surface':'#1c1515',
    'surfaceTop':'#342b2a',
    'surfaceAlt':'#271e1d',
    'control':'#150f0e',
    'input':'#151010',
    'text':'#fcf5f4',
    'textMuted':'#bfacaa',
    'accent':'#fa5344',
    'accentHover':'#ff7f6f',
    'accentText':'#260906',
    'accentSoft':'#fa53441f',
    'focus':'#fa5344',
    'selection':'#fa5344',
    'buttonPrimary':'#fa5344',
    'buttonPrimaryText':'#260906',
    'waveIdle':'#6d5c5a',
    'wavePlayed':'#fa5344',
    'waveCursor':'#ff7f6f',
    'coverFallback':'#361a18',
    'discFallback':'#684e4b',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }},
  {id:'pink',name:'Pink',logo:'/themes/logos/pink.webp',preview:'/themes/previews/pink.webp',tokens:{
    'background':'#0b0709',
    'surface':'#1b1518',
    'surfaceTop':'#332b2f',
    'surfaceAlt':'#261e22',
    'control':'#140f12',
    'input':'#151012',
    'text':'#fbf5f8',
    'textMuted':'#bcacb4',
    'accent':'#f68bca',
    'accentHover':'#ffaddb',
    'accentText':'#230919',
    'accentSoft':'#f68bca1f',
    'focus':'#f68bca',
    'selection':'#f68bca',
    'buttonPrimary':'#f68bca',
    'buttonPrimaryText':'#230919',
    'waveIdle':'#6a5c63',
    'wavePlayed':'#f68bca',
    'waveCursor':'#ffaddb',
    'coverFallback':'#321a28',
    'discFallback':'#644e5a',
    'danger':'#f2b0b7',
    'dangerBg':'#211822',
    'dangerButton':'#54292d',
    'dangerButtonText':'#ffb2b2',
    'success':'#86efac',
    'successBg':'#12261a',
    'border':'#ffffff1a',
    'borderStrong':'#ffffff33',
    'overlay':'#00000088'
  }}
];
export const THEME_IDS_V2=THEMES_V2.map(theme=>theme.id);
const byId=new Map(THEMES_V2.map(theme=>[theme.id,theme]));
/** Ids saved before the themes had English ids (browser copies, an older API). */
export const LEGACY_THEME_IDS_V2:Readonly<Record<string,ThemeIdV2>>={prata:'silver',preto:'black','azul-gelo':'ice-blue','verde-limao':'lime',verde:'green',dourado:'gold',vermelho:'red',rosa:'pink'};
/** Untrusted values (URL, local storage, server) fall back to Original. */
export function isThemeIdV2(value:unknown):value is ThemeIdV2{
 return typeof value==='string'&&byId.has(value as ThemeIdV2);
}
export function normalizeThemeV2(value:unknown):ThemeIdV2{
 if(isThemeIdV2(value))return value;
 return typeof value==='string'&&Object.hasOwn(LEGACY_THEME_IDS_V2,value)?LEGACY_THEME_IDS_V2[value]:'original';
}
export function themeByIdV2(value:unknown):ThemeV2{return byId.get(normalizeThemeV2(value))!;}
export function cssVariableV2(token:string):string{return '--1ce-'+token.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase());}
/** Header logos: Original keeps the current PNG, so its look does not change. */
// Header logo: the header-specific files use the same square canvas and logo
// position as /1ce-logo.png, so every theme shows the logo at the Original size.
export function themeLogoV2(value:unknown):string{const theme=themeByIdV2(value);return theme.id==='original'?'/1ce-logo.png':`/themes/logos/header/${theme.id}.webp`;}
export function themePreviewV2(value:unknown):string{return themeByIdV2(value).preview;}
/** Apply tokens as CSS variables on <html>; returns the applied theme id. */
export function applyThemeV2(value:unknown,root?:HTMLElement):ThemeIdV2{
 const theme=themeByIdV2(value);
 const target=root||(typeof document==='undefined'?null:document.documentElement);
 if(target){
  for(const [token,color] of Object.entries(theme.tokens))target.style.setProperty(cssVariableV2(token),color);
  target.setAttribute('data-theme',theme.id);
 }
 return theme.id;
}
/** Back to the stylesheet defaults (public pages stay on the Original look). */
export function clearThemeV2(root?:HTMLElement){
 const target=root||(typeof document==='undefined'?null:document.documentElement);
 if(!target)return;
 for(const token of ['background', 'surface', 'surfaceTop', 'surfaceAlt', 'control', 'input', 'text', 'textMuted', 'accent', 'accentHover', 'accentText', 'accentSoft', 'focus', 'selection', 'buttonPrimary', 'buttonPrimaryText', 'waveIdle', 'wavePlayed', 'waveCursor', 'coverFallback', 'discFallback', 'danger', 'dangerBg', 'dangerButton', 'dangerButtonText', 'success', 'successBg', 'border', 'borderStrong', 'overlay'])target.style.removeProperty(cssVariableV2(token));
 target.removeAttribute('data-theme');
}
export const THEME_STORAGE_PREFIX_V2='1ce.theme.v1.';
export function readStoredThemeV2(accountId:number,storage?:Pick<Storage,'getItem'>):ThemeIdV2{
 try{const store=storage||globalThis.localStorage;return normalizeThemeV2(store.getItem(THEME_STORAGE_PREFIX_V2+accountId));}
 catch{return 'original';}
}
export function storeThemeV2(accountId:number,value:unknown,storage?:Pick<Storage,'setItem'>):ThemeIdV2{
 const theme=normalizeThemeV2(value);
 try{(storage||globalThis.localStorage).setItem(THEME_STORAGE_PREFIX_V2+accountId,theme);}catch{}
 return theme;
}
