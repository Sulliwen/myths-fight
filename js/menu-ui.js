/* =====================================================================
 * Myths Fight — menu-ui.js
 * Every menu screen, as real HTML laid over the game canvas. The renderer calls
 * MFMenu.init() once, then MFMenu.sync() every frame.
 * 3D (js3d/main3d.js): all screens. 2D (js/main.js, maintenance paused since
 * 2026-12-23): main menu and pantheon choice only, the others stay on its canvas.
 *
 * Two looks, the player switches with a button (MFSettings 'menuStyle'):
 *   'cartes'  : the modes are cards, then a second screen of pantheon cards ;
 *   'fresque' : four painted skies, modes and pantheon on a single screen.
 * Look & sizes: assets/ui/menus/menus.css — spec: docs/07 « Écrans de menu ».
 * ===================================================================== */
/* The places where lessons are taught (docs/20): one module per place, all with the shape of Temple3D: page, painted, act, back, draw(on, dt), NAME. The name of a place is also the name of its page (ui.mode), and `place` in QUESTS. */
const LessonPlaces = (function () {
  const ALL = { temple: () => Temple3D, delphes: () => Delphes3D, pronaia: () => Athena3D, naimisha: () => Naimisha3D, uppsala: () => Uppsala3D, verites: () => VeritesUI };   // js3d/temple3d.js, js3d/delphes3d.js, js3d/athena3d.js, js3d/naimisha3d.js, js3d/uppsala3d.js, js3d/verites-ui.js
  const ids = Object.keys(ALL), of = (id) => (ids.indexOf(id) >= 0 ? ALL[id]() : null);
  return { ids: ids, of: of, pages: () => ids.reduce((o, id) => { o[id] = [id, () => of(id).page()]; return o; }, {}), draw: (mode, dt) => { for (const id of ids) of(id).draw(mode === id, dt); },
    /* Something is left to skip: the lesson is not won already (won: its last words are being said). */
    skips: (id) => { const s = of(id).state(); return !(s.L && s.L.done && !s.L.lost) && !s.won; } };
})();
const MFMenu = (function () {
  const ART = 'assets/ui/menus/';
  const MODE_ART = { intro: 'card-intro.jpg', ia: 'card-duel.jpg', defi: '../cards/pouvoir-foudre.jpg', decks: 'card-decks.jpg', multi: 'card-multi.jpg', sandbox: 'card-sable.jpg' };
  const GOD_ART = { olympe: 'card-olympe.jpg', khemet: 'card-khemet.jpg', asgard: 'card-asgard.jpg', svarga: 'card-svarga.jpg' };
  const SKY_ART = { olympe: 'bg-olympe.jpg', khemet: 'bg-khemet.jpg', asgard: 'bg-asgard.jpg', svarga: 'bg-svarga.jpg' };
  // Fresco (assets/ui/menu-bg.png, 1672 px wide): x of each pantheon in the picture, and zoom of its band.
  // openZoom: closer when chosen, so that the neighbour's gods do not show twice.
  const FRESCO = { w: 1672, h: 941, bands: [
    { id: 'olympe', fx: 215, zoom: 1.52 }, { id: 'khemet', fx: 590, zoom: 1.25 },
    { id: 'svarga', fx: 1095, zoom: 1.25 }, { id: 'asgard', fx: 1445, zoom: 1.25, openZoom: 1.8 },
  ] };

  // Pantheons to come: narrow veiled skies after the painted ones. x: part of the card back shown, in %, so that no two look alike.
  const VEIL_X = [14, 80, 36, 64], VEILS = UPCOMING_SKIES.map((u, i) => ({ id: u.id, x: VEIL_X[i % VEIL_X.length], soon: true }));

  const PORTRAIT = GOD_ART;   // end screen
  const OTHER_ART = ['bg-options.jpg', 'bg-codex.jpg', 'card-reprendre.jpg', 'card-refaire.jpg', 'card-menu.jpg', 'card-film.jpg', 'card-histoire.jpg', 'card-galerie.jpg', 'card-guide.jpg'];

  let ui = null, start = null;          // MFUI and startGame() of the active renderer
  let game = null;                      // 3D only: { world(), player(), restart(), tutorial(), sandbox(left, right), trial(sky, index), preload(faction), loading() → null or 0..1 }
  let page = 0, watched = '';           // Codex story page ; last options state painted
  let root = null, stage = null, toastEl = null;
  let armed = null;   // pantheons of the player when the screen was last looked at
  let built = '', langOpen = false, foe = '', foeOpen = false, god = 'olympe', preloaded = false;

  const style = () => (MFSettings.get('menuStyle') === 'fresque' ? 'fresque' : 'cartes');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fill = (s, ...v) => s.replace(/\{(\d)\}/g, (_, i) => v[+i]);
  const img = (file, cls) => `<img${cls ? ` class="${cls}"` : ''} src="${ART + file}" alt="" draggable="false">`;
  const modes = () => GAME_MODES.filter((m) => MFProgress.inMenu(m.id) && (game || m.id !== 'decks')).sort((a, b) => b.available - a.available);   // finished modes first
  const shut = (id) => !!game && MFProgress.unlocked('ia') && !MFCollection.open(id);   // against the AI, a pantheon must be open (docs/17). 3D only
  const price = () => fill(tr('{0} Braises'), LOTS.faction.toLocaleString(MFI18N.getLang()));
  const conquest = (sky) => fill(tr("Battez ce peuple {1} fois contre l'IA {2} pour l'ouvrir ({0} / {1})."), MFCollection.beaten(sky), LOTS.conquest.wins, AI_LEVELS[LOTS.conquest.level].nom);   // the other way to a closed pantheon (docs/17)
  const unarmed = () => !!game && MFCollection.firstDue();   // no deck yet: the fortune teller gives the first one (docs/17)
  const canPlay = (m) => m.available && MFProgress.unlocked(m.id);   // the others stay face down (docs/06)
  function lockNote(m) {
    if (m.id === 'multi' && !m.available) return tr('Un duel en ligne');
    if (!MFProgress.unlocked(m.id) && MFProgress.goal(m.id)) return fill(tr("{0} victoires contre l'IA {1} ({2} / {0})"), MFProgress.goal(m.id), AI_LEVELS[MFProgress.HARD_LEVEL].nom, MFProgress.wins(m.id));
    if (!m.available) return tr('Gagné');
    return MFProgress.inMenu('intro') ? tr("Terminez l'introduction") : MFProgress.unlocked('ia') ? tr("Terminez une partie dans L'Arène") : unarmed() ? tr('Recevez votre premier deck') : tr('Suivez la leçon des decks');
  }

  function levelNote(id) {
    return { debutant: tr('Très lente, sans pouvoir divin'), mortelle: tr('Lance des pouvoirs divins'), mythique: tr('Rapide et sans répit') }[id] || '';
  }
  const hardness = (id) => ({ debutant: tr('Facile'), mortelle: tr('Moyenne'), mythique: tr('Difficile') }[id] || '');   // the names alone do not say it: a mortal could be the player's own powers

  /* --- Shared pieces --- */
  function langWidget() {
    const cur = MFI18N.getLang(), short = cur === 'zh' ? '中' : cur.toUpperCase();
    return `<div class="mfm-lang"><button type="button" data-act="lang" aria-expanded="${langOpen}" aria-label="${esc(tr('Langue') + ' : ' + MFI18N.langLabel())}">${short}</button>`
      + `<div class="mfm-lang-list"${langOpen ? '' : ' hidden'}>`
      + MFI18N.LANGS.map((l) => `<button type="button" data-act="setlang" data-id="${l.code}" lang="${l.code}" aria-pressed="${l.code === cur}">${l.label}</button>`).join('') + '</div></div>';
  }
  const PADLOCK = paintIcon('padlock', 'mfm-padlock');
  /* Against the AI: a level is open once the one before is beaten (docs/06). */
  const levels = () => `<div class="mfm-levels" role="group" aria-label="${esc(tr("Niveau de l'IA adverse"))}">`
    + AI_LEVEL_IDS.map((id) => {
      const shut = !MFProgress.aiOpen(id), note = shut ? fill(tr("Battez l'IA {0}"), AI_LEVELS[MFProgress.aiBefore(id)].nom) : levelNote(id);
      return `<button type="button" data-act="level" data-id="${id}"${shut ? ` aria-disabled="true" title="${esc(note)}"` : ''}>${paintIcon(AI_LEVEL_ICONS[id], 'mfm-lvl')}<b>${shut ? PADLOCK : ''}${esc(AI_LEVELS[id].nom)}</b><small><strong>${esc(hardness(id))}</strong> ${esc(note)}</small></button>`;
    }).join('') + '</div>';

  // Icons without words (docs/07 « Icônes d'abord »): the name is in the bubble (data-tip, menus.css) and in the label read aloud. The fresco shows the words (.mfm-word) and no icon.
  const named = (text) => `data-tip="${esc(text)}" aria-label="${esc(text)}"`;
  const fogSwitch = (attrs) => `<button type="button" class="mfm-fog is-icon" role="switch" ${named(tr('Brouillard de guerre'))} ${attrs}>${paintIcon('fog')}<span class="mfm-word">${esc(tr('Brouillard de guerre'))}</span><i class="mfm-toggle" aria-hidden="true"></i></button>`;
  // Fog of war, chosen before the game (docs/01). The 2D renderer does not draw it: no switch there.
  const EYE = '<svg class="mfm-eye" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M2 12C5 6.5 8.4 4 12 4s7 2.5 10 8c-3 5.5-6.4 8-10 8s-7-2.5-10-8z"/><circle cx="12" cy="12" r="3.3"/></svg>';
  /* May others look on (docs/06 « Regarder une partie »)? The host decides, at any time ; the others read it. */
  const eyesSwitch = () => (Duel.isHost() ? `<button type="button" class="mfm-fog is-eyes" role="switch" data-act="duel-open" aria-checked="${Duel.letsIn()}" title="${esc(tr('Laisser d’autres joueurs regarder cette partie'))}" aria-label="${esc(tr('Laisser d’autres joueurs regarder cette partie'))}">${EYE}<i class="mfm-toggle" aria-hidden="true"></i></button>` : `<p>${esc(Duel.letsIn() ? tr('Spectateurs autorisés') : tr('Sans spectateurs'))}</p>`);
  const fog = () => (game ? fogSwitch('data-act="toggle" data-id="fogOfWar"') : '');

  // The Codex is the present of whoever creates an account (docs/06). 3D only: the 2D menu always has it.
  // It appears by magic the first time, `magic` s after the page ; a dot of light stays on it until the first visit.
  let magic = 0;
  const WISPS = 22, wisps = () => '<i class="mfm-rays" aria-hidden="true"></i>' + Array.from({ length: WISPS }, (_, i) => `<i class="mfm-wisp" aria-hidden="true" style="--a:${Math.round(i * 360 / WISPS + (i % 3) * 9)}deg;--far:${1 + (i * 7 % 5) / 6};--d:${(i * 5 % 7) / 14}s"></i>`).join('');
  const codexDue = () => !!game && (MFProgress.codexOpen() || !!MFAccount.name()) && MFProgress.codexHidden() && !MFIntro.playing();
  function codexLink() {
    if (!game) return `<button type="button" data-act="codex">${esc(tr('Codex'))}</button>`;
    if (MFProgress.codexHidden() && !magic) return '';
    const due = MFProgress.codexNew();
    return `<button type="button" class="mfm-codex${due ? ' has-dot' : ''}${magic ? ' is-magic' : ''}"${magic ? ` style="--at:${magic}s"` : ''} data-act="codex"${due ? ` aria-label="${esc(tr('Codex, à découvrir'))}"` : ''}>${magic ? wisps() : ''}<span>${esc(tr('Codex'))}</span></button>`;
  }

  const portrait = () => (game ? MeUI.button() : '');   // profile, friends, account: js3d/me-ui.js

  const skyLink = () => (game && MFAccount.available() ? `<button type="button" class="mfm-tosky" data-act="emp-open" title="${esc(tr("Voir l'Empyrée, le classement des dieux"))}" aria-label="${esc(tr('Empyrée'))}">${paintIcon('gate')}</button>` : '');   // js3d/empyrean-ui.js

  // Against the AI, a pantheon that has cards is played with the chosen deck (docs/18). Hidden for the others: see paint().
  // The opponent is drawn at random unless the player asks for a people, their own included (docs/06).
  const foes = () => [''].concat(FACTION_MENU_IDS.filter((id) => !factionLocked(id)));
  const foeChip = () => (game ? `<div class="mfm-foe"><button type="button" data-act="foe" aria-expanded="false"></button><div class="mfm-foe-list" role="group" aria-label="${esc(tr('Adversaire'))}" hidden>`
    + foes().map((id) => `<button type="button" data-act="foe-is" data-id="${id}">${id ? '' : paintIcon('random')}${esc(id ? FACTIONS[id].nom : tr('Au hasard'))}</button>`).join('') + '</div></div>' : '');
  const deckChip = () => (game ? '<button type="button" class="mfm-deck" data-act="decks" hidden></button>' : '');

  /* A card turning over: golden rays behind it and sparks around. The times are those of menus.css (mfm-turn). */
  const TURN_AT = 0.7, TURN_HALF = 0.5, TURN_NEXT = 1.6, SPARKS = 18;   // TURN_NEXT: s between two cards
  const burst = () => '<i class="mfm-rays" aria-hidden="true"></i>' + Array.from({ length: SPARKS }, (_, i) => `<i class="mfm-spark" aria-hidden="true" style="--a:${Math.round(i * 360 / SPARKS + (i % 3) * 7)}deg;--far:${1 + (i * 7 % 5) / 8}"></i>`).join('');
  function chime(on, i, id) {   // the trials of the gods: Zeus's bolt, as the card shows its face
    const bolt = id === 'defi';
    setTimeout(() => { if (screen() !== on) return; if (bolt) Sound.thunder(); else Sound.reveal(TURN_HALF); }, (TURN_AT + (i || 0) * TURN_NEXT + (bolt ? TURN_HALF : 0)) * 1000);
  }
  const fresh = () => (game && MFIntro.playing() ? [] : modes().filter((m) => canPlay(m) && MFProgress.isNew(m.id)));   // cards about to turn over, one after the other
  const MAGIC_AT = 0.8, MAGIC_LATE = 1.3, MAGIC_IN = 0.9;   // s: the Codex appears, this long after the page or after the last card that turns over ; the lights gather, then the word shows (mfm-wisp)

  const INVITE_AFTER = 2;   // s: the invitation to create an account lets the card turn over, or the Codex appear, first

  // Pantheons to come, face down: nothing to choose yet.
  const soon = () => `<ul class="mfm-soon" aria-label="${esc(tr('À venir'))}">${UPCOMING_SKIES.map((u) => `<li>${img('card-dos.jpg')}<span><b>${esc(u.nom)}</b><small>${esc(u.lieu)}</small><small>${esc(tr('À venir'))}</small></span></li>`).join('')}</ul>`;

  /* Top left of every page of the menu: one step back, and straight to the main menu. The house is a temple. `home`: false where leaving would drop a match. */
  const SIGNS = { back: '<path d="M11 4.5L3.5 12L11 19.5M4.5 12H20.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' };
  const sign = (act, label) => `<button type="button" data-act="${act}" title="${esc(label)}" aria-label="${esc(label)}">${SIGNS[act] ? `<svg aria-hidden="true" viewBox="0 0 24 24">${SIGNS[act]}</svg>` : paintIcon(act)}</button>`;
  const nav = (home) => `<div class="mfm-nav">${sign('back', tr('Retour'))}${home === false ? '' : sign('home', tr('Menu principal'))}</div>`;

  const maker = () => '<p class="mfm-studio">Crouton Interactive</p>';   // the studio, on both main menus

  const toDiscover = () => MFProgress.lessonDue() || !!(game && game.news && game.news());   // the lesson on decks, or a part of them not presented yet

  /* --- Cards --- */
  function cardsHome() {
    const news = fresh(), cards = modes().map((m) => {
      if (!canPlay(m)) return `<button type="button" class="mfm-mode" disabled><span class="mfm-card is-back">${img('card-dos.jpg')}<span class="mfm-label"><b>${esc(m.nom)}</b><small>${esc(lockNote(m))}${m.available ? '' : `<br>${esc(tr('À venir'))}`}</small></span></span></button>`;
      const turn = news.indexOf(m), isNew = turn >= 0, dot = m.id === 'decks' && toDiscover();   // just unlocked: the card turns over
      const note = m.id === 'intro' ? tr('Apprendre à jouer') : m.id === 'decks' ? tr('Composer ses 40 cartes') : m.id === 'multi' ? tr('Un duel en ligne') : m.id === 'sandbox' ? tr('Or illimité, les deux camps') : m.id === 'defi' ? tr('Gagner leurs pouvoirs') : tr("Des parties contre l'IA");
      return `<button type="button" class="mfm-mode${isNew ? ' is-new' : ''}${dot ? ' is-due' : ''}"${isNew ? ` style="--at:${TURN_AT + turn * TURN_NEXT}s"` : ''}${dot ? ` aria-label="${esc(tr('Decks, à découvrir'))}"` : ''} data-act="mode" data-id="${m.id}">${isNew ? burst() : ''}<span class="mfm-card"><span class="mfm-pic">${img(MODE_ART[m.id])}</span><b>${esc(m.nom)}</b><small>${esc(note)}</small>${isNew ? img('card-dos.jpg', 'mfm-veil') : ''}${dot ? '<i class="has-dot" aria-hidden="true"></i>' : ''}</span></button>`;
    }).join('');
    return `<div class="mfm-bg">${img('bg-home.jpg')}</div><div class="mfm-fade"></div>`
      + `<h1 class="mfm-title">Myths<br>Fight</h1><nav class="mfm-modes" aria-label="${esc(tr('Modes de jeu'))}">${cards}</nav>`
      + `<nav class="mfm-links" aria-label="${esc(tr('Menu'))}">${codexLink()}<button type="button" data-act="options">${esc(tr('Options'))}</button>${langWidget()}</nav>`
      + maker() + `<button type="button" class="mfm-switch" data-act="style" data-id="fresque" aria-label="${esc(tr('Passer au menu Fresque'))}">${paintIcon('fresco')}${esc(tr('Fresque'))}</button>` + (game ? `<div class="mfm-plates">${EmpyreanUI.plate()}${AccountUI.button()}</div>` : '') + portrait();
  }
  /* « Choisissez votre peuple » is a wheel: the chosen people at the centre, as many cards on each side. An even number of them is completed by one card for all those to come: a face-down card is then either one to open, with its padlock, or this one. */
  const FILL = FACTION_MENU_IDS.length % 2 ? 0 : 1;
  function turnWheel() {
    const n = FACTION_MENU_IDS.length, at = FACTION_MENU_IDS.indexOf(god);
    root.querySelectorAll('.mfm-heavens > *').forEach((c, i) => { const k = (i - at + n) % n; c.dataset.slot = i >= n ? -n / 2 : k > n / 2 ? k - n : k; });   // the one to come stays at the edge
  }
  function cardsChoice() {
    const gods = FACTION_MENU_IDS.map((id) => {
      const F = FACTIONS[id];
      if (factionLocked(id) || !GOD_ART[id]) return `<button type="button" class="mfm-god" disabled><span class="mfm-card is-back">${img('card-dos.jpg')}<span class="mfm-label"><b>${esc(F.nom)}</b><small>${esc(tr('Encore derrière le voile'))}</small></span></span></button>`;
      if (shut(id)) return `<button type="button" class="mfm-god is-shut" data-act="lot-sky" data-id="${id}" title="${esc(tr('Débloquer ce peuple chez la Cartomancienne'))}"><span class="mfm-card is-back">${img('card-dos.jpg')}<span class="mfm-label"><b>${PADLOCK}${esc(F.nom)}</b><small>${esc(fill(tr('À débloquer : {0}'), price()))}${unarmed() ? '' : `<br>${esc(fill(tr('ou {0} / {1} victoires, IA {2}'), MFCollection.beaten(id), LOTS.conquest.wins, AI_LEVELS[LOTS.conquest.level].nom))}`}</small></span></span></button>`;
      return `<button type="button" class="mfm-god" data-act="god" data-id="${id}"><span class="mfm-card"><span class="mfm-pic">${img(GOD_ART[id])}</span><b>${esc(F.nom)}</b><small>${esc(fill(tr('{0}, {1} lignées'), F.divine.nom, F.lineages.length))}</small></span></button>`;
    }).join('') + (FILL ? `<div class="mfm-god is-soon"><span class="mfm-card is-back">${img('card-dos.jpg')}<span class="mfm-label"><b>${esc(tr('Peuples à venir'))}</b><small>${UPCOMING_SKIES.map((u) => esc(u.nom)).join('<br>')}</small></span></span></div>` : '');
    return `<div class="mfm-bg">${Object.keys(SKY_ART).map((id) => `<img data-sky="${id}" src="${ART + SKY_ART[id]}" alt="" draggable="false">`).join('')}</div><div class="mfm-fade"></div>`
      + `<div class="mfm-choice"><header>${nav()}<h1>${esc(tr('Choisissez votre peuple'))}</h1></header>`
      + `<div class="mfm-heavens" role="group" aria-label="${esc(tr('Peuple'))}">${gods}</div>${FILL ? '' : soon()}`
      + `<footer><div class="mfm-against"><p class="mfm-cap" aria-hidden="true">${esc(tr("Niveau de l'IA adverse"))}</p>${levels()}</div><div class="mfm-set">${fog()}<div class="mfm-chips">${foeChip()}${deckChip()}</div></div><div class="mfm-go"><p class="mfm-cap mfm-match" role="status"></p><button type="button" class="mfm-play" data-act="play">${esc(tr('Lancer la partie'))}</button></div></footer></div>`;
  }

  /* --- Fresco --- */
  function fresco() {
    const bands = FRESCO.bands.map((b) => {
      const F = FACTIONS[b.id], locked = factionLocked(b.id);
      return `<div class="mfm-sky${locked || shut(b.id) ? ' is-locked' : ''}" data-band="${b.id}"><img src="assets/ui/menu-bg.png" alt="" draggable="false"><i></i>`
        + `<button type="button" data-act="god" data-id="${b.id}"><b>${esc(F.nom)}</b><small>${esc(locked ? tr('En développement') : shut(b.id) ? tr('Chez la Cartomancienne') : tr('Jouable'))}</small></button></div>`;
    }).join('') + UPCOMING_SKIES.map((u, i) => `<div class="mfm-sky is-soon" data-band="${u.id}"><img src="${ART}card-dos.jpg" alt="" draggable="false" style="object-position:${VEILS[i].x}% ${VEILS[i].x}%"><i></i><p><b>${esc(u.nom)}</b><small><span>${esc(u.lieu)} · </span>${esc(tr('À venir'))}</small></p></div>`).join('');
    const duel = MFProgress.unlocked('ia'), learnt = !MFProgress.inMenu('intro'), here = duel ? 'ia' : learnt ? 'decks' : 'intro';
    const nav = modes().map((m) => `<button type="button"${m.id === 'decks' && toDiscover() ? ` class="has-dot" aria-label="${esc(tr('Decks, à découvrir'))}"` : ''} data-act="mode" data-id="${m.id}"${canPlay(m) ? '' : ` disabled title="${esc(lockNote(m))}"${m.available ? ` aria-label="${esc(m.nom + ' · ' + tr('verrouillé'))}"` : ''}`}${m.id === here ? ' aria-pressed="true"' : ''}>${esc(m.nom)}${canPlay(m) ? '' : m.available ? '' : ' · ' + esc(tr('à venir'))}</button>`).join('');
    const arena = duel ? `${levels()}<p class="mfm-note"></p>${fog()}<div class="mfm-chips">${foeChip()}${deckChip()}</div><button type="button" class="mfm-play" data-act="play">${esc(tr("Entrer dans l'Arène"))}</button>`
      : learnt ? `<p>${esc(unarmed() ? tr('Recevez votre premier deck pour défier un dieu rival.') : tr('Suivez la leçon des decks pour défier un dieu rival.'))}</p><button type="button" class="mfm-play" data-act="mode" data-id="decks">${esc(tr('Voir mes decks'))}</button>`
      : `<p>${esc(tr("Terminez l'introduction pour défier un dieu rival."))}</p><button type="button" class="mfm-play" data-act="mode" data-id="intro">${esc(tr("Commencer l'introduction"))}</button>`;
    return `${bands}<header class="mfm-top"><div class="mfm-brand">${portrait()}<h1>Myths Fight</h1></div><nav class="mfm-tabs" aria-label="${esc(tr('Modes de jeu'))}">${nav}</nav>`
      + `<nav class="mfm-links" aria-label="${esc(tr('Menu'))}">${game ? AccountUI.button(true) : ''}${skyLink()}${codexLink()}<button type="button" data-act="options">${esc(tr('Options'))}</button>${langWidget()}</nav></header>`
      + `<section class="mfm-arena"><h2></h2><p class="mfm-line"></p><div class="mfm-open">${arena}</div><p class="mfm-closed">${esc(tr('En développement'))}</p><button type="button" class="mfm-play mfm-shop" data-act="lot-sky">${esc(tr('Chez la Cartomancienne') + (unarmed() ? '' : ' : ' + price()))}</button></section>`
      + maker() + `<button type="button" class="mfm-switch" data-act="style" data-id="cartes">${paintIcon('toCards')}${esc(tr('Menu cartes'))}</button>`;
  }
  // Places the bands: slanted columns on a wide screen, slanted rows on a tall one. The chosen one is wider, those to come are slivers.
  function layoutFresco() {
    const W = root.clientWidth, H = root.clientHeight, tall = W / H < 0.8, bands = FRESCO.bands.concat(VEILS), n = bands.length;
    const len = tall ? H : W, veil = len * (tall ? 0.034 : 56 / 1600), slant = tall ? W * 0.09 : H * 70 / 900, foot = tall ? slant / 2 : 0;
    const top = stage.querySelector('.mfm-top'), arena = stage.querySelector('.mfm-arena'), room = len - (veil * VEILS.length + foot + 60 * (FRESCO.bands.length - 1));   // room: the closed bands keep 60 px, for their name and a finger
    const need = tall && god === FRESCO.bands[0].id ? top.offsetTop + top.offsetHeight + arena.offsetHeight + slant / 2 + 10 : 0;   // upright phone: the name of the first pantheon stays below the tabs
    const open = Math.max(len * (tall ? 0.58 : 660 / 1600), Math.min(need, room)), shut = (len - open - veil * VEILS.length - foot) / (FRESCO.bands.length - 1);   // foot: the last row does not slant at the bottom, its name needs the room
    const gap = Math.max(2, len * 3 / 1600);
    const s = Math.max(W / 1600, H / 900);
    let at = 0;
    bands.forEach((b, i) => {
      const on = b.id === god, size = on ? open : b.soon ? veil + (i === n - 1 ? foot : 0) : shut, first = i === 0, last = i === n - 1;
      const a = first ? 0 : at - slant / 2 + gap, z = last ? len : at + size + slant / 2, d = z - a;
      const el = stage.querySelector(`[data-band="${b.id}"]`), pic = el.firstChild, px = (v) => v.toFixed(1) + 'px';
      const l0 = first ? 0 : slant, r0 = last ? 0 : slant;
      if (tall) {
        const iw = Math.max(W * (on ? 3.3 : 2.4), (open + slant) * 1.15 * FRESCO.w / FRESCO.h), ih = iw * FRESCO.h / FRESCO.w;
        el.style.cssText = `left:0;width:100%;top:${px(a)};height:${px(d)};clip-path:polygon(0 ${px(l0)},100% 0,100% calc(100% - ${px(r0)}),0 100%)`;
        if (!b.soon) pic.style.cssText = `width:${px(iw)};left:${px(Math.min(0, Math.max(W - iw, W / 2 - b.fx / FRESCO.w * iw)))};top:${px(Math.max(d - ih, on ? 0 : -ih * 0.12))}`;
      } else {
        const zoom = (on && b.openZoom || b.zoom) * s, iw = FRESCO.w * zoom;
        el.style.cssText = `top:0;height:100%;left:${px(a)};width:${px(d)};clip-path:polygon(${px(l0)} 0,100% 0,calc(100% - ${px(r0)}) 100%,0 100%)`;
        if (!b.soon) pic.style.cssText = `width:${px(iw)};left:${px(Math.min(0, Math.max(d - iw, d / 2 - b.fx * zoom)))};top:${px(-35 * s)}`;
      }
      el.classList.toggle('is-open', on);
      if (on) {
        const t = stage.querySelector('.mfm-arena').style;
        t.left = tall ? '' : px(first ? 48 * W / 1600 : at + slant * 0.45);
        t.bottom = tall ? px(H - z + slant * (last ? 0.3 : 1)) : '';
      }
      at += size;
    });
    root.classList.toggle('is-tall', tall);
  }

  /* --- Shared by the inner screens --- */
  const head = (title, home) => `<header class="mfm-head">${nav(home)}<h1>${esc(title)}</h1></header>`;
  const slider = () => `<label class="mfm-vol"><span>${paintIcon('sound')}${esc(tr('Volume'))}</span><input type="range" min="0" max="100" step="10" data-act="volume"><output></output></label>`;
  const bigCard = (act, id, art, name, note, cls) => `<button type="button" class="mfm-big ${cls || ''}" data-act="${act}" data-id="${id}"><span class="mfm-card"><span class="mfm-pic">${img(art)}</span><b>${esc(name)}</b><small>${esc(note)}</small></span></button>`;
  function duration(t) {
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m ? fill(tr('{0} min {1} s'), m, s) : fill(tr('{0} s'), s);
  }

  /* --- Sandbox: one pantheon per side --- */
  const SIDES = [['left', 'sandboxLeft'], ['right', 'sandboxRight']];
  function sandbox() {
    const names = { left: tr('Joueur 1'), right: tr('Joueur 2') };
    return SIDES.map(([side]) => `<div class="mfm-bg is-${side}">${Object.keys(SKY_ART).map((id) => `<img data-side="${side}" data-sky="${id}" src="${ART + SKY_ART[id]}" alt="" draggable="false">`).join('')}</div>`).join('')
      + `<div class="mfm-fade"></div><div class="mfm-page">${head(tr('Bac à sable'))}<main class="mfm-duel">`
      + SIDES.map(([side]) => `<section class="mfm-side is-${side}" aria-label="${esc(names[side])}"><h2>${esc(names[side])}</h2><div><div class="mfm-card mfm-chosen" data-side="${side}"><span class="mfm-pic"><img src="" alt="" draggable="false"></span><b></b></div><div class="mfm-hand">`
        + FACTION_MENU_IDS.map((id) => (factionLocked(id) || !GOD_ART[id]
          ? `<button type="button" disabled>${img('card-dos.jpg')}<b>${esc(FACTIONS[id].nom)}</b><small>${esc(tr('À venir'))}</small></button>`
          : `<button type="button" data-act="side" data-side="${side}" data-id="${id}">${img(GOD_ART[id])}<b>${esc(FACTIONS[id].nom)}</b></button>`)).join('') + '</div></div></section>').join(`<i class="mfm-versus" aria-hidden="true">${esc(tr('contre'))}</i>`)
      + `</main>${soon()}<footer><p>${fill(esc(tr("Or illimité, aucune IA. Vous jouez les deux camps : {0} passe de l'un à l'autre.")), `<kbd>${esc(keyLabel(Keybinds.get('sandboxSide')))}</kbd>`)}</p>${fog()}<button type="button" class="mfm-play" data-act="sandbox">${esc(tr('Lancer la partie'))}</button></footer></div>`;
  }

  let warKind = '';   // the mode of the game about to be created: a duel, or one of WarUI.KINDS
  const kindPick = () => (typeof WarUI === 'undefined' || !WarUI.READY.length ? '' : `<div class="mfm-seg mfm-kinds" role="group" aria-label="${esc(tr('Mode'))}">${[['', '1 v 1', () => tr('Duel')]].concat(WarUI.KINDS.filter((k) => WarUI.READY.includes(k[0]))).map(([id, label, name]) => `<button type="button" data-act="war-kind" data-id="${id}" aria-pressed="${id === warKind}" title="${esc(name())}">${esc(label)}</button>`).join('')}</div>`);
  /* --- Online duel (js3d/duel.js): a room and its code, then a pantheon each --- */
  function multi() {
    const v = Duel.view(), r = v.room, bg = `<div class="mfm-bg">${Object.keys(SKY_ART).map((id) => `<img class="${id === (r ? r.faction : 'olympe') ? 'is-on' : ''}" src="${ART + SKY_ART[id]}" alt="" draggable="false">`).join('')}</div><div class="mfm-fade"></div>`, title = head(tr('Multijoueur'));
    if (r && r.watch) return bg + `<div class="mfm-page">${title}<main class="mfm-lobby is-watch"><section class="mfm-panel"><h2>${EYE}${esc(tr('Vous regardez'))}</h2><p role="status">${esc(r.side ? tr('Les joueurs se préparent. La partie s’affichera dès qu’elle commence.') : tr('Connexion…'))}</p><button type="button" class="mfm-second" data-act="duel-stop">${esc(tr('Arrêter de regarder'))}</button></section></main></div>`;
    if (!r || !r.side) return bg + `<div class="mfm-page">${title}<main class="mfm-lobby">${FriendsUI.lobby()}<section class="mfm-panel"><h2>${esc(tr('Créer une partie'))}</h2>${kindPick()}<p>${esc(warKind ? tr('Vous recevez un code de 5 lettres à envoyer à vos amis. L’IA tient les places vides.') : tr('Vous recevez un code de 5 lettres à envoyer à votre adversaire.'))}</p><button type="button" class="mfm-play" data-act="duel-host"${r ? ' disabled' : ''}>${esc(tr('Créer'))}</button></section>`
      + `<section class="mfm-panel"><h2>${esc(tr('Rejoindre une partie'))}</h2><p>${esc(tr("Entrez le code reçu, ou ouvrez le lien de l'invitation."))}</p><div><input type="text" data-act="duel-code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="${esc(tr('Code de la partie'))}" placeholder="ABCDE" value="${esc(v.typed)}"><button type="button" class="mfm-play" data-act="duel-join"${r ? ' disabled' : ''}>${esc(tr('Rejoindre'))}</button></div><button type="button" class="mfm-second mfm-watch" data-act="duel-watch"${r ? ' disabled' : ''}>${EYE}${esc(tr('Regarder sans jouer'))}</button></section>`
      + `<p class="mfm-news" role="status">${esc(r ? tr('Connexion…') : v.error)}${!r && (v.refused === 'begun' || v.refused === 'full') ? ' ' + esc(tr('Vous pouvez la regarder.')) : ''}</p></main></div>`;
    if (r.war) { const own = unarmed() ? FACTION_MENU_IDS.filter((id) => CARD_DECKS[id]) : MFCollection.skies(); return r.table ? WarUI.lobby(r, bg, title, own.filter((id) => GOD_ART[id]), (id) => img(PORTRAIT[id])) : bg + title; }
    const foe = r.peer, lent = unarmed(), skies = (lent ? FACTION_MENU_IDS.filter((id) => CARD_DECKS[id]) : MFCollection.skies()).filter((id) => GOD_ART[id]), host = r.side === 'left';
    const state = !foe ? tr('En attente d\'un adversaire…') : !foe.on ? tr('Adversaire déconnecté') : foe.ok ? tr('Prêt') : tr('Choisit son peuple…');
    const chosen = (id, back) => `<div class="mfm-card mfm-chosen${back ? ' is-back' : ''}">${back ? img('card-dos.jpg') : `<span class="mfm-pic">${img(PORTRAIT[id])}</span><b>${esc(FACTIONS[id].nom)}</b>`}</div>`;
    const why = Duel.stakeBar(r.faction), can = !why, theirs = !!foe && foe.stake, stake = !can ? why : r.stake && theirs ? fill(tr('Cartes en jeu : le gagnant pioche 1 à {0} cartes dans le deck du perdant, qui les perd.'), LOTS.loot[2])
      : r.stake ? tr("La mise ne compte que si l'adversaire l'accepte aussi.") : theirs ? tr("L'adversaire met ses cartes en jeu. Faites comme lui pour accepter la mise.") : tr('Sans mise : personne ne gagne ni ne perd de cartes.');
    return bg + `<div class="mfm-page">${title}<div class="mfm-code"><span>${esc(tr('Code'))}</span><strong>${esc(r.code)}</strong>${foe ? '' : `<button type="button" class="mfm-second" data-act="duel-copy">${esc(tr('Copier le lien'))}</button>`}${FriendsUI.pick(!!foe)}</div><main class="mfm-duel">`
      + `<section class="mfm-side is-left" aria-label="${esc(tr('Vous'))}"><h2>${MFFaces.img(MFAccount.face())}${esc(tr('Vous'))}</h2><div>${chosen(r.faction)}<div class="mfm-hand">${skies.map((id) => { const ready = !!MFDecks.lines(id); return `<button type="button" data-act="duel-sky" data-id="${id}" aria-pressed="${id === r.faction}"${r.ok ? ' disabled' : ''}>${img(GOD_ART[id])}<b>${esc(FACTIONS[id].nom)}</b>${ready ? '' : `<small>${esc(lent ? tr('Deck prêté') : tr('Deck incomplet'))}</small>`}</button>`; }).join('')}</div></div>`
      + `<p class="mfm-news">${esc(fill(tr('Deck : {0}'), MFDecks.lines(r.faction) ? MFDecks.title(MFDecks.of(r.faction)) : tr(DECK_RULES.starterName[r.faction])))}</p></section><div class="mfm-middle"><i class="mfm-versus" aria-hidden="true">${esc(tr('contre'))}</i>`
      + `<div class="mfm-stake${r.stake && theirs ? ' is-on' : ''}"><button type="button" class="mfm-fog" role="switch" data-act="duel-stake" aria-checked="${r.stake}"${r.ok || !can ? ' disabled' : ''}><span>${esc(tr('Mettre mes cartes en jeu'))}</span><i class="mfm-toggle" aria-hidden="true"></i></button><p role="status">${esc(stake)}</p>`
      + `<button type="button" class="mfm-fog is-later" role="switch" aria-checked="false" disabled><span>${esc(tr('Miser tout mon deck'))}<small>${esc(tr('À venir, pour les joueurs expérimentés'))}</small></span><i class="mfm-toggle" aria-hidden="true"></i></button></div></div>`   // docs/17 « Mise » : its conditions are still to be decided
      + `<section class="mfm-side is-right" aria-label="${esc(tr('Adversaire'))}"><h2>${MFFaces.img(Duel.face(0))}${esc(tr('Adversaire'))}</h2><div>${foe && foe.faction && FACTIONS[foe.faction] && PORTRAIT[foe.faction] ? chosen(foe.faction) : chosen('', true)}</div><p class="mfm-news" role="status">${esc(state)}${foe && foe.on ? '<br>' + esc(theirs ? tr('Met ses cartes en jeu') : tr('Joue sans mise')) : ''}</p></section></main>`
      + `<footer>${host ? fogSwitch(`data-act="duel-fog" aria-checked="${r.fog}"${r.ok ? ' disabled' : ''}`) : `<p>${esc(r.fog ? tr('Avec brouillard de guerre') : tr('Sans brouillard de guerre'))}</p>`}${eyesSwitch()}<button type="button" class="mfm-play" data-act="duel-ready">${esc(r.ok ? tr('Annuler') : tr('Prêt'))}</button></footer></div>`;
  }

  /* --- Options, key bindings included --- */
  function options() {
    const row = (label, control) => `<div class="mfm-row"><span>${esc(label)}</span>${control}</div>`;
    const seg = (key, label, list) => row(label, `<div class="mfm-seg" role="group" aria-label="${esc(label)}">${list.map(([v, name]) => `<button type="button" data-act="set" data-id="${key}" data-value="${v}">${esc(name)}</button>`).join('')}</div>`);
    const toggle = (key, label) => row(label, `<button type="button" class="mfm-toggle" role="switch" aria-label="${esc(label)}" data-act="toggle" data-id="${key}"></button>`);
    // Switching the renderer reloads the page: not offered while a game is paused, it would be lost.
    const renderer = ui.optionsFrom === 'pause' ? '' : seg('renderer', tr('Rendu'), [['3d', '3D'], ['2d', '2D']]);
    // The pointer over the battlefield: its drawing is the label, and it can be tried on its own button.
    const cursor = typeof MFCursors === 'undefined' ? '' : `<div class="mfm-row is-cursor"><span>${esc(tr('Curseur'))}</span><div class="mfm-seg" role="group" aria-label="${esc(tr('Curseur'))}">${MFCursors.list().map((c) => `<button type="button" data-act="set" data-id="cursor" data-value="${c.id}" aria-label="${esc(c.name)}" title="${esc(c.name)}" style="cursor:${esc(MFCursors.css(c.id))}">${c.icon}</button>`).join('')}</div></div>`;
    return `<div class="mfm-bg">${img('bg-options.jpg')}</div><div class="mfm-page">${head(tr('Options'), ui.optionsFrom !== 'pause')}<main class="mfm-panels"><div class="mfm-panel">`
      + `<section><h2>${paintIcon('panel')}${esc(tr('Interface'))}</h2>${seg('menuStyle', tr('Menu'), [['cartes', tr('Cartes')], ['fresque', tr('Fresque')]])}${game ? seg('hudStyle', tr('En jeu'), [['cartes', tr('Cartes')], ['bandeau', tr('Bandeau')]]) : ''}${renderer}${cursor}${toggle('showHealthBars', tr('Barres de vie'))}</section>`
      + (game ? `<section><h2>${paintIcon('graphics')}${esc(tr('Graphismes'))}</h2>${seg('graphics', tr('Qualité'), [['legere', tr('Légère')], ['moyenne', tr('Moyenne')], ['haute', tr('Haute')]])}`
        + seg('resolution', tr('Netteté'), [['reduite', tr('Réduite')], ['pleine', tr('Pleine')]]) + seg('shadows', tr('Ombres'), [['sans', tr('Sans')], ['simples', tr('Simples')], ['nettes', tr('Nettes')]]) + seg('decor', tr('Décor'), [['leger', tr('Léger')], ['complet', tr('Complet')]]) + '</section>' : '')
      + `<section><h2>${paintIcon('sound')}${esc(tr('Sons'))}</h2>${slider()}${seg('menuTheme', tr('Musique du menu'), [[1, '1'], [2, '2'], [3, '3']])}</section>`
      + `<section><h2>${paintIcon('pace')}${esc(tr('Jeu'))}</h2>${seg('gameSpeed', tr('Vitesse'), SPEED_STEPS.map((v) => [v, '× ' + v.toLocaleString(MFI18N.getLang())]))}${toggle('debugMode', tr('Mode debug'))}${game && MFSettings.get('debugMode') ? toggle('allCards', tr('Toutes les cartes dans les decks (test)')) : ''}</section></div>`
      + `<section class="mfm-panel"><h2>${paintIcon('keys')}${esc(tr('Raccourcis'))}</h2><div>${KEYBIND_DEFS.map((a) => row(a.label, `<button type="button" class="mfm-key" data-act="rebind" data-id="${a.id}"></button>`)).join('')}</div>`
      + `<div class="mfm-row is-note"><span>${esc(tr('1 à 8, H, D, C, T, S, V et Échap sont fixes'))}</span><button type="button" class="mfm-link" data-act="resetkeys">${esc(tr('Tout rétablir'))}</button></div></section></main></div>`;
  }

  /* --- Codex: the story ; its other pages are in js3d/codex-ui.js --- */
  // The story is stored as wrapped lines, one empty line between paragraphs: one page per paragraph.
  function pages(lines) {
    const glue = MFI18N.getLang() === 'zh' && lines === CODEX_HISTOIRE ? '' : ' ', out = [[]];
    lines.forEach((l) => { if (l === '') out.push([]); else out[out.length - 1].push(l); });
    return out.filter((p) => p.length).map((p) => p.join(glue));
  }
  // Which picture goes with which page: read on the French source, whatever the language on screen.
  const pageArt = (i) => {
    const t = pages(I18N_SRC.codexHistoire)[i] || '', sky = pageSky(i), found = PAGE_ART.find((p) => p[0].test(t));
    return sky ? GOD_ART[sky] : found ? found[1] : 'card-histoire.jpg';
  };
  const PAGE_SKY = [[/^Écoute d'abord les dieux de l'Olympe/, 'olympe'], [/^Écoute maintenant les seigneurs d'Asgard/, 'asgard'], [/^Écoute les dieux de Khemet/, 'khemet'], [/^Écoute enfin les dieux du Svarga/, 'svarga']];
  const PAGE_ART = [[/^L'homme, lui/, 'card-film.jpg'], [/^Car voici/, 'card-menu.jpg'], [/^Et c'est pourquoi/, '../cards/pouvoir-vajra.jpg'], [/^Et lorsqu'un peuple/, 'bg-khemet.jpg'], [/^Telle est en effet/, 'bg-olympe.jpg'], [/^Devant quoi/, '../cards/pouvoir-pesee.jpg'],
    [/^Or il vient/, 'card-multi.jpg'], [/^Ce lieu/, 'bg-home.jpg'], [/^Car telle est la loi/, 'card-duel.jpg'], [/^Voilà les quatre/, 'bg-film.jpg'], [/^Qui donc/, 'bg-svarga.jpg'], [/^Cette main/, 'card-decks.jpg']];
  const pageSky = (i) => { const t = pages(I18N_SRC.codexHistoire)[i] || '', p = PAGE_SKY.find((s) => s[0].test(t)); return p ? p[1] : ''; };
  function story() {
    const n = pages(CODEX_HISTOIRE).length;
    return `<div class="mfm-bg is-dim">${img('bg-codex.jpg')}</div><div class="mfm-fade"></div><div class="mfm-page">${head(tr('Histoire'))}<main class="mfm-story"><div class="mfm-plate"><div class="mfm-card" aria-hidden="true"><img src="" alt="" draggable="false"></div><button type="button" class="mfm-second" data-act="codex-story" hidden></button></div>`
      + `<div><article class="mfm-sheet" aria-live="polite" tabindex="0"><p></p></article><nav aria-label="${esc(tr('Pages'))}"><button type="button" class="mfm-second" data-act="page" data-id="-1">${esc(tr('Précédente'))}</button>`
      + `<div class="mfm-dots">${Array.from({ length: n }, (_, i) => `<button type="button" data-act="goto" data-id="${i}" aria-label="${esc(fill(tr('Page {0} sur {1}'), i + 1, n))}"></button>`).join('')}</div>`
      + `<button type="button" class="mfm-play" data-act="page" data-id="1">${esc(tr('Suivante'))}</button></nav></div></main></div>`;
  }

  /* --- Pause and end of the game --- */
  /* What giving up leads to (docs/01 « Abandonner »). */
  function givenUp() {
    const w = game.world(); if (ui.watch) return tr('Retour au menu'); if (w.war) return tr('Une IA prend votre place'); if (w.duel && Duel.staked()) return tr('Votre adversaire pioche dans votre deck');
    return w.trial ? tr('Retour au Défi des dieux') : w.tutorial || w.sandbox ? (afterGame() === 'codex' ? tr('Retour au Codex') : tr('Retour au menu')) : tr('Votre adversaire gagne');
  }
  function pause() {
    const duel = game.world().duel, fac = game.player().faction, many = Sound.factionThemeCount(fac) > 1;
    const arrow = (step, label, d) => (many ? `<button type="button" data-act="song" data-id="${step}" aria-label="${esc(label)}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg></button>` : '');
    return `<div class="mfm-page" role="dialog" aria-label="${esc(tr('Pause'))}"><h1>${esc(tr('Pause'))}</h1><main class="mfm-trio">`
      + (duel ? '' : bigCard('restart', '', 'card-refaire.jpg', tr('Recommencer'), tr('Mêmes peuples'))) + bigCard('resume', '', 'card-reprendre.jpg', ui.watch ? tr('Continuer') : tr('Reprendre'), duel ? tr('La partie continue') : tr('Échap'), 'is-main') + bigCard('quit', '', 'card-menu.jpg', ui.watch ? tr('Arrêter de regarder') : tr('Abandonner'), givenUp())
      + `</main>${!ui.watch && duel && Duel.view().room ? `<div class="mfm-bar is-eyes">${eyesSwitch()}<p>${Duel.letsIn() ? fill(esc(tr('Code pour regarder : {0}')), `<b>${esc(Duel.view().room.code)}</b>`) : ''}</p></div>` : ''}<div class="mfm-bar">${slider()}<div class="mfm-song" role="group" aria-label="${esc(tr('Thème musical'))}">${arrow(-1, tr('Thème précédent'), 'M15 5L8 12L15 19')}<span aria-live="polite"></span>${arrow(1, tr('Thème suivant'), 'M9 5L16 12L9 19')}</div><button type="button" class="mfm-second" data-act="options">${paintIcon('options')}${esc(tr('Options'))}</button></div></div>`;
  }
  /* The game a crash or a closed tab has cut short (js/resume.js, docs/06). Same look as the pause. */
  let held;   // { left, right, level, t }, null: none ; read once, at the first menu
  const cutShort = () => { if (held === undefined) held = game && game.resume ? MFResume.waiting() : null; return held; };
  function comeback() {
    const names = fill(tr('{0} contre {1}'), FACTIONS[held.left].nom, FACTIONS[held.right].nom);
    return `<div class="mfm-bg">${img(SKY_ART[held.left])}</div><div class="mfm-fade"></div><div class="mfm-page" role="dialog" aria-label="${esc(tr('Partie interrompue'))}"><h1>${esc(tr('Partie interrompue'))}</h1><main class="mfm-trio">`
      + bigCard('comeback', '', 'card-reprendre.jpg', tr('Reprendre'), names + ' · ' + duration(held.t), 'is-main') + bigCard('forsake', '', 'card-menu.jpg', tr('Abandonner'), tr('Retour au menu')) + '</main></div>';
  }
  const maxNote = (w) => (w.debugged ? `<p class="mfm-gain is-quiet">${esc(tr('Partie jouée avec les outils Debug : elle ne compte pas.'))}</p>` : w.voided ? `<p class="mfm-gain is-quiet">${esc(fill(tr('Partie abandonnée avant {0} minutes : elle ne compte pas.'), LOTS.lossAfter / 60))}</p>` : '');
  const questNote = (w) => { const l = game ? Trials3D.questLine(w) : ''; return l ? `<p class="mfm-gain${w.quest.length ? '' : ' is-quiet'}">${esc(l)}</p>` : ''; };   // docs/20
  const verdictSign = (won) => (won ? paintIcon('victory', 'mfm-sign') : paintIcon('defeat', 'mfm-sign'));   // above the verdict
  /* End of a trial of the gods (docs/20). Won: the power itself comes on the next page (reward). */
  function trialOver(w) {
    const T = w.trial, pw = FACTIONS[T.sky].powers[T.def.power], won = w.winner === game.player().side, god = Trials3D.godOf(T.def.id);
    return `<div class="mfm-bg">${img(SKY_ART[T.sky])}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page is-trialover ${won ? 'is-won' : 'is-lost'}">`
      + `<div class="mfm-fall" aria-hidden="true"><div class="mfm-card is-winner"><span class="mfm-pic">${img('../cards/pouvoir-' + pw.id + '.jpg')}</span><b>${esc(god)}</b><small>${esc(pw.nom)}</small></div></div>`
      + `<main class="mfm-verdict">${verdictSign(won)}<h1>${esc(won ? tr('Épreuve gagnée') : tr('Épreuve perdue'))}</h1><p>${esc(won ? fill(tr('{0} reconnaît votre valeur.'), god) : T.fallen ? (T.def.feat ? Feats3D.lost() : Pails3D.lost()) : tr('Votre Sanctuaire est tombé.'))}</p>${won && T.first && MFProgress.ended() && MFCollection.gods().won === MFCollection.gods().all ? `<p class="mfm-gain">${esc(tr('Tous les dieux sont vaincus ! Les fiches complètes des créatures et des pouvoirs vous sont ouvertes.'))}</p>` : ''}${questNote(w)}${ProfileUI.gain(w.xp)}${LineageUI.gained(w)}<p class="${w.watched ? 'mfm-watched' : 'mfm-recap'}">${esc(won ? duration(T.t) : w.watched ? tr("Quelqu'un a suivi le combat.") : tr("Rien n'est perdu : une épreuve se rejoue autant de fois que vous voulez."))}</p>`
      + `<div>${won ? `<button type="button" class="mfm-play" data-act="mode" data-id="defi">${esc(T.first ? tr('Recevoir son pouvoir') : tr('Continuer'))}</button>` : w.watched ? `<button type="button" class="mfm-play" data-act="mode" data-id="defi">${esc(tr('Continuer'))}</button>` : `<button type="button" class="mfm-play" data-act="restart">${esc(tr('Recommencer'))}</button><button type="button" class="mfm-second" data-act="mode" data-id="defi">${esc(tr('Défi des dieux'))}</button>`}</div></main></div>`;
  }
  /* Several roads (js/war.js): no stake, no loot. */
  const NEXT_ICON = { restart: paintIcon('duel'), 'duel-again': paintIcon('duel'), quit: paintIcon('home') };   // end of a match
  function warOver(w) {
    const v = WarUI.verdict(), net = Duel.view(), r = net && net.room;
    return `<div class="mfm-bg">${img(SKY_ART[v.best] || 'bg-codex.jpg')}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page ${v.won ? 'is-won' : 'is-lost'}">`
      + `<div class="mfm-fall" aria-hidden="true"><div class="mfm-card is-fallen">${img(PORTRAIT[v.fallen] || 'card-dos.jpg')}</div><div class="mfm-card is-winner"><span class="mfm-pic">${img(PORTRAIT[v.best] || 'card-dos.jpg')}</span><b>${esc(FACTIONS[v.best].nom)}</b><small>${esc(tr('règne sur cet âge'))}</small></div></div>`
      + `<main class="mfm-verdict">${verdictSign(v.won)}<h1>${esc(v.won ? tr('Victoire !') : tr('Défaite'))}</h1><p>${esc(v.line)}</p><p class="mfm-recap">${esc(v.recap + ' · ' + duration(w.t))}</p>${ProfileUI.gain(w.xp)}${LineageUI.gained(w)}<div>`
      + (r && net.ended ? `<button type="button" class="mfm-play" data-act="duel-again">${NEXT_ICON.restart}${esc(r.ok ? tr('Attente de la réponse…') : tr('Revanche'))}</button><button type="button" class="mfm-second" data-act="duel-room">${esc(tr('Changer de peuple'))}</button>` : '') + `<button type="button" class="mfm-second" data-act="quit">${NEXT_ICON.quit}${esc(tr('Menu principal'))}</button></div></main></div>`;
  }
  /* A match one only looked at: who won, and nothing gained. */
  function overWatched(w) {
    const v = w.war ? WarUI.verdict() : { best: w.players[w.winner].faction, fallen: w.players[w.winner === 'left' ? 'right' : 'left'].faction }, name = (id) => FACTIONS[id].nom, r = Duel.view().room;
    return `<div class="mfm-bg">${img(SKY_ART[v.best] || 'bg-codex.jpg')}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page is-won"><div class="mfm-fall" aria-hidden="true"><div class="mfm-card is-fallen">${img(PORTRAIT[v.fallen] || 'card-dos.jpg')}</div><div class="mfm-card is-winner"><span class="mfm-pic">${img(PORTRAIT[v.best] || 'card-dos.jpg')}</span><b>${esc(name(v.best))}</b><small>${esc(tr('règne sur cet âge'))}</small></div></div>`
      + `<main class="mfm-verdict is-watched">${verdictSign(true)}<h1>${esc(tr('Partie terminée'))}</h1><p>${esc(w.war ? fill(tr('Vainqueur : {0}'), v.names) : fill(tr('Vainqueur : {0}'), (w.winner === 'left' ? tr('Joueur 1') : tr('Joueur 2')) + ', ' + name(v.best)))}${w.forfeit ? '. ' + esc(tr('Son adversaire a quitté la partie.')) : ''}</p><p class="mfm-recap">${esc((w.war ? v.recap : fill(tr('{0} contre {1}'), name(w.players.left.faction), name(w.players.right.faction))) + ' · ' + duration(w.t))}</p>`
      + `${r ? `<p class="mfm-recap" role="status">${esc(tr('S’ils rejouent, la partie suivante s’affichera ici.'))}</p>` : ''}<div><button type="button" class="mfm-play" data-act="quit">${NEXT_ICON.quit}${esc(tr('Menu principal'))}</button></div></main></div>`;
  }
  function over() {
    if (ui.watch) return overWatched(game.world());
    if (game.world().war) return warOver(game.world());
    if (game.world().trial) return trialOver(game.world());
    const w = game.world(), won = w.winner === game.player().side, winner = w.players[w.winner].faction, me = game.player(), foe = w.players[w.winner === me.side ? (me.side === 'left' ? 'right' : 'left') : w.winner];
    const loser = won ? foe.faction : me.faction, name = (id) => FACTIONS[id].nom;
    const net = w.duel ? Duel.view() : null, foeHere = net && net.room && net.room.peer && net.room.peer.on;
    const recap = net ? fill(tr('{0} contre {1}, en ligne, {2}'), name(me.faction), name(foe.faction), duration(w.t)) : w.sandbox ? fill(tr('{0} contre {1}, bac à sable, {2}'), name(me.faction), name(foe.faction), duration(w.t))
      : fill(tr('{0} contre {1}, IA {2}, {3}'), name(me.faction), name(foe.faction), AI_LEVELS[foe.aiLevel] ? AI_LEVELS[foe.aiLevel].nom : '', duration(w.t));
    const g = w.progress, gain = !g ? '' : g.mode === 'niveau' ? fill(tr("L'IA {0} est débloquée !"), AI_LEVELS[g.level].nom) : g.mode === 'editeur' ? (g.opened ? tr('Éditeur de cartes gagné ! Il arrivera plus tard.') : fill(tr('Éditeur de cartes : {0} sur {1} victoires'), g.wins, g.goal))
      : g.opened ? tr('Bac à sable débloqué !') : fill(tr('Bac à sable : {0} sur {1} victoires'), g.wins, g.goal);
    const lost = w.lost && w.lost.length ? w.lost : null, again = !!net && !!net.room && net.room.stake && foeHere && net.room.peer.stake;
    const loot = w.spoils && MFCollection.loot(), toDraw = loot ? loot.n - loot.got.length : 0, next = (act, label, main) => `<button type="button" class="${main ? 'mfm-play' : 'mfm-second'}" data-act="${act}">${NEXT_ICON[act] || ''}${esc(label)}</button>`;
    const large = !w.spoils ? '' : ['', tr('Votre Sanctuaire est intact.'), tr("L'ennemi n'a jamais atteint vos terres.")][w.spoils.tier || 0];
    const c = w.spoils, won2 = c && c.embers ? fill(tr('+{0} Braises'), c.embers) : '';   // docs/17
    return `<div class="mfm-bg">${img(SKY_ART[winner] || 'bg-codex.jpg')}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page ${won ? 'is-won' : 'is-lost'}${lost && !Duel.watch() ? ' has-lost' : ''}">`
      + `<div class="mfm-fall" aria-hidden="true"><div class="mfm-card is-fallen">${img(PORTRAIT[loser] || 'card-dos.jpg')}</div><div class="mfm-card is-winner"><span class="mfm-pic">${img(PORTRAIT[winner] || 'card-dos.jpg')}</span><b>${esc(name(winner))}</b><small>${esc(tr('règne sur cet âge'))}</small></div></div>`
      + `<main class="mfm-verdict${loot ? ' has-loot' : ''}">${verdictSign(won)}<h1>${esc(won ? tr('Victoire !') : tr('Défaite'))}</h1><p>${esc(w.forfeit ? tr("L'adversaire a quitté le duel.") : won ? tr('Le Sanctuaire ennemi est tombé.') : w.gaveUp ? tr('Vous avez abandonné la partie.') : tr('Votre Sanctuaire est tombé.'))}${large ? ' ' + esc(large) : ''}</p><p class="mfm-recap">${esc(recap)}</p>${maxNote(w)}${!lost ? '' : Duel.watch() ? `<p class="mfm-gain" role="status">${esc(lost.length > 1 ? fill(tr('Votre adversaire va piocher {0} cartes dans votre deck. Vous verrez son choix en direct.'), lost.length) : tr('Votre adversaire va piocher 1 carte dans votre deck. Vous verrez son choix en direct.'))}</p>` : taken(lost, me.faction)}${net && Duel.settling() ? `<p class="mfm-gain" role="status">${esc(won ? tr("L'adversaire termine le combat sur son écran. Vos cartes à piocher arrivent dans quelques secondes.") : tr("L'adversaire termine le combat sur son écran. Le sort de votre mise arrive dans quelques secondes."))}</p>` : ''}${gain ? `<p class="mfm-gain">${esc(gain)}</p>` : ''}${questNote(w)}${game ? ProfileUI.gain(w.xp) + LineageUI.gained(w) : ''}${c && c.shut ? `<p class="mfm-recap">${esc(fill(tr('Aucune carte à piocher : vous n\'avez pas encore débloqué ce peuple ({0}).'), name(c.shut)) + ' ' + conquest(c.shut))}</p>` : ''}${c && c.weaned ? `<p class="mfm-recap">${esc(fill(tr("Aucune carte à piocher : l'IA {0} n'en laisse prendre que tant que vous n'avez débloqué qu'un peuple. Affrontez l'IA {1}."), AI_LEVELS[foe.aiLevel].nom, AI_LEVELS[AI_LEVEL_IDS[AI_LEVEL_IDS.indexOf(foe.aiLevel) + 1]].nom))}</p>` : ''}${c && c.conquest && c.conquest.opened ? `<p class="mfm-gain">${esc(fill(tr("Peuple débloqué : {0}. Vous l'avez vaincu {1} fois contre l'IA {2}."), name(foe.faction), c.conquest.of, AI_LEVELS[foe.aiLevel].nom))}</p>` : ''}${won2 ? `<div class="mfd-spoils"><p class="mfm-gain">${esc(won2)}</p>${loot ? '' : next('spoils', tr('Chez la Cartomancienne'))}</div>` : ''}`
      + `<div>${loot ? next('loot', toDraw > 1 ? fill(tr('Piocher {0} cartes'), toDraw) : tr('Piocher 1 carte'), true) : ''}${lost && Duel.watch() ? next('watched', tr('Voir les cartes tout de suite')) : net ? (foeHere && net.ended ? next('duel-again', net.room.ok ? tr('Attente de la réponse…') : net.room.peer.ok ? tr('Accepter la revanche') : again ? tr('Revanche, cartes en jeu') : tr('Revanche'), !loot) + next('duel-room', tr('Changer de peuple')) : '') : next('restart', won ? tr('Rejouer') : tr('Revanche'), !loot)}${next('quit', tr('Menu principal'))}</div></main></div>`;
  }

  /* A pantheon has just opened (js/decks.js): shown alone, before the page the player was going to. Its card turns over first, then come the
   * text, the lineages one by one, and the buttons ; a mode opened at the same time turns its own card over afterwards, on the home page. */
  function powerReward(r) {   // won in a trial
    const pw = FACTIONS[r.sky].powers[r.power], m = RANK_KEY.exec(r.out || ''), deck = MFDecks.title(MFDecks.of(r.sky));
    const joined = !r.joined ? '' : (m ? fill(tr('Sa carte a rejoint votre deck « {0} », à la place d\'un exemplaire en trop : {1}, rang {2}.'), deck, m[1].endsWith('_tour') ? tr('Tours') : creatureName(BUILDING_DEFS[m[1]].creatureId, +m[2]), ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][+m[2]]) : fill(tr('Sa carte a rejoint votre deck « {0} ».'), deck)) + ' ' + (m ? tr('Une fois piochée, posez-la sur une demeure.') : tr('Choisissez-la quand la pioche divine s’ouvre, et posez-la sur l’autel.'));
    return `<div class="mfm-bg">${img(SKY_ART[r.sky])}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page"><main class="mfm-reward is-power"><div class="mfm-prize is-new">${burst()}<div class="mfm-card"><span class="mfm-pic">${img('../cards/pouvoir-' + pw.id + '.jpg')}</span><b>${esc(pw.nom)}</b><small>${esc(tr('Pouvoir divin'))}</small>${img('card-dos.jpg', 'mfm-veil')}</div></div>`
      + `<section><p class="mfm-gain">${esc(tr('Pouvoir gagné'))}</p><h1>${esc(fill(tr('{0} est à vous'), pw.nom))}</h1><p>${esc(joined || tr('Sa carte est dans votre collection. Mettez-la dans la pioche divine d’un deck.'))}</p>`
      + `<div class="mfm-next"><button type="button" class="mfm-play" data-act="reward" data-id="">${esc(tr('Continuer'))}</button><button type="button" class="mfm-second" data-act="reward" data-id="${r.sky}">${esc(tr('Voir le deck'))}</button></div></section></main></div>`;
  }
  function reward() {
    if (MFCollection.reward().power != null) return powerReward(MFCollection.reward());
    const r = MFCollection.reward(), F = FACTIONS[r.sky], refs = [...new Set(CARD_DECKS[r.sky].filter((c) => c.kind === 'lignee').map((c) => c.ref))];
    return `<div class="mfm-bg">${img(SKY_ART[r.sky])}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page"><main class="mfm-reward"><div class="mfm-prize is-new">${burst()}<div class="mfm-card"><span class="mfm-pic">${img(GOD_ART[r.sky])}</span><b>${esc(F.nom)}</b><small>${esc(F.divine.nom)}</small>${img('card-dos.jpg', 'mfm-veil')}</div></div>`
      + `<section><p class="mfm-gain">${esc(r.why === 'intro' ? tr('Introduction terminée') : tr('Un autre peuple'))}</p><h1>${esc(fill(tr('Nouveau peuple : {0}'), F.nom))}</h1><p>${esc(MFProgress.unlocked('ia') ? tr("Vous pouvez jouer ce peuple contre l'IA. Son deck de départ est prêt : 40 cartes et trois lignées.") : tr("Vous le jouerez bientôt dans L'Arène. Son deck de départ est prêt : 40 cartes et trois lignées."))}</p>`
      + `<div class="mfm-kin">${refs.map((ref) => `<figure><img src="${CardFace.portrait(ref, 1)}" alt="" draggable="false"><figcaption>${esc(creatureName(BUILDING_DEFS[ref].creatureId, 1))}</figcaption></figure>`).join('')}</div>`
      + `<div class="mfm-next"><button type="button" class="mfm-play" data-act="reward" data-id="">${esc(tr('Continuer'))}</button>${MFProgress.decksHidden() ? '' : `<button type="button" class="mfm-second" data-act="reward" data-id="${r.sky}">${esc(tr('Voir le deck'))}</button>`}</div></section></main></div>`;
  }

  /* End of the introduction (js3d/tutorial.js): what it opened, and what the game still lacks. One way out, the menu, where the new mode and the
   * decks appear: the player sees where they are before the first duel. */
  const afterGame = () => (!game ? 'menu' : game.world().fromCodex ? 'codex' : game.world().trial ? 'defis' : 'menu');   // the introduction played again from the Codex goes back there, a trial to the page of the gods
  function epilogue() {
    const g = game.world().progress, missing = [
      [tr('Arbres de compétences'), tr("Chaque lignée a le sien. Ses compétences n'ont pas encore leurs propres gestes.")],
      [tr('Attaques et pouvoirs des créatures'), tr("Beaucoup de créatures n'ont pas encore leur façon de combattre ni leurs pouvoirs.")],
      [tr('Éditeur de cartes'), tr('Sa carte reste face cachée dans le menu.')]];
    return `<div class="mfm-bg">${img(SKY_ART.olympe)}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page"><main class="mfm-epilogue"><section>`
      + `<h1>${esc(tr('Victoire !'))}</h1><p>${esc(tr("La Grande Pyramide est tombée. Vous connaissez maintenant l'essentiel : bâtir, évoluer, foudroyer, et percer jusqu'au Sanctuaire."))}</p>`
      + (g && g.opened ? `<p class="mfm-gain">${esc(tr('« Decks » vous attend au menu.'))}</p>` : '') + ProfileUI.gain(game.world().xp) + `<p class="mfm-recap">${esc(fill(tr("Gagnez {0} parties contre l'IA {1} pour ouvrir le Bac à sable. Votre progression est gardée dans ce navigateur."), MFProgress.HARD_WINS, AI_LEVELS[MFProgress.HARD_LEVEL].nom))}</p>`
      + `<div><button type="button" class="mfm-play" data-act="quit">${esc(afterGame() === 'codex' ? tr('Retour au Codex') : tr('Retour au menu'))}</button></div></section>`
      + `<section class="mfm-panel"><h2>${esc(tr('Un jeu en cours de développement'))}</h2><p>${esc(tr("Vous venez de jouer une version de travail. Il lui manque encore des parties importantes :"))}</p><dl>${missing.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section></main></div>`;
  }

  /* Cards lost in an online duel the player left before its result: the same cards as on the end screen, kept until they have been seen (docs/17 « Mise »). */
  function robbed() {
    const l = MFCollection.loss(), short = !MFDecks.lines(l.sky);
    return `<div class="mfm-bg">${img(SKY_ART[l.sky])}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page is-lost has-lost"><div class="mfm-fall is-alone" aria-hidden="true"><div class="mfm-card is-fallen">${img(PORTRAIT[l.sky])}</div></div>`
      + `<main class="mfm-verdict"><h1>${esc(tr('Mise perdue'))}</h1><p>${esc(l.here ? tr('Vous avez perdu votre duel en ligne.') : tr("Votre duel en ligne s'est terminé sans vous, par une défaite."))}</p>${taken(l.keys, l.sky)}`
      + `<div><button type="button" class="mfm-play" data-act="loss" data-id="">${esc(tr('Continuer'))}</button>${short ? `<button type="button" class="mfm-second" data-act="loss" data-id="${l.sky}">${esc(tr('Voir mes decks'))}</button>` : ''}</div></main></div>`;
  }
  const taken = (keys, sky) => `<p class="mfm-gain">${esc(keys.length > 1 ? fill(tr('Votre adversaire vous prend {0} cartes.'), keys.length) : tr('Votre adversaire vous prend 1 carte.'))}${MFDecks.lines(sky) ? '' : ' ' + esc(tr('Votre deck est incomplet : complétez-le pour le rejouer.'))}</p>${MFDeckUI.lost(keys)}`;

  // A game waits for its first models (render3d.js, loadGameModels).
  function loading() {
    const me = game.player().faction, w = game.world(), foe = w.players[w.players.left.faction === me ? 'right' : 'left'].faction;
    return `<div class="mfm-bg">${img(SKY_ART[me] || 'bg-codex.jpg')}</div><div class="mfm-fade"></div>`
      + `<div class="mfm-wait"><h1>${esc(w.war ? WarUI.versus() : fill(tr('{0} contre {1}'), FACTIONS[me].nom, FACTIONS[foe].nom))}</h1><p role="status">${esc(ui.watch && Duel.behind() !== null ? tr('Vous rattrapez la partie en cours…') : w.duel && Duel.waiting() ? (w.war ? tr('En attente des autres joueurs…') : tr('En attente du joueur adverse…')) : tr('Chargement…'))}</p><i aria-hidden="true"><b></b></i></div>`;
  }

  /* --- State → page --- */
  const INNER = { sandbox: ['sable', sandbox], multi: ['multi', multi], options: ['options', options], codex: ['codex', () => CodexUI.hub()], pause: ['pause', pause], over: ['fin', over],
    defis: ['defis', () => Trials3D.page()],   // js3d/trials-ui.js
    ...LessonPlaces.pages(),
    profil: ['profil', () => ProfileUI.page()],   // js3d/profile-ui.js
    empyree: ['empyree', () => EmpyreanUI.page()],   // js3d/empyrean-ui.js
    amis: ['amis', () => FriendsUI.page()],   // js3d/friends-ui.js
    admin: ['admin', () => AdminUI.page()],   // js3d/admin-ui.js
    compte: ['compte', () => AccountUI.page()],   // js3d/accounts-ui.js
    decks: ['decks', () => MFDeckUI.decks()], collection: ['collection', () => MFDeckUI.collection()], lignee: ['lignee', () => LineageUI.page()], lots: ['sortelle', () => MFDeckUI.sortelle()],   // js3d/decks-ui.js
    ways: ['facons', () => MFDeckUI.ways()], loot: ['butin', () => MFDeckUI.loot()] };   // only shown by the lesson on decks ; after a victory, see screen()
  const VIEW_OF = { vol: robbed, guet: () => MFDeckUI.watch(), accueil: cardsHome, choix: cardsChoice, fresque: fresco, histoire: story, guide: () => CodexUI.guide(),   // js3d/codex-ui.js
     jugement: () => Judgement3D.page(),   // js3d/judgement3d.js
     attente: loading, epilogue: epilogue, recompense: reward, arrivee: () => LineageUI.arrival(), reprise: comeback, athena: () => Trials3D.scene(duration(MFQuests.held(MFQuests.waiting()))) };   // js3d/trials-ui.js
  let looting = false;   // the end screen gives way to the opponent's deck
  Object.values(INNER).forEach((v) => { VIEW_OF[v[0]] = v[1]; });
  function screen() {   // '' = nothing to show, the game (or the 2D canvas menus) has the screen
    if (game && ['menu', 'faction', 'lots', 'decks', 'collection', 'defis', 'compte', 'profil', 'empyree', 'amis', 'lignee'].indexOf(ui.mode) >= 0 && AccountUI.urgent()) return 'compte';   // played on two devices at once: the player chooses first
    if (game && (ui.mode === 'menu' || ui.mode === 'faction') && !MFIntro.playing() && cutShort()) return 'reprise';
    if (game && ['menu', 'faction', 'lots', 'decks', 'collection', 'defis'].indexOf(ui.mode) >= 0 && MFCollection.reward()) return 'recompense';
    if (game && ['menu', 'faction', 'defis'].indexOf(ui.mode) >= 0 && MFQuests.waiting()) return 'athena';
    if (game && ['menu', 'faction', 'defis'].indexOf(ui.mode) >= 0 && MFQuests.due()) return 'jugement';   // she comes before the page the player was going to
    if (game && (ui.mode === 'menu' || ui.mode === 'faction') && MFCollection.loss()) return 'vol';
    if (game && ui.mode === 'over' && Duel.watch() && Duel.watch().open) return 'guet';   // the winner draws from this player's deck
    if (game && (ui.mode === 'menu' || ui.mode === 'faction' || (ui.mode === 'over' && looting)) && MFCollection.loot()) return 'butin';   // cards left undrawn wait here
    if (game && ['menu', 'faction', 'lots', 'decks', 'collection', 'defis'].indexOf(ui.mode) >= 0 && MFCollection.arrival() && !MFDeckUI.holding()) return 'arrivee';   // docs/17: a lineage never met before
    if (ui.mode === 'menu' || ui.mode === 'faction') return style() === 'fresque' ? 'fresque' : ui.mode === 'faction' ? 'choix' : 'accueil';
    if (!game) return '';
    if (ui.mode === 'admin' && !MFAccount.admin()) { ui.mode = 'menu'; return screen(); }
    if (ui.mode === 'codextext') return ui.codexPage === 'guide' ? 'guide' : 'histoire';
    if (ui.mode === 'play') return game.loading() == null ? '' : 'attente';
    if (ui.mode === 'over' && game.world().tutorial) return 'epilogue';   // the introduction cannot be lost
    return INNER[ui.mode] ? INNER[ui.mode][0] : '';
  }
  const GFX = ['graphics', 'resolution', 'shadows', 'decor'];   // shown as they are on screen, whether the level or the player chose them
  const setting = (key) => (key === 'renderer' ? window.MF_RENDER : game && GFX.indexOf(key) >= 0 ? (key === 'graphics' ? game.graphics.level() : game.graphics.value(key)) : MFSettings.get(key));
  const watch = () => [ui.rebinding, Sound.getVolume(), Sound.isMuted()].join();   // changed from outside: keyboard, mute key
  const name = (b, text, more) => { b.setAttribute('aria-label', text + (more ? '. ' + more : '')); b.dataset.tip = text + (more ? '\n' + more : ''); b.title = screen() === 'fresque' && more ? more : ''; b.insertAdjacentHTML('beforeend', `<span class="mfm-word">${esc(text)}</span>`); };   // of a button that shows an icon only
  function paint() {   // selection only: keeps the nodes, so the transitions can play
    const F = FACTIONS[god], locked = factionLocked(god);
    if (!MFProgress.aiOpen(ui.difficulty)) ui.difficulty = AI_LEVEL_IDS[0];   // another account, a progress started afresh
    root.querySelectorAll('[data-act="god"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === god));
    turnWheel();
    root.querySelectorAll('[data-act="level"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === ui.difficulty));
    root.querySelectorAll('[data-sky]').forEach((i) => i.classList.toggle('is-on', i.dataset.sky === (i.dataset.side ? ui[i.dataset.side === 'left' ? 'sandboxLeft' : 'sandboxRight'] : god)));
    if (game) { paintInner(); preload(); }
    const rival = root.querySelector('.mfm-foe');
    if (rival) {
      const b = rival.firstElementChild, drawn = AI_LEVELS[ui.difficulty].randomFoe; if (drawn) foeOpen = false;   // the choice is kept for the other levels
      b.disabled = !!drawn;
      const known = foe && !drawn; b.innerHTML = known ? img(GOD_ART[foe], 'mfm-rival') : paintIcon('random');
      name(b, known ? fill(tr('Adversaire : {0}'), FACTIONS[foe].nom) : tr('Adversaire : au hasard'), drawn ? fill(tr("L'IA {0} tire toujours son peuple au hasard."), AI_LEVELS[ui.difficulty].nom) : '');
      const match = root.querySelector('.mfm-match'); if (match) match.textContent = known ? fill(tr('{0} contre {1}'), F.nom, FACTIONS[foe].nom) : fill(tr('{0} contre un peuple au hasard'), F.nom);
      b.setAttribute('aria-expanded', foeOpen); rival.lastElementChild.hidden = !foeOpen;
      rival.querySelectorAll('[data-act="foe-is"]').forEach((o) => o.setAttribute('aria-pressed', o.dataset.id === foe));
    }
    const chip = root.querySelector('.mfm-deck');
    if (chip) { const d = MFDecks.of(god); chip.hidden = shut(god); chip.classList.toggle('has-dot', MFProgress.lessonDue()); chip.innerHTML = paintIcon('toCards'); const whole = !!MFDecks.lines(god); chip.classList.toggle('is-short', !whole); name(chip, whole ? fill(tr('Deck : {0}'), MFDecks.title(d)) : tr('Deck incomplet : deck de départ')); }
    const arena = root.querySelector('.mfm-arena');
    if (arena) {
      arena.querySelector('h2').textContent = F.nom;
      arena.querySelector('.mfm-line').textContent = fill(tr('{0}. {1} lignées, {2}.'), F.sanctuaire, F.lineages.length, F.divine.nom);
      if (!locked && !unarmed() && shut(god)) arena.querySelector('.mfm-line').textContent = conquest(god);
      const note = arena.querySelector('.mfm-note'); if (note) note.textContent = fill(tr('Niveau de l\'IA adverse : {0}.'), hardness(ui.difficulty)) + ' ' + levelNote(ui.difficulty) + '.';
      arena.classList.toggle('is-locked', locked); arena.classList.toggle('is-shut', !locked && shut(god)); arena.querySelector('.mfm-shop').dataset.id = god;
      layoutFresco();
    }
  }
  function preload() {   // the first models of the pantheon being chosen: the game then starts without waiting
    const s = screen();
    if (s === 'choix' || s === 'fresque') { if (!factionLocked(god) && !shut(god)) game.preload(god); }
    else if (s === 'sable') { game.preload(ui.sandboxLeft); game.preload(ui.sandboxRight); }
  }
  function paintInner() {
    const each = (sel, fn) => root.querySelectorAll(sel).forEach(fn), one = (sel, fn) => { const e = root.querySelector(sel); if (e) fn(e); };
    watched = watch();
    each('[data-act="set"]', (b) => b.setAttribute('aria-pressed', String(setting(b.dataset.id)) === b.dataset.value));
    each('[data-act="toggle"]', (b) => b.setAttribute('aria-checked', !!MFSettings.get(b.dataset.id)));
    each('[data-act="rebind"]', (b) => {
      const on = ui.rebinding === b.dataset.id, def = KEYBIND_DEFS.find((a) => a.id === b.dataset.id);
      b.classList.toggle('is-waiting', on);
      b.textContent = on ? tr('Appuyez…') : keyLabel(Keybinds.get(b.dataset.id));
      b.setAttribute('aria-label', def.label + ' : ' + b.textContent);
    });
    one('.mfm-vol', (l) => {
      const v = Sound.isMuted() ? 0 : Math.round(Sound.getVolume() * 100);
      l.querySelector('input').value = v; l.querySelector('output').textContent = v ? v + ' %' : tr('Coupé');
    });
    one('.mfm-song span', (e) => { e.textContent = Sound.factionThemeLabel(game.player().faction); });
    each('.mfm-chosen[data-side]', (c) => {
      const id = ui[c.dataset.side === 'left' ? 'sandboxLeft' : 'sandboxRight'];
      c.querySelector('img').src = ART + PORTRAIT[id]; c.querySelector('b').textContent = FACTIONS[id].nom;
    });
    each('[data-act="side"]', (b) => b.setAttribute('aria-pressed', ui[b.dataset.side === 'left' ? 'sandboxLeft' : 'sandboxRight'] === b.dataset.id));
    showChosen();
    one('.mfm-story', (m) => {
      const all = pages(CODEX_HISTOIRE), t = all[page = Math.max(0, Math.min(all.length - 1, page))], len = t.length * (MFI18N.getLang() === 'zh' ? 2.2 : 1);
      const p = m.querySelector('article p'), cap = document.createElement('span');
      cap.textContent = t[0]; p.replaceChildren(cap, t.slice(1));
      p.style.setProperty('--size', len > 930 ? 26 : len > 780 ? 28 : 30); p.parentNode.scrollTop = 0;
      m.querySelector('.mfm-card img').src = ART + pageArt(page);
      const sky = pageSky(page), link = m.querySelector('[data-act="codex-story"]'); link.hidden = !sky; if (sky) { link.dataset.id = sky; link.textContent = tr('Voir ses créatures'); }
      each('[data-act="goto"]', (b) => { if (+b.dataset.id === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
      each('[data-act="page"]', (b) => { b.setAttribute('aria-disabled', !all[page + +b.dataset.id]); });
    });
  }
  function build() {
    const s = screen(), had = root.contains(document.activeElement);
    if (s === 'choix' && (factionLocked(god) || shut(god))) god = 'olympe';
    root.className = 'mfm is-' + (s === 'arrivee' ? 'recompense' : s === 'vol' ? 'fin' : s === 'reprise' ? 'pause is-reprise' : s);   // same layout as the end screen
    root.lang = MFI18N.getLang();
    const home = s === 'accueil' || s === 'fresque'; news = home ? fresh() : [];
    magic = !home || !codexDue() ? 0 : s === 'accueil' && news.length ? MAGIC_LATE + (news.length - 1) * TURN_NEXT + 1.5 : MAGIC_AT;
    stage.innerHTML = VIEW_OF[s](); if (magic) MFProgress.codexShown();
    news.forEach((m) => MFProgress.shown(m.id));   // each card turns over once, then Athena explains it: before the notes
    if (home && game && !MFIntro.playing()) stage.insertAdjacentHTML('beforeend', AccountUI.invite(magic ? magic + INVITE_AFTER : s === 'accueil' && news.length ? TURN_AT + (news.length - 1) * TURN_NEXT + INVITE_AFTER : MAGIC_AT));
    if (magic) { setTimeout(() => { if (screen() === s) Sound.appear(MAGIC_IN); }, magic * 1000); }
    paint(); if (game) AccountUI.point(stage);
    if (s === 'accueil') news.forEach((m, i) => chime(s, i, m.id));
    if (s === 'athena') { Sound.quest(MFQuests.waiting()); stage.querySelector('.mfm-play').focus({ preventScroll: true }); }
    if (LessonPlaces.of(s)) LessonPlaces.of(s).painted(stage);
    if (s === 'jugement') Sound.quest('rame');
    if (s === 'defis' && stage.querySelector('.mfm-quest.is-new')) setTimeout(() => { if (screen() === s) Sound.quest('open'); }, 700);
    if (s === 'butin') Duel.opened();
    if (s === 'vol') stage.querySelector('.mfm-play').focus({ preventScroll: true });
    if (s === 'lignee') LineageUI.painted(stage); if (s === 'compte') AccountUI.painted(stage);
    if (s === 'recompense' || s === 'arrivee') { chime(s); stage.querySelector('.mfm-play').focus({ preventScroll: true }); }   // Enter goes on
    if (had) { const b = s === 'compte' ? AccountUI.first(stage) : stage.querySelector('button:not([disabled])'); if (b) b.focus({ preventScroll: true }); }   // keyboard users keep their place
    if (!preloaded) {   // the next screen's pictures, once this one is on its way
      preloaded = true;
      setTimeout(() => Object.values(SKY_ART).concat(Object.values(game ? PORTRAIT : GOD_ART), game ? OTHER_ART : []).forEach((f) => { new Image().src = ART + f; }), 1200);
    }
  }

  // Decks and lots change under the player's hand: same page again, keyboard focus and scrolling kept.
  /* Codex: the lineage or the chapter on screen stays in sight in its column, which is a row on a phone. The page itself does not move. */
  function showChosen() {
    const rail = stage.querySelector('.mfx-rail'), b = rail && rail.querySelector('[aria-pressed="true"]'); if (!b) return;
    const R = rail.getBoundingClientRect(), B = b.getBoundingClientRect(), by = (lo, hi, from, to) => (lo < from ? lo - from : hi > to ? hi - to : 0);
    rail.scrollLeft += by(B.left, B.right, R.left, R.right); rail.scrollTop += by(B.top, B.bottom, R.top, R.bottom);
  }
  const SCROLLS = 'main, .mfd-rows, .mfd-list, .mfd-row, .mfx-rail';
  function redraw() {
    const a = document.activeElement, d = a && root.contains(a) && a.dataset.act ? a.dataset : null, at = d && a.type === 'search' ? a.selectionStart : 0, tops = [...stage.querySelectorAll(SCROLLS)].map((e) => [e.scrollTop, e.scrollLeft]);
    stage.innerHTML = VIEW_OF[screen()](); paint(); if (screen() === 'lignee') LineageUI.painted(stage);
    stage.querySelectorAll(SCROLLS).forEach((e, i) => { if (tops[i]) { e.scrollTop = tops[i][0]; e.scrollLeft = tops[i][1]; } });
    showChosen();
    const b = d && [...stage.querySelectorAll(`[data-act="${d.act}"]`)].find((e) => e.dataset.id === d.id); if (b) b.focus({ preventScroll: true }); if (b && b.type === 'search') b.setSelectionRange(at, at);
    const f = stage.querySelector('.mfd-naming input'); if (f && f !== document.activeElement) { f.focus(); f.select(); }   // within the click, or a phone would not open its keyboard
  }
  /* The pages crossed to come here, so that « Retour » shows the one before, whatever the way: the decks open from the Arena, from the trials... Coming back to one of them forgets what followed. */
  const WAYS = ['faction', 'defis', 'decks', 'collection', 'lots', 'lignee', 'codex', 'codextext'];
  let trail = [], last = 'menu';
  function follow() {
    const to = ui.mode; if (to === last) return;
    const i = trail.indexOf(to), page = WAYS.indexOf(last) >= 0 || last === 'menu';   // the fresco leads to the same pages from the menu itself
    if (WAYS.indexOf(to) < 0 || (i < 0 && !page)) trail = []; else if (i >= 0) trail.length = i; else trail.push(last);
    last = to;
  }
  function goBack() {
    follow(); stepBack();
    const i = trail.indexOf(ui.mode); if (i >= 0) trail.length = i; else if (WAYS.indexOf(ui.mode) < 0) trail = [];
    if (ui.mode === 'lots' && last !== 'lots') MFDeckUI.back();
    last = ui.mode;   // a step back is never one more page on the way
  }
  function stepBack() {
    if (game && ui.mode === 'codextext' && ui.codexPage === 'guide' && CodexUI.back()) { redraw(); return; }   // from a chapter to the cards of all of them
    if (LessonPlaces.of(ui.mode)) { LessonPlaces.of(ui.mode).back(); return; }   // from a lesson to the court first
    ui.rebinding = null; if (ui.mode === 'multi') Duel.leave(); if (screen() === 'compte' && AccountUI.back()) return;
    const before = ['decks', 'defis', 'collection', 'lots'].indexOf(ui.mode) >= 0 && trail[trail.length - 1];
    ui.mode = ui.mode === 'lots' && unarmed() ? 'menu' : before ? before : ui.mode === 'lots' || ui.mode === 'collection' ? 'decks' : ui.mode === 'lignee' ? LineageUI.from() : ui.mode === 'options' ? ui.optionsFrom || 'menu' : ui.mode === 'codextext' ? 'codex' : ui.mode === 'compte' ? ui.accountFrom || 'menu' : ui.mode === 'empyree' ? EmpyreanUI.from() : ui.mode === 'amis' ? FriendsUI.from() : 'menu';
  }
  function goHome() {
    ui.rebinding = null; if (ui.mode === 'multi') Duel.leave(); if (screen() === 'compte' && !AccountUI.leave()) return;
    ui.mode = 'menu';
  }
  /* A question over the page, which stands still meanwhile (js3d/main3d.js). Only the button `yes` does it ; « Annuler », Escape or a right click change nothing. */
  let asked = null;
  function ask(text, yes, then) {
    if (asked) return;
    const box = asked = document.createElement('dialog'), close = () => { asked = null; box.close(); box.remove(); };
    box.className = 'mfm-ask'; box.setAttribute('aria-labelledby', 'mfm-ask');
    box.innerHTML = `<p id="mfm-ask">${esc(text)}</p><footer><button type="button" class="mfm-second" autofocus>${esc(tr('Annuler'))}</button><button type="button" class="mfm-play">${esc(yes)}</button></footer>`;
    for (const k of ['keydown', 'pointerdown', 'click', 'contextmenu']) box.addEventListener(k, (e) => e.stopPropagation());   // nothing reaches the page, nor the keys of the game
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; close(); if (b.classList.contains('mfm-play')) then(); else Sound.select(); });
    box.addEventListener('keyup', (e) => { if (e.key === ' ') e.stopPropagation(); });   // a place that keeps the space bar for itself would take it from the buttons ; it must know of the other keys let go
    box.addEventListener('contextmenu', (e) => { e.preventDefault(); close(); }); box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    root.appendChild(box); box.showModal(); Sound.select();
  }
  function act(name, id, el) {
    if (game && game.refuses(name, id)) return;   // lesson on decks (js3d/deck-lesson.js)
    if (name !== 'rebind') ui.rebinding = null;
    if (name === 'me') { MeUI.toggle(); if (langOpen) { langOpen = false; built = ''; } return; }
    if (game) MeUI.close();
    if (name === 'lang') { langOpen = !langOpen; built = ''; return; }
    langOpen = false;
    if (name === 'foe') { foeOpen = !foeOpen; paint(); return; }
    if (foeOpen) { foeOpen = false; paint(); }
    if (name === 'foe-is') { foe = id; paint(); root.querySelector('[data-act="foe"]').focus({ preventScroll: true }); }
    else if (name === 'setlang') MFI18N.setLang(id);
    else if (name === 'style') { MFSettings.set('menuStyle', id); ui.mode = 'menu'; }
    else if (name === 'codex') { if (game) MFProgress.codexVisited(); ui.codexFrom = 'menu'; ui.mode = 'codex'; }
    else if (name === 'decks') { if (el.classList.contains('mfm-deck')) MFDecks.sky(god); else if (id) MFDecks.sky(id); ui.mode = 'decks'; }
    else if (name === 'reward') { const pw = MFCollection.reward().power != null; MFCollection.rewardSeen(); if (id && pw) MFDeckUI.show('autres'); if (id) { MFDecks.sky(id); ui.mode = 'decks'; } }
    else if (name === 'athena') { if (Trials3D.say(stage)) Sound.select(); else { MFQuests.told(MFQuests.waiting()); Trials3D.unveil(); ui.mode = 'defis'; } }
    else if (name === 'spoils') { MFDeckUI.spoils(); ui.mode = 'lots'; }
    else if (name === 'loss') { MFCollection.lossSeen(); built = ''; if (id) { MFDecks.sky(id); ui.mode = 'decks'; } }
    else if (name === 'watched') { Duel.reveal(); }
    else if (name === 'loot') looting = true;
    else if (name === 'loot-done') { const keys = MFCollection.lootDone(); if (!keys) return; looting = false; MFDeckUI.won(keys); if (id) MFDeckUI.act('col-open', '', ui); }
    else if (name === 'judge' || name === 'judge-give') { if (Judgement3D.act(name, id)) redraw(); }
    else if (name === 'trial-sky') { if (Trials3D.view(id)) redraw(); }
    else if (name === 'place') { const [where, quest] = id.split('.'), place = LessonPlaces.of(where); if (!place) return; if (place.choose) place.choose(quest); Sound.select(); ui.mode = where; }
    else if (name === 'quest-end') { if (ALPHA.quickQuests) ask(tr('Êtes-vous sûr de vouloir sauter cette quête ?'), tr('Sauter'), () => { if (MFQuests.finish(id)) { Sound.quest('won'); redraw(); } }); }   // alpha: QuickQuests, js/quests.js
    else if (name === 'tem') { const place = LessonPlaces.of(ui.mode); if (id === 'quick' && LessonPlaces.skips(ui.mode)) ask(tr('Êtes-vous sûr de vouloir sauter cette épreuve ?'), tr('Sauter'), () => place.act(id)); else place.act(id); }
    else if (name === 'trial') { const at = id.split('.'); game.trial(at[0], +at[1]); }
    else if (name === 'deck-lesson') game.deckLesson(id);
    else if (/^(deck|col|lot|loot)-/.test(name)) { if (MFDeckUI.act(name, id, ui)) redraw(); }
    else if (/^line-/.test(name)) { if (LineageUI.act(name, id, ui)) redraw(); }
    else if (name === 'profile') ui.mode = 'profil';
    else if (name === 'account' || name === 'face') { AccountUI.open(id); ui.accountFrom = ui.mode; ui.mode = 'compte'; }
    else if (name.startsWith('codex-')) { if (CodexUI.act(name, id, ui)) redraw(); }
    else if (name.startsWith('adm-')) { if (name === 'adm-open') ui.mode = 'admin'; if (AdminUI.act(name, id)) redraw(); }
    else if (name.startsWith('emp-')) { if (name === 'emp-open') { EmpyreanUI.open(ui.mode); ui.mode = 'empyree'; } else EmpyreanUI.act(name); }
    else if (name.startsWith('tk-')) TalksUI.act(name, id);   // js3d/talks-ui.js
    else if (name.startsWith('fr-')) { if (name === 'fr-open') { FriendsUI.open(ui.mode); ui.mode = 'amis'; } else FriendsUI.act(name, id, ui.mode === 'multi' ? warKind : ''); }
    else if (name.startsWith('acc-')) AccountUI.act(name, id, el);
    else if (name === 'options') { ui.optionsFrom = ui.mode === 'pause' ? 'pause' : 'menu'; ui.mode = 'options'; }
    else if (name === 'mode') {
      if (!MFProgress.unlocked(id)) return; if (game) AccountUI.explained(id);
      if (id === 'defi') { if (game) ui.mode = 'defis'; else window.MF_toggleRenderer(); }   // 3D only, as the introduction
      else if (id === 'intro') { if (game) game.tutorial(); else window.MF_toggleRenderer(); }   // the introduction is a 3D match
      else if (id === 'sandbox') { ui.controlledSide = 'left'; ui.mode = 'sandbox'; }
      else if ((id === 'decks' || (id === 'multi' && canPlay(GAME_MODES.find((m) => m.id === id)))) && game) ui.mode = id;
      else if (id === 'decks') window.MF_toggleRenderer();   // from the 2D menu
      else if (id === 'ia') ui.mode = style() === 'cartes' ? 'faction' : 'menu';
    }
    else if (name === 'back') goBack();
    else if (name === 'home') goHome();
    else if (name === 'god') { god = id; paint(); }
    else if (name === 'level') { ui.difficulty = id; paint(); }
    else if (name === 'play' && MFProgress.unlocked('ia') && !factionLocked(god) && !shut(god)) { MFProgress.noteSeen('ia'); start(god, ui.difficulty, AI_LEVELS[ui.difficulty].randomFoe ? '' : foe); }
    // Inner screens (3D)
    else if (name === 'entry') { if (id === 'bestiaire') openBestiaireOverlay(); else if (id === 'art') openArtGallery(); else if (id === 'fiches') { if (MFProgress.ended()) openSheets(ui.mode === 'defis' ? 'defis' : ''); } else { if (ui.mode === 'codex') { page = 0; CodexUI.reset(); } ui.codexPage = id; ui.mode = 'codextext'; } }
    else if (name === 'film') MFIntro.replay();
    else if (name === 'page') { page += +id; paint(); }
    else if (name === 'goto') { page = +id; paint(); }
    else if (name === 'side') { ui[el.dataset.side === 'left' ? 'sandboxLeft' : 'sandboxRight'] = id; paint(); }
    else if (name === 'sandbox') game.sandbox(ui.sandboxLeft, ui.sandboxRight);
    else if (name === 'workshop') game.workshop();   // js3d/workshop-ui.js, administrators only
    else if (name === 'resume') ui.mode = 'play';
    else if (name === 'restart') game.restart();
    else if (name === 'comeback') { held = null; if (!game.resume()) { ui.toastMsg = tr('Cette partie ne peut plus être reprise.'); ui.toastT = 4; } }
    else if (name === 'forsake') { held = null; game.leave(); }
    else if (name === 'quit') { const looked = ui.watch; if (ui.mode === 'pause' && game && !looked && game.giveUp()) return; if (game && game.world().duel && Duel.on()) Duel.leave(); if (game && game.leave && !looked) game.leave(); ui.mode = afterGame(); }   // looked: a watcher keeps the game against the AI they had put aside
    else if (name === 'war-kind') { warKind = id; redraw(); }
    else if (name === 'war-sit') Duel.sit(+id);
    else if (name === 'war-ai') Duel.setWar({ seat: +id, level: el.dataset.value });
    else if (name === 'war-sky') { const l = [''].concat(FACTION_MENU_IDS), t = Duel.view().room.table.seats[+id]; Duel.setWar({ seat: +id, faction: l[(l.indexOf(t.faction) + 1) % l.length] }); }
    else if (name === 'duel-host') Duel.host(warKind);
    else if (name === 'duel-join') Duel.join(Duel.view().typed);
    else if (name === 'duel-watch') Duel.spectate(Duel.view().typed);
    else if (name === 'duel-stop') Duel.leave();
    else if (name === 'duel-open') Duel.toggleOpen();
    else if (name === 'duel-sky') Duel.choose(id);
    else if (name === 'duel-fog') Duel.toggleFog();
    else if (name === 'duel-stake') Duel.toggleStake();
    else if (name === 'duel-ready') Duel.ready();
    else if (name === 'duel-again') Duel.again();
    else if (name === 'duel-room') Duel.toRoom();
    else if (name === 'duel-copy') { const done = () => { el.textContent = tr('Lien copié'); }, l = Duel.link(); (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(done, () => window.prompt(tr('Copier le lien'), l)); }
    else if (name === 'song') { Sound.cycleFactionTheme(game.player().faction, +id); paint(); }
    else if (name === 'rebind') { ui.rebinding = ui.rebinding === id ? null : id; paint(); }
    else if (name === 'resetkeys') { Keybinds.reset(); paint(); }
    else if (name === 'toggle') { MFSettings.toggle(id); paint(); if (id === 'debugMode') built = ''; }   // it shows or hides test options
    else if (name === 'set') {
      const v = el.dataset.value;
      if (id === 'renderer') { if (v !== window.MF_RENDER) window.MF_toggleRenderer(); return; }
      if (game && GFX.indexOf(id) >= 0) game.graphics.set(id, v); else MFSettings.set(id, isNaN(v) ? v : +v);
      if (id === 'menuTheme') Sound.reloadMenu();
      paint();
    }
  }

  return {
    esc: esc, fill: fill,   // also used by the HUD (js3d/hud-ui.js)
    burst: burst, nav: nav, fogSwitch: fogSwitch, eyesSwitch: eyesSwitch,
    back: goBack, asking: () => !!asked,
    screen: screen,
    refresh: function () { built = ''; },   // the same screen has something else to show
    recheck: function () { held = undefined; },   // a game has just been kept (js/resume.js)
    redraw: function (s) { if (!root.hidden && screen() === s) redraw(); },   // the same, at once, keeping the place of the player on it
    /* Keys 1, 2, 3... choose the order of the cards, where there is a choice (js3d/decks-ui.js). Not Ctrl + digit: browsers keep it to change tab.
     * `code` is the place of the key, so a French keyboard needs no Shift. */
    sortKey: function (code) {
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(code), b = m && !root.hidden && stage.querySelectorAll('.mfd-sort button')[m[1] - 1];
      if (!b) return false;
      b.click(); return true;
    },
    init: function (opts) {
      ui = opts.ui; start = opts.start; game = opts.game || null;
      root = document.createElement('div'); root.hidden = true;
      stage = document.createElement('div'); stage.className = 'mfm-stage';
      toastEl = document.createElement('div'); toastEl.className = 'mfm-toast'; toastEl.setAttribute('role', 'status'); toastEl.hidden = true;
      root.append(stage, toastEl);
      for (const k of ['pointermove', 'pointerdown']) root.addEventListener(k, (e) => { if (game) MFDeckUI.look(e, root); }, { passive: true });   // seen by the loser of a duel for cards
      root.addEventListener('pointerdown', () => Sound.resume());   // first gesture unlocks the audio, as on the canvas
      root.addEventListener('contextmenu', (e) => { e.preventDefault(); if (['faction', 'sandbox', 'multi', 'options', 'codex', 'codextext', 'decks', 'collection', 'lignee', 'lots', 'defis', ...LessonPlaces.ids, 'compte', 'profil', 'empyree', 'amis', 'admin'].indexOf(ui.mode) >= 0 && !(game && game.refuses('back'))) goBack(); });
      root.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.classList.contains('mfo-add')) FriendsUI.submit(); else AccountUI.submit(); });   // the only forms are those of the account and of the friends
      root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.mfa, .mfo-add')) e.stopPropagation(); });   // there, Enter sends the form
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (b && (b.tagName === 'INPUT' || b.tagName === 'SELECT')) return;   // see 'input' below
        if (b && !b.disabled && b.getAttribute('aria-disabled') !== 'true') act(b.dataset.act, b.dataset.id, b); else if (game && !e.target.closest('.mfm-me-box') && MeUI.close()) return; else if (langOpen) { langOpen = false; built = ''; } else if (foeOpen) { foeOpen = false; paint(); }
      });
      const tabName = (e) => e.target.dataset && e.target.dataset.act === 'deck-name' && e.target.dataset.id === 'tab';   // see deckTab (js3d/decks-ui.js)
      root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tabName(e)) MFDeckUI.named(e.target, true); else if (e.key === 'Escape' && game && MeUI.close(true)) e.stopPropagation(); });
      root.addEventListener('focusout', (e) => { if (tabName(e)) setTimeout(() => { if (document.activeElement !== e.target) MFDeckUI.named(e.target); }, 0); });
      root.addEventListener('input', (e) => {
        if (/^(deck|lot)-/.test(e.target.dataset.act)) { if (MFDeckUI.input(e.target, root)) redraw(); return; }
        if (/^acc-(file|zoom)$/.test(e.target.dataset.act)) { AccountUI.input(e.target); return; }
        if (e.target.dataset.act === 'fr-name') { FriendsUI.input(e.target); return; }
        if (e.target.dataset.act === 'adm-find') { AdminUI.search(e.target, root); return; }
        if (/^adm-(only|order|size)$/.test(e.target.dataset.act)) { if (AdminUI.choose(e.target)) redraw(); return; }
        if (e.target.dataset.act === 'adm-stage') { if (AdminUI.pick(e.target)) redraw(); return; }
        if (e.target.dataset.act === 'duel-code') { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); Duel.typed(e.target.value); return; }
        if (e.target.dataset.act !== 'volume') return;
        if (Sound.isMuted()) Sound.toggleMute();
        Sound.setVolume(e.target.value / 100); paint();
      });
      window.addEventListener('resize', () => { if (!root.hidden && stage.querySelector('.mfm-arena')) layoutFresco(); if (!root.hidden && game) AccountUI.point(stage); });
      if (document.fonts) document.fonts.ready.then(() => { if (!root.hidden && game) AccountUI.point(stage); });   // the texts have their final size
      document.body.appendChild(root);
    },
    // Called every frame: shows the right screen, rebuilds it only when something it depends on changed.
    sync: function () {
      if (ui.mode === 'faction' && !MFProgress.unlocked('ia')) ui.mode = 'menu';
      if (game) { game.guard(); const mine = MFCollection.mine().join(); if (mine !== armed) { armed = mine; if (mine && shut(god)) god = MFDecks.cur().faction; } }   // the pantheon proposed is one the player has
      follow(); if (ui.mode !== 'over') looting = false;
      const now = screen();
      if (!now) { if (!root.hidden) { root.hidden = true; langOpen = false; built = ''; } return; }
      const key = now + '|' + MFI18N.getLang() + '|' + langOpen + '|' + MFProgress.stamp() + (game ? '.' + MFCollection.skiesOpen() : '') + (now === 'recompense' ? MFCollection.reward().sky + MFCollection.reward().power : now === 'arrivee' ? MFCollection.arrival().ref : now === 'butin' ? MFCollection.loot().id : now === 'guet' ? Duel.watch().got.length : '');
      if (key !== built || ((now === 'accueil' || now === 'fresque') && (codexDue() || fresh().length))) { build(); built = key; foeOpen = false; }
      if (root.hidden) { root.hidden = false; paint(); if (game) AccountUI.point(stage); }
      if (game && watched !== watch()) paint();
      if (now === 'attente' && game.world().duel && !ui.watch && game.loading() === 1) root.querySelector('.mfm-wait p').textContent = tr('En attente du joueur adverse…');
      if (now === 'attente') root.querySelector('.mfm-wait b').style.transform = `scaleX(${game.loading()})`;
      const msg = ui.toastT > 0 ? ui.toastMsg : '';
      if (toastEl.hidden === !!msg) toastEl.hidden = !msg;
      if (msg && toastEl.textContent !== msg) toastEl.textContent = msg;
    },
    // Left and right arrows turn the pages of the Codex. True when the key was used.
    turnPage: function (key) {
      const d = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
      if (!d || !game || ui.mode !== 'codextext') return false;
      if (screen() !== 'histoire') { if (CodexUI.step(d)) redraw(); return true; }
      page += d; paint(); return true;
    },
    // A menu button has the keyboard focus: Enter and Space belong to it, not to the game shortcuts.
    focused: function () { return !!root && !root.hidden && root.contains(document.activeElement); },
  };
})();
