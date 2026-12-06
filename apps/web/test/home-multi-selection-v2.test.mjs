import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
test('multi-selection is Home-scoped and preserves the existing single card callbacks',()=>{
 const home=read('library-items-v2.tsx'),multi=read('home-multi-selection-v2.tsx');
 assert.ok(home.includes('!openedPack&&!openedBeat&&loadedViewerId'));
 assert.ok(home.includes('...multi.handlers'));
 assert.ok(home.includes('onContextMenu={e=>showPackMenu(e,p)}'));
 assert.ok(home.includes('appendDistinctQueueV2(previous,tracks)'));
 assert.ok(multi.includes("event.ctrlKey||event.metaKey"));
 assert.ok(multi.includes('selectionRangeV2(keys,anchor.current,key)'));
 assert.ok(multi.includes('rectIntersectsV2(area,el.getBoundingClientRect())'));
 assert.ok(multi.includes("if(!key||!chosen.includes(key)||chosen.length<2)"));
 assert.ok(multi.includes('running.current?.abort()'));
});
test('touch long press opens the card menu when nothing is selected, and the menu can start a selection',()=>{
 const multi=read('home-multi-selection-v2.tsx'),home=read('library-items-v2.tsx'),menu=read('project-context-menu-v2.tsx');
 // No selection: the long press dispatches the card's own contextmenu (same menu as a right click).
 assert.match(multi,/else if\(chosen\.length&&!chosen\.includes\(key\)\)toggle\(key\);\s*else openCardMenu\(target,start\.x,start\.y\);/);
 assert.ok(multi.includes("target.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:x,clientY:y}))"));
 assert.ok(multi.includes('if(ownContextMenu.current)return;'));
 // Android's native long-press contextmenu acts on the same gesture once, without waiting for the timer.
 assert.ok(multi.includes('longPressNow.current?.();'));
 assert.ok(multi.includes('if(held)return;'));
 // An active selection keeps the old behavior: long press adds, or opens the group menu.
 assert.ok(multi.includes('if(chosen.includes(key)&&chosen.length>1)openMenu(snapshot(chosen),start.x,start.y);'));
 // "Select" appears only in touch menus on Home.
 assert.ok(menu.includes("{onSelect&&<>{item('Select',<Check size={17}/>,onSelect)}"));
 assert.ok(home.includes("onSelect={!position.packId&&multi.touchActive()?"));
 assert.ok(home.includes('onSelect={multi.touchActive()?'));
});
test('group writes go through one owner scoped batch endpoint and download uses original files',()=>{
 const home=read('library-items-v2.tsx'),download=read('owner-download-v2.ts');
 assert.ok(home.includes("'/api/library/projects/batch'"));
 assert.ok(home.includes('p.owner_id!==owner'));
 assert.ok(download.includes('new Map<string,OwnedBeatFilesV2>()'));
 assert.ok(download.includes('750*1024*1024'));
});

const transformed=transformSync(read('home-multi-selection-v2.tsx'),{loader:'tsx',format:'cjs'}).code;
const isolated={exports:{}};
new Function('module','exports','require',transformed)(isolated,isolated.exports,()=>({}));
const {marqueeAreaV2,marqueeScrollSpeedV2,rectIntersectsV2}=isolated.exports;
test('marquee follows scroll in both directions, preserving offscreen hits and allowing reversal',()=>{
 const viewport={top:80,bottom:800};
 const origin={x:20,y:100};
 const before=marqueeAreaV2(origin,{left:20,top:100},{x:340,y:780},viewport);
 assert.deepEqual(before,{left:40,top:200,width:300,height:580});
 const down=marqueeAreaV2(origin,{left:20,top:-400},{x:340,y:780},viewport);
 assert.deepEqual(down,{left:40,top:-300,width:300,height:1080});
 assert.equal(rectIntersectsV2(down,{left:50,top:-280,width:100,height:80}),true);
 assert.equal(rectIntersectsV2(down,{left:50,top:700,width:100,height:80}),true);
 const reverse=marqueeAreaV2(origin,{left:20,top:-400},{x:340,y:100},viewport);
 assert.equal(rectIntersectsV2(reverse,{left:50,top:700,width:100,height:80}),false);
 const up=marqueeAreaV2(origin,{left:20,top:450},{x:340,y:5},viewport);
 assert.deepEqual(up,{left:40,top:80,width:300,height:470});
});
test('auto-scroll accelerates at both edges, stops in the center, and clamps outside',()=>{
 assert.equal(marqueeScrollSpeedV2(440,80,800),0);
 assert.equal(marqueeScrollSpeedV2(80,80,800),-1100);
 assert.equal(marqueeScrollSpeedV2(800,80,800),1100);
 assert.equal(marqueeScrollSpeedV2(-50,80,800),-1100);
 assert.ok(marqueeScrollSpeedV2(770,80,800)>marqueeScrollSpeedV2(730,80,800));
 assert.ok(marqueeScrollSpeedV2(110,80,800)<marqueeScrollSpeedV2(150,80,800));
 const source=read('home-multi-selection-v2.tsx');
 assert.ok(source.includes('frame=requestAnimationFrame(tick)'));
 assert.ok(source.includes('cancelAnimationFrame(frame)'));
 assert.ok(source.includes('root.scrollTo({top:root.scrollTop+step'));
 assert.ok(source.includes("window.removeEventListener('blur',cancel)"));
 assert.ok(source.includes("window.removeEventListener('keydown',escape,true)"));
});

test('selection uses a translucent tint without a contour or changes to card geometry',()=>{
 const css=read('home-multi-selection-v2.css');
 const card=css.match(/\.v2-library-card\.v2-multi-selected::before\{([^}]+)\}/)?.[1]??'';
 assert.match(card,/position:absolute/);
 assert.match(card,/inset:-8px/);
 assert.match(card,/z-index:-1/);
 assert.match(card,/pointer-events:none/);
 assert.match(card,/background:linear-gradient\(155deg,#ffffff12,#ffffff07\)/);
 assert.doesNotMatch(card,/(?:border|outline|box-shadow|backdrop-filter|transform):/);
 assert.match(read('library-items-v2.css'),/\.v2-art-openable:focus-visible\{outline:/);
 assert.match(css,/\.v2-multi-selecting \.v2-library-card\{transform:none;transition:none\}/);
 const marquee=css.match(/\.v2-multi-marquee\{([^}]+)\}/)?.[1]??'';
 assert.match(marquee,/box-sizing:border-box;pointer-events:none/);
 assert.match(marquee,/border:1px solid #ffffff45;border-radius:6px/);
 assert.match(marquee,/linear-gradient\(150deg,#ffffff0c,#ffffff06\)/);
 assert.doesNotMatch(marquee,/backdrop-filter/);
});

test('the upper-right selection status emphasizes the count',()=>{
 assert.match(read('library-items-v2.tsx'),/multi\.count>0&&<p className="v2-multi-count" role="status"><strong>\{multi\.count\}<\/strong>\{' '\}<span>selected<\/span>/);
 const css=read('home-multi-selection-v2.css');
 assert.match(css,/\.v2-multi-count\{\s*position:absolute;top:4px;right:24px;display:flex;align-items:center/);
 assert.match(css,/\.v2-multi-count strong\{[^}]*font-variant-numeric:tabular-nums/);
 assert.match(css,/@media\(max-width:600px\)\{\.v2-multi-count\{top:0;right:16px\}\}/);
});
