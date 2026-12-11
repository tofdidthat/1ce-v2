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

