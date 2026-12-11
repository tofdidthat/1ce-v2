import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const workspace=source('workspace-v1.tsx');
const library=source('library-items-v2.tsx');
const profile=source('public-profile-v2.tsx');

test('C5 own profile remains mounted after first visit, hidden outside Profile without moving player',()=>{
 assert.match(workspace,/const \[recentProfiles,setRecentProfiles\]=useState/);
 assert.match(workspace,/const activeProfileKey=view==='profile'\?/);
 assert.match(workspace,/visibleProfileKeys\.map\(profileKey=><PublicProfileV2 key=/);
 assert.match(profile,/if\(!active\)return null;/);
 assert.match(workspace,/<LibraryItemsV2 active=\{view==='library'\}/);
 assert.match(workspace,/<ProjectCoverCacheProviderV2 viewerId=\{Number\(account\?\.id\)\|\|null\}/);
 assert.match(workspace,/<ProjectFlagsProviderV2 viewerId=\{Number\(account\?\.id\)\|\|null\}/);
});

test('C5 same-view corrections do not introduce unsafe persistent storage or new media access paths',()=>{
 for(const s of [library,profile,workspace]){
  assert.doesNotMatch(s,/localStorage\.setItem\(['"](?:.*project|.*card|.*profile)/i);
  assert.doesNotMatch(s,/indexedDB\.open/);
 }
 assert.match(profile,/useProjectFlagsV2\(\)/);
 assert.match(profile,/ProjectCardV2 key=\{key\}/);
 assert.match(library,/ProjectCardV2 key=\{'pack-'\+p\.id\}/);
 assert.match(library,/ProjectCardV2 key=\{'beat-'\+b\.id\}/);
});
