import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const card=read('project-card-v2.tsx');
const profile=read('public-profile-v2.tsx');
const workspace=read('workspace-v1.tsx');
const singleBeat=read('single-beat-detail-v2.tsx');
const api=read('public-project-actions-v2.ts');
const readModel=read('project-read-v2.ts');

test('Home and Profile cards call the same open behavior without hijacking Play or right click',()=>{
 assert.match(card,/onOpen\?:\(\)=>void/);
 assert.match(card,/onece-profile-project-art'[\s\S]*?onClick=\{onOpen\?\(\)=>\{if\(!merge.suppressClick\(\)\)onOpen\(\)\}:undefined\}/);
 assert.match(card,/event\.target===event\.currentTarget/);
 assert.match(card,/event\.stopPropagation\(\);onPlay\(\)/);
 assert.match(profile,/onOpen=\{onOpenProject\?\(\)=>onOpenProject\(project\.owner_id,project\.kind,project\.id\)/);
 assert.match(profile,/onContextMenu=\{event=>\{event\.preventDefault\(\);setMenu\(/);
 assert.match(workspace,/onOpenProject=\{requestOpen\}/);
 assert.match(workspace,/openRequest=\{openRequest\}/);
});
