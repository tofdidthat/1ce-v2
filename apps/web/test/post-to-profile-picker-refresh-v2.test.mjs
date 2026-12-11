import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const panel=source('edit-profile-panel-v2.tsx');
const css=source('glass-dialog-v2.css');

test('viewer-specific results survive only benign refresh errors, not loss of session',()=>{
 assert.match(panel,/type LibraryState=\{viewerId:number\|null;/);
 assert.match(panel,/const emptyLibrary:LibraryState=\{viewerId:null/);
 assert.match(panel,/if\(controller\.signal\.aborted\)return/);
 assert.match(panel,/return\(\)=>controller\.abort\(\)/);
 assert.match(panel,/const denied=\[401,403\]\.includes/);
 assert.match(panel,/status:!denied&&previous\.viewerId===viewer&&previous\.status==='ready'\?'ready':'error'/);
 assert.match(panel,/items:!denied&&previous\.viewerId===viewer\?previous\.items:\[\]/);
 assert.match(panel,/library\.viewerId===viewer&&library\.status==='ready'&&shownItems\.map/);
 assert.match(panel,/library\.error&&<div className="onece-edit-picker-state" role="alert">/);
});

test('modal X is transparent, including on hover, with shared keyboard focus and accessibility',()=>{
 assert.match(panel,/aria-label="Close project picker"/);
 assert.match(css,/\[data-glass-dialog\]>header button\{[^}]*width:28px;height:28px;[^}]*background:transparent/);
 assert.match(css,/\[data-glass-dialog\]>header button:hover:not\(:disabled\)\{[^}]*background:transparent/);
 assert.match(css,/\[data-glass-dialog\] button:focus-visible[^\n]*\{outline:2px solid/);
 assert.match(panel,/togglePublished\(project\.kind,project\.id\)/);
});
