import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
test('dock reuses sleeve disc and spindle aperture without a second rotation or painted hole',()=>{
 const tokens=read('project-grid-tokens-v2.css'),record=read('record-cover-v2.tsx'),dock=read('player-dock-v2.tsx'),css=read('library-items-v2.css');
 assert.match(tokens,/mask-image:radial-gradient\(circle closest-side,transparent 0 11%,#000 12%\)/);
 assert.ok(record.includes('className="v2-pack-sleeve-vinyl"'));
 assert.ok(dock.includes('discColor={discColor}'));
 assert.ok(css.includes('.v2-record-cover.is-colored-disc::after{content:none}'));
 assert.ok(record.includes('if(discColor!==undefined)'));
});
test('pack palette follows source cover across playback and queue, including explicit coverless packs',()=>{
 const home=read('library-items-v2.tsx'),covers=read('project-cover-v2.tsx'),queue=read('playback-queue-v2.ts');
 assert.ok(queue.includes('queue_pack_cover_file_id?:number|null'));
 assert.ok(home.includes('useRecordDiscColorV2(activePackId?dockPackCoverUrl:coverUrl)'));
 assert.ok(home.includes('queue_pack_cover_file_id:packId?packCoverId:null'));
 assert.ok(home.includes('choose(beats[0],beats,p.id,project.cover_file_id)'));
 assert.ok(home.includes('choose(beat,openedTracks,openedPack.id,openedPack.cover_file_id)'));
 assert.ok(home.includes("queue_pack_cover_file_id:kind==='pack'?project.cover_file_id:null"));
 assert.ok(home.includes('queue_pack_cover_file_id:pack.cover_file_id'));
 assert.ok(home.includes('queue_pack_cover_file_id:change.coverFileId!'));
 assert.ok(covers.includes('color:dominantPackCoverColorV2(image)'));
 assert.ok(covers.includes('sample?.src===src?sample.color:null'));
});
