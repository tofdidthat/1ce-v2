import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=p=>readFileSync(new URL('../'+p,import.meta.url));
test('all SPA routes declare root-relative branded favicon assets',()=>{
 const html=root('index.html').toString();
 for(const name of ['favicon.ico','favicon-32.png','favicon-64.png','apple-touch-icon.png'])assert.ok(html.includes('href="/'+name+'?v=1"'));
 for(const [name,size] of [['favicon-32.png',32],['favicon-64.png',64],['apple-touch-icon.png',180]]){const b=root('public/'+name);assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);}
 const ico=root('public/favicon.ico');assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),3);
 for(const [i,size] of [16,32,48].entries()){const p=6+i*16;assert.equal(ico[p],size);assert.equal(ico[p+1],size);const offset=ico.readUInt32LE(p+12);assert.equal(ico.subarray(offset,offset+8).toString('hex'),'89504e470d0a1a0a');}
 const config=JSON.parse(root('vercel.json'));const fallback=config.rewrites.find(r=>r.destination==='/index.html');const pattern=new RegExp('^'+fallback.source+'$');
 for(const name of ['favicon.ico','favicon-32.png','favicon-64.png','apple-touch-icon.png','assets/main.js'])assert.equal(pattern.test('/'+name),false);
 for(const route of ['/login','/app/library','/shared/token','/u/42'])assert.equal(pattern.test(route),true);
});
