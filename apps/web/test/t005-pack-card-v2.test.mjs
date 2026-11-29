import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const details=read('library-items-v2.tsx');
const detailCss=read('library-items-v2.css');
const workspace=read('workspace-v1.tsx');
const workspaceCss=read('workspace-v1.css');

test('Home and Profile use the original inline pack page',()=>{
 assert.match(details,/openedPack&&detailOrigin==='home'\?packDetail/);
 assert.match(details,/profilePackPage\?\(packDetail\|\|profilePackMessage\)/);
 assert.match(workspace,/active=\{activeProfileKey===profileKey&&!profilePackVisible\}/);
 assert.doesNotMatch(details,/className="v2-pack-detail-layer"/);
});
test('Home header hides only while its pack page is visible',()=>{
 assert.match(details,/const homePackPage=Boolean\(active&&detailOrigin==='home'&&openedPack\)/);
 assert.match(workspace,/!\(view==='library'&&homePackVisible\)&&<HeaderV2/);
 assert.match(workspace,/onHomePackVisibility=\{setHomePackVisible\}/);
 assert.match(workspace,/view==='library'&&!homePackVisible\?' onece-library-view':''/);
});
test('original Back control closes the pack and preserves its origin',()=>{
 assert.match(details,/const packDetail=openedPack\?<div className=\{["\x27]library-pack-detail v2-pack-detail/);
 assert.match(details,/<button[^>]*className="library-pack-back"[^>]*onClick=\{closeProjectDetails\}/);
 assert.match(details,/detailOrigin==='profile'\?'Back to Profile':'Back to Home'/);
 assert.match(details,/setOpenedBeat\(null\);setOpenedPack\(null\);setOpenedTracks\(\[\]\)/);
});
test('pack copy stays on the Back row at the opposite page edge',()=>{
 assert.match(detailCss,/\.v2-pack-detail :is\(\.library-pack-back,\.v2-pack-copy-link\)\{\s*position:fixed;top:calc\(var\(--v2-pack-header-top\) \+ env\(safe-area-inset-top\)\)/);
 assert.match(detailCss,/\.v2-pack-detail \.library-pack-back\{\s*left:max\(var\(--v2-pack-header-inset\),env\(safe-area-inset-left\)\)/);
 assert.match(detailCss,/\.v2-pack-detail \.v2-pack-copy-link\{\s*right:max\(var\(--v2-pack-header-inset\),env\(safe-area-inset-right\)\)/);
 assert.match(detailCss,/@media\(min-width:681px\)\{\.onece-v2-library \.v2-pack-detail\{--v2-pack-header-top:36px;--v2-pack-header-inset:80px\}\}/);
 assert.match(detailCss,/@media\(max-width:600px\)\{\.onece-v2-library \.v2-pack-detail\{--v2-pack-header-top:20px;--v2-pack-header-inset:16px\}\}/);
});
test('pack actions and global player are preserved',()=>{
 assert.match(details,/aria-label="Shuffle pack"/);
 assert.match(details,/onClick=\{\(\)=>playPack\(openedPack\)\}/);
 assert.match(details,/import PlayerDockV2 from '\.\/player-dock-v2'/);
 assert.doesNotMatch(details,/new Audio\(/);
});

test('pack drop uses the same Home/Profile detail and only permits the owner to add media',()=>{
 assert.match(details,/const canEditOpenedPack=Boolean\(openedPack&&userId&&openedPack\.owner_id===userId\)/);
 assert.match(details,/onDrop=\{event=>/);
 assert.match(details,/if\(canEditOpenedPack&&!packBusy\)void addPackFiles/);
 assert.match(details,/disabled=\{!canEditOpenedPack\|\|Boolean\(packBusy\)\}/);
 assert.match(details,/profilePackPage\?\(packDetail\|\|profilePackMessage\)/);
 assert.match(details,/notifyV2DataChanged\(\['library'\],userId\)/);
 assert.doesNotMatch(details,/audioRef\.current\?\.pause\(\);setCurrent\(null\);setQueue\(\[\]\);setPlaying\(false\);\s*setPackUploading/);
});
test('pack drop uploads audio only and attaches with owner-checked atomic endpoint',()=>{
 const upload=read('pack-drop-upload-v2.ts');
 assert.match(upload,/uploadPublishingFile\(api,file,'audio'/);
 assert.match(upload,/\/api\/library\/projects\/pack\//);
 assert.match(upload,/\+'\/audio'/);
 assert.doesNotMatch(upload,/\/api\/library\/files\/beats/);
 assert.match(upload,/signal\.aborted/);
});

test('T083 retains the exact pack Back and Copy actions over the normal Home header surface',()=>{
 assert.match(details,/className="library-pack-back"[^>]*onClick=\{closeProjectDetails\}/);
 assert.match(details,/className="v2-pack-copy-link"/);
 assert.match(details,/aria-label="Copy pack link"/);
 assert.match(workspace,/const packDetailVisible=\(view==='library'&&homePackVisible\)\|\|\(view==='profile'&&profilePackVisible\)/);
 assert.match(workspace,/<div className="v2-pack-header-surface" aria-hidden="true"\/>/);
 assert.match(workspaceCss,/\.v2-pack-header-surface::before\{/);
 assert.match(workspaceCss,/background:rgba\(9,8,14,\.26\)/);
 assert.doesNotMatch(workspaceCss,/:is\(\.onece-workspace-header,\.v2-pack-header-surface\)\s*\{[^}]*border-bottom:1px/);
 assert.doesNotMatch(workspaceCss,/border-bottom:1px solid rgba\(255,255,255,\.07\)/);
});
test('T083 traps desktop pack scrolling in the right column, keeping cover fixed',()=>{
 assert.match(details,/className="v2-pack-right" role="region" aria-label="Pack tracks" tabIndex=\{0\}/);
 assert.match(details,/<PackTrackListV2 key=\{openedPack\.id\}/);
 assert.match(workspace,/onece-pack-scroll-contained/);
 assert.match(detailCss,/\.onece-pack-scroll-contained \.onece-v2-library \.v2-pack-detail>\.v2-pack-right\{/);
 assert.match(detailCss,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(detailCss,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover\{\s*grid-column:1;grid-row:1;align-self:start/);
 assert.match(detailCss,/grid-template-rows:minmax\(0,1fr\)/);
 assert.match(workspaceCss,/\.onece-pack-scroll-contained\{[^}]*height:100dvh;min-height:0;overflow:hidden/);
 assert.match(detailCss,/@media\(max-width:760px\)\{/);
 assert.match(detailCss,/height:auto;max-height:none;overflow:visible;gap:24px/);
 assert.match(workspaceCss,/@media\(max-width:760px\)\{/);
 assert.match(workspaceCss,/\.onece-pack-scroll-contained\{height:auto;min-height:100vh;overflow:visible\}/);
});

test('T083 mobile headers keep navigation but remove background and blur',()=>{
 assert.match(workspaceCss,/@media\(max-width:680px\)\{/);
 assert.match(workspaceCss,/\.onece-workspace-shell :is\(\.onece-workspace-header,\.v2-pack-header-surface\)\{/);
 assert.match(workspaceCss,/\.onece-workspace-shell :is\(\.onece-workspace-header,\.v2-pack-header-surface\)::before\{/);
 assert.match(workspaceCss,/content:none;/);
 assert.match(workspaceCss,/background:transparent;\s*border-bottom:0;/);
 assert.match(workspaceCss,/-webkit-backdrop-filter:none;/);
 assert.match(workspaceCss,/backdrop-filter:none;/);
 assert.match(workspaceCss,/-webkit-mask-image:none;/);
 assert.match(workspaceCss,/mask-image:none;/);
 assert.match(details,/aria-label="Copy pack link"/);
 assert.match(details,/onClick=\{closeProjectDetails\}/);
 assert.match(workspace,/<HeaderV2 view=\{view\} user=\{account\}/);
});

test('T085 hides only the pack right-column scrollbar without disabling scroll',()=>{
 assert.match(detailCss,/\.onece-pack-scroll-contained \.onece-v2-library \.v2-pack-detail>\.v2-pack-right\{/);
 assert.match(detailCss,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(detailCss,/scrollbar-width:none;-ms-overflow-style:none/);
 assert.match(detailCss,/\.v2-pack-detail>\.v2-pack-right::\-webkit-scrollbar\{/);
 assert.match(detailCss,/width:0;height:0;display:none/);
 assert.doesNotMatch(detailCss,/scrollbar-width:thin;scrollbar-color:#605a6c transparent/);
});

test('T086 pack header stays lightly translucent without the former dark tint',()=>{
 assert.match(workspaceCss,/\.v2-pack-header-surface::before\{/);
 assert.match(workspaceCss,/background:rgba\(9,8,14,\.26\)/);
 assert.match(workspaceCss,/background:linear-gradient\(to bottom,rgba\(9,8,14,\.24\) 0%,rgba\(9,8,14,\.08\)/);
 assert.doesNotMatch(workspaceCss,/background:rgba\(9,8,14,\.94\)/);
 assert.doesNotMatch(workspaceCss,/background:linear-gradient\(to bottom,rgba\(9,8,14,\.92\)/);
 assert.match(workspaceCss,/-webkit-backdrop-filter:blur\(10px\)/);
 assert.match(workspaceCss,/backdrop-filter:blur\(10px\)/);
 assert.match(workspaceCss,/@media\(max-width:680px\)\{/);
 assert.match(workspaceCss,/\.onece-workspace-shell :is\(\.onece-workspace-header,\.v2-pack-header-surface\)::before\{/);
 assert.match(details,/aria-label="Copy pack link"/);
 assert.match(details,/onClick=\{closeProjectDetails\}/);
});


test('T087 pack track viewport reaches behind the header as tracks scroll upward',()=>{
 // The old main padding + the grid's overflow clipping prevented tracks
 // from ever painting behind the fixed header, despite overflow-y:auto.
 assert.match(workspaceCss,/--v2-pack-scroll-under-header:calc\(80px \+ env\(safe-area-inset-top\) \+ 12px\)/);
 assert.match(workspaceCss,/\.onece-workspace-shell\.onece-pack-scroll-contained>\.onece-v2-workspace-main\{padding-top:0\}/);
 assert.match(workspaceCss,/overflow:hidden;padding:var\(--v2-pack-content-top\) 24px 0;/);
 assert.match(detailCss,/margin-top:calc\(-1 \* var\(--v2-pack-content-top\)\)/);
 assert.match(detailCss,/padding-top:var\(--v2-pack-content-top\)/);
 assert.match(detailCss,/height:calc\(100% \+ var\(--v2-pack-content-top\)\);max-height:none/);
 assert.match(detailCss,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(detailCss,/Clipping here stopped the track scroller before it reached the header/);
 assert.match(detailCss,/overflow:visible/);
 assert.match(workspaceCss,/\.v2-pack-header-surface\{\s*position:fixed;inset:0 0 auto;z-index:50/);
 assert.match(detailCss,/scrollbar-width:none;-ms-overflow-style:none/);
 // Cover remains outside the scrolling region; buttons remain untouched.
 assert.match(detailCss,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover\{\s*grid-column:1;grid-row:1;align-self:start/);
 assert.match(details,/className=\{'library-pack-cover beat-art-0 v2-pack-sleeve'/);
 assert.match(details,/className="v2-pack-right" role="region" aria-label="Pack tracks"/);
 assert.match(details,/aria-label="Copy pack link"/);
 assert.match(details,/onClick=\{closeProjectDetails\}/);
});
test('T087 narrow pack pages keep the ordinary document scroller',()=>{
 assert.match(workspaceCss,/@media\(max-width:760px\)\{/);
 assert.match(workspaceCss,/\.onece-workspace-shell\.onece-pack-scroll-contained>\.onece-v2-workspace-main\{\s*padding-top:calc\(80px \+ env\(safe-area-inset-top\)\)/);
 assert.match(workspaceCss,/\.onece-workspace-shell\.onece-pack-scroll-contained>\.onece-v2-workspace-main\{\s*padding-top:calc\(76px \+ env\(safe-area-inset-top\)\)/);
 assert.match(detailCss,/margin-top:0;padding-top:0;height:auto;max-height:none/);
 assert.match(detailCss,/overflow:visible;overscroll-behavior:auto/);
});

test('T091 open pack sleeve retains existing fixed cover and right-only scroll',()=>{
 const tokens=read('project-grid-tokens-v2.css');
 assert.match(details,/className=\{'library-pack-cover beat-art-0 v2-pack-sleeve'/);
 assert.match(details,/<span className="v2-pack-sleeve-record" aria-hidden="true"><span className="v2-pack-sleeve-vinyl"\/><\/span>/);
 assert.match(details,/<ProjectCoverV2 ownerId=\{openedPack.owner_id\} fileId=\{openedPack.cover_file_id\}/);
 assert.match(tokens,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover.v2-pack-sleeve\{\s*overflow:visible/);
 assert.match(detailCss,/\.onece-pack-scroll-contained \.onece-v2-library \.v2-pack-detail \.library-pack-cover\{\s*grid-column:1;grid-row:1;align-self:start/);
 assert.match(detailCss,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(details,/aria-label="Copy pack link"/);
 assert.match(details,/onClick=\{closeProjectDetails\}/);
});

test('T093 opened pack cover and title reuse owner-only cover/rename project dialogs',()=>{
 const actions=read('project-action-dialog-v2.tsx');
 assert.match(details,/canEditOpenedPack=Boolean\(openedPack&&userId&&openedPack.owner_id===userId\)/);
 assert.match(details,/\{canEditOpenedPack&&<button type="button" className="v2-pack-cover-edit"/);
 assert.match(details,/aria-label=\{'Change pack cover: '\+openedPack.title\}/);
 assert.match(details,/onClick=\{\(\)=>showProjectAction\('cover',\{\.\.\.openedPack,kind:'pack'\}\)\}/);
 assert.match(details,/\{canEditOpenedPack\?<button type="button" className="v2-pack-title-edit"/);
 assert.match(details,/aria-label=\{'Rename pack: '\+openedPack.title\}/);
 assert.match(details,/onClick=\{\(\)=>showProjectAction\('rename',\{\.\.\.openedPack,kind:'pack'\}\)\}/);
 assert.match(actions,/action==='cover'/);
 assert.match(actions,/action==='rename'/);
 assert.match(actions,/await jsonRequest\(root\+project.kind\+'\/'\+project.id,'PATCH',\{title:name\}\)/);
 assert.match(actions,/await jsonRequest\(root\+project.kind\+'\/'\+project.id,'PATCH',\{coverFileId\}\)/);
 assert.match(details,/setOpenedPack\(previous=>previous\?\.id===source.id\?\{\.\.\.previous,title:change.title!\}:previous\)/);
 assert.match(details,/setOpenedPack\(previous=>previous\?\.id===source.id\?\{\.\.\.previous,cover_file_id:change.coverFileId!\}:previous\)/);
});
test('T093 open pack hover matches card scale without disturbing track scroll or Back/Copy',()=>{
 const tokens=read('project-grid-tokens-v2.css');
 assert.match(detailCss,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover.v2-pack-sleeve\{\s*transition:transform 240ms cubic-bezier/);
 assert.match(detailCss,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover.v2-pack-sleeve:hover\{\s*transform:scale\(1.025\)/);
 assert.match(detailCss,/\.onece-v2-library \.v2-pack-detail \.v2-pack-cover-edit\{\s*position:absolute;inset:0;z-index:2/);
 assert.match(detailCss,/\.onece-v2-library \.v2-pack-detail \.v2-pack-title-edit\{/);
 assert.match(detailCss,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(tokens,/\.v2-pack-sleeve.is-current \.v2-pack-sleeve-vinyl\{/);
 assert.match(detailCss,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(details,/aria-label="Copy pack link"/);
 assert.match(details,/className="library-pack-back"/);
});

test('T095 Remove from pack is owner-only, scoped to an opened pack track, and never deletes audio',()=>{
 const menu=read('project-context-menu-v2.tsx');
 const beatDetail=read('single-beat-detail-v2.tsx');
 assert.match(details,/const showBeatMenu=\(event:React\.MouseEvent,beat:BeatItem,packId\?:string\)/);
 assert.match(details,/onMenu=\{\(event,beat\)=>showBeatMenu\(event,beat,openedPack\.id\)\}/);
 assert.match(details,/onRemoveFromPack=\{position\.packId===openedPack\?\.id&&canEditOpenedPack&&!packBusy&&openedTracks\.some\(item=>item\.id===beat\.id\)/);
 assert.match(details,/onRemoveFromPack=\{canEditOpenedPack&&!packBusy&&openedTracks\.some\(item=>item\.id===beat\.id\)/);
 assert.match(menu,/\{ownsBeat&&onRemoveFromPack&&item\('Remove from pack',<FolderMinus size=\{17\}\/>,onRemoveFromPack\)\}/);
 assert.match(beatDetail,/owner&&onRemoveFromPack&&action\('Remove from pack',<FolderMinus\/>,onRemoveFromPack\)/);
 assert.match(details,/method:'DELETE',credentials:'include',cache:'no-store',signal:controller\.signal/);
 assert.match(details,/setOpenedTracks\(previous=>previous\.filter\(item=>item\.id!==beat\.id\)\)/);
 assert.match(details,/notifyV2DataChanged\(\['library','publications','saves'\],userId\)/);
 assert.match(details,/ownPackCache\.current\.clear\(\)/);
 assert.match(details,/const packBusy=packUploading\|\|visibleImport\?\.pending\|\|packOrderPending\|\|Boolean\(packRemovingBeatId\)/);
 // Preserve playback: neither the live audio nor the queue is stopped/rewritten.
 const removeBody=details.split('const removeBeatFromOpenedPack=async')[1].split('const reorderOpenedPack=async')[0];
 assert.doesNotMatch(removeBody,/audioRef\.current|setCurrent\(|setPlaying\(|setQueue\(|setActivePackId\(/);
 assert.match(details,/reorderDisabled=\{Boolean\(packBusy\)\}/);
 assert.match(details,/role="alert">\{packRemoveError\.message\}/);
});


test('T097 reference positions align cover and right column 40px lower without moving header or scroll viewport',()=>{
 assert.match(workspaceCss,/--v2-pack-reference-top-offset:40px/);
 assert.match(workspaceCss,/--v2-pack-content-top:calc\(var\(--v2-pack-scroll-under-header\) \+ var\(--v2-pack-reference-top-offset\)\)/);
 assert.match(workspaceCss,/overflow:hidden;padding:var\(--v2-pack-content-top\) 24px 0/);
 assert.match(detailCss,/grid-template-columns:minmax\(0,375px\) minmax\(0,1fr\)/);
 assert.match(detailCss,/column-gap:40px/);
 assert.match(detailCss,/margin-top:calc\(-1 \* var\(--v2-pack-content-top\)\)/);
 assert.match(detailCss,/padding-top:var\(--v2-pack-content-top\)/);
 assert.match(detailCss,/height:calc\(100% \+ var\(--v2-pack-content-top\)\)/);
 assert.match(detailCss,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(detailCss,/margin-top:0;padding-top:0;height:auto;max-height:none/);
 assert.match(detailCss,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover.v2-pack-sleeve.is-playing\{\s*transform:translateX\(-20px\)/);
 assert.match(detailCss,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover.v2-pack-sleeve.is-playing:hover\{\s*transform:translateX\(-20px\) scale\(1\.025\)/);
 assert.match(detailCss,/@media\(max-width:760px\)\{\s*\/\* Keep the album centered/);
});
test('T097 custom-cover pack record retains playback-only reveal; coverless packs retract without fading',()=>{
 const tokens=read('project-grid-tokens-v2.css');
 const rest=tokens.match(/\.onece-v2-library \.v2-pack-detail \.library-pack-cover\.v2-pack-sleeve>\.v2-pack-sleeve-record\{([^}]*)\}/);
 const active=tokens.match(/\.onece-v2-library \.v2-pack-detail \.library-pack-cover\.v2-pack-sleeve\.is-playing>\.v2-pack-sleeve-record\{([^}]*)\}/);
 assert.ok(rest&&active);
 assert.match(rest[1],/opacity:0;visibility:hidden;transform:translateX\(0\)/);
 assert.match(tokens,/\.library-pack-cover\.v2-pack-sleeve:has\(>\.v2-pack-logo-fallback\)>\.v2-pack-sleeve-record\{\s*opacity:1;visibility:visible;\s*transition:transform 550ms/);
 assert.match(active[1],/opacity:1;visibility:visible;transform:translateX\(clamp\(40px,2\.9vw,53px\)\)/);
 assert.doesNotMatch(tokens,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover\.v2-pack-sleeve:hover>\.v2-pack-sleeve-record/);
 assert.match(tokens,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover\.v2-pack-sleeve\.is-playing>\.v2-pack-sleeve-record\{\s*transform:translateX\(30px\)/);
 assert.match(details,/activePackId===openedPack\.id&&current\?\.owner_id===openedPack\.owner_id&&playing\?' is-playing'/);
 assert.match(tokens,/\.v2-pack-sleeve\.is-current \.v2-pack-sleeve-vinyl\{\s*transform:rotate\(var\(--v2-record-rotation,0deg\)\)/);
 assert.match(tokens,/\.onece-v2-library \.v2-pack-detail \.library-pack-cover\.v2-pack-sleeve\.is-playing>\.v2-pack-sleeve-record\{transition:none\}/);
 assert.match(details,/aria-label=\{'Change pack cover: '\+openedPack\.title\}/);
 assert.match(details,/aria-label=\{'Rename pack: '\+openedPack\.title\}/);
});


test('T098 open pack follows the actual reference cover/column proportions in every desktop layout rule',()=>{
 const base=detailCss.match(/\.library-page \.library-pack-detail \{([^}]*)\}/);
 const detail=[...detailCss.matchAll(/\.onece-v2-library \.v2-pack-detail\{([^}]*)\}/g)].find(match=>match[1].includes('max-width:880px'));
 const contained=detailCss.match(/\.onece-pack-scroll-contained \.onece-v2-library \.v2-pack-detail\{([^}]*)\}/);
 assert.ok(base&&detail&&contained);
 assert.match(base[1],/grid-template-columns: minmax\(0, 375px\) minmax\(0, 1fr\)/);
 assert.match(base[1],/column-gap: 40px/);
 assert.match(base[1],/max-width: 880px/);
 assert.match(detail[1],/max-width:880px/);
 assert.match(detail[1],/grid-template-columns:minmax\(0,375px\) minmax\(0,1fr\)/);
 assert.match(detail[1],/column-gap:40px/);
 assert.match(contained[1],/grid-template-columns:minmax\(0,375px\) minmax\(0,1fr\)/);
 assert.match(contained[1],/column-gap:40px/);
 assert.equal(375+40+465,880);
 // Do not undo the playback-only sleeve, title/cover editing or scroll behavior.
 assert.match(detailCss,/margin-top:calc\(-1 \* var\(--v2-pack-content-top\)\)/);
 assert.match(detailCss,/overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain/);
 assert.match(detailCss,/grid-template-columns:minmax\(0,1fr\);grid-template-rows:auto auto/);
 assert.match(details,/activePackId===openedPack\.id&&current\?\.owner_id===openedPack\.owner_id&&playing\?' is-playing'/);
 assert.match(details,/aria-label=\{'Change pack cover: '\+openedPack.title\}/);
});

test('T103 Classic retains author, track count and real pack duration in order',()=>{
 const metadata=read('pack-detail-metadata-v2.ts');
 const row=details.match(/<p className="v2-pack-metadata">([\s\S]*?)<\/p>/)?.[1];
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

test('T103 only Classic remains, with the original pack Shuffle and direct track list',()=>{
 assert.match(details,/className="library-pack-shuffle" aria-label="Shuffle pack"/);
 assert.match(details,/const mixed=\[\.\.\.openedTracks\]\.sort\(\(\)=>Math\.random\(\)-\.5\);choose\(mixed\[0\],mixed,openedPack\.id,openedPack\.cover_file_id\)/);
 assert.doesNotMatch(details,/packLayout|togglePackLayout|pack-detail-layout|is-samply-layout|v2-pack-track-body|pack-layout-toggle-v2/);
 assert.doesNotMatch(detailCss,/is-samply-layout|library-pack-layout-toggle|v2-pack-track-body/);
 assert.match(detailCss,/\.v2-pack-right>\.beat-track-list\{/);
 assert.match(details,/<PackTrackListV2 key=\{openedPack\.id\}/);
});
