import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// T121 replaced the compact header dropdown with a sidebar (desktop), the photo
// menu and a bottom tab bar (phone/tablet).
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const workspace=read('workspace-v1.tsx');
const nav=read('workspace-nav-v2.tsx');
const css=read('workspace-nav-v2.css');

test('desktop sidebar: Home, World, Upload, folders and New folder, collapsible and remembered',()=>{
 assert.match(workspace,/\{ id: 'library', label: 'Home', icon: <HomeMark \/> \}/);
 assert.match(workspace,/\{ id: 'discover', label: 'World', icon: <GlobeMark \/> \}/);
 assert.match(workspace,/\{ id: 'upload', label: 'Upload', icon: <UploadMark \/> \}/);
 assert.match(nav,/<p className="v2-sidebar-heading">Folders<\/p>/);
 assert.match(nav,/onClick=\{\(\)=>\{onFolder\(folder\.id\);onNavigate\('library'\);\}\}/);
 assert.match(nav,/<span>New folder<\/span>/);
 assert.match(nav,/aria-expanded=\{!collapsed\}/);
 assert.match(nav,/localStorage\.setItem\(collapsedKey,value\?'1':'0'\)/);
 assert.match(css,/@media\(min-width:901px\)\{[\s\S]*\.v2-sidebar\{position:fixed;inset:0 auto 0 0/);
 assert.match(css,/body\.v2-nav-shell \.onece-workspace-shell>main\{padding-left:var\(--v2-sidebar-w\)/);
 assert.match(css,/body\.v2-nav-shell \.onece-player-dock\{left:calc\(50% \+ var\(--v2-sidebar-w\) \/ 2\)/);
});

test('photo menu opens Profile, Settings and Log out; outside click and Escape close it',()=>{
 assert.match(nav,/aria-haspopup="menu" aria-expanded=\{open\}/);
 assert.match(nav,/document\.addEventListener\('pointerdown',outside,true\)/);
 assert.match(nav,/if\(event\.key==='Escape'\)close\(\)/);
 for(const label of ['Profile','Settings','Log out'])assert.match(nav,new RegExp('/>'+label+'</button>'));
});

test('phone tab bar: Home, World, +, Folders and You; the player stays above it',()=>{
 for(const label of ["'Home'","'World'","'Folders'","'You'"])assert.ok(nav.includes(label),label);
 assert.match(nav,/aria-label="Upload"[^>]*onClick=\{\(\)=>go\('upload'\)\}/);
 assert.match(css,/@media\(max-width:900px\)\{[\s\S]*\.v2-mobile-tabbar\{position:fixed;inset:auto 0 0/);
 assert.match(css,/body\.v2-nav-shell \.onece-player-dock\{bottom:calc\(var\(--v2-tabbar-h\) \+ 10px\)\}/);
 assert.match(css,/env\(safe-area-inset-bottom\)/);
 assert.match(workspace,/document\.body\.classList\.add\('v2-nav-shell'\)/);
});
