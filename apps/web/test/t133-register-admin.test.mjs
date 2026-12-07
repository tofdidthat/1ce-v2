import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
const readAdmin=path=>readFileSync(new URL('../../admin/'+path,import.meta.url),'utf8');
const register=read('register-v2.tsx'),main=read('main.tsx');
const settings=read('account-settings-v2.tsx'),bell=read('notifications-bell-v2.tsx'),legal=read('legal.tsx');
const admin=readAdmin('src/admin.tsx');

test('T133 /register is the invite request form in the landing style',()=>{
 assert.match(main,/<Route path="\/register" element=\{<RegisterPageV2\/>\}\/>/);
 assert.match(register,/import '\.\/landing-v2\.css';/);
 assert.match(register,/api\+'\/api\/public\/beta-requests'/);
 assert.match(register,/JSON\.stringify\(\{name,email,instagram,about,website,\.\.\.\(invite\.trim\(\)\?\{invite:invite\.trim\(\)\}:\{\}\)\}\)/);
 assert.match(register,/maxLength=\{ABOUT_MAX\}/);assert.match(register,/const ABOUT_MAX=300;/);
 // Honeypot: off-screen, hidden from assistive tech and skipped by keyboard.
 assert.match(register,/className="rg-hp" aria-hidden="true"><label>Website<input name="website" tabIndex=\{-1\}/);
 // One confirmation for everyone without a code: no "already registered" branch, no promise of an e-mail.
 assert.doesNotMatch(register,/already (registered|requested|have)|we will email|we'll email|check your inbox/i);
 assert.match(register,/Request received\./);
 assert.match(register,/to="\/privacy#beta-requests"/);
 assert.match(legal,/<p id="beta-requests">/);
});

test('invite codes: /register reads ?invite= and shows the approved screen only when the server says so',()=>{
 assert.match(register,/new URLSearchParams\(window\.location\.search\)\.get\('invite'\)/);
 assert.match(register,/setStatus\(data\.approved===true\?'approved':'sent'\)/);
 assert.match(register,/You're in\./);
 assert.match(legal,/invite code, access is given at once/);
});

test('Settings has Customize and Invites pages and no admin entry; the app has no admin route',()=>{
 assert.doesNotMatch(settings,/admin/i);
 assert.doesNotMatch(main,/admin/i);
 assert.equal(existsSync(new URL('../src/admin-v2.tsx',import.meta.url)),false);
 assert.match(settings,/onClick=\{\(\)=>setPanel\('customize'\)\}><span className="onece-account-option-label"><Palette size=\{17\} aria-hidden="true"\/> Customize<\/span>/);
 assert.match(settings,/onClick=\{\(\)=>setPanel\('invites'\)\}><span className="onece-account-option-label"><Ticket size=\{17\} aria-hidden="true"\/> Invites<\/span>/);
 assert.match(settings,/if\(panel==='customize'\)return <section className="onece-account-settings"/);
 assert.doesNotMatch(settings+read('customize-settings-v2.tsx'),/Personalizar/);
 const invites=read('invites-settings-v2.tsx');
 assert.match(invites,/fetch\(api\+'\/api\/invites\/me'/);
 assert.match(invites,/'\/register\?invite='\+encodeURIComponent\(code\)/);
});

test('the admin panel is its own site, checked by the server, opened from the owner bell',()=>{
 assert.match(admin,/fetch\(api\+'\/api\/admin\/me'/);
 assert.match(admin,/if\(access!=='admin'\)return <div className="ad"><HeaderV2\/><main className="ad-main ad-gate">/);
 for(const path of ['/api/admin/beta-requests?status=','/api/admin/beta-requests/','/api/admin/beta-accounts','/api/admin/beta-accounts/','/api/admin/invite-codes/'])assert.ok(admin.includes(path),path);
 assert.match(admin,/No e-mail was sent\. Copy this message and send it yourself/);
 assert.doesNotMatch(admin,/react-router/);
 const vercel=JSON.parse(readAdmin('vercel.json'));
 const headers=Object.fromEntries(vercel.headers[0].headers.map(item=>[item.key,item.value]));
 assert.match(headers['Content-Security-Policy'],/script-src 'self';/);
 assert.match(headers['Content-Security-Policy'],/frame-ancestors 'none'/);
 assert.equal(headers['X-Robots-Tag'],'noindex, nofollow');
 assert.match(bell,/item\.event==='beta-request'/);
 assert.match(bell,/href=\{adminUrl\+'\/'\} target="_blank" rel="noopener noreferrer"/);
});
