/* =====================================================================
 * Myths Fight 3D — delphes3d.js
 * The sanctuary of Delphi (docs/20 « Le sanctuaire de Delphes »): the place where the quests of Olympus are learnt, outside of any match. Same shape as the temple of Heliopolis (js3d/temple3d.js), whose page it shares (assets/ui/menus/temple.css).
 * Here, the first half of « L'Égide d'Athéna », against Zeus: a trainee gathers its three pieces in one go while the god looks elsewhere (« La fausse ronde », js3d/ronde3d.js). « Guetter », to watch for the bolt, needs none of them ; « Le reflet » is only for practice. Then Athena waits in her temple (js3d/athena3d.js).
 * Rules of the lessons: js/lessons-olympe.js ; numbers: LESSONS ; what they bring: FEATS.renvoi (js/data.js). Models: assets/models/sources/decor/delphes.py.
 * ===================================================================== */
const Delphes3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), V3 = (x, y, z) => new THREE.Vector3(x, y, z), QUEST = 'egide', SKY = 'olympe', RAD = Math.PI / 180, clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ids = () => QUESTS[QUEST].pieces.map((g) => g.id), learnt = (id) => MFQuests.got(QUEST, QUESTS[QUEST].pieces.find((g) => g.id === id)), nextOne = () => ids().find((id) => !learnt(id)) || '', open = (id) => id === 'guetter' || id === 'reflet' && learnt('guetter'), home = () => QUESTS[QUEST].finds.filter((id) => MFQuests.has(QUEST, id));   // home: the pieces of the Aegis already brought back

  /* --- Words --- */
  const NAME = { ronde: () => tr('La fausse ronde'), guetter: () => tr('Guetter'), reflet: () => tr('Le reflet'), athena: () => tr('Le temple d\'Athéna') };
  const INTRO = {
    ronde: () => tr('Ce garde débute, et il est un peu maladroit. Touchez une cachette : il y court sur la pointe des pieds. S\'il porte un morceau, il l\'y lance. Quand mon père remue, faites-lui tout jeter et reprendre sa ronde. Un morceau vu dans ses bras ou en l\'air, et c\'est perdu. Trois fois vu sur la pointe des pieds aussi.'),
    guetter: () => tr('Avant de tomber, la foudre choisit son nuage. Sa lueur y grandit sans jamais faiblir. Les autres nuages ne font que trembler. Touchez le bon avant l\'éclair.'),
    reflet: () => tr('La lumière repart du bouclier comme elle est venue, de l\'autre côté. Faites-le tourner, et gardez le soleil sur le trépied.'),
  };
  const PLAY = {
    guetter: () => tr('Cherchez la lueur qui ne faiblit jamais.'), reflet: () => tr('Tournez le bouclier, et tenez la lumière sur le trépied.'),
  };
  const WORD = {
    guetter: { good: () => tr('Oui, c\'était celui-là.'), wrong: () => tr('Non. Cette lueur allait mourir. Celle de la foudre ne fait que grandir.'), late: () => tr('Trop tard, elle est tombée. N\'attendez pas l\'éclair.') },
    reflet: { lit: () => (LESSONS.reflet.rounds[L.round].cloud ? tr('Des nuages passent. La lumière revient toujours : gardez votre angle.') : LESSONS.reflet.rounds[L.round].drift ? tr('Le soleil bouge, maintenant. Suivez-le.') : tr('Un autre trépied, un autre angle.')) },
  };
  const BRINGS = {
    ronde: () => tr('Les trois morceaux de l\'Égide sont à l\'abri dans mon temple. Rejoignez-moi : il reste à les réunir.'),
    guetter: () => tr('Vous verrez où la foudre va tomber, sept secondes avant.'),
    reflet: () => tr('Rien de plus qu\'un bon coup de poignet. C\'est déjà beaucoup.'),
  };
  /* What is known, then what the game invents. Sources: docs/20. */
  const SHEET = {
    ronde: [() => tr('L\'Iliade décrit l\'Égide avec ses franges et la tête de la Gorgone. Un auteur tardif raconte que Zeus la tailla dans la peau de la chèvre Amalthée, qui l\'avait nourri. Dans l\'Iliade aussi, Héra détourne l\'attention de Zeus, puis il s\'endort. Et l\'aigle est bien son oiseau.'), () => tr('Tout le reste. Athéna n\'a jamais caché l\'Égide en morceaux, et aucun texte ne parle d\'un stagiaire à Delphes.')],
    guetter: [() => tr('À Athènes, des prêtres guettaient l\'éclair depuis l\'autel de Zeus Astrapaios, « qui lance l\'éclair ». Trois jours et trois nuits par mois, pendant trois mois. S\'ils le voyaient du côté d\'un lieu nommé Harma, la cité envoyait un sacrifice à Delphes. C\'est Strabon qui le raconte.'), () => tr('La lueur qui grandit dans un seul nuage. Et ce guet se faisait à Athènes, pas à Delphes.')],
    reflet: [() => tr('Dans l\'Iliade, même la foudre de Zeus ne vient pas à bout de l\'Égide. Et quand les Perses marchèrent sur Delphes, Hérodote raconte que la foudre tomba sur eux, près du temple d\'Athéna.'), () => tr('Renvoyer la foudre : aucun texte ancien ne le dit. L\'Égide y résiste, c\'est tout. Un bouclier de bronze bombé ne ferait pas non plus un aussi bon miroir.')],
  };
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = {
    guetter: line('M6 13a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.500 4.500 0 0 1 1 9M13 9l-4 6h5l-3 6'), reflet: line('M3 4l8 11 10-8M17 6l4 1-1 4M5 18c4-4 10-4 14 0'), athena: line('M3 21h18M5 21V10M9.700 21V10M14.300 21V10M19 21V10M3 10l9-6 9 6z'),
    lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3), glisser: line('M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16', 2.4), lancer: line('M4 19C5 7 15 4 20 13M20 7v6h-6', 2.4),
  };

  /* --- State --- */
  let at = '', phase = '', L = null, pageEl = null, was = false, shown = '', result = 0;   // at: the lesson one is in, '' in the sanctuary ; phase: intro, play, sheet ; result: s the end of a lesson stays in sight before its sheet
  const led = () => typeof MFUI !== 'undefined' && MFUI.mode === 'delphes' && phase === 'play' && L && !L.done && at !== 'guetter' && at !== 'ronde', rounds = () => typeof MFUI !== 'undefined' && MFUI.mode === 'delphes' && at === 'ronde' && phase === 'play' && L && !L.done;
  function go(id) { if (id !== 'ronde' && !open(id)) return false; leave(); at = id; phase = 'intro'; L = null; if (id === 'ronde') { goal = id; her.to = null; her.g.scale.setScalar(Ronde3D.BIG * (upright() ? 1.25 : 1)); return true; } walk(SPOT[id].stand); goal = id; return true; }
  /* Back from the terraces above: the walk home is not shown. */
  function leave() { if (at !== 'ronde') return; Ronde3D.reset(); her.g.scale.setScalar(1); her.g.position.set(HOME[0], 0, HOME[1]); her.g.rotation.y = 0; for (const [m, c] of her.cloth) m.color.copy(c); }
  function court() { leave(); at = phase = ''; L = null; hand = null; walk(HOME); goal = 'cour'; }
  const rng = () => Math.random();
  const whole = () => home().length >= QUESTS[QUEST].finds.length;   // the Aegis is found, all three pieces in the same round: it can be played again, for the fun of it
  function begin() { L = startLesson(at, rng); phase = 'play'; if (at === 'ronde') { LESSON_RULES.ronde.spread(L, LESSONS.ronde, []); Ronde3D.reset(); her.g.position.set(...LESSON_RULES.ronde.spot(L, LESSONS.ronde)); } }
  /* Alpha: a click on the words of the teacher (QuickQuests, js/quests.js), also when the round is lost. */
  function quick() { if (!ALPHA.quickQuests || ['intro', 'play', 'lost'].indexOf(phase) < 0) return; if (!L || L.lost) begin(); endLesson(L); hand = null; finish(); }
  function finish() { if (L.lost) { phase = 'lost'; Sound.quest('jugement'); return; } phase = 'sheet'; if (at === 'ronde') { for (const p of QUESTS[QUEST].finds) MFQuests.find(QUEST, p); Sound.quest('won'); return; } if (at === 'reflet') { Sound.quest('open'); return; } const first = MFQuests.learn(QUEST, at); Sound.quest(first ? 'won' : 'open'); }

  /* --- The page --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  function spots() {
    if (!at) return btn('go:ronde', `<i>${svg(whole() ? ICON.done : Ronde3D.ICON.ronde)}</i><b>${esc(NAME.ronde())}</b>`, 'mtp-place ' + (whole() ? 'is-done' : 'is-next'), ' data-spot="ronde"') + ['guetter', 'reflet', 'athena'].map((id) => { const temple = id === 'athena', ok = temple ? MFQuests.marked(QUEST, 'fused') : id === 'guetter' && learnt(id), can = temple ? Athena3D.risen() : open(id), why = id === 'reflet' && can ? tr('Pour s\'exercer') : can ? '' : !learnt('guetter') ? fill(tr('Après « {0} »'), NAME.guetter()) : fill(tr('Après « {0} »'), NAME.ronde());
      return btn((temple ? 'temple:' : 'go:') + id, `<i>${svg(ICON[ok ? 'done' : can ? id : 'lock'])}</i><b>${esc(NAME[id]())}</b>${why ? `<small>${esc(why)}</small>` : ''}`, 'mtp-place' + (ok ? ' is-done' : can && id !== 'reflet' ? ' is-next' : ''), ` data-spot="${id}"${can ? '' : ' disabled'}`); }).join('');
    if (at === 'ronde' && phase === 'play' && !L.done) return Ronde3D.places().map((h) => { const k = h === 'athena' ? 'home' : Ronde3D.known(L, h), name = Ronde3D.PLACE[h]() + (k === 'none' ? ', ' + tr('rien') : Ronde3D.PIECE[k] ? ', ' + Ronde3D.PIECE[k]() : ''); return btn('hide:' + h, `<i>${svg(Ronde3D.ICON[k || 'ask'])}</i>`, 'mtp-hide' + (k ? ' is-' + (Ronde3D.PIECE[k] ? 'piece' : k) : '') + (L.goal === h ? ' is-goal' : '') + (h === 'athena' && L.hold ? ' is-called' : ''), ` data-spot="h-${h}" aria-label="${esc(name)}" title="${esc(name)}"`); }).join('');
    if (at === 'guetter' && phase === 'play') return Array.from({ length: LESSONS.guetter.clouds }, (_, i) => btn('point:' + i, '', 'mtp-cloud', ` data-spot="c${i}" aria-label="${esc(fill(tr('Nuage {0}'), i + 1))}"`)).join('');
    return '';
  }
  const tie = (t) => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');   // French punctuation never starts a line
  const slider = (text) => `<div class="mtp-hand" role="slider" tabindex="0" aria-label="${esc(text)}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">${svg(ICON.glisser)}<span>${esc(text)}</span></div>`;
  function board() {
    const K = LESSONS[at];
    if (at === 'ronde') { const eyes = fill(tr('Méfiance de Zeus : {0} sur {1}'), L.eyes, K.eyes); return `<div class="mtp-watch"><div class="mtp-found">${K.pieces.map((p) => `<i class="${L.got.indexOf(p) >= 0 ? 'is-on' : L.hold === p ? 'is-held' : ''}" title="${esc(Ronde3D.PIECE[p]())}">${svg(Ronde3D.ICON[p])}</i>`).join('')}</div><div class="mtp-eyes" role="img" aria-label="${esc(eyes)}" title="${esc(eyes)}">${Array.from({ length: K.eyes }, (_, i) => `<i${i < L.eyes ? ' class="is-on"' : ''}>${svg(Ronde3D.ICON.eye)}</i>`).join('')}</div></div>` + `<div class="mtp-cast${L.hold ? '' : ' is-off'}">${svg(ICON.lancer)}<span>${esc(tr('Touchez une cachette pour lancer'))}</span></div>` + btn('round', svg(Ronde3D.ICON.ronde) + `<span>${esc(tr('À ta ronde !'))}</span>`, 'mfm-play mtp-round' + (L.god === 'warn' ? ' is-urgent' : ''), L.body === 'round' || L.body === 'stun' || L.body === 'scare' ? ' disabled' : ''); }
    if (at === 'guetter') return pips(L.good, K.rounds.length);
    return pips(L.round, K.rounds.length) + '<div class="mtp-bar is-ember"><b></b></div>' + slider(tr('Glissez autour du bouclier'));
  }
  function trialButton() { const l = trialsOf(SKY), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen(SKY, i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="${SKY}.${i}">${esc(tr('Défier Zeus'))}</button>` : ''; }
  const says = () => { if (at === 'ronde') return Ronde3D.says(L); const w = L.word, s = w && WORD[at][w.k]; return s ? s(w) : PLAY[at](); };
  function panel() {
    const head = (t) => `<header><img src="assets/ui/menus/athena.jpg" alt="" draggable="false"><div><small>${esc(tr('Athéna'))}</small><h2>${esc(t)}</h2></div></header>`, say = (t, id) => QuickQuests.say(esc(tie(t)), id);
    if (!at) return head(tr('Bienvenue')) + (MFQuests.marked(QUEST, 'fused') ? say(tr('L\'Égide est entière, et vous savez la tenir. Allez rendre sa foudre à mon père.')) + trialButton() : Athena3D.risen() ? say(tr('J\'ai les trois morceaux. Je vous attends dans mon temple. Prenez votre temps. Enfin, pas trop.'), 'temple') + main('temple', tr('Rejoindre Athéna')) : say(whole() ? tr('J\'ai les trois morceaux. Apprenez encore à guetter la foudre, puis rejoignez-moi au temple.') : learnt('guetter') ? tr('Vous savez guetter. Il faut maintenant retrouver mon bouclier. Le stagiaire attend vos ordres.') : tr('J\'ai caché mon bouclier ici, à Delphes, en trois morceaux. Mon père surveille d\'en haut. Pour les récupérer, on m\'a envoyé un garde : le stagiaire.'), 'go:' + (learnt('guetter') ? 'ronde' : 'guetter')));
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at](), 'quick') + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(at === 'ronde' ? tr('L\'Égide retrouvée') : at === 'reflet' ? tr('Bien visé') : tr('Leçon apprise')) + QuickQuests.sheet() + `${at !== 'guetter' ? '' : `<h3>${esc(tr('Face à Zeus'))}</h3>`}<p>${esc(BRINGS[at]() + (at !== 'guetter' ? '' : ' ' + fill(tr('Et {0} or de plus au départ.'), FEATS.renvoi.gold)))}</p><h3>${esc(tr('Ce que l\'on sait'))}</h3><p>${esc(SHEET[at][0]())}</p><h3>${esc(tr('Ce que le jeu invente'))}</h3><p>${esc(SHEET[at][1]())}</p></div>` + (at === 'ronde' && Athena3D.risen() ? main('temple', tr('Rejoindre Athéna')) + btn('court', esc(tr('Retour au sanctuaire')), 'mtp-later') : main('court', tr('Retour au sanctuaire')));
    if (phase === 'lost') return head(tr('C\'est perdu')) + say(says()) + say(Ronde3D.LOST[L.lost]() + ' ' + tr('Tout est à refaire : les trois morceaux changent de cachette.'), 'quick') + main('begin', tr('Recommencer')) + btn('court', esc(tr('Retour au sanctuaire')), 'mtp-later');
    return head(NAME[at]()) + say(says(), 'quick') + (L.done ? '' : board());
  }
  const sig = () => [at, phase, MFI18N.getLang(), MFQuests.count(QUEST), Athena3D.risen(), L ? [L.word && L.word.n, L.good, at === 'reflet' && L.round, L.done, at === 'ronde' && [L.god, L.body, L.hold, L.goal, L.eyes, Object.keys(L.seen).join('.'), Object.keys(L.items).join('.')].join()].join() : ''].join('|');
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
    if (name === 'temple') { if (Athena3D.risen()) { Sound.select(); MFUI.mode = 'pronaia'; } return; } if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { begin(); Sound.select(); } else if (name === 'court') { court(); Sound.select(); } else if (name === 'quick') quick();
    else if (phase === 'play') actLesson(L, name, id);
    render();
  }
  function back() { Sound.select(); if (at) { court(); render(); } else MFUI.mode = 'defis'; }
  /* What the rules have just said, heard and shown. */
  function heard(k) {
    if (at === 'ronde') { if (k === 'home') Sound.quest('give'); else if (k === 'missed') Sound.quest('jugement'); else if (k === 'caught' || k === 'bolt' || k === 'air') Sound.thunder(); else if (k === 'landed') Sound.quest('plant'); else if (k === 'found') Sound.quest('open'); else if (k === 'full' || k === 'nothing' || k === 'armed' || k === 'feet') Sound.error(); return; }
    if (k === 'good' || k === 'late' || k === 'wrong') strike(L.hit); if (k === 'good' || k === 'lit') Sound.quest('give'); else Sound.error();
  }

  /* --- The hand of the player, anywhere on the page: the shield --- */
  let hand = null, held = null, calm = 0;
  window.addEventListener('click', (e) => { if (e.timeStamp < calm && e.detail) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // the lesson may end under the finger: lifting it presses nothing
  const flat = (v) => { const p = v.project(cam); return [(p.x + 1) / 2 * window.innerWidth, (1 - p.y) / 2 * window.innerHeight]; };
  function lead(x) { actLesson(L, 'lead', '' + x); }
  /* The round: with a piece in his arms, the place under the mouse, or under the keyboard, is where he would throw it. */
  function aiming() {
    const b = rounds() && L.hold && L.god !== 'look' && pageEl.querySelector(window.matchMedia('(hover: hover)').matches ? '.mtp-hide:hover, .mtp-hide:focus-visible' : '.mtp-hide:focus-visible'), id = b ? b.dataset.spot.slice(2) : ''; Ronde3D.aim(id !== 'athena' && id && LESSON_RULES.ronde.odds(L, LESSONS.ronde, id) > 0 ? id : '');
  }
  window.addEventListener('pointerdown', (e) => {
    if (hand || e.button > 0 || !e.target.closest || e.target.closest('.mfm-head, [data-act]') || !led()) return; held = e.pointerId; hand = { id: e.pointerId, x: e.clientX, y: e.clientY }; turnTo(e);
  });
  function turnTo(e) { const [x, y] = flat(V3(...SHIELD)), dx = e.clientX - x, dy = y - e.clientY; if (Math.hypot(dx, dy) > 14) lead(Math.max(-60, Math.min(90, Math.atan2(dx, dy) / RAD))); }
  window.addEventListener('pointermove', (e) => {
    if (!hand || hand.id !== e.pointerId || !led()) return; turnTo(e);
  });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (held === e.pointerId) { held = null; calm = e.timeStamp + 350; } if (!hand || hand.id !== e.pointerId) return; hand = null; });
  window.addEventListener('blur', () => { hand = null; keys = {}; }); window.addEventListener('contextmenu', (e) => { if (hand) e.preventDefault(); });
  let keys = {};   // on a keyboard: the arrows lead
  window.addEventListener('keydown', (e) => { if (e.key === ' ' && at === 'ronde' && phase === 'play' && L && !L.done && MFUI.mode === 'delphes') { e.preventDefault(); if (!e.repeat) act('round'); return; } if (!led()) return; if (/^Arrow/.test(e.key)) keys[e.key] = 1; else return; e.preventDefault(); }); window.addEventListener('keyup', (e) => { delete keys[e.key]; });
  function typed(dt) {
    const x = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0), y = (keys.ArrowUp || 0) - (keys.ArrowDown || 0); if (!x && !y || !led()) return;
    lead(L.aim + (x - y) * 45 * dt);
  }

  /* --- The place. A person is 1.1 high. --- */
  const HOME = [0.1, 4.4], LOOM = [-5.1, 1.2], EASEL = [-3.1, 4.5], SHIELD = [-3, 1.15, 4.6], TALL = 0.56;
  /* Where the light must go: at LESSONS.reflet.rounds[].way degrees, on a column or a base. [way, model, height it stands at, height of the model] */
  const PRIZE = [[82, 'socle', 0.8, 0.7], [60, 'votif', 0, 2.24], [74, 'votif', 0, 2.24], [52, 'votif', 0, 2.24]].map(([way, model, y, h]) => { const up = y + h + 0.74, d = (up - SHIELD[1]) / Math.cos(way * RAD); return { way: way, model: model, y: y, top: y + h, x: SHIELD[0] + d * Math.sin(way * RAD), up: up, d: d }; });
  /* c: middle of what must be seen ; w, h: half sizes across and up the picture ; from: where the camera looks from ; tall: on a screen held upright ; near: how far in front of the middle things begin to be drawn. */
  const SPOT = {
    cour: { c: [-1.4, 1.3, 0], w: 11.6, h: 6.6, from: [-0.42, 0.72, 1], tall: { c: [-3.7, 1.3, 1.2], w: 9.4, h: 9, from: [-0.24, 1.05, 1] } },
    ronde: { c: [0.1, 4.5, -2.4], w: 13.2, h: 8.9, from: [-0.08, 0.54, 1], tall: { c: [0.9, 3.6, -2], w: 13, h: 10, from: [-0.05, 0.72, 1] }, label: [-0.1, 2.7, -1.6] },
    guetter: { c: [-46, 8.6, -2], w: 12, h: 8, from: [36, -5.6, 7.5], near: 34.5, tall: { w: 7.4, h: 10, from: [36, -5.6, 7.5], near: 34.5 }, stand: [-12.1, 5.3], face: [-46, -2], label: [-11.4, 2.2, 5] },
    reflet: { c: [0.7, 2.0, SHIELD[2]], w: 5.4, h: 2.5, from: [0.02, 0.14, 1], tall: { c: [0.9, 2.2, SHIELD[2]], w: 4.9, h: 3, from: [0.02, 0.2, 1] }, stand: [SHIELD[0] - 0.62, SHIELD[2] - 0.35], face: [6, 4.4], label: [EASEL[0], 1.95, EASEL[1]] },
    athena: { label: [-9.6, 3.1, 1.7] },
  };
  let S = null, cam = null, sun = null, sky = null, ready = false, asked = false, free = null, her = null, view = null, goal = 'cour', t = 0, clouds = [], bolt = null, flash = 0, storm = 0, shade = 0;
  let near = [], shield = null, easel = null, beams = null, prizes = null;
  const box = V3(), LOOK = V3();
  function build(place, arms, plants, man, round, bird, he, she, pieces) {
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
    // the beams, the prizes
    prizes = new THREE.Group(); S.add(prizes); for (const p of PRIZE) { put(place, p.model, p.x, p.y, SHIELD[2], { in: prizes }); p.g = put(place, 'trepied', p.x, p.top, SHIELD[2], { in: prizes, s: 0.8 }); p.g.traverse((o) => { if (o.isMesh) { p.m = o.material = sculptPaint({ emissive: '#ffcf6a', emissiveIntensity: 0 }); } }); }
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 4; const g2 = cv.getContext('2d'), gr = g2.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 4); const soft = new THREE.CanvasTexture(cv);
    beams = [0, 1].map((i) => { const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: soft, color: i ? '#ffd873' : '#fff0b8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.position.set(SHIELD[0], SHIELD[1], SHIELD[2] + 0.02 * i); prizes.add(m); return m; });
    Ronde3D.build(S, put, round, plants, bird, he, she, pieces); her = person(man, HOME, 0, 1.1); her.g.children[0].position.y = Trainee3D.GROUND * TALL; her.body = Trainee3D.limbs(her.g.children[0]); her.p = 0; view = null; ready = true; court(); if (pageEl) pageEl.classList.add('is-ready'); render();
  }
  /* The shield on its easel, or in the hands of the trainee: bronze, then the Aegis once its pieces are one. */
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
    const q = her.g.position; let yaw = null, name = 'stand';
    if (her.to) { const dx = her.to[0] - q.x, dz = her.to[1] - q.z, d = Math.hypot(dx, dz), go = 2.7 * dt; her.p += go / 1.05; name = 'march'; if (d <= go) { q.x = her.to[0]; q.z = her.to[1]; her.to = null; } else { q.x += dx / d * go; q.z += dz / d * go; yaw = Math.atan2(dx, dz); } }
    else { const f = at && SPOT[at].face || [q.x - 2, 12]; yaw = Math.atan2(f[0] - q.x, f[1] - q.z); }
    her.g.rotation.y += angle(yaw - her.g.rotation.y) * Math.min(1, dt * 9); if (at === 'reflet' && !her.to) name = 'shield'; Trainee3D.pose(her.body, name, dt, { p: her.p, reach: [0.55, 0.42] }); her.g.updateMatrixWorld(true);
  }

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
  function mirroring(dt) {
    const on = at === 'reflet', K = LESSONS.reflet, play = on && L && phase === 'play'; prizes.visible = on; const lit = play ? L.lit : on ? 1 : 0; shade += ((on ? 1 - lit : 0) - shade) * Math.min(1, dt * 8);
    const turn = play ? L.turn : 20, from = play ? L.from : -40, out = 2 * turn - from, good = play && LESSON_RULES.reflet.good(L, K), now = play && PRIZE.find((p) => p.way === L.way);
    if (on && !her.to) { shield.position.set(...SHIELD); shield.rotation.set(-90 * RAD + 0.42, 0, 0); shield.rotation.order = 'ZXY'; shield.rotation.z = -turn * RAD; shield.scale.setScalar(1.25); } else { shield.position.set(EASEL[0], 0.86, EASEL[1] + 0.17); shield.rotation.order = 'XYZ'; shield.rotation.set(-0.2, 0, 0); shield.scale.setScalar(1); }
    shield.gold.visible = MFQuests.marked(QUEST, 'fused'); shield.bronze.visible = !shield.gold.visible;
    beams.forEach((b, i) => { const a = i ? out : from, len = i ? (good ? now.d : 9) : 8; b.visible = play; b.rotation.z = -a * RAD; b.scale.set(i ? 0.34 : 0.42, len, 1); b.material.opacity = lit * (i ? (good ? 0.95 : 0.6) : 0.55); });
    for (const p of PRIZE) { const want = p === now ? 0.16 + (good && lit > 0.5 ? 0.3 + 0.55 * L.held / K.hold : 0.1 * (1 + Math.sin(t * 4))) : 0; p.glow = (p.glow || 0) + (want - (p.glow || 0)) * Math.min(1, dt * 10); p.m.emissiveIntensity = p.glow; }
  }

  const DIR = 'assets/models/', get = (u) => new Promise((ok, no) => new THREE.GLTFLoader().load(DIR + u, ok, undefined, no));
  /* The shield, the Aegis and the altar of the god, also used by his challenge (js3d/feats3d.js). */
  let armsFile = null; const arms = () => armsFile || (armsFile = get('olympe/decor/egide.glb').catch((e) => { armsFile = null; throw e; }));
  /* The three pieces of the Aegis, here and in the temple of Athena (js3d/athena3d.js). */
  let findsFile = null; const finds = () => findsFile || (findsFile = get('olympe/decor/morceaux.glb').catch((e) => { findsFile = null; throw e; }));
  function load() {
    asked = true; Promise.all([get('olympe/decor/delphes.glb'), arms(), get('olympe/decor/decor.glb'), get('olympe/creatures/hoplite_citoyen.glb'), get('olympe/decor/ronde.glb'), get('khemet/creatures/aigle.glb'), get('olympe/decor/zeus.glb'), get('olympe/decor/hera.glb'), finds()]).then((l) => build(...l)).catch((e) => { asked = false; MFReport.send('modele', 'delphes', String(e && e.message || e)); if (MFUI.mode !== 'delphes') return; MFUI.mode = 'defis'; toast(tr('Delphes n\'a pas pu s\'ouvrir. Vérifiez votre connexion.')); MFUI.toastT = 4; });
  }

  /* --- The camera, as in the temple: what must be seen fits in the part of the screen that the panel leaves free --- */
  function room() {
    if (free) return free; const W = window.innerWidth, H = window.innerHeight, p = pageEl && pageEl.querySelector('.mtp-panel'), r = p && p.getBoundingClientRect(), h = pageEl && pageEl.querySelector('.mfm-head').getBoundingClientRect();
    free = { x: 0, y: h ? h.bottom : 0, w: W, h: H, W: W, H: H }; if (r && r.width < W * 0.8) free.w = r.left; free.h = (r && r.width >= W * 0.8 ? r.top : H) - free.y; free.h = Math.max(120, free.h); return free;
  }
  function frame(dt) {
    const R = room(), G = SPOT[goal], F = upright() && G.tall ? Object.assign({}, G, G.tall) : G, k = Math.tan(cam.fov * Math.PI / 360), c = F.c;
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
    if (!L || phase !== 'play') return; const b = pageEl.querySelector('.mtp-bar b'), k = at === 'reflet' ? L.held / LESSONS.reflet.hold : 0; if (b) b.style.transform = `scaleX(${clamp01(k).toFixed(3)})`; const s = pageEl.querySelector('.mtp-hand'); if (s) s.setAttribute('aria-valuenow', Math.round(L.turn));
  }
  /* Every image. on: this page is shown. dt: s since the last one. */
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = null; if (ready) court(); at = phase = ''; L = null; } return; }
    if (!was) { was = true; view = null; if (ready) court(); hctx.clearRect(0, 0, hctx.canvas.width, hctx.canvas.height); if (!ready && !asked) load(); }
    if (!ready || !pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt; if (window.innerWidth !== (free && free.W) || window.innerHeight !== free.H) free = null;
    if (hand && !led()) hand = null; aiming(); typed(dt);
    if (L && phase === 'play') {
      if (L.done) { if ((result -= dt) <= 0) finish(); } else { stepLesson(L, dt); if (L.done) { result = L.lost ? 0 : at === 'ronde' ? 2.4 : 1.4; hand = null; } }
      const n = L.word ? L.word.n : 0; if (n !== (L.told || 0)) { L.told = n; heard(L.word.k); }
    }
    if (sig() !== shown) render(); stepHer(dt); Ronde3D.draw(at === 'ronde', phase === 'intro' ? null : L, her, at === 'ronde' && L ? L.got : MFQuests.marked(QUEST, 'fused') ? [] : home(), dt, t); watching(dt); mirroring(dt); shine(); frame(dt); pin(); gauges(); renderer.render(S, cam);
  }
  return { page: page, painted: painted, act: act, back: back, draw: draw, arms: arms, finds: finds, NAME: NAME, BRINGS: BRINGS, state: () => ({ her: her && her.g.position.toArray().concat(her.g.scale.x, her.name), at: at, phase: phase, L: L, ready: ready }) };
})();
