// The drone remote on the 3D home page: two sticks laid out like a camera drone's remote ("mode 2") and the
// keyboard. Left stick: up and down climbs, left and right turns. Right stick: flies forward, back and sideways.
// Keys: W A S D fly, arrow keys climb (up, down) and turn (left, right), Q and E turn too, Shift goes faster.
// It reports the sticks every frame while anything is held, and once more (centred) when everything is let go.

const KEYS = {
  w: ['fwd', 1], s: ['fwd', -1], a: ['side', -1], d: ['side', 1],
  ArrowUp: ['lift', 1], ArrowDown: ['lift', -1], ArrowLeft: ['turn', -1], ArrowRight: ['turn', 1], q: ['turn', -1], e: ['turn', 1],
};

export function createRemote({ root, left, right, onInput, onEscape }) {
  const sticks = new Map(), keys = new Set();
  let frame = 0, fast = false, live = false;
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  const paint = (button, x = 0, y = 0) => { button.querySelector('.rc-thumb').style.transform = `translate(${x * 34}%, ${y * 34}%)`; };

  function axes() {
    const a = { fwd: 0, side: 0, lift: 0, turn: 0, fast };
    for (const k of keys) { const m = KEYS[k]; if (m) a[m[0]] += m[1]; }
    const l = sticks.get(left), r = sticks.get(right);
    if (l) { a.turn += l.x; a.lift -= l.y; }
    if (r) { a.side += r.x; a.fwd -= r.y; }
    for (const k of ['fwd', 'side', 'lift', 'turn']) a[k] = clamp(a[k]);
    return a;
  }
  function tick() {
    frame = 0;
    if (root.hidden || document.hidden) { stop(); return; }
    const a = axes(), held = sticks.size > 0 || keys.size > 0;
    if (held || live) onInput(a);
    live = held;
    // the sticks follow the keys too, so you can see what the keyboard is doing
    if (!sticks.has(left)) paint(left, a.turn, -a.lift);
    if (!sticks.has(right)) paint(right, a.side, -a.fwd);
    if (held) frame = requestAnimationFrame(tick);
  }
  const start = () => { if (!frame) frame = requestAnimationFrame(tick); };
  function stop() {
    cancelAnimationFrame(frame); frame = 0; keys.clear(); fast = false;
    for (const [b, st] of sticks) if (b.hasPointerCapture?.(st.id)) b.releasePointerCapture(st.id);
    sticks.clear(); paint(left); paint(right);
    if (live) { live = false; onInput({ fwd: 0, side: 0, lift: 0, turn: 0, fast: false }); }
  }

  for (const button of [left, right]) {
    const move = (e) => {
      const st = sticks.get(button); if (!st || st.id !== e.pointerId) return;
      const r = button.getBoundingClientRect();
      let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.34), y = (e.clientY - r.top - r.height / 2) / (r.height * 0.34);
      const n = Math.max(1, Math.hypot(x, y)); st.x = x / n; st.y = y / n;
      paint(button, st.x, st.y); start();
    };
    button.addEventListener('pointerdown', (e) => {
      if (sticks.has(button)) return;
      e.preventDefault(); button.focus({ preventScroll: true });
      sticks.set(button, { id: e.pointerId, x: 0, y: 0 }); button.setPointerCapture(e.pointerId); move(e);
    });
    button.addEventListener('pointermove', move);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(ev, (e) => {
      if (sticks.get(button)?.id !== e.pointerId) return;
      sticks.delete(button); paint(button); start();
    });
  }

  // keys are taken before the page's own (the arrow keys would otherwise turn the 360 view)
  document.addEventListener('keydown', (e) => {
    if (root.hidden || e.ctrlKey || e.metaKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stop(); onEscape(); return; }
    if (e.key === 'Shift') { fast = true; return; }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!KEYS[k]) return;
    e.preventDefault(); e.stopImmediatePropagation(); keys.add(k); start();
  }, true);
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Shift') fast = false;
    if (keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)) start();   // one more frame sends the let-go
  }, true);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return { stop };
}
