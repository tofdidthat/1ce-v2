import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
const workspace=read('workspace-v1.tsx');
const bell=read('notifications-bell-v2.tsx');
const bellCss=read('notifications-bell-v2.css');
const library=read('library-items-v2.tsx');
const versions=read('beat-versions-v2.tsx');

test('signed-in header shows a notifications bell that reads real share activity',()=>{
 assert.match(workspace,/<NotificationsBellV2 userId=\{user\?\.id\}/);
 assert.match(bell,/fetch\(api\+'\/api\/notifications'/);
 assert.match(bell,/fetch\(api\+'\/api\/notifications\/seen'/);
 assert.match(bell,/if\(!userId\)return null/);
 assert.match(bell,/subscribeV2DataChanges\(\['shares','library'\]/);
 assert.match(bellCss,/\.v2-notifications-badge/);
});

test('mobile bottom navigation mirrors the desktop destinations',()=>{
 assert.match(workspace,/<MobileTabBarV2 view=\{view\} onNavigate=\{onNavigate\}\/>/);
 for(const view of ['library','discover','upload','profile','account']){
  assert.match(workspace,new RegExp("id:'"+view+"'"),view);
 }
 assert.match(workspace,/_--mobile|v2-mobile-tabbar/);
 assert.match(workspace,/@media \(max-width: 600px\)/);
 assert.match(workspace,/env\(safe-area-inset-bottom\)/);
});

test('Home folders filter the grid and can be managed from the strip',()=>{
 assert.match(library,/v2-folder-strip/);
 assert.match(library,/activeFolder/);
 assert.match(library,/shownPacks/);
 assert.match(library,/shownBeats/);
 assert.match(library,/\/api\/library\/folders/);
 assert.match(library,/<FolderPickerV2/);
 assert.match(library,/removeFromFolder/);
});

test('beat versions window switches versions without changing the shared link',()=>{
 assert.match(versions,/\/api\/library\/beats\/'\+beat\.id\+'\/versions'/);
 assert.match(versions,/version\.version\+'\/activate'/);
 assert.match(versions,/files\/init/);
 assert.match(versions,/Upload new version/);
});
