/* =====================================================================
 * Myths Fight 3D — delphes3d.js
 * The sanctuary of Delphi (docs/20 « Le sanctuaire de Delphes »): where the quests of Olympus are played, outside of any match. Same shape as the temple of Heliopolis (js3d/temple3d.js), whose page it shares (assets/ui/menus/temple.css).
 * Here, the first half of « L'Égide d'Athéna », against Zeus: a trainee gathers its three pieces in one go while the god looks elsewhere (« La fausse ronde », js3d/ronde3d.js). Then Athena waits in her temple (js3d/athena3d.js).
 * Then the four lessons against Eris (« La pomme d'or »), one quest at a time (`taught`): js3d/discorde3d.js (W) has their words, their gestures and their things ; this file lends it the place, the page and the camera.
 * Rules of the lessons: js/lessons-olympe.js ; numbers: LESSONS ; what they bring: FEATS.renvoi (js/data.js). Models: assets/models/sources/decor/delphes.py.
 * ===================================================================== */
const Delphes3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), V3 = (x, y, z) => new THREE.Vector3(x, y, z), QUEST = 'egide', SKY = 'olympe';   // QUEST: the Aegis, whose words and pieces are in this file
  const home = () => QUESTS[QUEST].finds.filter((id) => MFQuests.has(QUEST, id));   // home: the pieces of the Aegis already brought back

  /* The quest whose door the player pushed, even long after it was completed ; else the first one still useful, else the last one opened. */
  let wish = '', eris = false; const HERE = () => Object.keys(QUESTS).filter((id) => QUESTS[id].place === 'delphes'), taught = () => wish || HERE().find((id) => MFQuests.isOpen(id) && MFQuests.needed(id)) || HERE().filter((id) => MFQuests.isOpen(id)).pop() || QUEST;
  function choose(id) { wish = QUESTS[id] && QUESTS[id].place === 'delphes' && MFQuests.isOpen(id) ? id : ''; }

  /* --- Words --- */
  const NAME = { ronde: () => tr('La fausse ronde'), athena: () => tr('Le temple d\'Athéna') };
  /* The rules, before the round: what is wanted, one thing to do at a time, how it is lost. */
  const GOAL = () => tr('Rapportez dans mon temple les trois morceaux de mon bouclier, sans que mon père s\'en aperçoive.');
  const STEPS = [
    ['ask', () => tr('Zeus regarde ailleurs'), () => tr('Touchez une cachette, marquée « ? ». Le stagiaire y court, fouille, puis reprend sa ronde.')],
    ['home', () => tr('Le stagiaire a un morceau'), () => tr('Touchez mon temple, à gauche, sous la flèche. Il l\'y rapporte.')],
    ['eye', () => tr('Zeus dit « Hm ? »'), () => tr('Il va regarder ! Les cachettes servent de cibles : touchez-en une, et le stagiaire y lance le morceau.')],
    ['lance', () => tr('Ses bras sont vides'), () => tr('Touchez sa lance, plantée à son poste. Il court la reprendre et fait semblant de monter la garde.')],
  ];
  const LOSE = () => tr('C\'est perdu si Zeus voit un morceau, ou s\'il surprend trois fois le stagiaire hors de sa ronde.');
  const BRINGS = {
    ronde: () => tr('Il faut l\'Égide entière pour détourner la foudre de mon père. Vous avez déjà retrouvé ses trois morceaux.'),
    next: () => tr('Les trois morceaux sont à l\'abri dans mon temple. Rejoignez-moi : il reste à les réunir.'),
  };
  /* The note of the mythologist (js3d/archives.js). Sources: docs/20. */
  const SHEET = {
    ronde: () => tr('L\'Iliade décrit l\'Égide avec ses franges et la tête de la Gorgone. Un auteur tardif raconte que Zeus la tailla dans la peau de la chèvre Amalthée, qui l\'avait nourri. Dans l\'Iliade aussi, Héra détourne l\'attention de Zeus, puis il s\'endort. Et l\'aigle est bien son oiseau.'),
  };
  Archives.keep('olympe', SHEET);
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = {
    athena: line('M3 21h18M5 21V10M9.700 21V10M14.300 21V10M19 21V10M3 10l9-6 9 6z'),
    lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3), lancer: line('M4 19C5 7 15 4 20 13M20 7v6h-6', 2.4), cible: line('M12 3v4M12 17v4M3 12h4M17 12h4M12 7.500a4.500 4.500 0 1 0 .1 0z', 2.4) + '<circle cx="12" cy="12" r="1.600" fill="currentColor"/>',
  };

  /* --- State --- */
  let at = '', phase = '', L = null, pageEl = null, was = false, shown = '', result = 0;   // at: 'ronde', or '' in the sanctuary ; phase: intro, play, sheet ; result: s the end of the round stays in sight before its sheet
  const rounds = () => typeof MFUI !== 'undefined' && MFUI.mode === 'delphes' && at === 'ronde' && phase === 'play' && L && !L.done;
  function go(id) { if (id !== 'ronde') return false; leave(); at = goal = id; phase = 'intro'; L = null; her.to = null; her.g.scale.setScalar(Ronde3D.BIG * (upright() ? 1.25 : 1)); return true; }
  /* Back from the terraces above: the walk home is not shown. */
  function leave() { if (at !== 'ronde') return; Ronde3D.reset(); her.g.scale.setScalar(1); her.g.position.set(HOME[0], 0, HOME[1]); her.g.rotation.y = 0; for (const [m, c] of her.cloth) m.color.copy(c); }
  function court() { leave(); at = phase = ''; L = null; if (eris) { W.court(); return; } walk(HOME); goal = 'cour'; }
  const rng = () => Math.random();
  const whole = () => home().length >= QUESTS[QUEST].finds.length;   // the Aegis is found, all three pieces in the same round: it can be played again, for the fun of it
  function begin() { L = startLesson(at, rng); phase = 'play'; Ronde3D.reset(); her.g.position.set(...LESSON_RULES.ronde.spot(L, LESSONS.ronde)); }
  /* Alpha: the link « Terminer l'épreuve » (QuickQuests, js/quests.js), also when the round is lost. */
  function quick() { if (!ALPHA.quickQuests || ['intro', 'play', 'lost'].indexOf(phase) < 0) return; if (!L || L.lost) begin(); endLesson(L); finish(); }
  function finish() { if (L.lost) { phase = 'lost'; Sound.quest('jugement'); return; } phase = 'sheet'; for (const p of QUESTS[QUEST].finds) MFQuests.find(QUEST, p); MFQuests.learn(QUEST, 'ronde'); Sound.quest('won'); }

  /* --- The page --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  function spots() {
    if (eris) return W.spots();
    if (!at) return btn('go:ronde', `<i>${svg(whole() ? ICON.done : Ronde3D.ICON.lance)}</i><b>${esc(NAME.ronde())}</b>`, 'mtp-place ' + (whole() ? 'is-done' : 'is-next'), ' data-spot="ronde"') + (() => { const ok = MFQuests.marked(QUEST, 'fused'), can = Athena3D.risen();
      return btn('temple:athena', `<i>${svg(ICON[ok ? 'done' : can ? 'athena' : 'lock'])}</i><b>${esc(NAME.athena())}</b>${can ? '' : `<small>${esc(fill(tr('Après « {0} »'), NAME.ronde()))}</small>`}`, 'mtp-place' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="athena"${can ? '' : ' disabled'}`); })();
    if (at === 'ronde' && phase === 'intro') return Ronde3D.places().map((h) => `<span class="mtp-hide is-shown${h === 'athena' ? ' is-home' : ''}" data-spot="h-${h}" aria-hidden="true">${ARROW}<i>${svg(Ronde3D.ICON[h === 'athena' ? 'home' : 'ask'])}</i>${h === 'athena' ? TEMPLE() : ''}</span>`).join('');
    if (at === 'ronde' && phase === 'play' && !L.done) return (Ronde3D.planted(L) ? btn('round', L.god === 'warn' && !L.hold ? ARROW : '', 'mtp-spear', ` data-spot="h-lance" aria-label="${esc(tr('Sa lance : reprendre la ronde'))}" title="${esc(tr('Sa lance : reprendre la ronde'))}"`) : '') + Ronde3D.places().map((h) => { const k = h === 'athena' ? 'home' : Ronde3D.known(L, h), aim = Ronde3D.target(L, h), search = L.body === 'search' && L.near === h, name = Ronde3D.PLACE[h]() + (k === 'none' ? ', ' + tr('rien') : Ronde3D.PIECE[k] ? ', ' + Ronde3D.PIECE[k]() : ''); return btn('hide:' + h, (Ronde3D.pointed(L, h) ? ARROW : '') + `<i>${svg(aim ? ICON.cible : Ronde3D.ICON[k || 'ask'])}</i>` + (search ? '<u class="mtp-load"><b></b></u>' : '') + (h === 'athena' ? TEMPLE() : ''), 'mtp-hide' + (aim ? ' is-target' : k ? ' is-' + (Ronde3D.PIECE[k] ? 'piece' : k) : '') + (L.goal === h || search ? ' is-goal' : '') + (h === 'athena' && L.hold && L.god !== 'warn' ? ' is-called' : ''), ` data-spot="h-${h}" aria-label="${esc(name)}" title="${esc(name)}"`); }).join('');
    return '';
  }
  /* The arrow over what to touch, and the name under the temple. */
  const ARROW = `<em class="mtp-arrow">${svg('<path d="M8 2h8v10h5l-9 10-9-10h5z" fill="currentColor" stroke="#2A1018" stroke-width="1.600" stroke-linejoin="round"/>')}</em>`, TEMPLE = () => `<s>${esc(Ronde3D.PLACE.athena())}</s>`;
  const tie = (t) => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');   // French punctuation never starts a line
  function board() {
    const K = LESSONS.ronde, eyes = fill(tr('Méfiance de Zeus : {0} sur {1}'), L.eyes, K.eyes), now = Ronde3D.now(L); return `<div class="mtp-watch"><div class="mtp-found">${K.pieces.map((p) => `<i class="${L.got.indexOf(p) >= 0 ? 'is-on' : L.hold === p ? 'is-held' : ''}" title="${esc(Ronde3D.PIECE[p]())}">${svg(Ronde3D.ICON[p])}</i>`).join('')}</div><div class="mtp-eyes" role="img" aria-label="${esc(eyes)}" title="${esc(eyes)}">${Array.from({ length: K.eyes }, (_, i) => `<i${i < L.eyes ? ' class="is-on"' : ''}>${svg(Ronde3D.ICON.eye)}</i>`).join('')}</div></div>` + `<div class="mtp-now${L.god === 'warn' ? ' is-warn' : ''}" role="status">${svg(ICON[now[0]] || Ronde3D.ICON[now[0]])}<b>${esc(tie(now[1]))}</b></div>`;
  }
  const head = (t) => `<header><img src="assets/ui/menus/athena.jpg" alt="" draggable="false"><div><small>${esc(tr('Athéna'))}</small><h2>${esc(tie(t))}</h2></div></header>`, say = (t) => `<p aria-live="polite">${esc(tie(t))}</p>`;
  /* The lessons against Eris. */
  const W = DiscordLessons({ esc: (s) => esc(tie(String(s))), fill: fill, line: line, svg: svg, V3: V3, btn: btn, main: main, head: head, say: say, on: () => eris, walk: (to) => walk(to), aim: (id) => { goal = id; }, angle: (d) => angle(d), render: () => render() });
  Object.assign(NAME, W.NAME); Object.assign(BRINGS, W.BRINGS);
  function trialButton() { const l = trialsOf(SKY), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen(SKY, i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="${SKY}.${i}">${esc(tr('Défier Zeus'))}</button>` : ''; }
  const says = () => Ronde3D.says(L);
  function panel() {
    if (eris) return W.panel();
    if (!at) return head(tr('Bienvenue')) + (MFQuests.marked(QUEST, 'fused') ? say(tr('L\'Égide est entière, et vous savez la tenir. Allez rendre sa foudre à mon père.')) + trialButton() : Athena3D.risen() ? say(tr('J\'ai les trois morceaux. Je vous attends dans mon temple. Prenez votre temps. Enfin, pas trop.')) + main('temple', tr('Rejoindre Athéna')) : say(tr('J\'ai caché mon bouclier ici, à Delphes, en trois morceaux. Mon père surveille d\'en haut. Pour les récupérer, on m\'a envoyé un garde : le stagiaire.')) + main('go:ronde', NAME.ronde()));
    if (phase === 'intro') return head(NAME[at]()) + say(GOAL()) + `<ol class="mtp-steps">${STEPS.map(([i, when, what]) => `<li>${svg(Ronde3D.ICON[i])}<div><b>${esc(tie(when()))}</b><span>${esc(tie(what()))}</span></div></li>`).join('')}</ol><p class="mtp-lose">${esc(LOSE())}</p>` + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(tr('L\'Égide retrouvée')) + `<div class="mtp-sheet"><p>${esc(BRINGS.next())}</p><h3>${esc(tr('Face à Zeus'))}</h3><p>${esc(BRINGS.ronde() + ' ' + fill(tr('Et {0} or de plus au départ.'), FEATS.renvoi.gold))}</p>${Archives.sheet('olympe', 'ronde', SHEET.ronde())}</div>` + main('temple', tr('Rejoindre Athéna')) + btn('court', esc(tr('Retour au sanctuaire')), 'mtp-later');
    if (phase === 'lost') return head(tr('C\'est perdu')) + say(says()) + say(Ronde3D.LOST[L.lost]() + ' ' + tr('Tout est à refaire : les trois morceaux changent de cachette.')) + main('begin', tr('Recommencer')) + btn('court', esc(tr('Retour au sanctuaire')), 'mtp-later');
    return head(NAME[at]()) + say(says()) + (L.done ? '' : board());
  }
  const now = () => (eris ? W.state() : { at: at, phase: phase, L: L });
  const sig = () => (eris ? W.sig() + MFI18N.getLang() : sigRound()), sigRound = () => [at, phase, MFI18N.getLang(), MFQuests.count(QUEST), Athena3D.risen(), L ? [L.word && L.word.n, L.done, [L.god, L.body, L.hold, L.goal, L.eyes, L.toss ? L.toss.to : '', Object.keys(L.seen).join('.'), Object.keys(L.items).join('.')].join()].join() : ''].join('|');
  function render() {
    if (!pageEl) return; shown = sig(); const f = document.activeElement, id = f && pageEl.contains(f) ? f.dataset.id || f.dataset.tap || f.className : '', N = now(), where = N.at + N.phase, hold = pageEl.querySelector('.mtp-spots'), s = spots();
    pageEl.querySelector('.mtp-panel').innerHTML = panel() + QuickQuests.lesson(N.phase, N.L); if (hold.dataset.s !== s) { hold.dataset.s = ''; hold.innerHTML = s; hold.dataset.s = s; } pageEl.dataset.at = N.at || 'cour'; pageEl.dataset.phase = N.phase;
    if (id) { const b = [...pageEl.querySelectorAll('[data-act], [data-tap]')].find((e) => (e.dataset.id || e.dataset.tap || e.className) === id && !e.disabled) || (where !== render.last && pageEl.querySelector('.mtp-panel .mfm-play')); if (b) b.focus({ preventScroll: true }); }
    render.last = where; free = null;
  }
  const page = () => (eris = taught() !== QUEST, `<div class="mtp is-delphes${eris ? ' mde' : ''}" data-at="cour"><div class="mtp-cover"><img src="assets/ui/menus/bg-olympe.jpg" alt="" draggable="false"></div><div class="mtp-spots"></div><p class="mtp-cry" aria-hidden="true"></p><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Delphes'))}</h1></header><section class="mtp-panel"></section></div>`);
  function painted(stage) { pageEl = stage.querySelector('.mtp'); if (ready) pageEl.classList.add('is-ready'); render(); }
  function act(cmd) {
    if (!ready) return; if (eris) { W.act(cmd); render(); return; } const [name, id] = cmd.split(':');
    if (name === 'temple') { if (Athena3D.risen()) { Sound.select(); MFUI.mode = 'pronaia'; } return; } if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { begin(); Sound.select(); } else if (name === 'court') { court(); Sound.select(); } else if (name === 'quick') quick();
    else if (phase === 'play') actLesson(L, name, id);
    render();
  }
  function back() { Sound.select(); if (now().at) { court(); render(); } else MFUI.mode = 'journal'; }
  /* What the rules have just said, heard and shown. */
  function heard(k) {
    if (k === 'home') Sound.quest('give'); else if (k === 'missed') Sound.quest('jugement'); else if (k === 'caught' || k === 'bolt' || k === 'air') Sound.thunder(); else if (k === 'landed') Sound.quest('plant'); else if (k === 'found') Sound.quest('open'); else if (k === 'full' || k === 'nothing' || k === 'armed' || k === 'feet') Sound.error();
  }

  /* The round: with a piece in his arms, the place under the mouse, or under the keyboard, is where he would throw it. */
  function aiming() {
    Ronde3D.over(rounds() && !!pageEl.querySelector('.mtp-spear:hover, .mtp-spear:focus-visible'));
    const b = rounds() && L.hold && L.god !== 'look' && pageEl.querySelector(window.matchMedia('(hover: hover)').matches ? '.mtp-hide:hover, .mtp-hide:focus-visible' : '.mtp-hide:focus-visible'), id = b ? b.dataset.spot.slice(2) : ''; Ronde3D.aim(id !== 'athena' && id && LESSON_RULES.ronde.odds(L, LESSONS.ronde, id) > 0 ? id : '');
  }
  window.addEventListener('keydown', (e) => { if (e.key !== ' ' || !rounds()) return; e.preventDefault(); if (!e.repeat) act('round'); });

  /* --- The place. A person is 1.1 high. --- */
  const HOME = [0.1, 4.4], LOOM = [-5.1, 1.2], EASEL = [-3.1, 4.5], TALL = 0.56;
  /* c: middle of what must be seen ; w, h: half sizes across and up the picture ; from: where the camera looks from ; tall: on a screen held upright. */
  const SPOT = {
    cour: { c: [-1.4, 1.3, 0], w: 11.6, h: 6.6, from: [-0.42, 0.72, 1], tall: { c: [-3.7, 1.3, 1.2], w: 9.4, h: 9, from: [-0.24, 1.05, 1] } },
    ronde: { c: [0.1, 4.5, -2.4], w: 13.2, h: 8.9, from: [-0.08, 0.54, 1], tall: { c: [0.9, 3.6, -2], w: 13, h: 10, from: [-0.05, 0.72, 1] }, label: [-0.1, 2.7, -1.6] },
    athena: { label: [-9.6, 3.1, 1.7] },
  };
  let S = null, cam = null, sun = null, sky = null, ready = false, asked = false, free = null, her = null, view = null, goal = 'cour', t = 0, shield = null;
  const box = V3(), LOOK = V3();
  Object.assign(SPOT, W.SPOT); const only = [];   // only: what belongs to the tale of the Aegis
  function build(place, arms, plants, man, round, bird, he, she, pieces, feast, strife) {
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.5, 260); sky = new THREE.HemisphereLight('#dbe8fb', '#8a7a58', 0.6); sun = new THREE.DirectionalLight('#ffe9c4', 0.85); sun.castShadow = true; sun.position.set(-15, 26, 20);
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 1; c.far = 80; S.add(sky, sun, sun.target); S.background = new THREE.Color('#b9d8ec'); S.fog = new THREE.Fog('#b9d8ec', 45, 190);
    const take = Temple3D.take, put = (lib, name, x, y, z, o) => { const m = take(lib, name), k = Object.assign({ r: 0, s: 1 }, o), g = new THREE.Group(); g.add(m); g.position.set(x, y, z); g.rotation.y = k.r; g.scale.setScalar(k.s); (k.in || S).add(g); return g; };
    const far = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshLambertMaterial({ color: '#8d9a63' })); far.rotation.x = -Math.PI / 2; far.position.y = -15.2; S.add(far);
    put(place, 'pente', 0, 0, 0); put(place, 'terrasses', 0, 0, 0); put(place, 'athena', -9.7, 0, 1.7); put(place, 'apollon', -4.7, 1.6, -8.4); put(place, 'salle', 7.6, 1.6, -9.6); put(place, 'tresor', 8.8, 0.8, 1.4); put(place, 'omphalos', 0.6, 1.6, -5.4); put(place, 'autel', 3.4, 1.6, -5.2); put(place, 'crete', -62, -14.8, -46, { r: 0.9, s: 1.15 });
    put(place, 'trepied', -7.6, 0, -0.6, { s: 1.1 }); put(place, 'trepied', 2.1, 1.6, -7); put(place, 'trepied', 5.8, 0.8, 4.9);
    only.push(put(place, 'metier', LOOM[0], 0, LOOM[1]), put(place, 'chevalet', EASEL[0], 0, EASEL[1])); arsenal(arms); only.push(shield); W.build(S, feast, strife, man);
    for (const [n, x, y, z, s] of [['olive', -11.9, 0, -0.5, 1.15], ['olive2', -3.2, 0, -1.7, 1.2], ['cypress', -7.4, 0, 6.9, 1], ['cypress', 12.2, 0.8, 5.2, 1.05], ['cypress', 12.3, 0.8, -0.6, 0.95], ['olive', 5.9, 0.8, -0.8, 1], ['cypress', 12.4, 1.6, -4, 1.1], ['cypress', -0.6, 1.6, -12.2, 1.25], ['cypress', 1.3, 1.6, -12.4, 1.1], ['olive2', 2.5, 1.6, -11, 1.2], ['oleander', -2.9, 0, 6.9, 0.8], ['oleander', 3.4, 0, 6.8, 0.8], ['oleander', 3.3, 0, 0.8, 0.7], ['lavender', -5.9, 0, 7, 0.9], ['lavender', -9.5, 0, 7, 0.9], ['oleander', 6.3, 1.6, -4, 0.8], ['lavender', 9, 1.6, -3.7, 1]]) put(plants, n, x, y, z, { s: s, r: x * 3 + z });
    for (const [n, x, y, z, s] of [['olive', -16, -4.2, 6, 1.3], ['olive2', -17, -3.7, 0, 1.3], ['cypress', -18.5, -5, -6, 1.4], ['olive', -5, -4.4, 11.5, 1.3], ['olive2', 9, -3.4, 10, 1.3], ['cypress', 17, -2, 3, 1.4], ['olive', 18, -1.6, -5, 1.3]]) put(plants, n, x, y, z, { s: s, r: x });
    for (const [n, x, z, s, r] of [['mountain', -95, -105, 1.7, 0], ['mountain2', -30, -120, 1.8, 1], ['mountain2', 95, -80, 1.7, 2], ['mountain', -130, -20, 1.6, 3]]) put(plants, n, x, -16, z, { s: s, r: r });
    Ronde3D.build(S, put, round, plants, bird, he, she, pieces); her = person(man, HOME, 0, 1.1); her.g.children[0].position.y = Trainee3D.GROUND * TALL; her.body = Trainee3D.limbs(her.g.children[0]); her.p = 0; view = null; ready = true; court(); if (pageEl) pageEl.classList.add('is-ready'); render();
  }
  /* The shield on its easel: bronze, then the Aegis once its pieces are one. */
  function arsenal(lib) { shield = new THREE.Group(); shield.bronze = Temple3D.take(lib, 'bouclier'); shield.gold = Temple3D.take(lib, 'egide'); shield.add(shield.bronze, shield.gold); shield.position.set(EASEL[0], 0.86, EASEL[1] + 0.17); shield.rotation.x = -0.2; S.add(shield); }
  function person(gltf, to, yaw, tall) {
    const body = THREE.SkeletonUtils.clone(gltf.scene), g = new THREE.Group(), cloth = []; body.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(body); body.scale.multiplyScalar(tall === 1.1 ? TALL : tall / Math.max(0.1, b.max.y - b.min.y));
    body.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; m.material = m.material.clone(); m.material.side = THREE.DoubleSide; if (m.material.userData.mfDisplayTexture && m.material.map) m.material.map.encoding = THREE.LinearEncoding; cloth.push([m.material, m.material.color.clone(), m.material.emissive && m.material.emissive.clone()]); });
    g.add(body); g.position.set(to[0], 0, to[1]); g.rotation.y = yaw; S.add(g); const mix = new THREE.AnimationMixer(body), clip = (n) => mix.clipAction(gltf.animations.find((a) => a.name === n)); if (tall === 1.1) return { g: g, to: null, cloth: cloth };   // the trainee: js3d/trainee3d.js poses him
    const p = { g: g, mix: mix, idle: clip('Idle'), walk: clip('Walk'), to: null, on: null, cloth: cloth }; p.on = p.idle; p.idle.play(); mix.update(0.1); return p;
  }
  function walk(to) { if (her) her.to = to; }
  const angle = (d) => { d %= Math.PI * 2; return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
  function stepHer(dt) {
    if (eris && W.pose(her, dt)) return; if (at === 'ronde' && L && phase !== 'intro') { Ronde3D.trainee(L, her, dt, t); return; }
    const q = her.g.position; let yaw = null, name = 'stand';
    if (her.to) { const dx = her.to[0] - q.x, dz = her.to[1] - q.z, d = Math.hypot(dx, dz), run = d > (her.v > 1.3 ? 0.7 : 1.6); her.v = (her.v || 0) + ((run ? 2.5 : 0.9) - (her.v || 0)) * Math.min(1, dt * 7); const go = her.v * dt; name = her.v > 1.3 ? 'run' : 'march'; her.p += go / (Trainee3D.STEP[name] * TALL); if (d <= go) { q.x = her.to[0]; q.z = her.to[1]; her.to = null; } else { q.x += dx / d * go; q.z += dz / d * go; yaw = Math.atan2(dx, dz); } }
    else { her.v = 0; yaw = Math.atan2(-2, 12 - q.z); }
    her.g.rotation.y += angle(yaw - her.g.rotation.y) * Math.min(1, dt * 9); Trainee3D.pose(her.body, name, dt, { p: her.p }); her.g.updateMatrixWorld(true);
  }

  const upright = () => { const R = room(); return R.w < R.h * 0.95; };
  const DIR = 'assets/models/', get = (u) => new Promise((ok, no) => new THREE.GLTFLoader().load(DIR + u, ok, undefined, no));
  /* The shield, the Aegis and the altar of the god, also used by his challenge (js3d/feats3d.js). */
  let strifeFile = null; const discord = () => strifeFile || (strifeFile = get('olympe/decor/discorde.glb').catch((e) => { strifeFile = null; throw e; }));   // the apple of Eris and the flag, for her challenge and her lessons
  let armsFile = null; const arms = () => armsFile || (armsFile = get('olympe/decor/egide.glb').catch((e) => { armsFile = null; throw e; }));
  /* The three pieces of the Aegis, here and in the temple of Athena (js3d/athena3d.js). */
  let findsFile = null; const finds = () => findsFile || (findsFile = get('olympe/decor/morceaux.glb').catch((e) => { findsFile = null; throw e; }));
  function load() {
    asked = true; Promise.all([get('olympe/decor/delphes.glb'), arms(), get('olympe/decor/decor.glb'), get('olympe/creatures/hoplite_citoyen.glb'), get('olympe/decor/ronde.glb'), get('khemet/creatures/aigle.glb'), get('olympe/decor/zeus.glb'), get('olympe/decor/hera.glb'), finds(), get('olympe/decor/noces.glb'), discord()]).then((l) => build(...l)).catch((e) => { asked = false; MFReport.send('modele', 'delphes', String(e && e.message || e)); if (MFUI.mode !== 'delphes') return; MFUI.mode = 'defis'; toast(tr('Delphes n\'a pas pu s\'ouvrir. Vérifiez votre connexion.')); MFUI.toastT = 4; });
  }

  /* --- The camera, as in the temple: what must be seen fits in the part of the screen that the panel leaves free --- */
  function room() {
    if (free) return free; const W = window.innerWidth, H = window.innerHeight, p = pageEl && pageEl.querySelector('.mtp-panel'), r = p && p.getBoundingClientRect(), h = pageEl && pageEl.querySelector('.mfm-head').getBoundingClientRect();
    free = { x: 0, y: h ? h.bottom : 0, w: W, h: H, W: W, H: H }; if (r && r.width < W * 0.8) free.w = r.left; free.h = (r && r.width >= W * 0.8 ? r.top : H) - free.y; free.h = Math.max(120, free.h); return free;
  }
  function frame(dt) {
    const R = room(), G = SPOT[goal], F = upright() && G.tall ? Object.assign({}, G, G.tall) : G, k = Math.tan(cam.fov * Math.PI / 360), c = F.c;
    const d = Math.max(F.h / (k * R.h / R.H), F.w / (k * R.w / R.H)), dir = LOOK.set(...F.from).normalize(), want = [c[0], c[1], c[2], c[0] + dir.x * d, c[1] + dir.y * d, c[2] + dir.z * d, R.x + R.w / 2 - R.W / 2, R.y + R.h / 2 - R.H / 2];
    S.fog.near = d + 22; S.fog.far = d + 130; const s = view ? 1 - Math.exp(-dt * 3.2) : 1; view = want.map((v, i) => (view ? view[i] + (v - view[i]) * s : v));
    cam.position.set(view[3], view[4], view[5]); cam.aspect = R.W / R.H; cam.setViewOffset(R.W, R.H, -view[6], -view[7], R.W, R.H); cam.lookAt(view[0], view[1], view[2]); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  function pin() {
    const R = room(); for (const b of pageEl.querySelectorAll('[data-spot]')) { const id = b.dataset.spot; if (id.startsWith('w-')) box.set(...W.where(id.slice(2), b, cam, R.W, R.H)); else if (SPOT[id]) box.set(...SPOT[id].label); else box.copy(Ronde3D.label(id.slice(2))); box.project(cam); let x = (box.x + 1) / 2 * R.W, y = (1 - box.y) / 2 * R.H; if (id.startsWith('h-')) { const e = id === 'h-athena' ? 40 : 28; x = Math.max(28, Math.min(R.W - 28, x)); y = Math.max(28, Math.min(R.H - (upright() ? 28 : e), y)); } b.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }   // a hiding place never leaves the screen: a finger must reach it
    const name = pageEl.querySelector('.mtp-hide s'); if (name) { box.copy(Ronde3D.label('athena')).project(cam); name.style.marginLeft = Math.max(0, name.offsetWidth / 2 + 6 - Math.max(28, (box.x + 1) / 2 * R.W)).toFixed(0) + 'px'; }   // the name of the temple stays whole on a phone
    const spear = pageEl.querySelector('.mtp-spear'); if (spear) { const y = (h) => (1 - box.copy(Ronde3D.post()).setY(Ronde3D.post().y + h).project(cam).y) / 2 * R.H; spear.style.height = Math.max(60, y(0) - y(Ronde3D.long()) + 14).toFixed(0) + 'px'; }   // as tall as the spear itself
    const load = pageEl.querySelector('.mtp-load b'); if (load && L) load.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - L.wait / LESSONS.ronde.search)).toFixed(3)})`;
    const cry = pageEl.querySelector('.mtp-cry'), high = upright() ? 46 : 0, own = eris && W.cry(), text = own ? own.text : at === 'ronde' && L && phase === 'play' ? Ronde3D.cloudSays(L) : ''; if (cry.textContent !== text) cry.textContent = text; if (text) { const M = own || Ronde3D.mouth(L), w = cry.offsetWidth; box.copy(M.at).project(cam); const x = (box.x + 1) / 2 * R.W - (M.side < 0 ? w : M.side ? 0 : w / 2); cry.dataset.side = M.side; cry.style.transform = `translate(0, -50%) translate(${Math.max(R.x + 8, Math.min(R.x + R.w - w - 8, x)).toFixed(1)}px, ${Math.max(R.y + 18, (1 - box.y) / 2 * R.H - (M.side ? high : 0)).toFixed(1)}px)`; }
  }
  function shine() { sun.intensity = 0.72 * (at === 'ronde' ? 0.82 + 0.30 * Ronde3D.watch() : 1); sky.intensity = 0.55; const gold = MFQuests.marked(QUEST, 'fused'); shield.gold.visible = gold; shield.bronze.visible = !gold; for (const o of only) o.visible = !eris; }
  let given = false;   // the apple has just been given (js3d/judgement3d.js)
  /* Every image. on: this page is shown. dt: s since the last one. */
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = null; if (ready) court(); at = phase = ''; L = null; } return; }
    if (!was) { was = true; view = null; if (ready) { court(); if (given) { given = false; W.judged(); goal = 'jugement'; } if (eris) her.g.position.set(W.HOME[0], 0, W.HOME[1]); } hctx.clearRect(0, 0, hctx.canvas.width, hctx.canvas.height); if (!ready && !asked) load(); }
    if (!ready || !pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt; if (window.innerWidth !== (free && free.W) || window.innerHeight !== free.H) free = null;
    if (eris) W.step(dt); aiming();
    if (L && phase === 'play') {
      if (L.done) { if ((result -= dt) <= 0) finish(); } else { stepLesson(L, dt); if (L.done) { result = L.lost ? 0 : 2.4; } }
      const n = L.word ? L.word.n : 0; if (n !== (L.told || 0)) { L.told = n; heard(L.word.k); }
    }
    if (sig() !== shown) render(); W.draw(eris, dt, cam); stepHer(dt); if (eris) W.gauges(pageEl); Ronde3D.draw(at === 'ronde', phase === 'intro' ? null : L, her, at === 'ronde' && L ? L.got : MFQuests.marked(QUEST, 'fused') ? [] : home(), dt, t); shine(); frame(dt); pin(); renderer.render(S, cam);
  }
  return { choose: choose, judged: () => { wish = 'jugement'; given = true; }, page: page, painted: painted, act: act, back: back, draw: draw, arms: arms, finds: finds, discord: discord, NAME: NAME, BRINGS: BRINGS, state: () => Object.assign({ her: her && her.g.position.toArray().concat(her.g.scale.x, her.name), at: at, phase: phase, L: L, ready: ready }, eris ? Object.assign(W.state(), { ready: ready }) : {}) };
})();
