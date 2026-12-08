import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trimAudioV2} from '../src/audio-trim-v2.ts';

const src=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const ascii=(out,at,value)=>{for(let i=0;i<value.length;i++)out[at+i]=value.charCodeAt(i);};

// 24-bit stereo 48 kHz, with a LIST chunk before data; sample value = frame index.
function wav(seconds,{rate=48000,channels=2,bits=24}={}){
 const block=channels*bits/8,frames=Math.round(seconds*rate),list=12;
 const out=new Uint8Array(12+24+8+list+8+frames*block),view=new DataView(out.buffer);
 ascii(out,0,'RIFF');view.setUint32(4,out.length-8,true);ascii(out,8,'WAVE');
 ascii(out,12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);
 view.setUint32(24,rate,true);view.setUint32(28,rate*block,true);view.setUint16(32,block,true);view.setUint16(34,bits,true);
 ascii(out,36,'LIST');view.setUint32(40,list,true);
 const data=36+8+list;
 ascii(out,data,'data');view.setUint32(data+4,frames*block,true);
 for(let frame=0;frame<frames;frame++)view.setUint32(data+8+frame*block,frame,true);
 return out;
}

test('WAV trim keeps the exact format and the selected samples',()=>{
 const source=wav(3);
 const cut=trimAudioV2(source,0.5,2);
 assert.equal(cut.ext,'wav');assert.equal(cut.type,'audio/wav');
 const view=new DataView(cut.bytes.buffer);
 assert.equal(String.fromCharCode(...cut.bytes.subarray(0,4)),'RIFF');
 assert.equal(view.getUint32(4,true),cut.bytes.length-8);
 assert.deepEqual([...cut.bytes.subarray(12,36)],[...source.subarray(12,36)],'same fmt chunk: 48 kHz, 24-bit, stereo');
 assert.equal(String.fromCharCode(...cut.bytes.subarray(36,40)),'data');
 assert.equal(view.getUint32(40,true),1.5*48000*6);
 assert.equal(view.getUint32(44,true)&0xffffff,24000,'first kept frame is 0.5 s');
 assert.equal(cut.start,0.5);assert.equal(cut.end,2);
 assert.throws(()=>trimAudioV2(source,1,1.2),/half a second/);
});

// MPEG-1 Layer III, 128 kbps, 44.1 kHz, stereo: 417-byte frames of 1152 samples.
function mp3({frames=200,xing=true,id3=true,junk=0}={}){
 const frame=()=>{const f=new Uint8Array(417);f.set([0xff,0xfb,0x90,0x00]);return f;};
 const parts=[];
 if(id3){const tag=new Uint8Array(20);ascii(tag,0,'ID3');tag[3]=3;tag[9]=10;parts.push(tag);}
 if(xing){const f=frame();ascii(f,36,'Xing');new DataView(f.buffer).setUint32(40,7);parts.push(f);}
 for(let i=0;i<frames;i++){const f=frame();f[4]=i&255;f[5]=i>>8;parts.push(f);}
 if(junk)parts.push(new Uint8Array(junk));
 const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
 let at=0;for(const p of parts){out.set(p,at);at+=p.length;}
 return out;
}
const frameSeconds=1152/44100;

test('MP3 trim keeps whole frames, the ID3 tag, and a corrected Xing header',()=>{
 const cut=trimAudioV2(mp3(),1,3);
 assert.equal(cut.ext,'mp3');assert.equal(cut.type,'audio/mpeg');
 const tag=20,kept=(cut.bytes.length-tag-417)/417;
 assert.ok(Number.isInteger(kept));
 assert.equal(String.fromCharCode(...cut.bytes.subarray(0,3)),'ID3');
 const firstIndex=cut.bytes[tag+417+4]|(cut.bytes[tag+417+5]<<8);
 assert.equal(firstIndex,Math.floor(1/frameSeconds),'first kept frame covers 1 s');
 assert.ok(Math.abs(cut.start-firstIndex*frameSeconds)<1e-9);
 assert.ok(cut.end-cut.start>=2&&cut.end-cut.start<2+2*frameSeconds);
 const view=new DataView(cut.bytes.buffer);
 assert.equal(view.getUint32(tag+44),kept,'Xing frame count');
 assert.equal(view.getUint32(tag+48),417*(kept+1),'Xing byte count');
 const toc=[...cut.bytes.subarray(tag+52,tag+152)];
 assert.ok(toc.every((v,i)=>i===0||v>=toc[i-1]),'seek table is monotonic');
 const plain=trimAudioV2(mp3({xing:false,id3:false}),0,1);
 assert.equal(plain.bytes.length%417,0);
});

test('MP3 trim refuses files it cannot read to the end',()=>{
 assert.throws(()=>trimAudioV2(mp3({junk:8000}),0,1),/cannot be trimmed safely/);
 assert.throws(()=>trimAudioV2(new Uint8Array(1000),0,1),/Only MP3 or WAV/);
});

test('the waveform offers Trim, which replaces the original after a confirmation',()=>{
 const tools=src('beat-wave-tools-v2.tsx'),player=src('library-items-v2.tsx');
 assert.match(tools,/trimAudioV2\(bytes,region\.start,region\.end\)/);
 assert.match(tools,/'\/api\/library\/beats\/'\+beat\.id\+'\/trim'/);
 assert.match(tools,/Replace the original audio with only the selected part\?/);
 assert.match(tools,/onReplaced\(payload\.audioFileId\)/);
 assert.match(player,/onReplaced=\{audioFileId=>replaceTrackAudio\(current\.owner_id\?\?userId\?\?0,current\.id,audioFileId\)\}/);
});
