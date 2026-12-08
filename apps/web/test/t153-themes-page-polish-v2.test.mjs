import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const page=readFileSync(new URL('../src/customize-settings-v2.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/customize-settings-v2.css',import.meta.url),'utf8');

test('T153: all themes fit in a compact 3-column gallery tinted by each accent', ()=>{
  assert.match(css,/\.onece-customize-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css,/\.otc-mini\{[^}]*color-mix\(in srgb,var\(--t-accent\) 30%,transparent\)/);
  assert.match(page,/className="otc-swatch" style=\{\{background:t\.accent\}\}/);
  assert.match(page,/title="In use"/);
});

test('T153: arrow keys move focus between theme cards', ()=>{
  assert.match(page,/function moveFocusV2/);
  assert.match(page,/onKeyDown=\{moveFocusV2\}/);
});
