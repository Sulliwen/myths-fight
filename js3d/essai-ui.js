/* =====================================================================
 * Myths Fight 3D — essai-ui.js
 * The trial of a contribution (docs/28 « Essayer », js/essai.js). In the page of the game, this screen stands in for every menu: a real game with or against it, the sandbox, « Rééquilibrage », the 3D gallery, the full sheet.
 * In the gallery and the sheets (viewer.html, sheets.html), only the bar that says what is being tried and lets one leave.
 * ===================================================================== */
const EssaiUI = (function () {
  const M = 'assets/ui/menus/', html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let foe = '', level = 'mortelle', against = false;
  const foes = () => FACTION_MENU_IDS, rival = () => (foes().indexOf(foe) >= 0 ? foe : foes().find((f) => f !== MFEssai.sky()));
  function page() {
    const o = MFEssai.of(), tile = (id, src, name, text) => `<button type="button" data-act="ess-go" data-id="${id}"><img src="${src}" alt="" draggable="false"><span><b>${html(name)}</b><small>${html(text)}</small></span></button>`;
    const pick = (act, name, opts, now) => `<label>${html(name)}<select data-act="ess-${act}">${opts.map(([v, t]) => `<option value="${v}"${v === now ? ' selected' : ''}>${html(t)}</option>`).join('')}</select></label>`, side = (v, name) => `<button type="button" data-act="ess-side" data-id="${v}" aria-pressed="${against === !!v}">${html(name)}</button>`;
    return `<div class="mfm-bg"><img src="${M}bg-options.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><div class="mfm-page"><header class="mfm-head"><h1>${html(MFMenu.fill(tr('Essai : {0}'), o.name))}</h1><button type="button" class="mfm-link mfk-quit" data-act="ess-quit">${html(tr('Quitter l\'essai'))}</button></header><main class="mfk" tabindex="0">`
      + `<section class="mfm-panel mfd-admin mfk-body"><h2>${html(tr('Une vraie partie'))}</h2><div class="mfk-match"><div class="mfm-seg" role="group" aria-label="${html(tr('Votre camp'))}">${side(0, tr('Jouer avec'))}${side(1, tr('Jouer contre'))}</div>${pick('foe', against ? tr('Votre peuple') : tr('Adversaire'), foes().map((f) => [f, FACTIONS[f].nom]), rival())}${pick('level', tr('Niveau de l\'IA'), Object.keys(AI_LEVELS).map((k) => [k, AI_LEVELS[k].nom]), level)}<button type="button" class="mfd-yes" data-act="ess-go" data-id="partie">${html(tr('Jouer'))}</button></div></section>`
      + `<div class="mfk-tries">${tile('sable', M + 'card-sable.jpg', tr('Bac à sable'), tr('Or illimité, sans adversaire.'))}${tile('reglage', 'assets/ui/cards/pouvoir-pesee.jpg', tr('Rééquilibrage'), tr('Ses chiffres, à régler en direct dans l\'arène.'))}${tile('galerie', M + 'card-galerie.jpg', tr('Galerie 3D'), tr('Chaque être sous tous les angles, avec ses quatre gestes.'))}${tile('fiche', M + 'card-guide.jpg', tr('Fiche complète'), tr('La fiche, telle qu\'elle sera dans le jeu.'))}</div><p class="mfk-aside">${html(tr('Rien n\'est gagné ni perdu ici. Votre vraie progression n\'est pas touchée.'))}</p></main></div>`;
  }
  function act(name, id) {
    const a = name.slice(4); if (a === 'quit') { MFEssai.stop(); return false; } if (a === 'side') { against = id === '1'; return true; } if (a !== 'go') return false; const me = MFEssai.sky();
    if (id === 'partie') { if (against) startGame(rival(), level, me); else startGame(me, level, rival()); } else if (id === 'sable') startSandbox(me, rival()); else if (id === 'reglage') startWorkshop(); else location.href = MFEssai.where(id === 'galerie' ? 'viewer.html' : 'sheets.html'); return false;
  }
  function input(el) { if (el.dataset.act === 'ess-foe') foe = el.value; else if (el.dataset.act === 'ess-level') level = el.value; }
  /* The bar of the two other pages. */
  function bar() {
    const b = document.createElement('div'); b.className = 'mfm mfk-bar'; b.innerHTML = `<b>${html(tr('Essai : {0}').replace('{0}', MFEssai.of().name))}</b><button type="button" data-to="jeu">${html(tr('Jouer'))}</button><button type="button" data-to="fin">${html(tr('Quitter l\'essai'))}</button>`;
    b.addEventListener('click', (e) => { const k = e.target.closest('button'); if (k) { if (k.dataset.to === 'fin') MFEssai.stop(); else location.href = 'index.html'; } }); document.body.appendChild(b);
  }
  if (MFEssai.on() && typeof MFMenu === 'undefined' && parent === window) bar();
  return { page: page, act: act, input: input };
})();
