import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const source=read('single-beat-detail-v2.tsx');
const icons=source.match(/import \{([^}]+)\} from 'lucide-react'/)[1].split(',');
const code=transformSync(source.replace(/^import .*;\r?\n/gm,'').replace('export default function','function'),{loader:'tsx'}).code;
const React={createElement:(type,props,...children)=>({type,props,children}),useRef:current=>({current}),useLayoutEffect(){}};
const queueTrackKeyV2=beat=>beat.owner_id+':'+beat.id;
const render=new Function('React',...icons,'CopyLinkIconV2','RecordCoverV2','queueTrackKeyV2',code+';return SingleBeatDetailV2;')(React,...icons,'CopyLinkIconV2','RecordCoverV2',queueTrackKeyV2);
function nodes(tree){
 if(Array.isArray(tree))return tree.flatMap(nodes);
 return tree&&typeof tree==='object'?[tree,...nodes(tree.children)]:[];
}
const props={
 beat:{id:'fixture',owner_id:1,title:'Fixture Beat'},published:false,saved:false,coverUrl:'',activeRecord:false,error:'',
 onClose(){},onPublish(){},onSave(){},onShare(){},onQueue(){},onDownload(){},onEdit(){},
};
const row=tree=>nodes(nodes(tree).find(node=>node.props?.className==='v2-single-beat-actions')).filter(node=>node.type==='button');

test('visitor sees five icon actions in order, with no owner edit controls',()=>{
 const tree=render({...props,owner:false,onEdit:()=>assert.fail('visitor edit')});
 const buttons=row(tree);
 assert.deepEqual(buttons.map(b=>b.props['aria-label']),['Buy','Save','Copy Link','Add to Queue','Download MP3']);
 assert.ok(buttons.every(b=>b.props.title===b.props['aria-label']&&b.children.length===1&&typeof b.children[0]==='object'));
 assert.equal(buttons[0].props.disabled,true);
 assert.ok(buttons.slice(1).every(button=>!button.props.disabled));
 assert.ok(!nodes(tree).some(node=>/v2-beat-(cover|title)-edit/.test(node.props?.className??'')));
});

test('owner edits the title and cover with native buttons and uses six separate icon actions',()=>{
 const edits=[];
 const tree=render({...props,owner:true,onEdit:action=>edits.push(action)});
 const buttons=row(tree);
 assert.deepEqual(buttons.map(b=>b.props['aria-label']),['Publish','Save','Copy Link','Add to Queue','Add To','Download']);
 const title=nodes(tree).find(node=>node.props?.className==='v2-beat-title-edit');
 const cover=nodes(tree).find(node=>node.props?.className==='v2-beat-cover-edit');
 assert.equal(title.type,'button');assert.equal(cover.type,'button');
 title.props.onClick();cover.props.onClick();buttons[4].props.onClick();
 assert.deepEqual(edits,['rename','cover','add']);
 assert.deepEqual(row(render({...props,owner:true,published:true,saved:true})).slice(0,2).map(b=>b.props['aria-label']),['Unpublish','Unsave']);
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
 assert.doesNotMatch(overlay,/backdrop-filter/);
 const library=read('library-items-v2.tsx');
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
