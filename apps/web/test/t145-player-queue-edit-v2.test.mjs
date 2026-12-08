import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {removeQueueTrackV2,moveQueueTrackV2,upcomingQueueV2} from '../src/playback-queue-v2.ts';

const src=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const t=id=>({owner_id:1,id});
const a=t('a'),b=t('b'),c=t('c'),d=t('d');

test('removing and moving upcoming tracks keeps the current track in place',()=>{
 const queue=[a,b,c,d];
 assert.deepEqual(removeQueueTrackV2(queue,'1:c'),[a,b,d]);
 assert.deepEqual(moveQueueTrackV2(queue,'1:d','1:b'),[a,d,b,c]);
 assert.deepEqual(moveQueueTrackV2(queue,'1:b','1:d'),[a,c,d,b]);
 assert.deepEqual(moveQueueTrackV2(queue,'1:x','1:b'),queue);
 assert.deepEqual(upcomingQueueV2(moveQueueTrackV2(queue,'1:d','1:b'),a),[d,b,c]);
});

test('queue popup rows can be removed and dragged, with our thin scrollbar',()=>{
 const dock=src('player-dock-v2.tsx'),list=src('player-queue-list-v2.tsx'),css=src('library-items-v2.css');
 assert.match(dock,/onRemove=\{key=>setQueue\(items=>removeQueueTrackV2\(items,key\)\)\}/);
 assert.match(dock,/onMove=\{\(from,to\)=>setQueue\(items=>moveQueueTrackV2\(items,from,to\)\)\}/);
 assert.match(list,/setPointerCapture\(event\.pointerId\)/);
 assert.match(list,/packTrackDragPositionV2\(drag\.boxes,drag\.from,event\.clientY-drag\.startY\)/);
 assert.match(list,/event\.key==='ArrowUp'\?index-1:event\.key==='ArrowDown'\?index\+1/);
 assert.match(list,/aria-label=\{'Remove '\+track\.title\+' from queue'\}/);
 for(const file of ['library-items-v2.tsx','shared-pack-page-v2.tsx'])assert.match(src(file),/ queue=\{queue\} setQueue=\{setQueue\} /);
 assert.match(css,/\.onece-queue-popup::-webkit-scrollbar-thumb \{ background: #ffffff26; border-radius: 99px; \}/);
 assert.match(css,/scrollbar-width: thin; scrollbar-color: #ffffff26 transparent;/);
});
