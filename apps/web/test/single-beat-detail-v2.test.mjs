import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const source=read('single-beat-detail-v2.tsx');
const code=transformSync(source.replace(/^import .*;\r?\n/gm,'').replace('export default function','function'),{loader:'tsx'}).code;
const React={createElement:(type,props,...children)=>({type,props,children}),useRef:current=>({current}),useLayoutEffect(){}};
const queueTrackKeyV2=beat=>beat.owner_id+':'+beat.id;
const normalizeCoverStyleV2=()=>({color:'auto',template:null,showTitle:true});
const resolveCoverColorV2=()=>({h:0,s:0,l:50});
const render=new Function('React','RecordCoverV2','CoverTemplateV2','normalizeCoverStyleV2','resolveCoverColorV2','queueTrackKeyV2',code+';return SingleBeatDetailV2;')(React,'RecordCoverV2','CoverTemplateV2',normalizeCoverStyleV2,resolveCoverColorV2,queueTrackKeyV2);
function nodes(tree){
 if(Array.isArray(tree))return tree.flatMap(nodes);
 return tree&&typeof tree==='object'?[tree,...nodes(tree.children)]:[];
}
const props={beat:{id:'fixture',owner_id:1,title:'Fixture Beat'},author:'@fixture',coverUrl:'',activeRecord:false,onClose(){}};

test('immersive beat shows only record, author and title; outside click closes',()=>{
 let closed=0,stopped=0;
 const tree=render({...props,onClose:()=>closed++});
 const all=nodes(tree);
 assert.equal(all.filter(node=>node.type==='button').length,0);
 assert.equal(all.find(node=>node.type==='p').children[0],'@fixture');
 assert.equal(all.find(node=>node.type==='h2').children[0],'Fixture Beat');
 assert.equal(all.filter(node=>node.type==='RecordCoverV2').length,1);
 const dialog=all.find(node=>node.props?.role==='dialog');
 assert.equal(dialog.props.tabIndex,-1);
 dialog.props.onClick({stopPropagation(){stopped++}});
 assert.equal(stopped,1);assert.equal(closed,0);
 tree.props.onClick();assert.equal(closed,1);
 assert.equal(nodes(render({...props,author:null})).filter(n=>n.type==='p').length,0);
});
test('beat detail has no transport and leaves the single shared dock above the overlay',()=>{
 const tree=render({...props,owner:true});
 const dialog=nodes(tree).find(node=>node.props?.role==='dialog');
 assert.equal(dialog.props['aria-modal'],undefined);
 assert.ok(!nodes(tree).some(node=>node.type==='audio'||['Play','Pause','Volume'].includes(node.props?.['aria-label'])));
 const css=read('library-items-v2.css');
 const overlay=css.match(/\.v2-beat-overlay\{--v2-beat-dock-space:[^}]+\}/)[0];
 const dock=css.match(/\.onece-player-dock\s*\{[^}]+\}/)[0];
 const layer=rule=>Number(rule.match(/z-index:\s*(\d+)/)[1]);
 assert.ok(layer(dock)>layer(overlay));
 assert.match(overlay,/backdrop-filter:blur\(18px\)/);
 assert.match(overlay,/position:fixed;inset:0/);
 const stage=css.match(/\.v2-beat-stage\{[^}]+\}/)[0];
 assert.doesNotMatch(stage,/background:|border:|box-shadow:/);
 assert.doesNotMatch(source,/v2-single-beat-actions|v2-beat-cover-edit|v2-beat-title-edit|v2-beat-close/);
 const library=read('library-items-v2.tsx');
 assert.match(library,/if\(event.key==='Escape'\)setOpenedBeat\(null\)/);
 assert.match(library,/useProjectAuthorV2\(openedBeat\?\.owner_id,userId,viewerName\)/);
 assert.match(library,/function|const renderBeatActions=/);
 assert.equal([...library.matchAll(/<PlayerDockV2\b/g)].length,1);
 assert.equal([...library.matchAll(/<audio\b/g)].length,1);
 assert.match(library,/if\(!openedBeat\|\|current\)return;[\s\S]*?setCurrent\(track\)/);
 assert.match(library,/if\(preparedTrack\.current===queueTrackKeyV2\(current\)\)return;[\s\S]*?audio\.play\(\)/);
});

test('the open beat shares the current track cover source; the dock uses its disc palette',()=>{
 const coverUrl='blob:fixture';
 const record=nodes(render({...props,owner:true,coverUrl,activeRecord:true})).find(node=>node.type==='RecordCoverV2');
 assert.equal(record.props.src,coverUrl);
 assert.equal(record.props.active,true);
 const library=read('library-items-v2.tsx');
 assert.match(library,/openedIsCurrent=Boolean\(openedBeat&&current&&queueTrackKeyV2\(openedBeat\)===queueTrackKeyV2\(current\)\)/);
 assert.match(library,/coverUrl=\{openedIsCurrent\?coverUrl:openedCoverUrl\} activeRecord=\{openedIsCurrent\}/);
 assert.match(read('player-dock-v2.tsx'),/<RecordCoverV2 src=\{coverUrl\} active discColor=\{discColor\}\/>/);
 assert.match(read('library-items-v2.css'),/\.v2-record-art img\{[^}]*width:100%;height:100%;object-fit:cover;object-position:center\}/);
});

test('playback changes replace the open beat, while changes to the card alone never select a track',()=>{
 const library=read('library-items-v2.tsx');
 const start=library.indexOf(' const currentTrackKey='),end=library.indexOf(' const openedIsCurrent=',start);
 const {code}=transformSync(library.slice(start,end),{loader:'tsx'});
 const update=new Function('current','openedBeat','useRef','useLayoutEffect','queueTrackKeyV2','setOpenedBeat','setActionError',
  'detailOrigin','openRequest','detailRequest','setDetailPending','setDetailError',code);
 const current={owner_id:2,id:'playing'},manual={owner_id:3,id:'inspecting'},next={owner_id:4,id:'next'};
 const previousKey={current:queueTrackKeyV2(current)},updates=[];
 let aborted=0;
 const run=(selection,detail)=>update(selection,detail,()=>previousKey,callback=>callback(),queueTrackKeyV2,beat=>updates.push(beat),
  ()=>{},'profile',{kind:'beat'},{current:{abort(){aborted++;}}},()=>{},()=>{});
 run(current,manual);
 assert.deepEqual(updates,[]);
 run(next,manual);
 assert.deepEqual(updates,[next]);
 assert.equal(aborted,1);
 run(current,null);
 assert.deepEqual(updates,[next]);
 assert.match(source,/coverNode\.current\?\.animate\(\[\{opacity:\.35,transform:'translateX\(18px\) rotate\(-6deg\) scale\(\.94\)'\},\{opacity:1,transform:'none'\}\],\{duration:240,easing:'cubic-bezier\(\.22,1,\.36,1\)'\}\)/);
 assert.match(source,/prefers-reduced-motion: reduce/);
});
