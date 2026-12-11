import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
test('pack fallback is explicitly scoped to packs, using the original logo at half size',()=>{
 const cover=read('project-cover-v2.tsx'),card=read('project-card-v2.tsx'),css=read('project-grid-tokens-v2.css');
 assert.match(cover,/fallbackPackLogo\?<img className="v2-brand-pack-fallback-logo" src="\/1ce-logo.png"/);
 assert.ok(card.includes('fallbackLogo={disc} fallbackPackLogo={!disc}'));
 assert.match(css,/\.v2-pack-logo-fallback>\.v2-brand-pack-fallback-logo\{[^}]*width:50%;height:50%/);
});
