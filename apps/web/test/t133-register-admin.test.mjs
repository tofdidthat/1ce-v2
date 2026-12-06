import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
const register=read('register-v2.tsx'),admin=read('admin-v2.tsx'),main=read('main.tsx');
const settings=read('account-settings-v2.tsx'),bell=read('notifications-bell-v2.tsx'),legal=read('legal.tsx');

test('T133 /register is the invite request form in the landing style',()=>{
 assert.match(main,/<Route path="\/register" element=\{<RegisterPageV2\/>\}\/>/);
 assert.match(register,/import '\.\/landing-v2\.css';/);
 assert.match(register,/api\+'\/api\/public\/beta-requests'/);
 for(const field of ['name','email','instagram','about','website'])assert.match(register,new RegExp(`JSON\\.stringify\\(\\{name,email,instagram,about,website\\}\\)`),field);
 assert.match(register,/maxLength=\{ABOUT_MAX\}/);assert.match(register,/const ABOUT_MAX=300;/);
 // Honeypot: off-screen, hidden from assistive tech and skipped by keyboard.
 assert.match(register,/className="rg-hp" aria-hidden="true"><label>Website<input name="website" tabIndex=\{-1\}/);
 // One confirmation for everyone: no "already registered" branch, no promise of an e-mail.
 assert.doesNotMatch(register,/already (registered|requested|have)|we will email|we'll email|check your inbox/i);
 assert.match(register,/Request received\./);
 assert.match(register,/to="\/privacy#beta-requests"/);
 assert.match(legal,/<p id="beta-requests">/);
});

test('T133 admin: route guarded by the server, no link for others, bell item for the owner',()=>{
 assert.match(main,/<Route path="\/app\/admin" element=\{<AdminRouteV2\/>\}\/>/);
 assert.match(admin,/fetch\(api\+'\/api\/admin\/me'/);
 assert.match(admin,/if\(access==='checking'\)return null;\s*if\(access!=='admin'\)return <Navigate to="\/" replace\/>;/);
 for(const path of ['/api/admin/beta-requests?status=','/api/admin/beta-requests/','/api/admin/beta-accounts','/api/admin/beta-accounts/'])assert.ok(admin.includes(path),path);
 assert.match(admin,/No e-mail was sent\. Copy this message and send it yourself/);
 assert.match(settings,/\{adminAccess==='admin'&&<section className="onece-account-card onece-account-links-card" aria-label="Admin">/);
 assert.match(bell,/item\.event==='beta-request'/);
 assert.match(bell,/navigate\('\/app\/admin'\)/);
});
