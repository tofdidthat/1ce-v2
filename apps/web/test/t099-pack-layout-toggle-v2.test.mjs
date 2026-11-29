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
 assert.match(page,/onClick=\{togglePackLayout\}><LayoutGrid size=\{19\}\/><\/button>/);
 assert.doesNotMatch(page,/<Columns2/);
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
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout \.v2-pack-add-label\{display:none\}/);
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout \.library-pack-play-controls\{/);
 assert.match(layout,/\.v2-pack-detail\.is-samply-layout \.beat-track-list li:nth-child\(even\)/);
});


test('T100 both layout modes share author, track count and real pack duration in order',()=>{
 const metadata=read('pack-detail-metadata-v2.ts');
 const row=page.match(/<p className="v2-pack-metadata">([\s\S]*?)<\/p>/)?.[1];
 assert.ok(row);
 assert.ok(row.indexOf('packMetadata.author')<row.indexOf("'track':'tracks'"));
 assert.ok(row.indexOf("'track':'tracks'")<row.indexOf('packMetadata.duration'));
 assert.match(row,/packMetadata.duration\?\?'—:—'/);
 assert.match(metadata,/media.preload='metadata'/);
 assert.match(metadata,/media.crossOrigin='use-credentials'/);
 assert.match(metadata,/\/api\/public\/audio\//);
 assert.match(metadata,/for\(const track of tracks\)/);
 assert.match(metadata,/total:complete\?total:null/);
 assert.match(metadata,/return\(\)=>controller.abort\(\)/);
 assert.match(metadata,/durationCache.current.clear\(\)/);
 assert.doesNotMatch(metadata,/\.play\(/);
 assert.match(metadata,/\/api\/public\/profile\//);
 assert.match(workspace,/viewerName=\{account\?\.username/);
});
test('T101 Samply aligns the original Classic controls with the bottom of the cover',()=>{
 const info=layout.match(/\.v2-pack-detail\.is-samply-layout \.v2-pack-right>\.library-pack-info\{([^}]*)\}/)?.[1];
 assert.ok(info);
 assert.match(info,/align-self:stretch/);
 assert.match(info,/grid-template-rows:minmax\(0,1fr\) 44px/);
 assert.match(layout,/\.is-samply-layout \.library-pack-play-controls\{\s*display:contents/);
 assert.match(layout,/\.library-pack-play\{\s*grid-column:1;grid-row:2;justify-self:start;align-self:end/);
 assert.match(layout,/\.library-pack-layout-toggle\{\s*grid-column:2;grid-row:2;justify-self:end;align-self:end/);
 assert.match(layout,/grid-column:3;grid-row:2;align-self:end;justify-self:end/);
 assert.match(original,/\.library-pack-play-controls \.library-pack-play\{\s*width:44px;height:44px;[\s\S]*?border:0;border-radius:15px;\s*background:#292929/);
 const play=layout.match(/\.is-samply-layout \.library-pack-play-controls \.library-pack-play\{([^}]*)\}/)?.[1];
 assert.ok(play);
 assert.doesNotMatch(play,/background|color:|border|width|height|shadow/);
 assert.doesNotMatch(layout,/\.library-pack-layout-toggle\[aria-pressed="true"\]/);
 assert.match(layout,/\.library-pack-add\[aria-label="Add tracks to pack"\]\{[\s\S]*?width:42px;min-width:42px;height:42px;[\s\S]*?border:0;[\s\S]*?background:transparent;color:#aaa4b2/);
 assert.match(layout,/\.v2-pack-add-label\{display:none\}/);
 assert.doesNotMatch(layout,/background:#f5f3ff|background:#27242c|v2-pack-layout-play-label/);
 assert.doesNotMatch(page,/v2-pack-layout-play-label/);
 assert.match(page,/\{packLayout==='classic'&&packHeaderFeedback\}/);
 assert.match(page,/\{packLayout==='samply'&&packHeaderFeedback\}/);
 assert.match(layout,/grid-template-rows:minmax\(110px,auto\) auto/);
});
