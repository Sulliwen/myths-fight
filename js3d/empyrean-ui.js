/* =====================================================================
 * Myths Fight 3D — empyrean-ui.js
 * « L'Empyrée » (docs/25): the ranking of the players by glory (js/glory.js), as the server keeps it (server/accounts.mjs, `ranks`). Read with or without an account ; only those who asked are in it (`seat`).
 * Shown by js/menu-ui.js (screen 'empyree'), which sends here the actions 'emp-…'.
 * ===================================================================== */
const EmpyreanUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), number = (n) => n.toLocaleString(MFI18N.getLang());
  let sky = null, busy = false, error = '', whose = null, from = 'menu';   // sky: the last answer of the server ; whose: name of the player it was asked for ; from: the page to go back to
  const STAR = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M24 1l6.4 14.9 16.1 1.4-12.2 10.6 3.7 15.8L24 35.3 10 43.7l3.7-15.8L1.5 17.3l16.1-1.4z"/></svg>';
  const SIGN = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor"><path d="M24 1.5l5 11.6 12.6 1.1-9.6 8.3 2.9 12.3L24 28.300l-10.900 6.500 2.900-12.300-9.600-8.300 12.600-1.100z"/><path d="M11 45.500a7 7 0 0 1-.6-14 9 9 0 0 1 15.800-3.200 8 8 0 0 1 12.300 4.700 6.300 6.300 0 0 1-1 12.500z" stroke="#E9DEC8" stroke-width="2.600"/></svg>';   // a star above the clouds

  async function read() {
    if (busy) return; busy = true; error = ''; if (whose !== MFAccount.name()) sky = null; whose = MFAccount.name();
    if (whose) await MFAccount.look();   // the game just finished counts too
    const r = await MFAccount.ask('ranks', {}); busy = false;
    if (r.no) error = r.no === 'busy' ? tr('Trop de demandes. Réessayez dans une minute.') : tr('Impossible de joindre le serveur.'); else sky = r;
    MFMenu.redraw('empyree');
  }
  async function seat() {
    if (busy || !sky || !sky.me) return; busy = true; error = '';
    const r = await MFAccount.ask('seat', { on: !sky.me.seated }); busy = false;
    if (r.no) { error = r.no === 'auth' ? tr('Reconnectez-vous à votre compte.') : tr('Impossible de joindre le serveur.'); MFMenu.redraw('empyree'); } else { sky.me.seated = r.seated; read(); }
  }

  const join = (label) => `<button type="button" class="mfm-play" data-act="account">${esc(label)}</button>`;
  function mine() {
    const name = MFAccount.name(), me = name && sky && whose === name ? sky.me : null;
    const crest = (rank) => `<div class="mff-crest"><span class="mff-star${rank && rank < 4 ? ' is-' + rank : ''}${rank ? '' : ' is-dim'}">${STAR}<b${rank > 99 ? ' class="is-long"' : ''}>${rank ? number(rank) : ''}</b></span><div><h2>${esc(name || tr('Votre étoile'))}</h2>${me ? `<p>${esc(fill(tr('{0} de gloire'), number(me.glory)))}</p>` : ''}</div></div>`;
    const how = `<p class="is-hint">${esc(tr("La gloire se gagne au combat : c'est l'expérience de vos parties, de vos épreuves et de vos duels en ligne."))}</p>`;
    if (!name) return crest(0) + `<p>${esc(tr('Avec un compte, vous pourrez siéger parmi les autres dieux.'))}</p>${join(tr('Rejoindre les Dieux'))}${how}`;
    if (!me) return crest(0) + how;
    const word = !me.seated ? tr("Un siège vous attend à l'Empyrée. Prenez-le, et les autres joueurs verront votre nom et votre gloire.") : me.rank ? fill(tr('Place {0} sur {1}'), number(me.rank), number(sky.total)) : tr('Terminez une partie pour allumer votre étoile.');
    return crest(me.rank) + `<p>${esc(me.rank === 1 ? tr('Nul ne brille plus haut que vous.') : word)}</p>`
      + `<button type="button" class="mfm-fog" role="switch" data-act="emp-seat" aria-checked="${me.seated}"><span>${esc(tr('Siéger parmi les dieux'))}</span><i class="mfm-toggle" aria-hidden="true"></i></button>${how}`;
  }
  const row = (g) => `<tr class="${g.rank < 4 ? 'is-' + g.rank : ''}${g.me ? ' is-me' : ''}"><td class="mff-rank"><span class="mff-star${g.rank < 4 ? ' is-' + g.rank : ''}">${g.rank < 4 ? STAR : ''}<b>${number(g.rank)}</b></span></td><th scope="row">${esc(g.name)}${g.me ? ` <small>${esc(tr('vous'))}</small>` : ''}</th><td class="is-sky">${esc(FACTIONS[g.sky] ? tr(FACTIONS[g.sky].nom) : '')}</td><td>${number(g.wins)}</td><td class="is-glory">${number(g.glory)}</td></tr>`;
  function gods() {
    if (error && !sky) return `<p role="alert">${esc(error)}</p><button type="button" class="mfm-link" data-act="emp-again">${esc(tr('Réessayer'))}</button>`;
    if (!sky) return `<p role="status">${esc(tr('Chargement…'))}</p>`;
    if (!sky.gods.length) return `<p>${esc(tr("L'Empyrée est encore vide. Le premier siège sera peut-être le vôtre."))}</p>`;
    const head = [[tr('Place'), 'mff-rank'], [tr('Dieu'), ''], [tr('Panthéon favori'), 'is-sky'], [tr('Victoires'), ''], [tr('Gloire'), 'is-glory']];
    return `${error ? `<p role="alert">${esc(error)}</p>` : ''}<div class="mfd-rows" tabindex="0"><table><thead><tr>${head.map(([t, c]) => `<th scope="col"${c ? ` class="${c}"` : ''}>${esc(t)}</th>`).join('')}</tr></thead><tbody>${sky.gods.map(row).join('')}</tbody></table></div>`
      + (sky.total > sky.gods.length ? `<p class="is-hint">${esc(fill(tr('Les {0} plus glorieux, sur {1}.'), number(sky.gods.length), number(sky.total)))}</p>` : '');
  }

  return {
    open: function (mode) { from = mode === 'profil' ? 'profil' : 'menu'; read(); },
    from: () => from,
    /* Main menu « Cartes »: a plate like that of the account, above it. */
    plate: () => (MFAccount.available() ? `<button type="button" class="mfm-join" data-act="emp-open">${SIGN}<span><b>${esc(tr("L'Empyrée"))}</b><small>${esc(tr('Classement des dieux'))}</small></span></button>` : ''),
    /* In the profile: a star beside the name. */
    button: () => (MFAccount.available() ? `<button type="button" class="mff-go" data-act="emp-open" title="${esc(tr("Voir l'Empyrée, le classement des dieux"))}" aria-label="${esc(tr("Voir l'Empyrée, le classement des dieux"))}">${STAR}</button>` : ''),
    act: function (name) { if (name === 'emp-seat') seat(); else if (name === 'emp-again') { read(); MFMenu.redraw('empyree'); } },
    page: function () {
      if (!busy && whose !== MFAccount.name()) read();   // back from the pages of the account
      return `<div class="mfm-bg"><img src="assets/ui/menus/bg-compte.jpg" alt="" draggable="false"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr("L'Empyrée"))}</h1></header><main class="mff"><section class="mfm-panel mff-me">${mine()}</section><section class="mfm-panel mff-gods"><h2>${esc(tr('Les dieux les plus glorieux'))}</h2>${gods()}</section></main></div>`;
    },
  };
})();
