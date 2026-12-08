import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');

test('T144 share link guest sees the app pack detail and the bottom dock',()=>{
 const page=read('shared-pack-page-v2.tsx');
 assert.match(page,/className="library-pack-detail v2-pack-detail"/);
 assert.match(page,/className=\{'library-pack-cover beat-art-0 v2-pack-sleeve'/);
 assert.match(page,/<PackTrackListV2 tracks=\{tracks\}/);
 assert.match(page,/<div className="onece-player-dock v2-active-player"[^>]*>\s*<PlayerDockV2 /);
 assert.match(page,/beat-profile library-page onece-v2-library/);
 // Covers and waveforms come through the token routes, never the owner's.
 assert.match(page,/<ProjectCoverCacheProviderV2 viewerId=\{null\} loader=\{loader\}>/);
 assert.match(page,/sharedMediaUrlV2\(token,'cover',fileId\)/);
 assert.match(page,/useWaveformUrlV2\(current\?sharedWaveformUrlV2\(token,current\.audio_file_id\):null\)/);
 assert.doesNotMatch(page,/\/api\/public\/(audio|cover|waveform)\//);
 assert.doesNotMatch(page,/<audio[^>]*controls/,'no native audio controls');
 assert.match(read('shared-link-v2.ts'),/withShareKeyV2\(base\(token\)\+'\/waveform\/'\+fileId,token\)/);
});

test('T144 timed comments live in the dock only when the share page passes them',()=>{
 const dock=read('player-dock-v2.tsx'),library=read('library-items-v2.tsx');
 assert.match(dock,/comments\?:DockCommentsV2;/);
 assert.match(dock,/\{comments&&duration>0&&comments\.markers\.map/);
 assert.match(dock,/\{comments&&<button type="button" className=\{'onece-player-icon'/);
 assert.match(dock,/\{comments\?\.open&&<section className="onece-queue-popup onece-comments-popup"/);
 // The app's own dock does not pass comments, so it renders exactly as before.
 assert.doesNotMatch(library,/<PlayerDockV2[^>]*comments=/);
 const panel=read('shared-track-comments-v2.tsx');
 assert.match(panel,/postSharedCommentV2\(token,beatId,comment\)/);
 assert.match(panel,/className="onece-comment-form"/);
});
