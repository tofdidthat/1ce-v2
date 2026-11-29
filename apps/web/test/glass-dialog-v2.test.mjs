import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
test('all four project dialog entry points use the shared Glass surface and overlay',()=>{
 for(const name of ['project-action-dialog-v2.tsx','project-merge-drag-v2.tsx','public-profile-v2.tsx','edit-profile-panel-v2.tsx']){
  const code=read(name);
  assert.ok(code.includes('<GlassDialogSurfaceV2'));
  assert.ok(code.includes('<GlassDialogOverlayV2'));
 }
 const css=read('glass-dialog-v2.css');
 assert.ok(css.includes('backdrop-filter:blur(24px)'));
 assert.ok(css.includes('border-radius:20px'));
 assert.ok(css.includes('prefers-reduced-motion:reduce'));
});
test('cover and stems reuse file picker without replacing authorization and upload validation',()=>{
 const code=read('project-action-dialog-v2.tsx');
 assert.ok(code.includes('<GlassFileInputV2 kind="cover"'));
 assert.ok(code.includes('<GlassFileInputV2 kind="stems"'));
 assert.ok(code.includes('await sendCover(file!)'));
 assert.ok(code.includes('await sendStems(file!)'));
 assert.ok(code.includes('30 days'));
 assert.ok(code.includes('Publishing and sharing are revoked'));
});
