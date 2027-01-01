/* =====================================================================
 * Myths Fight 3D — admin-ui.js
 * The page « Administration » of the main menu (docs/21), for the accounts marked as such on the server: the players, how far they are, what to unlock for them (js/unlocks.js), starting an account afresh, who is connected and since when, and the problems met by the players (docs/23).
 * The server checks the right at each request (server/accounts.mjs): hiding the link is only a courtesy. Shown by js/menu-ui.js (screen 'admin'), which sends here the actions 'adm-…'.
 * ===================================================================== */
const AdminUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), number = (n) => n.toLocaleString(MFI18N.getLang()), day = (t) => new Date(t).toLocaleDateString(MFI18N.getLang());
  let list = null, total = 0, busy = false, error = '', asked = '', to = '', news = '';   // to: step chosen for the account `asked`, waiting for a yes ; asked: id of the account whose reset waits for a yes, or ALL
  let reports = null, view = 'players';   // reports: sent by js/report.js, sorted by server/reports.mjs
  let here = null, log = { id: '' }, timer = 0, trip = '';   // trip: the visit whose activities are shown ; here: visits of everybody (server/visits.mjs) ; log: those of the player whose line is open ; timer: next look at who is connected
  let asks = null, words = null;   // testers and those who ask to be one ; what the testers wrote (server/testers.mjs)
  const SEEN = 'mythfight_admin_words', seen = () => { try { return +localStorage.getItem(SEEN) || 0; } catch (e) { return 0; } };   // number of the last message read on this browser
  let chest = null;   // the menu of what to unlock, in place of the list: { id: of a player, or ALL, held: choices the player already has (null: not known yet), picks, sure: '', 'some' or 'all', waiting for a yes }
  const AGAIN = 30000;
  const SIZES = [25, 50, 100], plain = () => ({ find: '', sort: '', down: false, page: 0, only: {} });
  let size = SIZES[0], looks = {};   // looks: how each tab is searched, filtered, sorted and turned ; size: lines a page, the same for all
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
  /* --- Testers (docs/21) --- */
  async function readTesters() {
    busy = true; const r = await MFAccount.rule('testers'); busy = false;
    if (r.no) { error = why(r); asks = asks || []; } else { error = ''; asks = r.players; MFAccount.done({ asks: asks.filter((p) => p.tester === 2).length }); }
    MFMenu.redraw('admin');
  }
  async function readWords() {
    busy = true; const r = await MFAccount.rule('words'); busy = false;
    if (r.no) { error = why(r); words = words || []; } else {
      error = ''; const last = seen(); words = r.words.map((w) => Object.assign(w, { fresh: w.id > last })); const top = words.reduce((m, w) => Math.max(m, w.id), last);
      try { localStorage.setItem(SEEN, top); } catch (e) {} MFAccount.done({ words: words.length });
    }
    MFMenu.redraw('admin');
  }
  /* tester: 1 yes, 3 refused, 0 no longer. */
  async function decide(id, tester) {
    if (busy) return; busy = true; const r = await MFAccount.rule('decide', { id: id, tester: tester }); busy = false; if (r.no) { error = why(r); MFMenu.redraw('admin'); return; }
    const p = (list || []).find((q) => q.id === id); if (p && r.n) p.tester = tester; if (view === 'testers') readTesters(); else { asks = null; MFMenu.redraw('admin'); }
  }
  async function settle(id) { if (busy) return; busy = true; const r = await MFAccount.rule('settle', { id: id }); busy = false; if (r.no) { error = why(r); MFMenu.redraw('admin'); } else readWords(); }
  function testers() {
    if (!asks && !busy) readTesters();
    const l = asks || [], want = l.filter((p) => p.tester === 2), have = l.filter((p) => p.tester === 1), part = (title, rows) => (rows.length ? `<tbody><tr class="mfa-group"><th colspan="4" scope="rowgroup">${esc(title)} <small>${number(rows.length)}</small></th></tr>${rows.join('')}</tbody>` : '');
    const line = (p, acts) => `<tr><th scope="row">${esc(p.name)}</th><td class="mfz-said">${esc(p.note)}</td><td class="is-date">${esc(when(p.at))}</td><td class="is-act">${acts}</td></tr>`;
    return `<div class="mfd-tools"><h2>${esc(tr('Contributeurs'))}</h2>${icon('read', '', 'fresh', tr('Actualiser'), busy)}</div><p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || (!asks ? tr('Connexion…') : l.length ? tr("Un contributeur a une progression d'essai, séparée de la vraie, les outils Debug et le Rééquilibrage. Il ne voit pas cette page.") : tr("Aucune demande. Vous pouvez aussi nommer un contributeur depuis « Comptes », en touchant son nom.")))}</p>`
      + (l.length ? `<div class="mfd-rows"><table>${part(tr('Demandes'), want.map((p) => line(p, btn('decide', '1.' + p.id, tr('Accepter'), 'mfd-yes') + btn('decide', '3.' + p.id, tr('Refuser')))))}${part(tr('Contributeurs'), have.map((p) => line(p, btn('decide', '0.' + p.id, tr('Retirer')))))}</table></div>` : '');
  }
  const WORD = () => ({ souci: tr('Problème'), idee: tr('Idée'), reglages: tr('Réglages') });
  /* Written by a player: always through esc(), like the reports. */
  function said(w) {
    const text = w.text || w.data.split('\n').slice(0, 3).join(' '), dl = `<dl>${Object.keys(w.ctx).map((k) => `<div><dt>${esc(k)}</dt><dd>${esc(w.ctx[k])}</dd></div>`).join('')}</dl>`;
    return `<li><details><summary><b>${esc(WORD()[w.kind] || w.kind)}</b><span>${esc(text.length > 140 ? text.slice(0, 140) + '…' : text)}</span><small>${esc(w.name)} · ${esc(when(w.at))} · ${esc(w.build)}</small>${w.fresh ? ` <b class="mfa-new">${esc(tr('Nouveau'))}</b>` : ''}</summary>${w.text ? `<p class="mfz-said">${esc(w.text)}</p>` : ''}${w.data ? `<pre>${esc(w.data)}</pre>${btn('copy', w.id, tr('Copier les réglages'))}` : ''}${dl}</details>${btn('settle', w.id, tr('Réglé'))}</li>`;
  }
  function wordsPage() {
    if (!words && !busy) readWords();
    return `<div class="mfd-tools"><h2>${esc(tr('Messages des contributeurs'))}</h2>${icon('read', '', 'fresh', tr('Actualiser'), busy)}</div><p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || (!words ? tr('Connexion…') : words.length ? tr('« Réglé » efface le message pour de bon.') : tr('Aucun message.')))}</p>` + table();
  }
  function copy(id) { const w = words.find((o) => o.id === id), no = () => window.prompt(tr('Copier les réglages'), w.data); if (navigator.clipboard) navigator.clipboard.writeText(w.data).then(() => toast(tr('Liste copiée')), no); else no(); }
  const KIND = () => ({ erreur: tr('Erreur'), blocage: tr('Page bloquée'), carte: tr('Carte graphique perdue'), lenteur: tr('Jeu trop lent'), modele: tr('Modèle absent') });
  const when = (t) => new Date(t).toLocaleString(MFI18N.getLang(), { dateStyle: 'short', timeStyle: 'short' });
  /* The words of a report come from a browser we know nothing about: always through esc(). The names of its values stay in French, as in docs/23. */
  function line(r) {
    const ex = r.examples.map((e) => `<dl>${Object.keys(e).map((k) => `<div><dt>${esc(k === 'at' ? tr('Date') : k)}</dt><dd>${esc(k === 'at' ? when(e.at) : e[k])}</dd></div>`).join('')}</dl>`).join('');
    return `<li><details><summary><b>${esc(KIND()[r.kind] || r.kind)}</b><span>${esc(r.what)}</span><small>${esc(fill(r.n > 1 ? tr('{0} fois') : tr('{0} seule fois'), number(r.n)))} · ${esc(when(r.last))} · ${esc(r.build)}</small></summary>${r.where ? `<pre>${esc(r.where)}</pre>` : ''}${ex}</details>${btn('solved', r.id, tr('Réglé'))}</li>`;
  }
  /* --- Search, filters, order and pages, the same for the three tabs. All of it is done here, on what the server sent (its limits: docs/21). --- */
  const who = (v) => v.name || fill(tr('Anonyme {0}'), v.guest), today = () => new Date().setHours(0, 0, 0, 0), days = (n) => Date.now() - n * 86400000, step = (p) => MFStages.list.findIndex((s) => s.id === MFStages.of(p.steps));
  const present = (rows, of) => rows.map(of).filter((v, i, l) => l.indexOf(v) === i);
  /* rows ; text: what is searched ; first: name of the order of the server ; cols: [id, name, value, true when the greatest come first] ; only: filters, id: [name, choice of all, [choice, name, test]…] ; groups: [name, test]…, kept apart whatever the order. */
  const LISTS = {
    players: () => ({ rows: list || [], ask: tr('Chercher un joueur'), text: (p) => p.id, first: tr("Nouveaux d'abord"), groups: [[tr('Administrateurs'), (p) => !!p.admin], [tr('Joueurs'), (p) => !p.admin]],
      cols: [['name', tr('Joueur'), (p) => p.name], ['step', tr('Avancement'), step, true], ['level', tr('Niveau'), (p) => p.xp, true], ['cards', tr('Cartes'), (p) => p.cards, true], ['embers', tr('Braises'), (p) => p.embers, true], ['created', tr('Inscription'), (p) => p.created, true], ['seen', tr('Dernière visite'), (p) => p.seen, true]],
      only: { state: [tr('Joueurs'), tr('Tous les joueurs'), ['online', tr('En ligne'), (p) => !!p.online], ['fresh', tr('Nouveaux'), (p) => p.fresh], ['blank', tr('Remis à zéro'), (p) => p.blank], ['undo', tr('Progression à rendre'), (p) => p.undo], ['tester', tr('Contributeurs'), (p) => p.tester === 1], ['admin', tr('Administrateurs'), (p) => p.admin]],
        step: [tr('Avancement'), tr('Tout avancement'), ...present(list || [], step).sort((a, b) => a - b).map((i) => [MFStages.list[i].id, MFStages.list[i].name(), (p) => step(p) === i])] } }),
    visits: () => ({ rows: here ? here.visits : [], ask: tr('Chercher un joueur'), text: who, first: tr("En ligne d'abord"),
      cols: [['name', tr('Joueur'), who], ['start', tr('Connexion'), (v) => v.start, true], ['last', tr('Déconnexion'), (v) => (v.online ? Infinity : v.last), true], ['', tr('Activité')], ['time', tr('Temps connecté'), (v) => v.last - v.start, true], ['play', tr('Temps en jeu'), (v) => v.play, true]],
      only: { who: [tr('Joueurs'), tr('Tous les joueurs'), ['account', tr('Inscrits'), (v) => !!v.name], ['guest', tr('Anonymes'), (v) => !v.name]],
        state: [tr('Visites'), tr('Toutes les visites'), ['online', tr('En ligne'), (v) => v.online], ['played', tr('Ont joué'), (v) => v.play > 0], ['idle', tr("N'ont pas joué"), (v) => !v.play]],
        since: [tr('Dates'), tr('Toutes les dates'), ['day', tr("Aujourd'hui"), (v) => v.last >= today()], ['week', tr('7 derniers jours'), (v) => v.last >= days(7)], ['month', tr('30 derniers jours'), (v) => v.last >= days(30)]] } }),
    words: () => ({ rows: words || [], ask: tr('Chercher un message'), text: (w) => w.name + ' ' + w.text + ' ' + w.data, first: tr("Plus récents d'abord"),
      cols: [['at', tr('Date'), (w) => w.at, true], ['kind', tr('Type'), (w) => WORD()[w.kind] || w.kind], ['name', tr('Joueur'), (w) => w.name], ['build', tr('Version'), (w) => w.build]],
      only: { kind: [tr('Type'), tr('Tous les types'), ...present(words || [], (w) => w.kind).map((k) => [k, WORD()[k] || k, (w) => w.kind === k])], name: [tr('Joueurs'), tr('Tous les joueurs'), ...present(words || [], (w) => w.name).map((n) => [n, n, (w) => w.name === n])] } }),
    reports: () => ({ rows: reports || [], ask: tr('Chercher un problème'), text: (r) => r.what + ' ' + (r.where || ''), first: tr("Plus récents d'abord"),
      cols: [['n', tr('Nombre de fois'), (r) => r.n, true], ['kind', tr('Type'), (r) => KIND()[r.kind] || r.kind], ['build', tr('Version'), (r) => r.build], ['begun', tr('Première fois'), (r) => r.first, true], ['last', tr('Dernière fois'), (r) => r.last, true]],
      only: { kind: [tr('Type'), tr('Tous les types'), ...present(reports || [], (r) => r.kind).map((k) => [k, KIND()[k] || k, (r) => r.kind === k])],
        build: [tr('Version'), tr('Toutes les versions'), ...present(reports || [], (r) => r.build).map((b) => [b, b, (r) => r.build === b])] } }),
  };
  const look = () => looks[view] || (looks[view] = plain());
  const flat = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const compare = (a, b) => (typeof a === 'string' ? a.localeCompare(b, MFI18N.getLang(), { numeric: true, sensitivity: 'base' }) : a < b ? -1 : a > b ? 1 : 0);
  /* What a tab shows: { rows: of the page, n: found, from, groups: [name, rows of the page, found]… }. A choice that no longer exists (nobody left at that step) filters nothing. */
  function sift(L, o) {
    const f = flat(o.find.trim()), tests = Object.keys(L.only).map((k) => L.only[k].slice(2).find((c) => c[0] === o.only[k])).filter(Boolean), col = o.sort && L.cols.find((c) => c[0] === o.sort);
    const l = L.rows.filter((r) => (!f || flat(L.text(r)).indexOf(f) >= 0) && tests.every((c) => c[2](r)));
    if (col) l.sort((a, b) => (o.down ? -1 : 1) * compare(col[2](a), col[2](b)));   // equal lines keep the order of the server
    const parts = (L.groups || []).map(([name, test]) => [name, l.filter(test)]), all = L.groups ? [].concat(...parts.map((g) => g[1])) : l;
    o.page = Math.max(0, Math.min(o.page, Math.ceil(all.length / size) - 1));   // fewer lines than before
    const rows = all.slice(o.page * size, (o.page + 1) * size);
    return { rows: rows, n: all.length, from: o.page * size, groups: parts.map(([name, g]) => [name, rows.filter((r) => g.indexOf(r) >= 0), g.length]).filter((g) => g[1].length) };
  }
  const narrowed = (L, o) => !!o.find.trim() || Object.keys(L.only).some((k) => L.only[k].slice(2).some((c) => c[0] === o.only[k]));
  const ICON = { fresh: '<path d="M19.5 12A7.5 7.5 0 1 1 17 6.4M17.5 2.5V7H13"/>', undo: '<path d="M9 14L4 9L9 4M4 9H14.5A5.5 5.5 0 0 1 14.5 20H10"/>', wipe: '<path d="M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16"/>', greet: '<path d="M2 13L7 18L17 7M12 17L13 18L23 7"/>', up: '<path d="M12 19V6M6 11.5L12 5.5L18 11.5"/>', down: '<path d="M12 5V18M6 12.5L12 18.5L18 12.5"/>', none: '<path d="M8 9.5L12 5.5L16 9.5M8 14.5L12 18.5L16 14.5"/>', start: '<path d="M18 5L11 12L18 19M6 5V19"/>', back: '<path d="M15 5L8 12L15 19"/>', next: '<path d="M9 5L16 12L9 19"/>', end: '<path d="M6 5L13 12L6 19M18 5V19"/>', clear: '<path d="M4 5H20L14 12.5V19L10 17V12.5ZM3 21L21 3"/>' };
  const draw = (k) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
  const icon = (act, id, k, name, off) => `<button type="button" class="mfa-key" data-act="adm-${act}" data-id="${esc(id)}" title="${esc(name)}" aria-label="${esc(name)}"${off ? ' disabled' : ''}>${draw(k)}</button>`;
  const choice = (act, id, name, options, on) => `<select data-act="adm-${act}" data-id="${esc(id)}" aria-label="${esc(name)}" title="${esc(name)}"${on ? ' class="is-on"' : ''}>${options.map(([v, t]) => `<option value="${esc(v)}"${v === on ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  /* The head of a table: a touch sorts, a second one the other way round, a third one goes back to the order of the server. */
  const heads = (L, o) => L.cols.map(([id, name]) => `<th scope="col"${o.sort === id && id ? ` aria-sort="${o.down ? 'descending' : 'ascending'}"` : ''}${id === 'created' || id === 'seen' ? ' class="is-date"' : ''}>${id ? `<button type="button" data-act="adm-sort" data-id="${id}" title="${esc(fill(tr('Trier par : {0}'), name))}">${esc(name)}${draw(o.sort !== id ? 'none' : o.down ? 'down' : 'up')}</button>` : esc(name)}</th>`).join('');
  /* The list of orders stands for the heads of the table, where there are none: problems, and a phone held upright (menus.css). */
  function bar(L, o) {
    return `<div class="mfa-bar"><input type="search" data-act="adm-find" data-id="" maxlength="60" spellcheck="false" autocomplete="off" placeholder="${esc(L.ask)}" aria-label="${esc(L.ask)}" value="${esc(o.find)}">`
      + Object.keys(L.only).map((k) => choice('only', k, L.only[k][0], [['', L.only[k][1]], ...L.only[k].slice(2)], L.only[k].slice(2).some((c) => c[0] === o.only[k]) ? o.only[k] : '')).join('')
      + `<span class="mfa-order${view === 'reports' || view === 'words' ? ' is-kept' : ''}">${choice('order', '', tr('Ordre'), [['', L.first], ...L.cols.filter((c) => c[0])], o.sort)}${o.sort ? icon('turn', '', o.down ? 'down' : 'up', o.down ? tr('Ordre décroissant') : tr('Ordre croissant')) : ''}</span>`
      + `<span class="mfa-clear"${narrowed(L, o) ? '' : ' hidden'}>${icon('clear', '', 'clear', tr('Effacer la recherche et les filtres'))}</span></div>`;
  }
  /* From which line to which, and the pages when there are several. more: what else the foot of the list holds. */
  function foot(L, o, S, more) {
    const last = Math.ceil(S.n / size) - 1, all = L.rows.length;
    return `<footer>${S.n ? `<nav class="mfa-pages" aria-label="${esc(tr('Pages'))}"><span role="status">${esc(fill(tr('{0} à {1} sur {2}'), number(S.from + 1), number(S.from + S.rows.length), number(S.n)))}${S.n < all ? ' ' + esc(fill(tr('({0} en tout)'), number(all))) : ''}</span>`
      + (last > 0 ? icon('page', 'start', 'start', tr('Première page'), !o.page) + icon('page', 'back', 'back', tr('Page précédente'), !o.page) + `<b>${esc(fill(tr('Page {0} sur {1}'), number(o.page + 1), number(last + 1)))}</b>` + icon('page', 'next', 'next', tr('Page suivante'), o.page === last) + icon('page', 'end', 'end', tr('Dernière page'), o.page === last) : '')
      + (S.n > SIZES[0] ? choice('size', '', tr('Lignes par page'), SIZES.map((n) => [String(n), fill(tr('{0} par page'), n)]), String(size)) : '') + '</nav>' : ''}${more || ''}</footer>`;
  }
  /* The lines and the foot, drawn again alone while a search is being typed. */
  function lines() {
    const L = LISTS[view](), o = look(), S = sift(L, o); if (!L.rows.length) return '';
    const none = `<p class="mfd-word">${esc(tr('Aucun résultat.'))}</p>`;
    if (view === 'reports') return (S.n ? `<ul class="mfd-rows mfd-reports">${S.rows.map(line).join('')}</ul>` : none) + foot(L, o, S);
    if (view === 'words') return (S.n ? `<ul class="mfd-rows mfd-reports">${S.rows.map(said).join('')}</ul>` : none) + foot(L, o, S);
    if (view === 'visits') return (S.n ? `<div class="mfd-rows">${visits(S.rows, heads(L, o))}</div>` : none) + foot(L, o, S);
    /* What is done to all the players is not offered under a list that shows some of them only: it would be taken for those. */
    const all = narrowed(L, o) ? '' : (asked === ALL ? '' : btn('chest', ALL, tr('Débloquer pour tous les joueurs'))) + (asked === ALL ? sure(ALL, fill(tr('Effacer la progression de tous les joueurs ({0}) ?'), number(total))) : btn('ask', ALL, tr('Réinitialiser tous les comptes')));
    return (S.n ? `<div class="mfd-rows"><table><thead><tr>${heads(L, o)}<td></td></tr></thead>${S.groups.map(([name, rows, n]) => `<tbody><tr class="mfa-group${rows[0].admin ? ' is-chiefs' : ''}"><th colspan="8" scope="rowgroup">${esc(name)} <small>${number(n)}</small></th></tr>${rows.map(row).join('')}</tbody>`).join('')}</table></div>` : none) + foot(L, o, S, all);
  }
  const table = () => { const L = LISTS[view](); return L.rows.length ? bar(L, look()) + `<div class="mfa-list">${lines()}</div>` : ''; };
  /* Another choice of lines: a question asked about one of them goes, and the list starts from its top. Where the whole page scrolls (phones), turning a page goes back to the head of the list. */
  function moved(stay) { if (!stay) look().page = 0; asked = ''; to = ''; news = ''; document.querySelectorAll('.mfd-admin .mfd-rows').forEach((e) => { e.scrollTop = 0; }); if (stay) document.querySelectorAll('.mfa-bar').forEach((e) => { const m = e.parentNode; m.scrollTop += e.getBoundingClientRect().top - m.getBoundingClientRect().top - 8; }); return true; }

  /* --- Visits --- */
  const span = (s) => { const m = Math.floor(s / 60); return m < 1 ? tr("moins d'1 min") : m < 60 ? fill(tr('{0} min'), m) : fill(tr('{0} h {1}'), number(Math.floor(m / 60)), String(m % 60).padStart(2, '0')); };
  /* The screens, as named by place() (js3d/main3d.js). In a game: its kind, after what is going on there. */
  const GAMES = () => ({ spectateur: tr('En spectateur'), arene: tr("Dans l'Arène"), duel: tr('Dans un duel en ligne'), epreuve: tr('Dans un défi des dieux'), introduction: tr("Dans l'introduction"), sable: tr('Dans le Bac à sable'), atelier: tr('En rééquilibrage'), essai: tr('En partie d’essai') });
  const DURING = () => ({ jeu: '{0}', attente: tr('{0} (chargement)'), pause: tr('{0} (en pause)'), fin: tr('{0} (écran de fin)') });
  const PLACES = () => ({ accueil: tr('Menu principal'), fresque: tr('Menu principal'), choix: tr("Salon de l'Arène"), multi: tr('Salon multijoueur'), sable: tr('Salon du Bac à sable'), defis: tr('Page Défi des dieux'), journal: tr('Journal des quêtes'), temple: tr("Au temple d'Héliopolis"), verites: tr('Dans la salle des Deux Vérités'), brasserie: tr('Dans la brasserie'), delphes: tr('Au sanctuaire de Delphes'), pronaia: tr('Dans le temple d\'Athéna'), naimisha: tr('Dans la forêt de Naimisha'), uppsala: tr('À Uppsala'),
    decks: tr('Dans Decks'), collection: tr('Dans la Collection'), lignee: tr('Arbre de compétences'), sortelle: tr('Chez la Cartomancienne'), facons: tr('Leçon des decks'), lecon: tr('Leçon des decks'),
    codex: tr('Dans le Codex'), histoire: tr('Codex : Histoire'), guide: tr('Codex : Guide'), archives: tr('Codex : Archives'), galerie: tr('Dans la Galerie 3D'), art: tr("Dans la Galerie d'art"), fiches: tr('Dans les fiches complètes'), film: tr("Vidéo d'introduction"),
    profil: tr('Page Profil'), empyree: tr("À l'Empyrée"), amis: tr('Page Amis'), compte: tr('Page du compte'), options: tr('Dans les Options'), admin: tr('Administration'), testeur: tr("Dans l'Atelier du contributeur"), forge: tr('Crée une contribution'), conseil: tr('Au conseil'), essai: tr('Essaie une contribution'),
    recompense: tr('Découvre une récompense'), arrivee: tr('Découvre une lignée'), cadeau: tr('Choisit son cadeau'), butin: tr('Pioche son butin'), guet: tr('Voit ses cartes prises'), vol: tr('Voit ses cartes prises'),
    athena: tr('Écoute une quête'), dieu: tr('Se fait défier par un dieu'), jugement: tr('Choisit une déesse'), reprise: tr('Partie à reprendre'), absent: tr('Onglet caché') });
  /* Said by a browser we know nothing about, or by a page of another version: nothing is shown without words for it. */
  function where(place) {
    const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : ''), [d, kind] = String(place || '').split('-'), g = kind ? own(GAMES(), kind) : '', w = kind ? own(DURING(), d) : own(PLACES(), d);
    return kind ? (g && w ? fill(w, g) : '') : w;
  }
  const now = (v) => `<b class="mfa-on">${esc(v ? tr('En jeu') : tr('En ligne'))}</b>`;
  /* What was done during a visit, from its first screen to the last (js/visits.js): 'place:seconds' one after the other. Kept a month. */
  const few = (s) => (s < 60 ? fill(tr('{0} s'), Math.max(0, Math.round(s))) : span(s)), clock = (t) => new Date(t).toLocaleTimeString(MFI18N.getLang(), { timeStyle: 'short' });
  function journey(v) {
    const l = v.path.split(',').map((s) => ({ place: s.split(':')[0], t: +s.split(':')[1] })), end = (v.last - v.start) / 1000, cols = [tr('Heure'), tr('Activité'), tr('Durée')];
    if (!v.online && l[l.length - 1].place === 'absent') l.pop();   // the page was closed: this is the end of the visit
    const rows = l.map((s, i) => [clock(v.start + s.t * 1000), where(s.place) || tr('Autre écran'), few((i + 1 < l.length ? l[i + 1].t : end) - s.t)]); if (!v.online) rows.push([clock(v.last), tr('Déconnexion'), '']);
    return `<table class="mfa-visits mfa-way"><thead><tr>${cols.map((t) => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((t, i) => `<td data-name="${esc(cols[i])}">${esc(t)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  /* names: everybody's, with who it is and what they are doing now ; the head of the table, then. The first cell of a line opens what was done during the visit, when it is known. */
  function visits(list, names) {
    const cols = [tr('Connexion'), tr('Déconnexion')].concat(names ? [tr('Activité')] : [], [tr('Temps connecté'), tr('Temps en jeu')]), key = (v) => (v.name || v.guest || '') + '-' + v.start;
    const first = (v, text) => (v.path ? `<button type="button" class="mfa-who" data-act="adm-trip" data-id="${esc(key(v))}" aria-expanded="${trip === key(v)}" title="${esc(tr('Voir ses activités'))}">${esc(text)}</button>` : esc(text));
    return `<table class="mfa-visits"><thead><tr>${names || cols.map((t) => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>${list.map((v) => `<tr>${names ? `<th scope="row"${v.name ? '' : ' class="is-guest"'}>${first(v, who(v))}</th>` : ''}`
      + [names ? esc(when(v.start)) : first(v, when(v.start)), v.online ? now(v.game) : esc(when(v.last)), ...(names ? [v.online ? esc(where(v.place)) : ''] : []), esc(span((v.last - v.start) / 1000)), esc(span(v.play))].map((t, i) => `<td data-name="${esc(cols[i])}">${t}</td>`).join('') + '</tr>' + (v.path && trip === key(v) ? `<tr class="mfa-log"><td colspan="${cols.length + (names ? 1 : 0)}">${journey(v)}</td></tr>` : '')).join('')}</tbody></table>`;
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
    return `<div class="mfd-tools"><h2>${esc(!here ? tr('Connexions') : !n ? tr('Personne en ligne') : some(n, tr('{0} joueur en ligne'), tr('{0} joueurs en ligne')))}${n ? ` <small>${esc(some(here.players, tr('{0} inscrit'), tr('{0} inscrits')) + ', ' + some(here.guests, tr('{0} anonyme'), tr('{0} anonymes')))}</small>` : ''}</h2>${icon('read', '', 'fresh', tr('Actualiser'), busy)}</div>`
      + `<p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || (here ? tr("Mis à jour toutes les 30 secondes. Touchez un nom souligné pour voir ce qu'a fait le joueur pendant cette visite. Un anonyme joue sans compte : chaque visite reçoit un nouveau numéro.") : tr('Connexion…')))}</p>`
      + table();
  }
  const TABS = () => [['players', tr('Comptes'), paintIcon('victory')], ['visits', tr('Connexions'), paintIcon('time')], ['testers', tr('Contributeurs'), TesterUI.sign()], ['words', tr('Messages'), paintIcon('voice')], ['reports', tr('Problèmes signalés'), paintIcon('burn')]];
  const tabs = () => `<div class="mfa-tabs" role="group" aria-label="${esc(tr('Administration'))}">${TABS().map(([id, name, art]) => { const t = MFAccount.todo() || {}, n = id === 'testers' ? t.asks : id === 'words' ? t.words : 0; return `<button type="button" data-act="adm-view" data-id="${id}" aria-pressed="${view === id}">${art}<span>${esc(name)}</span>${n ? `<em>${number(n)}</em>` : ''}</button>`; }).join('')}</div>`;
  /* The accounts in four numbers. Each one shows its players, and all of them again when touched twice. */
  function figures() {
    const l = list || [], on = (LISTS.players().only.state.slice(2).find((c) => c[0] === look().only.state) || [''])[0], n = (test) => (list ? number(l.filter(test).length) : '…');
    return `<div class="mfa-figs" role="group" aria-label="${esc(tr('Joueurs'))}">${[['', tr('Comptes'), list ? number(total) : '…'], ['online', tr('En ligne'), n((p) => !!p.online)], ['fresh', tr('Nouveaux'), n((p) => p.fresh)], ['tester', tr('Contributeurs'), n((p) => p.tester === 1)]].map(([id, name, v]) => `<button type="button" data-act="adm-fig" data-id="${id}" aria-pressed="${on === id}"><b>${v}</b><span>${esc(name)}</span></button>`).join('')}</div>`;
  }
  function problems() {
    if (!reports && !busy) readReports();
    return `<div class="mfd-tools"><h2>${esc(tr('Problèmes signalés'))}</h2>${icon('read', '', 'fresh', tr('Actualiser'), busy)}</div><p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || (!reports ? tr('Connexion…') : reports.length ? tr('« Réglé » retire la ligne. Elle revient si le problème se reproduit.') : tr('Aucun problème signalé.')))}</p>`
      + table();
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
  /* --- What to unlock (js/unlocks.js). Only adds: what the player has already is ticked for good. --- */
  const KEY = paintIcon('skills/key');
  async function openChest(id) {
    const c = chest = { id: id, held: id === ALL ? [] : null, picks: [], sure: '' }; log = { id: '' }; asked = ''; to = ''; if (id === ALL) return;
    const r = await MFAccount.rule('chest', { id: id }); if (chest !== c) return;
    if (r.no) { chest = null; error = why(r); } else c.held = MFUnlocks.held(r.save);
    MFMenu.redraw('admin');
  }
  const fresher = (ids) => ids.filter((id) => chest.held.indexOf(id) < 0), chosen = () => fresher(MFUnlocks.whole(chest.picks));
  function unlocks() {
    const p = list.find((q) => q.id === chest.id), who = p ? p.name : tr('tous les joueurs'), shut = tr('Fermer');
    const top = `<div class="mfd-tools"><h2>${esc(fill(tr('Débloquer pour {0}'), who))}</h2><button type="button" class="mfa-key" data-act="adm-chest" data-id="${esc(chest.id)}" title="${esc(shut)}" aria-label="${esc(shut)}"${busy ? ' disabled' : ''}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5L19 19M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></div><p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || news || (busy || !chest.held ? tr('Connexion…') : tr("Cochez ce que vous donnez. Rien n'est retiré, et « Rendre sa progression » annule.")))}</p>`;
    if (!chest.held) return top;
    const left = fresher(MFUnlocks.every()), n = chosen().length;
    const ask = chest.sure && `<span class="mfa-sure" role="alert">${esc(fill(chest.sure === 'all' ? tr('Tout donner à {0}, au maximum ?') : tr('Donner ce choix à {0} ?'), who))}</span>${btn('give', chest.sure, tr('Oui, débloquer'), 'mfd-yes')}${btn('unsure', '', tr('Annuler'))}`;
    return top + `<div class="mfd-rows mfz-trial">${TesterUI.chest(chest.held, chest.picks, busy, 'adm-tick')}</div>`
      + `<div class="mfa-give">${ask || (left.length ? `<button type="button" class="mfd-yes" data-act="adm-sure" data-id="all"${busy ? ' disabled' : ''}>${esc(tr('Tout débloquer au maximum'))}</button><button type="button" class="mfd-yes is-some" data-act="adm-sure" data-id="some"${busy || !n ? ' disabled' : ''}>${esc(fill(tr('Débloquer la sélection ({0})'), number(n)))}</button>` : `<b>${esc(tr('Tout est déjà débloqué.'))}</b>`)}</div>`;
  }
  /* One player after the other, so that one who cannot be reached does not hold back the others. */
  async function give(what) {
    if (busy || !chest || !chest.held) return; const id = chest.id, to = id === ALL ? list.slice() : list.filter((p) => p.id === id), all = what === 'all', gift = MFUnlocks.gift(all ? MFUnlocks.every() : chosen());
    busy = true; chest.sure = ''; news = ''; error = ''; MFMenu.redraw('admin'); await MFAccount.look();   // as in change()
    let n = 0, bad = null; const missed = [];
    for (const p of to) {
      const r = await MFAccount.rule('unlock', { id: p.id, gift: gift }); if (r.no) { bad = r; missed.push(p.name); if (r.no !== 'busy') break; } else n += r.n;
      if (to.length > 1) { news = fill(tr('Déblocage : {0} sur {1}'), number(n), number(to.length)); MFMenu.redraw('admin'); }
    }
    const done = to.length === 1 ? (n ? fill(all ? tr('{0} a maintenant tout, au maximum.') : tr('{0} : contenu débloqué.'), to[0].name) : tr('Ce compte n\'existe plus.')) : fill(n > 1 ? tr('Contenu débloqué pour {0} joueurs.') : tr('Contenu débloqué pour {0} joueur.'), number(n));
    await read(); if (bad) { error = why(bad) + ' ' + (to.length > 1 ? done + ' ' + fill(tr('À refaire : {0}.'), missed.join(', ')) : ''); news = ''; } else news = done;
    if (chest && chest.id === id) { if (id !== ALL) await openChest(id); else if (!bad) chest = null; }   // for everybody: back to the list
    MFMenu.redraw('admin'); MFAccount.look();
  }
  function row(p) {
    const cells = p.blank ? `<td colspan="3" class="is-hint">${esc(tr('Remis à zéro'))}</td>` : [[tr('Niveau'), MFProfile.at(p.xp).level], [tr('Cartes'), p.cards], [tr('Braises'), p.embers]].map(([name, n]) => `<td data-name="${esc(name)}">${number(n)}</td>`).join('');
    const open = log.id === p.id, name = fill(tr('Débloquer pour {0}'), p.name);
    return `<tr><th scope="row">${MFFaces.img(MFFaces.of(p.name, p.face))}<button type="button" class="mfa-who" data-act="adm-log" data-id="${esc(p.id)}" aria-expanded="${open}" title="${esc(tr('Voir ses connexions'))}">${esc(p.name)}</button>${p.fresh ? ` <b class="mfa-new">${esc(tr('Nouveau'))}</b>` : ''}${p.tester === 1 ? TesterUI.sign() : ''}${p.online ? ' ' + now(p.online === 'game') : ''}</th><td class="is-step">${steps(p)}</td>${cells}<td class="is-date">${esc(day(p.created))}</td><td class="is-date">${esc(day(p.seen))}</td>`
      + `<td class="is-act">${asked === p.id ? '' : `<button type="button" class="mfa-key" data-act="adm-chest" data-id="${esc(p.id)}" title="${esc(name)}" aria-label="${esc(name)}"${busy ? ' disabled' : ''}>${KEY}</button>`}${asked === p.id && to ? `<span class="mfa-sure" role="alert">${esc(tr('Changer ?'))}</span>${btn('move', p.id, tr('Oui, changer'), 'mfd-yes')}${btn('no', '', tr('Annuler'))}` : asked === p.id ? sure(p.id, tr('Tout effacer ?')) : (p.undo ? icon('undo', p.id, 'undo', tr('Rendre sa progression'), busy) : '') + (p.blank ? '' : icon('ask', p.id, 'wipe', tr('Réinitialiser'), busy))}</td></tr>`
      + (!open ? '' : `<tr class="mfa-log"><td colspan="8">${p.admin ? '' : `<p>${p.tester === 1 ? btn('decide', '0.' + p.id, tr('Retirer le statut de contributeur')) : btn('decide', '1.' + p.id, p.tester === 2 ? tr('Accepter sa demande de contributeur') : tr('Nommer contributeur'))}</p>`}${!log.visits ? esc(tr('Connexion…')) : !log.visits.length ? esc(tr('Aucune connexion enregistrée.')) : `<p>${esc(fill(log.n > 1 ? tr('{0} visites en un an. Temps connecté : {1}. Temps en jeu : {2}.') : tr('{0} visite en un an. Temps connecté : {1}. Temps en jeu : {2}.'), number(log.n), span(log.time / 1000), span(log.play)))}${log.n > log.visits.length ? ' ' + esc(fill(tr('Les {0} dernières :'), log.visits.length)) : ''}</p>` + visits(log.visits, false)}</td></tr>`);
  }
  /* Zeus on his throne, on the right: the painting of the card « Olympe », its clouds carried on to the left. */
  const shell = (inside) => `<div class="mfa-sky" aria-hidden="true"><img src="assets/ui/menus/bg-administration.jpg" alt="" draggable="false"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Administration'))}</h1></header><main class="mfm-panel mfd-admin mfa-throne" tabindex="0">${tabs()}${inside}</main></div>`;
  function page() {
    if (view === 'reports') return shell(problems());
    if (view === 'visits') return shell(connected());
    if (view === 'testers') return shell(testers());
    if (view === 'words') return shell(wordsPage());
    if (!list && !busy) read();
    if (chest && list) return shell(unlocks());
    const fresh = (list || []).filter((p) => p.fresh).length;
    const word = error || news || (busy ? tr('Connexion…') : total > (list || []).length ? fill(tr('Les {0} derniers venus.'), list.length) : fresh ? tr('Touchez un nom pour voir ses connexions. Un nouveau joueur perd alors sa pastille.') : '');
    return shell(`<div class="mfd-tools">${figures()}${fresh ? icon('greet', '', 'greet', tr('Tout marquer comme vu'), busy) : ''}${icon('read', '', 'fresh', tr('Actualiser'), busy)}</div>`
      + `<p class="mfd-word${error ? ' is-bad' : ''}" role="status"${word ? '' : ' hidden'}>${esc(word)}</p>${word ? '' : `<details class="mfa-help"><summary>${esc(tr('Que changent ces réglages ?'))}</summary><p>${esc(tr("L'avancement change les modes ouverts, les quêtes et les pouvoirs gagnés, pas les cartes ni les Braises. Le cadenas débloque ce que vous choisissez. Réinitialiser efface tout, sauf le nom et le mot de passe. La progression d'avant peut être rendue."))}</p></details>`}`
      + table());
  }
  /* Actions of the page. True: to be drawn again. */
  function act(name, id) {
    if (name === 'adm-view') { if (busy || view === id) return false; view = id; error = ''; news = ''; asked = ''; here = null; trip = ''; return true; }
    if (name === 'adm-sort') { const o = look(), c = LISTS[view]().cols.find((q) => q[0] === id); if (!c) return false; if (o.sort !== id) { o.sort = id; o.down = !!c[3]; } else if (o.down === !!c[3]) o.down = !o.down; else { o.sort = ''; o.down = false; } return moved(); }
    if (name === 'adm-fig') { const o = look(); o.only.state = o.only.state === id ? '' : id; return moved(); }
    if (name === 'adm-turn') { look().down = !look().down; return moved(); }
    if (name === 'adm-clear') { const o = look(); o.find = ''; o.only = {}; return moved(); }
    if (name === 'adm-page') { const o = look(); o.page = id === 'start' ? 0 : id === 'end' ? Infinity : o.page + (id === 'next' ? 1 : -1); return moved(true); }
    if (name === 'adm-trip') { trip = trip === id ? '' : id; return true; }
    if (name === 'adm-open') { list = null; reports = null; asks = null; words = null; here = null; trip = ''; log = { id: '' }; chest = null; view = 'players'; asked = ''; to = ''; news = ''; error = ''; looks = {}; return false; }
    if (busy) return false;
    if (name === 'adm-read') { news = ''; if (view === 'reports') readReports(); else if (view === 'testers') readTesters(); else if (view === 'words') readWords(); else if (view === 'visits') readVisits(); else { log = { id: '' }; chest = null; read(); } return false; }
    if (name === 'adm-log') { const p = list.find((q) => q.id === id); if (!p) return false; chest = null; if (log.id === id) log = { id: '' }; else openLog(p); return true; }
    if (name === 'adm-chest') { news = ''; error = ''; if (chest) chest = null; else openChest(id); return true; }
    if (/^adm-(tick|sure|unsure|give)$/.test(name)) {
      if (!chest || !chest.held) return false;
      if (name === 'adm-give') { if (chest.sure === id) give(id); return false; }
      if (name === 'adm-tick') { const i = chest.picks.indexOf(id); if (i < 0) chest.picks.push(id); else chest.picks.splice(i, 1); }
      chest.sure = name === 'adm-sure' ? id : ''; news = ''; error = ''; return true;
    }
    if (name === 'adm-greet') { greet({ all: true }, list); return false; }
    if (name === 'adm-decide') { const i = id.indexOf('.'); decide(id.slice(i + 1), +id.slice(0, i)); return false; }
    if (name === 'adm-settle') { settle(+id); return false; }
    if (name === 'adm-copy') { copy(+id); return false; }
    if (name === 'adm-solved') { solved(id); return false; }
    if (name === 'adm-ask') { chest = null; asked = id; to = ''; } else if (name === 'adm-no') { asked = ''; to = ''; }
    else if (name === 'adm-move') { const s = asked === id && MFStages.get(to), p = list.find((q) => q.id === id); if (s && p) change('stage', { id: id, progress: s.progress, quests: s.quests, won: s.won }, (n) => (n ? fill(tr('{0} passe à l\'étape « {1} ».'), p.name, s.name()) : tr('Ce compte n\'existe plus.'))); return false; }
    else if (name === 'adm-reset') { if (asked !== id) return false; change('restart', id === ALL ? { all: true } : { id: id }, (n) => fill(n > 1 ? tr('{0} comptes remis à zéro.') : tr('{0} compte remis à zéro.'), n)); return false; }
    else if (name === 'adm-undo') { change('restore', { id: id }, (n) => (n ? tr('Progression rendue.') : tr('Rien à rendre.'))); return false; }
    return true;
  }
  /* Another step chosen in the list of a player. True: to be drawn again. */
  function pick(el) { const p = (list || []).find((q) => q.id === el.dataset.id); if (busy || !p) return false; chest = null; to = el.value === MFStages.of(p.steps) ? '' : el.value; asked = to ? p.id : ''; news = ''; error = ''; return true; }
  /* A filter, an order or a number of lines chosen in the bar or the foot of a list. True: to be drawn again. */
  function choose(el) {
    const o = look(), v = el.value, act = el.dataset.act;
    if (act === 'adm-only') o.only[el.dataset.id] = v;
    else if (act === 'adm-size') size = SIZES.indexOf(+v) < 0 ? SIZES[0] : +v;
    else { const c = LISTS[view]().cols.find((q) => q[0] === v); o.sort = v; o.down = !!(v && c && c[3]); }
    return moved();
  }
  /* Typing in the search field: only the list is drawn again, so that the field keeps the keyboard. */
  function search(el, root) { const o = look(); o.find = el.value; moved(); root.querySelector('.mfa-list').innerHTML = lines(); root.querySelector('.mfa-clear').hidden = !narrowed(LISTS[view](), o); }
  return { page: page, seen: seen, act: act, pick: pick, choose: choose, search: search };
})();
