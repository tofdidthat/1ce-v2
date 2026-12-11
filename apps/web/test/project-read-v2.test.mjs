import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeLibraryProjectsV2,normalizePackTracksV2,normalizeProfileProjectsV2,sameProjectV2} from '../src/project-read-v2.ts';

const source=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const libraryApi=source('library-home-api-v2.ts');
const profile=source('public-profile-v2.tsx');
const flags=source('project-flags-v2.tsx');
const menu=source('project-context-menu-v2.tsx');


test('pack tracks preserve server member order and use original cover first, pack cover only as fallback',()=>{
 const pack={owner_id:8,cover_file_id:44};
 const tracks=normalizePackTracksV2({beats:[
  {id:'member-3',title:'Last',audio_file_id:3,cover_file_id:null},
  {id:'member-1',title:'First',audio_file_id:1,cover_file_id:33},
  {id:'member-2',title:'Middle',audio_file_id:2,cover_file_id:null}
 ]},pack);
 assert.deepEqual(tracks.map(t=>t.id),['member-3','member-1','member-2']);
 assert.deepEqual(tracks.map(t=>t.cover_file_id),[44,33,44]);
 assert.ok(tracks.every(t=>t.owner_id===8&&t.ownerId===8));
 assert.equal(tracks[0].stems_file_id,null);
 assert.deepEqual(normalizePackTracksV2({beats:null},pack),[]);
});

test('profile Catalog and Saves normalize per original owner, not viewing account',()=>{
 const data=normalizeProfileProjectsV2({
  catalog:[{id:'a',kind:'beat',owner_id:9,title:'A',cover_file_id:null},
   {id:'pack-a',kind:'pack',owner_id:9,title:'P',track_count:3,cover_file_id:42}],
  saves:[{id:'a',kind:'beat',owner_id:9,title:'A',cover_file_id:null},
   {id:'a',kind:'beat',owner_id:18,title:'Other owner',cover_file_id:100},
   {id:'bogus',kind:'video',owner_id:9,title:'Unknown'},
   {id:'missing-owner',kind:'beat',title:'Missing owner'}]
 });
 assert.equal(data.catalog.length,2);
 assert.equal(data.saves.length,2);
 assert.equal(data.catalog[0].track_count,null);
 assert.equal(data.catalog[1].track_count,3);
 assert.equal(data.saves[1].ownerId,18);
 assert.equal(data.saves[1].projectId,'a');
 assert.ok(!sameProjectV2(data.saves[0],data.saves[1]));
 assert.ok(sameProjectV2(data.catalog[0],data.saves[0]));
 assert.deepEqual(normalizeProfileProjectsV2(null),{catalog:[],saves:[]});
});


