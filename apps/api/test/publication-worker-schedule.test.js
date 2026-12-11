// T158: the publication worker backs off while idle and is woken by new work.
import test from 'node:test';
import assert from 'node:assert/strict';
import {publicationWorkerDelay,wakePublicationWorker} from '../dist/publication-worker.js';

test('the worker waits 5 s after work and backs off to at most 60 s while idle',()=>{
 assert.deepEqual([0,1,2,3,4,5,50].map(publicationWorkerDelay),[5000,10000,20000,40000,60000,60000,60000]);
});

test('waking the worker without a running worker is a no-op',()=>{
 assert.doesNotThrow(()=>wakePublicationWorker());
});
