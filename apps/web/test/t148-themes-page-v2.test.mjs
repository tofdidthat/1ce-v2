import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');

test('T148: themes page shows a gallery of cards painted in each theme',()=>{
 const page=read('customize-settings-v2.tsx');
 assert.match(page,/function ThemeCardV2/);
 assert.match(page,/'--t-bg':t\.background/);
 assert.match(page,/'--t-accent':t\.accent/);
 assert.match(page,/aria-pressed=\{current\}/);
 assert.match(page,/In use/);
 assert.match(page,/Reset to Original/);
 assert.match(page,/<h2>Themes<\/h2>/);
 assert.match(page,/onPreview=\{\(\)=>preview\(option\.id\)\} onPreviewEnd=\{end\}/);
 assert.match(read('account-settings-v2.tsx'),/<Palette size=\{17\} aria-hidden="true"\/> Themes<\/span>/);
});

test('T148: the preview stays in view while the gallery is browsed',()=>{
 const css=read('customize-settings-v2.css');
 assert.match(css,/\.onece-customize-stage\{position:sticky;top:16px/);
 assert.match(css,/\.onece-customize-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.otc-mini\{[^}]*background:[^}]*var\(--t-bg\)\}/);
});

test('T151: a Dark/Light switch lists one mode and applies the same theme in the other mode',()=>{
 const page=read('customize-settings-v2.tsx');
 assert.match(page,/const listed=THEMES_V2\.filter\(option=>option\.mode===mode\);/);
 assert.match(page,/onChange\(themeVariantV2\(current\.base,next\)\)/);
 assert.match(page,/aria-label="Theme mode"/);
 assert.match(page,/<Sun size=\{13\} aria-hidden="true"\/>Light<\/button>/);
 assert.match(page,/\{listed\.map\(option=><ThemeCardV2/);
});
