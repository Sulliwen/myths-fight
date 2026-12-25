/* =====================================================================
 * Myths Fight 3D — admin-ui.js
 * The page « Administration » of the main menu (docs/21), for the accounts marked as such on the server: the players, how far they are, starting an account afresh, who is connected and since when, and the problems met by the players (docs/23).
 * The server checks the right at each request (server/accounts.mjs): hiding the link is only a courtesy. Shown by js/menu-ui.js (screen 'admin'), which sends here the actions 'adm-…'.
 * ===================================================================== */
const AdminUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), number = (n) => n.toLocaleString(MFI18N.getLang()), day = (t) => new Date(t).toLocaleDateString(MFI18N.getLang());
  let list = null, total = 0, busy = false, error = '', find = '', asked = '', to = '', news = '';   // to: step chosen for the account `asked`, waiting for a yes ; asked: id of the account whose reset waits for a yes, or ALL
  let reports = null, view = 'players';   // reports: sent by js/report.js, sorted by server/reports.mjs
  let here = null, log = { id: '' }, timer = 0;   // here: visits of everybody (server/visits.mjs) ; log: those of the player whose line is open ; timer: next look at who is connected
  const AGAIN = 30000;
  const ALL = '*', EMPTY = { players: [], total: 0 };

  const why = (r) => (r.no === 'right' ? tr("Ce compte n'est pas administrateur.") : r.no === 'auth' ? tr('Reconnectez-vous à votre compte.') : r.no === 'busy' ? tr('Ce joueur est en train de jouer. Réessayez.') : tr('Impossible de joindre le serveur.'));
  async function read() {
    busy = true; const r = await MFAccount.rule('players'); busy = false;
    if (r.no) { error = why(r); list = list || EMPTY.players; } else { error = ''; list = r.players; total = r.total; }
    MFMenu.redraw('admin');
  }
  async function readReports() {
    busy = true; const r = await MFAccount.rule('reports'); busy = false;
    if (r.no) { error = why(r); reports = reports || []; } else { error = ''; reports = r.reports; }
    MFMenu.redraw('admin');
  }
  async function solved(id) {
    if (busy) return; busy = true; const r = await MFAccount.rule('solved', { id: id }); if (r.no) { busy = false; error = why(r); MFMenu.redraw('admin'); } else readReports();
  }
  const KIND = () => ({ erreur: tr('Erreur'), blocage: tr('Page bloquée'), carte: tr('Carte graphique perdue'), lenteur: tr('Jeu trop lent'), modele: tr('Modèle absent') });
  const when = (t) => new Date(t).toLocaleString(MFI18N.getLang(), { dateStyle: 'short', timeStyle: 'short' });
  /* The words of a report come from a browser we know nothing about: always through esc(). The names of its values stay in French, as in docs/23. */
  function line(r) {
    const ex = r.examples.map((e) => `<dl>${Object.keys(e).map((k) => `<div><dt>${esc(k === 'at' ? tr('Date') : k)}</dt><dd>${esc(k === 'at' ? when(e.at) : e[k])}</dd></div>`).join('')}</dl>`).join('');
    return `<li><details><summary><b>${esc(KIND()[r.kind] || r.kind)}</b><span>${esc(r.what)}</span><small>${esc(fill(r.n > 1 ? tr('{0} fois') : tr('{0} seule fois'), number(r.n)))} · ${esc(when(r.last))} · ${esc(r.build)}</small></summary>${r.where ? `<pre>${esc(r.where)}</pre>` : ''}${ex}</details>${btn('solved', r.id, tr('Réglé'))}</li>`;
  }
  /* --- Visits --- */
  const span = (s) => { const m = Math.floor(s / 60); return m < 1 ? tr("moins d'1 min") : m < 60 ? fill(tr('{0} min'), m) : fill(tr('{0} h {1}'), number(Math.floor(m / 60)), String(m % 60).padStart(2, '0')); };
  const now = (v) => `<b class="mfa-on">${esc(v ? tr('En jeu') : tr('En ligne'))}</b>`;
  function visits(list, names) {
    const cols = [tr('Connexion'), tr('Déconnexion'), tr('Temps connecté'), tr('Temps en jeu')];
    return `<table class="mfa-visits"><thead><tr>${(names ? [tr('Joueur')] : []).concat(cols).map((t) => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>${list.map((v) => `<tr>${names ? `<th scope="row"${v.name ? '' : ' class="is-guest"'}>${esc(v.name || fill(tr('Anonyme {0}'), v.guest))}</th>` : ''}`
      + [esc(when(v.start)), v.online ? now(v.game) : esc(when(v.last)), esc(span((v.last - v.start) / 1000)), esc(span(v.play))].map((t, i) => `<td data-name="${esc(cols[i])}">${t}</td>`).join('') + '</tr>').join('')}</tbody></table>`;
  }
  /* Everybody's. Read again by itself as long as the page shows it. */
  async function readVisits() {
    clearTimeout(timer); const r = await MFAccount.rule('visits'); if (view !== 'visits') return;
    if (r.no) error = why(r); else { error = ''; here = r; }
    MFMenu.redraw('admin'); clearTimeout(timer); timer = setTimeout(again, AGAIN);
  }
  function again() { if (view !== 'visits' || MFUI.mode !== 'admin') return; if (document.hidden) timer = setTimeout(again, AGAIN); else readVisits(); }
  /* Those of one player, under its line. Looking at them is enough for a new player not to be new any more. */
  async function openLog(p) {
    log = { id: p.id }; const r = await MFAccount.rule('visits', { id: p.id }); if (log.id !== p.id) return;
    if (r.no) { log = { id: '' }; error = why(r); } else { log = Object.assign({ id: p.id }, r); if (p.fresh) greet({ id: p.id }, [p]); }
    MFMenu.redraw('admin');
  }
  async function greet(body, who) { const r = await MFAccount.rule('greet', body); if (r.no) error = why(r); else who.forEach((p) => { p.fresh = false; }); MFMenu.redraw('admin'); }
  function connected() {
    if (!here) readVisits();
    const n = here ? here.players + here.guests : 0, some = (v, one, many) => fill(v > 1 ? many : one, number(v));
    return `<div class="mfd-tools"><h2>${esc(!here ? tr('Connexions') : !n ? tr('Personne en ligne') : some(n, tr('{0} joueur en ligne'), tr('{0} joueurs en ligne')))}${n ? ` <small>${esc(some(here.players, tr('{0} inscrit'), tr('{0} inscrits')) + ', ' + some(here.guests, tr('{0} anonyme'), tr('{0} anonymes')))}</small>` : ''}</h2>${btn('read', '', tr('Actualiser'))}</div>`
      + `<p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || (here ? tr('Mis à jour toutes les 30 secondes. Un anonyme joue sans compte : chaque visite reçoit un nouveau numéro.') : tr('Connexion…')))}</p>`
      + (here && here.visits.length ? `<div class="mfd-rows">${visits(here.visits, true)}</div>` : '');
  }
  const tabs = () => `<div class="mfm-seg mfd-views" role="group" aria-label="${esc(tr('Administration'))}">${[['players', tr('Comptes')], ['visits', tr('Connexions')], ['reports', tr('Problèmes signalés')]].map(([id, name]) => `<button type="button" data-act="adm-view" data-id="${id}" aria-pressed="${view === id}">${esc(name)}</button>`).join('')}</div>`;
  function problems() {
    if (!reports && !busy) readReports();
    return `<div class="mfd-tools"><h2>${esc(tr('Problèmes signalés'))}</h2>${btn('read', '', tr('Actualiser'))}</div><p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || (!reports ? tr('Connexion…') : reports.length ? tr('« Réglé » retire la ligne. Elle revient si le problème se reproduit.') : tr('Aucun problème signalé.')))}</p>`
      + (reports && reports.length ? `<ul class="mfd-rows mfd-reports">${reports.map(line).join('')}</ul>` : '');
  }
  async function change(action, body, done) {
    if (busy) return; busy = true; asked = ''; to = ''; news = ''; MFMenu.redraw('admin');
    await MFAccount.look();   // the account of the administrator may be among them: what was just played goes first
    const r = await MFAccount.rule(action, body); if (r.no) error = why(r); else { error = ''; news = done(r.n); }
    await read(); if (!r.no) MFAccount.look();
  }
  const btn = (act, id, label, cls) => `<button type="button" class="${cls || 'mfm-link'}" data-act="adm-${act}" data-id="${esc(id)}"${busy ? ' disabled' : ''}>${esc(label)}</button>`;
  const sure = (id, text) => `<span class="mfa-sure" role="alert">${esc(text)}</span>${btn('reset', id, tr('Oui, réinitialiser'), 'mfd-yes')}${btn('no', '', tr('Annuler'))}`;
  /* The ladder of js/stages.js. Choosing a step only asks: it takes powers back as well as it gives them. */
  const steps = (p) => { const at = MFStages.of(p.steps), on = asked === p.id && to ? to : at; return `<select data-act="adm-stage" data-id="${esc(p.id)}" aria-label="${esc(fill(tr('Avancement de {0}'), p.name))}"${busy ? ' disabled' : ''}>${MFStages.list.map((s) => `<option value="${s.id}"${s.id === on ? ' selected' : ''}>${esc(s.name())}</option>`).join('')}</select>`; };
  const hidden = (p) => !!find && p.id.indexOf(find) < 0;
  function row(p) {
    const cells = p.blank ? `<td colspan="3" class="is-hint">${esc(tr('Remis à zéro'))}</td>` : [[tr('Niveau'), MFProfile.at(p.xp).level], [tr('Cartes'), p.cards], [tr('Braises'), p.embers]].map(([name, n]) => `<td data-name="${esc(name)}">${number(n)}</td>`).join('');
    const open = log.id === p.id;
    return `<tr data-player="${esc(p.id)}"${hidden(p) ? ' hidden' : ''}><th scope="row"><button type="button" class="mfa-who" data-act="adm-log" data-id="${esc(p.id)}" aria-expanded="${open}" title="${esc(tr('Voir ses connexions'))}">${esc(p.name)}</button>${p.fresh ? ` <b class="mfa-new">${esc(tr('Nouveau'))}</b>` : ''}${p.online ? ' ' + now(p.online === 'game') : ''}${p.admin ? ` <small>${esc(tr('administrateur'))}</small>` : ''}</th><td class="is-step">${steps(p)}</td>${cells}<td class="is-date">${esc(day(p.created))}</td><td class="is-date">${esc(day(p.seen))}</td>`
      + `<td class="is-act">${asked === p.id && to ? `<span class="mfa-sure" role="alert">${esc(tr('Changer ?'))}</span>${btn('move', p.id, tr('Oui, changer'), 'mfd-yes')}${btn('no', '', tr('Annuler'))}` : asked === p.id ? sure(p.id, tr('Tout effacer ?')) : (p.undo ? btn('undo', p.id, tr('Rendre sa progression')) : '') + (p.blank ? '' : btn('ask', p.id, tr('Réinitialiser')))}</td></tr>`
      + (!open ? '' : `<tr class="mfa-log" data-player="${esc(p.id)}"${hidden(p) ? ' hidden' : ''}><td colspan="8">${!log.visits ? esc(tr('Connexion…')) : !log.visits.length ? esc(tr('Aucune connexion enregistrée.')) : `<p>${esc(fill(log.n > 1 ? tr('{0} visites en un an. Temps connecté : {1}. Temps en jeu : {2}.') : tr('{0} visite en un an. Temps connecté : {1}. Temps en jeu : {2}.'), number(log.n), span(log.time / 1000), span(log.play)))}${log.n > log.visits.length ? ' ' + esc(fill(tr('Les {0} dernières :'), log.visits.length)) : ''}</p>` + visits(log.visits, false)}</td></tr>`);
  }
  const shell = (inside) => `<div class="mfm-bg"><img src="assets/ui/menus/bg-compte.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Administration'))}</h1></header><main class="mfm-panel mfd-admin" tabindex="0">${tabs()}${inside}</main></div>`;
  function page() {
    if (view === 'reports') return shell(problems());
    if (view === 'visits') return shell(connected());
    if (!list && !busy) read();
    const fresh = (list || []).filter((p) => p.fresh).length;
    const head = [tr('Joueur'), tr('Avancement'), tr('Niveau'), tr('Cartes'), tr('Braises'), tr('Inscription'), tr('Dernière visite')].map((t, i) => `<th scope="col"${i > 4 ? ' class="is-date"' : ''}>${esc(t)}</th>`).join('');
    return shell(`<div class="mfd-tools"><h2>${esc(list ? fill(total > 1 ? tr('{0} comptes') : tr('{0} compte'), number(total)) : tr('Comptes'))}${fresh ? ` <b class="mfa-new">${esc(fill(fresh > 1 ? tr('{0} nouveaux') : tr('{0} nouveau'), number(fresh)))}</b>` : ''}</h2><input type="search" data-act="adm-find" maxlength="16" spellcheck="false" autocomplete="off" placeholder="${esc(tr('Chercher un joueur'))}" aria-label="${esc(tr('Chercher un joueur'))}" value="${esc(find)}">${fresh ? btn('greet', '', tr('Tout marquer comme vu')) : ''}${btn('read', '', tr('Actualiser'))}</div>`
      + `<p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || news || (busy ? tr('Connexion…') : total > (list || []).length ? fill(tr('Les {0} derniers venus.'), list.length) : fresh ? tr('Touchez un nom pour voir ses connexions. Un nouveau joueur perd alors sa pastille.') : tr("L'avancement change les modes ouverts, les quêtes et les pouvoirs gagnés, pas les cartes ni les Braises. Réinitialiser efface tout, sauf le nom et le mot de passe. La progression d'avant peut être rendue.")))}</p>`
      + (list && list.length ? `<div class="mfd-rows"><table><thead><tr>${head}<td></td></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div><footer>${asked === ALL ? sure(ALL, fill(tr('Effacer la progression de tous les joueurs ({0}) ?'), number(total))) : btn('ask', ALL, tr('Réinitialiser tous les comptes'))}</footer>` : ''));
  }
  /* Actions of the page. True: to be drawn again. */
  function act(name, id) {
    if (name === 'adm-view') { if (busy || view === id) return false; view = id; error = ''; news = ''; asked = ''; here = null; return true; }
    if (name === 'adm-open') { list = null; reports = null; here = null; log = { id: '' }; view = 'players'; asked = ''; to = ''; news = ''; error = ''; find = ''; return false; }
    if (busy) return false;
    if (name === 'adm-read') { news = ''; if (view === 'reports') readReports(); else if (view === 'visits') readVisits(); else { log = { id: '' }; read(); } return false; }
    if (name === 'adm-log') { const p = list.find((q) => q.id === id); if (!p) return false; if (log.id === id) log = { id: '' }; else openLog(p); return true; }
    if (name === 'adm-greet') { greet({ all: true }, list); return false; }
    if (name === 'adm-solved') { solved(id); return false; }
    if (name === 'adm-ask') { asked = id; to = ''; } else if (name === 'adm-no') { asked = ''; to = ''; }
    else if (name === 'adm-move') { const s = asked === id && MFStages.get(to), p = list.find((q) => q.id === id); if (s && p) change('stage', { id: id, progress: s.progress, quests: s.quests, won: s.won }, (n) => (n ? fill(tr('{0} passe à l\'étape « {1} ».'), p.name, s.name()) : tr('Ce compte n\'existe plus.'))); return false; }
    else if (name === 'adm-reset') { if (asked !== id) return false; change('restart', id === ALL ? { all: true } : { id: id }, (n) => fill(n > 1 ? tr('{0} comptes remis à zéro.') : tr('{0} compte remis à zéro.'), n)); return false; }
    else if (name === 'adm-undo') { change('restore', { id: id }, (n) => (n ? tr('Progression rendue.') : tr('Rien à rendre.'))); return false; }
    return true;
  }
  /* Another step chosen in the list of a player. True: to be drawn again. */
  function pick(el) { const p = (list || []).find((q) => q.id === el.dataset.id); if (busy || !p) return false; to = el.value === MFStages.of(p.steps) ? '' : el.value; asked = to ? p.id : ''; news = ''; error = ''; return true; }
  /* Typing in the search field: rows are only hidden, so that the field keeps the keyboard. */
  function search(el, root) { find = el.value.trim().toLowerCase(); const by = {}; (list || []).forEach((p) => { by[p.id] = p; }); root.querySelectorAll('[data-player]').forEach((r) => { r.hidden = hidden(by[r.dataset.player]); }); }
  return { page: page, act: act, pick: pick, search: search };
})();
