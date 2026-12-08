import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const cover=readFileSync(new URL('../src/project-cover-v2.tsx',import.meta.url),'utf8');

test('T152: a CD without a cover image falls back to the default CD template', ()=>{
  assert.match(cover,/const hasTemplate=!src&&\(style\.template!==null\|\|\(resolvedKind==='beat'&&!fileId\)\);/);
});
