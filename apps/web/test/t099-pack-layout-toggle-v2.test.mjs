import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const page=read('library-items-v2.tsx');
const original=read('library-items-v2.css');
const layout=read('pack-layout-toggle-v2.css');
const workspace=read('workspace-v1.tsx');
const dock=read('player-dock-v2.tsx');

test('T099 former pack Shuffle becomes a clearly labeled two-state layout toggle only in the pack page',()=>{
 assert.match(page,/className="library-pack-layout-toggle"/);
 assert.match(page,/aria-label=\{packLayout==='classic'\?'Switch to Samply-style layout':'Switch to classic layout'\}/);
 assert.match(page,/aria-pressed=\{packLayout==='samply'\}/);
 assert.match(page,/onClick=\{togglePackLayout\}/);
 assert.match(page,/packLayout==='classic'\?<LayoutGrid size=\{19\}\/>:<Columns2 size=\{19\}\/>/);
 assert.doesNotMatch(page,/aria-label="Shuffle pack"|className="library-pack-shuffle"/);
 assert.match(dock,/aria-label="Shuffle" aria-pressed=\{shuffle\}/);
 assert.match(dock,/aria-label="Repeat" aria-pressed=\{repeat!=='off'\}/);
});

test('T099 cover, metadata and existing track list slide and resize using a measured FLIP transition',()=>{
 assert.match(page,/packLayoutRoot=useRef<HTMLDivElement\|null>\(null\)/);
 assert.match(page,/packLayoutBefore=useRef<\{rects:Map<string,DOMRect>;scrollTop:number\}\|null>\(null\)/);
 assert.match(page,/\['\.library-pack-cover','\.library-pack-info','\.v2-pack-track-body'\]/);
 assert.match(page,/element\.getBoundingClientRect\(\)/);
 assert.match(page,/const dx=start\.left-end\.left,dy=start\.top-end\.top/);
 assert.match(page,/const sx=start\.width\/end\.width,sy=start\.height\/end\.height/);
 assert.match(page,/element\.animate\(/);
 assert.match(page,/duration:560,easing:'cubic-bezier\(\.22,1,\.36,1\)'/);
 assert.match(page,/window\.matchMedia\?\.\('\(prefers-reduced-motion: reduce\)'\)\.matches/);
 assert.match(page,/packLayoutAnimations\.current\.forEach\(animation=>animation\.cancel\(\)\)/);
 assert.doesNotMatch(layout,/@keyframes.*fade|opacity:0;.*opacity:1;/);
});

test('T099 layout preference persists without creating new audio, player or track-list instances',()=>{
 assert.match(page,/window\.localStorage\.getItem\('onece\.pack-detail-layout'\)/);
 assert.match(page,/window\.localStorage\.setItem\('onece\.pack-detail-layout',next\)/);
 assert.match(page,/packLayout==='samply'\?" is-samply-layout":""/);
 assert.match(page,/<PackTrackListV2 key=\{openedPack\.id\}/);
 assert.match(page,/onPlay=\{beat=>choose\(beat,openedTracks,openedPack\.id\)\}/);
 assert.match(page,/onReorder=\{canEditOpenedPack\?reorderOpenedPack:undefined\}/);
 assert.match(page,/onClick=\{\(\)=>playPack\(openedPack\)\}/);
 assert.doesNotMatch(page,/new Audio\(/);
 assert.match(workspace,/<HeaderV2/);
 assert.match(page,/<PlayerDockV2 current=\{current\}/);
});

test('T099 classic mode keeps old right-column scrolling and Samply mode spans the full list width',()=>{
 assert.match(original,/\.onece-pack-scroll-contained \.onece-v2-library \.v2-pack-detail>\.v2-pack-right\{/);
 assert.match(original,/margin-top:calc\(-1 \* var\(--v2-pack-content-top\)\)/);
 assert.match(original,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(original,/\.v2-pack-right>\.v2-pack-track-body>\.beat-track-list\{/);
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout>\.library-pack-cover\{/);
 assert.match(layout,/grid-template-columns:minmax\(0,180px\) minmax\(0,1fr\)/);
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout>\.v2-pack-right\{/);
 assert.match(layout,/grid-template-rows:180px minmax\(0,1fr\)/);
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout .v2-pack-right>\.v2-pack-track-body\{/);
 assert.match(layout,/grid-column:1\/-1;grid-row:2/);
 assert.match(layout,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(layout,/@media\(max-width:760px\)/);
 assert.match(layout,/@media\(max-width:520px\)/);
 assert.match(page,/const scrollHost=root\.querySelector<HTMLElement>\(packLayout==='classic'\?'\.v2-pack-right':'\.v2-pack-track-body'\)/);
 assert.match(page,/if\(scrollHost\)scrollHost\.scrollTop=before\.scrollTop/);
});

test('T099 Samply mode keeps owner editing, track uploads and playback-specific vinyl',()=>{
 assert.match(page,/aria-label=\{'Change pack cover: '\+openedPack\.title\}/);
 assert.match(page,/aria-label=\{'Rename pack: '\+openedPack\.title\}/);
 assert.match(page,/aria-label="Add tracks to pack"/);
 assert.match(page,/const packDetail=openedPack\?<div ref=\{packLayoutRoot\}/);
 assert.match(page,/activePackId===openedPack\.id&&current\?\.owner_id===openedPack\.owner_id&&playing\?' is-playing'/);
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout \.v2-pack-layout-play-label\{/);
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout \.library-pack-play-controls \.library-pack-play\{/);
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout \.beat-track-list li:nth-child\(even\)/);
});
