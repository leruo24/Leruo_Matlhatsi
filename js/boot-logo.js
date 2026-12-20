// The loading screen: Leruo's LM. signature written by a fountain pen, a lime dot and rule, the tagline, then
// (once the page has loaded) the pen is thrown at the screen, the glass cracks and the screen fades into the
// site. Adapted from the "LM. Live Signature Animation" designed with Gemini (no sound, no controls here).
// Reduced motion: the finished logo, then a plain fade. ?nointro skips it.
// The 3D site starts when the logo leaves (see startSite).
(() => {
  const boot = document.getElementById('boot');
  if (!boot) return;
  const params = new URLSearchParams(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const strokeL = $('boot-l'), strokeM = $('boot-m'), line = $('boot-rule'), dot = $('boot-dot');
  const pen = $('boot-pen'), flying = $('boot-fly'), tagline = $('boot-tag');
  const lenL = strokeL.getTotalLength(), lenM = strokeM.getTotalLength(), lenLine = line.getTotalLength();
  let loaded = document.readyState === 'complete', written = false, leaving = false;

  const finish = () => {
    if (leaving) return; leaving = true;
    boot.classList.add('out');
    ready();
    setTimeout(() => boot.remove(), 520);
  };
  // the 3D view and the office intro hold their drawing while the logo covers them (html.booting)
  function ready() { document.documentElement.classList.remove('booting'); startSite(); dispatchEvent(new Event('boot:done')); }
  // The 3D site (js/look-around.js) is downloaded while the pen writes (modulepreload) but only run
  // once the logo is done: building the farm, decoding the 360 render and uploading it to the GPU
  // are long main-thread jobs that made the pen stutter when they ran at the same time.
  function startSite() {
    if (window.__siteStarted) return;
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', startSite, { once: true }); return; }
    window.__siteStarted = true;
    const s = document.createElement('script'); s.type = 'module';
    s.src = document.getElementById('site-main').href; document.body.appendChild(s);
  }
  // ?nointro, or the intro already seen on an earlier visit or before switching versions (js/version.js)
  if (params.has('nointro') || window.LM?.skipIntro) { boot.remove(); ready(); return; }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const later = (ms) => new Promise((r) => setTimeout(r, ms));
  const penAt = (p, a = 0) => pen.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${a.toFixed(1)})`);
  for (const [el, len] of [[strokeL, lenL], [strokeM, lenM], [line, lenLine]]) { el.style.strokeDasharray = len; el.style.strokeDashoffset = len; }

  function draw(path, len, ms) {
    return new Promise((done) => {
      const start = performance.now();
      const step = (now) => {
        const raw = Math.min((now - start) / ms, 1), d = ease(raw) * len;
        path.style.strokeDashoffset = len - d;
        const p = path.getPointAtLength(d), q = path.getPointAtLength(Math.min(len, d + 2));
        penAt(p, Math.max(-10, Math.min(10, (q.x - p.x) * 0.45)) + Math.sin(raw * Math.PI * 6) * 2.5);
        if (raw < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  }

  function throwPen() {
    return new Promise((done) => {
      pen.setAttribute('opacity', '0'); flying.style.opacity = '1';
      const start = performance.now(), ms = 620; let hit = false;
      const frame = (now) => {
        const t = Math.min((now - start) / ms, 1);
        if (t < 0.24) {                                    // a little pull-back
          const e = ease(t / 0.24);
          flying.style.transform = `translate(${130 + e * 42}px, ${75 + e * 38}px) scale(${0.75 - e * 0.14}) rotate(${36 + e * 26}deg)`;
        } else if (t < 0.74) {                             // then straight at the screen
          const p = (t - 0.24) / 0.5, a = p * p * p;
          flying.style.transform = `translate(${172 * (1 - a)}px, ${113 * (1 - a)}px) scale(${0.61 + Math.pow(p, 2.2) * 8.2}) rotate(${62 - p * 420}deg)`;
          flying.style.filter = `blur(${Math.min(4.5, p * 4.5).toFixed(1)}px) drop-shadow(0 24px 36px rgba(0,0,0,.85))`;
          flying.style.opacity = String(1 - Math.max(0, (p - 0.85) / 0.15));
        } else if (!hit) {                                 // the glass cracks
          hit = true; flying.style.opacity = '0';
          boot.classList.add('hit');
          setTimeout(done, 380);
        }
        if (t < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  async function write() {
    if (reduced) { boot.classList.add('still'); written = true; return; }
    pen.setAttribute('opacity', '1'); penAt(strokeL.getPointAtLength(0), -6);
    await later(180); await draw(strokeL, lenL, 950);
    await later(90); await draw(strokeM, lenM, 1100);
    await later(110); penAt({ x: 624, y: 226 }, -4); dot.classList.add('on');
    await later(240); await draw(line, lenLine, 540);
    tagline.classList.add('on');
    written = true;
  }
  async function leave() {
    if (!(written && loaded) || leaving) return;
    if (!reduced) { await later(320); await throwPen(); }
    else await later(400);
    finish();
  }
  addEventListener('load', () => { loaded = true; leave(); });
  // the intro behind it has its own loading, so once the logo is written wait at most about a second more
  write().then(() => { leave(); setTimeout(() => { loaded = true; leave(); }, reduced ? 600 : 1100); });
})();
