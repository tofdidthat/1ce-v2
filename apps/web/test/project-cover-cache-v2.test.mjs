import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ProjectCoverCacheV2} from '../src/project-cover-cache-v2.ts';

const image=(bytes=4,type='image/png')=>new Blob([new Uint8Array(bytes)],{type});
test('late invalidated request and old lease cannot remove the replacement cover',async()=>{
 const pending=[];let urls=0;
 const cache=new ProjectCoverCacheV2((_owner,_file,signal)=>new Promise(resolve=>pending.push({resolve,signal})),{
  makeUrl:()=>`blob:new-${++urls}`,revokeUrl:()=>{}
 });
 const old=cache.acquire(1,9);
 cache.invalidateOwner(1);
 const fresh=cache.acquire(1,9);
 assert.equal(pending.length,2);
 assert.equal(pending[0].signal.aborted,true);
 pending[1].resolve(image());assert.equal(await fresh.ready,'blob:new-1');
 pending[0].resolve(image());assert.equal(await old.ready,null);
 old.release();assert.equal(cache.peek(1,9),'blob:new-1');
 fresh.release();cache.clear();
});

test('cold/warm baseline: 24 covers, duplicate consumers, owner invalidation and viewer clear',async()=>{
 let calls=0;
 const cache=new ProjectCoverCacheV2(async()=>{calls++;return image()},{makeUrl:()=>`blob:${calls}`,revokeUrl:()=>{}});
 const batch=()=>Array.from({length:24},(_,i)=>cache.acquire(i<12?1:2,i+1));
 const cold=batch(),duplicates=batch();
 await Promise.all([...cold,...duplicates].map(lease=>lease.ready));
 assert.equal(calls,24); // 48 consumers, 24 authorized loads
 [...cold,...duplicates].forEach(lease=>lease.release());
 const warm=batch();await Promise.all(warm.map(lease=>lease.ready));
 assert.equal(calls,24);warm.forEach(lease=>lease.release());
 cache.invalidateOwner(1);
 const changed=batch();await Promise.all(changed.map(lease=>lease.ready));
 assert.equal(calls,36);changed.forEach(lease=>lease.release());
 cache.clear();
 const nextViewer=batch();await Promise.all(nextViewer.map(lease=>lease.ready));
 assert.equal(calls,60);nextViewer.forEach(lease=>lease.release());cache.clear();
});
function setup(loader,options={}){
 const revoked=[];
 let sequence=0;
 const cache=new ProjectCoverCacheV2(loader,{
  makeUrl:()=>`blob:cover-${++sequence}`,
  revokeUrl:url=>revoked.push(url),
  ...options
 });
 return {cache,revoked};
}

test('cards and player share one in-flight request and reuse the same URL on remount',async()=>{
 let calls=0,resolve;
 const pending=new Promise(done=>{resolve=done});
 const {cache,revoked}=setup(async()=>{calls++;return pending});
 const card=cache.acquire(2,17);
 const player=cache.acquire(2,17);
 assert.equal(calls,1);
 resolve(image());
 assert.equal(await card.ready,'blob:cover-1');
 assert.equal(await player.ready,'blob:cover-1');
 assert.equal(cache.peek(2,17),'blob:cover-1');
 card.release();player.release();
 const remounted=cache.acquire(2,17);
 assert.equal(remounted.url,'blob:cover-1');
 assert.equal(await remounted.ready,'blob:cover-1');
 assert.equal(calls,1);
 remounted.release();
 cache.clear();
 assert.deepEqual(revoked,['blob:cover-1']);
});

test('different original owners, cover IDs and viewer cache instances never share URLs',async()=>{
 let calls=0;
 const loader=async()=>{calls++;return image()};
 const a=setup(loader),b=setup(loader);
 const leases=[a.cache.acquire(1,4),a.cache.acquire(2,4),a.cache.acquire(1,5),b.cache.acquire(1,4)];
 await Promise.all(leases.map(x=>x.ready));
 assert.equal(calls,4);
 assert.equal(a.cache.peek(1,4),'blob:cover-1');
 assert.equal(a.cache.peek(2,4),'blob:cover-2');
 assert.equal(a.cache.peek(1,5),'blob:cover-3');
 assert.equal(b.cache.peek(1,4),'blob:cover-1'); // Separate URL registries in test; separate cache ownership.
 leases.forEach(x=>x.release());
 a.cache.clear();b.cache.clear();
 assert.equal(a.cache.peek(1,4),null);
 assert.equal(b.cache.peek(1,4),null);
});

test('unused covers expire and are revalidated without clearing currently mounted covers',async()=>{
 let clock=1000,calls=0;
 const {cache,revoked}=setup(async()=>{calls++;return image()}, {ttlMs:100,now:()=>clock});
 const held=cache.acquire(1,1);await held.ready;
 clock=1200;
 assert.equal(cache.peek(1,1),'blob:cover-1'); // Mounted image remains valid.
 held.release();
 assert.equal(cache.peek(1,1),null);
 assert.deepEqual(revoked,['blob:cover-1']);
 const again=cache.acquire(1,1);
 assert.equal(await again.ready,'blob:cover-2');
 assert.equal(calls,2);
 again.release();cache.clear();
});

test('default cache survives normal back navigation without refetching and still expires later',async()=>{
 let clock=0,calls=0;
 const {cache,revoked}=setup(async()=>{calls++;return image()},{now:()=>clock});
 const first=cache.acquire(7,9);
 assert.equal(await first.ready,'blob:cover-1');
 first.release();
 clock=25*60*1000;
 const revisit=cache.acquire(7,9);
 assert.equal(revisit.url,'blob:cover-1');
 assert.equal(await revisit.ready,'blob:cover-1');
 assert.equal(calls,1);
 revisit.release();
 clock=31*60*1000;
 assert.equal(cache.peek(7,9),null);
 assert.deepEqual(revoked,['blob:cover-1']);
 cache.clear();
});

