/* =====================================================================
 * Myths Fight 3D — delphes3d.js
 * The sanctuary of Delphi (docs/20 « Le sanctuaire de Delphes »): the place where the quests of Olympus are learnt, outside of any match. Same shape as the temple of Heliopolis (js3d/temple3d.js), whose page it shares (assets/ui/menus/temple.css).
 * Here, « L'Égide d'Athéna », against Zeus: a trainee gathers its three pieces while the god looks elsewhere (« La fausse ronde », js3d/ronde3d.js), and each one opens a lesson of Athena: to weave, to turn a shield, to look at Medusa without dying of it. The first one, to watch for the bolt, needs none.
 * Rules of the lessons: js/lessons-olympe.js ; numbers: LESSONS ; what they bring: FEATS.renvoi (js/data.js). Models: assets/models/sources/decor/delphes.py.
 * ===================================================================== */
const Delphes3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), V3 = (x, y, z) => new THREE.Vector3(x, y, z), QUEST = 'egide', SKY = 'olympe', RAD = Math.PI / 180, clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ids = () => QUESTS[QUEST].pieces.map((g) => g.id), learnt = (id) => MFQuests.got(QUEST, QUESTS[QUEST].pieces.find((g) => g.id === id)), nextOne = () => ids().find((id) => !learnt(id)) || '', open = (id) => { const l = ids(), i = l.indexOf(id); return (i === 0 || i > 0 && learnt(l[i - 1])) && MFQuests.has(QUEST, id); }, home = () => QUESTS[QUEST].finds.filter((id) => MFQuests.has(QUEST, id));   // home: the pieces of the Aegis already brought back

  /* --- Words --- */
  const NAME = { ronde: () => tr('La fausse ronde'), guetter: () => tr('Guetter'), tisser: () => tr('Tisser'), reflet: () => tr('Le reflet'), meduse: () => tr('Méduse') };
  const INTRO = {
    ronde: () => tr('Ce garde débute, et il est un peu maladroit. Touchez une cachette : il y court sur la pointe des pieds. S\'il porte un morceau, il l\'y lance. Quand mon père remue, faites-lui tout jeter et reprendre sa ronde, avant d\'être pris sur le fait.'),
    guetter: () => tr('Avant de tomber, la foudre choisit son nuage. Sa lueur y grandit sans jamais faiblir. Les autres nuages ne font que trembler. Touchez le bon avant l\'éclair.'),
    tisser: () => tr('C\'est moi qui ai donné le métier à tisser aux femmes d\'Athènes. Faites glisser la laine entre les fils. La pointe de chaque perle montre de quel côté passer.'),
    reflet: () => tr('La lumière repart du bouclier comme elle est venue, de l\'autre côté. Faites-le tourner, et gardez le soleil sur le trépied.'),
    meduse: () => tr('Qui la regarde devient pierre. Persée n\'a regardé que son reflet, dans le bronze. Le stagiaire recule vers elle : gardez-la au milieu du bouclier, et quand elle est toute proche, relâchez pour frapper.'),
  };
  const PLAY = {
    guetter: () => tr('Cherchez la lueur qui ne faiblit jamais.'), tisser: () => tr('Passez du côté que montre la pointe de chaque perle.'), reflet: () => tr('Tournez le bouclier, et tenez la lumière sur le trépied.'), meduse: () => tr('Faites glisser son reflet vers le milieu.'),
  };
  const WORD = {
    guetter: { good: () => tr('Oui, c\'était celui-là.'), wrong: () => tr('Non. Cette lueur allait mourir. Celle de la foudre ne fait que grandir.'), late: () => tr('Trop tard, elle est tombée. N\'attendez pas l\'éclair.') },
    tisser: { snag: (w) => (w.up > 0 ? tr('La laine s\'est prise. Cette pointe montre le haut : passez au-dessus.') : tr('La laine s\'est prise. Cette pointe montre le bas : passez au-dessous.')), row: () => (L.row >= 2 ? tr('Un rang de plus. Attention, le vent balance les fils.') : tr('Un rang de plus. Le motif change.')) },
    reflet: { lit: () => (LESSONS.reflet.rounds[L.round].cloud ? tr('Des nuages passent. La lumière revient toujours : gardez votre angle.') : LESSONS.reflet.rounds[L.round].drift ? tr('Le soleil bouge, maintenant. Suivez-le.') : tr('Un autre trépied, un autre angle.')) },
    meduse: { stone: () => tr('Il l\'a perdue de vue, et il s\'est retourné. Le voilà de pierre. Reprenons d\'un peu plus loin.'), mark: () => tr('Bien. Continuez, elle bouge davantage.'), near: () => tr('Elle est à portée. Quand elle est au milieu, relâchez.'), missed: () => tr('Trop loin du milieu. Ramenez-la, puis relâchez.') },
  };
  const BRINGS = {
    ronde: () => tr('Les trois morceaux de l\'Égide sont à l\'abri dans mon temple. Chacun ouvre sa leçon.'),
    guetter: () => tr('Vous verrez où la foudre va tomber, sept secondes avant.'), tisser: () => tr('L\'Égide remplace le bouclier de bronze. Son porteur survit à la foudre, et sa main ne tremble plus.'),
    reflet: () => tr('Le trajet de l\'éclair renvoyé sera dessiné.'), meduse: () => tr('L\'Égide renverra la foudre de n\'importe où sur la route, et l\'éclair pétrifiera ceux qu\'il survole.'),
  };
  /* What is known, then what the game invents. Sources: docs/20. */
  const SHEET = {
    ronde: [() => tr('L\'Iliade décrit l\'Égide avec ses franges et la tête de la Gorgone. Un auteur tardif raconte que Zeus la tailla dans la peau de la chèvre Amalthée, qui l\'avait nourri. Dans l\'Iliade aussi, Héra détourne l\'attention de Zeus, puis il s\'endort. Et l\'aigle est bien son oiseau.'), () => tr('Tout le reste. Athéna n\'a jamais caché l\'Égide en morceaux, et aucun texte ne parle d\'un stagiaire à Delphes.')],
    guetter: [() => tr('À Athènes, des prêtres guettaient l\'éclair depuis l\'autel de Zeus Astrapaios, « qui lance l\'éclair ». Trois jours et trois nuits par mois, pendant trois mois. S\'ils le voyaient du côté d\'un lieu nommé Harma, la cité envoyait un sacrifice à Delphes. C\'est Strabon qui le raconte.'), () => tr('La lueur qui grandit dans un seul nuage. Et ce guet se faisait à Athènes, pas à Delphes.')],
    tisser: [() => tr('Selon l\'Iliade, cent franges d\'or bien tressées pendent à l\'Égide. Hérodote y voyait le souvenir de lanières de cuir, sur les vêtements des femmes de Libye. Sur les métiers grecs, des poids de terre cuite tendaient les fils.'), () => tr('Les perles, et l\'idée de tisser l\'Égide. Les auteurs ne sont pas d\'accord sur qui l\'a faite : Héphaïstos, Zeus ou une déesse.')],
    reflet: [() => tr('Dans l\'Iliade, même la foudre de Zeus ne vient pas à bout de l\'Égide. Et quand les Perses marchèrent sur Delphes, Hérodote raconte que la foudre tomba sur eux, près du temple d\'Athéna.'), () => tr('Renvoyer la foudre : aucun texte ancien ne le dit. L\'Égide y résiste, c\'est tout. Un bouclier de bronze bombé ne ferait pas non plus un aussi bon miroir.')],
    meduse: [() => tr('Persée regardait Méduse dans un bouclier de bronze, et Athéna guidait sa main. La déesse plaça ensuite la tête au milieu de son bouclier. C\'est un livre attribué à Apollodore qui le dit.'), () => tr('Le stagiaire, qui n\'est pas Persée. Et cette histoire se passe au bord de l\'Océan, loin de Delphes.')],
  };
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = {
    guetter: line('M6 13a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.500 4.500 0 0 1 1 9M13 9l-4 6h5l-3 6'), tisser: line('M4 3h16M6 3v18M10 3v18M14 3v18M18 3v18M3 10c3-3 4 3 7 0s4 3 7 0 3 0 4 0'), reflet: line('M3 4l8 11 10-8M17 6l4 1-1 4M5 18c4-4 10-4 14 0'), meduse: line('M12 8a5 5 0 1 0 .1 0zM8 10C4 10 5 6 3 5M10 8c-2-2 0-4-2-6M14 8c2-2 0-4 2-6M16 10c4 0 3-4 5-5M10 12.500v.5M14 12.500v.5M10.500 16h3'),
    lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3), glisser: line('M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16', 2.4), lancer: line('M4 19C5 7 15 4 20 13M20 7v6h-6', 2.4),
  };

  /* --- State --- */
  let at = '', phase = '', L = null, resumed = true, pageEl = null, was = false, shown = '', result = 0;   // at: the lesson one is in, '' in the sanctuary ; phase: intro, play, sheet ; result: s the end of a lesson stays in sight before its sheet
  const led = () => typeof MFUI !== 'undefined' && MFUI.mode === 'delphes' && phase === 'play' && resumed && L && !L.done && at !== 'guetter' && at !== 'ronde', rounds = () => typeof MFUI !== 'undefined' && MFUI.mode === 'delphes' && at === 'ronde' && phase === 'play' && L && !L.done;
  function go(id) { if (id !== 'ronde' && !open(id)) return false; leave(); at = id; phase = 'intro'; L = null; resumed = true; if (id === 'ronde') { goal = id; her.to = null; her.g.scale.setScalar(Ronde3D.BIG * (upright() ? 1.25 : 1)); return true; } walk(SPOT[id].stand); goal = id; if (id === 'tisser') { L = startLesson(id, rng); L.idle = true; } return true; }
  /* Back from the terraces above: the walk home is not shown. */
  function leave() { if (at !== 'ronde') return; Ronde3D.reset(); her.g.scale.setScalar(1); her.g.position.set(HOME[0], 0, HOME[1]); her.g.rotation.y = 0; for (const [m, c] of her.cloth) m.color.copy(c); }
  function court() { leave(); at = phase = ''; L = null; resumed = true; hand = null; walk(HOME); goal = 'cour'; }
  const rng = () => Math.random();
  const whole = () => home().length >= QUESTS[QUEST].finds.length;   // the Aegis is found: the round can be played again, for the fun of it, with its three pieces hidden anew
  function begin() { L = startLesson(at, rng); phase = 'play'; resumed = true; if (at === 'ronde') { LESSON_RULES.ronde.spread(L, LESSONS.ronde, whole() ? [] : home()); Ronde3D.reset(); her.g.position.set(...LESSON_RULES.ronde.spot(L, LESSONS.ronde)); } }
  /* Alpha: a click on the words of the teacher (QuickQuests, js/quests.js). */
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (!L) begin(); resumed = true; endLesson(L); hand = null; if (at === 'ronde') for (const id of QUESTS[QUEST].finds) MFQuests.find(QUEST, id); finish(); }
  function finish() { phase = 'sheet'; if (at === 'ronde') { Sound.quest('won'); return; } const first = MFQuests.learn(QUEST, at); Sound.quest(first ? 'won' : 'open'); }

  /* --- The page --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  function spots() {
    if (!at) return btn('go:ronde', `<i>${svg(whole() ? ICON.done : Ronde3D.ICON.ronde)}</i><b>${esc(NAME.ronde())}</b>`, 'mtp-place ' + (whole() ? 'is-done' : 'is-next'), ' data-spot="ronde"') + ids().map((id, i) => { const ok = learnt(id), can = open(id), why = can ? '' : i && !learnt(ids()[i - 1]) ? fill(tr('Après « {0} »'), NAME[ids()[i - 1]]()) : fill(tr('Il manque {0}'), Ronde3D.PIECE[id]());
      return btn('go:' + id, `<i>${svg(ICON[ok ? 'done' : can ? id : 'lock'])}</i><b>${esc(NAME[id]())}</b>${why ? `<small>${esc(why)}</small>` : ''}`, 'mtp-place' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="${id}"${can ? '' : ' disabled'}`); }).join('');
    if (at === 'ronde' && phase === 'play' && !L.done) return Ronde3D.places().map((h) => { const k = h === 'athena' ? 'home' : Ronde3D.known(L, h), name = Ronde3D.PLACE[h]() + (k === 'none' ? ', ' + tr('rien') : Ronde3D.PIECE[k] ? ', ' + Ronde3D.PIECE[k]() : ''); return btn('hide:' + h, `<i>${svg(Ronde3D.ICON[k || 'ask'])}</i>`, 'mtp-hide' + (k ? ' is-' + (Ronde3D.PIECE[k] ? 'piece' : k) : '') + (L.goal === h ? ' is-goal' : '') + (h === 'athena' && L.hold ? ' is-called' : ''), ` data-spot="h-${h}" aria-label="${esc(name)}" title="${esc(name)}"`); }).join('');
    if (at === 'guetter' && phase === 'play') return Array.from({ length: LESSONS.guetter.clouds }, (_, i) => btn('point:' + i, '', 'mtp-cloud', ` data-spot="c${i}" aria-label="${esc(fill(tr('Nuage {0}'), i + 1))}"`)).join('');
    return '';
  }
  const tie = (t) => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');   // French punctuation never starts a line
  const slider = (text) => `<div class="mtp-hand" role="slider" tabindex="0" aria-label="${esc(text)}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">${svg(ICON.glisser)}<span>${esc(text)}</span></div>`;
  function board() {
    const K = LESSONS[at];
    if (at === 'ronde') { const next = nextOne(), eyes = fill(tr('Méfiance de Zeus : {0} sur {1}'), L.eyes, K.eyes); return `<div class="mtp-watch"><div class="mtp-found">${K.pieces.map((p) => `<i class="${L.got.indexOf(p) >= 0 ? 'is-on' : L.hold === p ? 'is-held' : ''}" title="${esc(Ronde3D.PIECE[p]())}">${svg(Ronde3D.ICON[p])}</i>`).join('')}</div><div class="mtp-eyes" role="img" aria-label="${esc(eyes)}" title="${esc(eyes)}">${Array.from({ length: K.eyes }, (_, i) => `<i${i < L.eyes ? ' class="is-on"' : ''}>${svg(Ronde3D.ICON.eye)}</i>`).join('')}</div></div>` + `<div class="mtp-cast${L.hold ? '' : ' is-off'}">${svg(ICON.lancer)}<span>${esc(tr('Touchez une cachette pour lancer'))}</span></div>` + btn('round', svg(Ronde3D.ICON.ronde) + `<span>${esc(tr('À ta ronde !'))}</span>`, 'mfm-play mtp-round' + (L.god === 'warn' ? ' is-urgent' : ''), L.body === 'round' || L.body === 'stun' || L.body === 'scare' ? ' disabled' : '') + (L.word && L.word.k === 'home' && next && open(next) && next !== 'guetter' ? btn('go:' + next, esc(fill(tr('Leçon : {0}'), NAME[next]())), 'mtp-later') : ''); }
    if (at === 'guetter') return pips(L.good, K.rounds.length);
    if (at === 'tisser') return pips(L.row, K.rows.length) + slider(tr('Glissez pour passer la laine'));
    if (at === 'reflet') return pips(L.round, K.rounds.length) + '<div class="mtp-bar is-ember"><b></b></div>' + slider(tr('Glissez autour du bouclier'));
    return '<div class="mtp-bar"><b></b></div>' + (L.near ? '' : slider(tr('Glissez pour la ramener au milieu')));
  }
  function trialButton() { const l = trialsOf(SKY), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen(SKY, i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="${SKY}.${i}">${esc(tr('Défier Zeus'))}</button>` : ''; }
  const says = () => { if (at === 'ronde') return Ronde3D.says(L); const w = L.word, s = w && WORD[at][w.k]; return s ? s(w) : PLAY[at](); };
  function panel() {
    const n = MFQuests.count(QUEST), all = ids().length, head = (t) => `<header><img src="assets/ui/menus/athena.jpg" alt="" draggable="false"><div><small>${esc(tr('Athéna'))}</small><h2>${esc(t)}</h2></div></header>`, say = (t, id) => QuickQuests.say(esc(tie(t)), id);
    if (!at) return head(n ? fill(tr('{0} leçons sur {1}'), n, all) : tr('Bienvenue')) + say(n === 0 && !home().length ? tr('J\'ai caché mon bouclier ici, à Delphes, en trois morceaux. Mon père surveille d\'en haut. Pour les récupérer, on m\'a envoyé un garde : le stagiaire.') : n < all ? (open(nextOne()) ? fill(n ? tr('Vous apprenez vite. Prochaine leçon : « {0} ».') : tr('Première leçon : « {0} ».'), NAME[nextOne()]()) : fill(tr('Pour la leçon suivante, il manque {0}. Le stagiaire attend vos ordres.'), Ronde3D.PIECE[nextOne()]())) : tr('L\'Égide est complète, et vous savez la tenir. Allez rendre sa foudre à mon père.'), n < all ? 'go:' + (open(nextOne()) ? nextOne() : 'ronde') : '') + (n === all ? trialButton() : '');
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at](), 'quick') + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(at === 'ronde' ? tr('L\'Égide retrouvée') : tr('Leçon apprise')) + QuickQuests.sheet() + `${at === 'ronde' ? '' : `<h3>${esc(tr('Face à Zeus'))}</h3>`}<p>${esc(BRINGS[at]() + (at === 'ronde' ? '' : ' ' + fill(tr('Et {0} or de plus au départ.'), FEATS.renvoi.gold)))}</p><h3>${esc(tr('Ce que l\'on sait'))}</h3><p>${esc(SHEET[at][0]())}</p><h3>${esc(tr('Ce que le jeu invente'))}</h3><p>${esc(SHEET[at][1]())}</p></div>` + main('court', tr('Retour au sanctuaire'));
    if (!resumed) return head(NAME[at]()) + say(says(), 'quick') + main('again', tr('Recommencer'));
    return head(NAME[at]()) + say(says(), 'quick') + (L.done ? '' : board());
  }
  const sig = () => [at, phase, resumed, MFI18N.getLang(), MFQuests.count(QUEST), L ? [L.word && L.word.n, L.good, L.row, at === 'reflet' && L.round, L.near, L.done, at === 'ronde' && [L.god, L.body, L.hold, L.goal, L.eyes, Object.keys(L.seen).join('.'), Object.keys(L.items).join('.')].join()].join() : ''].join('|');
  function render() {
    if (!pageEl) return; shown = sig(); const f = document.activeElement, id = f && pageEl.contains(f) ? f.dataset.id || f.className : '', where = at + phase, hold = pageEl.querySelector('.mtp-spots'), s = spots();
    pageEl.querySelector('.mtp-panel').innerHTML = panel(); if (hold.dataset.s !== s) { hold.dataset.s = ''; hold.innerHTML = s; hold.dataset.s = s; } pageEl.dataset.at = at || 'cour'; pageEl.dataset.phase = phase;
    if (id) { const b = [...pageEl.querySelectorAll('[data-act], .mtp-hand')].find((e) => (e.dataset.id || e.className) === id && !e.disabled) || (where !== render.last && pageEl.querySelector('.mtp-hand, .mtp-cloud, .mtp-panel .mfm-play')); if (b) b.focus({ preventScroll: true }); }
    render.last = where; free = null;
  }
  const page = () => `<div class="mtp is-delphes" data-at="cour"><div class="mtp-cover"><img src="assets/ui/menus/bg-olympe.jpg" alt="" draggable="false"></div><div class="mtp-spots"></div><p class="mtp-cry" aria-hidden="true"></p><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Delphes'))}</h1></header><section class="mtp-panel"></section></div>`;
  function painted(stage) { pageEl = stage.querySelector('.mtp'); if (ready) pageEl.classList.add('is-ready'); render(); }
  function act(cmd) {
    if (!ready) return; const [name, id] = cmd.split(':');
    if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { begin(); Sound.select(); } else if (name === 'court') { court(); Sound.select(); } else if (name === 'quick') quick(); else if (name === 'again') { resumed = true; Sound.select(); }
    else if (phase === 'play' && resumed) actLesson(L, name, id);
    render();
  }
  function back() { Sound.select(); if (at) { court(); render(); } else MFUI.mode = 'defis'; }
  /* What the rules have just said, heard and shown. */
  function heard(k) {
    if (at === 'ronde') { if (k === 'home') { MFQuests.find(QUEST, L.word.piece); Sound.quest('give'); } else if (k === 'missed') Sound.quest('jugement'); else if (k === 'caught' || k === 'bolt') Sound.thunder(); else if (k === 'landed') Sound.quest('plant'); else if (k === 'found') Sound.quest('open'); else if (k === 'full' || k === 'nothing' || k === 'armed' || k === 'feet' || k === 'air') Sound.error(); return; }
    if (k === 'good' || k === 'late' || k === 'wrong') strike(L.hit); if (k === 'good' || k === 'row' || k === 'lit' || k === 'mark') Sound.quest('give'); else if (k === 'near') Sound.quest('open'); else if (k === 'stone') Sound.quest('stone'); else Sound.error();
    if (k === 'snag') { hand = null; } if (k === 'stone') { hand = null; resumed = false; stone = 1; }
  }

  /* --- The hand of the player, anywhere on the page: the wool, the shield, the reflection --- */
  let hand = null, held = null, calm = 0;
  window.addEventListener('click', (e) => { if (e.timeStamp < calm && e.detail) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // the lesson may end under the finger: lifting it presses nothing
  const flat = (v) => { const p = v.project(cam); return [(p.x + 1) / 2 * window.innerWidth, (1 - p.y) / 2 * window.innerHeight]; };
  function lead(x, y) { actLesson(L, 'lead', at === 'reflet' ? '' + x : x + ',' + y); }
  /* The round: with a piece in his arms, the place under the mouse, or under the keyboard, is where he would throw it. */
  function aiming() {
    const b = rounds() && L.hold && L.god !== 'look' && pageEl.querySelector(window.matchMedia('(hover: hover)').matches ? '.mtp-hide:hover, .mtp-hide:focus-visible' : '.mtp-hide:focus-visible'), id = b ? b.dataset.spot.slice(2) : ''; Ronde3D.aim(id !== 'athena' && id && LESSON_RULES.ronde.odds(L, LESSONS.ronde, id) > 0 ? id : '');
  }
  window.addEventListener('pointerdown', (e) => {
    if (hand || e.button > 0 || !e.target.closest || e.target.closest('.mfm-head, [data-act]') || !led()) return; held = e.pointerId; hand = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (at === 'tisser') { const a = flat(wool(0, 0)), b = flat(wool(1, 1)); Object.assign(hand, { w: b[0] - a[0], h: a[1] - b[1], bx: L.x, by: L.y }); } else if (at === 'meduse') { const a = flat(mirrorAt(0, 0)), b = flat(mirrorAt(1, 0)); Object.assign(hand, { w: Math.max(30, Math.hypot(b[0] - a[0], b[1] - a[1])), bx: L.tx, by: L.ty }); } else turnTo(e);
  });
  function turnTo(e) { const [x, y] = flat(V3(...SHIELD)), dx = e.clientX - x, dy = y - e.clientY; if (Math.hypot(dx, dy) > 14) lead(Math.max(-60, Math.min(90, Math.atan2(dx, dy) / RAD))); }
  window.addEventListener('pointermove', (e) => {
    if (!hand || hand.id !== e.pointerId || !led()) return; if (at === 'reflet') { turnTo(e); return; } const dx = (e.clientX - hand.x) / hand.w;
    if (at === 'meduse') { lead(hand.bx - dx, hand.by + (e.clientY - hand.y) / hand.w); return; }
    let x = hand.bx + dx; if (x < L.x) { hand.bx = L.x; hand.x = e.clientX; x = L.x; } let y = hand.by - (e.clientY - hand.y) / hand.h; if (Math.abs(y) > 1) { y = hand.by = Math.sign(y); hand.y = e.clientY; } lead(x, y);
  });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (held === e.pointerId) { held = null; calm = e.timeStamp + 350; } if (!hand || hand.id !== e.pointerId) return; hand = null; if (n === 'pointerup' && at === 'meduse' && led()) actLesson(L, 'strike'); if (at === 'tisser' && led()) lead(L.x, L.y); });
  window.addEventListener('blur', () => { hand = null; keys = {}; }); window.addEventListener('contextmenu', (e) => { if (hand) e.preventDefault(); });
  let keys = {};   // on a keyboard: the arrows lead, the space bar strikes
  window.addEventListener('keydown', (e) => { if (e.key === ' ' && at === 'ronde' && phase === 'play' && L && !L.done && MFUI.mode === 'delphes') { e.preventDefault(); if (!e.repeat) act('round'); return; } if (!led()) return; if (/^Arrow/.test(e.key)) keys[e.key] = 1; else if (e.key === ' ' && at === 'meduse') actLesson(L, 'strike'); else return; e.preventDefault(); }); window.addEventListener('keyup', (e) => { delete keys[e.key]; });
  function typed(dt) {
    const x = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0), y = (keys.ArrowUp || 0) - (keys.ArrowDown || 0); if (!x && !y || !led()) return;
    if (at === 'reflet') lead(L.aim + (x - y) * 45 * dt); else if (at === 'tisser') lead(L.x + Math.max(0, x) * 0.05, L.y + y * 1.6 * dt * 3); else lead(L.tx - x * 2.6 * dt, L.ty - y * 2.6 * dt);
  }

  /* --- The place. A person is 1.1 high. --- */
  const HOME = [0.1, 4.4], LOOM = [-5.1, 1.2], EASEL = [-3.1, 4.5], SHIELD = [-3, 1.15, 4.6], TALL = 0.56, ROW = { z0: 2.6, z1: 6.2, x: 0.55 }, LAIR = [0.5, 8.3];
  /* Where the light must go: at LESSONS.reflet.rounds[].way degrees, on a column or a base. [way, model, height it stands at, height of the model] */
  const PRIZE = [[82, 'socle', 0.8, 0.7], [60, 'votif', 0, 2.24], [74, 'votif', 0, 2.24], [52, 'votif', 0, 2.24]].map(([way, model, y, h]) => { const up = y + h + 0.74, d = (up - SHIELD[1]) / Math.cos(way * RAD); return { way: way, model: model, y: y, top: y + h, x: SHIELD[0] + d * Math.sin(way * RAD), up: up, d: d }; });
  /* c: middle of what must be seen ; w, h: half sizes across and up the picture ; from: where the camera looks from ; tall: on a screen held upright ; near: how far in front of the middle things begin to be drawn. */
  const SPOT = {
    cour: { c: [-1.4, 1.3, 0], w: 11.6, h: 6.6, from: [-0.42, 0.72, 1], tall: { c: [-3.7, 1.3, 1.2], w: 9.4, h: 9, from: [-0.24, 1.05, 1] } },
    ronde: { c: [0.1, 4.5, -2.4], w: 13.2, h: 8.9, from: [-0.08, 0.54, 1], tall: { c: [0.9, 3.6, -2], w: 13, h: 10, from: [-0.05, 0.72, 1] }, label: [-0.1, 2.7, -1.6] },
    guetter: { c: [-46, 8.6, -2], w: 12, h: 8, from: [36, -5.6, 7.5], near: 34.5, tall: { w: 7.4, h: 10, from: [36, -5.6, 7.5], near: 34.5 }, stand: [-12.1, 5.3], face: [-46, -2], label: [-11.4, 2.2, 5] },
    tisser: { c: [LOOM[0], 1.12, LOOM[1] + 0.3], w: 1.35, h: 1.08, from: [0.05, 0.1, 1], near: 1.6, stand: [LOOM[0] - 1.65, LOOM[1] + 0.7], face: [LOOM[0], LOOM[1]], label: [LOOM[0], 2.55, LOOM[1]] },
    reflet: { c: [0.7, 2.0, SHIELD[2]], w: 5.4, h: 2.5, from: [0.02, 0.14, 1], tall: { c: [0.9, 2.2, SHIELD[2]], w: 4.9, h: 3, from: [0.02, 0.2, 1] }, stand: [SHIELD[0] - 0.62, SHIELD[2] - 0.35], face: [6, 4.4], label: [EASEL[0], 1.95, EASEL[1]] },
    meduse: { w: 1.05, h: 0.98, from: [0.2, 0.16, 1], near: 1.9, stand: [ROW.x - 0.42, ROW.z0], face: [ROW.x - 0.42, -9], label: [1.7, 1.5, 6.2] },
  };
  let S = null, cam = null, sun = null, sky = null, ready = false, asked = false, free = null, her = null, view = null, goal = 'cour', t = 0, clouds = [], bolt = null, flash = 0, storm = 0, shade = 0;
  let near = [], shield = null, easel = null, loomKit = null, beams = null, prizes = null, glass = null, gorgon = null, target = null, eye = null, stone = 0, hits = [];
  const box = V3(), LOOK = V3();
  function build(place, arms, plants, man, medusa, round, bird, he, she) {
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.5, 260); sky = new THREE.HemisphereLight('#dbe8fb', '#8a7a58', 0.6); sun = new THREE.DirectionalLight('#ffe9c4', 0.85); sun.castShadow = true; sun.position.set(-15, 26, 20);
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 1; c.far = 80; S.add(sky, sun, sun.target); S.background = new THREE.Color('#b9d8ec'); S.fog = new THREE.Fog('#b9d8ec', 45, 190);
    const take = Temple3D.take, put = (lib, name, x, y, z, o) => { const m = take(lib, name), k = Object.assign({ r: 0, s: 1 }, o), g = new THREE.Group(); g.add(m); g.position.set(x, y, z); g.rotation.y = k.r; g.scale.setScalar(k.s); (k.in || S).add(g); return g; };
    const far = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshLambertMaterial({ color: '#8d9a63' })); far.rotation.x = -Math.PI / 2; far.position.y = -15.2; S.add(far);
    put(place, 'pente', 0, 0, 0); near = [put(place, 'terrasses', 0, 0, 0), put(place, 'athena', -9.7, 0, 1.7)]; put(place, 'apollon', -4.7, 1.6, -8.4); put(place, 'salle', 7.6, 1.6, -9.6); put(place, 'tresor', 8.8, 0.8, 1.4); put(place, 'omphalos', 0.6, 1.6, -5.4); put(place, 'autel', 3.4, 1.6, -5.2); put(place, 'crete', -62, -14.8, -46, { r: 0.9, s: 1.15 });
    put(place, 'trepied', -7.6, 0, -0.6, { s: 1.1 }); put(place, 'trepied', 2.1, 1.6, -7); put(place, 'trepied', 5.8, 0.8, 4.9);
    put(place, 'metier', LOOM[0], 0, LOOM[1]); easel = put(place, 'chevalet', EASEL[0], 0, EASEL[1]); arsenal(arms);
    for (const [n, x, y, z, s] of [['olive', -11.9, 0, -0.5, 1.15], ['olive2', -3.2, 0, -1.7, 1.2], ['cypress', -7.4, 0, 6.9, 1], ['cypress', 12.2, 0.8, 5.2, 1.05], ['cypress', 12.3, 0.8, -0.6, 0.95], ['olive', 5.9, 0.8, -0.8, 1], ['cypress', 12.4, 1.6, -4, 1.1], ['cypress', -0.6, 1.6, -12.2, 1.25], ['cypress', 1.3, 1.6, -12.4, 1.1], ['olive2', 2.5, 1.6, -11, 1.2], ['oleander', -2.9, 0, 6.9, 0.8], ['oleander', 3.4, 0, 6.8, 0.8], ['oleander', 3.3, 0, 0.8, 0.7], ['lavender', -5.9, 0, 7, 0.9], ['lavender', -9.5, 0, 7, 0.9], ['oleander', 6.3, 1.6, -4, 0.8], ['lavender', 9, 1.6, -3.7, 1]]) put(plants, n, x, y, z, { s: s, r: x * 3 + z });
    for (const [n, x, y, z, s] of [['olive', -16, -4.2, 6, 1.3], ['olive2', -17, -3.7, 0, 1.3], ['cypress', -18.5, -5, -6, 1.4], ['olive', -5, -4.4, 11.5, 1.3], ['olive2', 9, -3.4, 10, 1.3], ['cypress', 17, -2, 3, 1.4], ['olive', 18, -1.6, -5, 1.3]]) put(plants, n, x, y, z, { s: s, r: x });
    for (const [n, x, z, s, r] of [['mountain', -95, -105, 1.7, 0], ['mountain2', -30, -120, 1.8, 1], ['mountain2', 95, -80, 1.7, 2], ['mountain', -130, -20, 1.6, 3]]) put(plants, n, x, -16, z, { s: s, r: r });
    // the storm over the crest: five clouds side by side as seen from the terrace, each with its own light
    for (let i = 0; i < LESSONS.guetter.clouds; i++) { const g = put(plants, i % 2 ? 'cloud' : 'cloud2', 0, 0, 0, { s: 0.2 }), m = sculptPaint({ color: '#5d6580', emissive: '#e6e2ff', emissiveIntensity: 0, transparent: true }); g.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; } }); clouds.push({ g: g, m: m, now: 0 }); }
    bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fff6cf', transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false })); bolt.visible = false; bolt.frustumCulled = false; S.add(bolt);
    // the wool, the beads
    loomKit = new THREE.Group(); loomKit.position.set(LOOM[0], 0, LOOM[1]); S.add(loomKit); const clay = { h: new THREE.MeshLambertMaterial({ color: '#c8553a' }), b: new THREE.MeshLambertMaterial({ color: '#2f64a8' }), wool: new THREE.MeshLambertMaterial({ color: '#f1b63c' }), row: new THREE.MeshLambertMaterial({ color: '#e0a52f' }) }; loomKit.userData = clay;
    const bead = new THREE.LatheGeometry([[0, -0.052], [0.03, -0.046], [0.049, -0.026], [0.054, 0], [0.046, 0.028], [0.028, 0.058], [0.012, 0.084], [0, 0.098]].map(([x, y]) => new THREE.Vector2(x, y)), 20); loomKit.beads = Array.from({ length: 10 }, () => { const b = new THREE.Mesh(bead, clay.h); b.castShadow = true; loomKit.add(b); return b; }); loomKit.wool = new THREE.Mesh(new THREE.BufferGeometry(), clay.wool); loomKit.wool.castShadow = true; loomKit.wool.frustumCulled = false; loomKit.add(loomKit.wool); loomKit.ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), clay.wool); loomKit.add(loomKit.ball);
    loomKit.rows = LESSONS.tisser.rows.map((_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 0.03), clay.row); m.position.set(0, 1.515 - i * 0.055, 0); loomKit.add(m); return m; });
    // the beams, the prizes
    prizes = new THREE.Group(); S.add(prizes); for (const p of PRIZE) { put(place, p.model, p.x, p.y, SHIELD[2], { in: prizes }); p.g = put(place, 'trepied', p.x, p.top, SHIELD[2], { in: prizes, s: 0.8 }); p.g.traverse((o) => { if (o.isMesh) { p.m = o.material = sculptPaint({ emissive: '#ffcf6a', emissiveIntensity: 0 }); } }); }
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 4; const g2 = cv.getContext('2d'), gr = g2.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 4); const soft = new THREE.CanvasTexture(cv);
    beams = [0, 1].map((i) => { const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: soft, color: i ? '#ffd873' : '#fff0b8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.position.set(SHIELD[0], SHIELD[1], SHIELD[2] + 0.02 * i); prizes.add(m); return m; });
    // Medusa, and the bronze that shows her
    gorgon = person(medusa, LAIR, Math.PI, 1.62); gorgon.g.traverse((o) => { if (/Head$/.test(o.name) && !gorgon.head) gorgon.head = o; }); target = new THREE.WebGLRenderTarget(512, 512, { encoding: renderer.outputEncoding }); eye = new THREE.PerspectiveCamera(34, 1, 0.3, 200);
    const n = 48, m = 10, P = [], U = [], I = [], R = 0.45; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const r = R * j / m, a = i / n * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; P.push(x, y, 0.05 + 0.17 * Math.sqrt(Math.max(0, 1 - (r / R) ** 2))); U.push(0.5 - x / R / 2, 0.5 + y / R / 2); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const disc = new THREE.BufferGeometry(); disc.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); disc.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); disc.setIndex(I);
    glass = new THREE.Group(); const rim = take(arms, 'bouclier'); glass.add(rim); glass.face = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ map: target.texture, color: '#ffdf9e', side: THREE.DoubleSide, fog: false })); glass.add(glass.face);
    glass.ring = new THREE.Mesh(new THREE.TorusGeometry(RING, 0.0065, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffe08a', fog: false })); glass.ring.position.z = 0.19; glass.add(glass.ring); glass.dot = new THREE.Mesh(new THREE.TorusGeometry(RING * LESSONS.meduse.blow, 0.005, 8, 48), new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, fog: false })); glass.dot.position.z = 0.205; glass.add(glass.dot); glass.scale.setScalar(1.3); S.add(glass);
    Ronde3D.build(S, put, round, plants, bird, he, she); her = person(man, HOME, 0, 1.1); her.g.children[0].position.y = Trainee3D.GROUND * TALL; her.body = Trainee3D.limbs(her.g.children[0]); her.p = 0; view = null; ready = true; court(); if (pageEl) pageEl.classList.add('is-ready'); render();
  }
  const RING = 0.23;   // radius of the ring on the bronze, before its own scale
  /* The shield on its easel, or in the hands of the volunteer: bronze, then the Aegis once the last lesson is learnt. */
  function arsenal(lib) { shield = new THREE.Group(); shield.bronze = Temple3D.take(lib, 'bouclier'); shield.gold = Temple3D.take(lib, 'egide'); shield.add(shield.bronze, shield.gold); S.add(shield); }
  function person(gltf, to, yaw, tall) {
    const body = THREE.SkeletonUtils.clone(gltf.scene), g = new THREE.Group(), cloth = []; body.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(body); body.scale.multiplyScalar(tall === 1.1 ? TALL : tall / Math.max(0.1, b.max.y - b.min.y));
    body.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; m.material = m.material.clone(); m.material.side = THREE.DoubleSide; if (m.material.userData.mfDisplayTexture && m.material.map) m.material.map.encoding = THREE.LinearEncoding; cloth.push([m.material, m.material.color.clone(), m.material.emissive && m.material.emissive.clone()]); });
    g.add(body); g.position.set(to[0], 0, to[1]); g.rotation.y = yaw; S.add(g); const mix = new THREE.AnimationMixer(body), clip = (n) => mix.clipAction(gltf.animations.find((a) => a.name === n)); if (tall === 1.1) return { g: g, to: null, cloth: cloth };   // the trainee: js3d/trainee3d.js poses him
    const p = { g: g, mix: mix, idle: clip('Idle'), walk: clip('Walk'), to: null, on: null, cloth: cloth }; p.on = p.idle; p.idle.play(); mix.update(0.1); return p;
  }
  function walk(to) { if (her) her.to = to; }
  const angle = (d) => { d %= Math.PI * 2; return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
  function stepHer(dt) {
    if (at === 'ronde' && L && phase !== 'intro') { Ronde3D.trainee(L, her, dt, t); return; }
    const q = her.g.position, back = at === 'meduse' && L && phase !== 'intro' && !her.to; let yaw = null, name = 'stand';
    if (her.to) { const dx = her.to[0] - q.x, dz = her.to[1] - q.z, d = Math.hypot(dx, dz), go = 2.7 * dt; her.p += go / 1.05; name = 'march'; if (d <= go) { q.x = her.to[0]; q.z = her.to[1]; her.to = null; } else { q.x += dx / d * go; q.z += dz / d * go; yaw = Math.atan2(dx, dz); } }
    else { const f = at && SPOT[at].face || [q.x - 2, 12]; yaw = Math.atan2(f[0] - q.x, f[1] - q.z); }
    if (back) { const z = ROW.z0 + (ROW.z1 - ROW.z0) * L.d, go = z - q.z; q.z += go * Math.min(1, dt * 6); if (L.on && resumed && !L.near && !L.done) her.p += dt * 0.7; }
    her.g.rotation.y += angle(yaw - her.g.rotation.y) * Math.min(1, dt * 9); if (at === 'reflet' && !her.to || back) name = 'shield'; Trainee3D.pose(her.body, name, stone > 0.3 ? 0 : dt, { p: her.p, back: back, reach: at === 'reflet' ? [0.55, 0.42] : [0.6, 0.3] }); her.g.updateMatrixWorld(true);
    stone = !resumed && at === 'meduse' ? Math.min(1, stone + dt * 3) : Math.max(0, stone - dt * 4); for (const [m, c, e] of her.cloth) { m.color.copy(c).lerp(GREY, stone * 0.8); if (e) m.emissive.copy(e).lerp(GREY, stone * 0.35); }
  }
  const GREY = new THREE.Color('#8f8d88');

  /* --- The lessons, in the scene --- */
  const upright = () => { const R = room(); return R.w < R.h * 0.95; };
  function cloudAt(i) { const n = LESSONS.guetter.clouds, u = i - (n - 1) / 2, tall = upright(), A = SPOT.guetter, l = Math.hypot(A.from[0], A.from[2]), rx = A.from[2] / l, rz = -A.from[0] / l, w = u * (tall ? 2.5 : 4.7), up = tall ? [4.6, -0.6, 7.6, 0.6, 4.4][i] : [1.6, 4.4, 1.2, 4.6, 1.8][i]; return box.set(A.c[0] + rx * w, A.c[1] + up, A.c[2] + rz * w); }
  function watching(dt) {
    const on = at === 'guetter', K = LESSONS.guetter; storm += ((on ? 1 : 0) - storm) * Math.min(1, dt * 2.5); flash = Math.max(0, flash - dt * 2.4);
    for (const g of near) g.visible = !on;   // it would hide the sky
    clouds.forEach((c, i) => { c.g.visible = storm > 0.02; if (!c.g.visible) return; const p = cloudAt(i); c.g.position.set(p.x + Math.sin(t * 0.3 + i) * 0.25, p.y + Math.sin(t * 0.4 + i * 2) * 0.12, p.z); c.g.rotation.y = 0.9 + i * 0.2; c.g.scale.setScalar(upright() ? 0.145 : 0.2); const g = on && L && phase === 'play' && !L.done ? LESSON_RULES.guetter.glow(L, K, i) : 0; c.now += (g - c.now) * Math.min(1, dt * 14); c.m.emissiveIntensity = c.now * 0.95 + (i === bolt.userData.i ? flash * 0.9 : 0); c.m.opacity = storm; });
    bolt.visible = flash > 0; bolt.material.opacity = Math.min(1, flash * 1.6);
  }
  /* The bolt that falls from that cloud on the crest. */
  function strike(i) {
    if (!(i >= 0)) return; const p = cloudAt(i).clone(), A = SPOT.guetter, l = Math.hypot(A.from[0], A.from[2]), rx = A.from[2] / l, rz = -A.from[0] / l, V = [], I = [], r = makeRNG(1 + i + Math.floor(t * 10)); let u = 0, y = -0.6; const pt = (u, y, w) => { V.push(p.x + rx * (u - w), p.y + y, p.z + rz * (u - w), p.x + rx * (u + w), p.y + y, p.z + rz * (u + w)); };
    for (let k = 0; k <= 9; k++) { pt(u, y, 0.16 * (1 - k / 10)); if (k) { const a = V.length / 3 - 4; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } u += (r() - 0.5) * 1.7; y -= 0.8; } bolt.geometry.dispose(); bolt.geometry = new THREE.BufferGeometry(); bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); bolt.geometry.setIndex(I); bolt.userData.i = i; flash = 1; Sound.thunder();
  }
  const WARP = { x0: -0.86, x1: 0.86, y: 1.0, h: 0.42, z: 0.34 }, wool = (x, y) => V3(LOOM[0] + WARP.x0 + (WARP.x1 - WARP.x0) * x, WARP.y + WARP.h * y, LOOM[1] + WARP.z);
  function weaving() {
    const on = at === 'tisser' && L; loomKit.visible = !!on || learnt('tisser'); const n = on ? L.done ? 9 : L.row : 9; loomKit.rows.forEach((m, i) => { m.visible = i < n; }); const play = on && !L.done; loomKit.wool.visible = loomKit.ball.visible = play; loomKit.beads.forEach((b, i) => { const q = play && L.beads[i]; b.visible = !!q; if (!q) return; b.material = loomKit.userData[q.up > 0 ? 'h' : 'b']; b.rotation.z = q.up > 0 ? 0 : Math.PI; b.position.set(WARP.x0 + (WARP.x1 - WARP.x0) * q.x, WARP.y + WARP.h * LESSON_RULES.tisser.at(L, LESSONS.tisser, i), WARP.z); });
    if (!play) return; loomKit.ball.position.set(WARP.x0 + (WARP.x1 - WARP.x0) * L.x, WARP.y + WARP.h * L.y, WARP.z + 0.04); const T = L.trail.concat([[L.x, L.y]]).filter((p, i, l) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]), key = L.row + ':' + T.length + ':' + L.x.toFixed(4) + L.y.toFixed(3); if (key === loomKit.key) return; loomKit.key = key; loomKit.wool.visible = T.length > 1; if (T.length < 2) return;
    loomKit.wool.geometry.dispose(); loomKit.wool.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(T.map(([x, y]) => V3(WARP.x0 + (WARP.x1 - WARP.x0) * x, WARP.y + WARP.h * y, WARP.z + 0.03))), Math.min(220, T.length * 3), 0.017, 7);
  }
  function mirroring(dt) {
    const on = at === 'reflet', K = LESSONS.reflet, play = on && L && phase === 'play'; prizes.visible = on; const lit = play ? L.lit : on ? 1 : 0; shade += ((on ? 1 - lit : 0) - shade) * Math.min(1, dt * 8);
    const turn = play ? L.turn : 20, from = play ? L.from : -40, out = 2 * turn - from, good = play && LESSON_RULES.reflet.good(L, K), now = play && PRIZE.find((p) => p.way === L.way);
    if (on && !her.to) { shield.position.set(...SHIELD); shield.rotation.set(-90 * RAD + 0.42, 0, 0); shield.rotation.order = 'ZXY'; shield.rotation.z = -turn * RAD; shield.scale.setScalar(1.25); } else { shield.position.set(EASEL[0], 0.86, EASEL[1] + 0.17); shield.rotation.order = 'XYZ'; shield.rotation.set(-0.2, 0, 0); shield.scale.setScalar(1); }
    shield.visible = at !== 'meduse'; shield.gold.visible = learnt('meduse'); shield.bronze.visible = !shield.gold.visible;
    beams.forEach((b, i) => { const a = i ? out : from, len = i ? (good ? now.d : 9) : 8; b.visible = play; b.rotation.z = -a * RAD; b.scale.set(i ? 0.34 : 0.42, len, 1); b.material.opacity = lit * (i ? (good ? 0.95 : 0.6) : 0.55); });
    for (const p of PRIZE) { const want = p === now ? 0.16 + (good && lit > 0.5 ? 0.3 + 0.55 * L.held / K.hold : 0.1 * (1 + Math.sin(t * 4))) : 0; p.glow = (p.glow || 0) + (want - (p.glow || 0)) * Math.min(1, dt * 10); p.m.emissiveIntensity = p.glow; }
  }
  const mirrorAt = (u, v) => glass.localToWorld(V3(u * RING, v * RING, 0.19));
  function gazing(dt) {
    const on = at === 'meduse'; glass.visible = on && !her.to; gorgon.g.visible = on; if (!on) return; const K = LESSONS.meduse, play = L && phase === 'play', u = play ? L.gx - L.hx : 0, v = play ? L.gy - L.hy : 0, q = her.g.position, out = Math.hypot(u, v) > 1;
    glass.position.set(ROW.x, 1.2 + Math.sin(t * 1.4) * 0.008, q.z - 0.62); glass.rotation.set(play ? Math.max(-0.16, Math.min(0.16, -L.hy * 0.05)) : 0, play ? Math.max(-0.2, Math.min(0.2, L.hx * 0.06)) : 0, 0); glass.updateMatrixWorld(true);
    glass.ring.material.color.set(play && out ? '#ff4a2a' : '#ffe08a'); glass.dot.visible = !!play && L.near && !L.done; glass.dot.material.opacity = 0.6 + 0.4 * Math.sin(t * 6); glass.face.material.color.set('#ffdf9e').lerp(GREY, play ? Math.min(0.8, L.out / K.grace) : 0);
    gorgon.mix.update(L && L.done ? 0 : dt); gorgon.g.lookAt(ROW.x, 0, q.z); 
  }
  /* What the bronze shows: seen from the shield, her face brought to where the rules say. */
  function reflect() {
    if (!glass.visible) return; const play = L && phase === 'play', u = play ? L.gx - L.hx : 0, v = play ? L.gy - L.hy : 0, q = her.g.position, k = RING / 0.445; eye.position.set(ROW.x, 1.25, q.z - 0.3); eye.lookAt(gorgon.head.getWorldPosition(box)); eye.fov = 30; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[8] += u * k; eye.projectionMatrix.elements[9] -= v * k; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    her.g.visible = glass.visible = false; const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(S, eye); renderer.setRenderTarget(old); her.g.visible = glass.visible = true;
  }

  const DIR = 'assets/models/', get = (u) => new Promise((ok, no) => new THREE.GLTFLoader().load(DIR + u, ok, undefined, no));
  /* The shield, the Aegis and the altar of the god, also used by his challenge (js3d/feats3d.js). */
  let armsFile = null; const arms = () => armsFile || (armsFile = get('olympe/decor/egide.glb').catch((e) => { armsFile = null; throw e; }));
  function load() {
    asked = true; Promise.all([get('olympe/decor/delphes.glb'), arms(), get('olympe/decor/decor.glb'), get('olympe/creatures/hoplite_citoyen.glb'), get('olympe/creatures/meduse.glb'), get('olympe/decor/ronde.glb'), get('khemet/creatures/aigle.glb'), get('olympe/decor/zeus.glb'), get('olympe/decor/hera.glb')]).then((l) => build(...l)).catch((e) => { asked = false; MFReport.send('modele', 'delphes', String(e && e.message || e)); if (MFUI.mode !== 'delphes') return; MFUI.mode = 'defis'; toast(tr('Delphes n\'a pas pu s\'ouvrir. Vérifiez votre connexion.')); MFUI.toastT = 4; });
  }

  /* --- The camera, as in the temple: what must be seen fits in the part of the screen that the panel leaves free --- */
  function room() {
    if (free) return free; const W = window.innerWidth, H = window.innerHeight, p = pageEl && pageEl.querySelector('.mtp-panel'), r = p && p.getBoundingClientRect(), h = pageEl && pageEl.querySelector('.mfm-head').getBoundingClientRect();
    free = { x: 0, y: h ? h.bottom : 0, w: W, h: H, W: W, H: H }; if (r && r.width < W * 0.8) free.w = r.left; free.h = (r && r.width >= W * 0.8 ? r.top : H) - free.y; free.h = Math.max(120, free.h); return free;
  }
  function frame(dt) {
    const R = room(), G = SPOT[goal], F = upright() && G.tall ? Object.assign({}, G, G.tall) : G, k = Math.tan(cam.fov * Math.PI / 360), c = F.c || [ROW.x - 0.12, 1.12, (her.to ? ROW.z0 : her.g.position.z) - 0.6];
    const d = Math.max(F.h / (k * R.h / R.H), F.w / (k * R.w / R.H)), dir = LOOK.set(...F.from).normalize(), want = [c[0], c[1], c[2], c[0] + dir.x * d, c[1] + dir.y * d, c[2] + dir.z * d, R.x + R.w / 2 - R.W / 2, R.y + R.h / 2 - R.H / 2];
    cam.near = F.near ? Math.max(0.3, d - F.near) : 0.5; S.fog.near = d + 22; S.fog.far = d + 130; const s = view ? 1 - Math.exp(-dt * 3.2) : 1; view = want.map((v, i) => (view ? view[i] + (v - view[i]) * s : v));
    cam.position.set(view[3], view[4], view[5]); cam.aspect = R.W / R.H; cam.setViewOffset(R.W, R.H, -view[6], -view[7], R.W, R.H); cam.lookAt(view[0], view[1], view[2]); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  function pin() {
    const R = room(); for (const b of pageEl.querySelectorAll('[data-spot]')) { const id = b.dataset.spot; if (SPOT[id]) box.set(...SPOT[id].label); else if (id[1] === '-') box.copy(Ronde3D.label(id.slice(2))); else { cloudAt(+id.slice(1)); } box.project(cam); b.style.transform = `translate(-50%, -50%) translate(${((box.x + 1) / 2 * R.W).toFixed(1)}px, ${((1 - box.y) / 2 * R.H).toFixed(1)}px)`; }
    const cry = pageEl.querySelector('.mtp-cry'), high = upright() ? 46 : 0, text = at === 'ronde' && L && phase === 'play' ? Ronde3D.cloudSays(L) : ''; if (cry.textContent !== text) cry.textContent = text; if (text) { const M = Ronde3D.mouth(L), w = cry.offsetWidth; box.copy(M.at).project(cam); const x = (box.x + 1) / 2 * R.W - (M.side < 0 ? w : M.side ? 0 : w / 2); cry.dataset.side = M.side; cry.style.transform = `translate(0, -50%) translate(${Math.max(R.x + 8, Math.min(R.x + R.w - w - 8, x)).toFixed(1)}px, ${Math.max(R.y + 18, (1 - box.y) / 2 * R.H - (M.side ? high : 0)).toFixed(1)}px)`; }
  }
  const DAY = new THREE.Color('#b9d8ec'), DARK = new THREE.Color('#4d566e'), FLASH = new THREE.Color('#cfd3ee');
  function shine() {
    S.background.copy(DAY).lerp(DARK, storm * 0.92).lerp(FLASH, flash * 0.35 * storm); S.fog.color.copy(S.background); sun.intensity = 0.72 * (1 - storm * 0.6) * (1 - shade * 0.55); sky.intensity = 0.55 * (1 - storm * 0.2) * (1 - shade * 0.25) + flash * storm * 0.3; const w = Ronde3D.watch(), r = at === 'ronde' ? 1 : 0; sun.intensity *= 1 - 0.18 * r + 0.30 * w;
  }
  function gauges() {
    if (!L || phase !== 'play') return; const b = pageEl.querySelector('.mtp-bar b'), k = at === 'reflet' ? L.held / LESSONS.reflet.hold : at === 'meduse' ? L.d : 0; if (b) b.style.transform = `scaleX(${clamp01(k).toFixed(3)})`; const s = pageEl.querySelector('.mtp-hand'); if (s) s.setAttribute('aria-valuenow', Math.round(at === 'reflet' ? L.turn : at === 'tisser' ? L.x * 100 : (L.gx - L.hx) * 100));
  }
  /* Every image. on: this page is shown. dt: s since the last one. */
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = null; if (ready) court(); at = phase = ''; L = null; } return; }
    if (!was) { was = true; view = null; if (ready) court(); hctx.clearRect(0, 0, hctx.canvas.width, hctx.canvas.height); if (!ready && !asked) load(); }
    if (!ready || !pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt; if (window.innerWidth !== (free && free.W) || window.innerHeight !== free.H) free = null;
    if (hand && !led()) hand = null; aiming(); typed(dt);
    if (L && phase === 'play' && resumed) {
      if (L.done) { if ((result -= dt) <= 0) finish(); } else { stepLesson(L, dt); if (L.done) { result = at === 'ronde' ? 2.4 : 1.4; hand = null; } }
      const n = L.word ? L.word.n : 0; if (n !== (L.told || 0)) { L.told = n; heard(L.word.k); }
    }
    if (sig() !== shown) render(); stepHer(dt); Ronde3D.draw(at === 'ronde', phase === 'intro' ? null : L, her, (at === 'ronde' && L ? L.got : home()).filter((id) => at === 'ronde' || !learnt(id)), dt, t); watching(dt); weaving(); mirroring(dt); gazing(dt); shine(); frame(dt); pin(); gauges(); reflect(); renderer.render(S, cam);
  }
  return { page: page, painted: painted, act: act, back: back, draw: draw, arms: arms, NAME: NAME, BRINGS: BRINGS, state: () => ({ her: her && her.g.position.toArray().concat(her.g.scale.x, her.name), at: at, phase: phase, L: L, ready: ready, resumed: resumed }) };
})();
