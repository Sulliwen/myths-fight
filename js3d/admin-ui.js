/* =====================================================================
 * Myths Fight 3D — admin-ui.js
 * The page « Administration » of the main menu (docs/21), for the accounts marked as such on the server: the players, and starting an account afresh.
 * The server checks the right at each request (server/accounts.mjs): hiding the link is only a courtesy. Shown by js/menu-ui.js (screen 'admin'), which sends here the actions 'adm-…'.
 * ===================================================================== */
const AdminUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), number = (n) => n.toLocaleString(MFI18N.getLang()), day = (t) => new Date(t).toLocaleDateString(MFI18N.getLang());
  let list = null, total = 0, busy = false, error = '', find = '', asked = '', news = '';   // asked: id of the account whose reset waits for a yes, or ALL
  const ALL = '*', EMPTY = { players: [], total: 0 };

  const why = (r) => (r.no === 'right' ? tr("Ce compte n'est pas administrateur.") : r.no === 'auth' ? tr('Reconnectez-vous à votre compte.') : tr('Impossible de joindre le serveur.'));
  async function read() {
    busy = true; const r = await MFAccount.rule('players'); busy = false;
    if (r.no) { error = why(r); list = list || EMPTY.players; } else { error = ''; list = r.players; total = r.total; }
    MFMenu.redraw('admin');
  }
  async function change(action, body, done) {
    if (busy) return; busy = true; asked = ''; news = ''; MFMenu.redraw('admin');
    await MFAccount.look();   // the account of the administrator may be among them: what was just played goes first
    const r = await MFAccount.rule(action, body); if (r.no) error = why(r); else { error = ''; news = done(r.n); }
    await read(); if (!r.no) MFAccount.look();
  }
  const btn = (act, id, label, cls) => `<button type="button" class="${cls || 'mfm-link'}" data-act="adm-${act}" data-id="${esc(id)}"${busy ? ' disabled' : ''}>${esc(label)}</button>`;
  const sure = (id, text) => `<span class="mfa-sure" role="alert">${esc(text)}</span>${btn('reset', id, tr('Oui, réinitialiser'), 'mfd-yes')}${btn('no', '', tr('Annuler'))}`;
  const hidden = (p) => !!find && p.id.indexOf(find) < 0;
  function row(p) {
    const cells = p.blank ? `<td colspan="3" class="is-hint">${esc(tr('Remis à zéro'))}</td>` : `<td>${number(MFProfile.at(p.xp).level)}</td><td>${number(p.cards)}</td><td>${number(p.embers)}</td>`;
    return `<tr data-player="${esc(p.id)}"${hidden(p) ? ' hidden' : ''}><th scope="row">${esc(p.name)}${p.admin ? ` <small>${esc(tr('administrateur'))}</small>` : ''}</th>${cells}<td class="is-date">${esc(day(p.created))}</td><td class="is-date">${esc(day(p.seen))}</td>`
      + `<td class="is-act">${asked === p.id ? sure(p.id, tr('Tout effacer ?')) : (p.undo ? btn('undo', p.id, tr('Rendre sa progression')) : '') + (p.blank ? '' : btn('ask', p.id, tr('Réinitialiser')))}</td></tr>`;
  }
  function page() {
    if (!list && !busy) read();
    const head = [tr('Joueur'), tr('Niveau'), tr('Cartes'), tr('Braises'), tr('Inscription'), tr('Dernière visite')].map((t, i) => `<th scope="col"${i > 3 ? ' class="is-date"' : ''}>${esc(t)}</th>`).join('');
    return `<div class="mfm-bg"><img src="assets/ui/menus/bg-compte.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Administration'))}</h1></header><main class="mfm-panel mfd-admin" tabindex="0">`
      + `<div class="mfd-tools"><h2>${esc(list ? fill(total > 1 ? tr('{0} comptes') : tr('{0} compte'), number(total)) : tr('Comptes'))}</h2><input type="search" data-act="adm-find" maxlength="16" spellcheck="false" autocomplete="off" placeholder="${esc(tr('Chercher un joueur'))}" aria-label="${esc(tr('Chercher un joueur'))}" value="${esc(find)}">${btn('read', '', tr('Actualiser'))}</div>`
      + `<p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || news || (busy ? tr('Connexion…') : total > (list || []).length ? fill(tr('Les {0} derniers venus.'), list.length) : tr("Réinitialiser efface cartes, decks et niveaux. Le nom et le mot de passe restent, et la progression effacée peut être rendue.")))}</p>`
      + (list && list.length ? `<div class="mfd-rows"><table><thead><tr>${head}<td></td></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div><footer>${asked === ALL ? sure(ALL, fill(tr('Effacer la progression de tous les joueurs ({0}) ?'), number(total))) : btn('ask', ALL, tr('Réinitialiser tous les comptes'))}</footer>` : '') + '</main></div>';
  }
  /* Actions of the page. True: to be drawn again. */
  function act(name, id) {
    if (name === 'adm-open') { list = null; asked = ''; news = ''; error = ''; find = ''; return false; }
    if (busy) return false;
    if (name === 'adm-read') { news = ''; read(); return false; }
    if (name === 'adm-ask') asked = id; else if (name === 'adm-no') asked = '';
    else if (name === 'adm-reset') { if (asked !== id) return false; change('restart', id === ALL ? { all: true } : { id: id }, (n) => fill(n > 1 ? tr('{0} comptes remis à zéro.') : tr('{0} compte remis à zéro.'), n)); return false; }
    else if (name === 'adm-undo') { change('restore', { id: id }, (n) => (n ? tr('Progression rendue.') : tr('Rien à rendre.'))); return false; }
    return true;
  }
  /* Typing in the search field: rows are only hidden, so that the field keeps the keyboard. */
  function search(el, root) { find = el.value.trim().toLowerCase(); const by = {}; (list || []).forEach((p) => { by[p.id] = p; }); root.querySelectorAll('[data-player]').forEach((r) => { r.hidden = hidden(by[r.dataset.player]); }); }
  return { page: page, act: act, search: search };
})();
