import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const css=read('public-profile-v2.css');
const home=read('library-items-v2.css');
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

test('profile cards match enlarged Home cards and preserve flex-wrap behavior',()=>{
 assert.match(home,/\.onece-v2-library \.beat-pack-grid\{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:var\(--onece-project-grid-gap\)/);
 assert.match(home,/\.onece-v2-library \.beat-pack-grid>article\{box-sizing:border-box;flex:0 0 var\(--onece-project-card-size\);width:var\(--onece-project-card-size\)/);
 assert.match(css,/\.onece-profile-projects\{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:var\(--onece-project-grid-gap\)/);
 assert.match(css,/\.onece-profile-project\{box-sizing:border-box;flex:0 0 var\(--onece-project-card-size\);width:var\(--onece-project-card-size\)/);
 assert.match(css,/max-width:var\(--onece-project-grid-max-width\);margin:0 auto/);
 assert.doesNotMatch(css,/\.onece-profile-projects\{display:grid/);
 assert.doesNotMatch(css,/\.onece-profile-projects\.is-compact/);
});

test('mobile cards use the same 600px threshold, 2-across card sizing and gap as Home',()=>{
 assert.match(home,/@media\(max-width:600px\)\{[^\n]*\.beat-pack-grid\{gap:var\(--onece-project-mobile-gap\)\}/);
 assert.match(home,/flex:0 0 var\(--onece-project-mobile-card-size\)/);
 assert.match(css,/@media\(max-width:600px\)\{/);
 assert.match(css,/\.onece-profile-projects\{gap:var\(--onece-project-mobile-gap\)\}/);
 assert.match(css,/\.onece-profile-projects>\.onece-profile-project\{flex:0 0 var\(--onece-project-mobile-card-size\)/);
});

test('square covers, playback overlay and original project card callbacks remain intact',()=>{
 assert.match(css,/\.onece-profile-project-cover\{width:100%;aspect-ratio:1/);
 assert.match(css,/\.onece-profile-project-art \.v2-card-play\.onece-profile-project-play/);
 assert.match(profile,/<ProjectCardV2 key=\{key\}/);
 assert.match(profile,/onPlay=\{onPlayProject\?/);
 assert.match(profile,/onOpen=\{onOpenProject\?/);
});

test('shared grid tokens and menu CSS have one authoritative owner without drift',()=>{
 assert.match(card,/import '\.\/project-grid-tokens-v2.css'/);
 assert.match(menu,/import '\.\/project-context-menu-v2.css'/);
 assert.doesNotMatch(menu,/import '\.\/library-items-v2.css'/);
 for(const [key,value] of [['card-size','192px'],['grid-gap','48px'],['mobile-gap','20px 14px'],['grid-max-width','1152px'],['cover-radius','14px'],['title-size','14px']])
  assert.ok(tokens.includes('--onece-project-'+key+':'+value),key);
 assert.match(tokens,/--onece-project-mobile-card-size:min\(192px,calc\(\(100% - 14px\)\/2\)\)/);
 assert.match(menuCss,/\.v2-context-menu\{/);
 assert.doesNotMatch(home,/\.v2-context-menu\{/);
 assert.doesNotMatch(css,/\.onece-profile-context-menu\{/);
});

test('T088 five 192px cards with four 48px gaps fit wide Home and Profile',()=>{
 assert.equal(5*192+4*48,1152);
 assert.match(tokens,/--onece-project-card-size:192px/);
 assert.match(tokens,/--onece-project-grid-gap:48px/);
 assert.match(tokens,/--onece-project-grid-max-width:1152px/);
 assert.match(workspaceCss,/\.onece-v2-library \.beat-profile-content,\.onece-v2-library \.library-items\{width:100%;max-width:1320px/);
 assert.match(css,/\.onece-public-profile\{width:min\(1320px,calc\(100% - 48px\)\)/);
 assert.match(home,/\.beat-pack-grid\{display:flex;flex-wrap:wrap/);
 assert.match(css,/\.onece-profile-projects\{display:flex;flex-wrap:wrap/);
});

test('T088 shared card shapes keep packs square and render single beats as CD discs',()=>{
 const covers=read('project-cover-v2.tsx');
 const record=read('record-cover-v2.tsx');
 const detail=read('single-beat-detail-v2.tsx');
 const dock=read('player-dock-v2.tsx');
 assert.match(card,/const disc=project.kind==='beat'/);
 assert.match(card,/fallbackLogo=\{disc\}/);
 assert.match(card,/disc\?' v2-project-disc'/);
 assert.match(card,/disc\?' v2-project-disc-media'/);
 assert.match(tokens,/\.v2-project-disc \.v2-project-disc-media::after\{/);
 assert.match(tokens,/width:32%;aspect-ratio:1;border-radius:50%/);
 assert.match(tokens,/\.onece-v2-library \.v2-project-disc \.v2-project-disc-media/);
 assert.match(tokens,/\.onece-profile-project-art\.v2-project-disc \.v2-project-disc-media/);
 assert.match(covers,/fallbackLogo=false/);
 assert.match(covers,/fallbackLogo\?<img className="v2-brand-fallback-logo" src="\/1ce-logo\.png"/);
 assert.match(record,/src="\/1ce-logo\.png" alt="1CE" className="v2-record-brand-logo"/);
 assert.match(detail,/<RecordCoverV2 src=\{coverUrl\}/);
 assert.match(dock,/<RecordCoverV2 src=\{coverUrl\}/);
 assert.match(home,/\.v2-record-art\.is-brand-fallback img\.v2-record-brand-logo/);
});
test('T088 both card variants share the 44px rounded Play control',()=>{
 assert.match(home,/\.beat-pack-art \.v2-card-play\{/);
 assert.match(css,/\.onece-profile-project-art \.v2-card-play\.onece-profile-project-play\{/);
 assert.match(home,/width:44px;height:44px;padding:0;\s*border:0;border-radius:14px;background:rgba\(39,39,42,\.94\)/);
 assert.match(css,/width:44px;height:44px;padding:0;\s*border:0;border-radius:14px;background:rgba\(39,39,42,\.94\)/);
 assert.match(card,/event\.stopPropagation\(\);onPlay\(\)/);
 assert.match(card,/playing\?<PauseIcon\/>:<PlayIcon\/>/);
});

test('T089 original 1CE PNG fills coverless discs without a colored backing',()=>{
 const cover=read('project-cover-v2.tsx');
 const record=read('record-cover-v2.tsx');
 const details=read('single-beat-detail-v2.tsx');
 const dock=read('player-dock-v2.tsx');
 assert.match(card,/fallbackLogo=\{disc\}/);
 assert.match(cover,/src="\/1ce-logo\.png"/);
 assert.match(record,/src="\/1ce-logo\.png"/);
 assert.match(record,/v2-record-cover'\+\(!src\?' is-brand-fallback'/);
 assert.match(tokens,/\.onece-v2-library \.beat-pack-art\.v2-project-disc\{background:transparent\}/);
 assert.match(tokens,/\.v2-project-disc \.v2-project-disc-media\.is-cover-fallback\{\s*background:transparent/);
 assert.match(tokens,/\.v2-project-disc \.v2-project-disc-media \.v2-brand-fallback-logo\{\s*display:block;width:100%;height:100%;margin:0;\s*object-fit:contain;filter:none/);
 assert.doesNotMatch(tokens,/background:radial-gradient\(circle at 34% 25%/);
 assert.match(home,/\.v2-record-cover\.is-brand-fallback,\s*\.v2-record-art\.is-brand-fallback\{background:transparent\}/);
 assert.match(home,/\.v2-record-art\.is-brand-fallback img\.v2-record-brand-logo\{\s*inset:0;width:100%;height:100%;object-fit:contain;\s*filter:none/);
 assert.doesNotMatch(home,/background:radial-gradient\(circle at 30% 20%/);
 assert.match(details,/<RecordCoverV2 src=\{coverUrl\}/);
 assert.match(dock,/<RecordCoverV2 src=\{coverUrl\}/);
 // Real covers still retain their authorized URL and normal image rendering.
 assert.match(cover,/src\?<img src=\{src\}/);
 assert.match(record,/src\?<img src=\{src\}/);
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
test('T090 Home and Profile spin the actual playing beat, including a track from a pack',()=>{
 const workspace=read('workspace-v1.tsx');
 const library=read('library-items-v2.tsx');
 assert.match(library,/spinning=\{!!current&&current\.id===b\.id&&\(current\.owner_id\?\?userId\)===\(b\.owner_id\?\?userId\)\}/);
 assert.match(library,/trackOwnerId:current\.owner_id\?\?userId!,trackId:current\.id/);
 assert.match(workspace,/playing:boolean;trackOwnerId:number;trackId:string/);
 assert.match(profile,/spinning=\{project\.kind==='beat'&&!!playback&&playback\.trackOwnerId===project\.owner_id&&playback\.trackId===project\.id\}/);
 assert.match(profile,/const isPlaying=!!playback&&playback\.ownerId===project\.owner_id&&playback\.kind===project\.kind&&playback\.id===project\.id&&playback\.playing/);
 // No new audio/player instance was introduced; existing queue/pack handling stays the same.
 assert.doesNotMatch(card,/new Audio\(/);
});


test('T091 card CD and dock share the exact audio-time rotation and pause angle',()=>{
 const lib=read('library-items-v2.tsx');
 const recordCss=read('library-items-v2.css');
 assert.match(lib,/recordTurnSeconds=75/);
 assert.match(lib,/audio.currentTime%recordTurnSeconds/);
 assert.match(lib,/document.documentElement.style.setProperty\('--v2-record-rotation',angle\)/);
 assert.match(lib,/surfaces.style.setProperty\('--v2-record-rotation',angle\)/);
 assert.match(lib,/document.documentElement.style.removeProperty\('--v2-record-rotation'\)/);
 assert.match(recordCss,/\.v2-record-cover.is-active \.v2-record-art\{transform:rotate\(var\(--v2-record-rotation,0deg\)\)\}/);
 assert.match(tokens,/\.v2-project-disc.is-spinning \.v2-project-disc-media\{\s*transform:rotate\(var\(--v2-record-rotation,0deg\)\)/);
 assert.doesNotMatch(tokens,/9s linear infinite/);
 assert.match(lib,/spinning=\{!!current&&current.id===b.id/);
 assert.match(profile,/spinning=\{project.kind==='beat'&&!!playback&&playback.trackOwnerId/);
});
test('T091 one pack sleeve animation is reused in Home, Profile, and the open pack',()=>{
 const lib=read('library-items-v2.tsx');
 assert.match(card,/disc\?' v2-project-disc':' v2-pack-sleeve'/);
 assert.match(card,/\{!disc&&<span className="v2-pack-sleeve-record" aria-hidden="true"><span className="v2-pack-sleeve-vinyl"\/><\/span>\}/);
 assert.match(lib,/library-pack-cover beat-art-0 v2-pack-sleeve/);
 assert.match(lib,/<span className="v2-pack-sleeve-record" aria-hidden="true"><span className="v2-pack-sleeve-vinyl"\/><\/span>/);
 assert.match(lib,/activePackId===openedPack.id&&current\?\.owner_id===openedPack.owner_id&&playing/);
 assert.match(tokens,/\.v2-pack-sleeve>\.v2-pack-sleeve-record\{/);
 assert.match(tokens,/\.v2-pack-sleeve-vinyl\{/);
 assert.match(tokens,/\.v2-pack-sleeve.is-current \.v2-pack-sleeve-vinyl\{/);
 assert.match(tokens,/\.v2-pack-sleeve.is-playing>\.v2-pack-sleeve-record,/);
 assert.match(tokens,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover\.v2-pack-sleeve/);
 assert.match(tokens,/@media\(max-width:600px\)/);
 assert.match(tokens,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(card,/sleevePlaying=!disc&&playing/);
 assert.match(card,/sleeveCurrent=!disc&&\(packCurrent\?\?playing\)/);
});


test('T092 pack disc is smaller and barely protrudes in Home, Profile and detail',()=>{
 assert.match(tokens,/\.v2-pack-sleeve>\.v2-pack-sleeve-record\{\s*position:absolute;z-index:0;top:3%;left:3%;\s*width:94%;aspect-ratio:1/);
 assert.match(tokens,/transform:translateX\(clamp\(12px,1\.4vw,21px\)\)/);
 assert.match(tokens,/transform:translateX\(clamp\(40px,2\.9vw,53px\)\)/);
 assert.match(tokens,/transform:translateX\(15px\)/);
 assert.match(tokens,/transform:translateX\(30px\)/);
 assert.doesNotMatch(tokens,/clamp\(14px,2\.6vw,38px\)/);
 assert.match(card,/v2-pack-sleeve-record/);
 assert.match(home,/\.v2-record-cover.is-active \.v2-record-art/);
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

test('T093 entire open-pack vinyl rotates at audio angle, not just its highlight',()=>{
 const library=read('library-items-v2.tsx');
 assert.match(tokens,/\.v2-pack-sleeve-vinyl\{\s*position:absolute;inset:0/);
 assert.match(tokens,/\.v2-pack-sleeve-vinyl::before\{/);
 assert.match(tokens,/\.v2-pack-sleeve-vinyl::after\{/);
 assert.match(tokens,/\.v2-pack-sleeve.is-current \.v2-pack-sleeve-vinyl\{\s*transform:rotate\(var\(--v2-record-rotation,0deg\)\)/);
 assert.match(tokens,/\.v2-pack-sleeve.is-current \.v2-pack-sleeve-vinyl\{transform:none\}/);
 assert.match(library,/activePackId===openedPack.id&&current\?\.owner_id===openedPack.owner_id\?' is-current'/);
 assert.match(library,/packCurrent=\{activePackId===p.id&&current\?\.owner_id===p.owner_id\}/);
 assert.match(profile,/packCurrent=\{project.kind==='pack'&&!!playback&&playback.ownerId===project.owner_id&&playback.kind==='pack'&&playback.id===project.id\}/);
 // The outer sleeve keeps its translateX; there must be no independent spin timer.
 assert.match(tokens,/\.v2-pack-sleeve>\.v2-pack-sleeve-record\{[^}]*transition:transform 550ms/);
 assert.doesNotMatch(tokens,/@keyframes v2-pack-vinyl-spin/);
});
