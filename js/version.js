// Which version of the site you last used (the 3D farm, index.html, or the photo workshop, photo.html) and whether
// you have seen the intro, remembered in this browser. A classic script, loaded first in both pages' <head>, so the
// home page can open the photo version straight away, before anything is drawn.
//   - The home page forwards a visitor who last used the photo version to it. ?3d, ?nointro and ?intro stay on 3D.
//   - The LM. loading screen and the headset intro play once: later visits, and switching versions, go straight in.
//     ?intro plays them again (the Replay intro link in Help).
//   - The Switch to... links ([data-switch-to]) save the choice. They also carry ?skip / ?nointro, so switching goes
//     straight in even where storage is blocked.
(() => {
  const VERSION = 'lm.version', SEEN = 'lm.introSeen';
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode or storage off: nothing remembered */ } };
  const q = new URLSearchParams(location.search);
  const photo = /photo(\.html)?$/.test(location.pathname);
  if (!photo && get(VERSION) === 'photo' && !q.has('3d') && !q.has('nointro') && !q.has('intro')) {
    location.replace('photo.html' + location.hash);
    return;
  }
  set(VERSION, photo ? 'photo' : '3d');
  const skipIntro = !q.has('intro') && get(SEEN) === '1';
  window.LM = Object.freeze({ skipIntro, introSeen: () => set(SEEN, '1') });
  if (skipIntro || q.has('skip') || q.has('nointro')) document.documentElement.classList.add('intro-seen');
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('[data-switch-to]');
    if (a) { set(VERSION, a.dataset.switchTo); set(SEEN, '1'); }
  });
})();
