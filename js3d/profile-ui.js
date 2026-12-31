/* =====================================================================
 * Myths Fight 3D — profile-ui.js
 * The page « Profil » of the main menu (docs/22), and the experience shown at the end of a game. Numbers come from js/profile.js ; shown by js/menu-ui.js (screen 'profil').
 * ===================================================================== */
const ProfileUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), number = (n) => n.toLocaleString(MFI18N.getLang());
  const bar = (now, of, label) => `<i class="mfp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${of}" aria-valuenow="${now}" aria-label="${esc(label)}"><b style="width:${of ? Math.min(100, now / of * 100).toFixed(1) : 0}%"></b></i>`;
  const time = (sec) => { const m = Math.floor(sec / 60); return m < 60 ? fill(tr('{0} min'), m) : fill(tr('{0} h {1} min'), number(Math.floor(m / 60)), m % 60); };

  function me() {
    const L = MFProfile.level(), name = MFAccount.name();
    const account = !MFAccount.available() ? '' : name ? `<p class="is-hint" data-acc-state>${esc(AccountUI.state())}</p><div class="mfp-keys"><button type="button" class="mfm-play is-quiet" data-act="account">${esc(tr('Mon compte'))}</button><button type="button" class="mfm-play is-quiet" data-act="acc-out">${esc(tr('Me déconnecter'))}</button></div>`
      : `<p>${esc(tr('Sans compte, votre progression reste dans ce navigateur.'))}</p><div class="mfp-keys"><button type="button" class="mfm-play" data-act="account" data-id="creer">${esc(tr('Créer un compte'))}</button><button type="button" class="mfm-play is-quiet" data-act="account" data-id="connexion">${esc(tr('Se connecter'))}</button></div>`;
    const ways = [[tr("Victoire contre l'IA"), Object.values(LOTS.ai).map((k) => XP.ai.win * k).join(' / ')], [tr('Victoire en ligne'), XP.duel.win], [tr('Pouvoir divin gagné'), XP.power], [tr("Étape d'une quête"), XP.piece]];
    return `<section class="mfm-panel mfp-me"><div class="mfp-crest">${name ? AccountUI.faceKey('face') : `<span aria-hidden="true">${AccountUI.laurel}<b${L.level > 99 ? ' class="is-long"' : ''}>${L.level}</b></span>`}<div><h2>${esc(name || fill(tr('Niveau {0}'), L.level))}</h2>${name ? `<p>${esc(fill(tr('Niveau {0}'), L.level))}</p>` : ''}${TesterUI.mine(true)}</div>${EmpyreanUI.button()}</div>`
      + `<div>${bar(L.into, L.need, tr('Expérience'))}<p class="mfp-of"><span>${esc(fill(tr("{0} / {1} d'expérience"), number(L.into), number(L.need)))}</span></p></div><p class="is-hint">${esc(fill(tr('Chaque niveau atteint offre {0} Braises, et un point de plus à répartir dans chacun de vos decks.'), XP.embers))}</p>${account}`
      + `<h3>${paintIcon('xp')}${esc(tr("Gagner de l'expérience"))}</h3><dl class="mfp-list">${ways.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>+${v}</dd></div>`).join('')}</dl><p class="is-hint">${esc(fill(tr('Une défaite en rapporte aussi, après {0} minutes de combat.'), XP.after / 60))}</p></section>`;
  }
  function progress() {
    const modes = GAME_MODES.filter((m) => m.available), album = MFCollection.album(), quests = Object.keys(QUESTS).filter((id) => MFQuests.known(id)), sum = (l, f) => l.reduce((a, v) => a + f(v), 0);
    const rows = [[paintIcon('arena') + esc(tr('Modes ouverts')), modes.filter((m) => MFProgress.unlocked(m.id)).length, modes.length], [paintIcon('gate') + esc(tr('Peuples débloqués')), MFCollection.skiesOpen(), Object.keys(CARD_DECKS).length], [paintIcon('owned') + esc(tr('Cartes découvertes')), album.has, album.of]];
    if (MFProgress.unlocked('defi')) rows.push([paintIcon('powers') + esc(tr('Pouvoirs divins gagnés')), MFCollection.powersWon(), sum(Object.values(TRIALS), (l) => l.length)]);
    if (quests.length) rows.push([paintIcon('quest') + esc(tr('Étapes des quêtes')), sum(quests, (id) => MFQuests.done(id)), sum(quests, (id) => QUESTS[id].pieces.length)]);   // only those the player has been told about
    return `<section class="mfm-panel"><h2>${esc(tr('Progression'))}</h2>${rows.map(([t, n, of]) => `<div><p class="mfp-of"><span>${t}</span><b>${number(n)} / ${number(of)}</b></p>${bar(n, of, t.replace(/<svg.*?<\/svg>/, ''))}</div>`).join('')}</section>`;
  }
  function games() {
    const s = MFProfile.stats(), kinds = [[paintIcon('arena') + esc(tr("Contre l'IA")), s.ai], [paintIcon('trial') + esc(tr('Épreuves des dieux')), s.trials], [paintIcon('duel') + esc(tr('Duels en ligne')), s.duel]].filter(([, v], i) => !i || v.won + v.lost), any = kinds.some(([, v]) => v.won + v.lost);
    if (!any) return `<section class="mfm-panel"><h2>${esc(tr('Vos combats'))}</h2><p>${esc(tr("Votre première partie s'inscrira ici."))}</p></section>`;
    const best = Object.keys(s.skies).sort((a, b) => s.skies[b] - s.skies[a])[0];
    const facts = [[paintIcon('time') + esc(tr('Temps de jeu')), time(s.time)], [paintIcon('kills') + esc(tr('Créatures vaincues')), number(s.kills)], [paintIcon('tower') + esc(tr('Tours bâties')), number(s.towers)]].concat(best ? [[paintIcon('gate') + esc(tr('Peuple favori')), FACTIONS[best].nom]] : []);
    return `<section class="mfm-panel"><h2>${esc(tr('Vos combats'))}</h2><table><thead><tr><td></td><th scope="col">${paintIcon('victory')}${esc(tr('Gagnés'))}</th><th scope="col">${paintIcon('defeat')}${esc(tr('Perdus'))}</th></tr></thead><tbody>${kinds.map(([t, v]) => `<tr><th scope="row">${t}</th><td>${number(v.won)}</td><td>${number(v.lost)}</td></tr>`).join('')}</tbody></table>`
      + `<dl class="mfp-list">${facts.map(([t, v]) => `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${s.old ? `<p class="is-hint">${esc(fill(tr('Tout est compté depuis le {0}. Avant, seules vos victoires étaient connues.'), new Date(s.since).toLocaleDateString(MFI18N.getLang(), { day: 'numeric', month: 'long', year: 'numeric' })))}</p>` : ''}</section>`;
  }

  return {
    page: () => `<div class="mfm-bg"><img src="assets/ui/menus/bg-profil.jpg" alt="" draggable="false"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Profil'))}</h1></header><main class="mfp" tabindex="0">${me()}${progress()}<div class="mfp-side">${MeUI.doors()}${games()}</div></main></div>`,
    /* End of a game: `x` is what MFProfile.over() returned. A line of the sheet (js3d/end-ui.js), or null. */
    gain: function (x) {
      if (!x || !(x.gain || x.embers)) return null; const up = x.to.level > x.from.level, pc = (l) => +(l.into / l.need * 100).toFixed(1);
      return { level: x.to.level, title: up ? fill(tr('Niveau {0} atteint !'), x.to.level) : fill(tr('Niveau {0}'), x.to.level), bar: { from: up ? 0 : pc(x.from), to: pc(x.to) }, note: fill(tr("{0} / {1} d'expérience"), number(x.to.into), number(x.to.need)), more: up ? [fill(tr('Points par deck : {0}'), x.to.level)] : [], value: x.gain ? '+' + number(x.gain) : '' };
    },
  };
})();
