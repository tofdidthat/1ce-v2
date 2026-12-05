import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
 COVER_PALETTE_V2,COVER_TEMPLATES_V2,DEFAULT_CD_TEMPLATE_V2,DEFAULT_PACK_TEMPLATE_V2,
 autoCoverColorV2,coverCssStringV2,coverTemplateFieldTextV2,coverTemplateKindForProjectV2,coverTemplatesForKindV2,
 isCoverTemplateIdV2,normalizeCoverStyleV2,resolveCoverColorV2,resolveCoverTemplateIdV2
} from '../src/cover-templates-v2.ts';

const src=join(dirname(fileURLToPath(import.meta.url)),'../src');
const read=path=>readFileSync(join(src,path),'utf8');

test('catalog has the 40 approved templates, 15 animated, with unique ids',()=>{
 assert.equal(COVER_TEMPLATES_V2.length,40);
 assert.equal(COVER_TEMPLATES_V2.filter(x=>x.animated).length,15);
 assert.equal(new Set(COVER_TEMPLATES_V2.map(x=>x.id)).size,40);
 assert.equal(coverTemplatesForKindV2('cd').length+coverTemplatesForKindV2('pack-frame').length,40);
 for(const entry of COVER_TEMPLATES_V2){
  assert.match(entry.id,/^(boss|edu)-(cd|pack)-[a-z0-9-]+$/);
  assert.equal(entry.kind,entry.id.includes('-cd-')?'cd':'pack-frame');
  assert.ok(entry.name.length>1);
 }
 assert.ok(isCoverTemplateIdV2(DEFAULT_CD_TEMPLATE_V2,'cd'));
 assert.ok(isCoverTemplateIdV2(DEFAULT_PACK_TEMPLATE_V2,'pack-frame'));
});

test('unknown, removed or wrong-kind templates fall back to the default look',()=>{
 assert.equal(resolveCoverTemplateIdV2('cd',null),DEFAULT_CD_TEMPLATE_V2);
 assert.equal(resolveCoverTemplateIdV2('cd','missing'),DEFAULT_CD_TEMPLATE_V2);
 assert.equal(resolveCoverTemplateIdV2('cd','boss-pack-etiqueta'),DEFAULT_CD_TEMPLATE_V2);
 assert.equal(resolveCoverTemplateIdV2('pack-frame','__proto__'),DEFAULT_PACK_TEMPLATE_V2);
 assert.equal(resolveCoverTemplateIdV2('cd','edu-cd-glitch'),'edu-cd-glitch');
 assert.equal(coverTemplateKindForProjectV2('pack'),'pack-frame');
 assert.equal(coverTemplateKindForProjectV2('beat'),'cd');
});

test('palette is the approved dark matte set and auto colour is stable per item',()=>{
 assert.deepEqual(COVER_PALETTE_V2.map(c=>[c.h,c.s,c.l]),[[268,24,26],[222,30,25],[188,28,22],[152,20,21],[78,16,23],[36,24,28],[14,32,27],[350,28,26],[212,12,28],[0,0,20]]);
 assert.equal(autoCoverColorV2('pack:42'),autoCoverColorV2('pack:42'));
 const used=new Set(Array.from({length:200},(_,i)=>autoCoverColorV2('beat:'+i).id));
 assert.ok(used.size>=8,'auto colours spread across the palette');
 assert.equal(resolveCoverColorV2('wine','x').id,'wine');
 assert.equal(resolveCoverColorV2('neon','x'),autoCoverColorV2('x'));
 assert.equal(resolveCoverColorV2('auto',7),autoCoverColorV2(7));
});

test('saved cover style normalizes untrusted input',()=>{
 assert.deepEqual(normalizeCoverStyleV2(null),{color:'auto',template:null,showTitle:true});
 assert.deepEqual(normalizeCoverStyleV2({color:'moss',template:'edu-pack-obi',showTitle:false},'pack-frame'),{color:'moss',template:'edu-pack-obi',showTitle:false});
 assert.deepEqual(normalizeCoverStyleV2({color:'red;}',template:'edu-pack-obi',showTitle:'no'},'cd'),{color:'auto',template:null,showTitle:true});
 assert.deepEqual(normalizeCoverStyleV2(['moss']),{color:'auto',template:null,showTitle:true});
});