test('LRU and byte budget evict only unused URLs and revoke them',async()=>{
 const {cache,revoked}=setup(async()=>image(4),{maxEntries:2,maxBytes:8});
 const first=cache.acquire(1,1);await first.ready;first.release();
 const second=cache.acquire(1,2);await second.ready;second.release();
 const third=cache.acquire(1,3);await third.ready;
 assert.equal(cache.peek(1,1),null);
 assert.equal(cache.peek(1,2),'blob:cover-2');
 assert.equal(cache.peek(1,3),'blob:cover-3');
 assert.ok(revoked.includes('blob:cover-1'));
 third.release();cache.clear();
});

test('failed and non-image responses are never cached and may retry',async()=>{
 let calls=0;
 const {cache}=setup(async()=>{
  calls++;
  if(calls===1)throw Error('403');
  if(calls===2)return image(2,'text/html');
  return image();
 });
 for(let i=0;i<2;i++){
  const lease=cache.acquire(1,2);
  assert.equal(await lease.ready,null);
  lease.release();
  assert.equal(cache.peek(1,2),null);
 }
 const recovered=cache.acquire(1,2);
 assert.equal(await recovered.ready,'blob:cover-1');
 assert.equal(calls,3);
 recovered.release();cache.clear();
});

test('viewer switch or workspace teardown aborts pending requests and prevents late URLs',async()=>{
 let resolve,signal;
 const pending=new Promise(done=>{resolve=done});
 const {cache,revoked}=setup(async(_owner,_file,s)=>{signal=s;return pending});
 const lease=cache.acquire(1,5);
 assert.equal(signal.aborted,false);
 cache.clear();
 assert.equal(signal.aborted,true);
 resolve(image());
 assert.equal(await lease.ready,null);
 assert.equal(cache.peek(1,5),null);
 assert.deepEqual(revoked,[]);
 lease.release();
});

test('an owner mutation invalidates only that account and refetches at once',async()=>{
 const calls=[];
 const {cache,revoked}=setup(async(owner,file)=>{calls.push(owner+':'+file);return image()});
 const mine=cache.acquire(1,10);assert.equal(await mine.ready,'blob:cover-1');mine.release();
 const other=cache.acquire(2,10);assert.equal(await other.ready,'blob:cover-2');other.release();
 cache.invalidateOwner(1);
 assert.equal(cache.peek(1,10),null);
 assert.deepEqual(revoked,['blob:cover-1']);
 // Another account shown on the same page keeps its authorized image.
 assert.equal(cache.peek(2,10),'blob:cover-2');
 const again=cache.acquire(1,10);
 assert.equal(await again.ready,'blob:cover-3');
 assert.equal(calls.filter(call=>call==='1:10').length,2);
 again.release();cache.clear();
});

test('a cover still displayed is marked stale and refetched after its lease ends',async()=>{
 const {cache,revoked}=setup(async()=>image());
 const held=cache.acquire(1,4);
 assert.equal(await held.ready,'blob:cover-1');
 cache.invalidateOwner(1);
 // No stale bytes are rendered as soon as the mutation is known.
 assert.equal(cache.peek(1,4),null);
 held.release();
 assert.deepEqual(revoked,['blob:cover-1']);
 const fresh=cache.acquire(1,4);
 assert.equal(await fresh.ready,'blob:cover-2');
 fresh.release();cache.clear();
});

test('invalidating during a pending cover fetch aborts it instead of caching old bytes',async()=>{
 let resolve,signal;
 const pending=new Promise(done=>{resolve=done});
 const {cache,revoked}=setup(async(_owner,_file,s)=>{signal=s;return pending});
 const lease=cache.acquire(1,6);
 cache.invalidateOwner(1);
 assert.equal(signal.aborted,true);
 resolve(image());
 assert.equal(await lease.ready,null);
 assert.equal(cache.peek(1,6),null);
 assert.deepEqual(revoked,[]);
 lease.release();
});

test('shared provider covers Library, Catalog, Saves and player; no persistent storage or audio changes',()=>{
 const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
 const cover=read('project-cover-v2.tsx');
 const workspace=read('workspace-v1.tsx');
 const library=read('library-items-v2.tsx');
 const card=read('project-card-v2.tsx');
 const cache=read('project-cover-cache-v2.ts');
 assert.match(workspace,/<ProjectCoverCacheProviderV2 viewerId=\{Number\(account\?\.id\)\|\|null\}>/);
 assert.match(cover,/loader=loadAuthorizedCover/);
 assert.match(cover,/const cache=useMemo\(\(\)=>new ProjectCoverCacheV2\(loader\),\[viewerId,loader\]\)/);
 assert.match(cover,/loaded\?\.cache===cache&&loaded.key===key&&cached/);
 assert.match(cover,/subscribeV2DataChanges\(\['library','publications'\],change=>\{/);
 assert.match(cover,/invalidateOwner\(change.actorId\)/);
 assert.match(cover,/credentials:'include',cache:'no-store'/);
 assert.match(cover,/setRevision\(value=>value\+1\)/);
 assert.match(cache,/invalidateOwner\(ownerId:number\)/);
 assert.match(card,/<ProjectCoverV2/);
 assert.match(library,/useProjectCoverUrlV2\(current\?\.owner_id/);
 assert.doesNotMatch(library,/setCoverLoadedId|setCoverUrl|URL.createObjectURL/);
 assert.doesNotMatch(cache,/localStorage|indexedDB|caches\.open/);
 assert.match(library,/audioRef\.current/);
});
