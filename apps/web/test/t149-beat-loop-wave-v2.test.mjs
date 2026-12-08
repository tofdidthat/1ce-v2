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

test('T149: waveform uses player bars, draggable region, edge handles and Make video',()=>{
 const tools=read('../src/beat-wave-tools-v2.tsx');
 assert.match(tools,/data-edit=\{region\?'move'/);
 assert.match(tools,/data-edit="start"/);
 assert.match(tools,/data-edit="end"/);
 assert.match(tools,/editRegionV2\(region,active\.mode/);
 assert.match(tools,/Make video/);
 assert.match(tools,/onMakeVideo\(\{start:region\.start,end:region\.end\}\)/);
 const css=read('../src/library-items-v2.css');
 assert.match(css,/\.v2-beat-wave-bars span\{[^}]*background:var\(--1ce-wave-idle\)/);
 assert.match(css,/\.v2-beat-wave-bars span\.is-played\{background:var\(--1ce-accent\)\}/);
 assert.match(css,/\.v2-beat-wave-region\.is-editable\{pointer-events:auto;cursor:grab\}/);
 assert.match(css,/\.v2-beat-wave-handle\{[^}]*cursor:ew-resize/);
});

test('T149: Make video opens 1CE Upload with the loop as the editor segment',()=>{
 const items=read('../src/library-items-v2.tsx');
 assert.match(items,/navigate\('\/app\/upload',\{state:\{oneceFromPath:window\.location\.pathname,oneceVideo:\{/);
 const upload=read('../src/library-upload-v1.tsx');
 assert.match(upload,/readVideoHandoffV2\(location\.state\)/);
 assert.match(upload,/initialSegment=\{handoff\?\.segment\|\|null\}/);
 assert.match(upload,/Math\.min\(60,/);
 const multi=read('../src/multi-platform-upload-v2.tsx');
 assert.match(multi,/useState\(Boolean\(initialSegment\)\)/);
 assert.match(multi,/start:initialSegment\?\.start\?\?0/);
 assert.match(multi,/initialSegment&&editorAudio===initialAudio/);
});
