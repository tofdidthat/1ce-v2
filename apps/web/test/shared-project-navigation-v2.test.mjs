import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sharedProjectDestinationV2,parseProjectDeepLinkV2,rememberSharedReturnV2,consumeSharedReturnV2} from '../src/shared-project-navigation-v2.ts';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const id='eae8d6c1-88b3-4c84-a605-b56e2982bd0a',token='A'.repeat(43);
test('server-confirmed share resolves to the original owner and pack, with no share token in destination',()=>{
 const destination=sharedProjectDestinationV2({ok:true,owner_id:42,kind:'pack',id});
 assert.equal(destination,'/u/42?project=pack%3A'+id);
 assert.deepEqual(parseProjectDeepLinkV2('42',destination.slice(destination.indexOf('?'))),{ownerId:42,kind:'pack',id});
 assert.equal(sharedProjectDestinationV2({ok:false,owner_id:42,kind:'pack',id}),null);
 assert.equal(sharedProjectDestinationV2({ok:true,owner_id:'//other',kind:'pack',id}),null);
 assert.equal(parseProjectDeepLinkV2('42','?project=pack:'+id+'&project=beat:'+id),null);
 assert.equal(parseProjectDeepLinkV2('42','?project=pack:bad'),null);
 assert.equal(parseProjectDeepLinkV2('other','?project=pack:'+id),null);
});
test('login return is restricted to one valid share token, expires, and is consumed',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 assert.equal(rememberSharedReturnV2('//evil.example',storage,0),false);
 assert.equal(rememberSharedReturnV2(token,storage,0),true);
 assert.equal(consumeSharedReturnV2(storage,1),'/shared/'+token);
 assert.equal(consumeSharedReturnV2(storage,1),'/app/library');
 rememberSharedReturnV2(token,storage,0);assert.equal(consumeSharedReturnV2(storage,31*60_000),'/app/library');
});
test('redeem and direct opening reuse server authorization; no intermediate save screen or automatic save',()=>{
 const main=read('main.tsx'),login=read('login.tsx'),workspace=read('workspace-v1.tsx'),library=read('library-items-v2.tsx');
 assert.match(main,/response.status===401/);
 assert.match(main,/sharedProjectDestinationV2\(data\)/);
 assert.match(main,/<Navigate to=\{current.destination\} replace\/>/);
 assert.doesNotMatch(main,/Access granted|Save to Home|setProjectSavedV2/);
 assert.equal((login.match(/navigate\(consumeSharedReturnV2\(\),\{replace:true\}\)/g)||[]).length,3);
 assert.match(workspace,/parseProjectDeepLinkV2\(profileId,location.search\)/);
 assert.match(library,/fetchPlayableProjectV2\(ownerId,kind,id,controller.signal\)/);
 assert.match(library,/toggleSaved\(openedPack.owner_id,'pack',openedPack.id\)/);
});
