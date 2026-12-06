import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const workspace=readFileSync(new URL('../src/workspace-v1.tsx',import.meta.url),'utf8');
const nav=workspace.slice(workspace.indexOf('function CompactWorkspaceNav('),workspace.indexOf('function HeaderV2('));
const styles=workspace.slice(workspace.indexOf('.onece-compact-nav {'),workspace.indexOf('.onece-workspace-shell .library-page'));

test('mobile tap opens the compact navbar without forcing focus into the hidden reveal',()=>{
 assert.match(nav,/onClick=\{event => \{/);
 assert.match(nav,/event\.detail === 0[\s\S]*?focusOption\(items\.indexOf\(current\)\)/);
 assert.match(nav,/else \{[\s\S]*?setOpen\(true\)[\s\S]*?\}\s*\}/);
 assert.match(nav,/aria-expanded=\{open\}/);
 assert.match(nav,/aria-controls=\{listId\}/);
 assert.match(nav,/onClick=\{\(\) => select\(item\.id\)\}/);
});

test('expanded trigger stays focusable in DOM instead of blurring when hidden on mobile',()=>{
 assert.match(styles,/\.onece-compact-nav\.is-open > \.onece-nav-trigger \{ opacity: 0; pointer-events: none; \}/);
 assert.doesNotMatch(styles,/\.onece-compact-nav\.is-open > \.onece-nav-trigger \{[^}]*visibility:\s*hidden/);
 assert.match(styles,/\.onece-nav-reveal \{[^}]*z-index: 1;[^}]*pointer-events: none;/);
 assert.match(styles,/\.onece-compact-nav\.is-open \.onece-nav-reveal \{[^}]*visibility: visible; pointer-events: auto;/);
});

test('desktop hover, keyboard arrows, outside click and Escape remain supported',()=>{
 assert.match(nav,/event\.pointerType === 'mouse'/);
 assert.match(nav,/document\.addEventListener\('pointerdown', outside\)/);
 assert.match(nav,/document\.addEventListener\('keydown', escape\)/);
 assert.match(nav,/event\.key === 'Escape'/);
 assert.match(nav,/\['ArrowDown', 'ArrowUp', 'Home', 'End'\]/);
 assert.match(nav,/if \(!event\.currentTarget\.contains\(event\.relatedTarget\) && !pointerInside\.current\) setOpen\(false\)/);
 for(const item of ['library','discover','upload','account'])assert.match(nav,new RegExp("id: '"+item+"'"));
});

test('expanded navigation has a transparent container behind individually styled buttons',()=>{
 assert.match(styles,/\.onece-nav-reveal \{[^}]*background: transparent;/);
});

// T125: the original navigation is back; the T124 top bar is gone and the
// T121/T123 Home content stays.
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
test('the T124 tabs and their stylesheet are gone; the phone pack page does not scroll sideways',()=>{
 assert.ok(!existsSync(new URL('../src/workspace-topnav-v2.css',import.meta.url)));
 assert.doesNotMatch(workspace,/v2-topnav|NAV_TABS/);
 assert.match(read('workspace-v1.css'),/@media\(max-width:760px\)\{[\s\S]*?\.onece-pack-scroll-contained>\.onece-v2-workspace-main\{\s*height:auto;min-height:100vh;padding-bottom:110px;overflow-x:clip;/);
});

test('Home has no search, All chip or New folder; a folder chip toggles its filter',()=>{
 const library=read('library-items-v2.tsx');
 assert.doesNotMatch(library,/v2-home-search" role="search"|homeSearch|homeQuery/);
 assert.doesNotMatch(library,/>All<\/button>/);
 assert.doesNotMatch(library,/New folder<\/button>|createFolder|v2-folder-form/);
 assert.match(library,/<div className="v2-folder-strip" role="navigation" aria-label="Folders">/);
 assert.match(library,/setActiveFolder\(current=>current===folder\.id\?null:folder\.id\)/);
 assert.match(library,/Receive files/);
 assert.match(read('world-v2.tsx'),/aria-label="Search World"/);
});
