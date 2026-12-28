/* =====================================================================
 * Myths Fight 3D — surprise.js
 * A joke for one day (docs/06 « La surprise du 29 décembre »): on MFFaces.DAY, Athena takes every new player without an account for a friend of the maker of the game,
 * once the introduction is over ; then the fortune teller slips an envelope to whoever hovers over a sky for the first time, before choosing the first deck. Each once.
 * The present she promises is the icon MFFaces.RARE, given by the server with an account created that day (server/accounts.mjs).
 * On this computer, `?surprise=1` in the address shows both on any day. Sheet borrowed from js3d/tutorial.js. main3d.js calls: init, sync (after the menu) ; js/menu-ui.js: due.
 * To take the joke away: this file, its name in index.html, these calls. The icon stays, some players have it.
 * ===================================================================== */
const Surprise = (function () {
  const GREETING = 'surprise-athena', LETTER = 'surprise-enveloppe';   // kept in `told` (js/progress.js)
  const WAIT = 0.6, DEALT = 1.4, SHUT = 400;   // s before Athena speaks ; s during which the skies are being dealt, and may pass under a still pointer ; ms: the tap that opened a sheet must not close it
  const forced = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]surprise=1\b/.test(location.search);
  const today = () => forced || MFFaces.earned(Date.now());
  let root = null, say = null, up = '', at = 0, seen = '', since = 0, touched = false;   // up: sheet shown ; seen, since: screen under way, and when it came ; touched: a sky has been hovered over

  /* Athena is about to speak: the menu keeps its new card and the invitation to create an account for after her. */
  const due = () => today() && !MFAccount.last() && MFProgress.unlocked('decks') && MFCollection.firstDue() && !MFProgress.told(GREETING);
  const letter = () => today() && MFCollection.firstDue() && !MFProgress.told(LETTER);

  const SHEETS = {
    [GREETING]: () => ({ sub: tr('Une intuition'), title: tr('Ohhhhhhhh !'), text: [tr('Mais attends... ne serais-tu pas NICOLAS BORDRON par hasard ???'), tr("C'est fou, car justement il semblerait qu'aujourd'hui, exceptionnellement, tous les NICOLAS BORDRON qui se créent un compte aient un cadeau supplémentaire !!!")] }),
    [LETTER]: () => ({ face: MFFaces.src(MFFaces.RARE[0]), who: tr('Cartomancienne'), sub: tr('Message secret'), title: tr('Une enveloppe'), text: [tr("La Cartomancienne vous glisse une enveloppe. Vous l'ouvrez et, à l'intérieur, vous trouvez un message :"), ['note', tr("« ALORS... T'essaies de trouver le PEUPLE DE TRICHE, hein ??? Bah y en a pas ! J'ai fait calculer l'IA pendant 500 HEURES pour qu'y en ait PAS ! OUHHHhh »")]] }),
  };
  function open(id) {
    up = id; at = performance.now(); say.innerHTML = Tutorial.sheet(Object.assign({ next: tr('Continuer'), links: [] }, SHEETS[id]())); say.querySelector('.mft-pause').remove();
    root.hidden = false; say.querySelector('.mft-next').focus({ preventScroll: true }); if (id === LETTER) Sound.deal(1, 0); else Sound.quest('open');
  }
  function close() { if (!up || performance.now() - at < SHUT) return; MFProgress.tell(up); up = ''; root.hidden = true; Sound.select(); }
  function hover(e) { if (e.target.closest && e.target.closest('[data-act="lot-heaven"]')) touched = true; }

  return {
    due: due,
    init: function () {
      root = document.createElement('div'); root.className = 'mft is-menu is-wide is-veiled'; root.hidden = true;
      root.innerHTML = '<div class="mft-veil"></div><section class="mft-say" role="dialog" aria-modal="true" aria-live="polite"></section>'; say = root.lastElementChild; document.body.appendChild(root);
      root.addEventListener('contextmenu', (e) => e.preventDefault()); root.addEventListener('pointerdown', () => Sound.resume());
      root.addEventListener('click', (e) => { if (e.target.closest('[data-do="next"]')) close(); });
      for (const t of ['pointerover', 'pointermove', 'focusin']) document.addEventListener(t, hover, { capture: true, passive: true });
      window.addEventListener('keydown', (e) => {   // the menu behind stays still
        if (!up || e.ctrlKey || e.altKey || e.metaKey) return; e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat && ['Enter', ' ', 'Escape'].indexOf(e.key) >= 0) close();
      }, true);
    },
    sync: function () {   // every frame
      const s = MFMenu.screen(), now = performance.now() / 1000, home = s === 'accueil' || s === 'fresque', there = MFIntro.playing() ? '' : home ? 'home' : MFUI.mode === 'lots' && s === 'sortelle' ? 'lots' : '';
      if (there !== seen) { seen = there; since = now; touched = false; }
      if (up) { if (there !== (up === LETTER ? 'lots' : 'home')) { up = ''; root.hidden = true; } return; }   // called elsewhere: it will come back
      if (there === 'home' && now - since > WAIT && due()) open(GREETING);
      else if (there === 'lots') { if (now - since < DEALT) touched = false; else if (touched) { touched = false; if (letter()) open(LETTER); } }
    },
  };
})();
