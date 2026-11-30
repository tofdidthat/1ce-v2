import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8');
const dock=read('player-dock-v2.tsx'),library=read('library-items-v2.tsx'),menu=read('project-context-menu-v2.tsx');
test('dock artwork, metadata and waveform all open the current beat menu without changing seek or transport',()=>{
 for(const cls of ['onece-player-cover','onece-player-meta','onece-player-wave'])assert.match(dock,new RegExp('className="'+cls+'"[^>]*onContextMenu=\\{onBeatMenu\\}'));
 assert.match(dock,/audioRef.current.currentTime=Number\(e.target.value\)/);
 assert.match(dock,/onClick=\{toggle\}/);
 assert.match(library,/onBeatMenu=\{openDockBeatMenu\}/);
 assert.match(library,/const track=currentRef.current/);
 assert.match(library,/visibleData.beats.find\(b=>queueTrackKeyV2\(b\)===key\)/);
 assert.match(library,/showBeatMenu\(event,beat,packId,true\)/);
 assert.match(library,/owner=\{beat.owner_id===userId\}/);
 assert.match(library,/if\(beat.owner_id!==userId\)return/);
});
test('dock menu shares normal actions and is not clipped or stale after a track change',()=>{
 assert.match(library,/queueTrackKeyV2\(previous.beat\)!==currentTrackKey\?null:previous/);
 assert.match(library,/createPortal\(renderBeatActions\(contextBeat.beat,contextBeat\),document.body\)/);
 assert.match(library,/preferAbove=\{position.fromDock\}/);
 assert.match(menu,/y-bounds.height-6/);
 assert.match(menu,/maxHeight:'calc\(100dvh - 16px\)'/);
 assert.match(library,/actionDialog&&createPortal\(<ProjectActionDialogV2/);
});
