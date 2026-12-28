/* =====================================================================
 * Myths Fight 3D — athena3d.js
 * The temple of Athena (docs/20 « Le temple d'Athéna »): the end of « L'Égide d'Athéna », once its three pieces are found at Delphi (js3d/delphes3d.js). Same page as the temple of Heliopolis (assets/ui/menus/temple.css, athena.css).
 * She tells her story, at length, and takes offence ; then each piece lives its myth again, and the three become one. The hall is a picture at the back ; what is played floats in front of it.
 * Rules: js/lessons-olympe.js (tisser, danse, meduse) ; numbers: LESSONS ; what they bring: FEATS.renvoi (js/data.js). Models: assets/models/sources/decor/aegis.py, meduse.py, den.py, athena.py.
 * ===================================================================== */
const Athena3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), V3 = (x, y, z) => new THREE.Vector3(x, y, z), QUEST = 'egide', SKY = 'olympe', clamp01 = (v) => Math.max(0, Math.min(1, v)), ease = (v) => v * v * (3 - 2 * v);
  const RULE = { tisser: 'tisser', reflet: 'danse', meduse: 'meduse' }, ids = () => QUESTS[QUEST].finds, learnt = (id) => MFQuests.got(QUEST, QUESTS[QUEST].pieces.find((g) => g.id === id)), nextOne = () => ids().find((id) => !learnt(id)) || '';   // RULE: the myth each piece of the quest lives again
  const open = (id) => { const i = ids().indexOf(id); return i >= 0 && MFQuests.has(QUEST, id) && ids().slice(0, i).every(learnt); }, whole = () => MFQuests.marked(QUEST, 'fused');

  /* --- Words --- */
  const NAME = { tisser: () => tr('Les vipères de Phlégra'), reflet: () => tr('Le berceau de Zeus'), meduse: () => tr('Le reflet de Méduse') };
  const PIECE = { tisser: () => tr('La frange'), reflet: () => tr('La peau'), meduse: () => tr('La tête') };
  const TALE = () => [
    tr('Vous voilà, avec les trois morceaux. Bien. Avant de les réunir, il faut que je vous raconte mon histoire. Je serai brève.'),
    tr('Au commencement était le Chaos. Du Chaos vint la Terre, de la Terre vint le Ciel, et de leur union vinrent les Titans. Ils étaient douze. Je vais vous les nommer.'),
    tr('Océan, Cœos, Crios, Hypérion, Japet, Théia, Rhéa, Thémis, Mnémosyne, Phébé, Téthys et Cronos. Retenez bien Crios. Il ne sert à rien dans la suite, mais il se vexe.'),
    tr('Ma mère s\'appelait Métis. C\'était la plus sage de tous. Mon père l\'a avalée. J\'y reviendrai, c\'est une longue histoire. Celle-ci est la courte.'),
    tr('Un jour, il eut mal à la tête. Très mal. Héphaïstos prit une hache, visa le front, et j\'en sortis tout armée, en poussant un cri de guerre. On m\'en parle encore. Je n\'ai pas eu d\'enfance. Je ne m\'en plains pas. Je le signale.'),
    tr('Vient ensuite l\'affaire de l\'Attique. Mon oncle Poséidon frappa le rocher et offrit une source aux habitants. D\'eau salée. J\'offris un olivier. Je vous laisse deviner qui a donné son nom à la ville.'),
    tr('Parlons un peu des olives. Il faut les cueillir ni trop tôt, ni trop tard. Trop tôt, elles sont amères. Trop tard, elles sont par terre. Certains les préfèrent vertes. Ce sont pourtant les mêmes, à un autre moment. J\'ai mis trois siècles à le faire admettre.'),
    tr('J\'en viens au tissage. Il y a d\'abord la chaîne, puis la trame. La chaîne est tendue. La trame passe dessus, puis dessous, puis dessus. Puis dessous. Vous voyez l\'idée. Puis dessus.'),
    tr('J\'ai aussi inventé la double flûte, puis je l\'ai jetée, parce qu\'elle me gonflait les joues. On ne m\'a jamais demandé pourquoi. Je vous l\'aurais dit. Je viens de vous le dire.'),
    tr('Et nous n\'en sommes qu\'au matin du premier jour.'),
  ];
  const CROSS = { cross: () => tr('Nan mais ça va, je te dérange ?!'), huh: () => tr('Hein ?'), scold: () => tr('Je suis ta déesse. Des cités entières se taisent quand je parle. Et toi, à qui j\'offre mon aide, tu ne peux pas m\'écouter deux petites secondes ?'), back: () => tr('Bon. Où en étais-je… Ah oui, voilà.') };
  const GIFT = () => tr('Ces trois morceaux ne tiennent plus ensemble. Chacun a oublié d\'où il vient. Faites-leur revivre leur histoire, et ils se souviendront qu\'ils sont un bouclier.');
  const INTRO = {
    tisser: () => tr('Pendant la guerre des Géants, à Phlégra, la Terre enfanta une Gorgone pour les aider. Je l\'ai tuée, et j\'ai gardé sa peau, vipères comprises. Elles mordent encore. Passez le fil d\'or entre leurs têtes, sans en toucher une.'),
    reflet: () => tr('Mon père, bébé, pleurait beaucoup. Or Cronos mangeait ses enfants, et il avait l\'oreille fine. Des guerriers, les Courètes, frappaient leur bouclier pour couvrir les cris. Frappez quand un cri passe sur le bouclier. Laissez bêler la chèvre : Cronos n\'a rien contre les chèvres.'),
    meduse: () => tr('Qui la regarde devient pierre. Persée n\'a regardé que son reflet, dans le bronze, et je guidais sa main. Elle viendra droit sur vous, sans se presser. Le bouclier est lourd : gardez-la en son milieu. Quand elle sera toute proche, relâchez pour frapper.'),
  };
  const PLAY = { tisser: () => tr('Passez le fil là où il n\'y a pas de tête.'), reflet: () => tr('Frappez quand un cri passe sur le bouclier.'), meduse: () => tr('Faites glisser son reflet vers le milieu.') };
  const WORD = {
    tisser: { snag: () => tr('Elle a mordu le fil. Passez du côté où il n\'y a pas de tête.'), row: () => (L.row >= 2 ? tr('Un rang de plus. Attention, celles-ci se balancent.') : tr('Un rang de plus. Il en arrive d\'autres.')) },
    reflet: { covered: () => tr('Bien couvert. Cronos n\'a entendu que du bronze.'), heard: () => tr('Cronos a entendu un cri. Regardez cette oreille.'), goat: () => tr('C\'était la chèvre. Elle est vexée, et Cronos se demande qui tape.'), awake: () => tr('Trois fois : Cronos s\'est levé. On déplace le berceau, et on recommence cette nuit.'), asleep: () => tr('Cronos s\'est rendormi. Mon père, non. Les cris se rapprochent.') },
    meduse: { stone: () => tr('Vous l\'avez perdue de vue. Il ne fallait surtout pas se retourner pour la chercher. Reprenons d\'un peu plus loin.'), mark: () => tr('Elle sait que vous êtes là. Le bouclier pèse de plus en plus : tenez bon.'), near: () => tr('Elle est là. Ramenez-la au milieu, et relâchez.'), missed: () => tr('Trop loin du milieu. Ramenez-la, puis relâchez.') },
  };
  const BRINGS = {
    tisser: () => tr('La frange revient sur le bouclier. Son porteur survit à la foudre, et sa main ne tremble plus.'), reflet: () => tr('La peau revient sur le bouclier. Le trajet de l\'éclair renvoyé sera dessiné.'),
    meduse: () => tr('Le bouclier renverra la foudre de n\'importe où sur la route, et l\'éclair pétrifiera ceux qu\'il survole.'),
  };
  /* What is known, then what the game invents. Sources: docs/20. */
  const SHEET = {
    tisser: [() => tr('Chez Euripide, la Terre enfante la Gorgone à Phlégra, pour aider ses fils les Géants. Athéna la tue et porte sa peau, hérissée de vipères. L\'Iliade parle plutôt de cent franges d\'or bien tressées.'), () => tr('Le fil d\'or entre les têtes. Et la plupart des auteurs racontent une autre Gorgone, Méduse, tuée par Persée. Les deux histoires ne vont pas ensemble : le jeu garde les deux.')],
    reflet: [() => tr('Callimaque raconte que Zeus dormait dans un berceau d\'or et buvait le lait de la chèvre Amalthée. Les Courètes dansaient en frappant leurs armes, pour que Cronos entende les boucliers et non l\'enfant. Un auteur tardif dit que Zeus tailla l\'Égide dans la peau de la chèvre.'), () => tr('Les bêlements qu\'il faut laisser passer, et l\'oreille de Cronos à la porte de la grotte. Personne ne dit non plus combien de nuits cela dura.')],
    meduse: [() => tr('Persée regardait Méduse dans un bouclier de bronze, et Athéna guidait sa main. La déesse plaça ensuite la tête au milieu de son bouclier. C\'est un livre attribué à Apollodore qui le dit. Ovide ajoute que le chemin était bordé d\'hommes changés en pierre.'), () => tr('Méduse est réveillée, et c\'est elle qui vient à vous. Dans le récit, elle dort.')],
    fuse: [() => tr('Dans l\'Iliade, l\'Égide a des franges, porte la tête de la Gorgone, et même la foudre de Zeus n\'en vient pas à bout.'), () => tr('Les trois morceaux, et leur réunion. Les auteurs ne sont pas d\'accord sur qui a fait l\'Égide : Héphaïstos, Zeus ou une déesse. Aucun ne dit qu\'elle ait été cassée.')],
  };
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = { tourner: line('M12 5c5 0 9 2 9 5s-4 5-9 5M8 14.900C5 14.200 3 12.500 3 10c0-3 4-5 9-5M14.500 12L11.500 15l3 3', 2), glisser: line('M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16', 2.4), frapper: line('M10 4a8 8 0 1 0 .1 0zM10 9a3 3 0 1 0 .1 0zM19 3l2-1M20 8h2.500M19 13l2 1', 2.2), oreille: line('M7 10a5.500 5.500 0 1 1 11 0c0 4-4 4-4 8a3 3 0 0 1-5.500 1.500M10 10a2.500 2.500 0 1 1 4 2'), lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3) };

  /* --- State --- */
  const HASTE = { read: 6, scroll: 60, cross: 3.4, huh: 2.4, scold: 11, back: 2.8 }, FUSE = { pull: 4.2, all: 7.6 };   // read: s before she takes offence, even at someone who listens ; scroll: px after which one reads too fast ; the others: s each of her lines stays
  let at = '', phase = '', L = null, resumed = true, pageEl = null, was = false, shown = '', mood = '', since = 0;   // at: the piece one is with, '' in the hall ; phase: '' the hall, tale, intro, play, sheet, fuse, whole ; mood: where her story is ; since: s since then
  const here = () => typeof MFUI !== 'undefined' && MFUI.mode === 'pronaia', playing = () => here() && phase === 'play' && resumed && !lunge && L && !L.done, led = () => playing() && at !== 'reflet', rng = () => Math.random();
  function hall() { lunge = null; at = ''; L = null; hand = null; resumed = true; if (!MFQuests.marked(QUEST, 'tale')) { phase = 'tale'; feel('read'); } else if (!nextOne() && !whole()) fuse(); else phase = whole() ? 'whole' : ''; }
  function feel(m) { mood = m; since = 0; if (m === 'cross') Sound.thunder(); else if (m === 'gift') { MFQuests.mark(QUEST, 'tale'); Sound.quest('open'); } }
  function haste() { if (phase === 'tale' && mood === 'read') feel('cross'); }
  function fuse() { at = ''; L = null; phase = 'fuse'; since = 0; lit = false; Sound.quest('open'); }
  function begin() { lunge = null; L = startLesson(RULE[at], rng); phase = 'play'; resumed = true; }
  /* Alpha: a click on the words of Athena (QuickQuests, js/quests.js). */
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (!L) begin(); lunge = null; hand = null; resumed = true; endLesson(L); finish(); }
  function finish() { phase = 'sheet'; Sound.quest(MFQuests.learn(QUEST, at) ? 'won' : 'open'); }

  /* --- The page --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  const tie = (t) => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), slider = (text) => `<div class="mtp-hand" role="slider" tabindex="0" aria-label="${esc(text)}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">${svg(ICON.glisser)}<span>${esc(text)}</span></div>`;
  function spots() {
    if (phase === 'tale' && mood !== 'gift') return `<div class="mta-face">${['menus/athena', 'athena/fachee', 'athena/hein'].map((f) => `<img src="assets/ui/${f}.jpg" alt="" draggable="false">`).join('')}</div>`;
    if (phase) return '';
    return ids().map((id) => { const ok = learnt(id), can = open(id), why = can ? NAME[id]() : fill(tr('Après « {0} »'), PIECE[ids()[ids().indexOf(id) - 1]]()); return btn('go:' + id, `<b>${esc(PIECE[id]())}</b><small>${ok ? svg(ICON.done) : can ? '' : svg(ICON.lock)}${esc(tie(why))}</small>`, 'mta-piece' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="${id}"${can ? '' : ' disabled'}`); }).join('');
  }
  function board() {
    const K = LESSONS[RULE[at]]; if (at === 'tisser') return pips(L.row, K.rows.length) + slider(tr('Glissez pour passer le fil'));
    if (at === 'meduse') return '<div class="mtp-bar"><b></b></div>' + (L.near ? '' : slider(tr('Glissez pour la ramener au milieu')));
    const ears = fill(tr('Cronos a dressé l\'oreille : {0} sur {1}'), L.heard, K.ears); return `<div class="mta-night">${pips(L.round, K.rounds.length)}<div class="mta-ears" role="img" aria-label="${esc(ears)}" title="${esc(ears)}">${Array.from({ length: K.ears }, (_, i) => `<i${i < L.heard ? ' class="is-on"' : ''}>${svg(ICON.oreille)}</i>`).join('')}</div></div>` + btn('strike', svg(ICON.frapper) + `<span>${esc(tr('Frapper'))}</span>`, 'mfm-play mtp-round mta-strike');
  }
  function trialButton() { const l = trialsOf(SKY), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen(SKY, i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="${SKY}.${i}">${esc(tr('Défier Zeus'))}</button>` : ''; }
  const says = () => { const s = L.word && WORD[at][L.word.k]; return s ? s(L.word) : PLAY[at](); };
  function panel() {
    const head = (t) => `<header><img src="assets/ui/menus/athena.jpg" alt="" draggable="false"><div><small>${esc(tr('Athéna'))}</small><h2>${esc(t)}</h2></div></header>`, say = (t, id) => QuickQuests.say(esc(tie(t)), id), sheet = (id) => `<h3>${esc(tr('Ce que l\'on sait'))}</h3><p>${esc(SHEET[id][0]())}</p><h3>${esc(tr('Ce que le jeu invente'))}</h3><p>${esc(SHEET[id][1]())}</p>`;
    if (phase === 'tale') {
      if (mood === 'read') return `<h2>${esc(tr('L\'histoire d\'Athéna'))}</h2><div class="mta-tale" tabindex="0" role="region" aria-label="${esc(tr('L\'histoire d\'Athéna'))}">${TALE().map((t) => `<p>${esc(tie(t))}</p>`).join('')}</div>` + main('hurry', tr('Continuer'));
      if (mood === 'gift') return head(tr('L\'Égide')) + say(GIFT(), 'hall') + main('hall', tr('Continuer'));
      return `<p class="mta-line is-${mood}" aria-live="assertive">${esc(tie(CROSS[mood]()))}</p>` + (mood === 'scold' ? main('sorry', tr('Pardon, déesse')) : '');
    }
    if (!ready || phase === 'fuse') return '';   // not ready: where she is in her story is known only once the hall is open
    if (phase === 'whole') return head(tr('L\'Égide d\'Athéna')) + say(tr('La voici entière. Elle est à moi, je vous la prête. Allez rendre sa foudre à mon père.')) + `<div class="mtp-sheet">${sheet('fuse')}</div>` + trialButton() + `<div class="mta-again"><small>${esc(tr('Revivre un mythe'))}</small>${ids().map((id) => btn('go:' + id, svg(Ronde3D.ICON[id]), '', ` aria-label="${esc(NAME[id]())}" title="${esc(NAME[id]())}"`)).join('')}</div>`;
    if (!at) { const n = nextOne(); return head(fill(tr('{0} morceaux sur {1}'), ids().filter(learnt).length, ids().length)) + say(n === 'tisser' ? tr('Commençons par la frange. Ce n\'est pas l\'ordre des événements, c\'est celui où ils me reviennent.') : n === 'reflet' ? tr('La frange se souvient. Voyons la peau de la chèvre. Elle a connu mon père avant tout le monde.') : tr('Il ne reste que la tête. Ne la regardez pas dans les yeux. Pas encore.'), 'go:' + n) + main('go:' + n, NAME[n]()); }
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at](), 'quick') + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(tr('Le morceau se souvient')) + QuickQuests.sheet() + `<h3>${esc(tr('Face à Zeus'))}</h3><p>${esc(BRINGS[at]() + ' ' + fill(tr('Et {0} or de plus au départ.'), FEATS.renvoi.gold))}</p>${sheet(at)}</div>` + main('hall', !nextOne() && !whole() ? tr('Réunir les trois morceaux') : tr('Continuer'));
    if (!resumed) return head(NAME[at]()) + say(says(), 'quick') + main('again', tr('Recommencer'));
    return head(NAME[at]()) + say(says(), 'quick') + (L.done ? '' : board());
  }
  const sig = () => [at, phase, resumed, mood, MFI18N.getLang(), MFQuests.count(QUEST), whole(), L ? [L.word && L.word.k === 'covered' ? 'c' : L.word && L.word.n, L.row, L.round, L.heard, L.near, L.done].join() : ''].join('|');
  function render() {
    if (!pageEl) return; shown = sig(); const f = document.activeElement, id = f && pageEl.contains(f) ? f.dataset.id || f.className : '', where = at + phase + mood, hold = pageEl.querySelector('.mtp-spots'), s = spots(), p = pageEl.querySelector('.mtp-panel');
    p.innerHTML = panel(); p.hidden = !ready || phase === 'fuse'; if (hold.dataset.s !== s) { hold.innerHTML = s; hold.dataset.s = s; } pageEl.dataset.at = at || 'cour'; pageEl.dataset.phase = phase || 'hall'; pageEl.dataset.mood = phase === 'tale' ? mood : '';
    if (id) { const b = [...pageEl.querySelectorAll('[data-act], .mtp-hand')].find((e) => (e.dataset.id || e.className) === id && !e.disabled) || (where !== render.last && pageEl.querySelector('.mtp-hand, .mtp-panel .mfm-play')); if (b) b.focus({ preventScroll: true }); }
    render.last = where; free = null;
  }
  const page = () => `<div class="mtp is-pronaia" data-at="cour"><div class="mtp-cover"><img src="${HALL}" alt="" draggable="false"></div><div class="mtp-spots"></div><div class="mta-flash" aria-hidden="true"></div><div class="mta-turn" aria-hidden="true">${svg(ICON.tourner)}</div><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Le temple d\'Athéna'))}</h1></header><section class="mtp-panel"></section></div>`;
  function painted(stage) { pageEl = stage.querySelector('.mtp'); if (ready) pageEl.classList.add('is-ready'); render(); }
  function act(cmd) {
    if (!ready) return; const [name, id] = cmd.split(':');
    if (name === 'hurry') { haste(); render(); return; } if (name === 'strike') { if (playing()) blow(); return; }
    if (name === 'sorry') feel('back'); else if (name === 'go') { if (!open(id)) return; at = id; phase = 'intro'; L = null; resumed = true; } else if (name === 'begin') begin(); else if (name === 'hall' || name === 'court') hall(); else if (name === 'quick') quick(); else if (name === 'again') resumed = true; else return;
    if (phase !== 'fuse' && name !== 'quick') Sound.select(); render();
  }
  function back() { Sound.select(); if (at) { hall(); render(); } else MFUI.mode = 'delphes'; }
  function heard(k) {
    if (at === 'meduse' && (k === 'mark' || k === 'near')) { Sound.quest('ecailles'); beat.hiss = 4; if (k === 'mark') { beat.dark = 1.5; Sound.quest('torche'); } } else if (k === 'row' || k === 'mark' || k === 'asleep') Sound.quest('give'); else if (k === 'near') Sound.quest('open'); else if (k === 'covered') { /* the shield has rung already */ } else if (k === 'stone') caught(); else { Sound.error(); if (k === 'snag') hand = null; }
  }

  /* --- The hand of the player, anywhere on the page: the thread, the reflection, the shield to strike --- */
  let hand = null, held = null, calm = 0, keys = {};
  window.addEventListener('click', (e) => { if (e.timeStamp < calm && e.detail) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // the trial may end under the finger: lifting it presses nothing
  window.addEventListener('scroll', (e) => { if (here() && e.target.classList && e.target.classList.contains('mta-tale') && e.target.scrollTop > HASTE.scroll) haste(); }, true);
  const flat = (v) => { const p = v.project(cam); return [(p.x + 1) / 2 * window.innerWidth, (1 - p.y) / 2 * window.innerHeight]; }, lead = (x, y) => actLesson(L, 'lead', x + ',' + y);
  /* What floats alone, the Aegis or one of its pieces, turns under the hand, all around ; it goes on for a moment when let go, and stays where it was left. */
  const spin = { of: '', y: 0, x: 0, vy: 0, vx: 0, used: false }; let grip = null;
  const alone = () => (!here() || !ready ? '' : phase === 'whole' ? 'egide' : phase === 'intro' || phase === 'sheet' ? at : '');
  function twist(a, b) { spin.y += a; const x = Math.max(-1.25, Math.min(1.25, spin.x + b)); if (x === spin.x) spin.vx = 0; spin.x = x; }
  function spinning(dt) {
    const o = alone(); if (o !== spin.of) { Object.assign(spin, { of: o, y: 0, x: 0, vy: 0, vx: 0 }); grip = null; } if (!o) return; const k = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0); if (k) { spin.vy = k * 2.4; spin.used = true; }
    if (grip) { const f = Math.min(1, dt * 14); spin.vy += (grip.dy / Math.max(dt, 1e-3) - spin.vy) * f; spin.vx += (grip.dx / Math.max(dt, 1e-3) - spin.vx) * f; grip.dy = grip.dx = 0; return; }
    twist(spin.vy * dt, spin.vx * dt); const slow = Math.exp(-dt * 2.4); spin.vy *= slow; spin.vx *= slow;
  }
  window.addEventListener('pointerdown', (e) => { if (!alone() || grip || e.button > 0 || !e.target.closest || !e.target.closest('.mtp.is-pronaia') || e.target.closest('.mfm-head, .mtp-panel, [data-act]')) return; grip = { id: e.pointerId, x: e.clientX, y: e.clientY, dy: 0, dx: 0 }; pageEl.dataset.grip = '1'; e.preventDefault(); });
  window.addEventListener('pointermove', (e) => { if (!grip || grip.id !== e.pointerId) return; const R = room(), k = 4.4 / Math.min(R.w, R.h), a = (e.clientX - grip.x) * k, b = (e.clientY - grip.y) * k; grip.x = e.clientX; grip.y = e.clientY; grip.dy += a; grip.dx += b; twist(a, b); spin.used = true; });
  for (const n of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(n, (e) => { if (grip && (n === 'blur' || grip.id === e.pointerId)) grip = null; if (!grip && pageEl) delete pageEl.dataset.grip; });
  function blow() { const r = actLesson(L, 'strike'); if (!r) return; rung = 1; Sound.quest('gong'); }
  window.addEventListener('pointerdown', (e) => {
    if (!playing() || hand || e.button > 0 || !e.target.closest || e.target.closest('.mfm-head, .mfq')) return;
    if (at === 'reflet') { held = e.pointerId; blow(); return; } if (e.target.closest('[data-act]')) return; held = e.pointerId; hand = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (at === 'tisser') { const a = flat(thread(0, 0)), b = flat(thread(1, 1)); Object.assign(hand, { w: b[0] - a[0], h: a[1] - b[1], bx: L.x, by: L.y }); } else { const a = flat(mirrorAt(0)), b = flat(mirrorAt(1)); Object.assign(hand, { w: Math.max(30, Math.hypot(b[0] - a[0], b[1] - a[1])), bx: L.tx, by: L.ty }); }
  });
  window.addEventListener('pointermove', (e) => {
    if (!hand || hand.id !== e.pointerId || !led()) return; const dx = (e.clientX - hand.x) / hand.w; if (at === 'meduse') { lead(hand.bx - dx, hand.by + (e.clientY - hand.y) / hand.w); return; }
    let x = hand.bx + dx; if (x < L.x) { hand.bx = L.x; hand.x = e.clientX; x = L.x; } let y = hand.by - (e.clientY - hand.y) / hand.h; if (Math.abs(y) > 1) { y = hand.by = Math.sign(y); hand.y = e.clientY; } lead(x, y);
  });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (held === e.pointerId) { held = null; calm = e.timeStamp + 350; } if (!hand || hand.id !== e.pointerId) return; hand = null; if (n === 'pointerup' && at === 'meduse' && led()) actLesson(L, 'strike'); if (at === 'tisser' && led()) lead(L.x, L.y); });
  window.addEventListener('blur', () => { hand = null; keys = {}; }); window.addEventListener('contextmenu', (e) => { if (hand) e.preventDefault(); });
  window.addEventListener('keydown', (e) => { if (alone() && /^Arrow(Left|Right)$/.test(e.key)) { keys[e.key] = 1; e.preventDefault(); return; } if (!playing()) return; if (e.key === ' ' && at !== 'tisser') { e.preventDefault(); if (e.repeat) return; if (at === 'reflet') blow(); else actLesson(L, 'strike'); } else if (led() && /^Arrow/.test(e.key)) { keys[e.key] = 1; e.preventDefault(); } }); window.addEventListener('keyup', (e) => { delete keys[e.key]; if (e.key === ' ' && here() && phase === 'play') e.preventDefault(); });
  function typed(dt) { const x = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0), y = (keys.ArrowUp || 0) - (keys.ArrowDown || 0); if (!x && !y || !led()) return; if (at === 'tisser') lead(L.x + Math.max(0, x) * 0.05, L.y + y * 4.8 * dt); else lead(L.tx - x * 2.6 * dt, L.ty - y * 2.6 * dt); }

  /* --- The scene: everything floats around the middle, in front of the picture --- */
  const HALL = 'assets/ui/athena/salle.jpg', RING = 0.23, SIZE = { hall: [2.6, 1.5], tisser: [2.15, 1.5], reflet: [2.95, 1.5], meduse: [1.3, 1.25], fuse: [2, 1.5], whole: [1.5, 1.35], tale: [2.6, 1.5] };   // half sizes, across and up, of what must be seen ; RING: radius of the ring on the bronze, before its own scale
  const WARP = { x0: -1.72, x1: 1.72, h: 0.92, rod: 1.32 }, thread = (x, y) => V3(WARP.x0 + (WARP.x1 - WARP.x0) * x, WARP.h * y, 0.1), CRY = { x0: -1.85, x1: 1.85, y: 0 }, SNAKE = 0.46;   // SNAKE: length of the body of the viper, before its own scale
  const FAR = 15.4, NEAR = 1.3, MED = { k: 0.98, s: 0.226, eyes: 0.637, pace: 1.01 }, LUNGE = { leap: 0.14, at: 0.5, stone: 0.75, all: 1.65 };   // Medusa: how far she starts from the bronze, and where she stops ; MED: her scale, the scale of her head, how high her eyes are on the body, how fast her feet cover the ground at scale 1 ; LUNGE: s, when she is upon him, when he turns to stone, when it is over ; at: how near she comes
  let S = null, cam = null, ready = false, asked = false, free = null, view = null, t = 0, back2 = null, veil = null, pieces = {}, aegis = null, halo = null, weave = null, night = null, glass = null, gorgon = null, target = null, eye = null, rung = 0, prick = 0, gone = 0, lit = false, den = null, skin = null, metal = null, heardCalls = new WeakSet(), hush = new Map();
  const box = V3();
  /* The matters of what floats: skin and wool, and gold that reflects the hall. */
  function polish(o) { o.traverse((m) => { if (m.isMesh) m.material = ownPicture(m) ? drawn(m.material.map) : /_or$/.test(m.name) ? metal : skin; }); return o; }
  const drawn = (p) => new THREE.MeshStandardMaterial({ map: p, roughness: 0.62, envMap: skin.envMap, envMapIntensity: 0.45 });
  /* A model brought to the middle of a group, `size` across its longest side. */
  function centred(lib, name, size, own) { const m = own || polish(Temple3D.take(lib, name)), g = new THREE.Group(), b = new THREE.Box3().setFromObject(m), c = b.getCenter(V3()), d = b.getSize(V3()), k = size / Math.max(d.x, d.y, d.z); m.position.sub(c).multiplyScalar(k); m.scale.multiplyScalar(k); g.body = new THREE.Group(); g.body.add(m); g.add(g.body); S.add(g); return g; }   // body: what turns ; the light behind it does not
  /* A model with a painted picture of its own. */
  function textured(gltf, name) { const o = gltf.scene.getObjectByName(name).clone(); o.traverse((m) => { if (!m.isMesh) return; ownPicture(m); m.material = drawn(m.material.map); m.frustumCulled = false; }); return o; }
  /* A cry, a bleat: its word, painted. */
  function shout(text, ink, edge) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 256; c.height = 128; g.font = '400 84px ' + (getComputedStyle(pageEl || document.body).getPropertyValue('--title') || 'serif'); g.textAlign = 'center'; g.textBaseline = 'middle'; const k = Math.min(1, 226 / g.measureText(text).width); g.translate(128, 64); g.scale(k, k); g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = edge; g.strokeText(text, 0, 0); g.fillStyle = ink; g.fillText(text, 0, 0); return new THREE.CanvasTexture(c); }
  function build(arms, finds, tools, medusa, mask, cave, men, picture) {
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.3, 60); const sky = new THREE.HemisphereLight('#ffe9cf', '#6a4a52', 0.62), sun = new THREE.DirectionalLight('#ffe2b4', 0.72); sun.position.set(-3, 5, 7); const rim = new THREE.DirectionalLight('#8fa8ff', 0.3); rim.position.set(5, 1, -3); S.add(sky, sun, rim);
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(picture).texture; pm.dispose(); const matter = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, envMap: env, side: THREE.DoubleSide }, o)); skin = matter({ roughness: 0.62, metalness: 0, envMapIntensity: 0.55 }); metal = matter({ roughness: 0.32, metalness: 0.85, envMapIntensity: 1.9 });
    back2 = picture; back2.encoding = renderer.outputEncoding; back2.minFilter = THREE.LinearFilter; back2.generateMipmaps = false; S.background = back2; veil = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ color: '#140a1a', transparent: true, opacity: 0.2, depthWrite: false })); veil.position.z = -4; S.add(veil);
    pieces = { tisser: centred(finds, 'frange', 1.15), reflet: centred(finds, 'peau', 1.05), meduse: centred(null, '', 1.15, textured(mask[1], 'tete')) }; aegis = centred(arms, 'egide', 2.3);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.35, 'rgba(255,205,110,.5)'); gr.addColorStop(1, 'rgba(255,170,60,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128); const glow = new THREE.CanvasTexture(cv); light = () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.z = -0.9; return m; };
    halo = light(); halo.scale.setScalar(6); S.add(halo); for (const id in pieces) { const h = light(); h.scale.setScalar(2.3); pieces[id].add(h); pieces[id].halo = h; }
    // the golden thread, and the vipers above and below it
    weave = new THREE.Group(); S.add(weave); const gold = new THREE.MeshLambertMaterial({ color: '#e0a83a', emissive: '#5a3400' }), fire = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
    for (const y of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.9, 14), gold); r.rotation.z = Math.PI / 2; r.position.y = y * WARP.rod; weave.add(r); }
    weave.snakes = Array.from({ length: 10 }, (_, i) => { const g = new THREE.Group(), a = Temple3D.take(tools, 'vipere'), b = Temple3D.take(tools, 'vipere2'); g.add(a, b); g.a = a; g.b = b; weave.add(g); return g; }); weave.wool = new THREE.Mesh(new THREE.BufferGeometry(), fire); weave.wool.frustumCulled = false; weave.ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 18, 14), fire); weave.add(weave.wool, weave.ball);
    // the night of the Curetes: cradle, goat, shield, ear
    night = new THREE.Group(); S.add(night); const put = (n, x, y, s, r) => { const g = new THREE.Group(); g.add(Temple3D.take(tools, n)); g.position.set(x, y, 0); g.scale.setScalar(s); g.rotation.y = r || 0; night.add(g); return g; };
    night.cradle = new THREE.Group(); night.cradle.position.set(CRY.x0, 0, 0); night.add(night.cradle); night.wood = put('berceau', 0, 0, 0.92); night.calm = put('bebe', -0.12, 0.1, 1.15); night.cry = put('pleurs', -0.12, 0.1, 1.15); for (const g of [night.wood, night.calm, night.cry]) night.cradle.add(g); night.calm.position.z = night.cry.position.z = 0.22;
    night.goat = put('chevre', CRY.x0 + 0.62, -1.12, 0.92, 0.5); night.ear = put('oreille', CRY.x1 + 0.12, 0, 1.05, -0.45); night.shield = new THREE.Group(); night.shield.add(polish(Temple3D.take(arms, 'bouclier'))); night.shield.scale.setScalar(1.12); night.add(night.shield); const hoop = () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true })); night.add(m); return m; }; night.ring = hoop(); night.wave = hoop();
    night.calls = Array.from({ length: 8 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); m.renderOrder = 5; night.add(m); return m; });
    // Medusa, and the bronze that shows her
    const body = THREE.SkeletonUtils.clone(medusa.scene), clips = medusa.animations, g = gorgon = { g: new THREE.Group(), mix: new THREE.AnimationMixer(body), z: FAR, go: 0, open: 0, awe: { value: 0 }, time: { value: 0 }, burn: { value: 1 }, arms: [], spine: [] };
    body.scale.multiplyScalar(MED.k); body.position.y += 0.91 * MED.k; g.g.add(body); body.traverse((m) => {
      if (/Head$/.test(m.name) && !g.head) g.head = m; if (/(Shoulder|Arm|Hand\w*)$/.test(m.name)) g.arms.push(m); else if (/(Spine\d?|Neck)$/.test(m.name)) g.spine.push(m); if (!m.isMesh) return;
      m.frustumCulled = false; m.material = m.material.clone(); m.material.side = THREE.DoubleSide; if (m.material.userData.mfDisplayTexture && m.material.map) m.material.map.encoding = THREE.LinearEncoding; if (/Accessoires/.test(m.name)) m.visible = false; else headless(m);
    });
    const still = (n, u) => { const a = clips.find((c) => c.name === n); g.mix.stopAllAction(); g.mix.clipAction(a).reset().play(); g.mix.setTime(a.duration * u); return new Map(g.arms.concat(g.spine).map((o) => [o, o.quaternion.clone()])); }; g.low = still('Walk', 0); g.wide = still('Attack', 0.3); still('Walk', 0); g.walk = g.mix.clipAction(clips.find((c) => c.name === 'Walk')); wear(mask[0]); lair(cave, men);
    const fine = Math.min(window.innerWidth, window.innerHeight) > 600 ? 1024 : 640, many = renderer.capabilities.isWebGL2; target = new (many ? THREE.WebGLMultisampleRenderTarget : THREE.WebGLRenderTarget)(fine, fine, { encoding: renderer.outputEncoding }); eye = new THREE.PerspectiveCamera(30, 1, 0.05, 60); eye.rotation.y = Math.PI;
    const n = 48, m = 10, P = [], U = [], I = [], R = 0.45; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const r = R * j / m, a = i / n * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; P.push(x, y, 0.05 + 0.17 * Math.sqrt(Math.max(0, 1 - (r / R) ** 2))); U.push(0.5 - x / R / 2, 0.5 + y / R / 2); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const disc = new THREE.BufferGeometry(); disc.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); disc.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); disc.setIndex(I); const mark = (r, w, c, z) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 64), new THREE.MeshBasicMaterial({ color: c, transparent: true })); o.position.z = z; glass.add(o); return o; };
    glass = new THREE.Group(); glass.add(polish(Temple3D.take(arms, 'bouclier'))); glass.face = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ map: target.texture, color: '#ffe9c0', side: THREE.DoubleSide })); glass.add(glass.face); { const f = glass.face.material; f.userData = { uStone: { value: 0 }, uDark: { value: 0 } }; f.onBeforeCompile = (p) => { Object.assign(p.uniforms, f.userData); p.fragmentShader = 'uniform float uStone, uDark;\nfloat h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0)), f.x), f.y); }\n' + p.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float qr = length(vUv * 2.0 - 1.0), qn = n2(vUv * 9.0) + 0.5 * n2(vUv * 27.0); diffuseColor.rgb *= 1.0 - uDark * smoothstep(0.25, 1.05, qr);
      float qe = smoothstep(-0.05, 0.05, qr + 0.36 * (qn - 0.75) - (1.34 - 2.0 * uStone)), qc = smoothstep(0.03, 0.0, abs(n2(vUv * 6.0 + 7.0) - 0.5)) ; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.29, 0.27) * (0.6 + 0.5 * qn) * (1.0 - 0.6 * qc) + 0.55 * dot(diffuseColor.rgb, vec3(0.33)), qe);`); }; }   // the stone comes from the edge
    glass.slash = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.05), new THREE.MeshBasicMaterial({ map: glow, color: '#fffbe8', transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); glass.slash.renderOrder = 9; S.add(glass.slash); glass.ring = mark(RING, 0.0065, '#ffe08a', 0.19); glass.dot = mark(RING * LESSONS.meduse.blow, 0.005, '#fff6dc', 0.205); glass.scale.setScalar(2.3); S.add(glass);
    document.addEventListener('visibilitychange', () => { if (document.hidden) hushed(0.3); });   // no image is drawn behind another tab, so nothing else would stop them
    view = null; ready = true; hall(); if (pageEl) pageEl.classList.add('is-ready'); render();
  }
  /* The den of Medusa, which only the bronze shows: a real place, so that it turns with the shield. Those who looked at her are still there. */
  function lair(cave, men) {
    den = new THREE.Scene(); den.background = new THREE.Color('#05050a'); den.fog = new THREE.Fog('#0d0e1a', 6, 30); den.add(Temple3D.take(cave, 'antre'), gorgon.g); den.sky = new THREE.HemisphereLight('#8fa2dc', '#4a3a34', 0.85); den.torch = new THREE.PointLight('#ffb068', 1.7, 13, 1.35); den.torch.position.set(0.9, 0.75, 0.1);
    const moon = new THREE.DirectionalLight('#b9ccff', 1.6); moon.position.set(3, 9, 26); moon.target.position.set(0, -1, 0); den.torch.userData.k = 1; den.add(den.sky, den.torch, moon, moon.target);   // she comes out of the moonlight, a shadow with two eyes ; only the last steps are lit
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), n = g.createLinearGradient(0, 0, 0, 256); n.addColorStop(0, '#131f4d'); n.addColorStop(0.6, '#33509a'); n.addColorStop(1, '#8a9bd0'); g.fillStyle = n; g.fillRect(0, 0, 256, 256); const h = g.createRadialGradient(146, 104, 4, 146, 104, 70); h.addColorStop(0, 'rgba(255,250,225,1)'); h.addColorStop(0.16, 'rgba(255,248,220,.95)'); h.addColorStop(0.2, 'rgba(235,235,240,.4)'); h.addColorStop(1, 'rgba(200,210,240,0)'); g.fillStyle = h; g.fillRect(0, 0, 256, 256);
    const night2 = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), fog: false })); night2.position.set(0, 1.5, 21.3); night2.rotation.y = Math.PI; den.add(night2);
    const stone = (m) => { m = m.clone(); m.side = THREE.DoubleSide; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vec3(0.60, 0.59, 0.56) * (0.5 + 0.7 * dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));'); }; return m; };
    [[-1.75, 4.9, 2.7, 0, 'Attack', 0.45], [1.95, 6.6, -2.6, 1, 'Attack', 0.3], [-2.1, 8.8, 0.5, 1, 'Walk', 0.4], [1.75, 11, 3.0, 0, 'Death', 0.25], [-1.65, 13.6, 2.9, 0, 'Walk', 0.7], [2.1, 15.5, -0.4, 1, 'Death', 0.2]].forEach(([x, z, turn, who, pose, u]) => {
      const o = THREE.SkeletonUtils.clone(men[who].scene), mix = new THREE.AnimationMixer(o), a = men[who].animations.find((k) => k.name === pose) || men[who].animations[0]; mix.clipAction(a).play(); mix.update(a.duration * u); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), p = new THREE.Group(); { const k = 1.72 / Math.max(0.1, b.max.y - b.min.y); o.scale.multiplyScalar(k); o.position.y -= b.min.y * k; } o.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.material = stone(m.material); } }); p.add(o); p.position.set(x, -1.36, z); p.rotation.y = turn; den.add(p);
    });
  }
  const mirrorAt = (u) => glass.localToWorld(V3(u * RING, 0, 0.19));
  /* The three pieces: side by side in the hall, one alone while its myth is told, then round and round until they are one. */
  /* The body of the creature loses its head: she wears the one sculpted for this trial (assets/models/sources/decor/meduse.py). */
  function headless(m) {
    const q = m.geometry.clone(), J = q.attributes.skinIndex, W = q.attributes.skinWeight, h = m.skeleton.bones.findIndex((b) => /Head$/.test(b.name)), nk = m.skeleton.bones.findIndex((b) => /Neck$/.test(b.name)), get4 = (a, i) => [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)], of = (i) => { const w = get4(W, i); return get4(J, i).reduce((n, j, k) => n + (j === h || j === nk ? w[k] : 0), 0) > 0.5 * w.reduce((n, x) => n + x, 0); }, I = q.index.array, keep = [];
    for (let i = 0; i < I.length; i += 3) if (!(of(I[i]) || of(I[i + 1]) || of(I[i + 2]))) keep.push(I[i], I[i + 1], I[i + 2]); q.setIndex(keep); m.geometry = q; m.skeleton.headAt = m.skeleton.boneInverses[h]; gorgon.bind = m.skeleton.boneInverses[h];
  }
  /* Her snakes writhe: what is far from the skull, but neither her face nor her neck. Her eyes shine by themselves (burn). */
  function living(p) {
    const g = gorgon; p.uniforms.uT = g.time; p.uniforms.uA = g.awe; p.uniforms.uB = g.burn;
    p.vertexShader = 'uniform float uT, uA; varying vec3 vSkin;\n' + p.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSkin = position; vec3 qd = position - vec3(0.0, 0.10, -0.02); float qr = length(qd / vec3(0.40, 0.50, 0.42)), qa = atan(qd.y, qd.x) * 2.0 + qd.z * 1.5; vec3 qs = normalize(cross(qd, vec3(0.1, 0.3, 1.0)));
      float qf = (1.0 - smoothstep(0.24, 0.34, abs(position.x))) * (1.0 - smoothstep(0.22, 0.34, position.y)) * smoothstep(-0.1, 0.05, position.z), qn = (1.0 - smoothstep(0.30, 0.42, abs(position.x))) * (1.0 - smoothstep(-0.50, -0.38, position.y)), qw = smoothstep(1.02, 1.55, qr) * (1.0 - max(qf, qn)) * smoothstep(-0.74, -0.60, position.y);
      transformed += qw * uA * 0.8 * (qs * sin(uT * 2.3 + qa - qr * 1.6) + normalize(qd) * 0.4 * sin(uT * 3.1 + qa * 1.7) + vec3(0.0, 0.0, 0.6) * sin(uT * 1.7 + qa * 2.3));`);
    p.fragmentShader = 'uniform float uB; varying vec3 vSkin;\n' + p.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float qe = length(vec2((abs(vSkin.x) - 0.165) / 0.052, (vSkin.y - 0.022) / 0.048)), qo = smoothstep(0.12, 0.40, diffuseColor.r - diffuseColor.b) * (1.0 - smoothstep(0.8, 1.0, qe)) * step(0.2, vSkin.z); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.5, 1.35, 1.0) * qo * uB; diffuseColor.rgb *= 1.0 - 0.7 * qo * (1.0 - uB);`);
  }
  const NECK = new THREE.Vector3(0, -0.64, -0.12), FEET = [0.225, 0.735];   // NECK: under her chin, in the measure of the sculpted head ; FEET: when each foot lands, in the walk
  function wear(mask) {
    const g = gorgon, hold = new THREE.Group(), on = new THREE.Group(); hold.matrixAutoUpdate = false; hold.matrix.copy(g.bind); g.head.add(hold); hold.add(on); on.position.set(0, MED.eyes - 0.022 * MED.s - 0.008, 0.04); on.scale.setScalar(MED.s); g.face = {};
    for (const n of ['calme', 'cri']) { const o = g.face[n] = textured(mask, n); o.traverse((m) => { if (m.isMesh) { m.material.envMap = null; m.material.roughness = 0.75; m.material.onBeforeCompile = living; } }); on.add(o); }
    g.glow = [-1, 1].map((x) => { const o = light(); o.material = o.material.clone(); o.material.color.set('#ff8a14'); o.material.fog = false; o.position.set(x * 0.165, 0.022, 0.44); on.add(o); return o; }); scream(false);
  }
  function scream(on) { const f = gorgon.face; f.calme.visible = !on; f.cri.visible = on; }
  function floating(dt) {
    const tall = upright(); ids().forEach((id, i) => {
      const o = pieces[id], u = i - 1, one = phase === 'intro' || phase === 'sheet'; let to = [u * 1.62, 0.18 + Math.sin(t * 1.1 + i * 2) * 0.05, 0], s = tall ? 0.95 : 1, on = !phase || phase === 'tale' && mood === 'gift' || one && id === at;
      if (one) { to = [0, Math.sin(t * 1.1) * 0.05, 0]; s = 1.75; }
      if (phase === 'fuse' && since < FUSE.pull) { const k = since / FUSE.pull, a = i / 3 * Math.PI * 2 + 11 * k * k * k, r = 1.25 * (1 - ease(clamp01((k - 0.45) / 0.55))); to = [Math.sin(a) * r, Math.cos(a) * r * 0.85, Math.sin(a * 2) * 0.1]; s = 1 - 0.45 * clamp01((k - 0.6) / 0.4); on = true; }
      const fast = phase === 'fuse' ? 1 - Math.exp(-dt * (4 + since * 5)) : 1 - Math.exp(-dt * 5); if (!o.visible) { o.position.set(...to); o.scale.setScalar(0.01); } o.visible = on || o.scale.x > 0.05; if (!o.visible) return; o.position.x += (to[0] - o.position.x) * fast; o.position.y += (to[1] - o.position.y) * fast; o.position.z += (to[2] - o.position.z) * fast; o.scale.setScalar(o.scale.x + ((on ? s : 0) - o.scale.x) * fast); o.body.rotation.set(one ? spin.x : 0, Math.sin(t * 0.7 + i) * 0.28 + (one ? spin.y : 0), 0);
      const h = phase === 'fuse' ? 0.35 + 0.6 * clamp01(since / FUSE.pull) : learnt(id) ? 0.55 + 0.1 * Math.sin(t * 2 + i) : id === nextOne() && !one ? 0.16 + 0.1 * Math.sin(t * 3) : 0; o.halo.material.opacity += (h - o.halo.material.opacity) * Math.min(1, dt * 4);
    });
    const k = phase === 'whole' ? 1 : phase === 'fuse' ? clamp01((since - FUSE.pull) / 0.7) : 0; aegis.visible = k > 0; halo.material.opacity = phase === 'fuse' && since < FUSE.pull ? 0.5 * clamp01(since / FUSE.pull - 0.4) : k * (0.62 + 0.08 * Math.sin(t * 1.7)); if (k) { const turn = phase === 'fuse' ? (1 - ease(clamp01((since - FUSE.pull) / 2.4))) * Math.PI * 4 : 0; aegis.scale.setScalar(ease(k) * (1 + 0.25 * Math.sin(Math.PI * k))); aegis.body.rotation.set(0.04 * Math.sin(t) + spin.x, turn + 0.3 * Math.sin(t * 0.8) + spin.y, 0); aegis.position.y = 0.04 * Math.sin(t * 1.2); }
  }
  function weaving() {
    weave.visible = at === 'tisser' && phase === 'play'; if (!weave.visible) return; const K = LESSONS.tisser;
    weave.snakes.forEach((g, i) => { const q = L.beads[i]; g.visible = !!q && !L.done; if (!g.visible) return; const o = LESSON_RULES.tisser.at(L, K, i) * WARP.h, tip = o + q.up * 0.02, far = WARP.rod + q.up * tip; g.a.visible = q.up < 0; g.b.visible = q.up > 0; g.rotation.z = q.up > 0 ? Math.PI : 0; g.position.set(thread(q.x, 0).x, tip, 0); g.scale.set(1.9, far / SNAKE, 1.9); });
    weave.ball.visible = !L.done; weave.ball.position.copy(thread(L.x, L.y)); const T = L.trail.concat([[L.x, L.y]]).filter((p, i, l) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]), key = L.row + ':' + T.length + ':' + L.x.toFixed(4) + L.y.toFixed(3); if (key === weave.key) return; weave.key = key; weave.wool.visible = T.length > 1; if (T.length < 2) return;
    weave.wool.geometry.dispose(); weave.wool.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(T.map(([x, y]) => thread(x, y))), Math.min(220, T.length * 3), 0.022, 8);
  }
  let words = null, lang = '';
  function dancing(dt) {
    night.visible = at === 'reflet' && phase === 'play'; rung = Math.max(0, rung - dt * 3.2); if (!night.visible) return; const K = LESSONS.danse, W = LESSON_RULES.danse;
    if (lang !== MFI18N.getLang() || !words) { lang = MFI18N.getLang(); words = { cri: shout(tr('Ouin !'), '#ffffff', '#b3261e'), bee: shout(tr('Bêê !'), '#fff3c4', '#3e6b2f') }; }
    for (const c of L.done ? [] : L.calls) if (!heardCalls.has(c) && !c.done && W.way(L, K, c) > 0) { heardCalls.add(c); Sound.quest(c.k === 'cri' ? 'bebe' : 'chevre', (f) => hush.set(c, f)); }
    for (const [c, f] of hush) if (c.done) { if (c.done === 'covered') f(); hush.delete(c); }   // the bronze covers the cry
    const l = L.done ? [] : L.calls.filter((c) => !c.done && W.way(L, K, c) > 0), wide = CRY.x1 - CRY.x0; night.calls.forEach((m, i) => { const c = l[i]; m.visible = !!c; if (!c) return; const u = W.way(L, K, c), y = Math.sin(L.t * 9 + c.at * 5) * 0.05 + (c.k === 'bee' ? -0.5 * (1 - clamp01(u * 2.6)) : 0.1 * (1 - clamp01(u * 2.6))); m.material.map = words[c.k]; const s = (0.62 + 0.2 * clamp01(u * 5)) * (u < 0.06 ? u / 0.06 : 1); m.scale.set(s * 1.25, s * 0.625, 1); m.position.set(CRY.x0 + wide * u, y, 0.75); });
    const now = l[0], crying = l.some((c) => c.k === 'cri' && W.way(L, K, c) < 0.16), bleat = l.some((c) => c.k === 'bee' && W.way(L, K, c) < 0.16); night.cry.visible = crying; night.calm.visible = !crying; night.cradle.rotation.z = Math.sin(t * 1.5) * 0.035; night.cradle.position.y = crying ? Math.sin(t * 40) * 0.012 : 0; night.goat.rotation.x = bleat ? -0.22 : 0;
    const good = now && Math.abs(now.at - L.t) <= K.near, on = !!good && now.k === 'cri'; night.ring.material.color.set(on ? '#fff6dc' : '#d9a441'); night.ring.scale.setScalar(on ? 1.06 : 1); night.shield.rotation.x = -0.35 * Math.sin(Math.PI * rung); night.shield.scale.setScalar(1.12 * (1 + 0.09 * rung)); night.wave.visible = rung > 0; night.wave.scale.setScalar(1 + 1.3 * (1 - rung)); night.wave.material.opacity = rung;
    prick += (L.heard - prick) * Math.min(1, dt * 7); const s = 1.05 + 0.1 * prick; night.ear.scale.setScalar(s); night.ear.position.x = CRY.x1 + 0.12 - 0.1 * prick; night.ear.rotation.z = 0.05 * Math.sin(t * 30) * Math.min(1, Math.abs(L.heard - prick) * 4);
  }
  /* The bronze. Nobody else moves in it but her ; what drifts is the shield, too heavy for the arm of the player (gx, gy), more and more. It never shakes. */
  function gazing(dt) {
    glass.visible = at === 'meduse' && phase === 'play'; quietly(glass.visible && !L.done); if (!glass.visible) { glass.slash.visible = false; return; } const K = LESSONS.meduse, u = L.gx - L.hx, v = L.gy - L.hy, out = Math.hypot(u, v) > 1, lim = (a) => Math.max(-0.34, Math.min(0.34, a)), alive = resumed && !lunge && !L.done, fear = clamp01(L.d), G = gorgon;
    if (lunge) { const was = lunge.t; lunge.t += dt; if (was < LUNGE.stone && lunge.t >= LUNGE.stone) Sound.quest('stone'); if (lunge.t >= LUNGE.all) { lunge = null; resumed = false; } }
    const to = lunge ? (lunge.t > LUNGE.stone ? 1 : 0) : resumed ? 0.5 * Math.min(1, L.out / K.grace) : 1; gone += (to - gone) * Math.min(1, dt * (lunge ? (to ? 6 : 25) : 10));
    const dead = L.out > 0.15, side = Math.max(-0.7, Math.min(0.7, u * 0.4)), loud = alive && !dead;   // dead: she is out of the ring, and nothing is heard any more until she leaps
    Sound.drone('grotte', loud ? 1 : 0, dead || lunge ? 0.12 : 1.2); for (const n of [1, 2, 3]) Sound.drone('viperes', loud ? clamp01((fear - 0.3 - 0.18 * n) / 0.16) : 0, dead || lunge ? 0.12 : 0.6, n);   // more and more of them
    if (loud) {   // her heart or his, one cannot tell ; and the snakes
      if ((beat.next -= dt) <= 0) { beat.next = 1.3 - 0.75 * fear; beat.k = 1; Sound.quest('coeur', null, 0.3 + 0.6 * fear); } if ((beat.hiss -= dt) <= 0) { beat.hiss = 3.2 + 3 * Math.random(); if (fear < 0.6) Sound.quest('ecailles', null, 0.3 + 0.5 * fear, side); }
      if (L.near && !beat.breath && G.z < NEAR + 0.12) { beat.breath = 1; Sound.quest('haleine', null, 1, side); }   // she has stopped: her breath, once
    } beat.k *= Math.exp(-dt * 6); beat.dark = Math.max(0, beat.dark - dt);
    const low = beat.dark > 0 && !lunge, fl = 0.84 + 0.10 * Math.sin(t * 11) * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 23), k = 1 - Math.exp(-dt * (low ? 9 : 2.2)); den.torch.userData.k += ((low ? 0.02 : 1) - den.torch.userData.k) * k; den.torch.intensity = (lunge ? 2.0 : 1.7) * fl * den.torch.userData.k; den.torch.position.set(...(lunge || !resumed ? [0.22, -0.42, -0.25] : [0.9, 0.75, 0.1])); den.sky.intensity = 0.2 + 0.65 * den.torch.userData.k;
    const U = glass.face.material.userData; glass.position.set(0, Math.sin(t * 1.4) * 0.012, 0); glass.rotation.set(lim(-L.hy * 0.10), lim(L.hx * 0.11), 0); glass.updateMatrixWorld(true);
    glass.ring.material.color.set(out ? '#ff4a2a' : '#ffe08a'); glass.ring.visible = !lunge && !L.done; glass.dot.visible = L.near && !L.done && !lunge; glass.dot.material.opacity = 0.6 + 0.4 * Math.sin(t * 6); U.uStone.value = gone; U.uDark.value = 0.35 + 0.40 * fear + 0.25 * beat.k * fear;
    if (L.done && !beat.cut) { beat.cut = 1; Sound.quest('taille'); } if (!L.done) beat.cut = 0; else beat.cut = Math.max(0.001, beat.cut - dt * 1.6); glass.slash.visible = L.done && beat.cut > 0.02; glass.slash.material.opacity = beat.cut;
    prowl(dt, loud ? side : null); G.time.value += dt * (1 + fear); const live = L.done ? 0.15 : 1; G.awe.value += ((0.05 + 0.055 * fear + (lunge ? 0.10 : 0)) * live - G.awe.value) * Math.min(1, dt * 3); const lit = L.done ? Math.max(0, 1 - (1 - beat.cut) * 2.5) : 1; G.burn.value = lit; for (const o of G.glow) { o.scale.setScalar(Math.max(0.055, G.z * 0.0125) / (MED.s * MED.k)); o.material.opacity = lit * (0.30 + 0.60 * clamp01(G.z / 8) + 0.10 * Math.sin(t * 5)); }
  }
  /* She walks straight at whoever looks at her, never faster, never slower, and stops at arm's length. Her head does not move: only what is under it walks. Her steps follow the ground she covers. */
  function prowl(dt, side) {
    const g = gorgon, to = FAR + (NEAR - FAR) * clamp01(L.d), full = (FAR - NEAR) * LESSONS.meduse.pace, v = L.done || lunge || !resumed ? 0 : L.near ? Math.max(0, Math.min(full, (g.z - NEAR) * 2)) : L.on ? full * Math.max(0.55, Math.min(1.35, 1 + (g.z - to) * 1.2)) : 0;
    if (lunge) { scream(true); g.go = 0; g.z = lunge.z + (LUNGE.at - lunge.z) * ease(clamp01(lunge.t / LUNGE.leap)); } else { scream(!resumed); if (!L.on && !L.near && resumed) { g.z = to; g.go = 0; } g.go += (v - g.go) * (1 - Math.exp(-dt * 6)); if (resumed) g.z = Math.max(NEAR, g.z - g.go * dt); }   // out of the ring she keeps on walking: the rule waits for her, and she waits for it a little after
    const was = g.walk.time / g.walk.getClip().duration; g.mix.update(dt * g.go / (MED.pace * MED.k)); const now = g.walk.time / g.walk.getClip().duration; if (side != null && g.go > 0.1 && FEET.some((f) => (was < f && now >= f) || (now < was && (f > was || f <= now)))) Sound.quest('pas', null, 0.12 + 0.88 * Math.pow(clamp01(1 - (g.z - NEAR) / (FAR - NEAR)), 1.6), side); g.open += ((L.near && !L.done || lunge ? 1 : 0) - g.open) * (1 - Math.exp(-dt * (lunge ? 14 : 0.9)));
    for (const o of g.arms) o.quaternion.slerp(g.low.get(o), 0.82).slerp(g.wide.get(o), 0.9 * ease(clamp01(g.open))); for (const o of g.spine) o.quaternion.slerp(g.low.get(o), 0.6);
    g.g.position.set(0, -1.35 + 0.08 * clamp01((g.z - 14) / 3), g.z); g.g.rotation.y = Math.PI; g.g.updateMatrixWorld(true); const near = clamp01((6 - g.z) / 4); turn.setFromEuler(tilt.set(0.13 - 0.06 * near, 0, 0.13 * near * Math.sin(t * 0.55), 'XYZ')); turn.premultiply(g.g.quaternion); g.head.parent.getWorldQuaternion(under).invert(); g.head.quaternion.copy(under.multiply(turn)); g.face.calme.parent.getWorldPosition(box); const q = lunge || !g.at ? 1 : 1 - Math.exp(-dt * 4); if (!g.at) g.at = V3(); g.at.lerp(box, q);   // she looks from under her brow ; close by, her head leans slowly to one side, then to the other
  }
  const turn = new THREE.Quaternion(), under = new THREE.Quaternion(), tilt = new THREE.Euler(); let lunge = null, quiet = false, light = null; const beat = { next: 0.6, k: 0, hiss: 2, dark: 0, cut: 0 };   // lunge: she has caught his eye, { t, z } ; beat: the heart, the snakes, the torch that dies, the blow
  function hushed(s) { Sound.drone('grotte', 0, s); for (const n of [1, 2, 3]) Sound.drone('viperes', 0, s, n); }
  function quietly(on) { if (on === quiet) return; quiet = on; Sound.still(on); if (on) { beat.next = 0.6; beat.hiss = 2; beat.dark = beat.breath = 0; } else { hushed(0.6); } }   // no music with her
  function caught() { lunge = { t: 0, z: gorgon.z }; beat.breath = 0; hand = null; Sound.quest('gorgones'); }
  /* The blow: straight across, at the height of her neck as the bronze shows it, and no wider than the bronze. It does not turn with the shield. */
  function cutAt() {
    box.copy(NECK); gorgon.face.calme.parent.localToWorld(box).applyMatrix4(eye.matrixWorldInverse).applyMatrix4(eye.projectionMatrix); const R = 0.45, y = Math.max(-0.8, Math.min(0.8, box.y)) * R; box.set(0, y, 0.24); glass.localToWorld(box); glass.slash.position.copy(box); glass.slash.scale.set(2 * Math.sqrt(R * R - y * y) * glass.scale.x * ease(clamp01((1 - beat.cut) * 8 + 0.2)), glass.scale.x * (0.3 + beat.cut), 1);
  }
  /* What the bronze shows: the den behind the player, seen from the shield. Turning the shield slides the whole place, and shifts the eye a little: what is near moves more than what is far. */
  function reflect() {
    if (!glass.visible) return; const k = RING / 0.445, u = L.gx - L.hx, v = L.gy - L.hy, far = 1 / (gorgon.at.z * Math.tan(eye.fov * Math.PI / 360)), lim = (a) => Math.max(-0.4, Math.min(0.4, a)), ex = lim(L.hx * 0.10), ey = lim(-L.hy * 0.07), high = gorgon.at.y - (lunge || !resumed ? 0.045 : 0.02), dx = gorgon.at.x; eye.position.set(ex, ey, 0); eye.updateMatrixWorld(true); eye.updateProjectionMatrix();
    eye.projectionMatrix.elements[8] += u * k + (ex - dx) * far; eye.projectionMatrix.elements[9] += (high - ey) * far - v * k; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(den, eye); renderer.setRenderTarget(old); if (glass.slash.visible) cutAt();
  }

  const DIR = 'assets/models/', get = (u) => new Promise((ok, no) => new THREE.GLTFLoader().load(DIR + u, ok, undefined, no));
  function load() {
    asked = true; Promise.all([Delphes3D.arms(), Delphes3D.finds(), get('olympe/decor/athena.glb'), get('olympe/creatures/meduse.glb'), Promise.all([get('olympe/decor/meduse_tete.glb'), get('olympe/decor/meduse_coupee.glb')]), get('olympe/decor/antre.glb'), Promise.all([get('olympe/creatures/hoplite_citoyen.glb'), get('olympe/creatures/myrmidon.glb')]), new Promise((ok, no) => new THREE.TextureLoader().load(HALL, ok, undefined, no))]).then((l) => build(...l)).catch((e) => { asked = false; MFReport.send('modele', 'athena', String(e && e.message || e)); if (MFUI.mode !== 'pronaia') return; MFUI.mode = 'defis'; toast(tr('Le temple d\'Athéna n\'a pas pu s\'ouvrir. Vérifiez votre connexion.')); MFUI.toastT = 4; });
  }

  /* --- The camera never turns: what must be seen fits in the part of the screen that the panel leaves free --- */
  function room() {
    if (free) return free; const W = window.innerWidth, H = window.innerHeight, p = pageEl && pageEl.querySelector('.mtp-panel'), r = p && p.getBoundingClientRect(), h = pageEl && pageEl.querySelector('.mfm-head').getBoundingClientRect();
    free = { x: 0, y: h ? h.bottom : 0, w: W, h: H, W: W, H: H }; if (r && r.width && r.width < W * 0.8) free.w = r.left; free.h = Math.max(120, (r && r.width >= W * 0.8 ? r.top : H) - free.y); return free;
  }
  const upright = () => { const R = room(); return R.w < R.h * 0.95; };
  function cover(a) { const m = back2.image, k = m.width / m.height / a; back2.repeat.set(k > 1 ? 1 / k : 1, k > 1 ? 1 : k); back2.offset.set((1 - back2.repeat.x) / 2, (1 - back2.repeat.y) / 2); back2.updateMatrix(); }
  function frame(dt) {
    const R = room(), [w, h] = SIZE[phase === 'play' ? at : phase === 'intro' || phase === 'sheet' ? 'whole' : phase || 'hall'], k = Math.tan(cam.fov * Math.PI / 360), want = [Math.max(h / (k * R.h / R.H), w / (k * R.w / R.H)), R.x + R.w / 2 - R.W / 2, R.y + R.h / 2 - R.H / 2], s = view ? 1 - Math.exp(-dt * 5) : 1; view = want.map((v, i) => (view ? view[i] + (v - view[i]) * s : v));
    cam.position.set(0, 0, view[0]); cam.far = view[0] + 20; cam.aspect = R.W / R.H; cam.setViewOffset(R.W, R.H, -view[1], -view[2], R.W, R.H); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const v = phase === 'play' ? (at === 'meduse' ? 0.62 + 0.26 * clamp01(L.d) : 0.52) : phase === 'fuse' ? 0.6 : 0.24; veil.material.opacity += (v - veil.material.opacity) * Math.min(1, dt * 3);
    const f = pageEl.querySelector('.mta-face'); if (f) { const d = Math.min(R.w * 0.62, R.h * 0.86); f.style.width = f.style.height = d.toFixed(0) + 'px'; f.style.left = (R.x + (R.w - d) / 2).toFixed(0) + 'px'; f.style.top = (R.y + (R.h - d) / 2).toFixed(0) + 'px'; }
    const cue = pageEl.querySelector('.mta-turn'); cue.style.transform = `translate(-50%, -100%) translate(${(R.x + R.w / 2).toFixed(0)}px, ${(R.y + R.h - 6).toFixed(0)}px)`; cue.classList.toggle('is-on', !!alone() && !spin.used);
    for (const b of pageEl.querySelectorAll('[data-spot]')) { box.set((ids().indexOf(b.dataset.spot) - 1) * 1.62, -0.2, 0).project(cam); b.style.transform = `translate(-50%, -50%) translate(${((box.x + 1) / 2 * R.W).toFixed(1)}px, ${((1 - box.y) / 2 * R.H).toFixed(1)}px)`; b.style.setProperty('--w', (1.5 / (2 * k * view[0]) * R.H).toFixed(0) + 'px'); }
  }
  function gauges() { if (phase !== 'play') return; const b = pageEl.querySelector('.mtp-bar b'); if (b) b.style.transform = `scaleX(${clamp01(L.d).toFixed(3)})`; const s = pageEl.querySelector('.mtp-hand'); if (s) s.setAttribute('aria-valuenow', Math.round(at === 'tisser' ? L.x * 100 : (L.gx - L.hx) * 100)); }
  /* Her story, and the pieces made one: scenes that go on by themselves. */
  function scenes(dt) {
    since += dt; if (phase === 'tale' && HASTE[mood] && since >= HASTE[mood]) feel({ read: 'cross', cross: 'huh', huh: 'scold', scold: 'back', back: 'gift' }[mood]);
    if (phase !== 'fuse') return; const f = pageEl.querySelector('.mta-flash'); if (since >= FUSE.pull && !lit) { lit = true; MFQuests.mark(QUEST, 'fused'); Sound.quest('fused'); } f.style.opacity = lit ? Math.max(0, 1 - (since - FUSE.pull) / 1.3).toFixed(3) : 0; if (since >= FUSE.all) { phase = 'whole'; f.style.opacity = 0; Sound.quest('won'); }
  }
  /* Every image. on: this page is shown. dt: s since the last one. */
  function draw(on, dt) {
    if (!on) { if (was) { was = false; quietly(false); lunge = null; pageEl = null; at = phase = ''; L = null; hand = null; } return; }
    if (!was) { was = true; view = null; if (ready) { hall(); render(); } hctx.clearRect(0, 0, hctx.canvas.width, hctx.canvas.height); if (!ready && !asked) load(); }
    if (!ready || !pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt; if (window.innerWidth !== (free && free.W) || window.innerHeight !== free.H) free = null;
    if (hand && !led()) hand = null; typed(dt); scenes(dt);
    if (L && phase === 'play' && resumed && !lunge) { if (!L.done) stepLesson(L, dt); if (L.done) { if (L.rest == null) { L.rest = at === 'meduse' ? 1.9 : 1.3; hand = null; } else if ((L.rest -= dt) <= 0) finish(); } const n = L.word ? L.word.n : 0; if (n !== (L.told || 0)) { L.told = n; heard(L.word.k); } }
    if (sig() !== shown) render(); frame(dt); spinning(dt); floating(dt); weaving(); dancing(dt); gazing(dt); gauges(); reflect(); cover(window.innerWidth / window.innerHeight); renderer.render(S, cam);
  }
  /* The way in: every piece found, and the first lesson of Delphi learnt. */
  const risen = () => MFQuests.isOpen(QUEST) && ids().every((id) => MFQuests.has(QUEST, id)) && MFQuests.got(QUEST, QUESTS[QUEST].pieces[0]);
  return { page: page, painted: painted, act: act, back: back, draw: draw, risen: risen, NAME: NAME, BRINGS: BRINGS, state: () => ({ at: at, phase: phase, mood: mood, L: L, ready: ready, resumed: resumed, since: since }) };
})();
