import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const profile=read('public-profile-v2.tsx');
const follows=read('use-profile-follows-v2.ts');
const workspace=read('workspace-v1.tsx');
const workspaceCss=read('workspace-v1.css');
const profileCss=read('public-profile-v2.css');
const menu=read('project-context-menu-v2.tsx');
const copyIcon=read('copy-link-icon-v2.tsx');
const library=read('library-items-v2.tsx');

test('profile and all desktop workspaces use the approved shared HeaderV2 placement',()=>{
 assert.match(workspace,/<HeaderV2 view=\{view\} user=\{account\}/);
 assert.match(workspace,/\{view==='profile'\?null:<header className="onece-workspace-header"/);
 assert.match(profile,/<header className="onece-workspace-header onece-profile-navbar"/);
 assert.match(profile,/<div className="onece-workspace-brand onece-profile-header-brand">/);
 // Profile navigation intentionally has no 1CE logo; the shared header keeps it.
 assert.doesNotMatch(profile,/onece-workspace-logo-home|1ce-logo\.png/);
 assert.match(workspace,/onece-workspace-back/);
 assert.match(profile,/<div className="onece-workspace-actions onece-profile-nav-actions">/);
 for(const cls of ['onece-profile-nav-back','onece-profile-nav-edit','onece-profile-nav-follow','onece-profile-nav-copy']){
  assert.match(profile,new RegExp('className="library-settings '+cls+'"'),cls);
 }
 assert.match(workspace,/height: calc\(80px \+ env\(safe-area-inset-top\)\)/);
 assert.match(workspace,/max\(64px, env\(safe-area-inset-right\)\)/);
 assert.match(workspace,/max\(64px, env\(safe-area-inset-left\)\)/);
 assert.match(workspace,/height: calc\(76px \+ env\(safe-area-inset-top\)\)/);
 assert.match(workspace,/max\(16px, env\(safe-area-inset-right\)\)/);
 assert.match(workspace,/max\(16px, env\(safe-area-inset-left\)\)/);
 assert.match(workspace,/transform: translateY\(6px\)/);
 assert.match(workspace,/transform: translateY\(4px\)/);
 assert.match(workspaceCss,/:is\(\.onece-workspace-header, \.v2-pack-copy-link\) \.library-settings \{[^}]*width: 44px;[^}]*height: 44px;[^}]*background: #ffffff09;[^}]*color: var\(--1ce-n-aaa1b6\);/);
 // Approved desktop alignment is defined once in HeaderV2 (including the
 // profile header), with the old mobile breakpoint unchanged.
 assert.match(workspace,/@media \(min-width: 681px\) \{/);
 assert.match(workspace,/padding-left: max\(80px, env\(safe-area-inset-left\)\)/);
 assert.match(workspace,/padding-right: max\(80px, env\(safe-area-inset-right\)\)/);
 assert.match(workspace,/\.onece-workspace-brand, \.onece-workspace-actions \{ transform: translateY\(18px\); \}/);
 assert.match(workspace,/\.onece-workspace-actions \{ gap: 8px; \}/);
 assert.doesNotMatch(profileCss,/\.onece-workspace-header\.onece-profile-navbar\s*\{[^}]*padding/);
 assert.doesNotMatch(profileCss,/transform:translateY\(18px\)/);
 assert.doesNotMatch(profileCss,/max\(30px/);
 assert.doesNotMatch(profileCss,/background:#242328;color:#f5f3f7/);
 assert.match(profileCss,/\.onece-workspace-header\.onece-profile-navbar \.library-settings\.onece-profile-nav-follow/);
});

test('Back is aligned with right buttons, and Copy link is the exact icon from context menu',()=>{
 assert.match(profile,/<ChevronLeft size=\{20\}\/>/);
 assert.match(library,/<ChevronLeft size=\{20\}\/>/);
 assert.match(profile,/<Pencil size=\{22\}\/>/);
 assert.match(menu,/item\('Copy link',<CopyLinkIconV2 size=\{17\}\/>/);
 assert.match(copyIcon,/import \{Link\} from 'lucide-react'/);
 assert.match(copyIcon,/return <Link size=\{size\}\/>/);
 assert.match(profile,/aria-label="Copy profile link"/);
 assert.match(profile,/onece-profile-nav-copy[^]*?onece-profile-nav-edit/);
 assert.match(profile,/<CopyLinkIconV2 size=\{22\}\/><\/button>/);
 assert.match(library,/className="library-settings onece-profile-nav-copy" aria-label="Copy pack link".*?><CopyLinkIconV2 size=\{22\}\/><\/button>/);
 assert.match(library,/className="onece-profile-copy-status" role="status"/);
 assert.doesNotMatch(profile,/<Copy size=/);
 assert.match(profile,/className="onece-workspace-actions onece-profile-nav-actions"/);
 assert.match(profile,/className="onece-workspace-brand onece-profile-header-brand"/);
 assert.doesNotMatch(profile,/<Share2/);
});

test('Follow/Edit/Back/Copy behaviors remain intact; project player is untouched',()=>{
 assert.match(profile,/onClick=\{onBack\}/);
 assert.match(profile,/onClick=\{\(\)=>setEditorOpen\(true\)\}/);
 assert.match(profile,/onClick=\{\(\)=>void changeFollow\(\)\}/);
 assert.match(profile,/onClick=\{\(\)=>void copyProfileLink\(\)\}/);
 assert.match(follows,/setProfileFollowV2\(resolvedTargetId,followData\.viewerFollows\)/);
 assert.match(profile,/navigator\.clipboard\.writeText\(url\)/);
 assert.match(workspace,/onIdentityUpdated=\{updated=>\{/);
 assert.match(workspace,/setAccount\(updated\)/);
 assert.match(workspace,/onBack=\{\(\)=>\{const index=window\.history\.state\?\.idx/);
 assert.match(workspace,/<LibraryItemsV2 active=\{view==='library'\}/);
 assert.match(workspace,/onPlaybackChange=\{setPlayback\}/);
});
