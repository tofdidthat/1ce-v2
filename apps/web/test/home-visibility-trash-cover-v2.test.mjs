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
test('Home hide action and Trash selection use bounded batch requests',()=>{
 assert.ok(read('home-multi-selection-v2.tsx').includes("p.kind==='beat'&&p.pack_count>0"));
 assert.ok(read('library-items-v2.tsx').includes("action:visible?'show-home':'hide-home'"));
 const trash=read('trash-settings-v2.tsx');
 assert.ok(trash.includes('eligible.map(trashKey)'));
 assert.ok(trash.includes("'/api/library/trash/restore','POST'"));
 assert.ok(trash.includes("confirm!=='EMPTY TRASH'"));
});
