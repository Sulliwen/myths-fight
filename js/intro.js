/* =====================================================================
 * Myths Fight — intro.js
 * The opening film, laid over the menu: once when the game starts, then on
 * demand from the Codex. One file per language (assets/video/), subtitles
 * included. A click, a tap, Escape, Enter or Space skips it.
 *
 * Browsers refuse sound before a first gesture. When that happens the film
 * waits behind a title screen, and the gesture that opens it starts the film.
 * Spec: docs/07 « Film d'introduction ». Look: assets/ui/menus/menus.css (.mfi).
 * ===================================================================== */
const MFIntro = (function () {
  const FILM = (lang) => 'assets/video/intro-' + lang + '.mp4';
  const SEEN = 'mythfight_intro_seen';   // per tab: a reload (F5, 2D/3D switch) goes straight to the menu
  const FADE = 500;                      // ms, same as the .mfi transition
  let root = null, video = null, atLaunch = false, startedAt = 0, hintT = 0;

  const seen = () => { try { return sessionStorage.getItem(SEEN) === '1'; } catch (e) { return false; } };
  const started = () => startedAt > 0;
  function level() { video.volume = Sound.getVolume(); video.muted = Sound.isMuted(); }
  function hint() {   // the reminder shows up at the start, then whenever the pointer moves
    root.classList.add('is-hinting'); clearTimeout(hintT);
    const el = root; hintT = setTimeout(() => el.classList.remove('is-hinting'), 5000);
  }
  function play() {
    const el = root; startedAt = performance.now(); level();
    video.play().then(() => { if (root === el) hint(); }, (e) => {
      if (root !== el) return;   // already skipped
      startedAt = 0;
      if (e.name === 'NotAllowedError' && !el.classList.contains('is-waiting')) { el.classList.add('is-waiting'); el.querySelector('.mfi-start').focus({ preventScroll: true }); }
      else close();              // no film (offline, unknown format): the menu is right behind
    });
  }
  function press() {
    Sound.resume();
    if (!started()) play();
    else if (performance.now() - startedAt > 400) close();   // the second half of a double click must not skip the film it just started
  }
  function onKey(e) {   // capture phase: the game shortcuts stay quiet while the film is up
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === Keybinds.get('mute')) { Sound.toggleMute(); level(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); }
  }
  function onHide() { if (started()) { if (document.hidden) video.pause(); else video.play().catch(() => {}); } }

  function open(launch) {
    if (root) return;
    atLaunch = !!launch; startedAt = 0;
    root = document.createElement('div');
    root.className = 'mfi'; root.tabIndex = -1; root.lang = MFI18N.getLang();
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', tr("Film d'introduction"));
    root.innerHTML = '<video playsinline preload="auto"></video><div class="mfi-title"><h1>Myths<br>Fight</h1><button type="button" class="mfi-start"></button></div><button type="button" class="mfi-skip"></button>';
    root.querySelector('.mfi-start').textContent = tr('Commencer');
    root.querySelector('.mfi-skip').textContent = matchMedia('(pointer: coarse)').matches ? tr('Toucher pour passer') : tr('Cliquer pour passer');
    video = root.querySelector('video');
    video.addEventListener('playing', function () { if (root) root.classList.add('is-playing'); });
    video.addEventListener('ended', close);
    video.src = FILM(MFI18N.getLang());
    root.addEventListener('click', press);
    root.addEventListener('contextmenu', (e) => { e.preventDefault(); if (started()) close(); });
    root.addEventListener('pointermove', () => { if (started()) hint(); });
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('visibilitychange', onHide);
    document.body.appendChild(root);
    root.focus({ preventScroll: true });
    play();
  }
  function close() {
    if (!root) return;
    const el = root, v = video; root = video = null;
    clearTimeout(hintT);
    window.removeEventListener('keydown', onKey, true);
    document.removeEventListener('visibilitychange', onHide);
    try { sessionStorage.setItem(SEEN, '1'); } catch (e) {}
    v.pause();
    el.classList.add('is-leaving');   // still there while it fades: it swallows a double click meant for the film
    setTimeout(() => { el.remove(); v.removeAttribute('src'); v.load(); }, FADE);   // stops the download too
  }

  return {
    // Start of the game. `?intro=0` in the address skips the film.
    launch: function () { if (!seen() && !/[?&]intro=0\b/.test(location.search)) open(true); },
    replay: function () { open(false); },
    playing: function () { return !!root; },
    // Called every frame. True while the film covers the screen: nothing to draw behind it.
    sync: function (mode) {
      if (root && atLaunch && mode !== 'menu') close();   // a game started without the menu (capture tools)
      return !!root;
    },
  };
})();
