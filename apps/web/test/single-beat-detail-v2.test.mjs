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


