import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THEMES_V2,THEME_IDS_V2,applyThemeV2,clearThemeV2,normalizeThemeV2,readStoredThemeV2,storeThemeV2,themeLogoV2,themePreviewV2} from '../src/theme-v2.ts';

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

test('all nine themes expose the same thirty tokens',()=>{
 assert.deepEqual([...THEME_IDS_V2],['original','silver','black','ice-blue','lime','green','gold','red','pink']);
 assert.equal(THEMES_V2.length,9);
 // Saved ids stay as they are; the names users see are in English.
 assert.deepEqual(THEMES_V2.map(theme=>theme.name),['Original','Silver','Black','Ice Blue','Lime','Green','Gold','Red','Pink']);
 for(const theme of THEMES_V2){
  assert.equal(Object.keys(theme.tokens).length,30,theme.id);
  for(const value of Object.values(theme.tokens))assert.match(value,/^#[0-9a-f]{6}([0-9a-f]{2})?$/i,theme.id);
 }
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
});

test('header logos keep the square canvas of /1ce-logo.png, so the logo shows at the Original size',()=>{
 // The header box (120x44, object-fit: contain) sizes the image by its canvas;
 // a tightly cropped theme logo would render about twice as large.
 for(const id of THEME_IDS_V2.filter(id=>id!=='original')){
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
