import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

// T124 replaced the T121 sidebar, photo menu and bottom tab bar with one top
// bar: Home/World tabs in the middle; bell, Upload, Settings and Profile on the
// right. On phones the tabs take a second row of the same bar.
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const workspace=read('workspace-v1.tsx');
const css=read('workspace-topnav-v2.css');
const header=workspace.slice(workspace.indexOf('function HeaderV2('),workspace.indexOf('function EmptyLibrary('));

test('top bar: Home and World tabs, then bell, Upload, Settings and Profile always visible',()=>{
 assert.match(workspace,/\{ id: 'library', label: 'Home', icon: <HomeMark \/> \}/);
 assert.match(workspace,/\{ id: 'discover', label: 'World', icon: <GlobeMark \/> \}/);
 assert.match(header,/<nav className="v2-topnav-tabs" aria-label="Main navigation">/);
 assert.match(header,/aria-current=\{view===item\.id\?'page':undefined\} onClick=\{\(\)=>onNavigate\(item\.id\)\}/);
 assert.match(header,/<NotificationsBellV2 userId=\{user\?\.id\}/);
 assert.match(header,/aria-label="Upload"[^>]*onClick=\{\(\)=>onNavigate\('upload'\)\}/);
 assert.match(header,/aria-label="Settings"[^>]*onClick=\{\(\)=>onNavigate\('account'\)\}/);
 assert.match(header,/aria-label="My Profile" onClick=\{\(\)=>onNavigate\('profile'\)\}/);
 assert.ok(header.indexOf('NotificationsBellV2')<header.indexOf('aria-label="Upload"'));
 assert.ok(header.indexOf('aria-label="Upload"')<header.indexOf('aria-label="Settings"'));
 assert.ok(header.indexOf('aria-label="Settings"')<header.indexOf('aria-label="My Profile"'));
});

test('no sidebar, no photo menu and no bottom tab bar remain',()=>{
 assert.ok(!existsSync(new URL('../src/workspace-nav-v2.tsx',import.meta.url)));
 assert.ok(!existsSync(new URL('../src/workspace-nav-v2.css',import.meta.url)));
 assert.doesNotMatch(workspace,/SidebarV2|AvatarMenuV2|MobileTabBarV2|v2-nav-shell|\?nav=|readNavDraft/);
 assert.doesNotMatch(css,/v2-mobile-tabbar|v2-sidebar|--v2-tabbar-h/);
});

test('phone: the tabs take a second row of the top bar; the player keeps its original place',()=>{
 assert.match(css,/@media\(max-width:680px\)\{[\s\S]*--v2-topnav-h:calc\(122px \+ env\(safe-area-inset-top\)\)/);
 assert.match(css,/\.v2-topnav-tabs\{order:3;flex:1 0 100%\}/);
 assert.match(css,/@media\(min-width:681px\)\{\s*\.v2-topnav-tabs\{position:absolute;top:18px;left:50%/);
 assert.doesNotMatch(css,/onece-player-dock/);
 assert.match(css,/\.onece-workspace-shell\.v2-topnav-shell>\.onece-v2-workspace-main\{padding-top:var\(--v2-topnav-h\)\}/);
 // Profile keeps its own navbar; the bar rules apply only outside it.
 assert.match(workspace,/\(view==='profile'\?'':' v2-topnav-shell'\)/);
});

test('Home pack page keeps the top bar with Back and Copy link in a row above the pack',()=>{
 assert.match(workspace,/<HeaderV2 view=\{view\} user=\{account\} onNavigate=\{onNavigate\} showBack=\{showContextBack\} onBack=\{onWorkspaceBack\}\/>/);
 assert.doesNotMatch(workspace,/!\(view==='library'&&homePackVisible\)&&<HeaderV2/);
 assert.match(css,/\.v2-topnav-shell \.onece-v2-library \.v2-pack-detail :is\(\.library-pack-back,\.v2-pack-copy-link\)\{position:absolute;top:0/);
 assert.match(css,/\.v2-topnav-shell \.onece-v2-library \.v2-pack-detail \.v2-pack-copy-link\{right:0\}/);
});

test('Home keeps its search with the "/" shortcut and the folder chips with New folder',()=>{
 const library=read('library-items-v2.tsx');
 assert.match(library,/<div className="v2-home-search" role="search">/);
 assert.match(library,/if\(event\.key!=='\/'\|\|event\.metaKey/);
 assert.match(library,/homeSearch\.current\?\.focus\(\)/);
 assert.match(library,/<div className="v2-folder-strip" role="navigation" aria-label="Folders">/);
 assert.match(library,/>\+ New folder<\/button>/);
 assert.match(library,/Receive files/);
 assert.match(library,/const \[activeFolder,setActiveFolder\]=useState<string\|null>\(null\)/);
 assert.match(read('world-v2.tsx'),/aria-label="Search World"/);
});
