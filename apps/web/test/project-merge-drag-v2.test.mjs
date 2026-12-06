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
test('T095 target artwork blurs with a muted gray Plus, never a border, label or scale',()=>{
 const overlay=css.match(/\.v2-merge-card :is\(\.beat-pack-art,\.onece-profile-project-art\)>\.v2-merge-overlay\{([^}]*)\}/);
 assert.ok(overlay);
 assert.match(overlay[1],/backdrop-filter:blur\(7px\)/);
 assert.match(overlay[1],/color:var\(--1ce-n-aaa6b1\)/);
 assert.match(overlay[1],/pointer-events:none/);
 assert.doesNotMatch(overlay[1],/(?:^|;)\s*(?:border|outline|transform):|scale\(/);
 assert.match(css,/\.v2-merge-card \.v2-project-disc>\.v2-merge-overlay\{border-radius:50%\}/);
 assert.match(card,/merge.target&&<span className="v2-merge-overlay" aria-hidden="true"><Plus size=\{31\} strokeWidth=\{2\}\/><\/span>/);
 assert.doesNotMatch(css,/\.v2-merge-hint|\.v2-merge-target\{[^}]*scale/);
 assert.doesNotMatch(drag,/mergeLabelV2|hint:isTarget/);
});
test('T094 drag uses native ghost and long-press touch preview without blocking scrolling',()=>{
 assert.match(card,/draggable=\{merge.draggable\}/);
 assert.match(card,/onDragStart=\{merge.onDragStart\}/);
 // T121: computer files go to onFileDrop (new version); card merges still reach merge.*.
 assert.match(card,/onDragOver=\{event=>\{if\(fileDrag\(event\)\)\{[^}]*\}merge\.onDragOver\(event\)\}\}/);
 assert.match(card,/merge\.onDragLeave\(event\)\}\}/);
 assert.match(card,/onDrop=\{event=>\{if\(fileDrag\(event\)\)\{[^}]*\}merge\.onDrop\(event\)\}\}/);
 assert.match(card,/const fileDrag=\(event:React\.DragEvent\)=>Boolean\(onFileDrop\)&&Array\.from\(event\.dataTransfer\.types\)\.includes\('Files'\)/);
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
