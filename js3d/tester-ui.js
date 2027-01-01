/* =====================================================================
 * Myths Fight 3D — tester-ui.js
 * Testers (docs/21 « Contributeurs »): the page where a player asks to be one, then their workshop, « Atelier du contributeur »: which progress they play with, how far it is (js/stages.js), what it has (js/unlocks.js).
 * All of it only changes the draft, a second progress apart from the real one (js/accounts.js). And the window in which they write to the administrators, from the menus, the pause or « Rééquilibrage ».
 * Shown by js/menu-ui.js (screen 'testeur'), which sends here the actions 'tst-…'.
 * ===================================================================== */
const TesterUI = (function () {
  /* The sign of the testers: the anvil of Hephaestus, on a piece of gold. Alone, or with the word. Seen by the player, their friends and the ranking (docs/21). */
  const ANVIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6.5H8V6H22V9C18.5 9 16 10.4 15.4 12.6C15.6 14.4 16.8 15.4 18.5 15.8V18.5H6.5V15.8C8.2 15.4 9.4 14.4 9.6 12.6C5.5 12.4 2.6 10.2 2 6.5Z"/></svg>';
  const sign = (word) => (word ? `<span class="mfz-tag"><i class="mfz-sign">${ANVIL}</i>${esc(tr('Contributeur'))}</span>` : `<i class="mfz-sign" role="img" title="${esc(tr('Contributeur'))}" aria-label="${esc(tr('Contributeur'))}">${ANVIL}</i>`);
  /* « Rééquilibrage », their main tool: a wide button, first in the good news and in the workshop. */
  const TUNE = () => tr('Réglez les créatures, les bâtiments et les pouvoirs dans l\'arène, puis proposez vos réglages au créateur du jeu.');
  const bench = () => (WorkshopUI.allowed() ? `<button type="button" class="mfz-bench" data-act="workshop"><img src="assets/ui/cards/pouvoir-pesee.jpg" alt="" draggable="false"><span><b>${esc(tr('Rééquilibrage'))}</b><small>${esc(TUNE())}</small></span></button>` : '');
  /* The administrators have their own, the thunderbolt of Zeus on lapis. Only they see it: the others are never told who can act on their account. */
  const BOLT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 1.5L4.5 13.5H11L8.5 22.5L19.5 9.5H12.8Z"/></svg>';
  const chief = (word) => (word ? `<span class="mfz-tag is-chief"><i class="mfz-sign">${BOLT}</i>${esc(tr('Administrateur'))}</span>` : `<i class="mfz-sign is-chief" role="img" title="${esc(tr('Administrateur'))}" aria-label="${esc(tr('Administrateur'))}">${BOLT}</i>`);
  const marked = () => MFAccount.tester() === 1;
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), NOTE = 300, WORDS = 2000;   // letters, as in server/testers.mjs
  let busy = false, error = '', picks = [], tab = 'modes', typed = '', from = 'menu';   // picks: choices ticked, not given yet ; tab: the group of choices shown ; typed: what is said with the request ; from: the screen before

  const why = (r) => ({ line: tr('Impossible de joindre le serveur. Réessayez dans un instant.'), auth: tr('Reconnectez-vous à votre compte.'), tester: tr('Ce compte n\'est pas contributeur.'), many: tr('Vous avez déjà beaucoup écrit aujourd\'hui. Réessayez demain.'),
    soon: fill(tr('Votre demande n\'a pas été retenue. Vous pourrez en refaire une dans {0} jours.'), r.wait) })[r.no] || tr('Cela n\'a pas marché. Réessayez dans un instant.');
  const redraw = () => MFMenu.redraw('testeur');
  const btn = (act, id, label, cls, off) => `<button type="button" class="${cls || 'mfm-link'}" data-act="tst-${act}" data-id="${esc(id)}"${busy || off ? ' disabled' : ''}>${esc(label)}</button>`;
  const says = (text) => `<p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || (busy ? tr('Connexion…') : text))}</p>`;

  /* --- Not a tester yet --- */
  function asking() {
    const state = MFAccount.tester(), GIFTS = [['quest', tr('Une lignée ou un peuple de votre invention, proposés au conseil du jeu.'), tr('Créer pour le jeu')], ['points', TUNE(), tr('Rééquilibrage')], ['unite', tr('Une seconde progression : tout se débloque, sans toucher à la vraie.'), tr('Progression d\'essai')], ['panel', tr('En partie : or illimité, pouvoirs au maximum, créatures sorties tout de suite.'), tr('Outils Debug')], ['voice', tr('Un message direct au créateur du jeu, pour un problème ou une idée.'), tr('Signaler')], ['mastery', tr('L\'enclume d\'Héphaïstos sur votre portrait, à côté de votre nom.'), tr('Un signe')]];
    const list = `<ul class="mfz-gifts">${GIFTS.map(([icon, text, name]) => `<li>${paintIcon(icon)}<span><b>${esc(name)}</b>${esc(text)}</span></li>`).join('')}</ul>`;
    const wrap = (title, html) => `<main class="mfm-panel mfd-admin mfz mfz-join" tabindex="0"><div class="mfz-art"><img src="assets/ui/cards/pouvoir-pesee.jpg" alt="" draggable="false"></div><div class="mfz-text"><h2>${esc(title)}</h2>${html}</div></main>`;
    if (state === 2) return wrap(tr('Votre demande est envoyée'), says(tr('Un administrateur va la lire. Vos outils apparaîtront ici dès qu\'il l\'aura acceptée.')) + list + `<p>${btn('unask', '', tr('Annuler ma demande'))}</p>`);
    return wrap(tr('Aider à faire le jeu'), says(state === 3 ? tr('Votre dernière demande n\'a pas été retenue. Vous pourrez en refaire une au bout d\'une semaine.') : tr('Un contributeur reçoit :')) + list
      + `<label class="mfz-note" for="mfz-note">${esc(tr('Un mot pour l\'administrateur (facultatif)'))}<textarea id="mfz-note" data-act="tst-note" maxlength="${NOTE}" rows="2">${esc(typed)}</textarea></label><p>${btn('ask', '', tr('Envoyer ma demande'), 'mfd-yes')}</p>`);
  }

  /* --- The workshop: on the left what a tester is here for, « Rééquilibrage » and a word to the maker of the game ; on the right the progress they play with. --- */
  const count = (n) => (n ? `<em>${n}</em>` : ''), waits = () => MFAccount.waits() || {};
  const MENUS = 'assets/ui/menus/', CARDS = 'assets/ui/cards/', pic = (src) => `<img src="${src}" alt="" draggable="false">`;
  const ART = { intro: MENUS + 'card-intro.jpg', ia: MENUS + 'card-duel.jpg', lecon: MENUS + 'card-decks.jpg', defi: CARDS + 'pouvoir-foudre.jpg', multi: MENUS + 'card-multi.jpg', sandbox: MENUS + 'card-sable.jpg', editeur: MENUS + 'card-art.jpg',
    'quete-egide': MENUS + 'athena.jpg', 'quete-rame': MENUS + 'tiresias.jpg', 'quete-jugement': MENUS + 'aphrodite.jpg', 'quete-temple': MENUS + 'pretre.jpg', 'quete-porteur': CARDS + 'artefact-thot.jpg', 'quete-ecriture': CARDS + 'artefact-thot.jpg', 'quete-verites': 'assets/ui/verites/portrait.webp', 'quete-brasserie': 'assets/ui/brasserie/portrait.webp', 'quete-uppsala': MENUS + 'volva.jpg', 'quete-feux': MENUS + 'narada.jpg' };
  const ICON = { ciel: 'sky', cartes: 'owned', niveaux: 'mastery', niveau: 'xp', braises: 'ember', quete: 'quest', ia: 'trial', dieu: 'divine' };   // by the first word of the choice: what is not here nor in ART still has one
  function art(id) {
    if (ART[id]) return pic(ART[id]); const [kind, ...rest] = id.split('-');
    if (kind === 'dieu') for (const sky in CARD_DECKS) { const D = trialsOf(sky).find((d) => d.id === rest.join('-')); if (D) return pic(powerArt(FACTIONS[sky].powers[D.power])); }
    return paintIcon((kind === 'ia' && AI_LEVEL_ICONS[rest[0]]) || ICON[kind] || 'quest');
  }
  const GROUP = { modes: 'arena', quetes: 'quest', profil: 'xp' };
  /* picked: ticked ; off: the server is at work ; act: action of a choice. Also what an administrator unlocks for a player (js3d/admin-ui.js). */
  function chest(held, picked, off, act) {
    const on = MFUnlocks.whole(picked), G = MFUnlocks.groups.find((g) => g.id === tab) || MFUnlocks.groups[0], has = (id) => held.indexOf(id) >= 0;
    const tabs = MFUnlocks.groups.map((g) => { const n = g.items.filter(has).length, all = n === g.items.length, more = g.items.filter((id) => !has(id) && on.indexOf(id) >= 0).length;
      return `<button type="button" role="tab" class="mfz-tab${all ? ' is-all' : ''}" data-act="tst-tab" data-id="${g.id}" aria-selected="${g === G}">${GROUP[g.id] ? paintIcon(GROUP[g.id]) : FACTIONS[g.id] ? pic(`assets/ui/sanctuaries/${g.id}.png`) : paintIcon('quest')}<b>${esc(g.name())}</b><small>${n} / ${g.items.length}</small>${more ? `<em>+${more}</em>` : ''}</button>`; }).join('');
    const tile = (id) => { const old = has(id), own = picked.indexOf(id) >= 0, set = old || on.indexOf(id) >= 0;
      return `<button type="button" role="checkbox" aria-checked="${set}" class="mfz-tile${old ? ' is-had' : ''}" data-act="${act}" data-id="${id}"${old || (set && !own) ? ' aria-disabled="true"' : ''}${old ? ` title="${esc(tr('Déjà débloqué'))}"` : ''}${off ? ' disabled' : ''}><span class="mfz-pic">${art(id)}</span><b>${esc(MFUnlocks.items[id].name())}</b><i aria-hidden="true">${set ? '<svg viewBox="0 0 24 24"><path d="M5 12.5L10 17.5L19 7"/></svg>' : ''}</i></button>`; };
    return `<div class="mfz-tabs" role="tablist" aria-label="${esc(tr('Débloquer'))}">${tabs}</div><div class="mfz-tiles" role="group" aria-label="${esc(G.name())}">${G.items.map(tile).join('')}</div>`;
  }
  function tools() {
    const draft = MFAccount.draft(), way = (id, icon, name, text) => `<button type="button" class="mfz-way" data-act="tst-use" data-id="${id}" aria-pressed="${draft === (id === 'draft')}"${busy ? ' disabled' : ''}>${paintIcon(icon)}<span><b>${esc(name)}</b><small>${esc(text)}</small></span></button>`;
    const side = `<div class="mfz-side"><button type="button" class="mfz-hero is-forge" data-act="frg-enter">${pic(MENUS + 'card-galerie.jpg')}<span><b>${esc(tr('Créer pour le jeu'))}</b><small>${esc(tr('Une lignée, ou un peuple entier, avec l\'IA de votre choix. Le conseil l\'essaie, puis décide.'))}</small><i>${esc(waits().news ? tr('Le conseil a répondu') : tr('Commencer'))}</i></span></button>${bench()}`
      + (MFAccount.council() ? `<button type="button" class="mfz-letter" data-act="cnl-enter">${pic(MENUS + 'card-olympe.jpg')}<span><b>${esc(tr('Le conseil'))}${count((waits().works || 0) + (waits().seats || 0))}</b><small>${esc(tr('Lire, essayer et juger les contributions.'))}</small></span></button>` : '')
      + `<button type="button" class="mfz-letter" data-act="tst-write">${pic(MENUS + 'conteur.jpg')}<span><b>${esc(tr('Signaler'))}</b><small>${esc(tr('Un problème, une idée ? Écrivez au créateur du jeu.'))}</small></span></button></div>`;
    let html = `<h2>${esc(tr('Avec quelle progression jouer ?'))}</h2><div class="mfz-ways" role="group" aria-label="${esc(tr('Avec quelle progression jouer ?'))}">${way('real', 'victory', tr('Ma vraie progression'), tr('Vos cartes et vos victoires, telles quelles.'))}${way('draft', 'unite', tr('Progression d\'essai'), tr('Une copie où tout se débloque. La vraie est à l\'abri.'))}</div>`
      + (error || busy ? says('') : '') + (draft ? '' : `<div class="mfz-invite">${pic(MENUS + 'card-decks.jpg')}<div><p>${esc(tr('Passez à la progression d\'essai pour choisir votre avancement et débloquer ce que vous voulez.'))}</p>${btn('use', 'draft', tr('Passer à l\'essai'), 'mfm-play')}</div></div>`);
    if (draft) {
      const save = JSON.parse(MFAccount.saved()), at = MFStages.of(MFStages.read(save)), held = MFUnlocks.held(JSON.stringify(save)), n = chosen(held).length, all = MFUnlocks.every().every((id) => held.indexOf(id) >= 0);
      html += `<div class="mfz-row"><label>${esc(tr('Avancement'))} <select data-act="tst-stage" data-id=""${busy ? ' disabled' : ''}>${MFStages.list.map((s) => `<option value="${s.id}"${s.id === at ? ' selected' : ''}>${esc(s.name())}</option>`).join('')}</select></label>${btn('copy', '', tr('Repartir de ma vraie progression'))}${btn('empty', '', tr('Repartir de zéro'))}</div>` + chest(held, picks, busy, 'tst-tick')
        + `<div class="mfa-give">${all ? `<b>${esc(tr('Tout est déjà débloqué.'))}</b>` : btn('give', 'all', tr('Tout débloquer au maximum'), 'mfd-yes') + btn('give', 'some', fill(tr('Débloquer la sélection ({0})'), n), 'mfd-yes is-some', !n)}<small>${esc(tr('Les cartes d\'essai ne se misent pas en duel.'))}</small></div>`;
    }
    return `<main class="mfz-shop" tabindex="0">${side}<section class="mfm-panel mfd-admin mfz-trial${draft ? '' : ' is-real'}">${html}</section></main>`;
  }
  const chosen = (held) => MFUnlocks.whole(picks).filter((id) => held.indexOf(id) < 0);
  async function run(ask, done) { if (busy) return; busy = true; error = ''; redraw(); let r; try { r = await ask(); } catch (e) { r = { no: 'line' }; } busy = false; if (r.no) error = why(r); else if (done) toast(done); redraw(); }
  const shape = (fn, done) => run(async () => (await MFAccount.shape(fn) ? {} : { no: 'tester' }), done);

  /* --- The good news, once, in the middle of the screen: as soon as the player is in the menus. Kept with their progress, so that another device does not say it again. --- */
  function welcome() {
    const over = document.createElement('div'); over.className = 'mfm mfz-over'; over.lang = MFI18N.getLang(); news = true;
    over.innerHTML = `<dialog class="mfm-ask mfz-write mfz-news" aria-labelledby="mfz-title">${sign()}<p id="mfz-title">${esc(tr('Vous êtes contributeur !'))}</p><span>${esc(tr("L'enclume d'Héphaïstos orne maintenant votre portrait. Vos amis la voient à côté de votre nom."))}</span>`
      + bench() + `<ul class="mfz-list">${[tr('Créer pour le jeu, dans l\'atelier : une lignée ou un peuple de votre invention.'), tr("Atelier du contributeur, dans votre Profil : une progression d'essai, où tout se débloque sans toucher à la vraie."), tr('Debug, en haut à gauche pendant une partie.'), tr('Signaler, dans la pause : un problème ou une idée.')].map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
      + `<footer><button type="button" class="mfm-second" data-do="no">${esc(tr('Plus tard'))}</button><button type="button" class="mfm-play" data-do="yes">${esc(tr("Ouvrir l'atelier"))}</button></footer></dialog>`;
    const d = over.firstElementChild, close = () => { MFProgress.tell('testeur'); news = false; d.close(); over.remove(); };
    for (const k of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click', 'contextmenu', 'wheel']) over.addEventListener(k, (e) => e.stopPropagation());
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; close(); if (b.dataset.act === 'workshop') startWorkshop(); else if (b.dataset.do === 'yes' && MFUI.mode !== 'testeur') { TesterUI.open(MFUI.mode); MFUI.mode = 'testeur'; } });
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); document.body.appendChild(over); d.showModal(); d.querySelector('.mfm-play').focus();
  }

  /* --- What is written to the administrators. A window of its own, over a menu or a game. data: the numbers tried in « Rééquilibrage ». --- */
  let box = null, news = false, kept = '', kind = 'souci';   // kept: a text not sent yet, found again when the window opens anew
  function write(data) {
    if (box || !MFAccount.tests()) return;
    const over = document.createElement('div'), KINDS = [['souci', tr('Un problème')], ['idee', tr('Une idée')]]; over.className = 'mfm mfz-over'; over.lang = MFI18N.getLang();
    over.innerHTML = `<dialog class="mfm-ask mfz-write" aria-labelledby="mfz-title"><p id="mfz-title">${esc(data ? tr('Proposer mes réglages') : tr('Écrire au créateur du jeu'))}</p>${data ? '' : `<div class="mfm-seg" role="group" aria-label="${esc(tr('Type'))}">${KINDS.map(([id, name]) => `<button type="button" data-kind="${id}" aria-pressed="${id === kind}">${esc(name)}</button>`).join('')}</div>`}`
      + `<label for="mfz-text">${esc(data ? tr('Pourquoi ces réglages ? (facultatif)') : tr('Que s\'est-il passé, ou que voudriez-vous ?'))}<textarea id="mfz-text" maxlength="${WORDS}" rows="6"></textarea></label><small>${esc(data ? tr('La liste de vos changements part avec ce mot.') : tr('L\'écran, la partie en cours, votre navigateur et votre carte graphique partent avec ce mot, pour retrouver le problème.'))}</small>`
      + `<b class="mfz-bad" role="alert"></b><footer><button type="button" class="mfm-second" data-do="no">${esc(tr('Annuler'))}</button><button type="button" class="mfm-play" data-do="yes">${esc(tr('Envoyer'))}</button></footer></dialog>`;
    box = over.firstElementChild; const text = box.querySelector('textarea'), bad = box.querySelector('.mfz-bad'), send = box.querySelector('[data-do="yes"]'), ctx = Object.assign({ page: place(), progression: MFAccount.draft() ? 'essai' : 'vraie' }, MFReport.context());
    const close = () => { if (!data) kept = text.value; if (box) box.close(); box = null; over.remove(); };
    if (!data) text.value = kept;
    async function go() {
      const words = text.value.trim(); if (!data && !words) { bad.textContent = tr('Écrivez d\'abord quelques mots.'); text.focus(); return; }
      send.disabled = true; bad.textContent = ''; const r = await MFAccount.rule('word', { kind: data ? 'reglages' : kind, text: words, data: data || '', ctx: ctx, build: window.MF_BUILD || 'dev' }); send.disabled = false;
      if (r.no) { bad.textContent = why(r); return; } text.value = ''; close(); toast(tr('Merci ! C\'est envoyé.'));
    }
    for (const k of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click', 'contextmenu', 'wheel', 'input']) over.addEventListener(k, (e) => e.stopPropagation());   // nothing reaches the page, nor the keys of the game
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.kind) { kind = b.dataset.kind; box.querySelectorAll('[data-kind]').forEach((o) => o.setAttribute('aria-pressed', o === b)); } else if (b.dataset.do === 'yes') go(); else close(); });
    box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    document.body.appendChild(over); box.showModal(); if (matchMedia('(hover: hover)').matches) text.focus();
  }

  return {
    page: () => `<div class="mfm-bg"><img src="assets/ui/menus/bg-compte.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(MFAccount.tests() ? tr('Atelier du contributeur') : tr('Devenir contributeur'))}</h1></header>${MFAccount.tests() ? tools() : asking()}</div>`,
    open: (mode) => { from = mode === 'testeur' ? from : mode; error = ''; picks = []; }, from: () => from,
    chest: chest, anvil: ANVIL, bolt: BOLT, sign: sign, mine: (word) => (MFAccount.admin() ? chief(word) : marked() ? sign(word) : ''),   // of the player of this browser
    /* Every frame of the menus (js3d/main3d.js). */
    sync: () => { if (!news && !box && marked() && !MFAccount.draft() && !MFProgress.told('testeur') && ['accueil', 'fresque', 'testeur', 'profil'].indexOf(MFMenu.screen()) >= 0 && !MFMenu.asking()) welcome(); },
    write: write, writing: () => !!box || news,
    note: (el) => { typed = el.value; },
    pick: (el) => { const id = el.value; shape((save) => MFStages.place(save, id), fill(tr('Vous êtes à l\'étape « {0} ».'), MFStages.get(id).name())); },
    /* Actions of the page. True: to be drawn again. */
    act: function (name, id) {
      if (name === 'tst-write') { write(); return false; }
      if (name === 'tst-tab') { tab = id; return true; }
      if (busy) return false;
      if (name === 'tst-ask') run(async () => { const r = await MFAccount.apply(typed); if (!r.no) typed = ''; return r; }, tr('Demande envoyée'));
      else if (name === 'tst-unask') run(() => MFAccount.apply('', true), tr('Demande annulée'));
      else if (name === 'tst-use') run(() => MFAccount.useDraft(id === 'draft'), id === 'draft' ? tr('Progression d\'essai') : tr('Votre vraie progression est revenue'));
      else if (name === 'tst-copy') MFMenu.ask(tr('Remplacer la progression d\'essai par une copie de la vraie ?'), tr('Remplacer'), () => run(() => MFAccount.useDraft(true, true), tr('Progression d\'essai remplacée')));
      else if (name === 'tst-empty') MFMenu.ask(tr('Remettre la progression d\'essai à zéro ?'), tr('Remettre à zéro'), () => shape(() => ({}), tr('Progression d\'essai à zéro')));
      else if (name === 'tst-tick') { const i = picks.indexOf(id); if (i < 0) picks.push(id); else picks.splice(i, 1); return true; }
      else if (name === 'tst-give') { const gift = MFUnlocks.gift(id === 'all' ? MFUnlocks.every() : chosen(MFUnlocks.held(MFAccount.saved()))); picks = []; shape((save) => MFGifts.raise(save, gift), id === 'all' ? tr('Tout est débloqué, au maximum') : tr('Contenu débloqué')); }
      return false;
    },
  };
})();
