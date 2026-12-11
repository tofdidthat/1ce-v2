import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {editRegionV2} from '../src/audio-cut-v2.ts';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');

test('T149: moving the loop keeps its length and stays inside the beat',()=>{
 assert.deepEqual(editRegionV2({start:10,end:20},'move',5,100),{start:15,end:25});
 assert.deepEqual(editRegionV2({start:10,end:20},'move',-50,100),{start:0,end:10});
 const end=editRegionV2({start:10,end:20},'move',500,100);
 assert.ok(Math.abs(end.end-99.95)<1e-9&&Math.abs(end.end-end.start-10)<1e-9);
});

test('T149: dragging an edge resizes the loop with a 0.5 s minimum',()=>{
 assert.deepEqual(editRegionV2({start:10,end:20},'start',-4,100),{start:6,end:20});
 assert.deepEqual(editRegionV2({start:10,end:20},'start',30,100),{start:19.5,end:20});
 assert.deepEqual(editRegionV2({start:10,end:20},'start',-30,100),{start:0,end:20});
 assert.deepEqual(editRegionV2({start:10,end:20},'end',-30,100),{start:10,end:10.5});
 assert.equal(editRegionV2({start:10,end:20},'end',500,100).end,99.95);
});


