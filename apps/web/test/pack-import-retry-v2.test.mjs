import test from 'node:test';
import assert from 'node:assert/strict';
import {importPackTrackV2} from '../src/pack-import-tracks-v2.ts';

const file=(name)=>new File(['fixture'],name);
const track=(id,title,stems=null)=>({audio_file_id:id,title,stems_file_id:stems});

test('retries only the failed track and keeps its selected ZIP in the same pack',async()=>{
 const first={audio:file('First.wav')};
 const second={audio:file('Second.wav'),stems:file('Second.zip')};
 const stored=[];
 const uploads=[];
 const attachments=[];
 let failZip=true;
 const io={
  signal:new AbortController().signal,
  async upload(selected,kind){
   uploads.push(selected);
   if(kind==='stems'&&failZip)throw Error('Storage unavailable');
   return kind==='stems'?80:selected===first.audio?21:22;
  },
  async attach(audio,stems){
   attachments.push([audio,stems]);
   stored.push(track(audio,audio===21?'First':'Second',stems));
   if(audio===22)throw Error('Response lost after commit');
   return 1;
  },
  async read(){return [...stored];}
 };
 const {tracks}=await importPackTrackV2(first,[],io);
 await assert.rejects(importPackTrackV2(second,tracks,io),/Storage unavailable/);
 assert.deepEqual(stored,[track(21,'First')]);
 failZip=false;
 const result=await importPackTrackV2(second,tracks,io);
 assert.deepEqual(result.tracks,[track(21,'First'),track(22,'Second',80)]);
 assert.deepEqual(uploads,[first.audio,second.audio,second.stems,second.stems]);
 assert.deepEqual(attachments,[[21,null],[22,80]]);
 assert.equal(result.notice,undefined);
});

test('reports duplicate audio and keeps the existing association and stems',async()=>{
 const entry={audio:file('Duplicate.wav'),stems:file('Alternate.zip')};
 const tracks=[track(21,'First',80)];
 const result=await importPackTrackV2(entry,tracks,{
  signal:new AbortController().signal,
  async upload(selected,kind){assert.equal(kind,'audio');assert.equal(selected,entry.audio);return 21;},
  async attach(){assert.fail('duplicate audio should not be attached again');},
  async read(){assert.fail('the pack already contains the verified audio');}
 });
 assert.equal(result.tracks,tracks);
 assert.match(result.notice,/same audio as First\. Kept one beat/);
 assert.match(result.notice,/ZIP was not attached/);
});

test('an uncertain attachment can be repeated when the read is also unavailable',async()=>{
 const entry={audio:file('Track.wav'),stems:file('Track.zip')};
 const stored=[];
 let unavailable=true;
 const io={
  signal:new AbortController().signal,
  async upload(_,kind){return kind==='audio'?21:80;},
  async attach(audio,stems){
   if(stored.length)return 0;
   stored.push(track(audio,'Track',stems));
   throw Error('Response lost after commit');
  },
  async read(){if(unavailable)throw Error('Read unavailable');return [...stored];}
 };
 await assert.rejects(importPackTrackV2(entry,[],io),/Response lost/);
 unavailable=false;
 const result=await importPackTrackV2(entry,[],io);
 assert.deepEqual(result.tracks,[track(21,'Track',80)]);
 assert.equal(result.notice,undefined);
});
