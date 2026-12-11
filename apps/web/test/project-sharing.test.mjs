import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const profile=file('public-profile-v2.tsx');
const menu=file('project-context-menu-v2.tsx');
const card=file('project-card-v2.tsx');
const cover=file('project-cover-v2.tsx');
const requests=file('project-requests-v2.ts');
const flags=file('project-flags-v2.tsx');
const workspace=file('workspace-v1.tsx');


test('Add to places the folder icon before the label and the chevron after it',()=>{
 assert.match(menu,/\{icon\}<span>\{label\}<\/span>\{trailingIcon\}/);
 assert.match(menu,/item\('Add to\.\.\.',<FolderPlus size=\{17\}\/>.*<ChevronRight className="v2-context-chevron" size=\{15\}\/>\)/);
 assert.doesNotMatch(menu,/<><FolderPlus size=\{17\}\/><ChevronRight/);
});
