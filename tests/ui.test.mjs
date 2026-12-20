import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test("the drone's camera precompiles the farm the way it draws it, and can't wait for ever", () => {
  const w = read('js/world3d.js');
  // every precompile goes through the farm's renderer settings (tone mapping and shadows on), like render()
  assert.doesNotMatch(w, /renderer\.compileAsync\?\.\(scene, camera\)\?\.catch/, 'no bare compileAsync under the 360 settings');
  assert.match(w, /function compileAll\(\) \{ return asFarm\(/);
  assert.match(w, /function render\(cam = camera\) \{ asFarm\(/);
  // each wait in the load has a time limit
  assert.match(w, /await within\(compileAll\(\), \d+\)/);
  assert.match(w, /await within\(props\.shown, \d+\)/);
  const l = read('js/look-around.js');
  assert.match(l, /checkShaderErrors = params\.has\('debug'\)/);
  assert.match(l, /taking too long to start/);
  assert.match(l, /couldn't start/);
  assert.match(read('index.html'), /id="fpv-retry"[^>]*>Try again</);
});
