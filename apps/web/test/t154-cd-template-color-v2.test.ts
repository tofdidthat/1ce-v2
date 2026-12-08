import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CD_TEMPLATE_COLOR_V2,autoCoverColorV2,resolveCoverColorV2} from '../src/cover-templates-v2.ts';

test('T154: CDs on auto wear the CD template colour; picked colours and packs are unchanged', ()=>{
  assert.equal(CD_TEMPLATE_COLOR_V2,'plum');
  for(let i=0;i<30;i++)assert.equal(resolveCoverColorV2('auto','beat:'+i,'cd').id,'plum');
  assert.equal(resolveCoverColorV2('wine','x','cd').id,'wine');
  assert.equal(resolveCoverColorV2('auto','pack:9','pack'),autoCoverColorV2('pack:9'));
});

test('T154: every CD surface passes its kind', ()=>{
  const read=(file:string)=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
  assert.match(read('project-cover-v2.tsx'),/resolveCoverColorV2\(style\.color,[^;]*,templateKind\)/);
  assert.match(read('project-edit-dialog-v2.tsx'),/resolveCoverColorV2\(style\.color,[^;]*,templateKind\)/);
  assert.match(read('player-dock-v2.tsx'),/resolveCoverColorV2\(dockStyle\.color,[^;]*,'cd'\)/);
  assert.match(read('single-beat-detail-v2.tsx'),/resolveCoverColorV2\(coverStyle\.color,[^;]*,'cd'\)/);
});
