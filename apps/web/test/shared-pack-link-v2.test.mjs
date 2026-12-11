import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseSharedPlayableProjectV2} from '../src/playable-manifest-v2.ts';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const id='eae8d6c1-88b3-4c84-a605-b56e2982bd0a';
const trackId='bbf80bde-7b6a-4b18-8b1f-4e52eb98f776';

test('shared pack manifest validates its own canonical identity and never exposes stems',()=>{
 const parsed=parseSharedPlayableProjectV2({project:{owner_id:42,kind:'pack',id,title:'Shared pack',cover_file_id:9,
  tracks:[{id:trackId,owner_id:42,title:'Beat',audio_file_id:11,cover_file_id:null,stems_file_id:99}]}});
 assert.equal(parsed.owner_id,42);
 assert.equal(parsed.id,id);
 assert.deepEqual(parsed.tracks.map(t=>t.audio_file_id),[11]);
 assert.equal(parsed.tracks[0].stems_file_id,null);
 assert.throws(()=>parseSharedPlayableProjectV2({project:{owner_id:42,kind:'pack',id:'not-a-uuid',title:'x',tracks:[]}}));
 assert.throws(()=>parseSharedPlayableProjectV2({project:{owner_id:42,kind:'beat',id,title:'x',tracks:[]}}));
});

test('owned pack Copy Link keeps minting a revocable token link, not a profile URL',()=>{
 const library=read('library-items-v2.tsx');
 assert.match(library,/if\(pack\.owner_id===userId\)\{[\s\S]*copyProjectLink\('pack',pack\.id/);
 assert.match(read('project-requests-v2.ts'),/\/shared\/'\+result\.token/);
 assert.match(library,/createProjectShareLinkV2\(kind,id\)/);
});
