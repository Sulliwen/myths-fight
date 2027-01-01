/* =====================================================================
 * Myths Fight 3D — naimisha3d.js
 * The forest of Naimisha (docs/20 « La forêt de Naimisha »): the place where the quests of Svarga are learnt, outside of any match. Same shape as the temple of Heliopolis (js3d/temple3d.js), whose page it shares (assets/ui/menus/temple.css, naimisha.css).
 * Six quests are taught there, one at a time (QUEST). Against the five other gods, the tale of the storyteller opens onto places of their own: words in js3d/naimisha-tales.js (T), scenes and hands in js3d/naimisha-stage.js.
 * In this file, « Les trois feux », against Agni: Ugrashravas, the bard who tells the epics, teaches a disciple to light a fire, to draw the three hearths, to feed them.
 * Rules of the lessons: js/lessons-svarga.js ; numbers: LESSONS ; what they bring: FEATS.feux (js/data.js). Models: assets/models/sources/decor/naimisha.py, assets/models/sources/svarga/disciple.
 * ===================================================================== */
const Naimisha3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), V3 = (x, y, z) => new THREE.Vector3(x, y, z), SKY = 'svarga', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, T = NaimishaTales;
  let QUEST = 'feux', wish = '';   // wish: the quest whose door the player pushed, even long after it was completed
  function choose(id) { wish = QUESTS[id] && QUESTS[id].place === 'naimisha' && MFQuests.isOpen(id) ? id : ''; }
  const HERE = () => Object.keys(QUESTS).filter((id) => QUESTS[id].place === 'naimisha'), taught = () => wish || HERE().find((id) => MFQuests.isOpen(id) && MFQuests.needed(id)) || HERE().filter((id) => MFQuests.isOpen(id)).pop() || 'feux';
  /* This lesson is played in a place of its own ; staged: that place is on the screen now. */
  const lively = () => QUEST !== 'feux' || learnt('allumer'), painting = () => !!at && NaimishaStage.has(at), staged = () => painting() && phase !== 'sheet';
  const ids = () => QUESTS[QUEST].pieces.map((g) => g.id), learnt = (id) => MFQuests.got(QUEST, QUESTS[QUEST].pieces.find((g) => g.id === id)), nextOne = () => ids().find((id) => !learnt(id)) || '', open = (id) => { const l = ids(), i = l.indexOf(id); return i === 0 || i > 0 && learnt(l[i - 1]); };

  /* --- Words --- */
  const NAME = { allumer: () => tr('Allumer'), tracer: () => tr('Tracer'), nourrir: () => tr('Nourrir') };
  const INTRO = {
    allumer: () => tr('Un feu, on le fait naître. Appuyez, puis tirez la corde d\'un côté et de l\'autre, bien à fond et sans vous presser. Le bois chauffe, et il finit par donner une braise.'),
    tracer: () => tr('Trois feux, trois places, trois formes. À l\'ouest, le feu de la maison : il est rond. À l\'est, le feu des offrandes : il est carré. Au sud, le feu des ancêtres : une demi-lune. Suivez les marques avec le doigt. Ensuite, vous tracerez de mémoire.'),
    nourrir: () => tr('Le feu des offrandes reçoit du beurre fondu, en filet. Appuyez, puis glissez vers le bas pour pencher la louche. Trop peu, le filet casse. Trop, et vous étouffez le feu.'),
  };
  const FIRE = { foyer: () => tr('le feu de la maison'), offrandes: () => tr('le feu des offrandes'), ancetres: () => tr('le feu des ancêtres') };
  /* What he answers to what just happened (js/lessons-svarga.js), and what he asks meanwhile. */
  function says() {
    const w = L.word, k = w ? w.k : '';
    if (at === 'allumer') {
      if (L.phase === 'drill') return k === 'slip' ? tr('Trop vite : la corde glisse, et le bois ne chauffe plus. Allez au bout de chaque geste.') : k === 'died' ? tr('Elle est morte en route. Le bois est encore chaud : reprenez la corde.') : tr('D\'un bout à l\'autre, toujours au même pas. Regardez la fumée.');
      if (L.phase === 'carry') return tr('Une braise ! Portez-la dans la paille. Doucement : le vent de la course la tue, mais elle ne vous attendra pas longtemps.');
      return k === 'scatter' ? tr('Trop tôt : votre souffle a dispersé la braise. Attendez qu\'elle pâlisse.') : k === 'cold' ? tr('Elle s\'est presque éteinte. Recommençons : un souffle dès qu\'elle pâlit.') : k === 'breath' ? tr('Bien. Attendez qu\'elle pâlisse, puis soufflez encore.') : tr('Touchez pour souffler, à chaque fois que la braise pâlit. Pas avant.');
    }
    if (at === 'tracer') {
      if (k === 'wrong') return fill(tr('Ici, c\'est {0}. Je vous demande {1}.'), FIRE[w.of](), FIRE[L.want]());
      return (k === 'drawn' ? (L.r === LESSONS.tracer.figures.length ? tr('Le sol est lissé, les marques ont disparu.') : tr('Bien tracé.')) + ' ' : '') + fill(L.marked ? tr('Tracez {0}, le long des marques.') : tr('De mémoire : tracez {0}, à sa place et dans sa forme.'), FIRE[L.want]());
    }
    return k === 'flood' ? tr('Trop de beurre ! Le feu étouffe. Relevez un peu la louche.') : k === 'empty' ? tr('La louche est vide. Relevez-la : elle se remplit dans le pot.') : k === 'more' ? tr('Il en redemande. Tenez le filet plus longtemps, et plus juste.') : tr('Un filet fin, et qui ne s\'arrête pas. Plus la louche se vide, plus il faut la pencher.');
  }
  /* What he says once the lesson is done: it stays until the player goes on. */
  const DONE = {
    allumer: () => tr('Voilà un feu. On raconte qu\'Agni s\'est caché un jour, blessé par la malédiction du sage Bhrigu. Plus aucun feu ne brûlait nulle part. Il a fallu que Brahma l\'apaise pour qu\'il revienne.'),
    tracer: () => tr('Trois formes, mais la même surface : aucun des trois n\'est servi moins bien que les autres. Vous les reconnaîtrez partout, maintenant.'),
    nourrir: () => tr('Voilà un feu bien nourri. Une version de l\'épopée raconte qu\'un roi lui versa du beurre pendant douze ans, sans jamais s\'arrêter. Agni en tomba malade.'),
  };
  const BRINGS = {
    allumer: () => tr('Un disciple vous accompagnera. Il brûlera l\'herbe autour d\'un feu : ce feu aura faim plus vite, ne grandira plus, et une fois éteint, il ne se rallumera pas.'),
    tracer: () => tr('Vous reconnaîtrez les trois feux sur la route : leur nom, leur forme, et le temps qu\'il leur reste.'),
    nourrir: () => tr('Votre disciple portera assez de beurre pour gaver un feu d\'un coup, sans dépenser votre or.'),
  };
  const named = (id) => (NAME[id] || T.NAME[id])();
  /* The note of the mythologist (js3d/archives.js). Sources: docs/20 « Les sources d'Agni ». */
  const SHEET = {
    allumer: () => tr('Le rite védique allume le feu avec un foret : un bâton de figuier sacré, tourné par une corde sur une planche du même bois. Et c\'est bien dans le Mahabharata qu\'Agni se cache, maudit par Bhrigu.'),
    tracer: () => tr('De vieux traités de géométrie, les Shulba Sutras, tracent ces foyers avec un piquet et une corde. Rond à l\'ouest, carré à l\'est, en demi-lune au sud, et tous de la même surface.'),
    nourrir: () => tr('On versait le beurre fondu dans le feu avec des cuillères de bois : une petite pour puiser, une longue pour verser. Le roi qui rendit Agni malade s\'appelle Shvetaki. Toutes les versions du Mahabharata ne le connaissent pas.'),
  };
  Archives.keep('svarga', SHEET);

  /* --- Icons --- */
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = {
    allumer: line('M12 3v13M9 3h6M2 9c4-2 6 3 10 0s6-3 10 0M5 20h14v-3H5zM12 20v.1'), tracer: line('M6 5a3.500 3.500 0 1 0 .1 0zM14 5h7v7h-7zM7 17h10a5 5 0 0 1-10 0z'), nourrir: line('M2 5l9 4M10 7c0 4 7 5 8 1l3-1M20 9v4M17 21c-4-1-3-4 1-7 3 3 3 6-1 7z'),
    lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3), side: line('M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16', 2.4), down: line('M12 3v17M6 14l6 6 6-6', 2.4), right: line('M4 12h15M13 6l6 6-6 6', 2.4), breath: line('M3 9h10c4 0 4-5 1-5M3 13h15c4 0 4 6 0 6M3 17h8', 2.2), draw: line('M4 20c2-8 6-14 12-15M13 3l4 2-2 4M6 21a1 1 0 1 0-.1 0z', 2.2),
  };

  /* --- State --- */
  let at = '', phase = '', L = null, pageEl = null, was = false, shown = '';   // at: the lesson one is in, '' in the clearing ; phase: intro, play, done, sheet
  const led = () => typeof MFUI !== 'undefined' && MFUI.mode === 'naimisha' && phase === 'play' && L && !L.done, rng = () => Math.random();
  function go(id) { if (!open(id)) return false; at = id; phase = 'intro'; L = null; NaimishaStage.drop(); if (painting()) NaimishaStage.load().then(() => render()).catch(lost); walk(pupil, SPOT[id].stand); walk(bard, SPOT[id].bard); goal = id; return true; }
  function court() { at = phase = ''; L = null; drop(); walk(pupil, HOME); walk(bard, DESK); goal = 'cour'; }
  function begin() { L = startLesson(at, rng); phase = 'play'; }
  function sheet() { phase = 'sheet'; }
  /* The lesson is won at its last gesture, whatever the player does next. */
  /* Alpha: the link « Terminer l'épreuve » (QuickQuests, js/quests.js). */
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (!L) begin(); endLesson(L); finish(); }
  function finish() { phase = 'done'; drop(); Sound.quest(MFQuests.learn(QUEST, at) ? 'won' : 'open'); }

  /* --- The page --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  const spots = () => (at ? '' : ids().map((id, i) => { const ok = learnt(id), can = open(id), why = can ? '' : fill(tr('Après « {0} »'), named(ids()[i - 1]));
    return btn('go:' + id, `<i>${ok || !can || ICON[id] ? svg(ICON[ok ? 'done' : can ? id : 'lock']) : NaimishaStage.figure(T.ICON[id])}</i><b>${esc(named(id))}</b>${why ? `<small>${esc(why)}</small>` : ''}`, 'mtp-place' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="${id}"${can ? '' : ' disabled'}`); }).join(''));
  const hint = (icon, text) => `<div class="mna-hand" role="slider" tabindex="0" aria-label="${esc(text)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${svg(ICON[icon])}<span>${esc(text)}</span></div>`, gauge = (cls, name, marks) => `<div class="mna-gauge ${cls}"><small>${esc(name)}</small><div class="mtp-bar"><b></b>${marks || ''}</div></div>`;
  function board() {
    if (painting()) return T.board(at, L); const K = LESSONS[at];
    if (at === 'allumer') return L.phase === 'drill' ? gauge('is-ember', tr('Chaleur du bois')) + hint('side', tr('Tirez d\'un côté, puis de l\'autre')) : L.phase === 'carry' ? gauge('is-ember', tr('Vie de la braise')) + hint('right', tr('Glissez vers la paille')) : pips(L.n, K.want) + gauge('is-ember', tr('Éclat de la braise'), `<i style="left:${K.low * 100}%"></i>`) + hint('breath', tr('Touchez pour souffler'));
    if (at === 'tracer') return pips(L.r, L.list.length) + hint('draw', tr('Appuyez sur le trait, puis suivez-le'));
    const R = K.rounds[L.r]; return pips(L.r, K.rounds.length) + gauge('is-flow', tr('Le filet'), `<em style="left:${R.band[0] / FLOW * 100}%;width:${(R.band[1] - R.band[0]) / FLOW * 100}%"></em>`) + gauge('is-time', tr('Le feu')) + hint('down', tr('Glissez vers le bas pour pencher'));
  }
  const FLOW = 1.5;   // the flow at the end of its gauge
  function trialButton() { const l = trialsOf(SKY), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen(SKY, i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="${SKY}.${i}">${esc(QUEST === 'feux' ? tr('Défier Agni') : T.ABOUT[QUEST].defy())}</button>` : ''; }
  function panel() {
    const n = MFQuests.count(QUEST), all = ids().length, head = (x) => `<header><img src="assets/ui/menus/conteur.jpg" alt="" draggable="false"><div><small>${esc(tr('Ugrashravas, le conteur'))}</small><h2>${esc(x)}</h2></div></header>`, say = (x) => `<p aria-live="polite">${esc(x)}</p>`;
    if (!at) return head(n ? fill(tr('{0} leçons sur {1}'), n, all) : tr('Bienvenue')) + say(QUEST !== 'feux' && (n === 0 || n === all) ? T.ABOUT[QUEST][n ? 'done' : 'hello']() : n === 0 ? tr('Je raconte ici les longues histoires, pendant que brûlent les trois feux. Narada m\'a dit que ceux d\'Agni vous résistent. Apprenez à les connaître. Touchez la première leçon.') : n < all ? fill(tr('Vous apprenez vite. Prochaine leçon : « {0} ».'), named(nextOne())) : tr('Vous savez faire naître un feu, lui donner sa forme et le nourrir. Vous savez donc aussi l\'affamer. Retournez voir Agni.')) + (n === all ? trialButton() : '');
    if (phase === 'intro') return head(named(at)) + say((INTRO[at] || T.INTRO[at])()) + main('begin', tr('Commencer'));
    if (phase === 'done') return head(named(at)) + say((DONE[at] || T.DONE[at])()) + main('sheet', tr('Continuer'));
    if (phase === 'sheet') return head(tr('Leçon apprise')) + `<div class="mtp-sheet"><h3>${esc(QUEST === 'feux' ? tr('Face à Agni') : T.ABOUT[QUEST].face())}</h3><p>${esc((BRINGS[at] || T.BRINGS[at])() + ' ' + fill(tr('Et {0} or de plus au départ.'), FEATS[QUEST === 'feux' ? 'feux' : T.ABOUT[QUEST].feat].gold))}</p>${Archives.sheet('svarga', at, (SHEET[at] || T.SHEET[at])())}</div>` + main('court', tr('Retour à la clairière'));
    return head(named(at)) + say(painting() ? T.says(at, L) : says()) + board();
  }
  const sig = () => [QUEST, at, phase, painting() && L && phase === 'play' ? T.sig(at, L) : '', MFI18N.getLang(), MFQuests.count(QUEST), L ? [L.word && L.word.n, L.phase, L.r, L.n].join() : ''].join('|');
  function render() {
    if (!pageEl) return; shown = sig(); const f = document.activeElement, id = f && pageEl.contains(f) ? f.dataset.id || f.className : '', where = at + phase, hold = pageEl.querySelector('.mtp-spots'), s = spots();
    pageEl.querySelector('.mtp-panel').innerHTML = panel() + QuickQuests.lesson(phase, L); if (hold.dataset.s !== s) { hold.innerHTML = s; hold.dataset.s = s; } pageEl.dataset.at = at || 'cour'; pageEl.dataset.phase = phase; pageEl.classList.toggle('is-stage', staged()); pageEl.classList.toggle('is-ready', ready && (!staged() || NaimishaStage.ready()));
    if (id) { const b = [...pageEl.querySelectorAll('[data-act], .mna-hand')].find((e) => (e.dataset.id || e.className) === id && !e.disabled) || (where !== render.last && pageEl.querySelector('.mna-hand, .mtp-panel .mfm-play')); if (b) b.focus({ preventScroll: true }); }
    render.last = where; free = null;
  }
  const page = () => (QUEST = taught(), `<div class="mtp is-naimisha" data-at="cour"><div class="mtp-cover"><img src="assets/ui/menus/bg-svarga.jpg" alt="" draggable="false"></div><div class="mtp-spots"></div><div class="mns-hud" aria-hidden="true"></div><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('La forêt de Naimisha'))}</h1></header><section class="mtp-panel"></section></div>`);
  function painted(stage) { pageEl = stage.querySelector('.mtp'); NaimishaStage.mount(pageEl.querySelector('.mns-hud')); if (ready) pageEl.classList.add('is-ready'); render(); }
  function act(cmd) {
    if (!ready) return; const [name, id, v] = cmd.split(':');
    if (name === 'les') { if (led() && painting()) play(id, v); render(); return; }
    if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { if (painting() && !NaimishaStage.ready()) return; begin(); Sound.select(); } else if (name === 'court') { court(); Sound.select(); } else if (name === 'quick') quick(); else if (name === 'sheet') { sheet(); Sound.select(); }
    render();
  }
  function back() { Sound.select(); if (at) { court(); render(); } else MFUI.mode = 'journal'; }
  /* What the rules have just said, heard. */
  function heard(k) {
    if (painting()) { NaimishaStage.heard(k); const tone = T.tone(k); if (k === 'tick') Sound.quest('doum'); else if (k === 'turn') Sound.quest('croise', null, 2); else if (k === 'seed' || k === 'join') Sound.quest('etoile', null, 0.7); else if (tone > 0) Sound.quest('give'); else if (tone < 0) Sound.error(); return; }
    if (k === 'ember' || k === 'straw' || k === 'drawn' || k === 'more') Sound.quest('give'); else if (k === 'breath') Sound.quest('open'); else { Sound.error(); if (k === 'died' || k === 'wrong') drop(); } }

  /* --- The hand of the player, anywhere on the page: it pulls the rope, carries the ember, blows, draws, tips the ladle --- */
  let hand = null, held = null, calm = 0, keys = {};
  /* A gesture in one of these places, and its sound. The drum sounds under the hand at once. */
  function play(what, id) { const r = actLesson(L, what, id); if (!r) return; if (what === 'hit' && r === 'hit') { Sound.quest('doum'); NaimishaStage.heard('tick'); } else if (['stone', 'pick', 'clear', 'put', 'take', 'undo', 'beat', 'say', 'cut', 'next', 'again', 'found'].includes(r)) Sound.quest('tac', null, 0.45); }
  window.addEventListener('click', (e) => { if (e.timeStamp < calm && e.detail) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // the lesson may end under the finger: lifting it presses nothing
  function drop() { hand = null; keys = {}; NaimishaStage.drop(); if (L && !L.done) { if (at === 'tracer') actLesson(L, 'lift'); else if (at === 'nourrir') actLesson(L, 'tip', 0); } }
  const flat = (v) => { const p = v.project(cam); return [(p.x + 1) / 2 * window.innerWidth, (1 - p.y) / 2 * window.innerHeight]; }, ray = new THREE.Raycaster(), GROUND = new THREE.Plane(V3(0, 1, 0), 0);
  /* Where a point of the screen is on the ground, in the metres of LESSONS.tracer, north upwards. */
  function ground(x, y) { ray.setFromCamera({ x: x / window.innerWidth * 2 - 1, y: 1 - y / window.innerHeight * 2 }, cam); const p = ray.ray.intersectPlane(GROUND, V3(0, 0, 0)); return p && [p.x - FIRES[0], FIRES[1] - p.z]; }
  function trace(p) { if (p) { tip = p; actLesson(L, 'draw', p); } }
  window.addEventListener('pointerdown', (e) => {
    if (hand || e.button > 0 || !e.target.closest || e.target.closest('.mfm-head, [data-act]') || !led()) return; if (painting()) { if (e.target.closest('.mtp-panel')) return; held = e.pointerId; if (NaimishaStage.down(e, at, L, LESSONS[at], play)) e.preventDefault(); return; } held = e.pointerId; hand = { id: e.pointerId, x: e.clientX, y: e.clientY, from: 0, w: 90 };
    if (at === 'tracer') trace(ground(e.clientX, e.clientY)); else if (at === 'nourrir') hand.from = L.to; else if (L.phase === 'drill') { hand.from = L.to; hand.w = Math.max(46, Math.min(110, window.innerWidth * 0.13)); } else if (L.phase === 'carry') carryFrom(); else actLesson(L, 'blow');
  });
  function carryFrom() { const a = flat(emberAt(0)), b = flat(emberAt(1)); hand.w = Math.max(60, b[0] - a[0]); hand.from = L.x; }
  window.addEventListener('pointermove', (e) => {
    if (painting() && led()) { NaimishaStage.move(e, at, L, LESSONS[at], play); return; } if (!hand || hand.id !== e.pointerId || !led()) return;
    if (at === 'tracer') { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of l.length ? l : [e]) if (hand && led()) trace(ground(q.clientX, q.clientY)); return; }
    if (at === 'nourrir') { let x = hand.from + (e.clientY - hand.y) / Math.max(110, window.innerHeight * 0.2); if (x < 0 || x > 1) { x = hand.from = clamp(x, 0, 1); hand.y = e.clientY; } actLesson(L, 'tip', x); return; }
    if (L.phase === 'blow') return; if (L.phase === 'carry' && !hand.carry) { hand.carry = true; hand.x = e.clientX; carryFrom(); }   // the finger that pulled the rope takes the ember where it is
    if (L.phase === 'drill' && hand.carry) { hand.carry = false; hand.x = e.clientX; hand.from = 0; hand.w = 90; } const lo = L.phase === 'drill' ? -1 : 0; let x = hand.from + (e.clientX - hand.x) / hand.w; if (x < lo || x > 1) { x = hand.from = clamp(x, lo, 1); hand.x = e.clientX; } actLesson(L, L.phase === 'drill' ? 'pull' : 'carry', x);
  });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (painting()) NaimishaStage.up(at, led() ? L : null, play); if (held === e.pointerId) { held = null; if (!painting()) calm = e.timeStamp + 350; } if (hand && hand.id === e.pointerId) drop(); });
  window.addEventListener('blur', drop); window.addEventListener('contextmenu', (e) => { if (hand || NaimishaStage.holding()) e.preventDefault(); });
  /* On a keyboard: the arrows pull, carry and tip, the space bar blows ; each hearth is drawn with the arrow of its side. */
  window.addEventListener('keydown', (e) => {
    if (!led()) return; if (painting()) { const arm = at === 'formes' && T.ARMS[+e.key - 1]; if (arm) { if (!e.repeat) play('use', arm); } else if (!NaimishaStage.key(e, at, L, LESSONS[at], play)) return; e.preventDefault(); return; }
    if (/^Arrow/.test(e.key)) keys[e.key] = 1; else if (e.key === ' ' && at === 'allumer' && L.phase === 'blow') { if (!e.repeat) actLesson(L, 'blow'); } else return; e.preventDefault(); });
  window.addEventListener('keyup', (e) => { NaimishaStage.release(e.key); if (!keys[e.key]) return; delete keys[e.key]; if (led() && at === 'tracer') actLesson(L, 'lift'); });
  function typed(dt) {
    const x = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0), y = (keys.ArrowDown || 0) - (keys.ArrowUp || 0); if (!x && !y || !led()) return;
    if (at === 'nourrir') actLesson(L, 'tip', clamp(L.to + y * 0.6 * dt, 0, 1)); else if (at === 'allumer') { if (x && L.phase === 'drill') actLesson(L, 'pull', x); else if (x && L.phase === 'carry') actLesson(L, 'carry', clamp(L.to + x * 0.35 * dt, 0, 1)); }
    else { const id = x < 0 ? 'foyer' : x > 0 ? 'offrandes' : y > 0 ? 'ancetres' : ''; if (!id) return; const l = LESSONS.tracer.shape(id); typed.i = ((typed.i || 0) + dt * 14) % l.length; trace(l[id === L.want && L.at >= 0 ? (L.at + 1) % l.length : Math.floor(typed.i)]); }
  }

  /* --- The place. A person is 1.1 high. West is on the left, south towards the player. --- */
  const TALL = 0.56, FIRES = [0, 1.7], DRILL = [-7.3, 3.2], HOME = [-1.3, 0.5], DESK = [3.4, -3.2], STRAW = [1.35, 0.30], GRIP = [1.25, 1.02, 1.55], PLACE = { foyer: [-2.9, 1.7], offrandes: [2.9, 1.7], ancetres: [0, 4.3] }, HEART = { foyer: [-2.9, 1.7], offrandes: [2.9, 1.7], ancetres: [0, 4.9] };
  /* c: middle of what must be seen ; w, h: half sizes across and up the picture ; from: where the camera looks from ; tall: on a screen held upright ; stand, bard: where both men stand ; face: what they look at. */
  const SPOT = {
    cour: { c: [0.3, 0.2, 0.2], w: 11.4, h: 6.3, from: [0.1, 0.92, 1], tall: { c: [-1.2, 0.2, 0.9], w: 8.6, h: 8.4, from: [0.06, 1.35, 1] } },
    allumer: { c: [DRILL[0] + 0.42, 0.52, DRILL[1]], w: 1.62, h: 1.0, from: [0.16, 0.42, 1], near: 2.6, tall: { w: 1.28, h: 1.15, from: [0.16, 0.6, 1] }, stand: [DRILL[0], DRILL[1] - 0.46], bard: [DRILL[0] + 1.5, DRILL[1] - 0.95], face: [DRILL[0], 9], label: [DRILL[0], 1.45, DRILL[1]] },
    tracer: { c: [0, 0, 2.75], w: 4.5, h: 2.75, from: [0, 1.9, 1], stand: [-0.35, 0.35], bard: [0.55, 0.25], face: [0, 9], label: [-2.9, 1.0, 1.7] },
    nourrir: { c: [2.3, 0.6, 1.75], w: 1.75, h: 1.15, from: [0.05, 0.5, 1], near: 3.4, tall: { w: 1.55, h: 1.35, from: [0.05, 0.72, 1] }, stand: [GRIP[0] - 0.28, GRIP[2] - 0.06], bard: [2.6, 0.12], face: [2.9, 1.7], label: [2.9, 1.25, 1.7] },
  };
  /* The lessons played elsewhere: both men stand by the seat of the storyteller ; label: where each one waits in the clearing. */
  const MAT = { c: [3.6, 0.6, -3.6], w: 4.2, h: 2.6, from: [-0.1, 0.5, 1], stand: [2.2, -2.3], bard: [3.5, -2.9], face: [3.0, 6] }, HILL = [5.2, 1.5, -1.9], SEAT = [4.3, 1.9, -4.5], RIVER = [4.9, 0.4, 6.1], HUT = [-7.0, 1.6, -0.9], HEARTHS = [0, 0.6, 2.4], ROOF = [-0.4, 2.2, -2.6];
  for (const [id, l] of Object.entries({ ciel: RIVER, troupeau: HILL, baton: ROOF, metres: SEAT, silence: [-5.5, 1.4, 6.0], cercle: HEARTHS, dons: HUT, formes: HILL, instant: HEARTHS, corde: HEARTHS, place: HUT, navire: RIVER, krama: SEAT, ecume: RIVER, seuil: HUT })) SPOT[id] = Object.assign({}, MAT, { label: l });
  let S = null, cam = null, sun = null, sky = null, ready = false, asked = false, free = null, pupil = null, bard = null, view = null, goal = 'cour', t = 0, light = null, files = null, solid = null, bright = null, tip = null;
  let kit = null, hearths = {}, marks = {}, traced = {}, drops = [], smoke = [], river = null, butter = 0; const box = V3(0, 0, 0), LOOK = V3(0, 0, 0), ONE = new THREE.Matrix4(), NIL = new THREE.Matrix4().makeScale(0, 0, 0);
  const emberAt = (k) => V3(DRILL[0] + STRAW[0] * k, 0.10 + 0.34 * Math.sin(k * Math.PI) + 0.02 * k, DRILL[1] + 0.22 + (STRAW[1] - 0.22) * k);
  const load1 = (u) => new Promise((ok, no) => new THREE.GLTFLoader().load('assets/models/svarga/' + u, ok, undefined, no));
  /* The sculptures of the forest, also used by the challenges of Svarga. */
  const sculpted = () => files || (files = Promise.all([load1('decor/naimisha.glb'), load1('decor/decor.glb')]).catch((e) => { files = null; throw e; })), GLOW = ['feu', 'braise', 'beurre'];
  function paints() { solid = solid || sculptPaint(); bright = bright || new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); }
  function take(gltf, name) { paints(); const o = gltf.scene.getObjectByName(name).clone(), glow = GLOW.includes(name); o.traverse((m) => { if (m.isMesh) { m.material = glow ? bright : solid; m.castShadow = !glow; m.receiveShadow = !glow; } }); return o; }
  function build(forest, land, one, two) {
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.5, 220); sky = new THREE.HemisphereLight('#eaf4e4', '#6d6a3c', 0.60); sun = new THREE.DirectionalLight('#ffe9bd', 0.80); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; const c = sun.shadow.camera; c.left = c.bottom = -15; c.right = c.top = 15; c.near = 1; c.far = 80; sun.position.set(-17, 27, 12); S.add(sky, sun, sun.target); S.background = new THREE.Color('#b9d3b0'); S.fog = new THREE.Fog('#b9d3b0', 45, 130);
    const put = (lib, name, x, z, o) => { const k = Object.assign({ y: 0, r: 0, s: 1 }, o), g = new THREE.Group(); g.add(take(lib, name)); g.position.set(x, k.y, z); g.rotation.y = k.r; g.scale.setScalar(k.s); S.add(g); return g; };
    /* Many of the same: one drawing for all. l: [x, z, size, turn, y] */
    const many = (lib, name, l, shade) => { const m = take(lib, name); let g = null; m.traverse((q) => { g = g || (q.isMesh && q.geometry); }); const I = new THREE.InstancedMesh(g, solid, l.length), P = new THREE.Object3D(); l.forEach(([x, z, s, r, y], i) => { P.position.set(x, y || 0, z); P.rotation.y = r === undefined ? x * 3 + z : r; P.scale.setScalar(s); P.updateMatrix(); I.setMatrixAt(i, P.matrix); }); I.castShadow = shade !== false; I.receiveShadow = true; I.frustumCulled = false; S.add(I); return I; };
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ color: '#4d7231' })); plain.rotation.x = -Math.PI / 2; plain.position.y = -0.8; S.add(plain);
    put(forest, 'sol', 0, 0); put(forest, 'herbes', 0, 0); put(forest, 'abri', 0, -2.6); put(forest, 'hutte', -8.9, -0.6, { r: 1.05 }); put(forest, 'hutte2', -6.0, -5.2, { r: 0.55 }); put(forest, 'banian', 4.3, -7.7); put(forest, 'siege', 4.3, -4.5);
    for (let i = 0; i < 6; i++) { const a = -0.2 + i * 0.7; put(forest, 'natte', 4.3 + Math.cos(a) * 2.0, -4.6 + Math.sin(a) * 1.75, { r: -a + Math.PI / 2 }); }
    const hill = put(forest, 'colline', 9.9, -2.5, { r: 0.2 }); hill.updateMatrixWorld(true); const above = (x, z) => { ray.set(V3(x, 9, z), V3(0, -1, 0)); const h = ray.intersectObject(hill, true)[0]; return h ? h.point.y : 0; };
    for (const [n, x, z, r] of [['zebu', 9.3, -3.3, 0.5], ['zebu_bas', 10.8, -3.0, 2.7], ['zebu_bas', 9.0, -1.9, -2.5], ['zebu', 10.6, -1.6, -0.4]]) put(forest, n, x, z, { y: above(x, z) - 0.02, r: r, s: 0.92 });
    put(forest, 'portique', -5.5, 6.5, { r: 0.35 }); put(forest, 'damaru', -5.5, 6.5, { y: 0.74, r: 0.35 }); put(forest, 'buches', -7.5, -2.3, { r: 0.5 }); put(forest, 'buches', -4.3, -6.2, { r: 0.4, s: 0.9 });
    for (const [x, z, r] of [[-10.7, 1.8, 1.45], [-10.9, -0.4, 1.7], [-11.0, -2.6, 1.55], [-10.2, -4.6, 1.0], [-8.8, -6.2, 0.7]]) put(forest, 'barriere', x, z, { r: r });
    const shore = (x) => (x > 13.5 ? 3.2 : x > 7.2 ? 7.4 - (x - 7.2) * 0.667 : 11 - (x - 2.6) * 0.783), wood = [[], [], []], far = [[], [], []], R = makeRNG(17);
    for (let i = 0; i < 900 && wood[0].length + wood[1].length + wood[2].length < 58; i++) {   // the edge of the clearing: tall trees, left open in front
      const a = R() * Math.PI * 2, k = 1.04 + R() * 0.42, x = Math.cos(a) * 14.2 * k, z = Math.sin(a) * 9.6 * k - 0.6; if (z > shore(x) - 1.8 || z > 7.4 && x > -9.5 || Math.hypot(x - 4.3, z + 7.7) < 4 || Math.hypot(x - 9.9, z + 2.5) < 3.8 || wood.some((l) => l.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.55))) continue; wood[i % 3].push([x, z, 0.92 + R() * 0.4, R() * 6, 0.2]);
    }
    for (let i = 0; i < 1500 && far[0].length + far[1].length + far[2].length < 210; i++) { const a = R() * Math.PI * 2, r = 20 + R() * 34, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9; if (z > 6 && x > -14 || x > 12 && z > -1 || z > 14) continue; (r < 27 ? wood : far)[i % 3].push([x, z, 1.15 + R() * (r < 27 ? 0.3 : 0.7), R() * 6, -0.3]); }
    for (let i = 0; i < 3; i++) { many(forest, 'arbre' + (i + 1), wood[i]); many(forest, 'arbre' + (i + 1) + '_far', far[i], false); }
    many(forest, 'bananier', [[-3.9, -7.2, 1.1], [-7.8, -7.2, 1], [-1.4, -7.6, 1.15], [8.2, -6.2, 1.1], [-2.8, 7.9, 1], [7.7, 1.2, 0.9], [-11.6, 4.3, 1.1], [0.9, -7.9, 0.9], [12.4, 0.6, 1.1]]); many(forest, 'fougere', [[-4.7, 7.8, 1], [-1.3, 7.6, 0.9], [1.6, 7.7, 1], [7.0, 2.6, 0.9], [7.3, -4.7, 1], [1.2, -6.9, 1.1], [-8.9, 5.6, 1.1], [-10.4, 3.1, 1], [8.6, 0.7, 1.1], [-3.0, -5.9, 0.9], [6.9, -7.4, 1.2], [11.6, 0.4, 1]]);
    for (const [n, l] of [['hibiscus', [[-10.2, 3.9, 0.8], [6.7, -5.2, 0.8], [-7.0, 6.9, 0.8], [2.9, 8.0, 0.75], [12.2, -0.2, 0.9]]], ['reed', [[8.6, 5.3, 0.9], [9.6, 4.6, 1], [12.2, 3.1, 1], [4.0, 8.9, 0.8]]], ['boulder', [[5.8, 7.6, 0.8], [11.2, 3.9, 0.9], [2.4, 10.1, 0.8]]], ['boulder2', [[7.6, 6.2, 0.7], [13.4, 2.3, 1], [3.4, 9.6, 0.6]]], ['bamboo', [[-12.2, 6.2, 1.1], [-11.6, -7.0, 1.2], [12.9, -5.8, 1.2]]]]) many(land, n, l);
    river = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.MeshPhongMaterial({ color: '#2f8f96', transparent: true, opacity: 0.80, shininess: 80, specular: '#fff0c4' })); river.rotation.x = -Math.PI / 2; river.position.set(20, -0.30, 22); const bed = new THREE.Mesh(river.geometry, new THREE.MeshLambertMaterial({ color: '#5d7a62' })); bed.rotation.x = -Math.PI / 2; bed.position.set(20, -0.77, 22); S.add(river, bed);
    for (const id of Object.keys(PLACE)) {
      const h = new THREE.Group(), [x, z] = PLACE[id], [hx, hz] = HEART[id], f = take(forest, 'feu'); h.add(take(forest, id)); h.position.set(x, 0, z); f.position.set(hx - x, 0.12, hz - z); f.scale.setScalar(0); h.add(f); S.add(h); hearths[id] = { g: h, fire: f, up: 1, heat: 0 };
      const l = LESSONS.tracer.shape(id), n = l.length, dot = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff1cf' }), n), run = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6df' }), n), P = new THREE.Object3D(); run.userData.m = [];
      l.forEach(([px, py], i) => { const [qx, qy] = l[(i + 1) % n], d = Math.hypot(qx - px, qy - py); ONE.makeTranslation(FIRES[0] + px, 0.045, FIRES[1] - py); dot.setMatrixAt(i, ONE); P.position.set(FIRES[0] + (px + qx) / 2, 0.055, FIRES[1] - (py + qy) / 2); P.rotation.y = Math.atan2(qy - py, qx - px); P.scale.set(d + 0.05, 1, 1); P.updateMatrix(); run.userData.m.push(P.matrix.clone()); run.setMatrixAt(i, NIL); }); dot.frustumCulled = run.frustumCulled = false; S.add(dot, run); marks[id] = dot; traced[id] = run;
    }
    kit = { base: put(forest, 'planche', DRILL[0], DRILL[1]), tige: put(forest, 'tige', DRILL[0], DRILL[1], { y: 0.14 }), cap: put(forest, 'appui', DRILL[0], DRILL[1], { y: 0.85 }), ropes: [-1, 1].map(() => put(forest, 'corde', DRILL[0], DRILL[1], { y: 0.50 })), ember: put(forest, 'braise', 0, 0), straw: put(forest, 'paille', DRILL[0] + STRAW[0], DRILL[1] + STRAW[1]), flame: put(forest, 'feu', DRILL[0] + STRAW[0], DRILL[1] + STRAW[1], { y: 0.05, s: 0 }), peg: put(forest, 'piquet', 0, 0), cord: put(forest, 'corde', 0, 0), pot: put(forest, 'pot', 1.22, 2.62) };
    kit.cap.children[0].userData = {}; kit.hold = new THREE.Object3D(); kit.hold.userData = { shape: [[1, 0], [1, 0.4]], r: 0.20, top: 0.12 }; S.add(kit.hold); const ladle = new THREE.Group(), bowl = take(forest, 'louche'), pool = take(forest, 'beurre'); bowl.position.set(1.05, -0.10, 0); pool.position.set(1.05, -0.10, 0); ladle.add(bowl, pool); ladle.rotation.order = 'YZX'; ladle.position.set(...GRIP); S.add(ladle); kit.ladle = ladle; kit.pool = pool;
    kit.stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.7, 1, 8).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: '#ffd257' })); S.add(kit.stream); light = new THREE.PointLight('#ff9a3c', 0, 6, 1.5); S.add(light);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(255,255,255,.9)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); const dot = new THREE.CanvasTexture(cv);
    for (let i = 0; i < 34; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.userData = { t: 9, all: 1 }; S.add(s); smoke.push(s); } kit.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#ff8a3a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); S.add(kit.halo);
    pupil = person(one, HOME, 0.4); bard = person(two, DESK, 0.2); bard.mix.update(1.2); ready = true; view = null; court(); if (pageEl) pageEl.classList.add('is-ready'); render();
  }
  /* in: the scene he stands in, this clearing by default. */
  function person(gltf, to, yaw, into) {
    const body = THREE.SkeletonUtils.clone(gltf.scene), g = new THREE.Group(); body.scale.setScalar(TALL);
    body.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; m.material = m.material.clone(); m.material.side = THREE.DoubleSide; if (m.material.userData.mfDisplayTexture && m.material.map) m.material.map.encoding = THREE.LinearEncoding; });
    g.add(body); g.position.set(to[0], 0, to[1]); g.rotation.y = yaw; (into || S).add(g); const mix = new THREE.AnimationMixer(body), clip = (n) => mix.clipAction(gltf.animations.find((a) => a.name === n)), p = { g: g, mix: mix, idle: clip('Idle'), walk: clip('Walk'), path: [], on: null, body: into ? null : Pails3D.limbs(body) }; p.on = p.idle; p.idle.play(); mix.update(0.1); return p;
  }
  /* Things nobody walks through: the shelter, and the three hearths. */
  const ROUND = [[0, -2.6, 2.9], [-2.9, 1.7, 1.55], [2.9, 1.7, 1.55], [0, 4.9, 1.7]];
  function walk(p, to) {
    if (!p) return; const a = [p.g.position.x, p.g.position.z], path = []; let from = a;
    for (let n = 0; n < 5; n++) { const dx = to[0] - from[0], dz = to[1] - from[1], d2 = dx * dx + dz * dz || 1, hit = ROUND.map(([x, z, r]) => { const k = clamp(((x - from[0]) * dx + (z - from[1]) * dz) / d2, 0, 1), px = from[0] + dx * k - x, pz = from[1] + dz * k - z, m = Math.hypot(px, pz) || 0.01; return { k: k, x: x, z: z, r: r, px: px / m, pz: pz / m, m: m }; }).filter((h) => h.m < h.r - 0.05 && h.k > 0.03 && h.k < 0.97).sort((u, v) => u.k - v.k)[0]; if (!hit) break; from = [hit.x + hit.px * (hit.r + 0.25), hit.z + hit.pz * (hit.r + 0.25)]; path.push(from); }
    p.path = path.concat([to]);
  }
  const angle = (d) => { d %= Math.PI * 2; return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
  function stepPerson(p, dt, face, hold) {
    const q = p.g.position, to = p.path[0]; let yaw = Math.atan2(face[0] - q.x, face[1] - q.z), want = p.idle;
    if (to) { const dx = to[0] - q.x, dz = to[1] - q.z, d = Math.hypot(dx, dz), go = 3.4 * dt; if (d <= go) { q.x = to[0]; q.z = to[1]; p.path.shift(); } else { q.x += dx / d * go; q.z += dz / d * go; yaw = Math.atan2(dx, dz); want = p.walk; } }
    p.g.rotation.y += angle(yaw - p.g.rotation.y) * Math.min(1, dt * 9); if (want !== p.on) { want.reset().play(); want.crossFadeFrom(p.on, 0.2); p.on = want; } p.walk.timeScale = 1.7; p.mix.update(dt); p.g.updateMatrixWorld(true); Pails3D.carry(p.body, p.g.rotation.y, null, { hold: to ? null : hold });
  }
  function puff(x, y, z, o) { const s = smoke.find((q) => q.userData.t >= q.userData.all); if (!s) return; s.userData = Object.assign({ t: 0, all: 2.2, x: x, y: y, z: z, a: Math.random() * 6, up: 0.5, size: 0.10, grow: 0.22, dark: 0.42 }, o); s.material.color.set((o && o.color) || '#d9d4c8'); }

  /* --- What each lesson shows --- */
  let due = 0, turn = 0, glow = 0;
  function lighting(dt) {
    const here = at === 'allumer', on = here && L, ph = on ? L.phase : 'drill', p = on ? L.p : 0; kit.tige.rotation.y = -p * 7; kit.tige.visible = kit.cap.visible = true; kit.ropes.forEach((r, i) => { const s = i ? 1 : -1; r.position.set(DRILL[0] + s * 0.05 + (i ? 0 : 0), 0.50 + (i ? 0.04 : -0.04), DRILL[1] + (i ? -0.055 : 0.055)); r.rotation.set(0, i ? 0 : Math.PI, s * 0.10); r.scale.set(2.6 + s * p * 0.4, 1, 1); r.visible = here; });
    const heat = on && ph === 'drill' ? L.heat : 0; if (on && phase === 'play' && (due -= dt * (0.4 + heat * 9)) <= 0 && ph === 'drill' && heat > 0.12) { due = 1; puff(DRILL[0], 0.17, DRILL[1] + 0.05, { size: 0.05 + heat * 0.06, dark: 0.2 + heat * 0.35 }); }
    const k = ph === 'carry' ? L.x : ph === 'blow' ? 1 : 0, e = emberAt(k), shining = on && !L.done && ph !== 'drill', life = ph === 'carry' ? L.life : on && ph === 'blow' ? L.glow : 0; kit.ember.visible = !!shining; if (shining) { kit.ember.position.copy(e); kit.ember.scale.setScalar(0.8 + 0.5 * life); }
    glow += ((shining ? life : heat > 0.75 ? (heat - 0.75) * 1.6 : 0) - glow) * Math.min(1, dt * 14); kit.halo.visible = glow > 0.02; kit.halo.position.copy(shining ? e : emberAt(0)).setY((shining ? e.y : 0.10) + 0.04); kit.halo.scale.setScalar(0.22 + glow * 0.75); kit.halo.material.opacity = Math.min(1, glow * 1.1);
    const lit = here && L && L.done ? 1 : on && ph === 'blow' ? L.n / LESSONS.allumer.want * 0.34 : 0; blaze(kit.flame, lit * 0.62, dt); if (shining && ph === 'blow' && (due -= dt) <= 0) { due = 0.28; puff(e.x, 0.16, e.z, { size: 0.07, dark: 0.3 }); }
    return lit || glow;
  }
  /* A fire that dances, and grows little by little. */
  function blaze(f, size, dt) { const u = f.userData; u.s = (u.s || 0) + (size - (u.s || 0)) * Math.min(1, dt * 4); f.visible = u.s > 0.01; f.scale.set(u.s * (1 + 0.07 * Math.sin(t * 7.3 + f.id)), u.s * (1 + 0.16 * Math.sin(t * 9.1 + f.id * 2) + 0.07 * Math.sin(t * 15.7)), u.s * (1 + 0.07 * Math.sin(t * 6.1))); f.rotation.y = 0.35 * Math.sin(t * 1.9 + f.id); }
  function drawing(dt) {
    const on = at === 'tracer' && L && (phase === 'play' || phase === 'done'), K = LESSONS.tracer; for (const id in hearths) {
      const h = hearths[id], up = !on || L.drawn.includes(id) ? 1 : 0; h.up += (up - h.up) * Math.min(1, dt * 5); h.g.position.y = -0.62 * (1 - h.up); h.g.visible = h.up > 0.03; const mine = on && !L.done && L.want === id; marks[id].visible = !!mine && L.marked; const run = traced[id], n = mine ? L.hit.filter(Boolean).length : 0;
      if (run.userData.n !== n) { run.userData.n = n; run.userData.m.forEach((m, i, l) => run.setMatrixAt(i, mine && L.hit[i] && L.hit[(i + 1) % l.length] ? m : NIL)); run.instanceMatrix.needsUpdate = true; } run.visible = n > 1;
      const fed = at === 'nourrir' && id === 'offrandes', lit = fed ? 0.62 + butter * 0.42 : on ? (L.done ? 0.7 : 0) : lively() ? 0.72 : 0; blaze(h.fire, lit * (id === 'ancetres' ? 0.85 : 1), dt);
    }
    kit.pot.visible = at !== 'tracer'; const f = on && !L.done && K.figures.find((q) => q.id === (L.on || (L.marked ? L.want : ''))); kit.peg.visible = !!f; kit.cord.visible = !!(f && L.on && tip); if (!f) return; kit.peg.position.set(FIRES[0] + f.x, 0, FIRES[1] - f.y); if (!kit.cord.visible) return;
    const l = K.shape(L.want), to = L.on === L.want && L.at >= 0 ? l[L.at] : tip, dx = to[0] - f.x, dy = to[1] - f.y; kit.cord.position.set(FIRES[0] + f.x, 0.20, FIRES[1] - f.y); kit.cord.rotation.set(0, Math.atan2(dy, dx), -Math.atan2(0.14, Math.hypot(dx, dy)), 'YZX'); kit.cord.scale.set(Math.hypot(dx, dy, 0.14), 1, 1);
  }
  const END = V3(0, 0, 0);
  function feeding(dt) {
    const here = at === 'nourrir', on = here && L, tilt = on ? L.tilt : 0, k = ease(0.02, 0.12, tilt); kit.ladle.visible = here; kit.stream.visible = false; if (!here) return; turn += (k - turn) * Math.min(1, dt * 9);
    kit.ladle.rotation.set(0, -1.62 * (1 - turn) - 0.06 * turn, (1 - turn) * -0.40 + turn * (0.16 - 0.62 * tilt)); const f = on ? L.fill : 1; kit.pool.visible = f > 0.03; kit.pool.scale.set(0.45 + 0.55 * f, 1, 0.45 + 0.55 * f); kit.pool.position.y = -0.135 + 0.07 * f; kit.ladle.updateMatrixWorld(true);
    const flow = on ? L.flow : 0; if (flow > 0.02 && phase === 'play') { kit.ladle.localToWorld(END.set(1.38, -0.075, 0)); const r = 0.010 + 0.030 * Math.min(1.4, flow); kit.stream.visible = true; kit.stream.position.copy(END); kit.stream.scale.set(r, Math.max(0.05, END.y - 0.16), r); if (L.how === 'flood' && (due -= dt) <= 0) { due = 0.12; puff(2.9, 0.4, 1.7, { size: 0.24, grow: 0.5, dark: 0.5, color: '#8f8a80' }); } if (L.how === 'good' && (due -= dt) <= 0) { due = 0.2; puff(2.9 + Math.random() * 0.3 - 0.15, 0.6, 1.7, { size: 0.03, grow: 0.01, up: 0.9, all: 1, dark: 0.9, color: '#ffb24a' }); } }
    const R = on && LESSONS.nourrir.rounds[Math.min(L.r, 2)], want = !on ? 0.2 : L.done ? 1 : L.how === 'flood' ? -0.5 : 0.15 + 0.85 * L.t / R.hold; butter += (want - butter) * Math.min(1, dt * 3.5);
  }

  /* --- The camera: what must be seen fits in the part of the screen that the sheet leaves free --- */
  function room() {
    if (free) return free; const W = window.innerWidth, H = window.innerHeight, p = pageEl && pageEl.querySelector('.mtp-panel'), r = p && p.getBoundingClientRect(), h = pageEl && pageEl.querySelector('.mfm-head').getBoundingClientRect();
    free = { x: 0, y: h ? h.bottom : 0, w: W, h: H, W: W, H: H }; if (r && r.width < W * 0.8) free.w = r.left; free.h = Math.max(120, (r && r.width >= W * 0.8 ? r.top : H) - free.y); return free;
  }
  function frame(dt) {
    const R = room(), G = SPOT[goal], F = R.w < R.h * 0.95 && G.tall ? Object.assign({}, G, G.tall) : G, k = Math.tan(cam.fov * Math.PI / 360), d = Math.max(F.h / (k * R.h / R.H), F.w / (k * R.w / R.H)), dir = LOOK.set(...F.from).normalize();
    const want = [F.c[0], F.c[1], F.c[2], F.c[0] + dir.x * d, F.c[1] + dir.y * d, F.c[2] + dir.z * d, R.x + R.w / 2 - R.W / 2, R.y + R.h / 2 - R.H / 2], s = view ? 1 - Math.exp(-dt * 3.4) : 1; view = want.map((v, i) => (view ? view[i] + (v - view[i]) * s : v));
    cam.near = F.near ? Math.max(0.4, d - F.near) : 0.5; S.fog.near = d + 26; S.fog.far = d + 95; cam.position.set(view[3], view[4], view[5]); cam.aspect = R.W / R.H; cam.setViewOffset(R.W, R.H, -view[6], -view[7], R.W, R.H); cam.lookAt(view[0], view[1], view[2]); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  function pin() { const R = room(); for (const b of pageEl.querySelectorAll('[data-spot]')) { box.set(...SPOT[b.dataset.spot].label).project(cam); b.style.transform = `translate(-50%, -50%) translate(${((box.x + 1) / 2 * R.W).toFixed(1)}px, ${((1 - box.y) / 2 * R.H).toFixed(1)}px)`; } }
  function gauges() {
    if (!L || phase !== 'play' || painting()) return; const b = pageEl.querySelectorAll('.mtp-bar b'), K = LESSONS[at], put = (e, v) => { if (e) e.style.transform = `scaleX(${clamp(v, 0, 1).toFixed(3)})`; }, h = pageEl.querySelector('.mna-hand'); let v = 0;
    if (at === 'allumer') { v = L.phase === 'drill' ? L.heat : L.phase === 'carry' ? L.life : L.glow; put(b[0], v); if (L.phase === 'blow') pageEl.querySelector('.mna-gauge').classList.toggle('is-now', L.glow <= K.low); } else if (at === 'nourrir') { v = L.tilt; put(b[0], L.flow / FLOW); put(b[1], L.t / K.rounds[L.r].hold); pageEl.querySelector('.is-flow').dataset.how = L.how; } else v = L.hit.filter(Boolean).length / L.hit.length;
    if (h) h.setAttribute('aria-valuenow', Math.round(v * 100));
  }
  /* A model did not come: back to the page one came from. */
  function lost(e) { asked = false; MFReport.send('modele', 'naimisha', String(e && e.message || e)); if (MFUI.mode !== 'naimisha') return; MFUI.mode = 'defis'; toast(tr('La forêt n\'a pas pu s\'ouvrir. Vérifiez votre connexion.')); MFUI.toastT = 4; }
  function load() {
    asked = true; Promise.all([sculpted(), load1('creatures/disciple.glb'), load1('creatures/conteur.glb')]).then(([l, a, b]) => build(l[0], l[1], a, b)).catch(lost);
  }
  /* Every image. on: this page is shown. dt: s since the last one. */
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = null; if (ready) court(); at = phase = ''; L = null; NaimishaStage.leave(); } return; }
    if (!was) { was = true; view = null; if (ready) court(); hctx.clearRect(0, 0, hctx.canvas.width, hctx.canvas.height); if (!ready && !asked) load(); }
    if (!ready || !pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt; if (window.innerWidth !== (free && free.W) || window.innerHeight !== free.H) free = null;
    if (hand && !led()) hand = null; if (painting()) { if (led()) NaimishaStage.typed(at, L, LESSONS[at], play, dt); } else typed(dt);
    if (L && phase === 'play') { stepLesson(L, dt); const n = L.word ? L.word.n : 0; if (n !== (L.told || 0)) { L.told = n; heard(L.word.k); } if (L.done) finish(); }
    if (sig() !== shown) render(); if (staged()) { if (NaimishaStage.ready()) NaimishaStage.draw(at, L, room(), dt); return; } NaimishaStage.leave(); drawing(dt); const lit = lighting(dt); feeding(dt);
    const f = at ? SPOT[at].face : null, hold = kit.hold; let mine = null; if (at === 'allumer') { hold.position.set(DRILL[0], 0.80, DRILL[1]); mine = hold; hold.userData.r = 0.20; } else if (at === 'nourrir') { hold.position.set(GRIP[0], GRIP[1] - 0.02, GRIP[2]); mine = hold; hold.userData.r = 0.06; } hold.updateMatrixWorld(true);
    stepPerson(pupil, dt, f || [0, 4], mine); stepPerson(bard, dt, at ? (at === 'tracer' ? f : [pupil.g.position.x, pupil.g.position.z + 0.5]) : [0, 3], null);
    for (const s of smoke) { const u = s.userData; u.t += dt; s.visible = u.t < u.all; if (!s.visible) continue; const k = u.t / u.all; s.position.set(u.x + Math.sin(u.a + u.t * 1.6) * 0.10 * u.t, u.y + u.t * u.up, u.z + Math.cos(u.a + u.t) * 0.05 * u.t); s.scale.setScalar(u.size + u.t * u.grow); s.material.opacity = u.dark * Math.min(1, u.t * 6) * (1 - k); }
    const near = at === 'allumer' ? [DRILL[0] + STRAW[0], 0.5, DRILL[1] + STRAW[1] + 0.2, lit] : at === 'nourrir' ? [2.9, 0.9, 1.9, 0.7 + butter * 0.6] : [0, 1, 2.6, lively() || at === 'tracer' && L && L.done ? 0.5 : 0]; light.position.set(near[0], near[1], near[2]); light.intensity = near[3] * (1 + 0.10 * Math.sin(t * 11) + 0.06 * Math.sin(t * 17)); river.position.y = -0.30 + Math.sin(t * 0.9) * 0.012;
    frame(dt); pin(); gauges(); renderer.render(S, cam);
  }
  return { page: page, choose: choose, quest: () => QUEST, painted: painted, act: act, back: back, draw: draw, at: ([x, y]) => flat(V3(FIRES[0] + x, 0, FIRES[1] - y)), sculpted: sculpted, take: take, person: person, NAME: Object.assign({}, NAME, T.NAME), BRINGS: Object.assign({}, BRINGS, T.BRINGS), state: () => ({ at: at, phase: phase, L: L, ready: ready }) };
})();
