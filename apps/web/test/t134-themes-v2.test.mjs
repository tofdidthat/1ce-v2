import test from 'node:test';
import assert from 'node:assert/strict';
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
 assert.deepEqual([...THEME_IDS_V2],['original','prata','preto','azul-gelo','verde-limao','verde','dourado','vermelho','rosa']);
 assert.equal(THEMES_V2.length,9);
 for(const theme of THEMES_V2){
  assert.equal(Object.keys(theme.tokens).length,30,theme.id);
  for(const value of Object.values(theme.tokens))assert.match(value,/^#[0-9a-f]{6}([0-9a-f]{2})?$/i,theme.id);
 }
});

test('an invalid or missing theme always falls back to Original',()=>{
 assert.equal(normalizeThemeV2('dourado'),'dourado');
 assert.equal(normalizeThemeV2('neon'),'original');
 assert.equal(normalizeThemeV2(null),'original');
 assert.equal(normalizeThemeV2(undefined),'original');
 assert.equal(themeLogoV2('nope'),'/1ce-logo.png');
 assert.equal(themeLogoV2('original'),'/1ce-logo.png');
 assert.equal(themeLogoV2('dourado'),'/themes/logos/dourado.webp');
 assert.equal(themePreviewV2('rosa'),'/themes/previews/rosa.webp');
});

test('applying a theme sets every CSS variable and the data-theme marker',()=>{
 const root=fakeRoot();
 assert.equal(applyThemeV2('azul-gelo',root),'azul-gelo');
 assert.equal(root.attributes['data-theme'],'azul-gelo');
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
 storeThemeV2(7,'dourado',storage);
 assert.equal(storage.values.get('1ce.theme.v1.7'),'dourado');
 assert.equal(readStoredThemeV2(7,storage),'dourado');
 assert.equal(readStoredThemeV2(8,storage),'original');
 storeThemeV2(7,'neon',storage);
 assert.equal(readStoredThemeV2(7,storage),'original');
 assert.equal(storage.values.get('1ce.theme.v1.7'),'original');
});
