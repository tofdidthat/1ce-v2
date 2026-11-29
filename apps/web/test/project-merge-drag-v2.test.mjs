import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const drag=src('project-merge-drag-v2.tsx');
const card=src('project-card-v2.tsx');
const home=src('library-items-v2.tsx');
const profile=src('public-profile-v2.tsx');
const workspace=src('workspace-v1.tsx');
const css=src('project-merge-drag-v2.css');

test('T094 all four beat/pack combinations map to non-destructive pack operations',()=>{
 assert.match(drag,/source.kind==='beat'&&target.kind==='beat'/);
 assert.match(drag,/type:'pair',firstBeatId:source.id,secondBeatId:target.id/);
 assert.match(drag,/if\(target.kind==='pack'\)/);
 assert.match(drag,/type:'add',targetPackId:target.id,sourceKind:source.kind,sourceId:source.id/);
 assert.match(drag,/targetPackId:source.id,sourceKind:'beat',sourceId:target.id/);
 assert.match(drag,/source.ownerId!==target.ownerId/);
 assert.match(drag,/source.kind===target.kind&&source.id===target.id/);
 assert.doesNotMatch(drag,/method:'DELETE'|DELETE FROM|removeProject\(/);
});
test('T094 never shows a border or outline on a drag destination',()=>{
 const target=css.match(/\.v2-project-openable\.v2-merge-card\.v2-merge-target\{([^}]*)\}/);
 assert.ok(target);
 assert.match(target[1],/transform:scale\(1\.045\)/);
 assert.doesNotMatch(target[1],/border|outline/);
 assert.match(css,/\.v2-merge-card \.v2-merge-hint/);
 assert.match(drag,/return 'Create pack'/);
 assert.match(drag,/return 'Combine packs'/);
 assert.match(drag,/return 'Add to pack'/);
});
test('T094 drag uses native ghost and long-press touch preview without blocking scrolling',()=>{
 assert.match(card,/draggable=\{merge.draggable\}/);
 assert.match(card,/onDragStart=\{merge.onDragStart\}/);
 assert.match(card,/onDragOver=\{merge.onDragOver\}/);
 assert.match(card,/onDragLeave=\{merge.onDragLeave\}/);
 assert.match(card,/onDrop=\{merge.onDrop\}/);
 assert.match(card,/onDragEnd=\{merge.onDragEnd\}/);
 assert.match(card,/onTouchStart=\{merge.onTouchStart\}/);
 assert.match(drag,/event.dataTransfer.setDragImage\(source,source.clientWidth\/2,source.clientHeight\/2\)/);
 assert.match(drag,/Math.hypot\(lastX-startX,lastY-startY\)>10/);
 assert.match(drag,/\},420\)/);
 assert.match(drag,/window.addEventListener\('touchmove',move,\{passive:false\}\)/);
 assert.match(drag,/if\(e.cancelable\)e.preventDefault\(\)/);
 assert.match(drag,/document.elementFromPoint\(x,y\)/);
 assert.match(drag,/touchPreviewEl.current.style.left=lastX\+'px'/);
 assert.match(drag,/ignoreClickUntil.current=Date.now\(\)\+650/);
 assert.match(card,/if\(merge.suppressClick\(\)\)return/);
 assert.match(card,/if\(merge.source\|\|merge.suppressClick\(\)\)/);
 assert.match(drag,/onKeyDown|keydown=.*Escape|event.key==='Escape'/);
});
test('T094 owner scoping blocks public profiles and Saved projects',()=>{
 assert.match(workspace,/<ProjectMergeDragProviderV2 viewerId=\{account\?\.id\}>/);
 assert.match(home,/mergeEnabled=\{Boolean\(active&&userId\)\}/);
 assert.match(profile,/mergeEnabled=\{Boolean\(active&&isOwner&&tab==='catalog'&&project.owner_id===user\?\.id\)\}/);
 assert.match(drag,/context\?\.viewerId===project.ownerId/);
 assert.match(drag,/source.ownerId!==id\|\|target.ownerId!==id/);
 assert.match(drag,/event.dataTransfer.setData\('application\/x-1ce-merge',key\(project\)\)/);
 assert.match(drag,/if\(!source\|\|event.dataTransfer.getData\('application\/x-1ce-merge'\)!==key\(source\)\)return/);
});
test('T094 beat-pair confirmation is atomic and other merges refresh without deleting sources',()=>{
 assert.match(drag,/setPair\(\{source,target\}\)/);
 assert.match(drag,/\/api\/library\/projects\/packs\/pair/);
 assert.ok(drag.includes("'/api/library/projects/pack/'+plan.targetPackId+'/add'"));
 assert.match(drag,/notifyV2DataChanged\(\['library','publications','saves'\],id\)/);
 assert.match(drag,/role="dialog" aria-modal="true" aria-label="Create pack"/);
 assert.match(drag,/maxLength=\{180\}/);
 assert.match(drag,/data.added\?'Added '/);
});
