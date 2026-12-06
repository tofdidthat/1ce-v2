import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../src/multi-platform-upload-v2.css',import.meta.url),'utf8');

test('with the editor open the left column narrows and the editor grows',()=>{
 assert.match(css,/\.onece-multi-upload\.editing \.onece-multi-grid \{[^}]*grid-template-columns: minmax\(300px, \.9fr\) minmax\(260px, 1fr\) minmax\(340px, 1\.2fr\);/);
 assert.match(css,/\.onece-multi-video-column \.onece-video-editor \{[^}]*width: 100%;/);
 assert.doesNotMatch(css,/\.onece-multi-video-column \.onece-video-editor \{[^}]*width: 338px/);
});
