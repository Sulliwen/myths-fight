/* =====================================================================
 * Myths Fight 3D — uppsala3d.js
 * Uppsala, the school of Asgard (docs/20 « Le marteau de Thor », « Le loup de Týr »): a place of its own, outside of any match, where a volva teaches a young Raider to keep the oath he has sworn.
 * Three quests are taught there, one at a time (QUEST): against Thor, the lessons of this file ; against Tyr, those of js3d/gleipnir3d.js (W) ; against Odin, those of js3d/raven3d.js (R), runestone3d.js (P) and hall3d.js (H), each in a scene of its own.
 * Same shape as js3d/temple3d.js: one touches a place, the Raider walks there, the lesson is played on the things themselves, then a sheet tells what it brings, with the note of the mythologist.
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
    hote: { gold: () => FEATS.joute.gold, face: () => tr('Face à Odin'), defy: () => tr('Défier Odin'), who: () => tr('Gestumblindi, caché'), img: 'assets/ui/hote/gestumblindi.webp', title: () => tr('L\'hôte aveugle'), hello: () => tr('Par ici. Non, ne regardez pas la pierre ! Je suis derrière. Odin porte mes habits, et un roi me cherche à cause de lui. Touchez la pierre, l\'air de rien.'), done: () => tr('Vous savez tout ce que je sais. Allez voir Odin. Et demandez-lui mes habits.') },
  }, about = () => ABOUT[QUEST];
  const ids = () => QUESTS[QUEST].pieces.map((p) => p.id), piece = (id) => QUESTS[QUEST].pieces.find((p) => p.id === id), learnt = (id) => MFQuests.got(QUEST, piece(id));
  const nextOne = () => ids().find((id) => !learnt(id)) || '', open = (id) => learnt(id) || id === nextOne();

  /* --- Words --- */
  const NAME = { marais: () => tr('Le marais'), soufflet: () => tr('Le soufflet'), enclume: () => tr('L\'enclume'), pre: () => tr('Au pré') };
  const INTRO = {
    marais: () => tr('Un marteau de fer ne craint que le fer. Le nôtre dort sous la tourbe. Toutes ces mares brillent, mais trois seulement disent vrai. Touchez l\'eau, et regardez ce que fait la pellicule.'),
    soufflet: () => fill(tr('Deux soufflets, un pour chaque main. L\'un, puis l\'autre, sans jamais s\'arrêter : le feu doit rester chaud {0} secondes. Une mouche viendra. Brokkr l\'a chassée, et le marteau de Thor a le manche trop court.'), LESSONS.soufflet.want),
    enclume: () => tr('Le fer parle par sa couleur. Laissez-le dans le feu jusqu\'à ce qu\'il soit orange. Sortez-le, frappez vite, et remettez-le au feu avant qu\'il ne rougisse.'),
    pre: () => tr('Le marteau de Thor ne s\'arrêtera pas pour vous laisser viser. Montez, lancez le cheval, et abattez les pieux en passant. Gardez-le en selle : il a horreur de la boue.'),
  };
  /* What the volva answers to what just happened. */
  function answer(L) {
    if (M()) return M().answer(L);
    const w = L.word, K = LESSONS[at];
    if (at === 'marais') return !w ? tr('Touchez une mare du bout du bâton.') : w.k === 'grease' ? tr('Elle se referme : c\'est du gras, des plantes qui pourrissent. Cherchez ailleurs.') : w.k === 'plates' ? tr('Elle se brise en plaques : il y a du fer dessous. Roulez la tourbe avec le doigt.')
      : w.k === 'open' ? tr('Prenez les morceaux couleur de rouille.') : w.k === 'stone' ? tr('Une pierre grise, rien de plus. Il la repose.') : w.k === 'ore' ? tr('Voilà du fer. Il en reste un.') : K.want - L.good === 1 ? tr('Bien. Encore une mare.') : fill(tr('Bien. Encore {0} mares.'), K.want - L.good);
    if (at === 'soufflet') return L.bite ? [tr('Elle le pique à la main ! Ne la chassez pas, soufflez.'), tr('Au cou, maintenant ! Soufflez, soufflez.'), tr('Sur la paupière ! C\'est là que Brokkr a cédé.')][L.bite.i] : !L.on ? tr('Appuyez sur un soufflet, puis sur l\'autre.') : w && w.k === 'swat' && L.all - (w.t || 0) < 9 && L.h < K.hot ? tr('Il a lâché le soufflet pour la chasser. Rattrapez le feu !') : L.h < K.hot ? (w && w.k === 'soon' && L.since < 0.6 ? tr('Trop vite : le soufflet n\'a pas le temps de se remplir.') : tr('Le feu a faim. L\'un, puis l\'autre.')) : tr('Bien. Gardez ce souffle.');
    if (at === 'enclume') return L.fire ? (w && w.k === 'burnt' ? tr('Trop longtemps : le fer a brûlé, il faut en refaire une partie. Guettez l\'orange.') : tr('Regardez sa couleur.')) : !w ? tr('Frappez !') : w.k === 'hot' ? tr('Presque blanc : il s\'écrase. Laissez-le tomber à l\'orange.') : w.k === 'cold' ? tr('Trop froid, il se fend. Au feu !') : tr('Bien. Tant qu\'il est orange.');
    if (!L.on) return [tr('Au pas, d\'abord. Menez le cheval à côté du pieu, et frappez quand il arrive.'), tr('Au trot. Maintenant, il y a des rochers.'), tr('Au galop ! Il y a aussi un mouton. Il ne bougera pas.')][L.r] || '';
    const k = w && L.on ? w.k : ''; return k === 'down' ? tr('Touché !') : k === 'early' ? tr('Trop tôt : il a frappé l\'air.') : k === 'missed' ? tr('Trop tard. Regardez loin devant.') : k === 'wide' ? tr('Trop loin. Menez le cheval plus près du pieu.') : k === 'trod' ? tr('C\'est le cheval qui l\'a eu. Cela ne compte pas.') : k === 'splash' ? tr('Une flaque. Le cheval ralentit, lui s\'en souviendra.') : k === 'fall' ? (w.of === 'mouton' ? tr('Le mouton n\'a rien. Lui, on va voir.') : tr('Le cheval a vu le rocher. Lui, non.')) : k === 'soft' ? (L.r < 2 ? tr('Pas assez d\'élan : le pieu n\'a pas bougé. Au trot !') : tr('Pas assez d\'élan : le pieu n\'a pas bougé. Au galop !')) : k === 'shy' ? tr('Au pas, il refuse l\'obstacle. Contournez-le.') : k === 'air' ? tr('Rien à frapper. Gardez votre bras.') : tr('À côté du pieu, puis frappez.');
  }
  const FAULT = {
    cold: () => tr('Le feu est mort. Une forge ne pardonne pas les bras qui se reposent. On recommence.'),
    short: (w) => fill(tr('{0} pieux abattus, il en fallait {1}. Le cheval revient au départ. Lui aussi.'), w.got, w.need),
  };
  const fault = () => { const w = L && L.word; return w && FAULT[w.k] ? FAULT[w.k](w) : ''; };
  const BRINGS = {
    marais: () => tr('Le choc et la foudre du marteau ne feront plus rien à votre porte-serment.'), soufflet: () => tr('Votre porte-serment aura des gants de fer : il ne lâchera plus le marteau.'),
    enclume: () => tr('Votre porte-serment aura une ceinture de force. Il fera pencher le marteau bien davantage.'), pre: () => tr('Le marteau tanguera deux fois moins, et vous verrez où il va passer.'),
  };
  /* The note of the mythologist (js3d/archives.js). Sources: docs/20. */
  const SHEET = {
    marais: () => tr('Une bonne partie du fer des Vikings sortait des marais. Des bactéries l\'y déposent, et laissent sur l\'eau une pellicule brillante. Touchée, elle se brise en plaques ; une pellicule de gras se referme. On fait encore ce test aujourd\'hui.'),
    soufflet: () => tr('Dans l\'Edda de Snorri, Brokkr souffle pendant que son frère Sindri forge Mjöllnir. Une mouche le pique trois fois. Il la chasse un instant, et le manche est trop court. Thor le tient avec des gants de fer.'),
    enclume: () => tr('Les forgerons jugeaient la chaleur du fer à sa couleur. Dans les tombes, on trouve leurs outils : pinces, marteaux, petites enclumes en bloc. Thor possède une ceinture qui double sa force, dit l\'Edda.'),
    pre: () => tr('Selon l\'Edda de Snorri, Odin, sur Sleipnir, fit la course avec le géant Hrungnir, sur Gullfaxi. Le géant le suivit jusque dans Ásgard, but trop, et menaça tout le monde. Thor le tua avec Mjöllnir, et donna Gullfaxi à son fils Magni.'),
  };
  Archives.keep('asgard', SHEET);

  /* --- Icons --- */
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = {
    marais: line('M2 18c3-2 5-2 8 0s6 2 12-1M4 21c4-1 9-1 15 0M8 14V6M8 6c-2-1-2-3 0-5 2 2 2 4 0 5M14 13V8M14 8c-2-1-2-3 0-4 2 1 2 3 0 4M19 14v-3'), soufflet: line('M2 12h3M5 12c1-6 9-7 13-1l4 1-4 1C14 19 6 18 5 12zM9 8l2 8M13 8l1 8'), enclume: line('M3 6h14c0 0 1 4 5 4-1 3-5 3-7 3v3h2v4H7v-4h2v-3C6 13 4 10 3 6z'),
    pre: line('M4 21v-8c0-5 4-7 8-9l2-2 1 3c3 1 4 4 6 6l-2 3-5-2c-1 3 1 5 1 9M10 9v.5'), lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3), glisser: line('M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16', 2.4),
    rouler: line('M14 6a6 6 0 1 0 .1 0zM14 9a3 3 0 1 0 .1 0zM2 18h12M2 14l-1 4', 2), poing: line('M7 11V6a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v8c0 5-3 7-6 7s-5-1-7-5l-2-4c0-2 2-2 3-1z'), feu: line('M12 22c-5 0-7-3-7-7 0-5 5-6 5-13 4 3 9 8 9 13 0 4-2 7-7 7zM12 22c-3-2-2-5 0-7 2 2 3 5 0 7z'), pinces: line('M5 21L14 9M9 21L10 9M14 9l4-6M10 9L8 3M14 9h-4'), frapper: line('M4 20L13 11M10 5l3-3 8 8-3 3zM13 8l3 3'), mouche: line('M12 9v8M12 6a2 2 0 1 0 .1 0zM12 10C8 5 3 6 3 9s5 4 9 3M12 10c4-5 9-4 9-1s-5 4-9 3M9 18l-2 3M15 18l2 3'),
  };

  /* --- State --- */
  let at = '', phase = '', L = null, resumed = true, pageEl = null, was = false, shown = '';   // at: the lesson one is in, '' in the court ; phase: intro, play, sheet
  function go(id) { if (!open(id) || [R, P, H].some((m) => m.has(id) && !m.ready())) return false; at = id; phase = 'intro'; L = null; const s = SPOT[id]; if (s.own) view = null; else if (s.inside) enter(s.stand); else walk(her, s.stand); walk(volva, s.seer); aim(id); return true; }
  /* Inside the hall: another set, away from the court (js3d/gleipnir3d.js). The picture cuts, nobody walks there. */
  const within = () => goal === 'chat'; function enter(to) { her.path = []; her.g.position.set(to[0], 0, to[1]); her.g.rotation.y = Math.PI / 2; view = null; }
  function court() { if (alone()) { view = null; if (alone().leave) alone().leave(); } if (within()) { enter(SPOT.chat.door); her.g.rotation.y = 0; } at = phase = ''; L = null; resumed = true; walk(her, HOME); walk(volva, DESK); aim('cour'); drop(); }
  function begin() { L = startLesson(at, Math.random); phase = 'play'; resumed = true; for (const p of pools) p.t = p.k = 0; heave = 9; swing = 9; }
  function finish() { phase = 'sheet'; drop(); Sound.quest(MFQuests.learn(QUEST, at) ? 'won' : 'open'); if (!within() && !alone()) walk(her, SPOT[at].stand); }
  /* Alpha: the link « Terminer l'épreuve » (QuickQuests, js/quests.js). */
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (!L) begin(); resumed = true; endLesson(L); finish(); }
  /* A gesture of the player inside a lesson. */
  function play(what, id) {
    if (phase !== 'play' || !resumed || !L || L.done) return; const from = L.at, n = L.word && L.word.n, done = actLesson(L, what, id); if (!done) return;
    if (M()) { M().heard(L, what, done); if (L.done) finish(); return; }
    if (what === 'poke') { const p = pools[+id]; p.t = 0; p.k = L.pools[+id].iron ? 1 : 2; rod = { i: +id, t: 0 }; walk(her, [POOLS[+id][0] - 1.05, PATH]); Sound.quest('water'); }
    if (done === 'open') Sound.quest('plant'); if (what === 'lump') { if (done === 'wrong') { nudge = { i: +id, t: 0 }; Sound.select(); } else { Sound.quest('give'); if (from !== L.at) { gone = { i: from, t: 0 }; } } }
    if (what === 'pump') { heave = 0; side = id; Sound.quest('souffle'); if (hot()) spark(EMBER, 5, 0.5); }
    if (what === 'swat') Sound.error(); if (what === 'take' || what === 'fire') Sound.quest(what === 'take' ? 'open' : 'plant');
    if (at === 'pre') { if (L.done) finish(); return; }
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
    if (phase !== 'play' || !resumed) return ''; if (M()) return M().spots(L);
    if (at === 'marais') return L.at < 0 ? L.pools.map((p, i) => (p.seen || p.done ? '' : touch('poke:' + i, fill(tr('Mare {0}'), i + 1), 'is-pool'))).join('') : L.roll < 1 ? `<div class="mtu-hint" data-spot="roll">${svg(ICON.rouler)}</div>` : L.lumps.map((q, i) => (q.gone ? '' : touch('lump:' + i, fill(tr('Morceau {0}'), i + 1), 'is-lump'))).join('');
    if (at === 'soufflet') return touch('pump:g', tr('Soufflet de la main gauche'), 'is-bag') + touch('pump:d', tr('Soufflet de la main droite'), 'is-bag') + (L.bite ? `<button type="button" data-tap="swat" data-spot="swat" class="mtu-fly" title="${esc(tr('Chasser la mouche'))}" aria-label="${esc(tr('Chasser la mouche'))}"></button>` : '');
    if (at === 'enclume') return L.fire ? touch('take', tr('Sortir le fer'), 'is-fire') : touch('hit', tr('Frapper'), 'is-iron') + touch('fire', tr('Remettre au feu'), 'is-fire');
    return at === 'pre' ? '<div class="mtu-aim" data-spot="post" aria-hidden="true"></div>' : '';
  }
  /* How the horse is led: by the mouse, the keys or a finger. */
  const WAY = { mouse: line('M12 2.500c-3.300 0-5.500 2.300-5.500 5.500v8c0 3.200 2.200 5.500 5.500 5.500s5.500-2.300 5.500-5.500V8c0-3.200-2.200-5.500-5.500-5.500zM12 6v4', 2), keys: line('M9 3h6v6H9zM2 12h6v6H2zM9 12h6v6H9zM16 12h6v6h-6z', 2), finger: line('M8 12V5a2 2 0 0 1 4 0v6l5 1c2 .5 3 2 2.500 4l-1 5H10l-4.500-6c-1-1.500 1-3 2.500-1.500zM3 5h2M15 5h3', 2) };
  const fine = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches, ways = (own) => `<ul class="mtu-ways">${(own ? own.filter(([i]) => (i === 'finger') !== fine()) : fine() ? [['mouse', tr('Le cheval suit la souris. Plus loin devant, plus vite. Un clic pour frapper.')], ['keys', tr('Flèches ou ZQSD : tourner, accélérer, ralentir. Espace pour frapper.')]] : [['finger', tr('Glissez un doigt : de côté pour tourner, en avant pour accélérer. Touchez pour frapper.')]]).map(([i, t]) => `<li>${svg(WAY[i])}<span>${esc(t)}</span></li>`).join('')}</ul>`;
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  function board() {   // what the lesson puts under the words of the volva
    const K = LESSONS[at]; if (M()) return M().board(L);
    if (at === 'marais') return pips(L.good, K.want);
    if (at === 'soufflet') return `<ul class="mtp-gauges"><li><span>${esc(tr('Le feu'))}</span><div class="mtp-bar mtu-heat"><b></b><i style="left:${K.hot * 100}%"></i></div></li><li><span>${esc(tr('Temps tenu'))}</span><div class="mtp-bar is-count"><b></b></div></li></ul><div class="mtp-tools is-two">${tap('pump:g', 'poing', tr('Main gauche'))}${tap('pump:d', 'poing', tr('Main droite'))}</div>`;
    if (at === 'enclume') return `<ul class="mtu-hues"><li style="--c:${hue(0.4)}">${esc(tr('Trop froid'))}</li><li style="--c:${hue((K.right[0] + K.right[1]) / 2)}">${esc(tr('Bon à battre'))}</li><li style="--c:${hue(0.93)}">${esc(tr('Trop chaud'))}</li></ul><ul class="mtp-gauges"><li><span>${esc(tr('La ceinture'))}</span><div class="mtp-bar is-count"><b></b></div></li></ul><div class="mtp-tools is-two">${L.fire ? tap('take', 'pinces', tr('Sortir le fer')) : tap('fire', 'feu', tr('Au feu'))}${tap('hit', 'frapper', tr('Frapper'))}</div>`;
    const need = K.turns.indexOf(K.runs[L.r].min); return pips(L.r, K.runs.length) + (L.on ? `<ol class="mtu-pace">${[tr('Au pas'), tr('Au trot'), tr('Au galop')].map((n, i) => `<li${i === need ? ' class="is-need"' : ''}>${esc(n)}</li>`).join('')}</ol>` : ways()) + `<p class="mtu-tally">${esc(tr('Pieux abattus'))} <b></b> / ${K.runs[L.r].need}</p><div class="mtp-tools">${tap('hit', 'frapper', tr('Abattre le pieu'))}</div>`;
  }
  function trialButton() { const l = trialsOf('asgard'), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen('asgard', i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="asgard.${i}">${esc(about().defy())}</button>` : ''; }
  function panel() {
    const n = MFQuests.count(QUEST), all = ids().length, head = (title) => `<header><img src="${about().img || 'assets/ui/menus/volva.jpg'}" alt="" draggable="false"><div><small>${esc(about().who ? about().who() : tr('La völva'))}</small><h2>${esc(title)}</h2></div></header>`, say = (t) => `<p aria-live="polite">${esc(t)}</p>`;
    if (!at) return head(n ? fill(tr('{0} leçons sur {1}'), n, all) : about().title()) + say(n === 0 ? about().hello() : n < all ? fill(tr('Il tient encore debout, c\'est un bon début. Prochaine leçon : « {0} ».'), NAME[nextOne()]()) : about().done()) + (n === all ? trialButton() : '');
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at]()) + (at === 'pre' ? ways() : M() && M().WAYS ? ways(M().WAYS()) : '') + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(tr('Leçon apprise')) + `<div class="mtp-sheet"><h3>${esc(about().face())}</h3><p>${esc(BRINGS[at]() + ' ' + fill(tr('Et {0} or de plus au départ.'), about().gold()))}</p>${Archives.sheet('asgard', at, SHEET[at]())}</div>` + main('court', tr('Retour à Uppsala'));
    if (!resumed) return head(NAME[at]()) + say(fault()) + main('again', tr('Recommencer'));
    return head(NAME[at]()) + say(answer(L)) + board();
  }
  /* What the page shows depends on this only: it is written again when it changes, never under the finger of the player. */
  const sig = () => [at, phase, resumed, MFI18N.getLang(), MFQuests.count(QUEST), L ? M() ? M().sig(L) : at === 'marais' ? [L.at, L.good, L.roll >= 1, L.pools.map((p) => +p.seen).join(''), L.lumps.map((q) => +q.gone).join('')].join() : at === 'soufflet' ? !!L.bite : at === 'enclume' ? L.fire : L.r + (at === 'pre' && L.on ? 'on' : '') : ''].join('|');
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
  function back() { Sound.select(); if (at) { court(); render(); } else MFUI.mode = 'journal'; }

  /* --- Gestures: things are pressed ; the turf is rolled and the rope is leaned by sliding, anywhere on the page --- */
  const here = () => typeof MFUI !== 'undefined' && MFUI.mode === 'uppsala' && phase === 'play' && resumed && L && !L.done, rolling = () => here() && at === 'marais' && L.at >= 0 && L.roll < 1, led = () => here() && (at === 'pre' || at === 'corbeau' && !L.ask && !L.told), given = () => here() && at === 'gage', carving = () => here() && at === 'pierre' && L.part !== 'read', riddling = () => here() && at === 'enigmes' && H.slides();   // the picture is wider than the screen: it slides under the finger
  let hand = null, key = 0, held = null, calm = 0;   // hand: the finger or the mouse that slides ; held: a finger that was down when the page changed ; calm: until when clicks are not heard
  function drop() { hand = null; key = 0; keys = {}; rested = 0; }
  /* The reins, read at every image: by the keys as long as one is held or was the last thing used, by the mouse when it moves, by the finger that slides.
   * keys: those held ; by: who leads ; typed: s since a key was last held ; moved: how far the mouse has gone since ; rested: s since the horse was brought back to the start ; far: how far along he was. */
  const REIN = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }, SLIDE = [64, 90]; let keys = {}, by = 'mouse', typed = 9, moved = 0, rested = 0, far = 0, mx = 0, my = 0;
  const spot = (x, y, z) => { box.set(x, y, z).project(cam); return [(box.x + 1) / 2 * window.innerWidth, (1 - box.y) / 2 * window.innerHeight]; }, seated = () => at !== 'pre' || Rider3D.mounted(), set = () => rested > 0.45 && seated();
  /* From the horse up to the top of the picture: the farther ahead the mouse, the faster ; on him or behind him, he stops. Across: the place of the meadow under it. */
  function pointed() { if (at === 'corbeau') return R.pointed(L, spot, mx, my, window.innerHeight); const [, y] = spot(LANE.x + L.R.y * Rider3D.WIDE, 0.5, along()), p = (y - my) / Math.max(80, (y - room().y) * 0.6), ahead = 1 + 2.6 * Math.max(0, Math.min(1, p)), z = along() - ahead, a = spot(LANE.x, 0, z)[0]; return Math.max(-1, Math.min(1, (mx - a) / Math.max(40, spot(LANE.x + Rider3D.WIDE, 0, z)[0] - a))).toFixed(3) + ':' + (p < 0.06 ? 0 : Math.min(1, p)).toFixed(3); }
  function reins(dt) {
    if (L.x < far) drop(); far = L.x; rested += dt; const turn = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), gas = (keys.u ? 1 : 0) - (keys.d ? 1 : 0), typing = keys.l || keys.r || keys.u || keys.d; typed = typing ? 0 : typed + dt; if (typing) { by = 'keys'; moved = 0; } if (!set() || !L.on && !(typing && (turn || gas > 0)) && !(hand && by === 'finger')) return;
    if (by === 'mouse') { play('lead', pointed()); return; } if (by === 'keys' || !hand) { play('rein', turn + ':' + gas); return; }
    const pull = (v, all) => { const r = v - Math.sign(v) * Math.min(Math.abs(v), all === SLIDE[1] ? 22 : 5); return Math.max(-1, Math.min(1, r / (all - 22))).toFixed(3); }, dx = hand.x - hand.x0, dy = hand.y0 - hand.y; if (Math.abs(dx) > SLIDE[0]) hand.x0 = hand.x - Math.sign(dx) * SLIDE[0]; if (Math.abs(dy) > SLIDE[1]) hand.y0 = hand.y + Math.sign(dy) * SLIDE[1];   // the middle follows a long slide: the other way answers at once
    play('rein', pull(dx, SLIDE[0]) + ':' + pull(dy, SLIDE[1]));
  }
  const px = (x, y, z) => { box.set(x, y, z).project(cam); return (box.x + 1) / 2 * window.innerWidth; };
  window.addEventListener('click', (e) => { if (e.timeStamp < calm && e.detail) { e.stopImmediatePropagation(); e.preventDefault(); return; } const b = here() && !e.detail && e.target.closest && e.target.closest('.mtu [data-tap]'); if (b) { const [w, i] = b.dataset.tap.split(':'); play(w, i); } }, true);   // no detail: the button was pressed from the keyboard
  window.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !e.target.closest || !here()) return; const b = e.target.closest('.mtu [data-tap]'); if (b && !(riddling() && b.dataset.spot)) { const [w, i] = b.dataset.tap.split(':'); held = e.pointerId; b.classList.add('is-hit'); setTimeout(() => b.classList.remove('is-hit'), 140); play(w, i); return; }
    if (riddling() && !e.target.closest('.mfm-head, .mtp-panel')) { if (!hand) { held = e.pointerId; hand = { id: e.pointerId, x0: e.clientX, x: e.clientX }; } return; }
    if (carving()) { if (!hand) { held = e.pointerId; hand = { id: e.pointerId }; play('pen', P.pen(cam, e.clientX, e.clientY)); } return; }
    if (hand && led() && e.pointerId !== hand.id) { held = e.pointerId; play('hit'); return; }   // a second finger strikes
    if (hand || e.target.closest('.mfm-head, [data-act]')) return;
    if (rolling()) { const [x] = POOLS[L.at]; held = e.pointerId; hand = { id: e.pointerId, from: e.clientX, to: L.roll, half: Math.max(60, px(x + TURF / 2, 0, PATH) - px(x - TURF / 2, 0, PATH)) }; return; }
    if (given()) { held = e.pointerId; if (e.pointerType !== 'mouse') hand = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    if (!led() || !seated()) return; held = e.pointerId; if (e.pointerType === 'mouse') { mx = e.clientX; my = e.clientY; if (L.on) play('hit'); else if (set()) { by = 'mouse'; play('lead', pointed()); } return; }
    by = 'finger'; hand = { id: e.pointerId, at: e.timeStamp, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, go: L.on }; if (!L.on && set()) play('rein', '0:0');
  });
  /* The hand in the jaws follows the mouse, no button held, or the finger that slides ; it feels every move, in any direction, while the dog growls. */
  let mouse = null; function offer(e, from) { const dx = e.clientX - from.x, dy = e.clientY - from.y, all = Math.max(240, Math.min(620, window.innerWidth * 0.45)); from.x = e.clientX; from.y = e.clientY; play('hand', (L.H.mood === 'growl' ? Math.hypot(dx, dy) : dx) / all); }
  window.addEventListener('pointermove', (e) => { if (riddling()) { if (hand && hand.id === e.pointerId) { H.slide(e.clientX - hand.x); hand.x = e.clientX; hand.far = Math.max(hand.far || 0, Math.abs(e.clientX - hand.x0)); } return; } if (carving()) { if (hand && hand.id === e.pointerId && hand.x === undefined) play('pen', P.pen(cam, e.clientX, e.clientY)); return; } if (led() && e.pointerType === 'mouse') { if (typed > 1.2 && (moved += Math.hypot(e.clientX - mx, e.clientY - my)) > 14) by = 'mouse'; mx = e.clientX; my = e.clientY; return; } if (led()) { if (hand && hand.id === e.pointerId) { hand.x = e.clientX; hand.y = e.clientY; } return; } if (given()) { if (e.pointerType === 'mouse') { if (mouse) offer(e, mouse); else mouse = { x: e.clientX, y: e.clientY }; } else if (hand && hand.id === e.pointerId) offer(e, hand); return; } mouse = null; if (!hand || hand.id !== e.pointerId) return; let x = hand.to + (e.clientX - hand.from) / hand.half; if (rolling()) play('roll', x); });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (held === e.pointerId) { held = null; calm = e.timeStamp + 350; } if (hand && hand.id === e.pointerId) { if (led() && hand.go && e.type === 'pointerup' && e.timeStamp - hand.at < 260 && Math.hypot(e.clientX - hand.px, e.clientY - hand.py) < 12) play('hit'); const tapped = riddling() && e.type === 'pointerup' && (hand.far || 0) < 10 && document.elementFromPoint(e.clientX, e.clientY), b = tapped && tapped.closest('.mtu [data-spot]'); hand = null; if (at === 'pierre') play('lift'); if (b) play(...b.dataset.tap.split(':')); } });
  window.addEventListener('blur', drop); window.addEventListener('contextmenu', (e) => { if (hand || here()) e.preventDefault(); });
  window.addEventListener('keydown', (e) => { if (led() && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === ' ' || REIN[e.code])) { if (!e.repeat) { if (REIN[e.code]) keys[REIN[e.code]] = true; else if (L.on) play('hit'); else if (set()) { by = 'keys'; play('rein', '0:0'); } } e.preventDefault(); return; } if (e.key === ' ' && carving() && !e.ctrlKey && !e.metaKey && !e.altKey) { play('strike'); e.preventDefault(); return; } const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !here()) return; if (at === 'soufflet') { if (!e.repeat) play('pump', d < 0 ? 'g' : 'd'); } else if (rolling() || given()) key = d; else return; e.preventDefault(); });
  window.addEventListener('keyup', (e) => { if (REIN[e.code]) keys[REIN[e.code]] = false; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') key = 0; });

  /* --- The place. A person is 1.1 high --- */
  const HOME = [1.7, 2.7], DESK = [0.5, 2.1], { FORGE, POOLS, LANE, BAG, EMBER, BLOCK, inForge } = UppsalaLand, PATH = 4.3, TURF = 1.3;
  const TALL = 0.56;
  /* c: middle of what must be seen ; w, h: half sizes across and up the picture ; from: where the camera looks from. tall: the same on a screen held upright. */
  const SPOT = {
    cour: { c: [0.2, 0.3, -0.2], w: 10.6, h: 6.3, from: [0.05, 1.0, 1], tall: { c: [0.2, 0.3, 0.2], w: 9.6, h: 7.6, from: [0.03, 1.55, 1] } },
    marais: { c: [-4.6, 0.1, 4.1], w: 3.9, h: 2.5, from: [0.05, 1.25, 1], stand: [-1.6, PATH], seer: [-3.6, 1.1], label: [-4.6, 0.7, 4.1] },
    trou: { c: [-4.6, 0.2, PATH], w: 1.5, h: 1.05, from: [0.05, 1.35, 1] },
    soufflet: { c: inForge(-0.85, 0.66, -0.5), w: 1.35, h: 0.9, from: [0.4, 0.3, 1], stand: [FORGE[0] - 1.72, FORGE[1] - 0.55], seer: [FORGE[0] - 1.9, FORGE[1] + 1.75], label: inForge(-1.1, 2.5, -1.2) },
    enclume: { c: inForge(0.75, 0.68, 0), w: 1.75, h: 0.95, from: [0.12, 0.34, 1], stand: [FORGE[0] + 1.62, FORGE[1] + 0.3], seer: [FORGE[0] + 2.7, FORGE[1] + 0.9], label: inForge(2.0, 0.6, 1.6) },
    pre: { c: [LANE.x, 0.62, 0], w: 2.6, h: 1.85, from: [0, 0.42, 1], follow: true, tall: { w: 2, h: 2.4, from: [0, 0.55, 1], follow: true }, stand: [LANE.x - 0.85, LANE.z + 0.1], seer: [4.6, 3.4], label: [LANE.x, 0.7, 2.4] },
  };
  /* Lumps of the pit, from the middle of the strip of turf. */
  /* The lessons against Tyr. */
  const W = GleipnirLessons({ esc: esc, fill: fill, line: line, svg: svg, V3: V3, cl: cl, touch: touch, tap: tap, pips: pips, at: () => at, walk: walk, spark: (...a) => spark(...a), between: (...a) => between(...a), grip: (...a) => grip(...a), person: (...a) => person(...a), play2: (...a) => play2(...a) });
  const R = RavenLesson({ esc: esc, fill: fill, line: line, V3: V3, cl: cl, tap: tap, pips: pips, ways: ways, L: () => L }), P = StoneLesson(Object.assign({ L: () => L }, { esc: esc, fill: fill, line: line, V3: V3, cl: cl, tap: tap, pips: pips, ways: ways }), R), H = HallLesson({ esc: esc, fill: fill, line: line, V3: V3, cl: cl, tap: tap, pips: pips, ways: ways, L: () => L, at: () => at }), M = () => [W, R, P, H].find((m) => m.has(at)) || null, alone = () => [R, P, H].find((m) => m.has(goal)) || null;   // alone: the page shows the plain, not the court
  for (const m of [R, P, H]) for (const k of ['NAME', 'INTRO', 'BRINGS', 'SHEET', 'FAULT', 'ICON', 'SPOT']) Object.assign({ NAME, INTRO, BRINGS, SHEET, FAULT, ICON, SPOT }[k], m[k]);
  Object.assign(NAME, W.NAME); Object.assign(INTRO, W.INTRO); Object.assign(BRINGS, W.BRINGS); Object.assign(SHEET, W.SHEET); Object.assign(FAULT, W.FAULT); Object.assign(ICON, W.ICON); Object.assign(SPOT, W.SPOT);
  const LUMP = [[-0.46, -0.12], [-0.2, 0.17], [0.03, -0.17], [0.27, 0.13], [0.48, -0.1]], pit = (i) => [POOLS[L.at][0] + LUMP[i][0], 0.09, PATH + LUMP[i][1]];
  let out = [], S = null, cam = null, ready = false, asked = false, free = null, view = null, goal = 'cour', t = 0, her = null, volva = null, pools = [], turf = null, lumps = [], bags = {}, iron = null, sledge = null, stick = null, fly = null, bits = [], glow = null, flames = [];
  let rod = null, nudge = null, gone = null, heave = 9, side = '', swing = 9, flown = 0;   // rod: the stick in a pool ; heave, swing: s since the last breath, the last blow
  const box = V3(), LOOK = V3(), hot = () => at === 'soufflet' && L && L.h >= LESSONS.soufflet.hot;
  /* The colour of iron, from grey to white. */
  const HUES = [[0, '#3a3b42'], [0.3, '#5e1f18'], [0.45, '#a82a14'], [0.54, '#ea5a14'], [0.66, '#ff8a1e'], [0.77, '#ffa62e'], [0.88, '#ffe27a'], [1, '#fffbe8']], c1 = new THREE.Color(), c2 = new THREE.Color();
  const hue = (h) => { let i = 1; while (i < HUES.length - 1 && h > HUES[i][0]) i++; const [a, A] = HUES[i - 1], [b, B] = HUES[i]; return '#' + c1.set(A).lerp(c2.set(B), cl((h - a) / (b - a))).getHexString(); };
  const canvas = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const q = new THREE.CanvasTexture(c); q.anisotropy = 4; return q; };
  let sun = null;
  function build(up, decor, man, nag, hound, seer, birds) {
    const land = UppsalaLand.build(up, decor), put = land.put; out = land.out; S = land.S; sun = land.sun; pools = land.pools; cam = new THREE.PerspectiveCamera(FOV, 1, 0.3, 240);
    turf = { g: new THREE.Group() }; turf.strip = Temple3D.take(up, 'bande'); turf.roll = Temple3D.take(up, 'rouleau'); turf.pit = new THREE.Mesh(new THREE.PlaneGeometry(TURF, 0.8), new THREE.MeshLambertMaterial({ color: '#2a1c12' })); turf.pit.rotation.x = -Math.PI / 2; turf.pit.position.y = 0.022; turf.pit.receiveShadow = true; turf.roll.scale.z = 0.8; turf.g.add(turf.strip, turf.roll, turf.pit); S.add(turf.g);
    lumps = LUMP.map((_, i) => { const g = new THREE.Group(); for (const n of [i % 2 ? 'fer1' : 'fer2', i % 2 ? 'caillou1' : 'caillou2']) g.add(Temple3D.take(up, n)); g.rotation.y = i * 1.3; S.add(g); return g; });
    for (const s of ['g', 'd']) { const o = new THREE.Group(); o.add(Temple3D.take(up, 'soufflet')); o.position.set(...BAG[s]); o.scale.set(0.8, 0.8, 0.85); S.add(o); bags[s] = o; }
    iron = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#30323a', roughness: 0.6, metalness: 0.2 })); iron.castShadow = true; S.add(iron); sledge = Temple3D.take(up, 'masse'); S.add(sledge); fly = Temple3D.take(up, 'mouche'); S.add(fly);
    stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 1, 7), new THREE.MeshLambertMaterial({ color: '#7a5a3a' })); stick.castShadow = true; S.add(stick);
    const dot = canvas(64, (g) => { const l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); });
    for (let i = 0; i < 44; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#ffc35a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.userData = { t: 9, d: 1 }; S.add(s); bits.push(s); }
    flames = [0, 1, 2, 3, 4, 5, 6].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: ['#ff6a1c', '#ffb03c', '#ff8428'][i % 3], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); S.add(s); return s; }); glow = new THREE.PointLight('#ff9a48', 0.6, 5, 1.7); glow.position.set(EMBER[0], EMBER[1] + 0.5, EMBER[2] + 0.2); S.add(glow); const lamp = new THREE.PointLight('#ffd9a8', 0.55, 6.5, 1.2); lamp.position.set(...inForge(0.2, 1.35, 1.1)); S.add(lamp);   // under the roof, so that the hands are seen
    her = person(man, HOME, 0); Rider3D.build({ S: S, take: Temple3D.take, lib: up, decor: decor, LANE: LANE, between: between, walk: walk, dust: dust, sound: clop }, nag); her.g.traverse((n) => { if (n.isBone && (n.name === 'Axe' || n.name === 'Shield')) her.hide.push(n); });
    volva = person(seer, DESK, 0, 1); for (const n of ['Talk', 'Point']) volva[n] = volva.clip(n); volva.still = volva.idle; W.build(up, S, put, hound); if (birds) flown2(up, decor, birds);
    aim('cour'); view = null; ready = true; court(); if (pageEl) pageEl.classList.add('is-ready'); render();
  }
  function person(gltf, at, yaw, size) {
    const body = THREE.SkeletonUtils.clone(gltf.scene), g = new THREE.Group(); body.scale.setScalar(size || TALL);
    body.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; m.material = m.material.clone(); if (m.material.userData.mfDisplayTexture && m.material.map) m.material.map.encoding = THREE.LinearEncoding; });
    g.add(body); g.position.set(at[0], 0, at[1]); g.rotation.y = yaw; S.add(g); const mix = new THREE.AnimationMixer(body), clip = (n) => { const a = gltf.animations.find((q) => q.name === n); return a ? mix.clipAction(a) : null; };
    const bone = (n) => body.getObjectByName(n) || body.getObjectByName(n.replace('.', '')), arm = (s) => ['UpperArm', 'Forearm', 'Hand'].map((n) => bone(n + '.' + s)), p = { g: g, body: body, mix: mix, idle: clip('Idle'), walk: clip('Walk'), path: [], on: null, hide: [], arms: { g: arm('L'), d: arm('R') }, clip: clip }; p.on = p.idle; p.idle.play(); mix.update(0.1); return Gait3D.ready(p, gltf, body, size || TALL);
  }
  /* What the volva does while she stands: she shows the place, then speaks, each time she has something new to say. */
  let told = '', talk = 0;
  function speaks(dt) { const say = [at, phase, L && L.word && L.word.n, L && L.r].join(); if (say !== told) { told = say; talk = at && phase === 'intro' ? 4.0 : 2.8; } if (volva.path.length) return; talk -= dt; volva.idle = talk > 2.8 && volva.Point ? volva.Point : talk > 0 && volva.Talk ? volva.Talk : volva.still; }
  /* By the shortest way around what stands there. */
  function walk(p, to) { if (p) p.path = Gait3D.route(UppsalaLand.BLOCKS, [p.g.position.x, p.g.position.z], to); }
  function stepPerson(p, dt, face) {
    Gait3D.step(p, dt, p === volva ? { face: face, run: false, slow: p.gait.walk * 1.35 } : { face: face }); for (const b of p.hide) b.scale.setScalar(1e-4);
  }
  /* A beast of the place, who stays where it is: one clip, at its own rate. */
  function play2(p, want, rate, dt) { if (want !== p.on) { want.reset().play(); want.crossFadeFrom(p.on, 0.2); p.on = want; } p.walk.timeScale = rate; p.mix.update(dt); }
  const grip = Gait3D.grip;   // also used by the flight of the hammer (js3d/feats3d.js)
  /* A bar between two points. */
  const UP = V3(0, 1, 0); function between(m, a, b) { m.position.copy(a).lerp(b, 0.5); const v = b.clone().sub(a); m.scale.y = v.length(); m.quaternion.setFromUnitVectors(UP, v.normalize()); }
  function spark(o, n, up) { let k = 0; for (const s of bits) if (s.userData.t >= s.userData.d && k < n) { const a = k * 2.4 + t * 7; s.userData = { t: 0, d: 0.35 + 0.05 * (k % 7), x: o[0], y: o[1] + 0.08, z: o[2], vx: Math.cos(a) * (0.5 + 0.2 * (k % 5)), vy: up + 0.3 * (k % 4), vz: Math.sin(a) * (0.5 + 0.2 * (k % 3)) }; k++; } }
  /* Dust, or mud, thrown up from the ground. */
  function dust(x, z, n, what, high) { for (const s of bits) { if (n <= 0) break; if (s.userData.t < s.userData.d) continue; const a = n * 2.4 + t * 9, k = what === 'mud' ? 1.5 : 0.5; s.userData = { t: 0, d: what === 'mud' ? 0.6 : 0.45, x: x, y: high || 0.05, z: z, vx: Math.cos(a) * k, vy: what === 'mud' ? 1.9 : 0.7, vz: Math.sin(a) * k, dust: true, mud: what === 'mud' }; n--; } }
  const clop = (what, o) => { const k = { thud: 'chute', post: 'maillet', hoof: 'sabot' }[what] || what; if (o && typeof o === 'object') Sound.beat(k, o.delay, o); else Sound.quest(k); };   // o: how loud, how high, on which side (Sound.beat)
  const DIR = 'assets/models/', get = (u) => new Promise((ok, no) => new THREE.GLTFLoader().load(DIR + u, ok, undefined, no)); let files = null;
  /* The sculptures, loaded once, also used by the challenge of Thor (js3d/feats3d.js). */
  const sculpted = () => files || (files = get('asgard/decor/uppsala.glb').catch((e) => { files = null; throw e; }));
  /* The birds and those who fight, only when this quest is the one taught here: with the rest, or later if another quest opened the place first. */
  function flown2(up, decor, l) { const f = Object.assign({ up: up, decor: decor }, l); R.build(f); P.build(f); H.build(f); bare = new THREE.Group(); bare.add(Temple3D.take(f.hote, 'pierre_nue')); bare.scale.setScalar(0.62); bare.position.set(...BARE); bare.rotation.y = -0.35; S.add(bare); }
  const BARE = [3.7, 0, 1.3]; let bare = null, late = false; function birds() { if (QUEST !== 'hote' || R.ready() || late) return; late = true; Promise.all([sculpted(), get('asgard/decor/decor.glb'), flock()]).then(([up, decor, l]) => flown2(up, decor, l)).catch((e) => { late = false; MFReport.send('modele', 'corbeau', String(e && e.message || e)); }); }
  function flock() { if (QUEST !== 'hote') return null; const f = R.files(), names = Object.keys(f); return Promise.all(names.map((n) => get(f[n]))).then((l) => Object.fromEntries(names.map((n, i) => [n, l[i]]))); }
  function load() {
    asked = true; Promise.all([sculpted(), get('asgard/decor/decor.glb'), get('asgard/creatures/raider_ours.glb'), get('asgard/decor/cheval_fjord.glb'), get('asgard/creatures/loup.glb'), get('asgard/decor/volva.glb'), flock()]).then((l) => build(...l)).catch((e) => { asked = false; MFReport.send('modele', 'uppsala', String(e && e.message || e)); if (MFUI.mode !== 'uppsala') return; MFUI.mode = 'defis'; toast(tr('Uppsala n\'a pas pu s\'ouvrir. Vérifiez votre connexion.')); MFUI.toastT = 4; });
  }

  /* --- The camera: what must be seen fits in the part of the screen that the sheet of the volva leaves free --- */
  function aim(id) { goal = id; }
  function room() {
    if (free) return free; const W = window.innerWidth, H = window.innerHeight, p = pageEl && pageEl.querySelector('.mtp-panel'), r = p && p.getBoundingClientRect(), h = pageEl && pageEl.querySelector('.mfm-head').getBoundingClientRect();
    free = { x: 0, y: h ? h.bottom : 0, w: W, h: H, W: W, H: H }; if (r && r.width < W * 0.8) free.w = r.left; free.h = (r && r.width >= W * 0.8 ? r.top : H) - free.y; free.h = Math.max(120, free.h); return free;
  }
  const FOV = 32, along = () => (at === 'pre' && L ? LANE.z - L.x - Rider3D.over() * 0.8 : LANE.z);
  let lens = 0, tilt = 0, jolt = 0, blows = 0; const STILL = window.matchMedia('(prefers-reduced-motion: reduce)').matches;   // on horseback: the picture opens with speed, leans in the turns, and shakes when the mallet lands
  function frame(dt) {
    cam.fov = FOV; if (alone()) { if (alone().shoot) alone().shoot(dt, L, cam, room()); else glide(dt); return; }
    const R = room(), upright = R.w < R.h * 0.95, dig = goal === 'marais' && L && phase === 'play' && L.at >= 0, G = dig ? Object.assign({}, SPOT.trou, { c: [POOLS[L.at][0], 0.15, (PATH + POOLS[L.at][1]) / 2 * 0.4 + PATH * 0.6] }) : SPOT[goal], F = upright && G.tall ? Object.assign({}, G, G.tall) : G, k = Math.tan(cam.fov * Math.PI / 360);
    const d = Math.max(F.h / (k * R.h / R.H), F.w / (k * R.w / R.H)), dir = LOOK.set(...F.from).normalize(), z = F.follow ? along() - 0.9 - (L && L.v || 0) * 0.3 : F.c[2], want = [F.c[0], F.c[1], z, F.c[0] + dir.x * d, F.c[1] + dir.y * d, z + dir.z * d, R.x + R.w / 2 - R.W / 2, R.y + R.h / 2 - R.H / 2];
    const rides = F.follow && L && at === 'pre' && phase === 'play'; if (rides) { const x = L.R.y * Rider3D.WIDE; want[0] += x * 0.42; want[3] += x * 0.55; } const knock = Rider3D.hits(); if (rides && knock.n !== blows) jolt = knock.force; blows = knock.n; jolt = Math.max(0, jolt - dt * 4.5); lens += ((rides && !STILL ? cl((L.v - 1) / 3.6) : 0) - lens) * (1 - Math.exp(-dt * 3)); tilt += ((rides && !STILL ? L.h : 0) - tilt) * (1 - Math.exp(-dt * 6));
    const dark = !!G.inside; S.fog.near = d + (dark ? 2 : 28); S.fog.far = d + (dark ? 9 : 120); S.fog.color.set(dark ? '#1b1210' : '#c3d9e4'); S.background.copy(S.fog.color); if (sun.target.position.x !== (dark ? W.IN : 0)) { sun.target.position.x = dark ? W.IN : 0; sun.position.x = sun.target.position.x - 17; } const s = view ? 1 - Math.exp(-dt * (F.follow && L && L.on ? 7 : 3.6)) : 1; view = want.map((v, i) => (view ? view[i] + (v - view[i]) * s : v));
    cam.position.set(view[3], view[4], view[5]); cam.aspect = R.W / R.H; cam.setViewOffset(R.W, R.H, -view[6], -view[7], R.W, R.H); cam.fov = FOV * (1 + 0.2 * lens - (STILL ? 0 : 0.03 * jolt)); cam.lookAt(view[0], view[1], view[2]); cam.rotateZ(-tilt * 0.055); if (jolt && !STILL) { cam.position.y -= 0.06 * jolt * Math.sin(jolt * 14); cam.position.x += 0.03 * jolt * Math.sin(jolt * 19); } cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  /* Over the plain: behind the raven, and under the mist with him. */
  function glide(dt) {
    const Q = room(), fly = !!L && L.on !== undefined && !L.ask && !L.told && !L.done, want = R.gaze(L), cut = !view || view.fly !== fly || view.r !== (L && L.r); if (cut) { view = want.slice(); jolt = 0; } else { const s = 1 - Math.exp(-dt * 9), z = want[2] - view[2]; view = want.map((v, i) => (i === 2 || i === 5 ? view[i] + z + (v - z - view[i]) * s : view[i] + (v - view[i]) * s)); } view.fly = fly; view.r = L && L.r;
    if (L && L.daze && !STILL) jolt = Math.max(jolt, L.daze); jolt = Math.max(0, jolt - dt * 3); cam.fov = Q.w < Q.h * 0.95 ? 62 : 50; cam.aspect = Q.W / Q.H; cam.setViewOffset(Q.W, Q.H, -(Q.x + Q.w / 2 - Q.W / 2), -(Q.y + Q.h / 2 - Q.H / 2), Q.W, Q.H); cam.position.set(view[3] + 0.08 * jolt * Math.sin(t * 50), view[4], view[5]); cam.lookAt(view[0], view[1], view[2]); tilt += ((fly && !STILL ? L.h / 1.5 : 0) - tilt) * (1 - Math.exp(-dt * 6)); cam.rotateZ(-tilt * 0.06); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  /* The buttons stay on the things they name. */
  const WHERE = { poke: (i) => [POOLS[i][0], 0.05, POOLS[i][1]], lump: (i) => pit(i), roll: () => [POOLS[L.at][0] - TURF / 2 + TURF * L.roll, 0.2, PATH], pump: (i) => [BAG[i][0] - 0.05, BAG[i][1] + 0.15, BAG[i][2]], swat: () => fly.position.toArray(), take: () => EMBER, fire: () => EMBER, hit: () => BLOCK, post: () => (Rider3D.mark(L) || { at: [LANE.x, -9, 0] }).at, ...W.where, ...R.where, ...P.where, ...H.where };
  function pin() {
    const R = room(); for (const b of pageEl.querySelectorAll('[data-spot]')) { const [w, i] = b.dataset.spot.split(':'); if (at && !L || H.has(at) && H.place(b, w, i)) continue; box.set(...(WHERE[w] && at ? WHERE[w](i) : SPOT[w].label)).project(cam); const X = (box.x + 1) / 2 * R.W; if (M()) M().fit(b, w, i, cam, R.W, R.H); b.style.transform = `translate(-50%, -50%) translate(${(at ? X : Math.max(46, Math.min(R.W - 46, X))).toFixed(1)}px, ${((1 - box.y) / 2 * R.H).toFixed(1)}px)`; }
  }

  /* --- Every image. on: this page is shown. dt: s since the last one --- */
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = null; if (ready) court(); at = phase = ''; L = null; } return; }
    if (!was) { was = true; view = null; if (ready) court(); hctx.clearRect(0, 0, hctx.canvas.width, hctx.canvas.height); if (!ready && !asked) load(); }
    if (!ready || !pageEl) return; birds(); dt = Math.min(dt || 0, 0.1); t += dt; if (window.innerWidth !== (free && free.W) || window.innerHeight !== free.H) free = null;
    if (hand && !led() && !rolling() && !given() && !carving() && !riddling()) drop(); if (key && given()) play('hand', Math.abs(key) * dt * 0.3); if (led()) reins(dt); if (key && rolling()) play('roll', L.roll + Math.max(0, key) * dt * 0.8);
    if (L && phase === 'play' && resumed && !L.done) {
      const w = L.word && L.word.n, r = L.r; stepLesson(L, dt); if (L.word && L.word.n !== w) { if (fault()) { resumed = false; drop(); Sound.error(); } else if (M()) M().said(L.word.k, L); else if (L.word.k === 'burnt') Sound.error(); else if (L.word.k === 'bite') Sound.quest('open'); else if (L.word.k === 'more') Sound.quest('give'); }
      if (L.done) finish();
    }
    if (sig() !== shown) render(); if (alone()) alone().act3d(dt, L); else act3d(dt); frame(dt); pin(); gauges(); renderer.render(alone() ? alone().scene() : S, cam);
  }
  /* What moves, lesson by lesson. */
  function act3d(dt) {
    const live = !!L && (phase === 'play' || phase === 'sheet'), lane = at === 'pre' && live && phase === 'play'; heave += dt; swing += dt;
    if (out[0] && out[0].visible === within()) for (const o of out) o.visible = !within();
    speaks(dt); stepPerson(volva, dt, at ? [her.g.position.x, her.g.position.z] : [cam.position.x, 40]);
    // the pools: a film of iron breaks and drifts, a film of grease closes again
    UppsalaLand.water(pools, dt, (i) => (at === 'marais' && live ? L.pools[i] : null));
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
    const rides = Rider3D.draw(dt, t, at === 'pre' && live ? L : null, lane, her); if (!rides) {
      her.g.rotation.x = her.g.rotation.z = 0; if (!her.path.length && her.g.position.y) her.g.position.y = 0;
      const look = !at ? [cam.position.x, 40] : at === 'chat' ? [W.IN + 9, q.z] : at === 'riens' ? [q.x + 2, q.z - 0.6] : at === 'ruban' ? [q.x + 3, q.z - 1] : at === 'gage' ? [W.dog().g.position.x, W.dog().g.position.z] : at === 'soufflet' ? [EMBER[0], EMBER[2]] : at === 'enclume' ? [BLOCK[0], BLOCK[2]] : at === 'pre' ? [LANE.x, -20] : dug >= 0 ? [POOLS[dug][0], PATH] : rod ? POOLS[rod.i] : [POOLS[2][0], 3.6]; stepPerson(her, dt, look);
    }
    her.g.updateMatrixWorld(true); const still = !her.path.length, yaw = her.g.rotation.y, F = V3(Math.sin(yaw), 0, Math.cos(yaw)), O = V3(F.z, 0, -F.x), hands = { g: null, d: null };   // F: before him ; O: on his left
    if (rides) for (const b of her.hide) b.scale.setScalar(1e-4); stick.visible = sledge.visible = false; { const h = W.act3d(dt, L, at, live, her, QUEST === 'gleipnir'); if (h) hands.g = h; }
    if (at === 'soufflet' && still) for (const s of ['g', 'd']) hands[s] = V3(BAG[s][0] - 0.5, BAG[s][1] + 0.27 * bags[s].scale.y + 0.02, BAG[s][2]);
    if (at === 'marais' && live && still && rod && (rod.t += dt) < 0.9) { const p = POOLS[rod.i], h = q.clone().addScaledVector(F, 0.3); h.y = 0.62; hands.d = h; stick.visible = true; const w = cl(rod.t / 0.18); between(stick, h.clone().add(V3(0, 0.12, 0)), V3(q.x + (p[0] - q.x) * w * 0.8, 0.32 - 0.3 * w, q.z + (p[1] - q.z) * w * 0.8)); }
    if (at === 'enclume' && still && live) { const k = swing < 0.09 ? cl(swing / 0.09) : 1 - cl((swing - 0.14) / 0.28), h = q.clone().addScaledVector(F, 0.12 + 0.16 * k).addScaledVector(O, -0.05); h.y = 1.0 - 0.27 * k; if (!L.fire || swing < 0.5) { hands.d = h; sledge.visible = true; sledge.position.copy(h); sledge.scale.setScalar(0.8); sledge.rotation.set(0, yaw - Math.PI / 2, 0, 'YXZ'); sledge.rotateZ(-0.35 - 1.3 * k); } else hands.g = V3(EMBER[0] + 0.45, EMBER[1] + 0.05, EMBER[2] + 0.35); }
    for (const s of ['g', 'd']) if (hands[s]) grip(her.arms[s], hands[s], O.clone().multiplyScalar(s === 'g' ? 0.6 : -0.6).setY(-0.7).addScaledVector(F, -0.3));
    const bite = at === 'soufflet' && live && L.bite; flown += ((bite ? 1 : 0) - flown) * Math.min(1, dt * 6); fly.visible = at === 'soufflet' && live && (flown > 0.03);
    if (fly.visible) { const spot = bite ? L.bite.i : 0, head = q.clone(); head.y = [0.78, 0.86, 1.0][spot]; head.addScaledVector(F, [0.42, 0.05, 0.2][spot]).addScaledVector(O, [0.3, 0.16, 0.08][spot]); fly.position.set(head.x + (1 - flown) * 1.1 + Math.sin(t * 23) * 0.02, head.y + (1 - flown) * 0.8 + Math.sin(t * 31) * 0.02, head.z + Math.sin(t * 19) * 0.02); fly.rotation.set(0, yaw + Math.PI / 2 + 0.3 * Math.sin(t * 7), 0.2); fly.scale.setScalar(0.62); }
    for (const s of bits) { const u = s.userData; u.t += dt; s.visible = u.t < u.d; if (!s.visible) continue; s.position.set(u.x + u.vx * u.t, Math.max(0.03, u.y + u.vy * u.t - 3.4 * u.t * u.t), u.z + u.vz * u.t); s.material.color.set(u.mud ? '#3a2818' : u.dust ? '#8a7350' : '#ffb84a'); s.material.blending = u.dust ? THREE.NormalBlending : THREE.AdditiveBlending; s.scale.setScalar(u.mud ? 0.13 : u.dust ? 0.16 + u.t * 0.7 : 0.07); s.material.opacity = (u.dust && !u.mud ? 0.35 : 1) * (1 - u.t / u.d); }
  }
  function gauges() {
    if (!L || phase !== 'play' || !resumed) return; const grow = (b, k) => { if (b) b.style.transform = `scaleX(${cl(k).toFixed(3)})`; }, bars = pageEl.querySelectorAll('.mtp-bar b'), says = pageEl.querySelector('.mtp-panel > p'), text = answer(L); if (says && says.textContent !== text) says.textContent = text; if (M()) { M().gauges(L, pageEl); return; }
    if (at === 'soufflet') { grow(bars[0], L.h); grow(bars[1], L.t / LESSONS.soufflet.want); bars[0].classList.toggle('is-hot', L.h >= LESSONS.soufflet.hot); } if (at === 'enclume') grow(bars[0], L.good / LESSONS.enclume.want);
    if (at === 'pre') { const n = pageEl.querySelector('.mtu-tally b'), a = pageEl.querySelector('.mtu-aim'), m = Rider3D.mark(L); if (n && n.textContent !== String(L.got)) n.textContent = L.got; if (a) { a.hidden = !m || !L.on || L.down > 0; a.classList.toggle('is-now', !!m && m.now); } const g = LESSONS.pre.turns.filter((v) => L.v >= v).length - 1; pageEl.querySelectorAll('.mtu-pace li').forEach((li, i) => li.classList.toggle('is-on', i === g)); }
  }
  return { page: page, choose: choose, painted: painted, act: act, back: back, draw: draw, sculpted: sculpted, grip: grip, NAME: NAME, BRINGS: BRINGS, quest: () => QUEST, beast: () => get('asgard/creatures/fenrir.glb'), state: () => ({ at: at, phase: phase, L: L, ready: ready, resumed: resumed }) };
})();
