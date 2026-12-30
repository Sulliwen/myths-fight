/* =====================================================================
 * Myths Fight 3D — uppsala3d.js
 * Uppsala, the school of Asgard (docs/20 « Le marteau de Thor », « Le loup de Týr »): a place of its own, outside of any match, where a volva teaches a young Raider to keep the oath he has sworn.
 * Two quests are taught there, one at a time (QUEST): against Thor, the lessons of this file ; against Tyr, those of js3d/gleipnir3d.js (W).
 * Same shape as js3d/temple3d.js: one touches a place, the Raider walks there, the lesson is played on the things themselves, then a sheet tells what is known from what the game invents.
 * Rules of the lessons: js/lessons-asgard.js ; numbers: LESSONS ; what they bring: FEATS.marteau (js/data.js). Models: assets/models/sources/decor/uppsala.py.
 * Drawn by the renderer of the game on its own canvas, under the menu, which is transparent on this page (assets/ui/menus/temple.css, uppsala.css).
 * ===================================================================== */
const Uppsala3D = (function () {
  const esc = (s) => MFMenu.esc(s).replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), fill = (s, ...v) => MFMenu.fill(s, ...v), V3 = (x, y, z) => new THREE.Vector3(x, y, z), cl = (x) => Math.max(0, Math.min(1, x)); let QUEST = 'uppsala', wish = '';   // wish: the quest whose door the player pushed, even long after it was completed
  function choose(id) { wish = QUESTS[id] && QUESTS[id].place === 'uppsala' && MFQuests.isOpen(id) ? id : ''; }
  /* What the page says of each quest. gold: at the start of the challenge, for each lesson ; hello, done: the volva, before the first lesson and after the last. */
  const ABOUT = {
    uppsala: { gold: () => FEATS.marteau.gold, face: () => tr('Face à Thor'), defy: () => tr('Défier Thor'), title: () => tr('La corne est levée'), hello: () => tr('Hier soir, ce jeune Raider a levé la corne et juré, devant toute la halle, de ne pas lâcher le marteau de Thor. Belle promesse. Voyons s\'il sait la tenir. Touchez le marais.'), done: () => tr('Il a tout appris, et il a toujours sa langue. Donnez-lui la corne, et allez voir Thor.') },
    gleipnir: { gold: () => FEATS.liens.gold, face: () => tr('Face à Týr'), defy: () => tr('Défier Týr'), title: () => tr('Un second serment'), hello: () => tr('On l\'a tant félicité pour le marteau qu\'il a repris la corne. Cette fois, il a juré de lier Fenrir. Personne ne lui demandait rien. Touchez la halle, et sans bruit : ils dorment encore.'), done: () => tr('Il marche sans bruit, et sa main ne tremble plus. Qu\'il en profite : il l\'a encore. Allez voir Týr.') },
  }, about = () => ABOUT[QUEST];
  const ids = () => QUESTS[QUEST].pieces.map((p) => p.id), piece = (id) => QUESTS[QUEST].pieces.find((p) => p.id === id), learnt = (id) => MFQuests.got(QUEST, piece(id));
  const nextOne = () => ids().find((id) => !learnt(id)) || '', open = (id) => learnt(id) || id === nextOne();

  /* --- Words --- */
  const NAME = { marais: () => tr('Le marais'), soufflet: () => tr('Le soufflet'), enclume: () => tr('L\'enclume'), pre: () => tr('Au pré') };
  const INTRO = {
    marais: () => tr('Un marteau de fer ne craint que le fer. Le nôtre dort sous la tourbe. Toutes ces mares brillent, mais trois seulement disent vrai. Touchez l\'eau, et regardez ce que fait la pellicule.'),
    soufflet: () => fill(tr('Deux soufflets, un pour chaque main. L\'un, puis l\'autre, sans jamais s\'arrêter : le feu doit rester chaud {0} secondes. Une mouche viendra. Brokkr l\'a chassée, et le marteau de Thor a le manche trop court.'), LESSONS.soufflet.want),
    enclume: () => tr('Le fer parle par sa couleur. Laissez-le dans le feu jusqu\'à ce qu\'il soit orange. Sortez-le, frappez vite, et remettez-le au feu avant qu\'il ne rougisse.'),
    pre: () => tr('Voici un cheval, une corde et trois pieux. Il ne lâchera pas la corde, vous l\'avez ganté. À vous de le pencher : appuyez, puis glissez du côté où est le pieu.'),
  };
  /* What the volva answers to what just happened. */
  function answer(L) {
    if (W.has(at)) return W.answer(L);
    const w = L.word, K = LESSONS[at];
    if (at === 'marais') return !w ? tr('Touchez une mare du bout du bâton.') : w.k === 'grease' ? tr('Elle se referme : c\'est du gras, des plantes qui pourrissent. Cherchez ailleurs.') : w.k === 'plates' ? tr('Elle se brise en plaques : il y a du fer dessous. Roulez la tourbe avec le doigt.')
      : w.k === 'open' ? tr('Prenez les morceaux couleur de rouille.') : w.k === 'stone' ? tr('Une pierre grise, rien de plus. Il la repose.') : w.k === 'ore' ? tr('Voilà du fer. Il en reste un.') : K.want - L.good === 1 ? tr('Bien. Encore une mare.') : fill(tr('Bien. Encore {0} mares.'), K.want - L.good);
    if (at === 'soufflet') return L.bite ? [tr('Elle le pique à la main ! Ne la chassez pas, soufflez.'), tr('Au cou, maintenant ! Soufflez, soufflez.'), tr('Sur la paupière ! C\'est là que Brokkr a cédé.')][L.bite.i] : !L.on ? tr('Appuyez sur un soufflet, puis sur l\'autre.') : w && w.k === 'swat' && L.all - (w.t || 0) < 9 && L.h < K.hot ? tr('Il a lâché le soufflet pour la chasser. Rattrapez le feu !') : L.h < K.hot ? (w && w.k === 'soon' && L.since < 0.6 ? tr('Trop vite : le soufflet n\'a pas le temps de se remplir.') : tr('Le feu a faim. L\'un, puis l\'autre.')) : tr('Bien. Gardez ce souffle.');
    if (at === 'enclume') return L.fire ? (w && w.k === 'burnt' ? tr('Trop longtemps : le fer a brûlé, il faut en refaire une partie. Guettez l\'orange.') : tr('Regardez sa couleur.')) : !w ? tr('Frappez !') : w.k === 'hot' ? tr('Presque blanc : il s\'écrase. Laissez-le tomber à l\'orange.') : w.k === 'cold' ? tr('Trop froid, il se fend. Au feu !') : tr('Bien. Tant qu\'il est orange.');
    return !L.on ? [tr('Au pas, d\'abord. Appuyez, puis glissez vers le pieu.'), tr('Au trot, maintenant. Regardez le pieu qui vient, pas le cheval.'), tr('Au galop. Il jure moins fort, je trouve.')][L.r] || '' : tr('Penchez-le vers le pieu.');
  }
  const FAULT = {
    cold: () => tr('Le feu est mort. Une forge ne pardonne pas les bras qui se reposent. On recommence.'),
    missed: (w) => (w.side > 0 ? tr('Manqué : le pieu était plus à droite. Penchez-le tout de suite, la corde met du temps à suivre.') : tr('Manqué : le pieu était plus à gauche. Penchez-le tout de suite, la corde met du temps à suivre.')),
  };
  const fault = () => { const w = L && L.word; return w && FAULT[w.k] ? FAULT[w.k](w) : ''; };
  const BRINGS = {
    marais: () => tr('Le choc et la foudre du marteau ne feront plus rien à votre porte-serment.'), soufflet: () => tr('Votre porte-serment aura des gants de fer : il ne lâchera plus le marteau.'),
    enclume: () => tr('Votre porte-serment aura une ceinture de force. Il fera pencher le marteau bien davantage.'), pre: () => tr('Le marteau tanguera deux fois moins, et vous verrez où il va passer.'),
  };
  /* What is known, then what the game invents. Sources: docs/20. */
  const SHEET = {
    marais: [() => tr('Une bonne partie du fer des Vikings sortait des marais. Des bactéries l\'y déposent, et laissent sur l\'eau une pellicule brillante. Touchée, elle se brise en plaques ; une pellicule de gras se referme. On fait encore ce test aujourd\'hui.'), () => tr('Un fer qui protège de la foudre : c\'est tout le contraire. Et il fallait des paniers entiers de minerai, puis un four, pour une seule hache.')],
    soufflet: [() => tr('Dans l\'Edda de Snorri, Brokkr souffle pendant que son frère Sindri forge Mjöllnir. Une mouche le pique trois fois. Il la chasse un instant, et le manche est trop court. Thor le tient avec des gants de fer.'), () => tr('La forme de ces soufflets, connus par des images seulement. Et Snorri ne nomme pas la mouche. On y reconnaît Loki, qui avait parié sa tête.')],
    enclume: [() => tr('Les forgerons jugeaient la chaleur du fer à sa couleur. Dans les tombes, on trouve leurs outils : pinces, marteaux, petites enclumes en bloc. Thor possède une ceinture qui double sa force, dit l\'Edda.'), () => tr('Une ceinture forgée en une journée par un apprenti. Celle de Thor s\'appelle Megingjörd, et personne ne raconte d\'où elle vient.')],
    pre: [() => tr('Lors des fêtes, on jurait devant tous, la main sur un sanglier ou une corne à la main. C\'est le heitstrenging. Les sagas racontent souvent des serments que l\'on regrette au matin.'), () => tr('Cet exercice, et l\'homme emporté par le marteau. L\'idée d\'un marteau que seul un être « digne » peut lever vient des bandes dessinées Marvel, pas des mythes.')],
  };

  /* --- Icons --- */
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = {
    marais: line('M2 18c3-2 5-2 8 0s6 2 12-1M4 21c4-1 9-1 15 0M8 14V6M8 6c-2-1-2-3 0-5 2 2 2 4 0 5M14 13V8M14 8c-2-1-2-3 0-4 2 1 2 3 0 4M19 14v-3'), soufflet: line('M2 12h3M5 12c1-6 9-7 13-1l4 1-4 1C14 19 6 18 5 12zM9 8l2 8M13 8l1 8'), enclume: line('M3 6h14c0 0 1 4 5 4-1 3-5 3-7 3v3h2v4H7v-4h2v-3C6 13 4 10 3 6z'),
    pre: line('M4 21v-8c0-5 4-7 8-9l2-2 1 3c3 1 4 4 6 6l-2 3-5-2c-1 3 1 5 1 9M10 9v.5'), lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3), glisser: line('M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16', 2.4),
    rouler: line('M14 6a6 6 0 1 0 .1 0zM14 9a3 3 0 1 0 .1 0zM2 18h12M2 14l-1 4', 2), poing: line('M7 11V6a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v8c0 5-3 7-6 7s-5-1-7-5l-2-4c0-2 2-2 3-1z'), feu: line('M12 22c-5 0-7-3-7-7 0-5 5-6 5-13 4 3 9 8 9 13 0 4-2 7-7 7zM12 22c-3-2-2-5 0-7 2 2 3 5 0 7z'), pinces: line('M5 21L14 9M9 21L10 9M14 9l4-6M10 9L8 3M14 9h-4'), frapper: line('M4 20L13 11M10 5l3-3 8 8-3 3zM13 8l3 3'), mouche: line('M12 9v8M12 6a2 2 0 1 0 .1 0zM12 10C8 5 3 6 3 9s5 4 9 3M12 10c4-5 9-4 9-1s-5 4-9 3M9 18l-2 3M15 18l2 3'),
  };

  /* --- State --- */
  let at = '', phase = '', L = null, resumed = true, pageEl = null, was = false, shown = '';   // at: the lesson one is in, '' in the court ; phase: intro, play, sheet
  function go(id) { if (!open(id)) return false; at = id; phase = 'intro'; L = null; const s = SPOT[id]; if (s.inside) enter(s.stand); else walk(her, s.stand, s.via); walk(volva, s.seer); aim(id); return true; }
  /* Inside the hall: another set, away from the court (js3d/gleipnir3d.js). The picture cuts, nobody walks there. */
  const within = () => goal === 'chat'; function enter(to) { her.path = []; her.via = null; her.g.position.set(to[0], 0, to[1]); her.g.rotation.y = Math.PI / 2; view = null; }
  function court() { if (within()) { enter(SPOT.chat.door); her.g.rotation.y = 0; } at = phase = ''; L = null; resumed = true; walk(her, HOME); walk(volva, DESK); aim('cour'); drop(); }
  function begin() { L = startLesson(at, Math.random); phase = 'play'; resumed = true; for (const p of pools) p.t = p.k = 0; heave = 9; swing = 9; }
  function finish() { phase = 'sheet'; drop(); Sound.quest(MFQuests.learn(QUEST, at) ? 'won' : 'open'); if (!within()) walk(her, SPOT[at].stand, SPOT[at].via); }
  /* Alpha: the link « Terminer l'épreuve » (QuickQuests, js/quests.js). */
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (!L) begin(); resumed = true; endLesson(L); finish(); }
  /* A gesture of the player inside a lesson. */
  function play(what, id) {
    if (phase !== 'play' || !resumed || !L || L.done) return; const from = L.at, n = L.word && L.word.n, done = actLesson(L, what, id); if (!done) return;
    if (W.has(at)) { W.heard(L, what, done); if (L.done) finish(); return; }
    if (what === 'poke') { const p = pools[+id]; p.t = 0; p.k = L.pools[+id].iron ? 1 : 2; rod = { i: +id, t: 0 }; walk(her, [POOLS[+id][0] - 1.05, PATH]); Sound.quest('water'); }
    if (done === 'open') Sound.quest('plant'); if (what === 'lump') { if (done === 'wrong') { nudge = { i: +id, t: 0 }; Sound.select(); } else { Sound.quest('give'); if (from !== L.at) { gone = { i: from, t: 0 }; } } }
    if (what === 'pump') { heave = 0; side = id; Sound.quest('souffle'); if (hot()) spark(EMBER, 5, 0.5); }
    if (what === 'swat') Sound.error(); if (what === 'take' || what === 'fire') Sound.quest(what === 'take' ? 'open' : 'plant');
    if (what === 'hit') { swing = 0; Sound.quest('fer'); spark(BLOCK, done === 'good' ? 16 : 4, 1.4); if (done !== 'good' && L.word.n !== n) Sound.error(); }
    if (L.done) finish();
  }

  /* --- The page: the places, over the scene, and the volva at its side --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  /* Pressed, not clicked: the bellows and the hammer answer under the finger. touch: the thing itself, in the scene. */
  const tap = (act, icon, label, on) => `<button type="button" data-tap="${act}" class="mtp-tool${on ? ' is-on' : ''}" title="${esc(label)}">${svg(ICON[icon])}<small>${esc(label)}</small></button>`, touch = (act, label, cls) => `<button type="button" data-tap="${act}" data-spot="${act}" class="mtu-touch${cls ? ' ' + cls : ''}" title="${esc(label)}" aria-label="${esc(label)}"></button>`;
  function spots() {
    if (!at) return ids().map((id, i) => { const ok = learnt(id), can = open(id), why = can ? '' : fill(tr('Après « {0} »'), NAME[ids()[i - 1]]());
      return btn('go:' + id, `<i>${svg(ICON[ok ? 'done' : can ? id : 'lock'])}</i><b>${esc(NAME[id]())}</b>${why ? `<small>${esc(why)}</small>` : ''}`, 'mtp-place' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="${id}"${can ? '' : ' disabled'}`); }).join('');
    if (phase !== 'play' || !resumed) return ''; if (W.has(at)) return W.spots(L);
    if (at === 'marais') return L.at < 0 ? L.pools.map((p, i) => (p.seen || p.done ? '' : touch('poke:' + i, fill(tr('Mare {0}'), i + 1), 'is-pool'))).join('') : L.roll < 1 ? `<div class="mtu-hint" data-spot="roll">${svg(ICON.rouler)}</div>` : L.lumps.map((q, i) => (q.gone ? '' : touch('lump:' + i, fill(tr('Morceau {0}'), i + 1), 'is-lump'))).join('');
    if (at === 'soufflet') return touch('pump:g', tr('Soufflet de la main gauche'), 'is-bag') + touch('pump:d', tr('Soufflet de la main droite'), 'is-bag') + (L.bite ? `<button type="button" data-tap="swat" data-spot="swat" class="mtu-fly" title="${esc(tr('Chasser la mouche'))}" aria-label="${esc(tr('Chasser la mouche'))}"></button>` : '');
    if (at === 'enclume') return L.fire ? touch('take', tr('Sortir le fer'), 'is-fire') : touch('hit', tr('Frapper'), 'is-iron') + touch('fire', tr('Remettre au feu'), 'is-fire');
    return '';
  }
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  function board() {   // what the lesson puts under the words of the volva
    const K = LESSONS[at]; if (W.has(at)) return W.board(L);
    if (at === 'marais') return pips(L.good, K.want);
    if (at === 'soufflet') return `<ul class="mtp-gauges"><li><span>${esc(tr('Le feu'))}</span><div class="mtp-bar mtu-heat"><b></b><i style="left:${K.hot * 100}%"></i></div></li><li><span>${esc(tr('Temps tenu'))}</span><div class="mtp-bar is-count"><b></b></div></li></ul><div class="mtp-tools is-two">${tap('pump:g', 'poing', tr('Main gauche'))}${tap('pump:d', 'poing', tr('Main droite'))}</div>`;
    if (at === 'enclume') return `<ul class="mtu-hues"><li style="--c:${hue(0.4)}">${esc(tr('Trop froid'))}</li><li style="--c:${hue((K.right[0] + K.right[1]) / 2)}">${esc(tr('Bon à battre'))}</li><li style="--c:${hue(0.93)}">${esc(tr('Trop chaud'))}</li></ul><ul class="mtp-gauges"><li><span>${esc(tr('La ceinture'))}</span><div class="mtp-bar is-count"><b></b></div></li></ul><div class="mtp-tools is-two">${L.fire ? tap('take', 'pinces', tr('Sortir le fer')) : tap('fire', 'feu', tr('Au feu'))}${tap('hit', 'frapper', tr('Frapper'))}</div>`;
    return pips(L.r, K.pace.length) + `<div class="mtp-pad mtu-pad" role="slider" tabindex="0" aria-label="${esc(tr('Pencher le Raider'))}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"><u></u><i>${svg(ICON.glisser)}</i></div>`;
  }
  function trialButton() { const l = trialsOf('asgard'), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen('asgard', i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="asgard.${i}">${esc(about().defy())}</button>` : ''; }
  function panel() {
    const n = MFQuests.count(QUEST), all = ids().length, head = (title) => `<header><img src="assets/ui/menus/volva.jpg" alt="" draggable="false"><div><small>${esc(tr('La völva'))}</small><h2>${esc(title)}</h2></div></header>`, say = (t) => `<p aria-live="polite">${esc(t)}</p>`;
    if (!at) return head(n ? fill(tr('{0} leçons sur {1}'), n, all) : about().title()) + say(n === 0 ? about().hello() : n < all ? fill(tr('Il tient encore debout, c\'est un bon début. Prochaine leçon : « {0} ».'), NAME[nextOne()]()) : about().done()) + (n === all ? trialButton() : '');
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at]()) + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(tr('Leçon apprise')) + `<div class="mtp-sheet"><h3>${esc(about().face())}</h3><p>${esc(BRINGS[at]() + ' ' + fill(tr('Et {0} or de plus au départ.'), about().gold()))}</p><h3>${esc(tr('Ce que l\'on sait'))}</h3><p>${esc(SHEET[at][0]())}</p><h3>${esc(tr('Ce que le jeu invente'))}</h3><p>${esc(SHEET[at][1]())}</p></div>` + main('court', tr('Retour à Uppsala'));
    if (!resumed) return head(NAME[at]()) + say(fault()) + main('again', tr('Recommencer'));
    return head(NAME[at]()) + say(answer(L)) + board();
  }
  /* What the page shows depends on this only: it is written again when it changes, never under the finger of the player. */
  const sig = () => [at, phase, resumed, MFI18N.getLang(), MFQuests.count(QUEST), L ? W.has(at) ? W.sig(L) : at === 'marais' ? [L.at, L.good, L.roll >= 1, L.pools.map((p) => +p.seen).join(''), L.lumps.map((q) => +q.gone).join('')].join() : at === 'soufflet' ? !!L.bite : at === 'enclume' ? L.fire : L.r : ''].join('|');
  function render() {
    if (!pageEl) return; shown = sig(); const f = document.activeElement, id = f && pageEl.contains(f) ? f.dataset.id || f.dataset.tap : '', where = at + phase + resumed;
    pageEl.querySelector('.mtp-panel').innerHTML = panel() + QuickQuests.lesson(phase, L); pageEl.querySelector('.mtp-spots').innerHTML = spots(); pageEl.dataset.at = at || 'cour'; pageEl.dataset.phase = phase;
    if (id) { const b = [...pageEl.querySelectorAll('[data-id], [data-tap]')].find((e) => (e.dataset.id || e.dataset.tap) === id && !e.disabled) || (where !== render.last && pageEl.querySelector('.mtp-panel .mfm-play')); if (b) b.focus({ preventScroll: true }); }
    render.last = where; free = null;
  }
  const HERE = () => Object.keys(QUESTS).filter((id) => QUESTS[id].place === 'uppsala'), taught = () => wish || HERE().find((id) => MFQuests.isOpen(id) && MFQuests.needed(id)) || HERE().filter((id) => MFQuests.isOpen(id)).pop() || 'uppsala';
  const page = () => (QUEST = taught(), `<div class="mtp mtu" data-at="cour"><div class="mtp-cover"><img src="assets/ui/menus/bg-asgard.jpg" alt="" draggable="false"></div><div class="mtp-spots"></div><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Uppsala'))}</h1></header><section class="mtp-panel"></section></div>`);
  function painted(stage) { pageEl = stage.querySelector('.mtu'); if (ready) pageEl.classList.add('is-ready'); render(); }
  function act(cmd) {
    if (!ready) return; const [name, id] = cmd.split(':');
    if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { begin(); Sound.select(); } else if (name === 'court') { court(); Sound.select(); } else if (name === 'quick') quick(); else if (name === 'again') { resumed = true; Sound.select(); }
    render();
  }
  function back() { Sound.select(); if (at) { court(); render(); } else MFUI.mode = 'defis'; }

  /* --- Gestures: things are pressed ; the turf is rolled and the rope is leaned by sliding, anywhere on the page --- */
  const here = () => typeof MFUI !== 'undefined' && MFUI.mode === 'uppsala' && phase === 'play' && resumed && L && !L.done, rolling = () => here() && at === 'marais' && L.at >= 0 && L.roll < 1, led = () => here() && at === 'pre', given = () => here() && at === 'gage';
  let hand = null, key = 0, held = null, calm = 0;   // hand: the finger or the mouse that slides ; held: a finger that was down when the page changed ; calm: until when clicks are not heard
  function drop() { hand = null; key = 0; }
  const px = (x, y, z) => { box.set(x, y, z).project(cam); return (box.x + 1) / 2 * window.innerWidth; };
  window.addEventListener('click', (e) => { if (e.timeStamp < calm && e.detail) { e.stopImmediatePropagation(); e.preventDefault(); return; } const b = here() && !e.detail && e.target.closest && e.target.closest('.mtu [data-tap]'); if (b) { const [w, i] = b.dataset.tap.split(':'); play(w, i); } }, true);   // no detail: the button was pressed from the keyboard
  window.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !e.target.closest || !here()) return; const b = e.target.closest('.mtu [data-tap]'); if (b) { const [w, i] = b.dataset.tap.split(':'); held = e.pointerId; b.classList.add('is-hit'); setTimeout(() => b.classList.remove('is-hit'), 140); play(w, i); return; }
    if (hand || e.target.closest('.mfm-head, [data-act]')) return;
    if (rolling()) { const [x] = POOLS[L.at]; held = e.pointerId; hand = { id: e.pointerId, from: e.clientX, to: L.roll, half: Math.max(60, px(x + TURF / 2, 0, PATH) - px(x - TURF / 2, 0, PATH)) }; return; }
    if (given()) { held = e.pointerId; if (e.pointerType !== 'mouse') hand = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    if (!led()) return; const pad = e.target.closest('.mtp-pad'), W = window.innerWidth, half = pad ? pad.clientWidth / 2 - 22 : Math.max(48, Math.min(170, W * 0.2)), r = pad && pad.getBoundingClientRect(); held = e.pointerId;
    hand = { id: e.pointerId, from: e.clientX, to: pad ? (e.clientX - r.left - r.width / 2) / half : L.R.to, half: half }; play('lead', hand.to);
  });
  /* The hand in the jaws follows the mouse, no button held, or the finger that slides ; it feels every move, in any direction, while the dog growls. */
  let mouse = null; function offer(e, from) { const dx = e.clientX - from.x, dy = e.clientY - from.y, all = Math.max(240, Math.min(620, window.innerWidth * 0.45)); from.x = e.clientX; from.y = e.clientY; play('hand', (L.H.mood === 'growl' ? Math.hypot(dx, dy) : dx) / all); }
  window.addEventListener('pointermove', (e) => { if (given()) { if (e.pointerType === 'mouse') { if (mouse) offer(e, mouse); else mouse = { x: e.clientX, y: e.clientY }; } else if (hand && hand.id === e.pointerId) offer(e, hand); return; } mouse = null; if (!hand || hand.id !== e.pointerId) return; let x = hand.to + (e.clientX - hand.from) / hand.half; if (rolling()) { play('roll', x); return; } if (!led()) return; if (Math.abs(x) > 1) { x = hand.to = Math.sign(x); hand.from = e.clientX; } play('lead', x); });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (held === e.pointerId) { held = null; calm = e.timeStamp + 350; } if (hand && hand.id === e.pointerId) drop(); });
  window.addEventListener('blur', drop); window.addEventListener('contextmenu', (e) => { if (hand || here()) e.preventDefault(); });
  window.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !here()) return; if (at === 'soufflet') { if (!e.repeat) play('pump', d < 0 ? 'g' : 'd'); } else if (led() || rolling() || given()) key = d; else return; e.preventDefault(); });
  window.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') key = 0; });

  /* --- The place. A person is 1.1 high --- */
  const HOME = [1.7, 2.7], DESK = [0.5, 2.1], FORGE = [-6.2, -2.1], POOLS = [[-7.1, 3.1], [-4.9, 2.7], [-2.8, 3.2], [-6.4, 5.4], [-4.1, 5.5], [-2, 5.3]], PATH = 4.3, TURF = 1.3, LANE = { x: 7.3, z: 6.9, step: 0.92, half: 1.75 };
  const inForge = (x, y, z) => [FORGE[0] + x, y, FORGE[1] + z], BAG = { g: inForge(-1.05, 0.5, -0.86), d: inForge(-1.05, 0.5, -0.24) }, EMBER = inForge(0.02, 0.72, -0.55), BLOCK = inForge(1.15, 0.62, 0.35), TALL = 0.56, REACH = 2.5;   // REACH: length of the rope
  /* c: middle of what must be seen ; w, h: half sizes across and up the picture ; from: where the camera looks from. tall: the same on a screen held upright. */
  const SPOT = {
    cour: { c: [0.2, 0.3, -0.2], w: 10.6, h: 6.3, from: [0.05, 1.0, 1], tall: { c: [0.2, 0.3, 0.2], w: 9.6, h: 7.6, from: [0.03, 1.55, 1] } },
    marais: { c: [-4.6, 0.1, 4.1], w: 3.9, h: 2.5, from: [0.05, 1.25, 1], stand: [-1.6, PATH], via: [[-0.7, PATH]], seer: [-3.6, 1.1], label: [-4.6, 0.7, 4.1] },
    trou: { c: [-4.6, 0.2, PATH], w: 1.5, h: 1.05, from: [0.05, 1.35, 1] },
    soufflet: { c: inForge(-0.85, 0.66, -0.5), w: 1.35, h: 0.9, from: [0.4, 0.3, 1], stand: [FORGE[0] - 1.72, FORGE[1] - 0.55], via: [[FORGE[0] - 1.1, FORGE[1] + 1.7], [FORGE[0] - 1.72, FORGE[1] + 0.5]], seer: [FORGE[0] - 1.9, FORGE[1] + 1.75], label: inForge(-1.1, 2.5, -1.2) },
    enclume: { c: inForge(0.75, 0.68, 0), w: 1.75, h: 0.95, from: [0.12, 0.34, 1], stand: [FORGE[0] + 1.62, FORGE[1] + 0.3], via: [[FORGE[0] + 1.6, FORGE[1] + 1.7]], seer: [FORGE[0] + 2.7, FORGE[1] + 0.9], label: inForge(2.0, 0.6, 1.6) },
    pre: { c: [LANE.x, 0.5, 0], w: 2.5, h: 1.75, from: [0, 0.62, 1], follow: true, tall: { w: 2.2, h: 2.4, from: [0, 0.8, 1], follow: true }, stand: [LANE.x, LANE.z], via: [[4.4, 5]], seer: [4.6, 3.4], label: [LANE.x, 0.7, 2.4] },
  };
  /* Lumps of the pit, from the middle of the strip of turf. */
  /* The lessons against Tyr. */
  const W = GleipnirLessons({ esc: esc, fill: fill, line: line, svg: svg, V3: V3, cl: cl, touch: touch, tap: tap, pips: pips, at: () => at, walk: (p, to) => walk(p, to), spark: (...a) => spark(...a), between: (...a) => between(...a), grip: (...a) => grip(...a), person: (...a) => person(...a), play2: (...a) => play2(...a) });
  Object.assign(NAME, W.NAME); Object.assign(INTRO, W.INTRO); Object.assign(BRINGS, W.BRINGS); Object.assign(SHEET, W.SHEET); Object.assign(FAULT, W.FAULT); Object.assign(ICON, W.ICON); Object.assign(SPOT, W.SPOT);
  const LUMP = [[-0.46, -0.12], [-0.2, 0.17], [0.03, -0.17], [0.27, 0.13], [0.48, -0.1]], pit = (i) => [POOLS[L.at][0] + LUMP[i][0], 0.09, PATH + LUMP[i][1]];
  let S = null, cam = null, ready = false, asked = false, free = null, view = null, goal = 'cour', t = 0, her = null, volva = null, horse = null, pools = [], turf = null, lumps = [], bags = {}, iron = null, sledge = null, stick = null, fly = null, posts = [], rope = null, bits = [], glow = null, flames = [];
  let rod = null, nudge = null, gone = null, heave = 9, side = '', swing = 9, flown = 0, tilt = 0, thud = 0;   // rod: the stick in a pool ; heave, swing: s since the last breath, the last blow ; thud: posts already down
  const box = V3(), LOOK = V3(), hot = () => at === 'soufflet' && L && L.h >= LESSONS.soufflet.hot;
  /* The colour of iron, from grey to white. */
  const HUES = [[0, '#3a3b42'], [0.3, '#5e1f18'], [0.45, '#a82a14'], [0.54, '#ea5a14'], [0.66, '#ff8a1e'], [0.77, '#ffa62e'], [0.88, '#ffe27a'], [1, '#fffbe8']], c1 = new THREE.Color(), c2 = new THREE.Color();
  const hue = (h) => { let i = 1; while (i < HUES.length - 1 && h > HUES[i][0]) i++; const [a, A] = HUES[i - 1], [b, B] = HUES[i]; return '#' + c1.set(A).lerp(c2.set(B), cl((h - a) / (b - a))).getHexString(); };
  const canvas = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const q = new THREE.CanvasTexture(c); q.anisotropy = 4; return q; };
  let sun = null;
  function build(up, decor, man, nag, hound) {
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.3, 240); sun = new THREE.DirectionalLight('#ffeccc', 0.86); sun.position.set(-17, 26, 17); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; const q = sun.shadow.camera; q.left = q.bottom = -14; q.right = q.top = 14; q.near = 1; q.far = 70;
    S.add(new THREE.HemisphereLight('#dbe8ff', '#6d7a4a', 0.6), sun, sun.target); S.background = new THREE.Color('#c3d9e4'); S.fog = new THREE.Fog('#c3d9e4', 45, 130);
    const put = (lib, name, x, z, o) => { const m = Temple3D.take(lib, name), k = Object.assign({ y: 0, r: 0, s: 1 }, o), g = new THREE.Group(); g.add(m); g.position.set(x, k.y, z); g.rotation.y = k.r; g.scale.setScalar(k.s); S.add(g); return g; };
    const flat = (w, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; S.add(m); return m; };
    // the meadow all around, then the trodden ground
    const r = makeRNG(7), wild = canvas(256, (g, n) => { g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, n, n); for (let i = 0; i < 90; i++) { const x = r() * n, y = r() * n, w = 14 + r() * 38, k = i % 2 ? '255,255,235' : '120,140,110'; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { const l = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, w); l.addColorStop(0, `rgba(${k},.32)`); l.addColorStop(1, `rgba(${k},0)`); g.fillStyle = l; g.fillRect(x + dx - w, y + dy - w, 2 * w, 2 * w); } } }); wild.wrapS = wild.wrapT = THREE.RepeatWrapping; wild.repeat.set(16, 16);
    flat(220, 220, 0, -0.03, 0, new THREE.MeshLambertMaterial({ color: '#8ba653', map: wild }));
    const paths = canvas(1024, (g, n) => { const u = (x) => (x + 14) / 28 * n, way = (w, pts) => { for (const [k, a] of [[1.5, 0.22], [1.15, 0.35], [0.8, 0.6]]) { g.strokeStyle = `rgba(150,118,78,${a})`; g.lineWidth = w * k / 28 * n; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(u(x), u(z)) : g.moveTo(u(x), u(z)))); g.stroke(); } };
      way(1.3, [[1.2, 13.4], [1.2, 6], [1, 2.6], [-1.6, 0.4], [-2.4, -2.2]]); way(1.1, [[1, 2.6], [-2, 0.6], [-6.2, 0.1]]); way(1, [[1.2, 2.8], [4.6, 3.2], [7.3, 5.6]]); way(2, [[0.6, 2.4], [1.6, 2.6]]); way(0.8, [[1.8, 1.6], [4.6, -3.4], [6.8, -6]]); way(2.1, [[LANE.x, 7], [LANE.x, -2.6]]); });
    const worn = flat(28, 28, 0, -0.012, 0, new THREE.MeshLambertMaterial({ map: paths, transparent: true, depthWrite: false })); worn.renderOrder = 1;
    put(up, 'tourbiere', 0, 0); put(up, 'forge', FORGE[0], FORGE[1]); put(up, 'halle', 1.3, -5.9, { r: 0.34 }); put(up, 'metier', 2.9, -1.7, { r: -0.35 }); put(up, 'if', 10.1, -7.2, { s: 1.25 }); const well = put(up, 'source', 6.9, -7.1, { s: 1.05 }); flat(2.1, 1.7, 6.9, 0.04, -7.1, new THREE.MeshPhongMaterial({ color: '#2a6f7c', transparent: true, opacity: 0.75, shininess: 90, specular: '#dff4ff', map: canvas(64, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill(); }) })); well.scale.y = 1.2;
    put(up, 'buches', BAG.g[0] - 0.12, BAG.g[2] + 0.31, { s: 0.95, r: Math.PI / 2, y: -0.02 }); put(up, 'enclume', BLOCK[0], BLOCK[2]); put(up, 'buches', -3.1, -3.7, { s: 1.2, r: 0.3 });
    for (const [x, z, s] of [[-13, -20, 1.25], [3.5, -24, 1.35], [18, -20, 1.2]]) put(up, 'tertre', x, z, { s: s, r: x });
    for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1, z = LANE.z + 0.2 - (i >> 1) * 0.85; put(up, i % 3 ? 'caillou1' : 'caillou2', LANE.x + s * (LANE.half + 0.12 * Math.sin(i * 2)), z, { s: 0.8 + 0.3 * Math.sin(i * 5), r: i, y: -0.05 }); }
    for (const [n, x, z, s] of [['pine', -11, -5.5, 1.1], ['pine', -12.500, -1.500, 0.95], ['pineSnow', -9.200, -7.500, 1.2], ['birch', -4.200, -7.200, 1], ['pine', -13.200, 4, 1.05], ['birch', -10.200, 1.200, 0.9], ['pine', 13.500, -3.500, 1.15], ['birch', 11.600, 1.200, 1], ['pine', 13.800, 4, 1.1], ['pineSnow2', 14.500, -9, 1.3], ['pine', 5.200, -11.500, 1.2], ['pineSnow', -1.500, -12, 1.25], ['pine', -7, -13, 1.3], ['pineSnow2', 10, -14, 1.3], ['pine', -17, -9, 1.3], ['pine', 19, -8, 1.3], ['pineSnow', -20, -2, 1.3], ['pineSnow', 21, 1, 1.3], ['pine', -24, -14, 1.5], ['pine', 26, -14, 1.5], ['pineSnow2', -9, -28, 1.7], ['pineSnow', 11, -31, 1.7], ['pine', -26, -27, 1.7], ['pineSnow2', 28, -28, 1.7],
      ['heather', 4.200, 0.600, 1], ['heather', -9.400, 6.600, 1], ['heather', 3.400, 6.200, 1], ['meadow', 3.200, 4.400, 1], ['meadow2', -1.400, -0.800, 1], ['meadow', 9.900, 5.200, 1], ['meadow2', 10.600, -4.600, 1.1], ['meadow', 9.800, -1.200, 1.1], ['meadow2', -9.600, -0.400, 1], ['reed', -8.700, 3.200, 0.9], ['reed', -0.700, 5.900, 0.8], ['reed', -7.900, 6.300, 0.85], ['boulder', 4.700, -8.800, 0.8], ['boulder2', -10.600, -3.600, 0.8], ['runestone', -0.900, -1.600, 0.85]]) put(decor, n, x, z, { s: s, r: x * 3 + z });
    for (const [n, x, z] of [['mountain', -44, -92], ['mountain2', 38, -98]]) put(decor, n, x, z, { s: 0.95, y: -1.5 });
    // the pools: dark water, and on it a film that shines like oil, in pieces
    const film = canvas(128, (g, n) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x += 2) { const a = Math.sin(x * 0.045 + Math.sin(y * 0.06) * 1.6) + Math.sin(y * 0.07 + x * 0.02), h = 205 + a * 95; g.fillStyle = `hsl(${h}, 52%, ${62 + 8 * Math.sin(a * 5)}%)`; g.fillRect(x, y, 2, 1); } }), R = 0.72;
    pools = POOLS.map(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 0.03, z); S.add(g); const water = new THREE.Mesh(new THREE.CircleGeometry(R, 28), new THREE.MeshPhongMaterial({ color: '#17282c', shininess: 80, specular: '#9fc6d8' })); water.rotation.x = -Math.PI / 2; water.scale.y = 0.86; water.receiveShadow = true; g.add(water);
      const rn = makeRNG(i + 3), n = 8, ring = (k) => Array.from({ length: n }, (_, j) => { const a = j / n * Math.PI * 2 + (rn() - 0.5) * 0.35, d = k === 2 ? R * 0.97 : R * (0.4 + 0.18 * rn()); return [Math.cos(a) * d, Math.sin(a) * d]; }), A = ring(1), B = ring(2), cells = [A].concat(A.map((p, j) => [p, B[j], [(B[j][0] + B[(j + 1) % n][0]) * 0.52, (B[j][1] + B[(j + 1) % n][1]) * 0.52], B[(j + 1) % n], A[(j + 1) % n]]));
      const bits = cells.map((c) => { const mx = c.reduce((s, p) => s + p[0], 0) / c.length, my = c.reduce((s, p) => s + p[1], 0) / c.length, geo = new THREE.ShapeGeometry(new THREE.Shape(c.map((p) => new THREE.Vector2(p[0] - mx, p[1] - my)))), uv = geo.attributes.uv, po = geo.attributes.position; for (let j = 0; j < uv.count; j++) uv.setXY(j, (po.getX(j) + mx) / 1.6 + 0.5 + i * 0.13, (po.getY(j) + my) / 1.6 + 0.5); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: film, transparent: true, opacity: 0.62, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.userData = { x: mx, y: my, a: (rn() - 0.5) * 1.1 }; m.renderOrder = 2; g.add(m); return m; });
      const hole = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: '#1a2d31', transparent: true, opacity: 0.9, depthWrite: false })); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.012; hole.renderOrder = 3; hole.visible = false; g.add(hole); return { g: g, bits: bits, hole: hole, t: 9, k: 0 };
    });
    turf = { g: new THREE.Group() }; turf.strip = Temple3D.take(up, 'bande'); turf.roll = Temple3D.take(up, 'rouleau'); turf.pit = new THREE.Mesh(new THREE.PlaneGeometry(TURF, 0.8), new THREE.MeshLambertMaterial({ color: '#2a1c12' })); turf.pit.rotation.x = -Math.PI / 2; turf.pit.position.y = 0.022; turf.pit.receiveShadow = true; turf.roll.scale.z = 0.8; turf.g.add(turf.strip, turf.roll, turf.pit); S.add(turf.g);
    lumps = LUMP.map((_, i) => { const g = new THREE.Group(); for (const n of [i % 2 ? 'fer1' : 'fer2', i % 2 ? 'caillou1' : 'caillou2']) g.add(Temple3D.take(up, n)); g.rotation.y = i * 1.3; S.add(g); return g; });
    for (const s of ['g', 'd']) { const o = new THREE.Group(); o.add(Temple3D.take(up, 'soufflet')); o.position.set(...BAG[s]); o.scale.set(0.8, 0.8, 0.85); S.add(o); bags[s] = o; }
    iron = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#30323a', roughness: 0.6, metalness: 0.2 })); iron.castShadow = true; S.add(iron); sledge = Temple3D.take(up, 'masse'); S.add(sledge); fly = Temple3D.take(up, 'mouche'); S.add(fly);
    stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 1, 7), new THREE.MeshLambertMaterial({ color: '#7a5a3a' })); rope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), new THREE.MeshLambertMaterial({ color: '#cbb283' })); stick.castShadow = rope.castShadow = true; S.add(stick, rope);
    posts = [0, 1, 2].map(() => { const o = Temple3D.take(up, 'pieu'); S.add(o); o.userData.k = 0; return o; });
    const dot = canvas(64, (g) => { const l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); });
    for (let i = 0; i < 44; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#ffc35a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.userData = { t: 9, d: 1 }; S.add(s); bits.push(s); }
    flames = [0, 1, 2, 3, 4, 5, 6].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: ['#ff6a1c', '#ffb03c', '#ff8428'][i % 3], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); S.add(s); return s; }); glow = new THREE.PointLight('#ff9a48', 0.6, 5, 1.7); glow.position.set(EMBER[0], EMBER[1] + 0.5, EMBER[2] + 0.2); S.add(glow); const lamp = new THREE.PointLight('#ffd9a8', 0.55, 6.5, 1.2); lamp.position.set(...inForge(0.2, 1.35, 1.1)); S.add(lamp);   // under the roof, so that the hands are seen
    her = person(man, HOME, 0); horse = person(nag, [LANE.x, LANE.z - REACH], Math.PI, 0.6); her.g.traverse((n) => { if (n.isBone && (n.name === 'Axe' || n.name === 'Shield')) her.hide.push(n); });
    const g = new THREE.Group(), staff = Temple3D.take(up, 'baton'); g.add(Temple3D.take(up, 'volva'), staff); staff.position.set(-0.25, 0, 0.17); g.position.set(DESK[0], 0, DESK[1]); S.add(g); volva = { g: g, path: [], t: 0 }; W.build(up, S, put, hound);
    aim('cour'); view = null; ready = true; court(); if (pageEl) pageEl.classList.add('is-ready'); render();
  }
  function person(gltf, at, yaw, size) {
    const body = THREE.SkeletonUtils.clone(gltf.scene), g = new THREE.Group(); body.scale.setScalar(size || TALL);
    body.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; m.material = m.material.clone(); if (m.material.userData.mfDisplayTexture && m.material.map) m.material.map.encoding = THREE.LinearEncoding; });
    g.add(body); g.position.set(at[0], 0, at[1]); g.rotation.y = yaw; S.add(g); const mix = new THREE.AnimationMixer(body), clip = (n) => { const a = gltf.animations.find((q) => q.name === n); return a ? mix.clipAction(a) : null; };
    const bone = (n) => body.getObjectByName(n) || body.getObjectByName(n.replace('.', '')), arm = (s) => ['UpperArm', 'Forearm', 'Hand'].map((n) => bone(n + '.' + s)), p = { g: g, body: body, mix: mix, idle: clip('Idle'), walk: clip('Walk'), path: [], via: [], on: null, hide: [], arms: { g: arm('L'), d: arm('R') } }; p.on = p.idle; p.idle.play(); mix.update(0.1); return p;
  }
  const PACE = 3.4;
  /* via: the points he goes through on the way in, and again on the way out. */
  function walk(p, to, via) { if (!p) return; const same = via && p.via === via; p.path = (same ? [] : (p.via || []).slice().reverse().concat(via || [])).concat([to]); p.via = via || (at === 'marais' ? p.via : []); }
  function stepPerson(p, dt, face) {
    const q = p.g.position, to = p.path[0]; let yaw;
    if (to) { const dx = to[0] - q.x, dz = to[1] - q.z, d = Math.hypot(dx, dz), go = PACE * dt; if (d <= go) { q.x = to[0]; q.z = to[1]; p.path.shift(); } else { q.x += dx / d * go; q.z += dz / d * go; yaw = Math.atan2(dx, dz); } } else yaw = Math.atan2(face[0] - q.x, face[1] - q.z);
    if (yaw !== undefined) { let d = (yaw - p.g.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; p.g.rotation.y += d * Math.min(1, dt * 9); }
    if (!p.mix) { p.t += dt; q.y = to ? 0.02 * Math.abs(Math.sin(p.t * 9)) : 0; p.g.rotation.z = to ? 0.03 * Math.sin(p.t * 9) : 0.008 * Math.sin(p.t * 1.4); return; }
    play2(p, to ? p.walk : p.idle, 1.7, dt);
  }
  function play2(p, want, rate, dt) { if (want !== p.on) { want.reset().play(); want.crossFadeFrom(p.on, 0.2); p.on = want; } p.walk.timeScale = rate; p.mix.update(dt); for (const b of p.hide) b.scale.setScalar(1e-4); }
  /* An arm, bent so that the hand is there: shoulder, elbow, hand ; pole: where the elbow points. Also used by the flight of the hammer (js3d/feats3d.js). */
  const A = V3(), B = V3(), C = V3(), D = V3(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), pos = (b, v) => v.setFromMatrixPosition(b.matrixWorld);
  function turn(b, from, to) { Q.setFromUnitVectors(from.normalize(), to.normalize()); b.getWorldQuaternion(QP); Q.multiply(QP); b.parent.getWorldQuaternion(QP).invert(); b.quaternion.copy(QP.multiply(Q)); b.updateMatrixWorld(true); }
  function grip(arm, goal, pole) {
    if (!arm.every(Boolean)) return; const [u, f, h] = arm; pos(u, A); pos(f, B); pos(h, C); const a = A.distanceTo(B), b = B.distanceTo(C), way = D.copy(goal).sub(A), d = Math.min(way.length(), (a + b) * 0.995); way.normalize();
    const k = (a * a - b * b + d * d) / (2 * d), up = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), mid = A.clone().addScaledVector(way, k).addScaledVector(up, Math.sqrt(Math.max(0, a * a - k * k))), end = A.clone().addScaledVector(way, d);
    turn(u, B.clone().sub(A), mid.sub(A)); pos(f, B); pos(h, C); turn(f, C.clone().sub(B), end.sub(B));
  }
  /* A bar between two points. */
  const UP = V3(0, 1, 0); function between(m, a, b) { m.position.copy(a).lerp(b, 0.5); const v = b.clone().sub(a); m.scale.y = v.length(); m.quaternion.setFromUnitVectors(UP, v.normalize()); }
  function spark(o, n, up) { let k = 0; for (const s of bits) if (s.userData.t >= s.userData.d && k < n) { const a = k * 2.4 + t * 7; s.userData = { t: 0, d: 0.35 + 0.05 * (k % 7), x: o[0], y: o[1] + 0.08, z: o[2], vx: Math.cos(a) * (0.5 + 0.2 * (k % 5)), vy: up + 0.3 * (k % 4), vz: Math.sin(a) * (0.5 + 0.2 * (k % 3)) }; k++; } }
  const DIR = 'assets/models/', get = (u) => new Promise((ok, no) => new THREE.GLTFLoader().load(DIR + u, ok, undefined, no)); let files = null;
  /* The sculptures, loaded once, also used by the challenge of Thor (js3d/feats3d.js). */
  const sculpted = () => files || (files = get('asgard/decor/uppsala.glb').catch((e) => { files = null; throw e; }));
  function load() {
    asked = true; Promise.all([sculpted(), get('asgard/decor/decor.glb'), get('asgard/creatures/raider_ours.glb'), get('asgard/decor/cheval_fjord.glb'), get('asgard/creatures/loup.glb')]).then((l) => build(...l)).catch((e) => { asked = false; MFReport.send('modele', 'uppsala', String(e && e.message || e)); if (MFUI.mode !== 'uppsala') return; MFUI.mode = 'defis'; toast(tr('Uppsala n\'a pas pu s\'ouvrir. Vérifiez votre connexion.')); MFUI.toastT = 4; });
  }

  /* --- The camera: what must be seen fits in the part of the screen that the sheet of the volva leaves free --- */
  function aim(id) { goal = id; }
  function room() {
    if (free) return free; const W = window.innerWidth, H = window.innerHeight, p = pageEl && pageEl.querySelector('.mtp-panel'), r = p && p.getBoundingClientRect(), h = pageEl && pageEl.querySelector('.mfm-head').getBoundingClientRect();
    free = { x: 0, y: h ? h.bottom : 0, w: W, h: H, W: W, H: H }; if (r && r.width < W * 0.8) free.w = r.left; free.h = (r && r.width >= W * 0.8 ? r.top : H) - free.y; free.h = Math.max(120, free.h); return free;
  }
  const along = () => (at === 'pre' && L ? LANE.z - L.x * LANE.step : LANE.z);
  function frame(dt) {
    const R = room(), upright = R.w < R.h * 0.95, dig = goal === 'marais' && L && phase === 'play' && L.at >= 0, G = dig ? Object.assign({}, SPOT.trou, { c: [POOLS[L.at][0], 0.15, (PATH + POOLS[L.at][1]) / 2 * 0.4 + PATH * 0.6] }) : SPOT[goal], F = upright && G.tall ? Object.assign({}, G, G.tall) : G, k = Math.tan(cam.fov * Math.PI / 360);
    const d = Math.max(F.h / (k * R.h / R.H), F.w / (k * R.w / R.H)), dir = LOOK.set(...F.from).normalize(), z = F.follow ? along() - 1.9 : F.c[2], want = [F.c[0], F.c[1], z, F.c[0] + dir.x * d, F.c[1] + dir.y * d, z + dir.z * d, R.x + R.w / 2 - R.W / 2, R.y + R.h / 2 - R.H / 2];
    const dark = !!G.inside; S.fog.near = d + (dark ? 2 : 28); S.fog.far = d + (dark ? 9 : 120); S.fog.color.set(dark ? '#1b1210' : '#c3d9e4'); S.background.copy(S.fog.color); if (sun.target.position.x !== (dark ? W.IN : 0)) { sun.target.position.x = dark ? W.IN : 0; sun.position.x = sun.target.position.x - 17; } const s = view ? 1 - Math.exp(-dt * (F.follow && L && L.on ? 7 : 3.6)) : 1; view = want.map((v, i) => (view ? view[i] + (v - view[i]) * s : v));
    cam.position.set(view[3], view[4], view[5]); cam.aspect = R.W / R.H; cam.setViewOffset(R.W, R.H, -view[6], -view[7], R.W, R.H); cam.lookAt(view[0], view[1], view[2]); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  /* The buttons stay on the things they name. */
  const WHERE = { poke: (i) => [POOLS[i][0], 0.05, POOLS[i][1]], lump: (i) => pit(i), roll: () => [POOLS[L.at][0] - TURF / 2 + TURF * L.roll, 0.2, PATH], pump: (i) => [BAG[i][0] - 0.05, BAG[i][1] + 0.15, BAG[i][2]], swat: () => fly.position.toArray(), take: () => EMBER, fire: () => EMBER, hit: () => BLOCK, ...W.where };
  function pin() {
    const R = room(); for (const b of pageEl.querySelectorAll('[data-spot]')) { const [w, i] = b.dataset.spot.split(':'); if (at && !L) continue; box.set(...(WHERE[w] && at ? WHERE[w](i) : SPOT[w].label)).project(cam); const X = (box.x + 1) / 2 * R.W; if (at) W.fit(b, w, i, cam, R.W, R.H); b.style.transform = `translate(-50%, -50%) translate(${(at ? X : Math.max(46, Math.min(R.W - 46, X))).toFixed(1)}px, ${((1 - box.y) / 2 * R.H).toFixed(1)}px)`; }
  }

  /* --- Every image. on: this page is shown. dt: s since the last one --- */
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = null; if (ready) court(); at = phase = ''; L = null; } return; }
    if (!was) { was = true; view = null; if (ready) court(); hctx.clearRect(0, 0, hctx.canvas.width, hctx.canvas.height); if (!ready && !asked) load(); }
    if (!ready || !pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt; if (window.innerWidth !== (free && free.W) || window.innerHeight !== free.H) free = null;
    if (hand && !led() && !rolling() && !given()) drop(); if (key && given()) play('hand', Math.abs(key) * dt * 0.3); if (key && led()) play('lead', L.R.to + key * dt * 2.4); if (key && rolling()) play('roll', L.roll + Math.max(0, key) * dt * 0.8);
    if (L && phase === 'play' && resumed && !L.done) {
      const w = L.word && L.word.n, r = L.r; stepLesson(L, dt); if (L.word && L.word.n !== w) { if (fault()) { resumed = false; drop(); Sound.error(); } else if (W.has(at)) W.said(L.word.k); else if (L.word.k === 'burnt') Sound.error(); else if (L.word.k === 'bite') Sound.quest('open'); else if (L.word.k === 'down') Sound.quest('plant'); else if (L.word.k === 'more') Sound.quest('give'); }
      if (L.done) finish(); else if (r !== undefined && L.r !== r) drop();
    }
    if (sig() !== shown) render(); act3d(dt); frame(dt); pin(); gauges(); renderer.render(S, cam);
  }
  /* What moves, lesson by lesson. */
  function act3d(dt) {
    const live = !!L && (phase === 'play' || phase === 'sheet'), lane = at === 'pre' && live && phase === 'play'; heave += dt; swing += dt;
    stepPerson(volva, dt, at ? [her.g.position.x, her.g.position.z] : [cam.position.x, 40]);
    // the pools: a film of iron breaks and drifts, a film of grease closes again
    pools.forEach((p, i) => { p.t += dt; const q = at === 'marais' && live ? L.pools[i] : null, broke = q && q.seen && q.iron ? cl(p.t / 0.5) : 0, shut = q && q.seen && !q.iron ? Math.sin(cl(p.t / 1.6) * Math.PI) : 0; for (const b of p.bits) { const u = b.userData, e = broke * (2 - broke); b.position.set(u.x * (1 + 0.16 * e), 0.006, -u.y * 0.86 * (1 + 0.16 * e)); b.scale.set(1 - 0.17 * e, (1 - 0.17 * e) * 0.86, 1); b.rotation.z = u.a * 0.35 * e; b.material.opacity = q && q.done ? 0.3 : 0.62; } p.hole.visible = shut > 0.02; p.hole.scale.set(0.34 * shut, 0.29 * shut, 1); });
    const dug = at !== 'marais' || !live ? -1 : L.at >= 0 ? L.at : gone && gone.t < 0.5 ? gone.i : -1; if (gone) gone.t += dt; turf.g.visible = dug >= 0;
    if (turf.g.visible) { const k = L.at >= 0 ? L.roll : 1; turf.g.position.set(POOLS[dug][0] - TURF / 2, 0, PATH); turf.pit.position.x = TURF / 2; turf.strip.position.set(TURF * k, 0.0, 0); turf.strip.scale.set(Math.max(0.001, TURF * (1 - k)), 1, 0.8); turf.strip.visible = k < 0.99; const s = 0.35 + 0.65 * Math.sqrt(k); turf.roll.visible = k > 0.01; turf.roll.position.set(TURF * k + (k > 0.99 ? 0.16 : 0), 0.02 + 0.2 * s, 0); turf.roll.scale.set(s, s, 0.8); turf.roll.rotation.z = -k * 6.5; }
    if (nudge && (nudge.t += dt) > 0.6) nudge = null;
    lumps.forEach((g, i) => { const q = turf.g.visible && L.at >= 0 && L.lumps[i]; g.visible = !!q && !q.gone && L.roll > 0.12 + i * 0.17; if (!g.visible) return; g.children[0].visible = q.ore; g.children[1].visible = !q.ore; const [x, , z] = pit(i); g.position.set(x, -0.02 + (nudge && nudge.i === i ? Math.sin(nudge.t / 0.6 * Math.PI) * 0.28 : 0), z); g.scale.setScalar(0.85); });
    // the fire, the bellows, the iron, the fly
    const heat = at === 'soufflet' && live ? L.h : at === 'enclume' ? 0.7 : 0.35, puff = Math.exp(-heave * 5); flames.forEach((s, i) => { const k = (t * (1.1 + heat) + i / 7) % 1; s.position.set(EMBER[0] + Math.sin(i * 2.4) * 0.17, EMBER[1] - 0.06 + k * (0.25 + 0.6 * heat + 0.25 * puff), EMBER[2] + Math.cos(i * 2.4) * 0.12); s.scale.setScalar((0.2 + 0.3 * heat) * (1 - 0.6 * k)); s.material.opacity = (0.25 + 0.65 * heat) * (1 - k); }); glow.intensity = 0.35 + 1.5 * heat + 0.5 * puff + 0.1 * Math.sin(t * 11);
    for (const s of ['g', 'd']) { const full = at === 'soufflet' && live && side ? (s === side ? 0.35 + 0.65 * cl((heave - 0.12) / 0.5) * 0 : 0.35 + 0.65 * cl(heave / 0.28)) : 0.75; bags[s].scale.y += (0.85 * full - bags[s].scale.y) * Math.min(1, dt * 18); }
    const forged = at === 'enclume' && live, K = LESSONS.enclume, made = forged ? L.good / K.want : 0; iron.visible = forged; if (forged) { const h = L.done ? 0.6 : L.h, o = L.fire ? EMBER : BLOCK; iron.position.set(o[0], o[1] + (L.fire ? 0.02 : 0.015), o[2]); iron.scale.set(0.2 + 0.24 * made, 0.07 - 0.035 * made, 0.085 + 0.02 * made); iron.rotation.y = L.fire ? 0.5 : 0; iron.material.color.set('#26272c'); iron.material.emissive.set(hue(h)); iron.material.emissiveIntensity = 0.25 + 0.68 * cl((h - 0.2) * 3); }
    // the Raider
    const q = her.g.position; her.body.rotation.x = 0; her.body.position.set(0, 0, 0);
    if (lane) {
      const z = along(), x = LANE.x + L.R.y * (LANE.half - 0.45), run = L.on ? LESSONS.pre.pace[L.r] : 0; if (her.path.length) { stepPerson(her, dt, [LANE.x, -20]); } else { q.x += (x - q.x) * Math.min(1, dt * 14); q.z = z; tilt += ((run ? 0.42 : 0.1) - tilt) * Math.min(1, dt * 5); let d = (Math.PI - her.g.rotation.y) % (Math.PI * 2); if (d < -Math.PI) d += Math.PI * 2; if (d > Math.PI) d -= Math.PI * 2; her.g.rotation.y += d * Math.min(1, dt * 9); play2(her, her.idle, 1, dt); her.body.rotation.x = -tilt; her.g.rotation.z = -L.R.y * 0.1 - (L.R.to - L.R.y) * 0.22; }
      horse.g.position.set(LANE.x + (q.x - LANE.x) * 0.35, 0, z - REACH); horse.g.rotation.y = Math.PI; play2(horse, run ? horse.walk : horse.idle, 0.75 + run * 0.62, dt);
      L.posts.forEach((p, i) => { const o = posts[i]; o.visible = true; o.position.set(LANE.x + p.y * (LANE.half - 0.45), 0, LANE.z - p.x * LANE.step); o.userData.k += ((p.down ? 1 : 0) - o.userData.k) * Math.min(1, dt * 14); o.rotation.x = -1.45 * o.userData.k; if (!p.down) o.userData.k = 0; });
      if (run) for (const s of bits) if (s.userData.t >= s.userData.d) { s.userData = { t: 0, d: 0.4, x: q.x, y: 0.05, z: q.z + 0.1, vx: Math.sin(t * 40) * 0.5, vy: 0.7, vz: 0.6, dust: true }; break; }
    } else {
      tilt = 0; her.g.rotation.z = 0; posts.forEach((o, i) => { o.visible = true; o.rotation.x = 0; o.position.set(LANE.x + [-0.8, 0.75, -0.6][i], 0, LANE.z - [3.2, 5.9, 8.6][i] * LANE.step); }); horse.g.position.set(LANE.x, 0, LANE.z - REACH); play2(horse, horse.idle, 1, dt);
      const look = !at ? [cam.position.x, 40] : at === 'chat' ? [W.IN + 9, q.z] : at === 'riens' ? [q.x + 2, q.z - 0.6] : at === 'ruban' ? [q.x + 3, q.z - 1] : at === 'gage' ? [W.dog().g.position.x, W.dog().g.position.z] : at === 'soufflet' ? [EMBER[0], EMBER[2]] : at === 'enclume' ? [BLOCK[0], BLOCK[2]] : at === 'pre' ? [LANE.x, -20] : dug >= 0 ? [POOLS[dug][0], PATH] : rod ? POOLS[rod.i] : [POOLS[2][0], 3.6]; stepPerson(her, dt, look);
    }
    her.g.updateMatrixWorld(true); const still = !her.path.length, yaw = her.g.rotation.y, F = V3(Math.sin(yaw), 0, Math.cos(yaw)), O = V3(F.z, 0, -F.x), hands = { g: null, d: null };   // F: before him ; O: on his left
    rope.visible = stick.visible = sledge.visible = false; { const h = W.act3d(dt, L, at, live, her, QUEST === 'gleipnir'); if (h) hands.g = h; }
    if (at === 'pre' && still) { const h = q.clone().addScaledVector(F, lane ? 0.42 : 0.3); h.y = 0.68; hands.g = h.clone().addScaledVector(O, 0.05); hands.d = h.clone().addScaledVector(O, -0.05); rope.visible = true; horse.g.updateMatrixWorld(true); between(rope, h, V3(horse.g.position.x, 0.72, horse.g.position.z + 0.45)); }
    if (at === 'soufflet' && still) for (const s of ['g', 'd']) hands[s] = V3(BAG[s][0] - 0.5, BAG[s][1] + 0.27 * bags[s].scale.y + 0.02, BAG[s][2]);
    if (at === 'marais' && live && still && rod && (rod.t += dt) < 0.9) { const p = POOLS[rod.i], h = q.clone().addScaledVector(F, 0.3); h.y = 0.62; hands.d = h; stick.visible = true; const w = cl(rod.t / 0.18); between(stick, h.clone().add(V3(0, 0.12, 0)), V3(q.x + (p[0] - q.x) * w * 0.8, 0.32 - 0.3 * w, q.z + (p[1] - q.z) * w * 0.8)); }
    if (at === 'enclume' && still && live) { const k = swing < 0.09 ? cl(swing / 0.09) : 1 - cl((swing - 0.14) / 0.28), h = q.clone().addScaledVector(F, 0.12 + 0.16 * k).addScaledVector(O, -0.05); h.y = 1.0 - 0.27 * k; if (!L.fire || swing < 0.5) { hands.d = h; sledge.visible = true; sledge.position.copy(h); sledge.scale.setScalar(0.8); sledge.rotation.set(0, yaw - Math.PI / 2, 0, 'YXZ'); sledge.rotateZ(-0.35 - 1.3 * k); } else hands.g = V3(EMBER[0] + 0.45, EMBER[1] + 0.05, EMBER[2] + 0.35); }
    for (const s of ['g', 'd']) if (hands[s]) grip(her.arms[s], hands[s], O.clone().multiplyScalar(s === 'g' ? 0.6 : -0.6).setY(-0.7).addScaledVector(F, -0.3));
    const bite = at === 'soufflet' && live && L.bite; flown += ((bite ? 1 : 0) - flown) * Math.min(1, dt * 6); fly.visible = at === 'soufflet' && live && (flown > 0.03);
    if (fly.visible) { const spot = bite ? L.bite.i : 0, head = q.clone(); head.y = [0.78, 0.86, 1.0][spot]; head.addScaledVector(F, [0.42, 0.05, 0.2][spot]).addScaledVector(O, [0.3, 0.16, 0.08][spot]); fly.position.set(head.x + (1 - flown) * 1.1 + Math.sin(t * 23) * 0.02, head.y + (1 - flown) * 0.8 + Math.sin(t * 31) * 0.02, head.z + Math.sin(t * 19) * 0.02); fly.rotation.set(0, yaw + Math.PI / 2 + 0.3 * Math.sin(t * 7), 0.2); fly.scale.setScalar(0.62); }
    for (const s of bits) { const u = s.userData; u.t += dt; s.visible = u.t < u.d; if (!s.visible) continue; s.position.set(u.x + u.vx * u.t, Math.max(0.03, u.y + u.vy * u.t - 3.4 * u.t * u.t), u.z + u.vz * u.t); s.material.color.set(u.dust ? '#5a4a30' : '#ffb84a'); s.scale.setScalar(u.dust ? 0.3 + u.t : 0.07); s.material.opacity = 1 - u.t / u.d; }
  }
  function gauges() {
    if (!L || phase !== 'play' || !resumed) return; const grow = (b, k) => { if (b) b.style.transform = `scaleX(${cl(k).toFixed(3)})`; }, bars = pageEl.querySelectorAll('.mtp-bar b'), says = pageEl.querySelector('.mtp-panel > p'), text = answer(L); if (says && says.textContent !== text) says.textContent = text; if (W.has(at)) { W.gauges(L, pageEl); return; }
    if (at === 'soufflet') { grow(bars[0], L.h); grow(bars[1], L.t / LESSONS.soufflet.want); bars[0].classList.toggle('is-hot', L.h >= LESSONS.soufflet.hot); } if (at === 'enclume') grow(bars[0], L.good / LESSONS.enclume.want);
    const p = pageEl.querySelector('.mtu-pad'); if (p && at === 'pre') { const put = (e, x) => { e.style.left = `calc(22px + (100% - 44px) * ${((cl((x + 1) / 2))).toFixed(4)})`; }, next = L.posts.find((o) => L.x < o.x); put(p.children[0], next ? next.y : 0); p.children[0].hidden = !next; put(p.children[1], L.R.y); p.setAttribute('aria-valuenow', Math.round(L.R.y * 100)); }
  }
  return { page: page, choose: choose, painted: painted, act: act, back: back, draw: draw, sculpted: sculpted, grip: grip, NAME: NAME, BRINGS: BRINGS, quest: () => QUEST, beast: () => get('asgard/creatures/fenrir.glb'), state: () => ({ at: at, phase: phase, L: L, ready: ready, resumed: resumed }) };
})();
