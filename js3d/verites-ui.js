/* =====================================================================
 * Myths Fight 3D — verites-ui.js
 * The Hall of the Two Truths (docs/20 « La salle des Deux Vérités »): the place where the quest of Anubis is learnt, outside of any match. Same shape as the temple of Heliopolis (js3d/temple3d.js), whose page it shares (assets/ui/menus/temple.css, verites.css).
 * No 3D here: a painted hall at the back, and in front of it the great balance, in painted pieces that one drags (assets/ui/verites/). The teacher is Thot himself, as the baboon who sits on its beam ; his voice: docs/15.
 * Rules of the lessons: js/lessons-verites.js ; numbers: LESSONS.balance ; what they bring: FEATS.serments (js/data.js).
 * ===================================================================== */
const VeritesUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), QUEST = 'verites', SKY = 'khemet', ART = 'assets/ui/verites/', RAD = Math.PI / 180;
  const ids = () => QUESTS[QUEST].pieces.map((g) => g.id), learnt = (id) => MFQuests.got(QUEST, QUESTS[QUEST].pieces.find((g) => g.id === id)), nextOne = () => ids().find((id) => !learnt(id)) || '', open = (id) => { const l = ids(), i = l.indexOf(id); return i === 0 || i > 0 && learnt(l[i - 1]); };

  /* --- Words --- */
  const NAME = { balance: () => tr('La balance') };
  const INTRO = { balance: () => tr('J\'ai inventé le calcul. Certains m\'en veulent encore. Voici trois énigmes, de la plus facile à la plus dure. Faites glisser les objets, ou touchez-en un, puis un plateau. Ne comptez pas sur la chance : je l\'ai fait sortir de la salle.') };
  const PLAY = { balance: [
    () => tr('Un pain de cire. Le marchand jure en ignorer le poids : je l\'ai noté. Trois canards : un, trois et neuf debens. Mettez le fléau bien droit.'),
    () => tr('Neuf cailloux. Un seul est plus lourd, et il n\'a rien avoué. Je vous accorde deux pesées. Posez ensuite le coupable dans le coffret.'),
    () => tr('Douze cailloux. Un seul ment : trop lourd ou trop léger, il refuse de dire lequel. Trois pesées. Prenez votre temps, je le mesure aussi.'),
  ] };
  const WORD = { balance: {
    empty: () => tr('Rien à gauche, rien à droite. Rien pèse autant que rien : je l\'avais déjà écrit.'), same: () => tr('Cette pesée est déjà dans mon rouleau. Je n\'écris jamais deux fois la même ligne.'),
    uneven: (w) => tr('Il en faut autant de chaque côté. Que quatre cailloux pèsent plus que trois, on le sait sans déranger un dieu.'),
    level: () => tr('Elle n\'a pas bougé. Ceux des plateaux sont innocents, tous. Je l\'écris, et je rattache le fléau.') + left(),
    falls: (w) => (w.s < 0 ? tr('Le côté gauche est descendu. Je l\'écris, et je rattache le fléau.') : tr('Le côté droit est descendu. Je l\'écris, et je rattache le fléau.')) + left(),
    lost: (w) => fill(w.heavy ? (L.R.both ? tr('Non. C\'était le {0}, trop lourd.') : tr('Non. C\'était le {0}.')) : tr('Non. C\'était le {0}, trop léger.'), w.i + 1) + ' ' + (w.luck ? tr('Le vôtre était possible. « Possible » est un mot que je n\'écris pas.') : tr('La balance avait déjà innocenté le vôtre. C\'était écrit devant vous.')) + ' ' + hint(),
    nag: (w) => (NAG[w.i] || TRUTH.say)(), alone: () => tr('À votre aise. Ici, quand on est bloqué, on écrit à ses morts, sur un bol, avec un peu de pain. Demandez aussi aux vivants : ils répondent plus vite.'),
    right: () => (L.round === 1 ? tr('C\'est lui. Vous ne l\'avez pas deviné, vous l\'avez prouvé. Je l\'écris à l\'encre noire. La rouge est pour les fautes.') : tr('C\'est lui. À la Maison de Vie, des scribes ont blanchi sans le trouver. J\'ai gardé leurs noms. Le vôtre sera sur l\'autre liste.')),
  } };
  const left = () => ' ' + (L.left > 1 ? fill(tr('Encore {0} pesées.'), L.left) : L.left ? tr('Encore une pesée.') : L.R.both ? tr('Plus de pesée. Posez le menteur dans le bon coffret.') : tr('Plus de pesée. Posez le coupable dans le coffret.'));
  /* After each defeat, a little more. */
  const HINT = { 1: [() => tr('Une pesée a trois réponses, et non deux : elle penche à gauche, elle penche à droite, ou elle se tait.'), () => tr('Faites trois tas de trois. Je n\'ai rien dit, et je ne l\'écrirai pas.')],
    2: [() => tr('La première pesée décide de tout. Comptez avant de poser : j\'ai inventé le calcul pour cela.'), () => tr('Un caillou innocent n\'a pas fini de servir. Il peut encore témoigner.')] };
  /* The third puzzle is very hard: the baboon teases the player after 3, 4 and 5 minutes, then tells the truth and grants the victory. Whoever goes on may ask for help as one does in this country. */
  const NAG = [() => tr('Ma clepsydre s\'est vidée trois fois. J\'ai vu des momies plus vives.'), () => tr('Quatre clepsydres. J\'ai jadis gagné cinq jours à la Lune, au jeu. Je n\'avais pas prévu que vous les prendriez tous.'), () => tr('Cinq clepsydres. J\'ai cueilli une figue, je l\'ai mangée, je l\'ai regrettée. Tout cela est écrit.')];
  const TRUTH = { say: () => tr('Six clepsydres, et vous êtes encore là. Des pharaons ont renoncé à la deuxième. Ici, on doit la vérité : cette énigme est très difficile.'),
    proof: [['12 × 2 = 24', () => tr('Douze cailloux, chacun trop lourd ou trop léger : vingt-quatre mensonges possibles.')], ['3 × 3 × 3 = 27', () => tr('Trois pesées, trois réponses chacune : de quoi démasquer vingt-sept mensonges, pas un de plus.')], ['5 + 5 = 10', () => tr('Cinq contre cinq, et elle penche : dix mensonges possibles. Les deux pesées qui restent n\'en démasquent que neuf. Perdu dès le premier geste.')]],
    grant: () => tr('Vous avez tenu. Je vous admire : je n\'avais jamais écrit ce mot, j\'ai dû chercher le signe. Je vous accorde la victoire. Voulez-vous voir la réponse ?') };
  /* The answer in action: the baboon finds the false pebble with his eyes shut, and says why he weighs what he weighs. He never says what only the player can see. */
  const names = (l) => l.map((i) => i + 1).sort((p, q) => p - q).join(', ');
  const DEMO = () => {
    const D = L.demo, kind = (k) => (k > 0 ? tr('trop lourd') : tr('trop léger')), H = L.may.filter((m) => m[1] > 0).map((m) => m[0]), B = L.may.filter((m) => m[1] < 0).map((m) => m[0]);
    if (D.end) return fill(tr('Le {0}, {1}. J\'ouvre les yeux pour la forme. Je m\'exerce depuis que les dieux règnent.'), D.fake[0] + 1, kind(D.fake[1]));
    if (!D.n && D.t < LESSONS.balance.demo[0]) return tr('Je ferme les yeux. L\'un des douze vient de s\'allumer devant vous : ne me dites pas lequel. Trois pesées me suffiront.');
    if (D.t >= LESSONS.balance.demo[0]) return D.n === 0 ? tr('Quatre contre quatre. Les quatre autres attendent. Ici, on a l\'habitude.') : D.n === 1 ? (D.moved.length ? fill(tr('Le {0} et le {1} changent de plateau : si la balance change d\'avis, l\'un des deux ment. Le {2} est innocent, je l\'appelle comme témoin.'), D.moved[0] + 1, D.moved[1] + 1, D.good[0] + 1) : fill(tr('Les huit premiers sont innocents. J\'en appelle trois comme témoins, face aux {0}.'), names(D.l))) : fill(tr('Une dernière question, et tout est dit : le {0} contre le {1}.'), D.l[0] + 1, D.r[0] + 1);
    const s = L.log[L.log.length - 1].s; return (s < 0 ? tr('Le côté gauche descend : je l\'entends.') : s > 0 ? tr('Le côté droit descend : je l\'entends.') : tr('Pas un bruit. Elle ne bouge pas.')) + ' ' + (L.may.length < 2 ? tr('Il ne reste qu\'un mensonge possible.') : fill(tr('Il reste {0} mensonges possibles.'), L.may.length) + (H.length ? ' ' + fill(tr('Peut-être trop lourd : {0}.'), names(H)) : '') + (B.length ? ' ' + fill(tr('Peut-être trop léger : {0}.'), names(B)) : ''));
  };
  const LETTER = [() => tr('« Un caillou qui change de plateau parle autant qu\'un caillou que l\'on retire. » Il remercie pour le pain.'), () => tr('« Quatre contre quatre. Si elle ne bouge pas, ces huit-là sont bons : servez-vous-en pour peser les autres. » Il trouve le pain un peu sec.'),
    () => tr('« Si elle penche, gardez trois suspects de chaque côté, et faites-en passer un ou deux en face. » Il demande de la bière.'), () => tr('« Si 1 2 3 4 penchent contre 5 6 7 8, pesez 1 2 5 contre 3 6 9. Si elle ne bouge pas, pesez 9 10 11 contre 1 2 3. » Il a tout dit. Il retourne se coucher.')];
  const hint = () => { const l = HINT[L.round]; return l[Math.min(L.fails, l.length) - 1](); };
  /* The weight of the wax, read on the pans. */
  const reading = () => { const w = L.weights, on = (s) => w.slice(1).filter((_, i) => L.at[i + 1] === s), across = on(-L.at[0]), beside = on(L.at[0]); return fill(tr('Droite. D\'un côté {0}, de l\'autre la cire et {1} : elle pèse {2} debens.'), across.join(' + '), beside.join(' + '), w[0]) + ' ' + tr('Un poids peut donc aussi s\'asseoir à côté de ce que l\'on pèse.'); };
  const BRINGS = { balance: () => fill(tr('Sa Pesée s\'éteint au bout de {0} secondes, au lieu de {1}.'), FEATS.serments.short, trialsOf(SKY).find((D) => D.id === QUESTS[QUEST].trial).last) };
  /* What is known, then what the game invents. Sources: docs/20. */
  const SHEET = { balance: [
    () => tr('Dans le Livre des morts, le mort jure qu\'il n\'a pas faussé l\'aiguille de la balance. Cette aiguille pendait sous le fléau, le long d\'un fil à plomb. Mal fixée, le fléau paraît droit, et ne l\'est pas.'),
    () => tr('Les énigmes. La première est racontée par Fibonacci en 1202. Les cailloux faux datent de 1945, bien après Thot. Les Égyptiens avaient des poids en forme d\'animaux, comme un taureau ou une gazelle ; nos canards sont une liberté.'),
  ] };
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = { balance: line('M12 4v16M8 20h8M4 7h16M4 7l-2.500 6h5zM20 7l-2.500 6h5zM2 13a2.500 2.500 0 0 0 5 0M17 13a2.500 2.500 0 0 0 5 0'), clear: line('M4 9h11a5 5 0 0 1 0 10H8M8 5L4 9l4 4', 2.4), again: line('M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3v4.500H15', 2.4), letter: line('M3 11h18c0 5-4 8-9 8s-9-3-9-8zM8 19.500h8M7.500 14.500h2M12 14.500h1M15.500 14.500h1M9 7c-1-1.500 1-2.500 0-4M14 7c-1-1.500 1-2.500 0-4'), eye: line('M2 12c4-7 16-7 20 0-4 7-16 7-20 0zM12 9a3 3 0 1 0 .1 0z'), lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3) };

  /* --- State --- */
  let at = '', phase = '', L = null, pageEl = null, els = null, was = false, shown = '', t = 0, view = null, hand = null, heard = 0, truth = false, chosen = -1;   // truth: the baboon is saying how hard it is ; chosen: the piece touched, waiting for a place ; heard: the last word when a piece was moved ; at: the lesson one is in, '' in front of the balance ; phase: intro, play, sheet ; hand: the piece held
  const playing = () => typeof MFUI !== 'undefined' && MFUI.mode === 'verites' && phase === 'play' && L && !L.done && !L.right && !L.lost && !L.shown && !L.demo;
  function court() { at = phase = ''; L = null; hand = null; truth = false; }
  function go(id) { if (!open(id)) return false; at = id; phase = 'intro'; L = null; return true; }
  function begin() { L = startLesson(at, () => Math.random()); phase = 'play'; hand = null; dress(); }
  /* Alpha: the link « Terminer l'épreuve » (QuickQuests, js/quests.js). */
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (!L) begin(); endLesson(L); hand = null; truth = false; finish(); }
  function finish() { phase = 'sheet'; const first = MFQuests.learn(QUEST, at); Sound.quest(first ? 'won' : 'open'); }

  /* --- The page --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  const spots = () => (at ? '' : ids().map((id, i) => { const ok = learnt(id), can = open(id), why = can ? '' : fill(tr('Après « {0} »'), NAME[ids()[i - 1]]());
    return btn('go:' + id, `<i>${svg(ICON[ok ? 'done' : can ? id : 'lock'])}</i><b>${esc(NAME[id]())}</b>${why ? `<small>${esc(why)}</small>` : ''}`, 'mtp-place' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="${id}"${can ? '' : ' disabled'}`); }).join(''));
  function trialButton() { const l = trialsOf(SKY), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen(SKY, i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="${SKY}.${i}">${esc(tr('Défier Anubis'))}</button>` : ''; }
  /* Pebbles have been moved, and not weighed yet: the beam is held. Told each time, or the scale seems broken. */
  const held = () => L.R.kind === 'caillou' && !L.demo && !L.shown && !L.right && !L.lost && !L.pick && L.left > 0 && L.at.some(Boolean), even = () => { const n = (s) => LESSON_RULES.balance.side(L, s).length; return held() && n(-1) === n(1) && !LESSON_RULES.balance.known(L); };
  const holds = () => (even() ? tr('Autant de chaque côté. Dites « Peser », et je dénoue les cordes.') : tr('J\'ai attaché le fléau : il ne dira rien tant que vous posez les cailloux. Il en faut autant de chaque côté.')) + left();
  /* What the baboon says of the time spent stays a while, even if a pebble is moved. */
  const nagging = () => !!L.word && L.word.k === 'nag' && L.word.n !== L.since && !L.right && !L.lost && L.time - L.R.nag[L.word.i] < 9;
  const says = () => { const w = L.word; if (L.right && L.R.kind === 'cire') return reading(); if (nagging()) return WORD[at].nag(w); if (held() && !(w && w.n !== L.since && ['uneven', 'empty', 'same', 'nag', 'alone', 'falls', 'level'].includes(w.k) && w.n !== heard)) return holds(); return w && w.n !== L.since ? WORD[at][w.k](w) : PLAY[at][L.round](); };   // since: the last word about the puzzle before
  const won = () => !!L && (truth || !!(L.demo && L.demo.end) || !!L.right && L.round === LESSONS[at].rounds.length - 1);   // nothing left to do but close the lesson
  function panel() {
    const n = MFQuests.count(QUEST), all = ids().length, head = (s) => `<header><img src="${ART}portrait.webp" alt="" draggable="false"><div><small>${esc(tr('Thot, scribe des dieux'))}</small><h2>${esc(s)}</h2></div></header>`, say = (s) => `<p aria-live="polite">${esc(s)}</p>`;
    if (!at) return head(n ? fill(tr('{0} leçons sur {1}'), n, all) : tr('Bienvenue')) + say(n < all ? tr('Je suis Thot. J\'ai une tête d\'ibis pour écrire, et un corps de babouin pour la balance : on s\'y assoit mieux. Quand elle ment, je le sais, je penche. Touchez la leçon. Je vous regarde, et je note.') : tr('Vous savez peser juste. Je l\'ai écrit, c\'est donc vrai. Allez voir Anubis.')) + (n === all ? trialButton() : '');
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at]()) + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(tr('Leçon apprise')) + `<div class="mtp-sheet"><h3>${esc(tr('Face à Anubis'))}</h3><p>${esc(BRINGS[at]())}</p><h3>${esc(tr('Ce que l\'on sait'))}</h3><p>${esc(SHEET[at][0]())}</p><h3>${esc(tr('Ce que le jeu invente'))}</h3><p>${esc(SHEET[at][1]())}</p></div>` + main('court', tr('Retour à la salle'));
    const K = LESSONS[at], last = L.round >= K.rounds.length - 1, stones = L.R.kind === 'caillou', R = LESSON_RULES[at], write = R.canWrite(L);
    if (truth && !L.right && !L.lost) return head(NAME[at]()) + say(TRUTH.say()) + `<dl class="mva-proof">${TRUTH.proof.map(([n, s]) => `<dt>${n}</dt><dd>${esc(s())}</dd>`).join('')}</dl>` + say(TRUTH.grant()) + main('end', tr('Accepter la victoire')) + `<div class="mva-two">${btn('show', esc(tr('Voir la réponse')), 'mva-more')}${btn('alone', esc(tr('Chercher encore')), 'mva-more')}</div>`;
    if (L.demo) return head(tr('La réponse')) + say(DEMO()) + (L.demo.end ? '' : `<p class="mva-aside">${esc(fill(L.demo.fake[1] > 0 ? tr('Entre nous : le {0} est trop lourd. Thot ne le sait pas.') : tr('Entre nous : le {0} est trop léger. Thot ne le sait pas.'), L.demo.fake[0] + 1))}</p>`) + log() + (L.demo.end ? main('end', tr('Terminer')) + `<div class="mva-two">${btn('show', esc(tr('Un autre caillou')), 'mva-more')}${btn('again', esc(tr('À mon tour')), 'mva-more')}</div>` : btn('on', esc(tr('Suite')), 'mfm-play', L.demo.t < 0 ? '' : ' disabled'));
    return head(NAME[at]()) + say(says()) + (stones ? log() : '') + (L.letters && !L.right ? `<div class="mva-letter"><b>${esc(tr('Un scribe mort depuis six cents ans vous répond.'))}</b><p>${esc(LETTER[L.letters - 1]())}</p></div>` : '') + `<div class="mva-level">${pips(L.round + (L.right ? 1 : 0), K.rounds.length)}<span>${R.granted(L) && !L.right ? btn('show', svg(ICON.eye), 'mva-again', ` title="${esc(tr('Voir la réponse'))}" aria-label="${esc(tr('Voir la réponse'))}"`) : ''}${write && !L.right ? btn('letter', svg(ICON.letter), 'mva-again', ` title="${esc(tr('Écrire à un mort'))}" aria-label="${esc(tr('Écrire à un mort'))}"`) : ''}${L.lost ? '' : btn('again', svg(ICON.again), 'mva-again', ` title="${esc(tr('Recommencer l\'énigme'))}" aria-label="${esc(tr('Recommencer l\'énigme'))}"`)}</span></div>` + (L.right ? main('next', last ? tr('Terminer') : tr('Énigme suivante')) : L.lost ? main('again', tr('Recommencer')) : !stones ? '' : L.pick ? main('sure', fill(tr('C\'est le {0}'), L.pick[0] + 1))
      : `<div class="mva-do">${btn('weigh', esc(tr('Peser')), 'mfm-play' + (even() ? ' is-ready' : ''), L.left && !L.shown ? '' : ' disabled')}${btn('clear', svg(ICON.clear), 'mva-clear', ` title="${esc(tr('Tout reposer'))}" aria-label="${esc(tr('Tout reposer'))}"${L.at.some(Boolean) && !L.shown ? '' : ' disabled'}`)}</div>`);
  }
  /* The weighings: those made, and a blank line for each one left. */
  const log = () => `<ol class="mva-log">${Array.from({ length: L.R.tries }, (_, i) => { const w = L.log[i], list = (l) => l.map((k) => `<b>${k + 1}</b>`).join(''); return w ? `<li><span>${list(w.l)}</span><i style="rotate:${w.s * 14}deg" aria-label="${esc(w.s ? (w.s < 0 ? tr('Le côté gauche descend.') : tr('Le côté droit descend.')) : tr('Droite'))}"></i><span>${list(w.r)}</span></li>` : '<li class="is-blank"><i></i></li>'; }).join('')}</ol>`;
  const sig = () => [at, phase, MFI18N.getLang(), MFQuests.count(QUEST), L ? [L.word && L.word.n, L.round, L.right, !!L.lost, L.pick, L.shown > 0, even(), held(), truth, L.letters, nagging(), LESSON_RULES[at].canWrite(L), L.demo && [L.demo.n, L.demo.t < 0, L.demo.t >= LESSONS.balance.demo[0], L.demo.end, L.demo.fake]].join() : ''].join('|');
  function render() {
    if (!pageEl) return; shown = sig(); const f = document.activeElement, id = f && pageEl.contains(f) ? f.dataset.id || '' : '', where = at + phase, hold = pageEl.querySelector('.mtp-spots'), s = spots();
    pageEl.querySelector('.mtp-panel').innerHTML = panel() + QuickQuests.lesson(phase, L, won()); if (hold.dataset.s !== s) { hold.innerHTML = s; hold.dataset.s = s; } pageEl.dataset.at = at || 'cour'; pageEl.dataset.phase = phase;
    if (id) { const b = [...pageEl.querySelectorAll('[data-act]')].find((e) => e.dataset.id === id && !e.disabled) || pageEl.querySelector('.mtp-panel .mfm-play') || (where !== render.last && pageEl.querySelector('.mtp-place')); if (b) b.focus({ preventScroll: true }); }
    render.last = where; view = null;
  }

  /* --- The balance, in units of its own box: BOX wide and high, the beam turning around PIVOT. Every piece: its picture, and its width there. --- */
  const BOX = [1000, 1060], PIVOT = [500, 290], ARM = 356, HANG = 16, PAN = { w: 266, h: 379, ring: 137, floor: 344 }, LAMPS = [[151, 458, 1.3], [278, 452, 1.1], [355, 444, 0.9], [408, 441, 0.7], [446, 440, 0.6], [925, 440, 0.6], [963, 443, 0.7], [1011, 447, 0.9], [1085, 452, 1.1], [1212, 460, 1.3]];
  const img = (name, cls, w, h, more) => `<img class="${cls}" src="${ART}${name}.webp" alt="" draggable="false" style="width:${w}px;height:${h}px"${more || ''}>`;
  function scene() {
    const pan = (s) => `<div class="mva-pan" data-pan="${s}">${img('plateau', '', PAN.w, PAN.h)}${img(s < 0 ? 'coeur' : 'plume', 'mva-soul', s < 0 ? 115 : 118, s < 0 ? 143 : 200)}</div>`;
    return `<div class="mva-hall"><img src="${ART}salle.webp" alt="" draggable="false">${LAMPS.map(([x, y, k], i) => `<i style="left:${x}px;top:${y}px;--k:${k};--d:${(i * 0.37 % 1.7).toFixed(2)}s"></i><u style="left:${x}px;top:${y}px;--k:${k};--d:${(i * 1.3 % 6).toFixed(2)}s"></u>`).join('')}</div>`
      + `<div class="mva-stage"><i class="mva-shade" style="left:300px;top:1000px;width:400px"></i><i class="mva-shade is-soft" data-shade="-1"></i><i class="mva-shade is-soft" data-shade="1"></i>${img('pied', 'mva-post', 213, 738)}`
      + `<div class="mva-beam">${img('babouin', 'mva-thot', 128, 194)}${img('fleau', 'mva-bar', 878, 96)}${img('aiguille', 'mva-needle', 32, 188)}</div><div class="mva-plumb"><i></i>${img('plomb', '', 48, 101)}</div>${pan(-1)}${pan(1)}`
      + '<svg class="mva-ties" viewBox="0 0 400 220" width="400" height="220" aria-hidden="true"><g fill="none" stroke-linecap="round"><path d="M20 14Q92 96 176 176M380 14Q308 96 224 176M172 172h56M172 180h56M172 188h56" stroke="#3A2415" stroke-width="11"/><path d="M20 14Q92 96 176 176M380 14Q308 96 224 176M172 172h56M172 180h56M172 188h56" stroke="#D9B878" stroke-width="6"/><path d="M20 14Q92 96 176 176M380 14Q308 96 224 176" stroke="#8A6233" stroke-width="6" stroke-dasharray="2 9"/></g></svg>'
      + `<div class="mva-kit"></div></div>`;
  }
  const page = () => `<div class="mtp is-verites is-ready" data-at="cour">${scene()}<div class="mtp-spots"></div><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('La salle des Deux Vérités'))}</h1></header><section class="mtp-panel"></section></div>`;
  function painted(stage) {
    pageEl = stage.querySelector('.mtp'); const q = (s) => pageEl.querySelector(s);
    els = { hall: q('.mva-hall'), stage: q('.mva-stage'), beam: q('.mva-beam'), plumb: q('.mva-plumb'), kit: q('.mva-kit'), ties: q('.mva-ties'), pans: { '-1': q('[data-pan="-1"]'), 1: q('[data-pan="1"]') }, shades: { '-1': q('[data-shade="-1"]'), 1: q('[data-shade="1"]') }, pieces: [], chests: [] }; view = null; dress(); render();
  }
  /* The pieces of the puzzle, and the chests for the false pebble. In units of the stage. */
  const FLOOR = [14, 806], CELL = [92, 78], STONE = [88, 62], DUCKS = { 1: [84, 60], 3: [116, 83], 9: [156, 112] }, WAX = [140, 107], CHEST = { w: 172, h: 83, y: 930 };
  const chestsOf = () => (!L || L.R.kind !== 'caillou' ? [] : L.R.both ? [[1, 614], [-1, 806]] : [[1, 710]]);
  function dress() {
    chosen = -1; if (!els) return; els.kit.innerHTML = ''; els.pieces = []; els.chests = []; if (!L) return; const stones = L.R.kind === 'caillou';
    for (const [k, x] of chestsOf()) { const e = document.createElement('div'), name = k < 0 ? tr('Trop léger') : tr('Trop lourd'); e.className = 'mva-chest'; e.dataset.chest = k; e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', name); e.innerHTML = img('coffret', '', CHEST.w, CHEST.h) + `<b>${esc(name)}</b>`; e.style.cssText = `left:${x}px;top:${CHEST.y}px`; els.kit.appendChild(e); els.chests.push(e); }
    L.weights.forEach((w, i) => { const [pic, s] = stones ? ['caillou', STONE] : i ? ['canard', DUCKS[w]] : ['cire', WAX], e = document.createElement('div'); e.className = 'mva-piece' + (stones ? '' : ' is-big'); e.dataset.grab = i; e.tabIndex = 0; e.setAttribute('role', 'button');
      e.setAttribute('aria-label', stones ? fill(tr('Caillou {0}'), i + 1) : i ? fill(tr('Canard de {0}'), w) : tr('Pain de cire')); e.style.width = s[0] + 'px'; e.style.height = s[1] + 'px'; e.innerHTML = img(pic, '', s[0], s[1]) + `<b>${stones ? i + 1 : i ? w : '?'}</b>`; els.kit.appendChild(e); els.pieces.push({ e: e, w: s[0], h: s[1], p: null }); });
  }

  /* --- Where things are --- */
  const still = window.matchMedia('(prefers-reduced-motion: reduce)'), calm = () => still.matches;
  const tilt = () => (L ? L.tilt : calm() ? 0 : Math.sin(t * 0.7) * 0.7);
  /* The top left corner of a pan. */
  const panAt = (s) => { const a = -tilt() * RAD, x = s * ARM, c = Math.cos(a), n = Math.sin(a); return [PIVOT[0] + x * c - HANG * n - PAN.ring, PIVOT[1] + x * n + HANG * c - 4]; };
  /* Where piece i lies: on the floor, in a chest, or on a pan, in heaps of three. */
  function restAt(i) {
    const P = els.pieces[i], s = L.at[i], stones = L.R.kind === 'caillou'; if (L.pick && L.pick[0] === i) { const x = chestsOf().find((q) => q[0] === L.pick[1])[1]; return [x + CHEST.w / 2 - P.w / 2, CHEST.y - P.h * 0.45]; }
    if (!s) return stones ? [FLOOR[0] + i % 4 * CELL[0], FLOOR[1] + Math.floor(i / 4) * CELL[1]] : [[20, 916], [178, 962], [262, 938], [620, 906]][i];
    const p = panAt(s), on = LESSON_RULES.balance.side(L, s), n = on.indexOf(i);
    if (!stones) { const wide = on.reduce((a, k) => a + els.pieces[k].w, 0), tight = Math.min(1, 236 / wide); let x = p[0] + PAN.w / 2 - wide * tight / 2; for (let k = 0; k < n; k++) x += els.pieces[on[k]].w * tight; return [x, p[1] + PAN.floor - P.h]; }
    const row = Math.floor(n / 3), many = Math.min(3, on.length - row * 3); return [p[0] + PAN.w / 2 + (n % 3 - (many - 1) / 2) * 70 - P.w / 2, p[1] + PAN.floor - P.h - row * 44];
  }
  const move = (e, x, y, more) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${more || ''}`; };
  function room() {   // the balance fills what the panel leaves ; the hall keeps its middle behind it
    if (view && view.W === window.innerWidth && view.H === window.innerHeight) return view; const W = window.innerWidth, H = window.innerHeight, p = pageEl.querySelector('.mtp-panel').getBoundingClientRect(), up = W / H <= 0.8, top = up ? 58 : 10;
    const w = up ? W : p.left, h = (up ? p.top : H) - top, k = Math.min(w / (BOX[0] + 20), h / (BOX[1] + 14)), x = w / 2 - BOX[0] / 2 * k, y = top + h - BOX[1] * k, far = Math.max(w / 2, W - w / 2) * 2 + 40, z = Math.max(far / 1360, ((up ? p.top + 40 : H) + 24) / 768);
    els.stage.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(4)})`; view = { W: W, H: H, x: x, y: y, k: k, hx: w / 2 - 680 * z, hy: (up ? p.top + 28 : H + 12) - 768 * z, z: z };
    const b = pageEl.querySelector('[data-spot="balance"]'); if (b) b.style.transform = `translate(-50%, -50%) translate(${(x + PIVOT[0] * k).toFixed(1)}px, ${(y + 640 * k).toFixed(1)}px)`; return view;
  }
  let look = [0, 0], eye = [0, 0];
  function place(dt) {
    const R = room(), a = tilt(); eye = eye.map((v, i) => v + (look[i] - v) * Math.min(1, dt * 3)); els.hall.style.transform = `translate(${(R.hx - eye[0] * 14).toFixed(1)}px, ${(R.hy - eye[1] * 6).toFixed(1)}px) scale(${R.z.toFixed(4)})`;
    els.beam.style.transform = `translate(${PIVOT[0]}px, ${PIVOT[1]}px) rotate(${(-a).toFixed(3)}deg)`; els.plumb.style.transform = `translate(${PIVOT[0]}px, ${PIVOT[1]}px) rotate(${(L ? Math.max(-3, Math.min(3, L.v * 0.05)) : 0).toFixed(2)}deg)`;
    for (const s of [-1, 1]) { const p = panAt(s); move(els.pans[s], p[0], p[1]); move(els.shades[s], p[0] + 40, 985); }
    els.ties.classList.toggle('is-on', !!L && L.R.kind === 'caillou' && !L.shown && Math.abs(L.tilt) < 0.6 && phase === 'play'); els.stage.classList.toggle('is-still', !!L && L.shown > 0);
    if (L) els.pieces.forEach((P, i) => {   // what is let go slides to its place ; what lies on a pan follows it
      const held = hand && hand.i === i, to = held ? [hand.x - P.w / 2, hand.y - P.h / 2] : restAt(i), stuck = P.p && P.on === L.at[i] && P.near, k = held || !P.p || stuck || calm() ? 1 : 1 - Math.exp(-dt * 16); P.p = P.p ? P.p.map((v, j) => v + (to[j] - v) * k) : to; P.near = !held && Math.hypot(P.p[0] - to[0], P.p[1] - to[1]) < 2; P.on = L.at[i];
      move(P.e, P.p[0], P.p[1], held ? ' scale(1.12)' : ''); P.e.classList.toggle('is-held', !!held); P.e.classList.toggle('is-chosen', chosen === i); P.e.classList.toggle('is-false', !!L.lost && L.lost[0] === i || L.right && !!L.pick && L.pick[0] === i || !!L.demo && L.demo.fake[0] === i); P.e.classList.toggle('is-clear', !!L.demo && !L.may.some((m) => m[0] === i)); P.e.style.zIndex = held ? 9 : L.at[i] ? 1 : 2;
    }); for (const e of els.chests) e.classList.toggle('is-over', !!hand && over(hand.x, hand.y) === e.dataset.chest * 1);
  }

  /* --- The hand of the player: a piece is dragged to a pan, to a chest, or back to the floor ; or it is touched, then the place where it goes. A touch never chooses a side for the player: it would look like a hint --- */
  const unit = (e) => { const R = room(); return [(e.clientX - R.x) / R.k, (e.clientY - R.y) / R.k]; }; let last = -1;   // last: the piece touched last, for the keyboard
  const moved = () => { heard = L.word ? L.word.n : 0; };
  const over = (x, y) => { const c = y > CHEST.y - 70 && chestsOf().find((q) => x > q[1] - 8 && x < q[1] + CHEST.w + 8); return c ? c[0] : 0; };
  /* The piece under a finger: the closest one, and a little around it. */
  function under(e) { if (e.target.closest('.mtp-panel, .mfm-head')) return -1; const p = unit(e), l = els.pieces.map((P, i) => [Math.hypot((p[0] - P.p[0] - P.w / 2) / P.w, (p[1] - P.p[1] - P.h / 2) / P.h), i]).sort((a, b) => a[0] - b[0])[0]; return l && l[0] < 0.72 ? l[1] : -1; }
  const put = (i, to) => { last = i; chosen = -1; if (actLesson(L, 'put', i + ',' + to) && (L.right || (moved(), true))) Sound.quest(L.right ? 'give' : to ? 'plant' : 'open'); render(); }, pick = (i, k) => { chosen = -1; if (i >= 0 && actLesson(L, 'pick', i + ',' + k)) Sound.quest('plant'); render(); };
  const sideAt = (x, y) => (y > 790 || Math.abs(x - PIVOT[0]) < 80 ? 0 : x < PIVOT[0] ? -1 : 1), placed = (i) => !!L.at[i] || !!L.pick && L.pick[0] === i;
  /* Piece i is touched: on a pan or in a chest, it comes back to the floor ; on the floor, it waits for a place. If another one waits, a full pan is a place too. */
  const touch = (i) => { if (chosen >= 0 && chosen !== i && L.at[i]) put(chosen, L.at[i]); else if (placed(i)) put(i, 0); else { chosen = chosen === i ? -1 : i; Sound.quest('open'); } };
  const send = (p) => { const k = over(p[0], p[1]), s = sideAt(p[0], p[1]); if (k) pick(chosen, k); else if (s) put(chosen, s); else chosen = -1; };
  window.addEventListener('pointerdown', (e) => {
    if (hand || e.button > 0 || !playing() || !els || !e.target.closest) return; const i = under(e); if (i < 0) { if (chosen >= 0 && !e.target.closest('.mtp-panel, .mfm-head')) send(unit(e)); return; } e.preventDefault(); const p = unit(e); hand = { id: e.pointerId, i: i, x0: p[0], y0: p[1], x: p[0], y: p[1], far: 0 }; last = i;
  });
  window.addEventListener('pointermove', (e) => {
    if (typeof MFUI === 'undefined' || MFUI.mode !== 'verites') return; if (e.pointerType === 'mouse') look = [e.clientX / window.innerWidth * 2 - 1, e.clientY / window.innerHeight * 2 - 1];
    if (!hand || hand.id !== e.pointerId) return; const p = unit(e); hand.x = p[0]; hand.y = p[1]; hand.far = Math.max(hand.far, Math.hypot(p[0] - hand.x0, p[1] - hand.y0));
  });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => {
    if (!hand || hand.id !== e.pointerId) return; const h = hand; hand = null; if (!playing() || n === 'pointercancel') return; if (h.far < 12) return touch(h.i);
    const k = over(h.x, h.y); if (k) pick(h.i, k); else put(h.i, sideAt(h.x, h.y));
  });
  /* On a keyboard: Enter does as a touch, the arrows choose the side ; Enter on a chest puts there the last piece chosen. */
  window.addEventListener('keydown', (e) => {
    if (!playing() || !els || !e.target.closest) return; const g = e.target.closest('[data-grab]'), c = e.target.closest('[data-chest]'), go = e.key === 'Enter' || e.key === ' ', to = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 0 }[e.key];
    if (g && go) { last = +g.dataset.grab; touch(last); } else if (g && to !== undefined) put(+g.dataset.grab, to); else if (c && go) pick(last, +c.dataset.chest); else return; e.preventDefault();
  });

  function act(cmd) {
    const [name, id] = cmd.split(':');
    if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { begin(); Sound.select(); } else if (name === 'court') { court(); dress(); Sound.select(); } else if (name === 'quick') quick();
    else if (phase === 'play' && L) { const r = actLesson(L, name, id); if (r === 'right') Sound.quest('give'); else if (['lost', 'same', 'empty', 'uneven'].includes(r)) Sound.error(); else if (r === 'falls' || r === 'level') Sound.quest('water'); else if (r === 'put') Sound.quest('open'); else if (r === 'letter') { truth = false; L.since = L.word.n; Sound.quest('give'); } else if (r === 'alone') { truth = false; Sound.select(); } else if (r === 'on') Sound.select(); else if (['next', 'again', 'show'].includes(r)) { truth = false; if (L.done) finish(); else { hand = null; L.since = L.word ? L.word.n : 0; last = -1; dress(); Sound.select(); } } }
    render();
  }
  function back() { Sound.select(); if (at) { court(); dress(); render(); } else MFUI.mode = 'defis'; }
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = els = null; court(); } return; }
    if (!was) { was = true; court(); if (pageEl) { dress(); render(); } } if (!pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt; if (hand && !playing()) hand = null;
    if (L && phase === 'play') { const n = L.nag, m = L.demo && L.demo.n + (L.demo.end ? 9 : 0); stepLesson(L, dt); if (L.demo && L.demo.n + (L.demo.end ? 9 : 0) !== m) Sound.quest(L.demo.end ? 'give' : 'water'); if (L.nag !== n) { Sound.quest('open'); truth = LESSON_RULES[at].granted(L); if (truth) { MFQuests.learn(QUEST, at); Sound.quest('won'); } } } if (sig() !== shown) render(); place(dt);
  }
  return { page: page, painted: painted, act: act, back: back, draw: draw, NAME: NAME, BRINGS: BRINGS, state: () => ({ at: at, phase: phase, L: L, won: won() }) };
})();
