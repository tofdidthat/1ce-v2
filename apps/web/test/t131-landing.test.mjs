import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const landing=read('src/landing-v2.tsx');
const css=read('src/landing-v2.css');
const main=read('src/main.tsx');
const html=read('index.html');
const publicFile=path=>new URL('../public'+path,import.meta.url);

test('T131 visitors get the landing; signed-in users still go to the app',()=>{
 assert.match(main,/import LandingPageV2 from '\.\/landing-v2'/);
 assert.match(main,/if\(enter\)return <Navigate to="\/app\/library" replace\/>;\s*return <LandingPageV2\/>;/);
 assert.match(main,/path="\/terms" element=\{<TermsPage\/>\}/);
 assert.match(main,/path="\/privacy" element=\{<PrivacyPage\/>\}/);
});

test('T131 landing CTAs, legal links and copy rules',()=>{
 assert.ok((landing.match(/to="\/register"[^>]*>Join the beta</g)||[]).length>=2,'Join the beta goes to the beta page');
 assert.ok((landing.match(/to="\/login"[^>]*>Log in</g)||[]).length>=2,'Log in goes to login');
 assert.match(landing,/to="\/terms">Terms of Service</);
 assert.match(landing,/to="\/privacy">Privacy Policy</);
 // No sales, payments or Studio OS: they are not live.
 assert.doesNotMatch(landing,/studio os|checkout|payment|pricing|\bsell\b|\bsale/i);
 // No track codes (A1, B3·B4…) anywhere, as asked by Ygor.
 assert.doesNotMatch(landing,/\b[AB]\d\b/);
 for(const title of ['Loop it. Talk on it.','Lock it. Send it.','Let them drop it.','Turn it vertical.','1CE Desktop'])assert.ok(landing.includes(title),title);
});

test('T131 images are local WebP, sized and lazy below the fold',()=>{
 const sources=[...landing.matchAll(/\/landing\/[\w-]+\.webp/g)].map(match=>match[0]);
 assert.ok(sources.length>0);
 assert.doesNotMatch(landing,/https?:\/\//,'no remote assets (CSP)');
 assert.doesNotMatch(landing,/dangerouslySetInnerHTML|<script/);
 assert.match(landing,/srcSet=\{screen\.sizes/);
 assert.match(landing,/loading="lazy" decoding="async"/);
 for(let index=0;index<40;index++){const file=publicFile(`/landing/cover-${String(index).padStart(2,'0')}.webp`);assert.ok(existsSync(file));assert.ok(statSync(file).size<30_000)}
 for(const name of ['home-640','home-1260','beat-630','edit-640','edit-1060','portal-568','video-640','video-1420','desktop-640','desktop-1280','phone-lock-390','phone-shared-390','logo-450','logo-900']){
  const file=publicFile(`/landing/${name}.webp`);assert.ok(existsSync(file),name);assert.ok(statSync(file).size<200_000,name);
 }
 assert.match(css,/url\(\/fonts\/BarlowCondensed-Bold-latin\.woff2\)/);
 assert.ok(existsSync(publicFile('/fonts/BarlowCondensed-Bold-latin.woff2')));
 assert.match(css,/overflow-x:clip/,'no sideways scroll');
});

test('T131 page title, description and social preview',()=>{
 assert.match(landing,/document\.title='1CE — Press every beat'/);
 assert.match(html,/<meta name="description" content="[^"]+"\/>/);
 for(const key of ['og:title','og:description','og:url','og:type'])assert.match(html,new RegExp(`property="${key}" content="[^"]+"`),key);
 assert.match(html,/property="og:image" content="https:\/\/1ce\.lol\/landing\/og-1200x630\.jpg"/);
 assert.match(html,/name="twitter:card" content="summary_large_image"/);
 assert.ok(existsSync(publicFile('/landing/og-1200x630.jpg')));
});
