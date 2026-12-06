import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../src/notifications-bell-v2.css',import.meta.url),'utf8');

test('the notifications list uses the dark thin scrollbar',()=>{
 assert.match(css,/\.v2-notifications-list::-webkit-scrollbar\{width:6px;height:6px\}/);
 assert.match(css,/\.v2-notifications-list::-webkit-scrollbar-thumb\{background:#ffffff26;border-radius:99px\}/);
 assert.match(css,/\.v2-notifications-list::-webkit-scrollbar-button\{display:none/);
 assert.match(css,/scrollbar-color:#ffffff26 transparent/);
});
