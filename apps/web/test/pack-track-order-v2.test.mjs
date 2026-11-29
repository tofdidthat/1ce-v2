import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const {code}=transformSync(read('pack-track-order-v2.ts'),{
 loader:'ts',format:'cjs',define:{'import.meta.env.VITE_API_URL':'"https://fixture.invalid"'}
});
let response,request;
const module={exports:{}};
new Function('module','exports','fetch',code)(module,module.exports,async(url,options)=>{
 request={url,options};
 return response;
});
const {movePackTrackV2,packTrackDragPositionV2,packTrackRowOffsetV2,savePackTrackOrderV2,syncPackPlaybackOrderV2}=module.exports;
const tracks=['a','b','c'].map(id=>({id,owner_id:2,queue_pack_id:'pack'}));

test('moves one track in either direction without modifying the input',()=>{
 assert.deepEqual(movePackTrackV2(tracks,'a','c').map(row=>row.id),['b','c','a']);
 assert.deepEqual(movePackTrackV2(tracks,'c','a').map(row=>row.id),['c','a','b']);
 assert.deepEqual(tracks.map(row=>row.id),['a','b','c']);
 assert.equal(movePackTrackV2(tracks,'a','foreign'),tracks);
});

test('moves the dragged row vertically and shifts only the rows it crosses',()=>{
 const boxes=[{top:100,height:60},{top:160,height:60},{top:220,height:60}];
 assert.deepEqual(packTrackDragPositionV2(boxes,0,24),{offset:24,to:0});
 assert.deepEqual(packTrackDragPositionV2(boxes,0,31),{offset:31,to:1});
 assert.deepEqual(packTrackDragPositionV2(boxes,1,-31),{offset:-31,to:0});
 assert.deepEqual(packTrackDragPositionV2(boxes,0,78),{offset:78,to:1});
 assert.deepEqual(packTrackDragPositionV2(boxes,0,999),{offset:120,to:2});
 assert.deepEqual(packTrackDragPositionV2(boxes,2,-999),{offset:-120,to:0});
 assert.deepEqual(boxes.map((_,index)=>packTrackRowOffsetV2(boxes,0,2,index)),[120,-60,-60]);
 assert.deepEqual(boxes.map((_,index)=>packTrackRowOffsetV2(boxes,2,0,index)),[60,60,-120]);
});

test('persists the previous and intended sequence and requires confirmation from the server',async()=>{
 const previous=['a','b','c'],next=['c','a','b'],signal=new AbortController().signal;
 response={ok:true,json:async()=>({beatIds:next})};
 await savePackTrackOrderV2('pack',previous,next,signal);
 assert.equal(request.url,'https://fixture.invalid/api/library/projects/pack/pack/order');
 assert.equal(request.options.method,'PATCH');
 assert.equal(request.options.credentials,'include');
 assert.equal(request.options.signal,signal);
 assert.deepEqual(JSON.parse(request.options.body),{previousBeatIds:previous,beatIds:next});
 response={ok:true,json:async()=>({beatIds:previous})};
 await assert.rejects(savePackTrackOrderV2('pack',previous,next,signal),/Unable to save/);
});

test('updates only this pack in the playback queue and hides reorder controls from visitors',()=>{
 const manuallyQueued={id:'a',owner_id:4,queue_pack_id:'pack'};
 const queue=[tracks[0],manuallyQueued,...tracks.slice(1)];
 assert.deepEqual(syncPackPlaybackOrderV2(queue,2,'pack',['c','b','a']),[tracks[2],manuallyQueued,tracks[1],tracks[0]]);
 assert.equal(syncPackPlaybackOrderV2(queue,5,'pack',['c','b','a']),queue);
 const library=read('library-items-v2.tsx');
 assert.match(library,/onReorder=\{canEditOpenedPack\?reorderOpenedPack:undefined\}/);
 assert.match(library,/playPack=async[\s\S]*?fetchPlayableProjectV2\(p\.owner_id,'pack',p\.id\)/);
 const list=read('pack-track-list-v2.tsx');
 assert.match(list,/reorderable=Boolean\(onReorder&&tracks.length>1&&!reorderDisabled\)/);
 assert.match(list,/beat-track-play'\+\(reorderable\?' v2-track-title-draggable'/);
 assert.doesNotMatch(list,/GripVertical|className="v2-track-reorder"/);
});
