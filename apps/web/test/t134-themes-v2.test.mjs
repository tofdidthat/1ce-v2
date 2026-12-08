import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THEMES_V2,THEME_IDS_V2,THEME_BASE_IDS_V2,applyThemeV2,themeVariantV2,clearThemeV2,normalizeThemeV2,readStoredThemeV2,storeThemeV2,themeLogoV2,themePreviewV2} from '../src/theme-v2.ts';

function fakeRoot(){
 const props={};
 return {
  props,
  style:{setProperty:(key,value)=>{props[key]=value;},removeProperty:key=>{delete props[key];}},
  attributes:{},
  setAttribute(key,value){this.attributes[key]=value;},
  removeAttribute(key){delete this.attributes[key];}
 };
}
function fakeStorage(){const values=new Map();return {getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,value),values};}

const DARK_IDS=['original','silver','black','ice-blue','lime','green','gold','red','pink'];
const DARK_NAMES=['Original','Silver','Black','Ice Blue','Lime','Green','Gold','Red','Pink'];

test('all nine themes and their light versions expose the same thirty tokens',()=>{
 assert.deepEqual([...THEME_BASE_IDS_V2],DARK_IDS);
 assert.deepEqual([...THEME_IDS_V2],[...DARK_IDS,...DARK_IDS.map(id=>id+'-light')]);
 assert.equal(THEMES_V2.length,18);
 // Saved ids stay as they are; the names users see are in English.
 assert.deepEqual(THEMES_V2.map(theme=>theme.name),[...DARK_NAMES,...DARK_NAMES.map(name=>name+' Light')]);
 const keys=Object.keys(THEMES_V2[0].tokens);
 for(const theme of THEMES_V2){
  assert.equal(Object.keys(theme.tokens).length,30,theme.id);
  assert.deepEqual(Object.keys(theme.tokens),keys,theme.id);
  for(const value of Object.values(theme.tokens))assert.match(value,/^#[0-9a-f]{6}([0-9a-f]{2})?$/i,theme.id);
 }
});

test('each theme knows its base and mode, and themeVariantV2 switches between them',()=>{
 for(const theme of THEMES_V2){
  assert.equal(theme.id,theme.mode==='light'?`${theme.base}-light`:theme.base,theme.id);
  assert.ok(DARK_IDS.includes(theme.base),theme.id);
 }
 for(const base of DARK_IDS){
  assert.equal(themeVariantV2(base,'light'),base+'-light');
  assert.equal(themeVariantV2(base,'dark'),base);
  // Passing a light id (or a legacy id) as the base still lands on the right pair.
  assert.equal(themeVariantV2(base+'-light','dark'),base);
  assert.equal(themeVariantV2(base+'-light','light'),base+'-light');
 }
 assert.equal(themeVariantV2('dourado','light'),'gold-light');
 assert.equal(themeVariantV2('neon','light'),'original-light');
 assert.equal(themeVariantV2(null,'dark'),'original');
});

test('the dark themes did not change (T150 only adds light versions)',()=>{
 // Same tokens as main before T150; Original is the reference look of the app.
 const original=THEMES_V2.find(theme=>theme.id==='original');
 assert.equal(original.tokens.background,'#09080e');
 assert.equal(original.tokens.accent,'#a78bfa');
 const css=readFileSync(new URL('../src/theme-v2.css',import.meta.url),'utf8');
 const light=css.slice(css.indexOf('/* T150 light themes'));
 assert.ok(light.length>0&&light.length<css.length);
 // Every rule added for light mode is scoped to a `-light` theme id.
 for(const rule of light.replace(/\/\*[\s\S]*?\*\//g,'').split('}').map(part=>part.split('{')[0].trim()).filter(Boolean)){
  for(const selector of rule.split(',')){
   if(/^\s*(--|[a-z-]+\s*:)/.test(selector))continue;
   assert.match(selector,/data-theme(\$="-light"|="[a-z-]+-light")/,selector);
  }
 }
});

const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const lum=hex=>{const [r,g,b]=[1,3,5].map(i=>lin(parseInt(hex.slice(i,i+2),16)/255));return .2126*r+.7152*g+.0722*b;};
const contrast=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};

test('light themes keep AA text contrast on every surface',()=>{
 for(const theme of THEMES_V2.filter(theme=>theme.mode==='light')){
  const t=theme.tokens;
  for(const surface of ['background','surface','surfaceTop','surfaceAlt','control','input']){
   for(const ink of ['text','textMuted','accent'])assert.ok(contrast(t[ink],t[surface])>=4.5,`${theme.id} ${ink} on ${surface}: ${contrast(t[ink],t[surface]).toFixed(2)}`);
   assert.ok(contrast(t.danger,t[surface])>=4.5,`${theme.id} danger on ${surface}`);
  }
  assert.ok(contrast(t.accentText,t.accent)>=4.5,`${theme.id} accentText`);
  assert.ok(contrast(t.buttonPrimaryText,t.buttonPrimary)>=4.5,`${theme.id} buttonPrimaryText`);
  assert.ok(contrast(t.dangerButtonText,t.dangerButton)>=4.5,`${theme.id} dangerButtonText`);
  assert.ok(contrast(t.danger,t.dangerBg)>=4.5,`${theme.id} dangerBg`);
  assert.ok(contrast(t.success,t.successBg)>=4.5,`${theme.id} successBg`);
  assert.ok(lum(t.background)>.6&&lum(t.surface)>.8,`${theme.id} is light`);
 }
});

test('Original Light keeps the purple brand accent',()=>{
 const t=THEMES_V2.find(theme=>theme.id==='original-light').tokens;
 assert.equal(t.buttonPrimaryText,'#a78bfa');
 assert.equal(t.surface,'#ffffff');
 assert.deepEqual([t.background,t.surfaceTop,t.control],['#eef0f3','#f8f9fb','#e9ebee']);
});

test('an invalid or missing theme always falls back to Original',()=>{
 assert.equal(normalizeThemeV2('gold'),'gold');
 assert.equal(normalizeThemeV2('dourado'),'gold');
 assert.equal(normalizeThemeV2('constructor'),'original');
 assert.equal(normalizeThemeV2('neon'),'original');
 assert.equal(normalizeThemeV2(null),'original');
 assert.equal(normalizeThemeV2(undefined),'original');
 assert.equal(themeLogoV2('nope'),'/1ce-logo.png');
 assert.equal(themeLogoV2('original'),'/1ce-logo.png');
 assert.equal(themeLogoV2('gold'),'/themes/logos/header/gold.webp');
 assert.equal(themePreviewV2('pink'),'/themes/previews/pink.webp');
 // Light versions use the logo of their base theme and their own preview.
 assert.equal(normalizeThemeV2('gold-light'),'gold-light');
 assert.equal(normalizeThemeV2('dourado-light'),'original');
 assert.equal(themeLogoV2('gold-light'),'/themes/logos/header/gold.webp');
 assert.equal(themeLogoV2('original-light'),'/1ce-logo.png');
 assert.equal(themePreviewV2('pink-light'),'/themes/previews/pink-light.webp');
});

test('header logos keep the square canvas of /1ce-logo.png, so the logo shows at the Original size',()=>{
 // The header box (120x44, object-fit: contain) sizes the image by its canvas;
 // a tightly cropped theme logo would render about twice as large.
 for(const id of THEME_BASE_IDS_V2.filter(id=>id!=='original')){
  const file=readFileSync(new URL(`../public${themeLogoV2(id)}`,import.meta.url));
  assert.equal(file.toString('ascii',12,16),'VP8X',id);
  const width=file.readUIntLE(24,3)+1,height=file.readUIntLE(27,3)+1;
  assert.deepEqual([width,height],[256,256],id);
 }
});

test('hovering a theme in Customize also swaps the header logo, and leaving restores it',()=>{
 const workspace=readFileSync(new URL('../src/workspace-v1.tsx',import.meta.url),'utf8');
 assert.match(workspace,/const previewTheme=\(next:ThemeIdV2\)=>\{setThemePreview\(next\);applyThemeV2\(next\);\};/);
 assert.match(workspace,/const endThemePreview=\(\)=>\{setThemePreview\(null\);applyThemeV2\(theme\);\};/);
 assert.match(workspace,/logoSrc=\{themeLogoV2\(themePreview\?\?theme\)\}/);
});

test('every theme preview exists, including the light ones',()=>{
 for(const id of THEME_IDS_V2){
  const file=readFileSync(new URL(`../public${themePreviewV2(id)}`,import.meta.url));
  assert.equal(file.toString('ascii',8,12),'WEBP',id);
 }
});

test('applying a light theme sets its tokens and the -light marker',()=>{
 const root=fakeRoot();
 assert.equal(applyThemeV2('original-light',root),'original-light');
 assert.equal(root.attributes['data-theme'],'original-light');
 assert.equal(root.props['--1ce-surface'],'#ffffff');
 assert.equal(Object.keys(root.props).length,30);
 const storage=fakeStorage();storeThemeV2(3,'lime-light',storage);assert.equal(readStoredThemeV2(3,storage),'lime-light');
});

test('applying a theme sets every CSS variable and the data-theme marker',()=>{
 const root=fakeRoot();
 assert.equal(applyThemeV2('ice-blue',root),'ice-blue');
 assert.equal(root.attributes['data-theme'],'ice-blue');
 assert.equal(root.props['--1ce-background'],'#05090c');
 assert.equal(root.props['--1ce-accent'],'#6cc4f4');
 assert.equal(Object.keys(root.props).length,30);
 clearThemeV2(root);
 assert.equal(root.attributes['data-theme'],undefined);
 assert.equal(Object.keys(root.props).length,0);
});

test('the browser copy is per account and ignores corrupted values',()=>{
 const storage=fakeStorage();
 assert.equal(readStoredThemeV2(7,storage),'original');
 storeThemeV2(7,'gold',storage);
 assert.equal(storage.values.get('1ce.theme.v1.7'),'gold');
 assert.equal(readStoredThemeV2(7,storage),'gold');
 // A theme cached by an older build under its Portuguese id still loads.
 storage.values.set('1ce.theme.v1.7','dourado');
 assert.equal(readStoredThemeV2(7,storage),'gold');
 assert.equal(readStoredThemeV2(8,storage),'original');
 storeThemeV2(7,'neon',storage);
 assert.equal(readStoredThemeV2(7,storage),'original');
 assert.equal(storage.values.get('1ce.theme.v1.7'),'original');
});
