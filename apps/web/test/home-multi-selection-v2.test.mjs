import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');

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


