// T133: unit checks without a database. The full flow (form, limits, admin,
// Google sign-in, revoke) runs on PostgreSQL in scripts/t133-beta-invites.mjs (CI).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {t133SchemaStatements} from '../dist/t133-schema.js';
import {parseBetaRequestV2,betaAdminV2,approvalMessageV2,normalizeBetaEmailV2,adminOriginAllowedV2} from '../dist/beta-invites.js';
import {inviteCodesSchemaStatements} from '../dist/invite-codes-schema.js';
import {newInviteCodeV2,normalizeInviteCodeV2} from '../dist/invite-codes.js';

test('migration 029 equals the schema module and every statement is idempotent',async()=>{
 const raw=await readFile(new URL('../../../history/database/029_t133_beta_invites.sql',import.meta.url),'utf8');
 const normalize=statement=>statement.replace(/\s+/g,' ').replace(/\s*([(),])\s*/g,'$1').trim();
 const fromFile=raw.split('\n').filter(line=>!line.trim().startsWith('--')).join('\n')
  .split(';').map(normalize).filter(statement=>statement&&!/^(BEGIN|COMMIT|SET LOCAL)/.test(statement));
 assert.deepEqual(t133SchemaStatements.map(normalize),fromFile);
 assert.ok(fromFile.every(statement=>/IF NOT EXISTS/.test(statement)));
});

test('the form is validated on the server',()=>{
 const ok=parseBetaRequestV2({name:'  Lia   Santos ',email:' LIA@Example.com ',instagram:'https://instagram.com/Lia.Beats/',about:'I make beats.'});
 assert.deepEqual(ok,{ok:true,value:{name:'Lia Santos',email:'lia@example.com',instagram:'lia.beats',about:'I make beats.'}});
 assert.equal(parseBetaRequestV2({name:'Lia',email:'lia@example.com',instagram:'@lia',about:'x'}).value.instagram,'lia');
 assert.equal(parseBetaRequestV2({name:'Lia',email:'lia@example.com',about:'x'}).value.instagram,null);
 for(const bad of [null,{},{name:'Lia',email:'nope',about:'x'},{name:'',email:'a@b.co',about:'x'},{name:'Lia',email:'a@b.co',about:''},
  {name:'Lia',email:'a@b.co',about:'x'.repeat(301)},{name:'Lia',email:'a@b.co',about:'x',instagram:'bad handle'},{name:'n'.repeat(81),email:'a@b.co',about:'x'}])
  assert.equal(parseBetaRequestV2(bad).ok,false,JSON.stringify(bad));
 assert.equal(parseBetaRequestV2({name:'Lia',email:'a@b.co',about:'é'.repeat(300)}).ok,true);
 assert.equal(normalizeBetaEmailV2('a@b'),null);
});

test('admin comes only from ADMIN_USER_IDS / ADMIN_EMAILS; empty means nobody',()=>{
 const saved={ids:process.env.ADMIN_USER_IDS,emails:process.env.ADMIN_EMAILS};
 try{
  delete process.env.ADMIN_USER_IDS;delete process.env.ADMIN_EMAILS;
  assert.equal(betaAdminV2({id:1,email:'owner@example.com'}),false);
  process.env.ADMIN_USER_IDS='7, 9';process.env.ADMIN_EMAILS=' Owner@Example.com ';
  assert.equal(betaAdminV2({id:9,email:'x@example.com'}),true);
  assert.equal(betaAdminV2({id:2,email:'OWNER@example.com'}),true);
  assert.equal(betaAdminV2({id:2,email:'other@example.com'}),false);
  assert.equal(betaAdminV2({id:2,email:''}),false);
  assert.equal(betaAdminV2(null),false);
 }finally{
  if(saved.ids===undefined)delete process.env.ADMIN_USER_IDS;else process.env.ADMIN_USER_IDS=saved.ids;
  if(saved.emails===undefined)delete process.env.ADMIN_EMAILS;else process.env.ADMIN_EMAILS=saved.emails;
 }
});

test('migration 031 equals the invite codes schema module and is idempotent',async()=>{
 const raw=await readFile(new URL('../../../history/database/031_invite_codes.sql',import.meta.url),'utf8');
 const normalize=statement=>statement.replace(/\s+/g,' ').replace(/\s*([(),])\s*/g,'$1').trim();
 const fromFile=raw.split('\n').filter(line=>!line.trim().startsWith('--')).join('\n')
  .split(';').map(normalize).filter(statement=>statement&&!/^(BEGIN|COMMIT|SET LOCAL)/.test(statement));
 assert.deepEqual(inviteCodesSchemaStatements.map(normalize),fromFile);
 assert.ok(fromFile.every(statement=>/IF NOT EXISTS/.test(statement)));
});

test('invite codes are 8 easy-to-read characters and accept what people type',()=>{
 for(let i=0;i<200;i++)assert.match(newInviteCodeV2(),/^[A-HJ-NP-Z2-9]{8}$/);
 assert.equal(normalizeInviteCodeV2(' abcd-efgh '),'ABCDEFGH');
 for(const bad of ['ABCDEFG','ABCDEFGHJ','ABCDEFG0','ABCDEFGI',null,42])assert.equal(normalizeInviteCodeV2(bad),null,String(bad));
});

test('the admin site origin reaches /api/admin/* only',()=>{
 const saved=process.env.ADMIN_ORIGIN;
 try{
  delete process.env.ADMIN_ORIGIN;
  assert.equal(adminOriginAllowedV2('https://admin.1ce.lol','/api/admin/me'),false);
  process.env.ADMIN_ORIGIN='https://admin.1ce.lol';
  assert.equal(adminOriginAllowedV2('https://admin.1ce.lol','/api/admin/me'),true);
  assert.equal(adminOriginAllowedV2('https://admin.1ce.lol','/api/admin/invite-codes/4'),true);
  for(const path of ['/api/invites/me','/api/administrator','/auth/me','/api/library/projects'])assert.equal(adminOriginAllowedV2('https://admin.1ce.lol',path),false,path);
  assert.equal(adminOriginAllowedV2('https://evil.example','/api/admin/me'),false);
  assert.equal(adminOriginAllowedV2(undefined,'/api/admin/me'),false);
 }finally{if(saved===undefined)delete process.env.ADMIN_ORIGIN;else process.env.ADMIN_ORIGIN=saved;}
});

test('approval text is ready to copy and names the Google account',()=>{
 const text=approvalMessageV2('Lia Santos','lia@example.com','https://1ce.lol/');
 assert.match(text,/^Hi Lia!/);assert.ok(text.includes('https://1ce.lol/login'));assert.ok(text.includes('lia@example.com'));
});
