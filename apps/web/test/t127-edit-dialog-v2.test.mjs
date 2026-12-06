import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
const dialog=read('project-edit-dialog-v2.tsx');
const css=read('project-edit-dialog-v2.css');

test('T127 the edit window fits above the player and only its content scrolls',()=>{
 // On body, above the top bar, cards and open pack; it ends where the player dock starts.
 assert.match(dialog,/return createPortal\(<GlassDialogOverlayV2 className="v2-edit-overlay"/);
 assert.match(dialog,/document\.querySelector\('\.onece-player-dock'\)/);
 assert.match(dialog,/'--v2-edit-dock':dockSpace\+'px'/);
 assert.match(css,/\.v2-edit-overlay\{z-index:9600;bottom:var\(--v2-edit-dock,0px\)!important\}/);
 assert.match(css,/--v2-edit-height:calc\(100dvh - 32px - var\(--v2-edit-dock,0px\)\)/);
 assert.match(css,/max-height:var\(--v2-edit-height\)!important;overflow:hidden!important/);
 assert.match(css,/\.v2-edit-header\{flex:none\}/);
 assert.match(css,/\.v2-edit-footer\{flex:none;/);
});

test('T127 desktop has two columns: artwork and fields left, templates right with their own scroll',()=>{
 assert.match(dialog,/<div className="v2-edit-left v2-edit-scroll">/);
 assert.match(dialog,/<div className="v2-edit-right">/);
 assert.ok(dialog.indexOf('v2-edit-left')<dialog.indexOf('aria-label="Cover colour"'));
 assert.ok(dialog.indexOf('v2-edit-right')<dialog.indexOf('None (logo)'));
 assert.match(dialog,/className="v2-edit-templates v2-edit-scroll"/);
 assert.match(css,/\.v2-edit-columns\{flex:1;min-height:0;display:grid;grid-template-columns:minmax\(0,340px\) minmax\(0,1fr\)/);
 assert.match(css,/\.v2-edit-templates\{flex:1;min-height:0;[^}]*overflow:auto/);
 assert.doesNotMatch(css,/max-height:230px/);
});

test('T127 mobile is one scrolling column with Save outside it',()=>{
 const mobile=css.slice(css.indexOf('@media(max-width:720px)'));
 assert.match(mobile,/\.v2-edit-columns\{display:flex;flex-direction:column;[^}]*overflow:auto/);
 assert.match(mobile,/\.v2-edit-templates\{overflow:visible/);
 assert.ok(dialog.indexOf('</div>\n    <footer className="v2-edit-footer">')>0);
});

test('T127 scrollbars are the dark thin Upload style, not the white native one',()=>{
 assert.match(css,/\.v2-edit-scroll::-webkit-scrollbar-thumb\{background:#ffffff26;border-radius:99px\}/);
 assert.match(css,/\.v2-edit-scroll::-webkit-scrollbar-button\{display:none/);
 assert.match(css,/@supports not selector\(::-webkit-scrollbar\)\{\.v2-edit-scroll\{scrollbar-width:thin;scrollbar-color:#ffffff26 transparent\}\}/);
});
