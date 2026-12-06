import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const player=read('library-items-v2.tsx');
const dock=read('player-dock-v2.tsx');
const waveform=read('player-waveform-v2.ts');
const css=read('library-items-v2.css');
const shellCss=read('workspace-v1.css');

test('player matches the reference capsule proportions, not a longer waveform',()=>{
 assert.match(css,/width: min\(860px, calc\(100% - 32px\)\)/);
 assert.match(css,/grid-template-columns: 42px minmax\(110px, 145px\) minmax\(150px, 190px\) auto auto/);
 assert.match(css,/\.onece-player-wave \{[^}]*max-width: 190px/);
 assert.match(css,/\.onece-player-transport,\.onece-player-options \{ display: flex; align-items: center; gap: 6px; \}/);
 assert.match(css,/\.v2-active-player \.onece-player-controls \.onece-player-icon\{\s*width:40px;height:40px/);
 assert.doesNotMatch(shellCss,/\.onece-player-dock\s*\{/);
 assert.doesNotMatch(shellCss,/\.onece-global-player\s*\{/);
});
test('transport and auxiliary buttons are grouped without changing their order/actions',()=>{
 const start=dock.indexOf('<div className="onece-player-controls">');
 const end=dock.indexOf('  {playerError&&<p className="onece-player-error"',start);
 assert.ok(start>=0&&end>start);
 const controls=dock.slice(start,end);
 assert.match(controls,/className="onece-player-transport" role="group" aria-label="Transport controls"/);
 assert.match(controls,/className="onece-player-options" role="group" aria-label="Playback options"/);
 const labels=['title="Previous"',"title={playing?'Pause':'Play'}",'title="Next"','title="Shuffle"', "title={'Repeat: '+repeat}",'title="Playback queue"','title="Volume"'];
 const locations=labels.map(x=>controls.indexOf(x));
 assert.ok(locations.every(x=>x>=0),'all seven original buttons must remain');
 assert.deepEqual(locations,[...locations].sort((a,b)=>a-b),'reference order must stay unchanged');
 for(const callback of ['onClick={previous}','onClick={toggle}','onClick={next}','onClick={()=>setShuffle(v=>!v)}',"onClick={()=>setPopup(v=>v==='queue'?null:'queue')}","onClick={()=>setPopup(v=>v==='volume'?null:'volume')}"])
  assert.ok(controls.includes(callback),callback);
 assert.match(controls,/onClick=\{\(\)=>setRepeat\(/);
});
test('player remains one accessible portal with responsive waveform and upward vertical volume',()=>{
 assert.match(player,/\(openedBeat\|\|current\)&&createPortal\(<div ref=\{playerSurfaces\}>[\s\S]*?current&&<div className="onece-player-dock/);
 assert.match(player,/current&&createPortal\(<audio ref=\{audioRef\}/);
 assert.match(dock,/aria-label="Playback position"/);
 assert.equal((player.match(/aria-label="Playback position"/g)||[]).length,0);
 assert.match(dock,/upcomingQueueV2\(queue,current\)/);
 assert.match(css,/@media\(max-width:760px\)/);
 assert.match(css,/\.onece-player-wave \{ grid-column: 1 \/ -1; grid-row: 2; height: 28px; max-width: none; \}/);
 assert.match(css,/@media\(max-width:390px\)/);
 assert.match(css,/\.onece-player-volume \.v2-volume-popup\{/);
 assert.match(css,/writing-mode:vertical-lr/);
 assert.match(css,/bottom:calc\(100% \+ 6px\);right:-5px;width:46px/);
 assert.match(css,/padding:14px 6px;gap:0;border-radius:23px/);
 assert.doesNotMatch(css,/bottom:-6px;right:-5px;width:46px/);
 assert.match(css,/\.v2-volume-track\{height:126px/);
 assert.match(css,/height:120px;width:18px;margin:0;padding:0;border:0;border-radius:0/);
 // The active single speaker icon still owns the volume toggle.
 assert.match(dock,/onClick=\{\(\)=>setPopup\(v=>v==='volume'\?null:'volume'\)\}/);
 assert.match(css,/\.onece-player-volume > \.onece-player-icon \{ position: relative; z-index: 2; \}/);
 assert.match(css,/bottom: max\(32px, env\(safe-area-inset-bottom\)\)/);
 assert.doesNotMatch(css,/bottom:calc\(100% \+ 2px\)/);
 assert.match(css,/var\(--1ce-accent\)/);
});

test('one persistent audio owner delegates only dock rendering and owner-scoped waveform data',()=>{
 assert.match(player,/<PlayerDockV2 current=\{current\} coverUrl=\{coverUrl\} discColor=\{dockDiscColor\} waveBars=\{waveBars\}/);
 assert.equal((player.match(/createPortal\(<audio ref=\{audioRef\}/g)||[]).length,1);
 assert.doesNotMatch(dock,/<audio\b|new Audio\(|useState\(|useEffect\(|createPortal\(/);
 assert.match(waveform,/\/api\/public\/waveform\//);
 assert.doesNotMatch(waveform,/AudioContext|decodeAudioData|arrayBuffer\(/);
 assert.match(player,/useWaveform\(current\?\.audio_file_id/);
 assert.match(player,/loadWaveform\(b.audio_file_id,userId\)/);
});

test('records rotate at the measured pace and waveforms animate for the current track',()=>{
 assert.match(player,/const recordTurnSeconds=75/);
 assert.match(player,/audio\.currentTime%recordTurnSeconds/);
 assert.match(dock,/<DockWaveformV2 key=\{viewerId\?\?'anonymous'\} trackKey=\{queueTrackKeyV2\(current\)\+':'\+current\.audio_file_id\}/);
 assert.match(css,/@keyframes v2-wave-enter\{from\{clip-path:inset\(0 100% 0 0\)\}to\{clip-path:inset\(0\)\}\}/);
 assert.match(css,/\.v2-track-following-pointer\{[^}]*opacity:\.82/);
 const tracks=read('pack-track-list-v2.tsx');
 assert.match(tracks,/active&&playing\s*\?<span className="v2-track-mini-wave" aria-hidden="true">/);
 assert.match(css,/v2-track-mini-wave 760ms ease-in-out infinite alternate/);
});


test('T096 active Shuffle and Repeat are purple in the dock, including Repeat one',()=>{
 // Both buttons already receive state and aria-pressed. Keep behavior intact.
 assert.match(dock,/className=\{'onece-player-icon'\+\(shuffle\?' is-active':''\)\} title="Shuffle" aria-label="Shuffle" aria-pressed=\{shuffle\}/);
 assert.match(dock,/className=\{'onece-player-icon'\+\(repeat!=='off'\?' is-active':''\)\} title=\{'Repeat: '\+repeat\} aria-label="Repeat" aria-pressed=\{repeat!=='off'\}/);
 assert.match(dock,/repeat==='one'\?<Repeat1\/>:<Repeat\/>/);
 assert.match(dock,/setRepeat\(v=>v==='off'\?'all':v==='all'\?'one':'off'\)/);
 assert.match(css,/\.v2-active-player \.onece-player-controls \.onece-player-icon\{[\s\S]*?color:var\(--1ce-n-b7b1c1\);opacity:1/);
 const pressedSelector='.v2-active-player .onece-player-controls .onece-player-options .onece-player-icon[aria-pressed="true"]';
 assert.ok(css.includes(pressedSelector+'{\n color:var(--1ce-accent);\n}'));
 // The active override must follow the generic gray and hover-to-white rules.
 assert.ok(css.indexOf(pressedSelector)>css.indexOf('.v2-active-player .onece-player-controls .onece-player-icon:hover:not(:disabled)'));
 assert.doesNotMatch(css,/\.v2-active-player \.onece-player-controls \.onece-player-options \.onece-player-icon\[aria-pressed="false"\]\{/);
});
