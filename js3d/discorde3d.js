/* =====================================================================
 * Myths Fight 3D — discorde3d.js
 * The lessons of Delphi against Eris (docs/20 « Les leçons d'Éris »): the apple, the wedding feast, the truce, then the Judgement. Words, buttons, gestures, things that move.
 * The place, the page and the camera belong to js3d/delphes3d.js, which calls DiscordLessons(kit) once and hands over to it while the quest against Eris is the one taught there. The three goddesses have a page of their own (js3d/judgement3d.js).
 * Rules: js/lessons-olympe.js ; numbers: LESSONS ; what they bring: FEATS.pomme (js/data.js). Models: assets/models/sources/decor/noces.py, discorde.py. Look: assets/ui/menus/discorde.css.
 * ===================================================================== */
const DiscordLessons = function (kit) {
  const { esc, fill, line, svg, V3 } = kit, Q = 'jugement', cl = (x) => Math.max(0, Math.min(1, x)), ids = () => QUESTS[Q].pieces.map((p) => p.id);
  const learnt = (id) => (id === 'jugement' ? !!MFQuests.pick(Q) && !MFQuests.wants(Q) : MFQuests.got(Q, QUESTS[Q].pieces.find((p) => p.id === id))), nextOne = () => ids().find((id) => !learnt(id)) || '', before = (id) => ids().slice(0, ids().indexOf(id)).every(learnt), open = (id) => learnt(id) || before(id) || (id === 'jugement' && !!MFQuests.pick(Q));

  /* --- Words --- */
  const NAME = { pomme: () => tr('La pomme'), banquet: () => tr('Le banquet'), treve: () => tr('La trêve'), jugement: () => tr('Le Jugement') };
  const INTRO = {
    pomme: () => tr('Une pomme d\'Éris barre l\'escalier. Le stagiaire a sa lance, et beaucoup de bonne volonté. Trouvez comment la faire tenir dans ses bras.'),
    banquet: () => tr('Thétis se marie, et le stagiaire met la table. Chaque coupe porte l\'emblème d\'un dieu. Deux dieux fâchés ne doivent pas être voisins. Touchez deux coupes pour les échanger, puis faites entrer les invités.'),
    treve: () => tr('Ces deux-là se battent depuis ce matin. Versez du vin à la terre, d\'un filet régulier : tant qu\'il coule, ils baissent les armes. Glissez vers la droite pour pencher la cruche. Plus elle se vide, plus il faut la pencher.'),
    jugement: () => (learnt('jugement') ? tr("Vous voulez rejuger ? Reprenez la pomme et donnez-la à qui vous voulez. Je n'ai toujours rien dit.") : MFQuests.pick(Q) ? tr('Éris vous a battu, et la pomme est revenue ici. Vous pouvez la donner à une autre. Je ne fais aucun commentaire.') : tr('La pomme est mûre. Trois déesses la veulent, et j\'en suis. Je ne dirai donc rien. Vous remarquerez que je ne dis rien.')),
  };
  /* The gods at the table: their name, and what is said of two rivals when they end up side by side. */
  const GOD = { athena: () => tr('Athéna'), ares: () => tr('Arès'), poseidon: () => tr('Poséidon'), hephaistos: () => tr('Héphaïstos'), aphrodite: () => tr('Aphrodite'), hera: () => tr('Héra'), dionysos: () => tr('Dionysos'), artemis: () => tr('Artémis'), zeus: () => tr('Zeus') };
  const FIGHT = {
    'athena-ares': () => tr('Je lui ai jeté une pierre. Il a crié comme dix mille hommes. Je ne regrette rien.'),
    'athena-poseidon': () => tr('« Olivier. » « Source. » « Olivier. » Poséidon et moi en sommes là depuis la fondation d\'Athènes.'),
    'ares-hephaistos': () => tr('Héphaïstos a sorti un filet. Arès a changé de couleur.'),
    'aphrodite-hephaistos': () => tr('Ils ont été mariés. Le stagiaire a demandé s\'ils l\'étaient encore. Il n\'aurait pas dû.'),
    'hera-dionysos': () => tr('Dionysos a rempli la coupe d\'Héra. Elle l\'a regardée longtemps, puis elle l\'a lancée.'),
    'hera-hephaistos': () => tr('« Vous m\'avez jeté du haut de l\'Olympe. » « Tu étais tout petit. » « Justement. »'),
    'hera-artemis': () => tr('Héra l\'a giflée avec son propre arc. Il y a des flèches dans la soupe.'),
  };
  const CUP = [() => tr('À Zeus et aux Olympiens'), () => tr('Aux héros'), () => tr('À Zeus Sauveur')];
  const BAIT = { cri: () => tr('Frappez !'), petit: () => tr('Un seul petit coup'), compte: () => fill(tr('Vite ! Plus que {0} s'), Math.ceil(L.left)), suite: () => tr('Continuer'), prendre: () => tr('Prendre la pomme') };
  const TRICK = { cri: () => tr('C\'est Éris qui a crié. Moi, je ne crie pas.'), petit: () => tr('Un petit coup reste un coup.'), compte: () => tr('Et que devait-il se passer à zéro ? Rien du tout.'), suite: () => tr('Ce bouton n\'était pas à moi.'), prendre: () => tr('Trop grosse. Il l\'a heurtée du casque en essayant.') };
  /* What Eris calls out when nobody answers her. */
  const SULK = { cri: () => tr('Rabat-joie.'), petit: () => tr('Personne ne regardait, pourtant.'), compte: () => tr('Zéro ! … Bon.'), suite: () => tr('Celui-là marche toujours, d\'habitude.'), prendre: () => tr('Vous n\'êtes pas drôle.') };
  /* What Athena answers to what just happened. */
  function answer() {
    const w = L.word, K = LESSONS[at];
    if (at === 'pomme') {
      if (L.quiet >= K.calm + 1) return L.hits ? tr('Elle rapetisse. Ne touchez plus à rien, quoi qu\'on vous dise.') : tr('Vous n\'y touchez pas, et elle rapetisse. Vous connaissiez l\'histoire ?');
      if (!L.hits) return tr('Alors ? Elle ne va pas s\'en aller à coups de regard. Quoique.'); if (w.k === 'bait') return TRICK[w.of](); return [tr('Tiens. Elle a grossi.'), tr('Encore. On dirait que ça lui plaît.'), tr('Héraclès aussi a frappé. Il a pris sa massue. Elle a bouché toute la route.'), tr('Je lui ai dit la même chose qu\'à vous : et si vous la laissiez tranquille ?')][Math.min(3, L.hits - 1)];
    }
    if (at === 'banquet') {
      if (L.rest > 0) return [tr('Ils mangent. Personne ne crie. Le stagiaire en pleure un peu.'), tr('Pas un mot plus haut que l\'autre. C\'est presque inquiétant.'), tr('Même mon père a passé le sel. Éris peut rester dehors.')][L.r] || '';
      const tip = L.fights >= K.hint ? ' ' + tr('Commencez par celui qui a le plus d\'ennemis : ses voisins sont vite choisis.') : ''; if (w && w.k === 'fight') return (FIGHT[w.a + '-' + w.b] || FIGHT[w.b + '-' + w.a])() + tip; if (w && w.k === 'sulk') return tr('Héra n\'est pas à côté de Zeus. Elle a reposé sa coupe très doucement. C\'est pire que des cris.') + tip;
      return [tr('Cinq invités. Regardez qui est fâché avec qui.'), tr('Six invités. Héra a beaucoup de souvenirs.'), tr('Sept invités. Et Héra veut garder Zeus à côté d\'elle : ils sont venus dans le même char.')][L.r] || '';
    }
    if (L.rest > 0) return L.empty ? tr('La cruche est vide, et ils ont repris. On la remplit. On recommence.') : [tr('Ils ont baissé les armes. L\'un d\'eux a demandé des nouvelles de l\'autre.'), tr('Bien. Encore une, et ils se serrent la main.'), tr('Ils ne savent plus pourquoi ils se battaient. Personne ne le leur rappellera.')][L.r] || '';
    if (w && w.k === 'bump' && L.gap < 1.2) return tr('Le stagiaire tremble. Rattrapez la cruche !'); if (w && w.k === 'flood' && !L.calm) return tr('Trop fort : il arrose tout le monde. Redressez un peu.'); if (w && w.k === 'broke' && !L.calm) return tr('Le filet s\'est coupé, ils ont repris. Penchez davantage.');
    return L.calm ? tr('Voilà. Gardez ce filet.') : fill(tr('« {0}. » Penchez la cruche, doucement.'), CUP[L.r]());
  }
  const less = () => Math.round(FEATS.pomme.short * 100);
  const BRINGS = {
    pomme: () => tr('Le stagiaire portera la pomme sans la frapper. Vos soldats, eux, n\'ont rien appris.'), banquet: () => fill(tr('Les disputes de vos troupes dureront {0} % moins longtemps.'), less()),
    treve: () => fill(tr('Vous pourrez appeler la trêve : pendant {0} s, plus personne ne frappe autour du stagiaire, et la pomme rétrécit dans ses bras.'), FEATS.pomme.truce.last), jugement: () => { const id = MFQuests.pick(Q); return id ? Judgement3D.who(id).gives() : tr('La déesse que vous choisirez combattra avec vous.'); },
  };
  /* The note of the mythologist (js3d/archives.js). Sources: docs/20. */
  const SHEET = {
    pomme: () => tr('Dans une fable d\'Ésope, Héraclès trouve sur un chemin étroit une chose qui ressemble à une pomme. Il la frappe, elle double. Il prend sa massue, elle barre la route. Athéna lui dit de la laisser : c\'est la Querelle. La pomme d\'or, elle, vient d\'une autre histoire, celle des noces de Thétis.'),
    banquet: () => tr('Les dieux vinrent aux noces de Thétis et de Pélée, et Éris y sema la dispute. Les autres querelles viennent d\'ailleurs : la pierre d\'Athéna et la gifle d\'Héra sont dans l\'Iliade, le filet d\'Héphaïstos dans l\'Odyssée. À un banquet grec, on mangeait le plus souvent allongé.'),
    treve: () => tr('En grec, le même mot, spondai, désigne les libations et la trêve : on versait du vin pour la conclure. Au banquet, on en offrait souvent trois, et la dernière allait à Zeus Sauveur. L\'ordre des deux autres changeait d\'une cité à l\'autre.'),
    jugement: () => tr('Aux noces de Thétis, Éris lança la dispute entre Héra, Athéna et Aphrodite. Pâris dut choisir la plus belle. Il choisit Aphrodite, qui lui promettait Hélène, et ce fut la guerre de Troie. À Delphes, la frise du trésor de Siphnos montre peut-être ce jugement : les savants en discutent encore.'),
  };
  Archives.keep('olympe', SHEET);

  /* --- Pictures. The emblems are painted like black figures on clay: f ink, h clay, s a line of ink, k a line of clay --- */
  const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`, INK = '#1d1416', CLAY = '#E58A4E';
  const EMBLEM = {
    athena: [['f', 'M6 9C4.500 3.500 8 3.500 12 5.500c4-2 7.500-2 6 3.500 2 7-1 12-6 12S4 16 6 9z'], ['h', disc(9.3, 9.2, 2)], ['h', disc(14.7, 9.2, 2)], ['f', disc(9.3, 9.2, 0.9)], ['f', disc(14.7, 9.2, 0.9)], ['h', 'M12 10.500l-1 2h2z'], ['k', 'M9 15.500l1.500 1 1.500-1 1.500 1 1.500-1M9.500 18l1.300.8 1.200-.8 1.200.8 1.300-.8', 0.8]],
    ares: [['f', 'M5.500 21v-8C5.500 8.500 8.500 6.500 12.500 6.500S20 9 20 13.500l-1.500 1.500h-3l1 6h-3.500l-1.500-7H9v7z'], ['s', 'M4 13C3 5 10 1.500 19 4.500', 2.6]], poseidon: [['s', 'M12 22V5M6 3.500V8c0 4 12 4 12 0V3.500', 2.1], ['f', 'M12 1.500l2 4h-4zM6 1l1.800 3.500H4.200zM18 1l1.800 3.500h-3.600z']],
    hephaistos: [['f', 'M4 4.500h12.500l3 2.500-3 3H4z'], ['s', 'M10.500 9v12.500', 2.6], ['k', 'M7 4.500V10', 0.9]], aphrodite: [['f', 'M2.500 11.500c3-.5 4.500-3 8-3.500 2-4.500 7.500-4.500 8.500-1l3 1.200-3 1.300c0 6-4 9-9 9-2.500 0-4.500 1-6.500 3 0-4 1-5.500 2.500-6.500-2 0-3.500-1.500-3.500-3.500z'], ['h', disc(16.6, 6.6, 0.7)], ['k', 'M8 12.500c3 3 6.500 2.500 8.500-1M8.500 15c2 1.500 4 1.500 6 .5', 0.9]],
    hera: [['f', 'M4 19.500V8l4.200 3.800L12 4l3.800 7.800L20 8v11.500z'], ['k', 'M4.500 16h15', 1], ['f', disc(4, 6.6, 1.4) + disc(12, 2.9, 1.4) + disc(20, 6.6, 1.4)]], dionysos: [['f', [[8.2, 9.5], [12, 9.2], [15.800, 9.5], [10, 12.8], [14, 12.800], [12, 16.200], [12, 19.6], [7, 12.4], [17, 12.4]].map(([x, y]) => disc(x, y, 1.85)).join('')], ['s', 'M12 8V2.500', 1.4], ['f', 'M12.500 6c1-3.500 5-4.500 8-3-1 3.500-4.500 4.800-8 3z']],
    artemis: [['s', 'M7 2.500c12 3 12 16 0 19', 2], ['s', 'M7 2.500v19', 0.8], ['s', 'M2.500 12H20', 1.5], ['f', 'M22.500 12l-4.500-2.500v5z']], zeus: [['f', 'M14.500 1.500L4.500 13.500h6l-2.500 9L19.500 9.500h-6.500z']],
  };
  const face = (g) => `<svg class="mde-god" viewBox="-3 -3 30 30" aria-hidden="true"><circle cx="12" cy="12" r="14.400" fill="${CLAY}" stroke="${INK}" stroke-width="1.200"/>${EMBLEM[g].map(([k, d, w]) => (k === 'f' || k === 'h' ? `<path d="${d}" fill="${k === 'f' ? INK : CLAY}"/>` : `<path d="${d}" fill="none" stroke="${k === 's' ? INK : CLAY}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`)).join('')}</svg>`;
  function picture(g) {
    const c = document.createElement('canvas'), n = 160, x = c.getContext('2d'); c.width = c.height = n; x.fillStyle = CLAY; x.fillRect(0, 0, n, n); x.translate(n / 2, n / 2); x.scale(n / 33, n / 33); x.translate(-12, -12); x.lineCap = x.lineJoin = 'round';
    for (const [k, d, w] of EMBLEM[g]) { const p = new Path2D(d), ink = k === 'f' || k === 's' ? INK : CLAY; if (k === 'f' || k === 'h') { x.fillStyle = ink; x.fill(p); } else { x.strokeStyle = ink; x.lineWidth = w; x.stroke(p); } } const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  const ICON = {
    pomme: line('M12 7c-5-3-9 0-8 6 1 5 4 9 6 8 1-.5 3-.5 4 0 2 1 5-3 6-8 1-6-3-9-8-6zM12 7c0-2 1-4 3-5'), banquet: line('M5 4h14c0 6-3 9-7 9S5 10 5 4zM12 13v6M8 21h8M5 6H2c0 3 2 4 4 4M19 6h3c0 3-2 4-4 4'), treve: line('M12 21C12 13 12 8 15 3M13 12c-4 0-6-2-6-5 4 0 6 2 6 5zM12.500 16c4 0 6-2 6-5-4 0-6 2-6 5z'),
    jugement: line('M12 3v18M7 21h10M4 7h16M4 7l-2.500 6h5zM20 7l-2.500 6h5z'), lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3), glisser: line('M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16', 2.4), fache: line('M13 3L6 13h5l-1 8 8-11h-5z', 2),
  };

  /* --- State --- */
  let at = '', phase = '', L = null, result = 0, told = 0;   // at: the lesson one is in, '' in the sanctuary ; phase: intro, play, sheet ; result: s its end stays in sight before the sheet
  let S = null, ready = false, t = 0, apple = null, table = null, cups = {}, stools = [], jug = null, men = [], stream = null, pool = null, bits = [], swing = 9, puff = 0, brawl = null, cheers = 9, cry = null, tilt = 0, hand = null, held = null, calm = 0, key = 0, gait = 0, soaked = 0;
  const playing = () => typeof MFUI !== 'undefined' && MFUI.mode === 'delphes' && kit.on() && phase === 'play' && L && !L.done;
  function go(id) { if (!open(id)) return false; at = id; phase = 'intro'; L = null; kit.walk(SPOT[id].stand); kit.aim(id); drop(); return true; }
  function court() { at = phase = ''; L = null; brawl = cry = null; if (ready) kit.walk(HOME); kit.aim('cour'); drop(); }
  function begin() { if (at === 'jugement') { MFUI.mode = 'jugement'; return; } L = startLesson(at, Math.random); phase = 'play'; told = 0; result = 0; brawl = cry = null; swing = cheers = 9; soaked = 0; drop(); }
  function finish() { phase = 'sheet'; drop(); cry = null; Sound.quest(MFQuests.learn(Q, at) ? 'won' : 'open'); }
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (at === 'jugement') { MFUI.mode = 'jugement'; return; } if (!L) begin(); endLesson(L); finish(); }
  /* Back from the page of the goddesses: the apple is given. */
  function judged() { at = 'jugement'; phase = 'sheet'; L = null; Sound.quest('won'); }
  const shout = (text, s) => { cry = { text: text, left: s }; };
  /* A gesture of the player inside a lesson. */
  function play(what, id) {
    if (!playing()) return; const done = actLesson(L, what, id); if (!done) return;
    if (at === 'pomme') { swing = 0; Sound.quest('plant'); shout([tr('Encore !'), tr('Plus fort !'), tr('Oui !')][L.hits % 3], 1.3); }
    if (at === 'banquet') { if (done === 'pick' || done === 'drop') Sound.quest('patte'); else if (done === 'swap') Sound.quest('anneau'); else if (done === 'fight' || done === 'sulk') { brawl = { a: L.seats[L.word.i], b: L.seats[L.word.j], t: 0, sulk: done === 'sulk' }; Sound.quest(done === 'sulk' ? 'creak' : 'gong'); if (done === 'fight') crumbs(seat(L.word.i).lerp(seat(L.word.j), 0.5), 16); } else if (done === 'peace') { cheers = 0; Sound.quest('give'); } }
    kit.render();
  }
  function heard(k) {
    if (k === 'held') shout(SULK[L.word.of](), 1.8); if (at === 'treve') { if (k === 'broke' || k === 'flood') Sound.quest('fer'); else if (k === 'peace') Sound.quest('give'); else if (k === 'empty') Sound.error(); else if (k === 'bump') Sound.quest('patte'); }
  }

  /* --- The page --- */
  const tap = (act, spot, inner, cls, label) => `<button type="button" data-tap="${act}"${spot ? ` data-spot="${spot}"` : ''} class="${cls}"${label ? ` title="${esc(label)}" aria-label="${esc(label)}"` : ''}>${inner}</button>`;
  function spots() {
    if (!at) return ids().map((id, i) => { const ok = learnt(id), can = open(id); return kit.btn('go:' + id, `<i>${svg(ICON[ok ? 'done' : can ? id : 'lock'])}</i><b>${esc(NAME[id]())}</b>${can ? '' : `<small>${esc(fill(tr('Après « {0} »'), NAME[ids()[i - 1]]()))}</small>`}`, 'mtp-place' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="w-${id}"${can ? '' : ' disabled'}`); }).join('');
    if (phase !== 'play' || L.done) return '';
    if (at === 'pomme') return tap('hit', 'w-apple', '', 'mde-apple', tr('Frapper la pomme')) + (L.bait && L.bait !== 'suite' ? tap('bait:' + L.bait, 'w-bait', esc(BAIT[L.bait]()), 'mde-bait is-' + L.bait) : '');
    if (at === 'banquet') return L.rest > 0 ? '' : L.seats.map((g, i) => tap('seat:' + i, 'w-seat:' + i, `<b>${esc(GOD[g]())}</b>`, 'mde-seat' + (L.held === i ? ' is-held' : ''))).join('');
    return '';
  }
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  function board() {
    const K = LESSONS[at]; if (at === 'pomme') return L.bait === 'suite' ? tap('bait:suite', '', esc(BAIT.suite()), 'mfm-play') : '';
    if (at === 'banquet') {
      const T = K.tables[Math.min(L.r, K.tables.length - 1)], in2 = (g) => g.every((x) => T.guests.includes(x)), hot = L.word && L.word.k === 'fight' ? [L.word.a, L.word.b] : [], pair = (g, mark, cls) => `<li class="${cls}"><span>${face(g[0])}${mark}${face(g[1])}</span><small>${esc(fill(tr('{0} et {1}'), GOD[g[0]](), GOD[g[1]]()))}</small></li>`;
      return pips(L.r + (L.rest > 0 ? 1 : 0), K.tables.length) + `<h3>${esc(tr('Fâchés : à séparer'))}</h3><ul class="mde-grudges">${K.grudges.filter(in2).map((g) => pair(g, svg(ICON.fache), g.every((x) => hot.includes(x)) ? 'is-hot' : '')).join('')}</ul>${T.wish ? `<h3>${esc(tr('Inséparables : côte à côte'))}</h3><ul class="mde-grudges">${pair(T.wish, svg(ICON.done), L.word && L.word.k === 'sulk' ? 'is-hot' : 'is-wish')}</ul>` : ''}` + (L.rest > 0 ? '' : tap('call', '', esc(tr('Faire entrer les invités')), 'mfm-play'));
    }
    const C = K.cups[Math.min(L.r, K.cups.length - 1)];
    return pips(L.r + (L.rest > 0 && !L.empty ? 1 : 0), K.cups.length) + `<ul class="mtp-gauges"><li><span>${esc(tr('Le filet de vin'))}</span><div class="mtp-bar mde-flow"><u style="left:${C.band[0] * 100}%;width:${(C.band[1] - C.band[0]) * 100}%"></u><i></i></div></li><li><span>${esc(tr('Vin dans la cruche'))}</span><div class="mtp-bar mde-wine"><b></b></div></li><li><span>${esc(tr('La trêve'))}</span><div class="mtp-bar is-count mde-peace"><b></b></div></li></ul>`
      + `<div class="mtp-pad mde-pad" role="slider" tabindex="0" aria-label="${esc(tr('Pencher la cruche'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(L.to * 100)}"><i>${svg(ICON.glisser)}</i></div>`;
  }
  function trialButton() { const l = trialsOf('olympe'), i = l.findIndex((D) => D.id === QUESTS[Q].trial); return MFCollection.trialOpen('olympe', i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="olympe.${i}">${esc(tr('Défier Éris'))}</button>` : ''; }
  function panel() {
    const n = ids().filter(learnt).length, all = ids().length, { head, say, main } = kit;
    if (!at) return head(n ? fill(tr('{0} leçons sur {1}'), n, all) : tr('Une pomme de trop')) + say(!n ? tr('Éris a envoyé une pomme jusqu\'ici. Elle grossit, tout le monde se dispute, et le stagiaire est de garde. Touchez la pomme.') : n < all ? fill(tr('Il y a déjà moins de cris. Prochaine leçon : « {0} ».'), NAME[nextOne()]()) : tr('Le stagiaire sait tout ce qu\'il faut ne pas faire. C\'est l\'essentiel. Allez voir Éris.')) + (n === all ? trialButton() : '');
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at]()) + main('begin', at === 'jugement' ? tr('Juger') : tr('Commencer'));
    if (phase === 'sheet') return head(at === 'jugement' ? fill(tr('La pomme est à {0}'), Judgement3D.who(MFQuests.pick(Q) || 'athena').name()) : tr('Leçon apprise')) + `<div class="mtp-sheet"><h3>${esc(tr('Face à Éris'))}</h3><p>${esc(BRINGS[at]() + ' ' + fill(tr('Et {0} or de plus au départ.'), FEATS.pomme.gold))}</p>${Archives.sheet('olympe', at, SHEET[at]())}</div>` + main('court', tr('Retour au sanctuaire'));
    if (L.done) return head(NAME[at]()) + say(at === 'pomme' ? tr('Elle tient dans ses bras. Il est très fier. Il n\'a rien fait, et c\'était exactement ce qu\'il fallait.') : answer());
    return head(NAME[at]()) + say(answer()) + board();
  }
  const sig = () => [at, phase, MFQuests.pick(Q), MFQuests.count(Q), L ? [L.done, at === 'pomme' ? [L.hits, L.bait, L.bait === 'compte' ? Math.ceil(L.left) : 0, L.quiet >= LESSONS.pomme.calm] : at === 'banquet' ? [L.seats.join('.'), L.held, L.r, L.fights, L.rest > 0] : [L.r, L.rest > 0, L.calm, L.word && L.word.k, L.gap < 1.2]].join() : ''].join('|');
  function act(cmd) {
    const [name, id] = cmd.split(':'); if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { begin(); Sound.select(); } else if (name === 'court') { court(); Sound.select(); } else if (name === 'quick') quick();
  }

  /* --- Gestures: the apple and the cups answer under the finger, a cup can also be pulled onto another ; the jug leans as the finger slides, anywhere on the page --- */
  const pouring = () => playing() && at === 'treve';
  function drop() { hand = null; key = 0; }
  const within = (e) => e.target.closest && e.target.closest('.mde'), run = (b) => { const s = b.dataset.tap, i = s.indexOf(':'); play(i < 0 ? s : s.slice(0, i), i < 0 ? '' : s.slice(i + 1)); };
  window.addEventListener('click', (e) => { if (e.timeStamp < calm && e.detail) { e.stopImmediatePropagation(); e.preventDefault(); return; } const b = playing() && !e.detail && within(e) && e.target.closest('[data-tap]'); if (b) run(b); }, true);   // no detail: pressed from the keyboard
  window.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !playing() || !within(e)) return; const b = e.target.closest('[data-tap]');
    if (b) { held = e.pointerId; if (at === 'banquet' && /^seat/.test(b.dataset.tap)) { const i = +b.dataset.tap.slice(5), was = L.held; hand = { id: e.pointerId, seat: i, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false }; if (was < 0 || was === i) { if (was < 0) play('seat', i); else hand.off = true; } else { hand = null; play('seat', i); } } else run(b); return; }
    if (!pouring() || hand || e.target.closest('.mfm-head, [data-act]')) return; const pad = e.target.closest('.mtp-pad'), wide = pad ? pad.clientWidth - 44 : Math.max(150, Math.min(420, window.innerWidth * 0.36)); held = e.pointerId; hand = { id: e.pointerId, from: e.clientX, to: L.to, wide: wide };
    if (pad) { const r = pad.getBoundingClientRect(); hand.to = cl((e.clientX - r.left - 22) / wide); play('lean', hand.to); }
  });
  window.addEventListener('pointermove', (e) => {
    if (!hand || hand.id !== e.pointerId) return; if (!playing()) { drop(); return; }
    if (at === 'banquet') { hand.x = e.clientX; hand.y = e.clientY; if (Math.hypot(hand.x - hand.x0, hand.y - hand.y0) > 9) hand.far = true; return; }
    let x = hand.to + (e.clientX - hand.from) / hand.wide; if (x < 0 || x > 1) { x = hand.to = cl(x); hand.from = e.clientX; } play('lean', x);
  });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => {
    if (held === e.pointerId) { held = null; calm = e.timeStamp + 350; } if (!hand || hand.id !== e.pointerId) return; const h = hand; hand = null; if (!playing() || at !== 'banquet') return;
    if (h.far) { const o = n === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY), b = o && o.closest && o.closest('.mde [data-tap^="seat"]'), j = b ? +b.dataset.tap.slice(5) : h.seat; if (j !== h.seat) play('swap', h.seat + '.' + j); else if (L.held >= 0) play('seat', L.held); } else if (h.off) play('seat', h.seat);
  });
  window.addEventListener('blur', drop); window.addEventListener('contextmenu', (e) => { if (hand || (playing() && within(e))) e.preventDefault(); });
  window.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && pouring()) { key = d; e.preventDefault(); } }); window.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') key = 0; });

  /* --- The things. A person is 1.1 high --- */
  const HOME = [-1.9, 4.9], APPLE = [-0.1, 1.45], BIG = 0.42, TABLE = [1.0, 4.2], TOP = 0.62, SEAT = 1.08, MEN = [-4.7, 3.3], WIDE = 0.92, PEN = 0.56;   // BIG: radius of the apple for each unit of size
  const SPOT = {
    pomme: { c: [-0.35, 0.95, 1.6], w: 2.9, h: 1.75, from: [-0.12, 0.36, 1], tall: { w: 2.3, h: 2, from: [-0.08, 0.5, 1] }, stand: [-1.75, 2.15] }, banquet: { c: [TABLE[0], 0.55, TABLE[1] + 0.05], w: 2.3, h: 1.85, from: [0, 1.75, 1], tall: { w: 1.75, h: 1.9, from: [0, 2.3, 1] }, stand: [TABLE[0] - 2.5, TABLE[1] + 0.2] },
    treve: { c: [MEN[0], 0.72, MEN[1]], w: 1.9, h: 1.05, from: [0.12, 0.3, 1], tall: { w: 1.5, h: 1.25, from: [0.1, 0.42, 1] }, stand: [MEN[0], MEN[1] - 0.72] }, jugement: { c: [8.6, 1.9, 1.6], w: 4.6, h: 2.9, from: [-0.28, 0.32, 1], stand: [2.6, 2.4] },
  };
  const LABEL = { pomme: [-0.1, 2.2, 1.4], banquet: [TABLE[0] + 0.3, 1.75, TABLE[1]], treve: [MEN[0], 2.3, MEN[1]], jugement: [8.8, 3.9, 1.6] };
  const size = () => (at === 'pomme' && L ? L.size : learnt('pomme') ? LESSONS.pomme.size[1] : LESSONS.pomme.size[0]), rad = () => size() * BIG, count = () => (at === 'banquet' && L ? L.seats.length : 5);
  function seat(i, n) { const a = i / (n || count()) * Math.PI * 2 - Math.PI / 2; return V3(TABLE[0] + Math.cos(a) * SEAT, TOP, TABLE[1] + Math.sin(a) * SEAT); }
  function build(scene, noces, discord, man) {
    S = scene; const take = Temple3D.take; apple = new THREE.Group(); apple.add(take(discord, 'pomme')); apple.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0x221403); } }); S.add(apple); table = new THREE.Group(); table.add(take(noces, 'table')); table.position.set(TABLE[0], 0, TABLE[1]); S.add(table);
    for (const g in EMBLEM) { const c = new THREE.Group(), p = new THREE.Mesh(new THREE.CircleGeometry(0.15, 28), new THREE.MeshLambertMaterial({ map: picture(g), emissive: '#5a2f16', emissiveIntensity: 0.5 })); p.rotation.x = -Math.PI / 2; p.position.y = 0.0845; c.add(take(noces, 'coupe'), p); c.scale.setScalar(1.45); c.visible = false; S.add(c); cups[g] = c; }
    stools = Array.from({ length: 7 }, () => { const o = new THREE.Group(); o.add(take(noces, 'tabouret')); S.add(o); return o; }); jug = new THREE.Group(); jug.add(take(noces, 'cruche')); S.add(jug);
    men = [-1, 1].map((s) => soldier(man, s)); stream = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhongMaterial({ color: '#7d1735', emissive: '#4a0a1e', shininess: 90, specular: '#ffb0b8' })); stream.frustumCulled = false; const spill = new THREE.Shape(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, r = 0.86 + 0.09 * Math.sin(a * 3 + 0.6) + 0.07 * Math.sin(a * 5 + 2) + 0.04 * Math.sin(a * 9); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r * 0.9); })); pool = new THREE.Mesh(new THREE.ShapeGeometry(spill), new THREE.MeshPhongMaterial({ color: '#5c1128', transparent: true, opacity: 0.8, shininess: 80, specular: '#e8a0b0', depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.renderOrder = 2; S.add(stream, pool);
    const g = new THREE.SphereGeometry(0.035, 7, 5); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: ['#6a3180', '#c98a42', '#8a1f30', '#7fa04a'][i % 4] })); m.visible = false; m.userData = { t: 9, d: 1 }; S.add(m); bits.push(m); } ready = true;
  }
  function soldier(gltf, side) {
    const body = THREE.SkeletonUtils.clone(gltf.scene), g = new THREE.Group(); body.scale.setScalar(PEN); body.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; m.material = m.material.clone(); if (m.material.userData.mfDisplayTexture && m.material.map) m.material.map.encoding = THREE.LinearEncoding; if (side > 0) m.material.color.multiplyScalar(0.8); });
    body.position.y = Trainee3D.GROUND * PEN; g.add(body); g.position.set(MEN[0] + side * WIDE, 0, MEN[1]); g.rotation.y = -side * Math.PI / 2; S.add(g); const mix = new THREE.AnimationMixer(body), clip = (n) => mix.clipAction(gltf.animations.find((a) => a.name === n)), p = { g: g, side: side, mix: mix, idle: clip('Idle'), hit: clip('Attack') }; p.on = p.hit; p.hit.play(); mix.update(side > 0 ? 0.55 : 0.05); return p;
  }
  function crumbs(o, n) { let k = 0; for (const s of bits) if (s.userData.t >= s.userData.d && k < n) { const a = k * 2.4 + t * 5; s.userData = { t: 0, d: 0.9 + 0.06 * (k % 6), x: o.x, y: o.y + 0.12, z: o.z, vx: Math.cos(a) * (0.6 + 0.25 * (k % 4)), vy: 2.1 + 0.3 * (k % 4), vz: Math.sin(a) * (0.6 + 0.25 * (k % 3)) }; k++; } }
  /* The rules move on. dt: s since the last image. */
  function step(dt) {
    if (key && pouring()) play('lean', L.to + key * dt * 0.55); if (cry && (cry.left -= dt) <= 0) cry = null;
    if (L && phase === 'play') { if (L.done) { if ((result -= dt) <= 0) finish(); } else { stepLesson(L, dt); if (L.done) { result = at === 'pomme' ? 3.4 : 1.2; if (at === 'pomme') Sound.quest('give'); drop(); } } const n = L.word ? L.word.n : 0; if (n !== told) { told = n; heard(L.word.k); } }
  }
  /* Everything that moves, posed trainee aside (pose). on: the quest against Eris is the one taught here. */
  const m1 = V3(), ray = new THREE.Raycaster(), flat = new THREE.Plane(V3(0, 1, 0), -TOP - 0.3);
  function draw(on, dt, cam) {
    if (!ready) return; t += dt; swing += dt; cheers += dt; if (brawl && (brawl.t += dt) > 1.5) brawl = null; const live = L && phase === 'play', n = count(), who = at === 'banquet' && L ? L.seats : LESSONS.banquet.tables[0].guests;
    apple.visible = on && !(at === 'pomme' && live && L.done) || on && taken(); const laid = on && at !== 'pomme'; table.visible = laid; stools.forEach((o, i) => { o.visible = laid && i < n; if (!o.visible) return; const a = i / n * Math.PI * 2 - Math.PI / 2; o.position.set(TABLE[0] + Math.cos(a) * 1.92, 0, TABLE[1] + Math.sin(a) * 1.92); o.rotation.y = -a + Math.PI / 2; });
    if (!on) { for (const g in cups) cups[g].visible = false; for (const p of men) p.g.visible = false; jug.visible = stream.visible = pool.visible = false; for (const b of bits) b.visible = false; return; }
    // the apple: it swells with a jolt, breathes, and shrinks
    if (!taken()) { puff += (rad() - puff) * Math.min(1, dt * (rad() > puff ? 16 : 6)); const j = swing < 0.5 ? 0.12 * Math.sin(swing * 26) * (1 - swing * 2) : 0; apple.scale.set(puff * (1 + j), puff * (1 - j), puff * (1 + j)); apple.position.set(APPLE[0], puff * 0.93 * (1 - j), APPLE[1]); apple.rotation.set(0, 0.25 * Math.sin(t * 0.5) + 0.2, 0.03 * Math.sin(t * 1.6)); }
    // the cups: each goes to its seat, by the air when two change places
    for (const g in cups) {
      const c = cups[g], i = who.indexOf(g); c.visible = laid && i >= 0; if (i < 0) { c.userData.i = -1; continue; } const to = seat(i, n), u = c.userData; if (u.i === undefined || u.i < 0) { c.position.copy(to); u.i = i; u.k = 1; } else if (u.i !== i || u.n !== n) { u.from = c.position.clone(); u.i = i; u.k = 0; } u.n = n; if (u.k < 1) u.k = Math.min(1, u.k + dt / 0.42);
      const k = u.k * u.k * (3 - 2 * u.k); if (u.from) c.position.copy(u.from).lerp(to, k); else c.position.copy(to); let up = u.k < 1 ? 0.32 * Math.sin(Math.PI * k) : 0; c.rotation.z = 0;
      if (at === 'banquet' && live) {
        if (L.held === i && !brawl) { up += 0.16 + 0.02 * Math.sin(t * 5); if (hand && hand.far && hand.seat === i) { ray.setFromCamera({ x: hand.x / window.innerWidth * 2 - 1, y: 1 - hand.y / window.innerHeight * 2 }, cam); if (ray.ray.intersectPlane(flat, m1)) { m1.x = Math.max(TABLE[0] - 1.6, Math.min(TABLE[0] + 1.6, m1.x)); m1.z = Math.max(TABLE[1] - 1.6, Math.min(TABLE[1] + 1.6, m1.z)); c.position.x = m1.x; c.position.z = m1.z; u.from = c.position.clone(); u.from.y = TOP; } } }
        if (brawl && (brawl.a === g || (brawl.b === g && !brawl.sulk))) { const o = cups[brawl.a === g ? brawl.b : brawl.a], f = 1 - brawl.t / 1.5, w = Math.abs(Math.sin(brawl.t * 12)) * f; if (!brawl.sulk) c.position.lerp(o.position, 0.22 * w); up += 0.14 * w; c.rotation.z = 0.35 * Math.sin(brawl.t * 24 + (brawl.a === g ? 0 : 1.6)) * f; }
        if (cheers < 1.6) { const w = Math.sin(cl(cheers / 1.6) * Math.PI); c.position.lerp(m1.set(TABLE[0], TOP, TABLE[1]), 0.16 * w); up += 0.42 * w; }
      }
      c.position.y = TOP + up;
    }
    for (const b of bits) { const u = b.userData; u.t += dt; b.visible = u.t < u.d; if (b.visible) b.position.set(u.x + u.vx * u.t, Math.max(0.04, u.y + u.vy * u.t - 4.2 * u.t * u.t), u.z + u.vz * u.t); }
    // the two soldiers fight, or listen to the wine
    const still = at === 'treve' && live ? L.calm || L.done : learnt('treve'); for (const p of men) { p.g.visible = true; const want = still ? p.idle : p.hit; if (want !== p.on) { want.reset().play(); want.crossFadeFrom(p.on, 0.28); if (want === p.hit) want.time = p.side > 0 ? 0.55 : 0.05; p.on = want; } p.mix.update(dt); }
  }
  /* The apple is in his arms: at the end of its lesson. */
  function taken() { return at === 'pomme' && L && L.done && (phase === 'play' || phase === 'sheet'); }
  /* The trainee, once he has come where he is wanted. False: he walks, or stands, as anywhere in Delphi. */
  function pose(her, dt) {
    if (!ready) return false; const q = her.g.position, face = (yaw) => { her.g.rotation.y += kit.angle(yaw - her.g.rotation.y) * Math.min(1, dt * 9); }, live = L && (phase === 'play' || phase === 'sheet'); jug.visible = false; stream.visible = false; pool.visible = soaked > 0.02 && at === 'treve'; if (pool.visible) pool.scale.setScalar(0.12 + 0.55 * Math.sqrt(soaked));
    if (at === 'pomme' && live && (!her.to || L.done)) {
      if (L.done) { her.to = null; face(0.35); gait += dt * 0.9; Trainee3D.pose(her.body, result > 2.2 && phase === 'play' ? 'search' : 'hold', dt, { p: gait }); her.g.updateMatrixWorld(true); Trainee3D.hands(her.body, m1); her.g.children[0].localToWorld(m1); const r = rad(); apple.scale.setScalar(r); apple.position.set(m1.x + 0.05, m1.y + r * 0.45, m1.z + r * 0.5); apple.rotation.y += dt * 0.6; return true; }
      const x = APPLE[0] - puff - 0.62, z = APPLE[1] + 0.55, dx = x - q.x; q.x += dx * Math.min(1, dt * 7); q.z += (z - q.z) * Math.min(1, dt * 7); face(Math.atan2(APPLE[0] - q.x, APPLE[1] - q.z)); if (swing < 0.75) Trainee3D.pose(her.body, 'strike', dt, { k: swing / 0.75 }); else Trainee3D.pose(her.body, 'stand', dt, {}); her.g.updateMatrixWorld(true); return true;
    }
    if (at === 'banquet' && live && !her.to) { face(Math.atan2(TABLE[0] - q.x, TABLE[1] - q.z)); Trainee3D.pose(her.body, brawl && !brawl.sulk ? 'scare' : cheers < 2.2 || L.done ? 'cheer' : 'stand', dt, { k: brawl ? cl(brawl.t / 1.1) : 0 }); her.g.updateMatrixWorld(true); return true; }
    if (at === 'treve' && !her.to) {
      face(0); const lean = live ? L.lean : 0; tilt += (lean - tilt) * Math.min(1, dt * 16); Trainee3D.pose(her.body, 'pour', dt, { k: tilt }); her.g.updateMatrixWorld(true); Trainee3D.hands(her.body, m1); her.g.children[0].localToWorld(m1);
      const a = 0.1 + tilt * 1.75; jug.visible = true; jug.position.copy(m1); jug.rotation.set(a, 0, 0); const f = live && L.flow > 0.01 && !(L.rest > 0) ? L.flow : 0; if (f) { soaked = Math.min(1, soaked + dt * f * 0.09); pour(V3(0, 0.2, 0.1).applyEuler(jug.rotation).add(jug.position), f); } return true;
    }
    return false;
  }
  /* The wine, from the lip to the ground: thin, it trembles ; thick, it splashes. */
  function pour(o, f) {
    const P = []; for (let i = 0; i <= 10; i++) { const u = i / 10, d = o.y * u; P.push(V3(o.x + 0.006 * Math.sin(t * 19 + i) * u, o.y - d, o.z + (0.06 + 0.24 * f) * Math.sqrt(u))); }
    if (stream.geometry) stream.geometry.dispose(); stream.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 12, 0.007 + 0.034 * f, 7, false); stream.visible = true; pool.position.set(o.x, 0.012, P[10].z); if (f > LESSONS.treve.cups[Math.min(2, L.r)].band[1] && Math.sin(t * 40) > 0.7) crumbs(V3(o.x, 0, P[10].z), 1);
  }

  /* --- Where the buttons stand. b: the button ; W, H: the screen --- */
  function where(id, b, cam, W, H) {
    const [k, i] = id.split(':'), wide = (a, c) => Math.abs(V3(...a).project(cam).x - V3(...c).project(cam).x) / 2 * W;
    if (k === 'apple') { const p = [APPLE[0], puff * 0.93, APPLE[1]], w = Math.max(56, wide([p[0] - puff, p[1], p[2]], [p[0] + puff, p[1], p[2]])); b.style.width = b.style.height = w.toFixed(0) + 'px'; return p; }
    if (k === 'bait') return [APPLE[0] + { cri: 0, petit: -1.1, compte: 0.9, prendre: 0.2 }[L.bait], puff * 2 + { cri: 0.1, petit: -0.4, compte: -0.3, prendre: -puff }[L.bait], APPLE[1] + 0.4];
    if (k === 'seat') { const p = seat(+i), w = Math.max(50, Math.min(150, wide([p.x - 0.36, p.y, p.z], [p.x + 0.36, p.y, p.z]))); b.style.width = w.toFixed(0) + 'px'; b.style.height = (w * 0.98).toFixed(0) + 'px'; return [p.x, p.y + 0.05, p.z + 0.06]; }
    return LABEL[k];
  }
  function gauges(root) {
    if (at !== 'treve' || !L || phase !== 'play') return; const q = (s) => root.querySelector(s), f = q('.mde-flow i'), w = q('.mde-wine b'), p = q('.mde-peace b'), pad = q('.mde-pad'); if (!f) return; const C = LESSONS.treve.cups[Math.min(L.r, 2)];
    f.style.left = (L.flow * 100).toFixed(1) + '%'; f.parentNode.classList.toggle('is-good', !!L.good); w.style.transform = `scaleX(${L.wine.toFixed(3)})`; p.style.transform = `scaleX(${cl(L.t / C.need).toFixed(3)})`; pad.firstChild.style.left = `calc(22px + ${L.to.toFixed(3)} * (100% - 44px))`; pad.setAttribute('aria-valuenow', Math.round(L.to * 100));
  }
  return { NAME: NAME, BRINGS: BRINGS, SPOT: SPOT, HOME: HOME, build: build, spots: spots, panel: panel, sig: sig, act: act, court: court, judged: judged, step: step, draw: draw, pose: pose, where: where, gauges: gauges, at: () => at, open: open, learnt: learnt,
    cry: () => (cry && at === 'pomme' && phase === 'play' ? { text: cry.text, at: V3(APPLE[0] + 0.3, puff * 2 + 0.28, APPLE[1]), side: 1 } : null), state: () => ({ at: at, phase: phase, L: L, ready: ready, won: at === 'jugement' && phase === 'sheet' }) };
};
