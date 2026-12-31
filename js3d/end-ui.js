/* =====================================================================
 * Myths Fight 3D — end-ui.js
 * Every end of a game (docs/07 « Fin de partie »): Arena, online duel, several roads, trial of a god, introduction, stake lost while away.
 * One shape for all of them: the two cards on the left (the winner stands, the loser has fallen), and on the right the verdict,
 * one sheet, the buttons. On the sheet: the figures of the fight, then one line per thing won, all of the same shape (see `row`).
 * Shown by js/menu-ui.js (screens 'fin', 'epilogue', 'vol'). Look: assets/ui/menus/end.css.
 * ===================================================================== */
const EndUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), K = () => MFMenu.kit, number = (n) => n.toLocaleString(MFI18N.getLang());
  const NUMERALS = ['–', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  /* The note of the mythologist (js3d/archives.js) for the trials whose quest has no lesson: once the god is beaten with its help. Sources: docs/20. */
  const SHEET = {
    rame: () => tr('Dans l\'Odyssée, le devin Tirésias annonce à Ulysse un dernier voyage : marcher, une rame sur l\'épaule, jusqu\'à des gens qui ne connaissent pas la mer. Quand un passant prendra la rame pour une pelle à grain, Ulysse la plantera en terre et offrira un sacrifice à Poséidon. Homère ne raconte pas ce voyage.'),
  };
  Archives.keep('olympe', SHEET);
  const noted = (T, won) => { const id = Object.keys(SHEET).find((k) => QUESTS[k].trial === T.def.id); return won && id && MFQuests.count(id) ? `<div class="mfe-note" tabindex="0">${Archives.sheet(T.sky, id, SHEET[id]())}</div>` : ''; };
  let told = null;   // the game whose sheet has been unrolled: drawn again (answer of the opponent, back from the loot), it is there at once

  /* One line of the sheet: { icon (painted icon) or level (number in a laurel), title, note, more: [stronger notes], value, bar: { from, to } in %, faces: [pictures], backs: number of cards, look: 'is-gold' | 'is-quiet', status } */
  function row(r, i) {
    return `<li class="mfe-row ${r.look || ''}" style="--i:${i}"${r.status ? ' role="status"' : ''}>${r.level ? `<span class="mfe-level" aria-hidden="true">${AccountUI.laurel}<b${r.level > 99 ? ' class="is-long"' : ''}>${r.level}</b></span>` : paintIcon(r.icon)}`
      + `<div>${r.title ? `<b>${esc(r.title)}</b>` : ''}${r.bar ? `<i class="mfe-bar" aria-hidden="true"><b style="--from:${r.bar.from}%;width:${r.bar.to}%"></b></i>` : ''}${r.note ? `<small>${esc(r.note)}</small>` : ''}${(r.more || []).map((t) => `<em>${esc(t)}</em>`).join('')}</div>`
      + (r.backs ? `<span class="mfe-backs" aria-hidden="true">${Array.from({ length: r.backs }, (_, k) => `<img src="assets/ui/menus/card-dos.jpg" alt="" style="--k:${k - (r.backs - 1) / 2}" draggable="false">`).join('')}</span>` : '')
      + (r.faces && r.faces.length ? `<span class="mfe-faces" aria-hidden="true">${r.faces.slice(0, 6).map((f) => `<i><img src="${f}" alt="" draggable="false"></i>`).join('')}</span>` : '') + (r.value ? `<strong>${esc(r.value)}</strong>` : '') + '</li>';
  }
  const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const time = (t) => ['time', clock(t), tr('Durée')];
  const fight = (w, p) => [time(w.t), ['kills', number(p.tally.kills), tr('Créatures vaincues')], ['tower', number(p.tally.towers), tr('Tours bâties')], ['evolve', NUMERALS[p.tally.rank] || '–', tr('Plus haut rang')]];
  /* s: { title, side, facts: [[icon, number, name]], rows, lost: HTML of the cards taken } */
  function sheet(s) {
    const rows = s.rows.filter(Boolean); if (!s.facts && !rows.length && !s.lost) return '';
    return `<section class="mfm-panel mfe-sheet" tabindex="0">${s.title ? `<h2>${esc(s.title)}${s.side ? `<small>${esc(s.side)}</small>` : ''}</h2>` : ''}`
      + (s.facts ? `<dl class="mfe-facts">${s.facts.map(([icon, n, name]) => `<div>${paintIcon(icon)}<dd>${esc(n)}</dd><dt>${esc(name)}</dt></div>`).join('')}</dl>` : '') + (s.lost || '') + (rows.length ? `<ul class="mfe-rows">${rows.map(row).join('')}</ul>` : '') + '</section>';
  }
  const button = (act, label, main, icon, id) => `<button type="button" class="${main ? 'mfm-play' : 'mfm-second'}" data-act="${act}"${id === undefined ? '' : ` data-id="${id}"`}>${icon ? paintIcon(icon) : ''}${esc(label)}</button>`;
  const home = () => button('quit', tr('Menu principal'), false, 'home');
  const verdict = (won, title, line, cls) => `<header class="mfe-head">${paintIcon(won ? 'victory' : 'defeat', 'mfe-sign')}<div><h1${title.length > 12 ? ' class="is-long"' : ''}>${esc(title)}</h1>${line ? `<p${cls ? ` class="${cls}"` : ''}>${esc(line)}</p>` : ''}</div></header>`;
  const stands = (pic, name, under) => `<div class="mfm-card is-winner"><span class="mfm-pic">${pic}</span><b>${esc(name)}</b><small>${esc(under)}</small></div>`;
  const fallen = (sky) => `<div class="mfm-card is-fallen">${K().img(K().PORTRAIT[sky] || 'card-dos.jpg')}</div>`;
  /* p: { sky, won, cards, head, sheet, acts, tall (many buttons: the main one has its own row), of (what the page tells: a new one unrolls), cls } */
  function page(p) {
    const still = told === p.of; told = p.of;
    return `<div class="mfm-bg">${K().img(K().SKY_ART[p.sky] || 'bg-codex.jpg')}</div><div class="mfm-fade"></div><i class="mfe-shade"></i><div class="mfm-page mfe ${p.won ? 'is-won' : 'is-lost'}${still ? ' is-told' : ''} ${p.cls || ''}">`
      + (p.cards ? `<div class="mfe-cards" aria-hidden="true">${p.cards}</div>` : '') + `<main>${p.head}${p.sheet}<div class="mfe-acts${p.tall ? ' is-tall' : ''}">${p.acts}</div></main>${p.aside || ''}</div>`;
  }

  /* --- What was won, one line each --- */
  /* gift: of a first victory (MFCollection.firstWin), already counted in `won` */
  const embers = (won, x, gift, ai) => { const n = (won || 0) + (x && x.embers || 0); return n ? { icon: 'ember', title: tr('Braises'), note: [gift ? fill(tr("dont {0} pour avoir vaincu l'IA {1}"), number(gift.embers), ai.nom) : '', x && x.embers ? fill(tr('dont {0} pour le nouveau niveau'), number(x.embers)) : ''].filter(Boolean).join(MFI18N.comma()), value: '+' + number(n) } : null; };
  const unlocked = (g) => (!g ? null : g.mode === 'niveau' ? { icon: AI_LEVEL_ICONS[g.level], look: 'is-gold', title: fill(tr("L'IA {0} est débloquée !"), AI_LEVELS[g.level].nom) }
    : g.opened ? { icon: 'arena', look: 'is-gold', title: g.mode === 'editeur' ? tr('Éditeur de cartes gagné ! Il arrivera plus tard.') : tr('Bac à sable débloqué !') }
      : { icon: 'arena', title: fill(g.mode === 'editeur' ? tr('Éditeur de cartes : {0} sur {1} victoires') : tr('Bac à sable : {0} sur {1} victoires'), g.wins, g.goal), bar: { from: Math.max(0, g.wins - 1) / g.goal * 100, to: g.wins / g.goal * 100 } });
  const quest = (w) => { const l = Trials3D.questLine(w); return l ? { icon: 'quest', look: w.quest.length ? 'is-gold' : 'is-quiet', title: l } : null; };   // docs/20
  const idle = (w) => (w.tryout ? tr('Partie d’essai, avec vos réglages : elle ne compte pas.') : w.debugged ? tr('Partie jouée avec les outils Debug : elle ne compte pas.') : w.voided ? fill(tr('Partie abandonnée avant {0} minutes : elle ne compte pas.'), LOTS.lossAfter / 60) : '');
  const settling = (won) => (won ? tr("L'adversaire termine le combat sur son écran. Vos cartes à piocher arrivent dans quelques secondes.") : tr("L'adversaire termine le combat sur son écran. Le sort de votre mise arrive dans quelques secondes."));
  /* Cards an opponent takes (docs/17 « Mise »). */
  const taken = (keys, sky) => `<div class="mfe-taken"><p><b>${esc(keys.length > 1 ? fill(tr('Votre adversaire vous prend {0} cartes.'), keys.length) : tr('Votre adversaire vous prend 1 carte.'))}</b>${MFDecks.lines(sky) ? '' : ' ' + esc(tr('Votre deck est incomplet : complétez-le pour le rejouer.'))}</p>${MFDeckUI.lost(keys)}</div>`;

  /* --- The screens --- */
  function arena(w, me) {
    const won = w.winner === me.side, foe = w.players[me.side === 'left' ? 'right' : 'left'], name = (id) => FACTIONS[id].nom, net = w.duel ? Duel.view() : null, room = net && net.room, there = room && room.peer && room.peer.on;
    const c = w.spoils || {}, loot = w.spoils && MFCollection.loot(), n = loot ? loot.n - loot.got.length : 0, lost = w.lost && w.lost.length ? w.lost : null, seen = lost && Duel.watch(), level = AI_LEVELS[foe.aiLevel], sky = won ? me.faction : foe.faction;
    const rows = [
      seen ? { icon: 'toCards', status: true, title: lost.length > 1 ? fill(tr('Votre adversaire va piocher {0} cartes dans votre deck. Vous verrez son choix en direct.'), lost.length) : tr('Votre adversaire va piocher 1 carte dans votre deck. Vous verrez son choix en direct.') } : null,
      net && Duel.settling() ? { icon: 'time', status: true, title: settling(won) } : null,
      n ? { icon: 'toCards', look: 'is-gold', title: n > 1 ? fill(tr('Butin : {0} cartes du deck adverse'), n) : tr('Butin : 1 carte du deck adverse'), note: ['', tr('Votre Sanctuaire est intact.'), tr("L'ennemi n'a jamais atteint vos terres.")][c.tier || 0], backs: n } : null,
      c.conquest && c.conquest.opened ? { icon: 'gate', look: 'is-gold', title: fill(tr("Peuple débloqué : {0}. Vous l'avez vaincu {1} fois contre l'IA {2}."), name(foe.faction), c.conquest.of, level.nom) } : null,
      c.first ? { icon: 'toCards', look: 'is-gold', title: fill(tr("IA {0} vaincue : un lot par lignée offert !"), level.nom), note: fill(tr('{0} cartes d\'une lignée de votre choix ({1}), chez la Cartomancienne.'), LOTS.cards, name(c.first.sky)) } : null,
      w.progress && (w.progress.mode === 'niveau' || w.progress.opened) ? unlocked(w.progress) : null, quest(w), ProfileUI.gain(w.xp), embers(c.embers, w.xp, c.first, level), ...LineageUI.gained(w), w.progress && w.progress.mode !== 'niveau' && !w.progress.opened ? unlocked(w.progress) : null,
      c.shut ? { icon: 'padlock', look: 'is-quiet', note: fill(tr('Aucune carte à piocher : vous n\'avez pas encore débloqué ce peuple ({0}).'), name(c.shut)) + ' ' + K().conquest(c.shut) } : null,
      c.weaned ? { icon: 'toCards', look: 'is-quiet', note: fill(tr("Aucune carte à piocher : l'IA {0} n'en laisse prendre que tant que vous n'avez débloqué qu'un peuple. Affrontez l'IA {1}."), level.nom, AI_LEVELS[AI_LEVEL_IDS[AI_LEVEL_IDS.indexOf(foe.aiLevel) + 1]].nom) } : null,
      idle(w) ? { icon: 'time', look: 'is-quiet', note: idle(w) } : null];
    const again = room && room.stake && there && room.peer.stake;
    const acts = w.tryout ? button('bench', tr('Revenir au Rééquilibrage'), true) + button('restart', tr('Rejouer'), false, 'duel') + home() : (n ? button('loot', n > 1 ? fill(tr('Piocher {0} cartes'), n) : tr('Piocher 1 carte'), true, 'toCards') : '')
      + (seen ? button('watched', tr('Voir les cartes tout de suite'), true) : net ? (there && net.ended ? button('duel-again', room.ok ? tr('Attente de la réponse…') : room.peer.ok ? tr('Accepter la revanche') : again ? tr('Revanche, cartes en jeu') : tr('Revanche'), !n, 'duel') + button('duel-room', tr('Changer de peuple')) : '') : button('restart', won ? tr('Rejouer') : tr('Revanche'), !n, 'duel'))
      + (c.embers && !n ? button('spoils', tr('Cartomancienne'), false, 'ember') : '') + home();
    return page({ of: w, sky: sky, won: won, cards: fallen(won ? foe.faction : me.faction) + stands(K().img(K().PORTRAIT[sky] || 'card-dos.jpg'), name(sky), tr('règne sur cet âge')),
      head: verdict(won, won ? tr('Victoire !') : tr('Défaite'), w.forfeit ? tr("L'adversaire a quitté le duel.") : won ? tr('Le Sanctuaire ennemi est tombé.') : w.gaveUp ? tr('Vous avez abandonné la partie.') : tr('Votre Sanctuaire est tombé.')),
      sheet: sheet({ title: fill(tr('{0} contre {1}'), name(me.faction), name(foe.faction)), side: net ? tr('En ligne') : w.sandbox ? tr('Bac à sable') : level ? fill(tr('IA {0}'), level.nom) : '', facts: fight(w, me), rows: rows, lost: lost && !seen ? taken(lost, me.faction) : '' }), acts: acts, tall: !!net && there && net.ended && !seen });
  }
  /* A trial of the gods (docs/20). Won: the power itself comes on the next page (reward). */
  function trial(w, me) {
    const T = w.trial, pw = FACTIONS[T.sky].powers[T.def.power], won = w.winner === me.side, note = noted(T, won), god = Trials3D.godOf(T.def.id), all = MFCollection.gods();
    const line = won ? fill(tr('{0} reconnaît votre valeur.'), god) : T.fallen ? (T.def.feat ? Feats3D.lost() : Pails3D.lost()) : tr('Votre Sanctuaire est tombé.');
    const rows = [won && T.first && MFProgress.ended() && all.won === all.all ? { icon: 'gate', look: 'is-gold', title: tr('Tous les dieux sont vaincus ! Les fiches complètes des créatures et des pouvoirs vous sont ouvertes.') } : null, T.relived ? { icon: 'quest', look: 'is-gold', title: tr('Vous avez revécu ce défi jusqu\'au bout.') } : null, quest(w), ProfileUI.gain(w.xp), embers(0, w.xp), ...LineageUI.gained(w),
      won ? null : w.watched ? { icon: 'fog', look: 'is-watched', title: tr("Quelqu'un a suivi le combat.") } : { icon: 'lesson', look: 'is-quiet', note: tr("Rien n'est perdu : une épreuve se rejoue autant de fois que vous voulez.") }];
    return page({ of: w, sky: T.sky, won: won, cls: note ? 'is-noted' : 'is-alone', aside: note, cards: note ? '' : stands(K().img('../cards/pouvoir-' + pw.id + '.jpg'), god, pw.nom), head: verdict(won, won ? tr('Épreuve gagnée') : tr('Épreuve perdue'), line),
      sheet: sheet({ facts: [time(T.t), ...fight(w, me).slice(1, 3).filter(([, n]) => n !== '0')], rows: rows }),
      acts: won || w.watched ? button('mode', won && T.first ? tr('Recevoir son pouvoir') : tr('Continuer'), true, '', 'defi') : button('restart', tr('Recommencer'), true, 'duel') + button('mode', tr('Défi des dieux'), false, 'powers', 'defi') });
  }
  /* Several roads (js/war.js): no stake, no loot. */
  function roads(w) {
    const v = WarUI.verdict(), net = Duel.view(), r = net && net.room, cut = v.recap.indexOf(' : ');
    return page({ of: w, sky: v.best, won: v.won, cards: fallen(v.fallen) + stands(K().img(K().PORTRAIT[v.best] || 'card-dos.jpg'), FACTIONS[v.best].nom, tr('règne sur cet âge')), head: verdict(v.won, v.won ? tr('Victoire !') : tr('Défaite'), v.line),
      sheet: sheet({ title: cut > 0 ? v.recap.slice(cut + 3) : v.recap, side: cut > 0 ? v.recap.slice(0, cut) : '', facts: [time(w.t)], rows: [ProfileUI.gain(w.xp), embers(0, w.xp), ...LineageUI.gained(w)] }),
      tall: !!r && net.ended, acts: (r && net.ended ? button('duel-again', r.ok ? tr('Attente de la réponse…') : tr('Revanche'), true, 'duel') + button('duel-room', tr('Changer de peuple')) : '') + home() });
  }
  /* A match one only looked at (docs/06 « Regarder une partie »): who won, and nothing gained. */
  function watched(w) {
    const v = w.war ? WarUI.verdict() : null, side = w.winner, best = v ? v.best : w.players[side].faction, name = (id) => FACTIONS[id].nom, cut = v ? v.recap.indexOf(' : ') : -1;
    return page({ of: w, sky: best, won: true, cards: fallen(v ? v.fallen : w.players[side === 'left' ? 'right' : 'left'].faction) + stands(K().img(K().PORTRAIT[best] || 'card-dos.jpg'), name(best), tr('règne sur cet âge')),
      head: verdict(true, tr('Partie terminée'), fill(tr('Vainqueur : {0}'), v ? v.names : (side === 'left' ? tr('Joueur 1') : tr('Joueur 2')) + ', ' + name(best)) + (w.forfeit ? '. ' + tr('Son adversaire a quitté la partie.') : '')),
      sheet: sheet({ title: v ? v.recap.slice(cut > 0 ? cut + 3 : 0) : fill(tr('{0} contre {1}'), name(w.players.left.faction), name(w.players.right.faction)), side: cut > 0 ? v.recap.slice(0, cut) : tr('En ligne'), facts: [time(w.t)],
        rows: [Duel.view().room ? { icon: 'time', look: 'is-quiet', status: true, note: tr('S’ils rejouent, la partie suivante s’affichera ici.') } : null] }), acts: button('quit', tr('Menu principal'), true, 'home') });
  }
  /* The introduction: what it opened, and what the game still lacks. One way out, the menu, where the new mode and the decks appear: the player sees where they are before the first duel. */
  function epilogue(w, codex) {
    const missing = [
      [tr('Arbres de compétences'), tr("Chaque lignée a le sien. Ses compétences n'ont pas encore leurs propres gestes.")],
      [tr('Attaques et pouvoirs des créatures'), tr("Beaucoup de créatures n'ont pas encore leur façon de combattre ni leurs pouvoirs.")],
      [tr('Éditeur de cartes'), tr('Sa carte reste face cachée dans le menu.')]];
    return page({ of: w, sky: 'olympe', won: true, cls: 'is-epilogue', head: verdict(true, tr('Victoire !'), tr('La Grande Pyramide est tombée.')),
      sheet: sheet({ rows: [{ icon: 'lesson', note: tr("Vous connaissez maintenant l'essentiel : bâtir, évoluer, foudroyer, et percer jusqu'au Sanctuaire.") }, w.progress && w.progress.opened ? { icon: 'inDeck', look: 'is-gold', title: tr('« Decks » vous attend au menu.') } : null, ProfileUI.gain(w.xp), embers(0, w.xp),
        { icon: 'arena', look: 'is-quiet', note: fill(tr("Gagnez {0} parties contre l'IA {1} pour ouvrir le Bac à sable. Votre progression est gardée dans ce navigateur."), MFProgress.HARD_WINS, AI_LEVELS[MFProgress.HARD_LEVEL].nom) }] }),
      acts: button('quit', codex ? tr('Retour au Codex') : tr('Retour au menu'), true, codex ? 'book' : 'home'),
      aside: `<section class="mfm-panel mfe-missing"><h2>${esc(tr('Un jeu en cours de développement'))}</h2><p>${esc(tr("Vous venez de jouer une version de travail. Il lui manque encore des parties importantes :"))}</p><dl>${missing.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section>` });
  }
  /* Cards lost in an online duel the player left before its result: the same cards as on the end screen, kept until they have been seen (docs/17 « Mise »). */
  function robbed() {
    const l = MFCollection.loss();
    return page({ of: l, sky: l.sky, won: false, cls: 'is-alone', cards: fallen(l.sky), head: verdict(false, tr('Mise perdue'), l.here ? tr('Vous avez perdu votre duel en ligne.') : tr("Votre duel en ligne s'est terminé sans vous, par une défaite.")),
      sheet: sheet({ rows: [], lost: taken(l.keys, l.sky) }), acts: button('loss', tr('Continuer'), true, '', '') + (MFDecks.lines(l.sky) ? '' : button('loss', tr('Voir mes decks'), false, 'inDeck', l.sky)) });
  }
  return { over: (w, me) => (w.war ? roads(w) : w.trial ? trial(w, me) : arena(w, me)), watched: watched, epilogue: epilogue, robbed: robbed };
})();