test('user text is only emitted as an escaped CSS string or plain text',()=>{
 assert.equal(coverCssStringV2('night "pack" \\ x'),'"night \\"pack\\" \\\\ x"');
 assert.equal(coverCssStringV2('a\n}b;c'),'"a }b;c"');
 assert.equal(coverCssStringV2(undefined),'""');
 assert.equal(Array.from(JSON.parse(coverCssStringV2('é'.repeat(300)))).length,120);
 assert.equal(coverTemplateFieldTextV2('prod-author',{author:'tofdidthat'}),'prod. tofdidthat');
 assert.equal(coverTemplateFieldTextV2('prod-author',{}),'');
 assert.equal(coverTemplateFieldTextV2('count-fraction',{count:7}),'01 / 07');
 assert.equal(coverTemplateFieldTextV2('count-beats',{count:1}),'1 BEAT');
 assert.equal(coverTemplateFieldTextV2('count-beats',{count:-3}),'');
 assert.equal(coverTemplateFieldTextV2('side-count',{}),'A');
 assert.equal(coverTemplateFieldTextV2('orbit',{title:'axiom',author:'tof'}),'AXIOM ✦ TOF ✦ AXIOM ✦ TOF ✦ ');
});

test('generated CSS is scoped to the component and loads nothing remote',()=>{
 // Inline SVG noise textures are data: URLs (their xmlns is not a request).
 const css=read('cover-templates-v2.css').replace(/\/\*[\s\S]*?\*\//g,'').replace(/url\("data:image\/svg\+xml,[^"]*"\)/g,'none');
 assert.doesNotMatch(css,/@font-face|@import|\.\.\/|https?:|url\(/);
 assert.doesNotMatch(css,/--play\s*:/,'playback state belongs to the component');
 // Every selector outside @keyframes starts with the component scope.
 const withoutKeyframes=css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,'');
 for(const [,selectors] of withoutKeyframes.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g))
  for(const selector of selectors.split(/,(?![^(]*\))/))
   assert.match(selector.trim(),/^\.v2-tpl(\[data-tpl[\^]?="[a-z0-9-]+"\])?([\s:.>[]|$)/,selector);
 for(const [,name] of css.matchAll(/@keyframes\s+([\w-]+)/g))assert.match(name,/^v2tpl-/);
});

test('every catalog entry has lazy markup without scripts or remote resources',()=>{
 const loaders=read('cover-template-loaders-v2.ts');
 const files=readdirSync(join(src,'cover-templates-v2')).sort();
 assert.deepEqual(files,COVER_TEMPLATES_V2.map(x=>x.id+'.ts').sort());
 const css=read('cover-templates-v2.css');
 for(const entry of COVER_TEMPLATES_V2){
  assert.ok(loaders.includes(`import('./cover-templates-v2/${entry.id}.ts')`),entry.id);
  assert.ok(css.includes(`[data-tpl="${entry.id}"]`),entry.id+' has scoped CSS');
  const markup=JSON.parse(read('cover-templates-v2/'+entry.id+'.ts').match(/const markup:string=(".*");/)[1]);
  assert.doesNotMatch(markup,/<script|\son[a-z]+\s*=|javascript:|<foreignObject|<iframe|\.\.\//i,entry.id);
  assert.doesNotMatch(markup,/https?:\/\/(?!www\.w3\.org\/)/,entry.id);
  assert.doesNotMatch(markup,/tofdidthat|night pack|markdown/i,entry.id+' has no sample data');
  for(const [,id] of markup.matchAll(/\sid="([^"]+)"/g))assert.match(id,/-__UID__$/,entry.id+' ids are per instance');
  for(const field of entry.fields)assert.ok(markup.includes(`data-field="${field}"`));
  for(const urlId of entry.urlIds)assert.ok(markup.includes(`id="${urlId}-__UID__"`));
 }
});
