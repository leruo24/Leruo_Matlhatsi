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

test('the 360 dogs only go out into the yard where you can see them from the desk', () => {
  const d = read('js/dogs.js');
  assert.match(d, /canSee = \(\) => true/);
  assert.match(d, /if \(!inside\) \{[\s\S]*?canSee\(x, y, gz \+ 0\.05\)[\s\S]*?canSee\(x, y, gz \+ 0\.5\)[\s\S]*?canSee\(nx, ny/);
  assert.match(read('js/pano-view.js'), /function canSee\(x, y, z, slack = 0\.35\)/);
  assert.match(read('js/look-around.js'), /canSee: \(x, y, z\) => pano\.canSee\(x, y, z\)/);
});
