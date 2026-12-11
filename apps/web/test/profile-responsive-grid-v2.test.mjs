import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const css=read('public-profile-v2.css');
const profile=read('public-profile-v2.tsx');
const tokens=read('project-grid-tokens-v2.css');
const workspaceCss=read('workspace-v1.css');
const card=read('project-card-v2.tsx');
const menu=read('project-context-menu-v2.tsx');
const menuCss=read('project-context-menu-v2.css');

test('Catalog and Saves share the wide panel while Following stays a compact list',()=>{
 assert.match(profile,/className=\{"onece-profile-panel"\+\(tab==='following'\?"":" onece-profile-panel-projects"\)\}/);
 assert.match(css,/\.onece-profile-panel-projects\{width:100%\}/);
 assert.match(css,/\.onece-profile-panel\{width:min\(520px,100%\)/);
 assert.match(profile,/className="onece-profile-projects"/);
 assert.doesNotMatch(profile,/is-compact/);
});



test('square covers, playback overlay and original project card callbacks remain intact',()=>{
 assert.match(css,/\.onece-profile-project-cover\{width:100%;aspect-ratio:1/);
 assert.match(css,/\.onece-profile-project-art \.v2-card-play\.onece-profile-project-play/);
 assert.match(profile,/<ProjectCardV2 key=\{key\}/);
 assert.match(profile,/onPlay=\{onPlayProject\?/);
 assert.match(profile,/onOpen=\{onOpenProject\?/);
});






test('T090 only the active single-beat artwork spins, not the Play button or packs',()=>{
 assert.match(card,/const disc=project.kind==='beat'/);
 assert.match(card,/const discSpinning=disc&&\(spinning\?\?playing\)/);
 assert.match(card,/discSpinning\?' is-spinning':''/);
 assert.doesNotMatch(tokens,/@keyframes v2-playing-beat-disc-spin\{/);
 assert.match(tokens,/\.v2-project-disc \.v2-project-disc-media\{\s*transform:rotate\(0deg\)/);
 assert.match(tokens,/\.v2-project-disc\.is-spinning \.v2-project-disc-media\{\s*transform:rotate\(var\(--v2-record-rotation,0deg\)\)/);
 assert.match(tokens,/@media\(prefers-reduced-motion:reduce\)\{\s*\.v2-project-disc\.is-spinning \.v2-project-disc-media\{transform:none\}/);
 assert.doesNotMatch(tokens,/\.v2-card-play\s*\{[^}]*animation:/);
 assert.doesNotMatch(tokens,/\.beat-pack-art\s*\{[^}]*animation:/);
});




test('T092 pack disc inherits its dominant hue from each authorized loaded cover',()=>{
 const covers=read('project-cover-v2.tsx');
 assert.match(covers,/function dominantPackCoverColorV2\(image:HTMLImageElement\)/);
 assert.match(covers,/context.drawImage\(image,0,0,canvas.width,canvas.height\)/);
 assert.match(covers,/context.getImageData\(0,0,canvas.width,canvas.height\)/);
 assert.match(covers,/const buckets=new Map<number/);
 assert.match(covers,/const key=\(\(r>>5\)<<6\)\|\(\(g>>5\)<<3\)\|\(b>>5\)/);
 assert.match(covers,/bucket.weight\+=weight/);
 assert.match(covers,/const sleeve=root.current\?\.closest<HTMLElement>\('\.v2-pack-sleeve'\)/);
 assert.match(covers,/sleeve\?\.style.removeProperty\('--v2-pack-disc-color'\)/);
 assert.match(covers,/sleeve.style.setProperty\('--v2-pack-disc-color',color\)/);
 assert.match(covers,/onLoad=\{onCoverLoad\}/);
 assert.match(covers,/const src=useProjectCoverUrlV2\(ownerId,fileId\)/);
 assert.match(tokens,/background:var\(--v2-pack-disc-color,var\(--1ce-disc-fallback\)\)/);
 assert.match(tokens,/color-mix\(in srgb,var\(--v2-pack-disc-color,var\(--1ce-disc-fallback\)\)/);
 assert.doesNotMatch(tokens,/#d6d3c9|#b9beb6|#6f7b77/);
 // No additional cover network request and no persistent palette cache.
 assert.doesNotMatch(covers,/fetch\(.*dominantPackCoverColorV2/);
});

