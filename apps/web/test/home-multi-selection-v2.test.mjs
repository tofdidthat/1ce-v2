import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
test('multi-selection is Home-scoped and preserves the existing single card callbacks',()=>{
 const home=read('library-items-v2.tsx'),multi=read('home-multi-selection-v2.tsx');
 assert.ok(home.includes('!openedPack&&!openedBeat&&loadedViewerId'));
 assert.ok(home.includes('...multi.handlers'));
 assert.ok(home.includes('onContextMenu={e=>showPackMenu(e,p)}'));
 assert.ok(home.includes('appendDistinctQueueV2(previous,tracks)'));
 assert.ok(multi.includes("event.ctrlKey||event.metaKey"));
 assert.ok(multi.includes('selectionRangeV2(keys,anchor.current,key)'));
 assert.ok(multi.includes('rectIntersectsV2(area,el.getBoundingClientRect())'));
 assert.ok(multi.includes("if(!key||!chosen.includes(key)||chosen.length<2)"));
 assert.ok(multi.includes('running.current?.abort()'));
});
test('group writes go through one owner scoped batch endpoint and download uses original files',()=>{
 const home=read('library-items-v2.tsx'),download=read('owner-download-v2.ts');
 assert.ok(home.includes("'/api/library/projects/batch'"));
 assert.ok(home.includes('p.owner_id!==owner'));
 assert.ok(download.includes('new Map<string,OwnedBeatFilesV2>()'));
 assert.ok(download.includes('750*1024*1024'));
});
