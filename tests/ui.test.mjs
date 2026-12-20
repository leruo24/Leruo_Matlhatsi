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

// js/version.js runs as a classic script in <head>; run it here against a fake page
import vm from 'node:vm';
function runVersion(path, search = '', stored = {}) {
  const store = { ...stored }, classes = new Set(); let replaced = null, onClick = null;
  const ctx = {
    URLSearchParams,
    location: { pathname: path, search, hash: '', replace: (u) => { replaced = u; } },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { documentElement: { classList: { add: (c) => classes.add(c) } }, addEventListener: (t, f) => { if (t === 'click') onClick = f; } },
    window: {},
  };
  vm.runInNewContext(read('js/version.js'), ctx);
  return { store, classes, replaced, LM: ctx.window.LM, click: (to) => onClick?.({ target: { closest: () => ({ dataset: { switchTo: to } }) } }) };
}

test('a first visit plays the intro; later visits and switches go straight in', () => {
  const first = runVersion('/Leruo_Matlhatsi/');
  assert.equal(first.LM.skipIntro, false);
  assert.equal(first.store['lm.version'], '3d');
  first.LM.introSeen();
  assert.equal(first.store['lm.introSeen'], '1');
  const again = runVersion('/Leruo_Matlhatsi/', '', first.store);
  assert.equal(again.LM.skipIntro, true);
  assert.ok(again.classes.has('intro-seen'));
  // ?intro replays it
  assert.equal(runVersion('/Leruo_Matlhatsi/', '?intro', first.store).LM.skipIntro, false);
});

test('the version switch is remembered, and old links still work', () => {
  // switching to the photo version marks the intro seen and remembers photo
  const home = runVersion('/Leruo_Matlhatsi/');
  home.click('photo');
  assert.equal(home.store['lm.version'], 'photo');
  assert.equal(home.store['lm.introSeen'], '1');
  // the home page then forwards a returning visitor to the photo version
  assert.equal(runVersion('/Leruo_Matlhatsi/', '', home.store).replaced, 'photo.html');
  // ...but not when a link asks for 3D, or for no intro
  assert.equal(runVersion('/Leruo_Matlhatsi/', '?nointro', home.store).replaced, null);
  assert.equal(runVersion('/Leruo_Matlhatsi/index.html', '?3d', home.store).replaced, null);
  // photo.html opened directly works on a first visit and remembers itself
  const photo = runVersion('/Leruo_Matlhatsi/photo.html');
  assert.equal(photo.replaced, null);
  assert.equal(photo.store['lm.version'], 'photo');
  // storage that throws (private mode) doesn't stop the page
  const ctxThrow = () => { throw new Error('denied'); };
  assert.doesNotThrow(() => vm.runInNewContext(read('js/version.js'), {
    URLSearchParams, location: { pathname: '/', search: '', hash: '', replace() {} },
    localStorage: { getItem: ctxThrow, setItem: ctxThrow },
    document: { documentElement: { classList: { add() {} } }, addEventListener() {} }, window: {},
  }));
});

test('one switch in the same place on both pages; no second photo link or old intro line', () => {
  const home = read('index.html'), photo = read('photo.html');
  assert.match(home, /<header[^>]*>\s*<a class="version-switch" href="photo\.html\?skip" data-switch-to="photo">[\s\S]*?Switch to photo version/);
  assert.match(photo, /<header[^>]*>\s*<a class="version-switch" href="\.\/\?nointro" data-switch-to="3d">[\s\S]*?Switch to 3D/);
  assert.doesNotMatch(home, /photo-link|3D look around/);
  assert.doesNotMatch(home + photo, /Opens my 3D farm office/);
  for (const h of [home, photo]) assert.match(h, /<script src="js\/version\.js(\?v=\w+)?"><\/script>/);
  assert.match(home, /Replay intro/);
  // the intro only plays when the visitor hasn't seen it
  assert.match(read('js/boot-logo.js'), /window\.LM\?\.skipIntro/);
  assert.match(read('js/look-around.js'), /window\.LM\?\.introSeen\(\)/);
});

test('phone remote: the dock steps aside, and the help line is one short sentence pair', () => {
  assert.match(read('js/look-around.js'), /classList\.add\('rc-open'\)/);
  assert.match(read('css/room.css'), /body\.rc-open footer\{visibility:hidden\}/);
  const touch = read('index.html').match(/<span class="rc-touch">([^<]*)</)[1];
  assert.ok(touch.length <= 56, `rc-touch is ${touch.length} chars`);
});

test("the sprite animals' floor-shadow veil fades out before the frame's edge, so no rectangle shows on the floor", () => {
  const d = read('js/dogs.js');
  assert.match(d, /float edge = smoothstep\(0\.0, 0\.15, vUv\.x\)/);
  assert.match(d, /c\.a \*= mix\(1\.0, edge \* smoothstep\(/);
  // the hens and cows draw with the same shader
  for (const f of ['js/chickens.js', 'js/cows.js']) assert.match(read(f), /import \{ VERT, FRAG,/);
});

test("photo version: hidden layers are out of the tab order, and its intro buttons match the home page", () => {
  const css = read('css/world.css');
  for (const id of ['os-layer', 'tablet-layer']) {
    assert.match(css, new RegExp(`#${id} \\{[^}]*opacity: 0; visibility: hidden;`), `${id} is hidden when off`);
    assert.match(css, new RegExp(`#${id}\\.on \\{[^}]*visibility: visible;`));
  }
  assert.match(css, /\.vr-link \{ display: inline-flex;[^}]*min-height: 44px/);
  assert.match(read('photo.html'), /id="vr-mute"[^>]*>[\s\S]*?<span class="snd-label">Sound on<\/span>/);
  assert.match(read('os/os.css'), /\.icon:focus-visible span \{ outline: 1px dotted/);
});
