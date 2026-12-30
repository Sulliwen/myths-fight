/* =====================================================================
 * Myths Fight 3D — feats3d.js
 * The challenges of Zeus and Eris, then of Khemet, Asgard and Svarga (docs/20) on the screen: the line of each one, top left, with its buttons ; the taps that aim something at the road ;
 * and what stands in the scene (the altar of Ra, the jars of Sekhmet, the hill of Govardhan…), drawn with the shapes of js3d/powers3d.js.
 * Rules: js/feats.js ; numbers: FEATS (js/data.js) ; the words of the gods: js3d/trials-ui.js.
 * ===================================================================== */
const Feats3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), sec = (n) => Math.max(0, Math.ceil(n)), clock = (s) => { const n = sec(s); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
  const F = () => (MFUI.mode === 'play' && world.feat && modelsReady() && !Trials3D.waits() ? world.feat : null), K = (F) => FEATS[F.kind], strike = () => world.trial.strike, seeks = () => world.trial.seeks || strike() <= 0;
  const send = (o, sound) => order(Object.assign({ k: 'feat' }, o), (r) => { if (r.ok) { if (sound) Sound.quest(sound); } else if (r.why) refuse(tr(r.why)); });
  const later = (now, then, t) => (seeks() ? now : fill(then, sec(t == null ? strike() : t)));

  /* --- Names --- */
  const OATH = {   // [the oath, in the words of the Book of the Dead ; how it stands]
    tour: [() => tr("Je n'ai pas bâti de tour"), () => ''], rang: [() => fill(tr("Je n'ai pas dépassé le rang {0}"), 'III'), (p) => fill(tr('rang {0}'), ['I', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][p.tally.rank] || 'I')],
    lignees: [() => fill(tr("Je n'ai pas réuni plus de {0} lignées"), FEATS.serments.lines), (p) => new Set(homes(p).map((b) => b.creatureId)).size + ' / ' + FEATS.serments.lines],
    demeures: [() => fill(tr("Je n'ai pas eu plus de {0} demeures"), FEATS.serments.homes), (p) => homes(p).length + ' / ' + FEATS.serments.homes],
    or: [() => fill(tr("Je n'ai pas gardé plus de {0} or"), FEATS.serments.gold), (p) => Math.floor(p.gold) + ' / ' + FEATS.serments.gold], achat: [() => tr("Je n'ai pas acheté de carte"), () => ''],
  };
  const homes = (p) => world.buildings.filter((b) => !b.dead && b.side === p.side && b.type === 'recruit');
  const FORM = { homme: () => tr('Homme'), buffle: () => tr('Buffle'), lion: () => tr('Lion'), elephant: () => tr('Éléphant') };
  const WEAPON = { trident: () => tr('Trident'), disque: () => tr('Disque'), lance: () => tr('Lance'), arc: () => tr('Arc'), foudre: () => tr('Foudre'), baton: () => tr('Bâton'), epee: () => tr('Épée'), hache: () => tr('Hache') };
  const BOND = ['Leyding', 'Dromi', 'Gleipnir'], DANCE = [() => tr('Création'), () => tr('Préservation'), () => tr('Destruction'), () => tr('Voile'), () => tr('Grâce')], HOUR = [() => tr('Jour'), () => tr('Crépuscule'), () => tr('Nuit'), () => tr('Aube')];
  const lineage = (c) => { const L = FACTIONS[world.trial.sky].lineages.find((l) => l.creatureId === c); return L ? BUILDING_DEFS[Object.keys(BUILDING_DEFS).find((id) => BUILDING_DEFS[id].creatureId === c)].lignee || creatureName(c, 1) : creatureName(c, 1); };
  const ASK = { first: () => tr('Lequel des miens est tombé le premier ?'), last: () => tr('Lequel des miens vient de tomber ?'), fell: () => tr('Combien des miens sont tombés ?'), yours: () => tr('Lequel des vôtres vient de tomber ?'), rank: () => tr('De quel rang était le dernier des vôtres à tomber ?'), more: () => tr('Qui de nous deux a perdu le plus de créatures ?') };
  const option = (q, v) => (q.k === 'more' ? (v === 'left' ? tr('Vous') : tr('Moi')) : q.k === 'rank' ? fill(tr('Rang {0}'), ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][v]) : q.k === 'fell' ? String(v) : lineage(v));
  const PLACE = { riviere: () => tr('ni sur ma terre, ni sur la vôtre'), rive: () => tr("ni dans l'eau, ni loin d'elle") }, WHEN = { crepuscule: () => tr('ni de jour, ni de nuit'), nuit: () => tr('ni sous le soleil, ni quand il se lève ou se couche') };
  const HEARTH = { foyer: () => tr('Feu de la maison'), offrandes: () => tr('Feu des offrandes'), ancetres: () => tr('Feu des ancêtres') };
  const vow = (F) => fill(tr('« Nul ne le tuera, {0}, {1}. »'), PLACE[F.place](), WHEN[F.hour]());

  /* --- The offerings to Ra: name, and icon of each thing he may be given ; what the temple teaches of the others is said once it is laid --- */
  const GIFT = { dattes: () => tr('Dattes'), figues: () => tr('Figues'), raisin: () => tr('Raisin'), lotus: () => tr('Lotus bleu'), papyrus: () => tr('Papyrus en fleur'), miel: () => tr('Miel'), laitue: () => tr('Laitue'), poisson: () => tr('Poisson') };
  const SCENT = { resine: () => tr('Résine'), myrrhe: () => tr('Myrrhe'), kyphi: () => tr('Kyphi') }, SKYHOUR = [() => tr('Matin'), () => tr('Midi'), () => tr('Soir')];
  const beads = (pts, r, col) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`).join(''), censer = (col) => `<path d="M5 14h14c0 5-3 7-7 7s-7-2-7-7z" fill="#c98f3c"/><path d="M8 13a4 3 0 0 1 8 0z" fill="${col}"/><path d="M12 9c-3-2 3-4 0-7" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>`;
  const PIC = {
    wolf: '<path d="M2 13l6-3 3-7 3 4 7 3v7l-5 5-5-3-6-1-1-2 5-1z" fill="#6e6a66" stroke="#2a1018" stroke-width="1.500" stroke-linejoin="round"/><path d="M11 10l3-1-1 2z" fill="#e8a92c"/><path d="M5 15l1 2 1-2 1 2 1-2" fill="#fff7e6"/>', home: '<path d="M10 6L4 12l6 6M4 12h11a5 5 0 0 0 0-10" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>',
    dattes: '<path d="M12 2v7M12 5l-5 5M12 5l5 5" stroke="#8a6a35" stroke-width="1.6" fill="none"/>' + beads([[7, 12], [12, 11], [17, 12], [9, 17], [15, 17], [12, 20]], 2.8, '#a8501f'), figues: '<path d="M12 3c1 4 7 6 7 12a7 6 0 0 1-14 0c0-6 6-8 7-12z" fill="#6d3f78"/><path d="M9 11c-1 2-1 5 0 7" stroke="#b58ac0" stroke-width="1.4" fill="none"/>',
    raisin: '<path d="M12 2v5M12 4h5" stroke="#6f8a3a" stroke-width="1.8" fill="none"/>' + beads([[7, 9], [12, 9], [17, 9], [9.5, 13], [14.5, 13], [12, 17]], 2.9, '#5b2f7d'), lotus: '<path d="M12 21V13" stroke="#4f8a4a" stroke-width="2"/><path d="M12 14C5 14 3 9 3 6c4 0 6 2 6 4 0-3 1-6 3-8 2 2 3 5 3 8 0-2 2-4 6-4 0 3-2 8-9 8z" fill="#5f8fe0"/>',
    papyrus: '<path d="M12 22V10" stroke="#5d8a3c" stroke-width="2.2"/><path d="M12 12L3 5M12 12L7 2M12 12V1M12 12l5-10M12 12l9-7" stroke="#9cc45c" stroke-width="2" stroke-linecap="round"/>', miel: '<path d="M6 8h12l1 9c0 3-3 4-7 4s-7-1-7-4z" fill="#b5653a"/><path d="M7 8c0-3 10-3 10 0v3c-2 3-3 0-5 2s-4 0-5-2z" fill="#f0b02e"/>',
    laitue: '<path d="M12 22C6 18 4 10 8 4c1-2 7-2 8 0 4 6 2 14-4 18z" fill="#6fae4a"/><path d="M12 20V6M12 12l-3-3M12 12l3-3M12 16l-3-3M12 16l3-3" stroke="#cfe8a8" stroke-width="1.2" fill="none"/>', poisson: '<path d="M2 12c4-6 11-6 15 0l5-4v8l-5-4c-4 6-11 6-15 0z" fill="#8fb0bd"/><circle cx="6.5" cy="11" r="1.2" fill="#23343c"/>',
    butter: '<path d="M4 13h11c0 5-2.5 7-5.5 7S4 18 4 13z" fill="#c98f3c"/><path d="M5 13c1-3 8-3 9 0z" fill="#ffd25a"/><path d="M14 13l7-9" stroke="#8a5a2c" stroke-width="2.4" stroke-linecap="round"/>',
    ring: '<ellipse cx="12" cy="17" rx="9.5" ry="4" fill="none" stroke="#3a2b24" stroke-width="2.6" stroke-dasharray="4 2"/><path d="M12 3c1 4 5 5 5 9a5 5 0 0 1-10 0c0-3 3-4 5-9z" fill="#f0762e"/><path d="M12 9c0 2 2 2 2 4a2 2 0 0 1-4 0c0-1 1-2 2-4z" fill="#ffd98a"/>',
    feast: '<path d="M12 1c1 3 4 4 4 7a4 4 0 0 1-8 0c0-2 3-4 4-7z" fill="#f0762e"/><path d="M4 12h16c0 6-3 10-8 10S4 18 4 12z" fill="#b5653a"/><path d="M4 12c1 4 3 1 5 3s3-2 5 0 5 1 6-3z" fill="#ffd25a"/>',
    resine: censer('#f3d9a0'), myrrhe: censer('#c9502f'), kyphi: censer('#a779d8'), horn: '<path d="M3 5c3 9 8 14 18 14-1-3-4-5-7-6C10 12 8 8 7 3z" fill="#e3cfa0" stroke="#6b4a26" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 5l4-2M17.500 14.600l-1.600 4.100" stroke="#c98f3c" stroke-width="2.600" stroke-linecap="round"/>', grab: '<path d="M4 4h11v7H4z" fill="#7d8594" stroke="#3a3f4a" stroke-width="1.600" stroke-linejoin="round"/><path d="M11 11l7 9" stroke="#8a5a2c" stroke-width="3" stroke-linecap="round"/><path d="M12.500 16.500l5-3.500" stroke="#c98f3c" stroke-width="3.400" stroke-linecap="round"/>',
    go: '<path d="M5 12h13M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>', stay: '<path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  };
  const ERRAND = { home: () => tr('attend un plateau'), river: () => tr('va au fleuve'), bath: () => tr('se purifie'), altar: () => tr('pur, vers l\'autel'), return: () => tr('revient') };
  const READER = { home: () => tr('attend votre signal'), walk: () => tr('va vers les sphinx'), stuck: () => tr('ne sait pas lire cette stèle'), read: () => tr('lit la stèle'), ask: () => tr('attend votre réponse'), back: () => tr('recule'), blank: () => tr('attend votre réponse'), joke: () => tr('reçoit la crosse') }, P1 = (k) => Math.max(0, Math.min(1, k));
  const PUPIL = { home: () => tr('attend votre signal'), walk: () => tr('marche vers le feu'), back: () => tr('revient') }, WORK = { ring: () => tr('brûle l\'herbe tout autour'), feast: () => tr('verse tout son beurre') };
  /* Seconds before a fire that is given nothing goes out. */
  const starving = (f) => f.left / (f.ring ? 1 : FEATS.feux.wild), blaze = (i) => (world.feat.help >= 2 ? HEARTH[world.feat.fires[i].kind]() : '');
  function hearthState(f) {
    if (f.out) return f.ring ? tr('éteint') : fill(tr('se rallume dans {0} s'), sec(f.back));
    return f.kind === 'offrandes' ? fill(tr('beurre bu : {0} sur {1}'), Math.ceil(f.full), FEATS.feux.gorge) : fill(tr('à jeun, s\'éteint dans {0} s'), sec(starving(f)));
  }
  /* The basket, the incense, then the volunteer. */
  function hands(F) {
    const k = K(F), L = F.basket.map((g, i) => ({ id: 'gift' + i, label: fill(tr('Confier : {0}'), GIFT[g]()), icon: PIC[g], aim: true }));
    if (F.help >= 3 && F.who && ['home', 'river', 'bath'].includes(F.state)) for (const id of k.scents) L.push({ id: id, label: SCENT[id](), icon: PIC[id], run: { a: 'scent', id: id }, on: F.scent === id });
    if (F.who) L.push(F.state === 'home' ? { id: 'go', label: tr('Envoyer le volontaire'), icon: PIC.go, run: { a: 'go' }, off: !F.tray.length } : { id: 'stay', label: F.stay ? tr('Repartir') : tr('L\'arrêter là'), icon: F.stay ? PIC.go : PIC.stay, run: { a: 'stay' }, off: F.state === 'bath', on: F.stay }); return L;
  }
  const ray = () => (world.players.right.toggles[world.trial.def.power] ? fill(tr('son rayon brûle encore {0} s'), sec(strike())) : later(tr('rayon : prêt'), tr('rayon dans {0} s')));

  /* --- The line: [title, note, how far along (0 to 1), buttons] ; a button: { id, label, run | aim, off, on } --- */
  const SHIELD = '<circle cx="12" cy="12" r="9" fill="#d9a441" stroke="#7a4a1c" stroke-width="1.8"/><circle cx="12" cy="12" r="5.200" fill="none" stroke="#7a4a1c" stroke-width="1.300"/><circle cx="12" cy="12" r="1.800" fill="#7a4a1c"/>', FLASH = '<path d="M13.500 2L5 13.500h5.500L9 22l9.500-12.500h-6z" fill="currentColor"/>';
  const FLAG = '<path d="M6 22V3" stroke="#8a5a2c" stroke-width="2.4" stroke-linecap="round"/><path d="M7 4h13l-4 4.500 4 4.500H7z" fill="#c22a30"/>', NOFLAG = FLAG + '<path d="M3 3l18 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>';
  const APPLE = '<path d="M12 8c-3-2.500-9-1.500-9 4.500C3 18 7 22 9.500 22c1.200 0 1.500-.6 2.500-.6s1.300.6 2.500.6C17 22 21 18 21 12.500 21 6.500 15 5.500 12 8z" fill="#efb63e" stroke="#7a3f0c" stroke-width="1.400"/><path d="M12 8c0-3 1-4.500 2.500-6" fill="none" stroke="#6b4a26" stroke-width="2" stroke-linecap="round"/>', OLIVE = '<path d="M3 21C8 15 13 9 19 4" fill="none" stroke="#6b4a26" stroke-width="2" stroke-linecap="round"/><path d="M8 16C3 16.500 1.500 13 2 9.500c4 0 6.500 2.500 6 6.500zM10 14.500c-.5 5 3 7 7 6.500 0-4.500-3-7-7-6.500zM13 10C8 10 6.500 6.500 7.500 3c4 .5 6 3 5.500 7zM14.500 9.500c0 4 3 6 7 5.500 0-4-3-6-7-5.500zM19 4.500c-1-2 0-3.500 2.500-3.500.5 2.500-.5 4-2.500 3.500z" fill="#6f9a44" stroke="#3f5c26" stroke-width=".8"/>';
  const LINE = {
    pomme: (F) => {
      const k = K(F), R = FEAT_RULES.pomme, u = F.who, held = F.at === 'held', small = R.small(F), L = [{ id: 'flag', label: F.flag == null ? tr('Planter le drapeau : vos troupes s\'y arrêtent') : tr('Déplacer le drapeau'), icon: FLAG, aim: true }];
      if (F.flag != null) L.push({ id: 'unflag', label: tr('Retirer le drapeau'), icon: NOFLAG, run: { a: 'flag', x: null } });
      if (F.help && u && F.state === 'home') L.push({ id: 'go', label: tr('Envoyer le stagiaire'), icon: PIC.go, run: { a: 'go' }, call: small }); else if (!F.help && !u) L.push({ id: 'bear', label: tr('Choisir un porteur'), icon: APPLE, aim: true, call: small });
      if (u && F.state !== 'home') L.push({ id: 'stay', label: F.stay ? tr('Repartir') : tr('L\'arrêter là'), icon: F.stay ? PIC.go : PIC.stay, run: { a: 'stay' }, off: F.down > 0, on: F.stay });
      if (F.help >= 3) L.push({ id: 'truce', label: F.wait > 0 ? fill(tr('Trêve dans {0} s'), sec(F.wait)) : tr('Appeler la trêve : plus personne ne frappe autour du stagiaire'), icon: OLIVE, run: { a: 'truce' }, off: !u || F.wait > 0, on: F.truce > 0 });
      const near = tr('Un coup vient de la faire grossir'), now = F.quiet < 0.6 ? near : held ? (F.truce > 0 ? tr('La trêve la fait rétrécir') : F.size > k.drop * 0.75 ? tr('Trop lourde : il va la lâcher !') : tr('Écartez les coups de son porteur')) : F.roll ? tr('Elle roule vers le milieu de la route') : F.quiet > k.calm && R.bored(F) ? tr('Éris regarde ailleurs : elle rétrécit') : tr('Éris ne la quitte pas des yeux');
      return [held ? tr('La pomme est en route') : small ? tr('La pomme est assez petite') : tr('La pomme est trop grosse'), now, held ? 0.5 + 0.5 * P1((F.far + F.home - F.x) / F.far) : 0.5 * P1((k.size[2] - F.size) / (k.size[2] - k.size[1])), L,
        (u ? [[F.help ? tr('Le stagiaire') : tr('Le porteur'), F.truce > 0 ? fill(tr('trêve : {0} s'), sec(F.truce)) : F.down > 0 ? tr('sonné') : F.stay ? tr('attend') : BEARER[F.state]()]] : F.help ? [[fill(tr('Un autre stagiaire dans {0} s'), sec(F.left)), '']] : []).concat(MFUI.touch ? [] : [[tr('Dispute'), later(tr('imminente'), tr('dans {0} s'))]])];
    },
    renvoi: (F) => {
      const o = F.bolt, R = FEAT_RULES.renvoi, u = F.who, shown = o && (F.help >= 1 || R.raised(F)), when = shown ? fill(tr('la foudre tombe dans {0} s'), sec(o.left)) : o || F.seeks ? tr('l\'orage gronde') : fill(tr('prochain éclair dans {0} s'), sec(F.next));
      const L = F.at === 'home' ? [{ id: 'bear', label: tr('Confier le bouclier'), icon: SHIELD, aim: true }] : F.at === 'gone' ? [] : [{ id: 'stay', label: F.stay || F.chase ? tr('Repartir') : tr('L\'arrêter là'), icon: F.stay && !F.chase ? PIC.go : PIC.stay, run: { a: 'stay' }, on: F.stay && !F.chase }];
      if (u && F.help >= 1) L.push({ id: 'under', label: tr('L\'envoyer sous l\'éclair'), icon: FLASH, run: { a: 'under' }, off: !o, on: F.chase });
      const name = R.aegis(F) ? tr('L\'Égide') : tr('Le bouclier'); return [fill(tr('Éclairs renvoyés : {0} sur {1}'), F.back, K(F).want), when, F.back / K(F).want, L, [F.at === 'home' ? [name, tr('près de votre Sanctuaire')] : F.at === 'gone' ? [fill(tr('Le bouclier revient dans {0} s'), sec(F.left)), ''] : [tr('Le porteur'), u.x < R.from(F) ? tr('trop loin de l\'autel') : tr('à portée de l\'autel')]]];
    },
    serments: (F) => [fill(tr('Tenez encore {0}'), clock(world.trial.def.hold - world.trial.t)), later(tr('Pesée : prête'), tr('Pesée dans {0} s')), world.trial.t / world.trial.def.hold, [], F.oaths.map((id) => [OATH[id][0](), OATH[id][1](player())])],
    biere: (F) => [fill(tr('Jarres bues : {0} sur {1}'), F.drunk, K(F).want), fill(tr('Sa fureur : +{0} % de dégâts'), Math.round(F.rage)), F.drunk / K(F).want, [{ id: 'jar', label: F.wait > 0 ? fill(tr('Jarre dans {0} s'), sec(F.wait)) : tr('Poser une jarre'), aim: true, off: F.wait > 0 || F.jars.length >= K(F).max }]],
    crosse: (F) => {
      const C = F.crook, R = FEAT_RULES.crosse, l = R.all(F), n = l.filter((g) => g !== F.great && R.open(g)).length, home = world.players.left.sanctuaire.x + K(F).home, walk = F.who && (F.state === 'walk' || F.state === 'back');
      return [C.at === 'held' ? tr('La crosse est en route vers votre Sanctuaire') : C.at === 'down' ? fill(tr('La crosse retourne sur l\'autel dans {0} s'), sec(C.left)) : tr('La crosse est sur l\'autel'), fill(tr('Paires de sphinx franchies : {0} sur {1}'), n, F.gates.length), C.at === 'altar' ? 0.75 * n / F.gates.length : P1((F.altar - C.x) / (F.altar - home)),
        !F.who ? [] : F.state === 'home' ? [{ id: 'go', label: tr('Envoyer le volontaire'), icon: PIC.go, run: { a: 'go' } }] : [{ id: 'stay', label: F.stay ? tr('Repartir') : tr('L\'arrêter là'), icon: F.stay ? PIC.go : PIC.stay, run: { a: 'stay' }, off: !walk, on: F.stay }],
        !F.help ? [] : F.who ? [[tr('Le volontaire'), F.stay && walk ? tr('attend') : READER[F.state]()]] : [[fill(tr('Un autre volontaire dans {0} s'), sec(F.left)), '']]];
    },
    offrandes: (F) => { const T = world.trial, day = T.def.hold / 3; return [fill(tr('Hotep : {0} sur {1}'), Math.floor(F.hotep), 100), SKYHOUR[F.hour]() + ' ' + clock(day * (F.hour + 1) - T.t) + ' · ' + ray(), F.hotep / 100, hands(F), F.help < 2 ? [] : F.who ? [[tr('Le volontaire'), ERRAND[F.state]()], [tr('Son plateau'), F.tray.map((g) => GIFT[g]()).join(', ') || tr('vide')]] : [[fill(tr('Un autre volontaire dans {0} s'), sec(F.left)), '']]]; },
    marteau: (F) => {
      const h = F.h, n = F.posts.filter((p) => p.down).length, late = fill(tr('Le marteau est planté : {0} s'), sec(h ? h.left : 0));
      const now = F.state === 'ride' ? tr('Penchez le vol vers un pilier') : F.state === 'run' ? tr('Il court au marteau') : h ? late : later(tr('Marteau : prêt'), tr('Marteau dans {0} s'));
      const why = F.who ? '' : F.horn ? fill(tr('La corne est tombée : ramassez-la en {0} s'), sec(F.left)) : F.able ? tr('Confiez la corne à un guerrier') : fill(tr('Un Raider arrive d\'Uppsala dans {0} s'), sec(F.left));
      return [fill(tr('Piliers brisés : {0} sur {1}'), n, F.posts.length), now, n / F.posts.length,
        F.who ? [{ id: 'grab', label: tr('Saisir le marteau'), icon: PIC.grab, run: { a: 'grab' }, off: !h || F.state !== 'free', call: !!h && F.state === 'free', sound: 'plant' }] : F.able && !F.horn ? [{ id: 'horn', label: tr('Confier la corne'), icon: PIC.horn, aim: true, call: true }] : [],
        F.who ? [[tr('Le porte-serment'), OATHS[F.state]()]] : [[why, '']]];
    },
    joute: (F) => [F.q ? ASK[F.q.k]() : fill(tr('Bonnes réponses : {0} sur {1}'), F.right, K(F).want), F.q ? fill(tr('Répondez : {0} s'), sec(F.q.left)) : fill(tr('Prochaine question dans {0} s'), sec(F.next)), F.q ? F.q.left / K(F).time : F.right / K(F).want, F.q ? F.q.opts.map((v, i) => ({ id: 'say' + i, label: option(F.q, v), run: { a: 'say', i: i } })) : []],
    liens: (F) => {
      const k = FEATS.liens, W = F.wolf, why = F.who ? '' : F.horn ? fill(tr('La corne est tombée : ramassez-la en {0} s'), sec(F.left)) : F.able ? tr('Confiez la corne à un guerrier') : fill(tr('Un Raider arrive d\'Uppsala dans {0} s'), sec(F.left));
      const now = F.state === 'tie' ? fill(tr('Il passe la chaîne : {0} s'), sec(F.left)) : F.state === 'pledge' ? tr('Avancez la main') : W.state === 'full' ? fill(tr('Fenrir dort : {0} s'), sec(W.left)) : W.state === 'eat' ? tr('Fenrir mange') : W.state === 'strain' ? tr('Fenrir tire sur le lien') : W.state === 'bound' ? tr('Fenrir est lié') : tr('Fenrir a faim');
      return [fill(tr('Prochain lien : {0} ({1} sur {2})'), BOND[F.stage], F.stage + 1, 3), now, F.state === 'pledge' ? F.hand.k : F.state === 'tie' ? 1 - F.left / k.tie[F.stage] : W.state === 'full' ? W.left / k.nap : Math.min(1, W.fed / k.full),
        !F.who ? (F.able && !F.horn ? [{ id: 'horn', label: tr('Confier la corne'), icon: PIC.horn, aim: true, call: true }] : []) : F.state === 'run' ? [{ id: 'home', label: tr('Le rappeler'), icon: PIC.home, run: { a: 'home' }, sound: 'patte' }] : F.state === 'free' ? [{ id: 'go', label: tr('L\'envoyer au loup'), icon: PIC.wolf, run: { a: 'go' }, off: W.state === 'strain', call: W.state === 'full', sound: 'patte' }] : [],
        F.who ? [[tr('Le porte-serment'), BINDS[F.state]()]] : [[why, '']]];
    },
    pluies: (F) => [fill(tr('Pluies passées : {0} sur {1}'), F.held, K(F).want), F.mark ? (F.hill ? fill(tr('Sous la colline : {0} sur {1}'), F.hill.n, K(F).need) : fill(tr('Le vajra tombe dans {0} s'), sec(F.left))) : later(tr('Nuage : prêt'), tr('Nuage dans {0} s')), F.held / K(F).want, [{ id: 'hill', label: tr('Lever la colline'), aim: true, off: !F.mark || !!F.hill }]],
    feux: (F) => {
      const k = K(F), out = F.fires.filter((f) => f.out), soon = out.filter((f) => !f.ring).sort((a, b) => a.back - b.back)[0], busy = F.state === 'work', walk = F.state === 'walk' || F.state === 'back', L = [{ id: 'butter', label: fill(tr('Verser du beurre ({0} or)'), k.price), icon: PIC.butter, aim: true, off: !F.lit }];
      if (F.help) L.push({ id: 'ring', label: tr('Cerner un feu : le disciple brûle l\'herbe tout autour'), icon: PIC.ring, aim: true, off: !F.lit || !F.who || busy || F.fires.every((f) => f.ring) });
      if (F.help >= 3) L.push({ id: 'feast', label: tr('Gaver un feu : le disciple verse tout son beurre'), icon: PIC.feast, aim: true, off: !F.lit || !F.who || busy });
      if (walk) L.push({ id: 'stay', label: F.stay ? tr('Repartir') : tr('L\'arrêter là'), icon: F.stay ? PIC.go : PIC.stay, run: { a: 'stay' }, on: F.stay });
      return [fill(tr('Feux éteints : {0} sur {1}'), out.length, F.fires.length), !F.lit ? fill(tr('Ils s\'allument dans {0} s'), sec(F.rest)) : soon ? fill(tr('Un feu se rallume dans {0} s'), sec(soon.back)) : tr('Ils doivent être éteints en même temps'), out.length / F.fires.length, L,
        (F.help >= 2 && F.lit ? F.fires.map((f) => [HEARTH[f.kind](), hearthState(f)]) : []).concat(!F.help ? [] : F.who ? [[tr('Le disciple'), F.stay && walk ? tr('attend') : busy ? WORK[F.job.k]() : PUPIL[F.state]()]] : [[fill(tr('Un autre disciple dans {0} s'), sec(F.left)), '']])];
    },
    danses: (F) => [fill(tr('{0} : danse {1} sur {2}'), DANCE[Math.min(4, F.held)](), Math.min(5, F.held + 1), 5), F.o ? fill(tr('En mesure : {0} · ratés : {1}'), F.good, F.bad) : fill(tr('Il danse dans {0} s'), sec(F.rest)), F.o ? F.i / F.beats.length : F.held / 5, [{ id: 'beat', label: tr('Battre le tambour'), run: { a: 'beat' }, off: !F.o }]],
    promesse: (F) => [F.asked < 3 || F.ask ? fill(tr('Pas de Vishnou : {0} sur {1}'), Math.min(3, F.asked + 1), 3) : fill(tr('Tenez encore {0}'), clock(K(F).stand - F.stand)), F.ask ? fill(tr('Cédez-lui un terrain : {0} s'), sec(F.ask.left)) : F.asked < 3 ? fill(tr('Il parle dans {0} s'), sec(F.rest)) : tr('Tenez parole'), F.ask ? F.ask.left / K(F).time : F.stand / K(F).stand, F.asked < 3 || F.ask ? [{ id: 'give', label: tr('Choisir le terrain'), aim: true, off: !F.ask }] : []],
    formes: (F) => { const W = K(F).weapons, at = (i) => W[F.list[i]] && WEAPON[W[F.list[i]][0]](); return [fill(tr('Armes repoussées : {0} sur {1}'), F.held, W.length), fill(tr('{0} dans {1} s'), at(F.i) || '', sec(F.left)) + (at(F.i + 1) ? ' · ' + fill(tr('puis : {0}'), at(F.i + 1).toLowerCase()) : ''), F.held / W.length, Object.keys(K(F).forms).map((f) => ({ id: f, label: FORM[f](), run: { a: 'form', id: f }, off: f === F.spent, on: f === F.form }))]; },
    voeu: (F) => { const h = featHour(world); return [tr('Abattez son champion'), HOUR[h.i]() + ' · ' + fill(tr('{0} dans {1} s'), HOUR[(h.i + 1) % 4]().toLowerCase(), sec(h.left)), 1 - F.who.hp / F.who.maxHp, [{ id: 'defy', label: F.wait > 0 ? fill(tr('Défier dans {0} s'), sec(F.wait)) : tr('Le défier'), aim: true, off: F.wait > 0 }], [[vow(F), '']]]; },
  };
  const BEARER = { home: () => tr('attend votre signal'), go: () => tr('va chercher la pomme'), carry: () => tr('porte la pomme'), back: () => tr('revient') };
  const OATHS = { free: () => tr('se bat avec les vôtres'), run: () => tr('court au marteau'), ride: () => tr('ne lâche pas'), back: () => tr('revient vers les vôtres') };
  const BINDS = { free: () => tr('se bat avec les vôtres'), run: () => tr('s\'approche du loup'), tie: () => tr('passe la chaîne'), back: () => tr('revient vers les vôtres'), pledge: () => tr('a la main dans la gueule'), done: () => tr('compte ses doigts') };
  const TIP = { flag: () => tr('Touchez la route où vos troupes s\'arrêteront'), horn: () => tr('Touchez un guerrier-ours, ou une vierge au bouclier'), bear: () => tr('Touchez une de vos créatures'), gift: () => (F().help >= 2 ? tr('Touchez le volontaire, ou une de vos créatures') : tr('Touchez une de vos créatures')), jar: () => tr('Touchez la route où poser la jarre'), hill: () => tr('Touchez la route sous le nuage'), give: () => tr('Touchez la route où il posera son pied'), defy: () => tr("Touchez la route où l'attendre"), butter: () => tr('Touchez le feu à nourrir'), ring: () => tr('Touchez le feu à cerner'), feast: () => tr('Touchez le feu à gaver') };
  /* What the sheet before the fight says of the challenge: the rule, never the solution. */
  const GOALS = {
    pomme: () => [tr('Rapportez la pomme d\'or à votre Sanctuaire.'), tr('Énorme, elle barre la route. Chaque coup donné près d\'elle la fait grossir, et vos troupes ne peuvent pas s\'empêcher de la frapper.'), tr('Éris la surveille. Quand on se bat plus loin, elle tourne la tête, et la pomme rétrécit.'), tr('Son Sanctuaire ne peut pas être détruit.')].concat(world.feat.help ? [tr('Le stagiaire la portera sans la frapper. Lui aussi la lâche si elle devient trop grosse.')] : []),
    renvoi: () => [fill(tr('Renvoyez {0} éclairs sur l\'autel de Zeus, devant son Sanctuaire.'), FEATS.renvoi.want), tr('Confiez le bouclier à une de vos créatures. Quand la foudre va tomber sur elle, tournez le bouclier vers le milieu : entre le nuage et l\'autel.'),
      FEATS.renvoi.reach[world.feat.help] < 0 ? tr('L\'Égide renvoie la foudre de n\'importe où sur la route.') : tr('De votre côté de la rivière, l\'autel est trop loin.'), world.feat.help >= 2 ? tr('Son Sanctuaire ne peut pas être détruit.') : tr('La foudre tue celui qui porte le bronze. Son Sanctuaire ne peut pas être détruit.')],
    serments: () => [fill(tr('Prêtez {0} serments, puis tenez {1} minutes sans en trahir un seul.'), FEATS.serments.n, world.trial.def.hold / 60), tr('Sa balance pèse vos créatures, et Ammit dévore la plus meurtrière.')],
    biere: () => [fill(tr('Faites-lui boire {0} jarres de bière. Sa fureur monte tant qu\'elle a soif.'), FEATS.biere.want), tr('Elle ne boit que ce qui ressemble à du sang.')],
    crosse: () => [tr('Prenez la crosse d\'Osiris sur l\'autel, devant sa pyramide, et rapportez-la à votre Sanctuaire.'), tr('Des sphinx gardent la route, deux par deux. Le plus grand veille derrière l\'autel.'), tr('Sa pyramide ne peut pas être détruite, et son bouclier ne s\'éteint jamais.')].concat(world.feat.help ? [fill(tr('Votre volontaire sait lire : stèles comprises, {0} sur {1}. Envoyez-le devant les sphinx, puis répondez à leur énigme. Celui qui a compris laisse passer toute votre escorte.'), world.feat.help, 4)] : []),
    offrandes: () => [tr('Satisfaites Rê avant le coucher du soleil : portez-lui des offrandes sur l\'autel, devant la pyramide.'), tr('Touchez ce qui pousse près de la route pour le cueillir, puis une de vos créatures : elle le porte sans se battre.'), tr('Sa pyramide ne peut pas être détruite. Plus il est satisfait, moins ses créatures frappent fort.')].concat(world.feat.help >= 2 ? [tr('Votre volontaire se purifie dans le fleuve et porte un plateau. S\'il est blessé, il est souillé et doit y retourner.')] : []),
    marteau: () => { const f = world.feat; return [tr('Brisez les trois piliers de fer qui barrent la route. Rien ne les entame, sauf le marteau de Thor.'),
      f.able ? tr('Confiez la corne à un guerrier-ours ou à une vierge au bouclier : il jure de ne pas lâcher le marteau. Quand le marteau est planté, touchez-le.') : tr('Aucun guerrier de votre deck ne peut jurer : un Raider arrive d\'Uppsala. Quand le marteau est planté, touchez-le.'), tr('Son Sanctuaire ne peut pas être détruit.')].concat(f.help ? [fill(tr('Votre porte-serment a retenu {0} leçons sur {1}.'), f.help, 4)] : []); },
    joute: () => [fill(tr('Donnez {0} bonnes réponses. Il interroge sur la bataille en cours.'), FEATS.joute.want), tr('Une erreur, ou un silence, et ses morts reviennent se battre.')],
    liens: () => { const f = world.feat; return [tr('Liez Fenrir, qui rôde au milieu de la route. Il dévore les deux camps, et rien ne le blesse.'),
      f.able ? tr('Confiez la corne à un guerrier-ours ou à une vierge au bouclier : il jure de lier le loup. Trois liens, l\'un après l\'autre. Fenrir s\'endort quand il a bien mangé.') : tr('Aucun guerrier de votre deck ne peut jurer : un Raider arrive d\'Uppsala. Trois liens, l\'un après l\'autre. Fenrir s\'endort quand il a bien mangé.'), tr('Son Sanctuaire ne peut pas être détruit.')].concat(f.help ? [fill(tr('Votre porte-serment a retenu {0} leçons sur {1}.'), f.help, 4)] : []); },
    pluies: () => [fill(tr('Son vajra tombe sur une de vos créatures. Abritez-la {0} fois.'), FEATS.pluies.want), fill(tr('Vous pouvez lever la colline de Govardhan. Elle ne tient que si {0} de vos créatures sont dessous.'), FEATS.pluies.need)],
    feux: () => [tr('Éteignez ses trois feux. Ils brûlent ensemble : celui qui meurt se rallume aux autres.'), tr('Chacun a sa faim. Deux s\'éteignent quand on ne leur donne plus rien, le troisième quand il a trop bu de beurre.'), tr('Son Sanctuaire ne peut pas être détruit.')]
      .concat(world.feat.help ? [tr('Votre disciple cerne un feu en brûlant l\'herbe tout autour : il a faim plus vite, et une fois éteint, il ne se rallume plus.')] : []).concat(world.feat.help >= 3 ? [tr('Il porte aussi assez de beurre pour gaver un feu d\'un seul coup.')] : []),
    danses: () => [tr('Tenez ses cinq danses : battez le tambour en mesure, quand le cercle clair touche les flammes.'), tr('En mesure, les flammes se resserrent ; à côté, elles s\'élargissent.')],
    promesse: () => [tr('Il vous demande trois pas de terre, chacun plus grand. Vos créatures n\'y entreront plus, et les siennes en sortiront.'), fill(tr('Refuser une fois coûte la moitié de votre Sanctuaire, deux fois la partie. Ensuite, tenez {0} minutes.'), FEATS.promesse.stand / 60)],
    formes: () => [fill(tr('Votre champion doit résister à {0} armes de suite. Il peut changer de forme.'), 8), tr("Une forme qui vient de servir ne sert pas deux fois de suite. Si une arme le blesse, tout recommence. S'il meurt, c'est perdu.")],
    voeu: () => [tr('Abattez son champion. Un vœu le protège :'), vow(world.feat), tr('Il vient toujours là où vous le défiez.')],
  };

  let el = null, btns = null, extra = null, aiming = '', sig = '', news = 0, drawnSky = false;
  function init() {
    el = document.createElement('div'); el.className = 'mft-feat'; el.hidden = true; el.innerHTML = '<ul></ul><div></div>'; extra = el.firstChild; btns = el.lastChild;
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && F()) press(b.dataset.feat); }); Trials3D.goalBox().appendChild(el);
    Powers3D.scenery = draw;
    dial = document.createElement('section'); dial.className = 'mft-gauge mft-mirror'; dial.hidden = true; Trials3D.goalBox().parentNode.appendChild(dial);
    dial.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); held = true; dial.setPointerCapture(e.pointerId); lead(e); }); dial.addEventListener('pointermove', (e) => { if (held) lead(e); });
    for (const n of ['pointerup', 'pointercancel']) dial.addEventListener(n, () => { held = false; });
    dial.addEventListener('keydown', (e) => { const d = { ArrowLeft: -3, ArrowDown: -3, ArrowRight: 3, ArrowUp: 3 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); hand = Math.max(-60, Math.min(90, (hand == null ? 0 : hand) + d)); });
  }
  function press(id) {
    const f = F(), b = f && LINE[f.kind](f)[3].find((q) => q.id === id); if (!b || b.off) return;
    if (!b.aim) return send(b.run, b.sound || (id === 'beat' ? '' : 'give'));
    const on = aiming !== id; if (on) { Cards3D.cancel(); if (MFUI.placing) cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.buildMenu = false; } aiming = on ? id : ''; Sound.select();
  }
  const free = () => !MFUI.placing && MFUI.divineMode === null && MFUI.abilityMode === null && !Cards3D.busy();
  const drumming = () => { const f = F(); return !!f && f.kind === 'danses' && !!f.o && free(); };
  /* The pointer in pixels of the screen, as project() gives them: the HUD is smaller on a phone. */
  const tip = () => { const s = hudScale(); return { x: MFUI.mx * s, y: MFUI.my * s }; };
  /* Thor: his planted hammer, when the oath-bearer can run to it. */
  const riding = () => { const f = F(); return !!f && f.kind === 'marteau' && f.state === 'ride'; };
  function planted(f) { if (!f.h || !f.who || f.state !== 'free') return null; const p = project(f.h.x, f.h.y, 1.4), m = tip(); return p.vis && Math.hypot(p.x - m.x, p.y - m.y) < (MFUI.touch ? 56 : 46) ? f.h : null; }
  /* He leans the flight towards the finger: straight at a pillar when it is on it, else at that place across the road. */
  let bent = null;
  function lean(y) { y = Math.max(-1, Math.min(1, y)); const f = F(); if (!riding() || Math.abs((bent == null ? f.ride.to : bent) - y) < 0.02) return; bent = y; order({ k: 'feat', a: 'lean', y: y }); }
  function point() {
    if (!riding() || MFUI.overHud || MFUI.mx < -999) return; const f = F(), k = FEATS.marteau, m = tip(); let best = null, d = MFUI.touch ? 48 : 36;
    for (const q of f.posts) { if (q.down || q.x < f.ride.x) continue; const a = project(q.x, LANE_Y + q.y * k.lane, 0), b = project(q.x, LANE_Y + q.y * k.lane, POST.tall); if (!a.vis) continue; const e = Math.hypot(m.x - Math.max(Math.min(a.x, b.x), Math.min(Math.max(a.x, b.x), m.x)), m.y - Math.max(Math.min(a.y, b.y), Math.min(Math.max(a.y, b.y), m.y))); if (e < d) { d = e; best = q; } }
    const g = best || pickGround(MFUI.nx, MFUI.ny); if (g) lean(best ? best.y : (g.y - LANE_Y) / k.lane);
  }
  const steer = (v) => { if (riding() && v) lean((bent == null ? F().ride.to : bent) + v); };   // by the keys
  /* Tyr: the wolf, when the oath-bearer can go to him. */
  function lurking(f) { const W = f.wolf; if (!f.who || f.state !== 'free' || W.state === 'strain') return null; const m = tip(), a = project(W.x, LANE_Y, 1), c = project(W.x, LANE_Y, 4); return a.vis && Math.abs(m.x - a.x) < (MFUI.touch ? 60 : 50) && m.y > c.y - 14 && m.y < a.y + 26 ? W : null; }
  /* The offering under the finger, ripe or not. */
  function under() {
    const f = F(); if (f && f.kind === 'marteau' && free()) return planted(f); if (f && f.kind === 'liens' && free()) return lurking(f); if (!f || f.kind !== 'offrandes' || !free()) return null; const m = tip(); let best = null, d = MFUI.touch ? 34 : 24;
    for (const q of f.finds.concat(f.grove)) { const p = project(q.x, q.y, 0.7); if (!p.vis) continue; const e = Math.hypot(p.x - m.x, p.y - m.y); if (e < d) { d = e; best = q; } } return best;
  }
  /* A tap on the road that belongs to the challenge: something aimed, something to gather, or the drum of Shiva. */
  const catches = () => !!aiming || drumming() || riding() || !!under();
  function tap() {
    const f = F(); if (!f || !catches()) return false; if (hitButtons(MFUI.mx, MFUI.my)) return true; if (riding()) { point(); return true; }
    if (!aiming && f.kind === 'marteau') { send({ a: 'grab' }, 'plant'); return true; }
    if (!aiming && f.kind === 'liens') { send({ a: 'go' }, 'patte'); return true; }
    if (aiming === 'bear') return arm(f);
    if (!aiming) { const q = under(); if (q) order({ k: 'feat', a: 'pick', id: q.id }, (r) => { if (r.ok) { Sound.quest('give'); aiming = 'gift' + (f.basket.length - 1); } else if (r.why) refuse(tr(r.why)); }); else send({ a: 'beat' }); return true; }   // gathered: at once in hand
    const g = pickGround(MFUI.nx, MFUI.ny); if (!g) return true; if (aiming.startsWith('gift')) return entrust(f, g); if (aiming === 'horn') return swears(g); const a = aiming, prey = a === 'hill' && world.units.find((u) => u.id === f.mark), x = prey && Math.abs(prey.x - g.x) < 14 ? prey.x : g.x;
    order({ k: 'feat', a: a, x: x }, (r) => { if (r.ok) { if (a !== 'butter') aiming = ''; Sound.quest(a === 'jar' || a === 'dry' || a === 'butter' ? 'water' : 'plant'); } else if (r.why) refuse(tr(r.why)); }); return true;
  }
  /* The creature under the finger, or the closest one, takes the shield. */
  function arm(f) {
    const R = FEAT_RULES[f.kind], g = pickGround(MFUI.nx, MFUI.ny); let u = pickEntity(MFUI.nx, MFUI.ny), d = 45; if (!R.takes(u) && g) { u = null; for (const q of world.units) { if (!R.takes(q)) continue; const e = groundDist(q, g.x, g.y); if (e < d) { d = e; u = q; } } }
    if (!u) { refuse(tr('Touchez une de vos créatures')); return true; } order({ k: 'feat', a: 'bear', u: u.id }, (r) => { if (r.ok) { aiming = ''; Sound.quest('give'); } else if (r.why) refuse(tr(r.why)); }); return true;
  }
  /* The horn: to the warrior under the finger, or to the nearest one who may swear. */
  function swears(g) {
    let u = null, d = 45; for (const q of world.units) { if (!FEAT_OATH.takes(q)) continue; const e = groundDist(q, g.x, g.y); if (e < d) { d = e; u = q; } } if (!u) u = pickEntity(MFUI.nx, MFUI.ny);
    if (!u) { refuse(TIP.horn()); return true; } order({ k: 'feat', a: 'oath', u: u.id }, (r) => { if (r.ok) aiming = ''; else if (r.why) refuse(tr(r.why)); }); return true;
  }
  /* The one who takes it: near the finger, the volunteer first. */
  function entrust(f, g) {
    const R = FEAT_RULES.offrandes, i = +aiming.slice(4), who = f.who && f.state === 'home' && groundDist(f.who, g.x, g.y) < 40 ? f.who : null; let u = who, d = 45;
    if (!u) for (const q of world.units) { if (!R.takes(world, f, q)) continue; const e = groundDist(q, g.x, g.y); if (e < d) { d = e; u = q; } } if (!u) u = pickEntity(MFUI.nx, MFUI.ny);
    if (!u) { const q = under(); if (q) { aiming = ''; return tap(); } refuse(tr('Touchez une de vos créatures')); return true; }
    order({ k: 'feat', a: 'give', i: i, u: u.id }, (r) => { if (r.ok) { aiming = ''; Sound.quest('give'); } else if (r.why) refuse(tr(r.why)); }); return true;
  }
  let joked = null;   // the trial where the next volunteer has already been introduced: the joke is told once
  /* News of the rules, said once each. */
  const NEWS = {
    sign: () => '', back: (F) => (F.back >= K(F).want ? '' : tr('L\'éclair retourne à Zeus !')), far: () => tr('Trop loin : l\'éclair se perd avant l\'autel. Il faut passer la rivière.'), high: () => tr('Trop haut : l\'éclair passe au-dessus de l\'autel. Tournez davantage vers Zeus.'), low: () => tr('Trop bas : l\'éclair frappe le sol. Tournez moins vers Zeus.'),
    bearer: () => tr('Le porteur est tombé. Le bouclier revient à votre Sanctuaire.'), shield: () => tr('Le bouclier vous attend près de votre Sanctuaire.'),
    red: () => tr('La bière est rouge : elle vient boire.'), spilt: () => tr('La jarre a séché.'),
    sworn: (F) => (F.kind === 'liens' ? tr('« Je lierai Fenrir. » Il a juré devant tous, un peu fort.') : tr('« Je ne lâcherai pas le marteau. » Il a juré devant tous.')), relay: () => tr('Un autre a pris la corne, et il a juré à son tour.'), late: () => tr('Trop tard : le marteau est reparti sans lui.'), gone: () => tr('Emporté ! Penchez le vol vers un pilier.'),
    broken: (F) => [tr('Un pilier est brisé. Plus que deux.'), tr('Deux piliers brisés. Plus qu\'un.'), ''][F.news.of - 1] || '', slipped: () => tr('Ses mains nues ont lâché.'), missed: () => tr('Manqué. Il est tombé loin derrière, et il revient.'),
    barred: () => tr('Ses piliers barrent la route : vos créatures n\'iront pas plus loin.'),
    hornfell: () => tr('Le porte-serment est mort. La corne est tombée sur la route.'), raiderfell: () => tr('Le Raider est mort. Un autre arrive d\'Uppsala.'), hornback: () => tr('Personne n\'a ramassé la corne. Elle est de nouveau à vous.'),
    right: () => tr('Bonne réponse.'), wrong: (F) => fill(tr('Non : {0}. Ses morts reviennent.'), option({ k: F.news.q }, F.news.good)), snap: (F) => [tr('Leyding casse ! Une ruade a suffi. Il en faut une plus forte.'), tr('Dromi casse aussi, et les morceaux volent loin. Reste le ruban.'), ''][F.news.of],
    full: () => tr('Fenrir a bien mangé. Il s\'endort.'), hungry: () => tr('Fenrir se réveille. Il a de nouveau faim.'), heard: () => tr('Fenrir l\'a entendu venir ! Il recule, avec un morceau en moins.'), tie: (F) => fill(tr('Il passe {0} au cou du loup. Protégez-le.'), BOND[F.news.of]), tied: () => tr('Fenrir tire sur la chaîne… Écartez-vous !'),
    pledge: () => tr('Fenrir veut un gage. Avancez la main, et ne bougez plus quand il grogne.'), bitten: () => tr('Il a serré les dents. La main est toujours là. On recommence.'), shut: () => tr('Il a mordu ! Votre porte-serment recule.'), caught: () => tr('Le ruban de Týr l\'arrache au loup. Il faut recommencer.'),
    chain: () => tr('Ce ruban-là n\'était que de la soie. Il va casser.'), bound: () => tr('Gleipnir tient. Tout le monde rit, sauf Týr.'),
    fell: () => tr('Trop peu de bras : la colline s\'écroule.'), out: (F) => tr('Un feu meurt de faim.') + (F.news.ring ? '' : ' ' + tr('Les autres vont le rallumer.')), sick: (F) => tr('Il a trop bu : le feu tombe malade et s\'éteint.') + (F.news.ring ? '' : ' ' + tr('Les autres vont le rallumer.')), lit: () => tr('Les trois feux s\'allument.'), relit: () => tr('Un feu s\'est rallumé aux flammes des autres.'),
    wave: () => tr('Une vague sort de chez vous : un des feux a mangé.'), dead: () => tr('Un des vôtres est mort : un des feux a mangé.'), butter: (F) => (F.fires[F.news.i].ring ? tr('Il boit.') : tr('Il boit, et il grandit.')), fat: () => tr('Le beurre le nourrit : sa faim est passée.'),
    ring: () => tr('Le feu est cerné : plus d\'herbe pour lui, ni pour le rallumer.'), lost: () => tr('Le disciple est mort. Un autre arrive de la forêt.'), pupil: () => tr('Un autre disciple est prêt.'),
    hour: (F) => [tr('Le soleil se lève.'), tr('Midi : son rayon est au plus fort.'), tr('Le soir vient. Le soleil va se coucher.')][F.hour], poor: () => tr('Des mains sales, une offrande de hasard : Rê y jette à peine un regard.'), dropped: () => tr('La porteuse est tombée, l\'offrande est perdue.'),
    refused: (F) => (F.news.of === 'laitue' ? tr('La laitue est à Min. Rê ne la regarde pas.') : tr('Le poisson ne figure pas parmi les offrandes de Rê.')), pure: () => tr('Il sort du fleuve, pur, en lin blanc.'), soiled: () => tr('Du sang sur le lin : il doit retourner au fleuve.'), fallen: () => tr('Le volontaire est mort. Un autre vient de se porter volontaire.'), another: (F) => { const first = joked !== F; joked = F; return first ? tr('Un autre volontaire est prêt. Il n\'a pas demandé ce qui était arrivé au précédent.') : tr('Un autre volontaire est prêt.'); },
    served: (F) => (!F.news.n ? tr('Rien sur ce plateau n\'est pour Rê.') : fill(tr('Rê reçoit le plateau : hotep +{0}.'), F.news.n) + (F.news.scent ? ' ' + tr('C\'est l\'encens de cette heure.') : '') + (F.news.meal ? ' ' + tr('Le pain et la bière reviennent à vos troupes.') : '')),
    taken: () => tr('Un des vôtres a pris la crosse. Il marche sans se battre : protégez-le.'), crookfell: () => tr('La crosse est tombée ! Une de vos créatures peut la ramasser.'), returned: () => tr('La crosse est retournée sur l\'autel.'),
    unread: () => tr('Ces signes-là, il ne les a pas encore appris. Aux armes de lui ouvrir la route.'), passed: () => tr('Bonne réponse. Les sphinx s\'écartent et laissent passer votre escorte.'), closed: () => tr('Mauvaise réponse. Les sphinx se taisent, votre volontaire recule d\'un pas.'),
    again: () => tr('Les flammes ont grandi : il recommence cette danse.'), ask: () => tr('« Donnez-moi un pas de terre. »'), foot: () => tr('Son pied s\'abat sur votre Sanctuaire.'),
    hit: (F) => fill(tr('{0} : votre champion est blessé, tout recommence.'), WEAPON[F.news.w]()), open: () => tr('Le vœu ne dit rien de ce lieu, ni de cette heure !'), shut: () => tr('Le vœu le protège de nouveau.'),
    held: (F) => ({ pluies: tr('La colline a tenu.'), danses: tr('Danse tenue.'), formes: '' })[F.kind], got: () => '', drunk: () => '',
  };
  const APPLES = {   // those of the apple of Eris
    club: () => tr('Vos troupes frappent la pomme : elle grossit. Retenez-les plus loin.'), small: () => tr('La pomme a rétréci : on peut la porter.'), big: () => tr('La pomme a trop grossi.'), taken: (F) => (F.help ? tr('Le stagiaire a la pomme. Écartez les coups de lui !') : tr('Il porte la pomme, mais il ne peut pas s\'empêcher de la frapper.')), dropped: () => tr('Trop lourde ! La pomme lui échappe et roule vers le milieu de la route.'),
    fallen: (F) => (F.help ? tr('Le stagiaire est mort. Un autre arrive, on ne lui a rien dit.') : tr('Le porteur est mort.')), another: () => tr('Un autre stagiaire est prêt.'), truce: () => tr('Trêve ! Autour du stagiaire, plus personne ne frappe.'),
  };
  const CHIMES = { pomme: { small: 'open', big: 'plant', taken: 'give', dropped: 'plant', fallen: 'plant', truce: 'open', home: 'won' } };
  const CHIME = { sign: 'open', back: 'won', far: 'plant', high: 'plant', low: 'plant', shield: 'give', served: 'won', pure: 'water', soiled: 'water', poor: 'give', got: 'give', held: 'give', right: 'give', snap: 'casse', eaten: 'croc', heard: 'croc', tie: 'plant', tied: 'grogne', bitten: 'croc', shut: 'croc', bound: 'tient', full: 'open', out: 'water', sick: 'water', ring: 'plant', pupil: 'open', drunk: 'water', free: 'won', open: 'open', taken: 'give', crookfell: 'plant', returned: 'open', read: 'open', riddle: 'open', passed: 'won', blank: 'open', sworn: 'open', relay: 'open', gone: 'give', broken: 'won', hornfell: 'plant', hornback: 'give' };
  function sync() {   // every frame, after the line of the trial
    const f = F(); if (stand && !(world.feat && ['offrandes', 'crosse', 'renvoi', 'marteau', 'liens', 'pomme'].includes(world.feat.kind))) clearStand(); speak(f && f.kind === 'crosse' ? f : null); mirror(f && f.kind === 'renvoi' ? f : null); jaws(f && f.state === 'pledge' ? f : null); if (el.hidden === !!f) el.hidden = !f; if (!f) { aiming = ''; return; }
    if (f.news && f.news.n !== news) { news = f.news.n; const say = (f.kind === 'pomme' ? APPLES : NEWS)[f.news.k], CHIMED = CHIMES[f.kind] || CHIME, text = say && say(f); if (text) { toast(text); MFUI.toastT = Math.max(3, text.length / 16); } if (CHIMED[f.news.k]) Sound.quest(CHIMED[f.news.k]); if (f.news.k === 'ask') aiming = 'give'; }
    if (aiming.startsWith('gift') && !f.basket[+aiming.slice(4)]) aiming = ''; const L = LINE[f.kind](f), b0 = L[3].find((b) => b.id === aiming); if (aiming && (!b0 || b0.off || !free())) aiming = '';
    const s = JSON.stringify([L[3].map((b) => [b.id, b.label, !!b.off, !!b.on, !!b.call]), L[4] || 0, aiming, MFI18N.getLang()]); if (s === sig) return; sig = s;
    extra.innerHTML = (L[4] || []).map(([a, b]) => `<li>${esc(a)}${b ? ` <b>${esc(b)}</b>` : ''}</li>`).join('') + (aiming ? `<li class="is-tip">${esc(TIP[aiming.replace(/\d+$/, '')]())}</li>` : ''); extra.hidden = !extra.innerHTML;
    const ids = L[3].map((b) => b.id).join(); if (btns.dataset.ids !== ids) { btns.dataset.ids = ids; btns.innerHTML = L[3].map((b) => `<button type="button" data-feat="${b.id}"></button>`).join(''); }   // the buttons stay in place under the finger
    L[3].forEach((b, i) => { const q = btns.children[i]; q.classList.toggle('is-icon', !!b.icon); q.classList.toggle('is-call', !!b.call && !b.off); if (b.icon) { q.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${b.icon}</svg>`; q.title = b.label; q.setAttribute('aria-label', b.label); } else q.textContent = aiming === b.id ? tr('Annuler') : b.label; q.disabled = !!b.off; q.setAttribute('aria-pressed', String(!!b.on || aiming === b.id)); }); btns.hidden = !L[3].length;
  }
  /* --- The shield, against Zeus: seen from the side, the cloud on one side and the altar on the other. The hand pulls its face wherever it likes. Angles: degrees from straight up, positive towards the altar. --- */
  let dial = null, held = false, hand = null, sent = null, parts = null; const CX = 92, CY = 128, on2 = (a, r) => [CX + r * Math.sin(a * Math.PI / 180), CY - r * Math.cos(a * Math.PI / 180)], at2 = (a, r) => on2(a, r).map((v) => v.toFixed(1)).join(' ');
  function lead(e) { const b = dial.querySelector('svg').getBoundingClientRect(), k = 240 / b.width, x = (e.clientX - b.left) * k - CX, y = CY - (e.clientY - b.top) * k; if (Math.hypot(x, y) < 8) return; hand = Math.max(-60, Math.min(90, Math.atan2(x, y) * 180 / Math.PI)); }
  function mirror(f) {
    const R = FEAT_RULES.renvoi, on = !!f && R.raised(f); if (dial.hidden === on) { dial.hidden = !on; held = false; hand = sent = null; if (on) build(f); } if (!on) return;
    if (hand != null && hand !== sent) { sent = hand; order({ k: 'feat', a: 'aim', v: Math.round(hand * 10) / 10 }, () => {}); }
    const o = f.bolt, out = R.sent(f), good = Math.abs(out - R.way(f, f.who.x)) <= FEATS.renvoi.ok; parts.shield.setAttribute('transform', `rotate(${f.turn.toFixed(2)} ${CX} ${CY})`); parts.time.style.transform = `scaleX(${Math.max(0, o.left / FEATS.renvoi.raise).toFixed(3)})`;
    if (parts.ray) { parts.ray.setAttribute('d', `M${at2(f.turn, 9)}L${at2(out, 118)}`); parts.ray.setAttribute('stroke', good ? '#2F8F5B' : '#B8442E'); } dial.setAttribute('aria-valuenow', String(Math.round(f.turn)));
  }
  function build(f) {
    const R = FEAT_RULES.renvoi, o = f.bolt, w = R.way(f, f.who.x), [nx, ny] = on2(o.from, 100), [ax, ay] = on2(w, 112), gold = R.aegis(f);
    dial.innerHTML = `<svg viewBox="0 0 240 172" aria-hidden="true"><path d="M8 164H232" stroke="#8A6B47" stroke-width="3" stroke-linecap="round"/><path d="M${at2(o.from, 88)}L${at2(o.from, 12)}" stroke="#6E63B8" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>`
      + `<g transform="translate(${nx.toFixed(1)} ${ny.toFixed(1)})"><path d="M-22 8a10 10 0 0 1 2-19 14 14 0 0 1 26-3 11 11 0 0 1 15 22z" fill="#4A4470"/><path d="M2 2l-7 10h5l-3 9 10-13H2l4-6z" fill="#FFE08A"/></g>`
      + `<g transform="translate(${Math.min(218, ax).toFixed(1)} ${ay.toFixed(1)})"><path d="M-13 6h26v6h-26zM-10 -8h20v14h-20zM-14 -13h28v5h-28z" fill="#CDBB9B" stroke="#5B3A22" stroke-width="1.6"/><path d="M0 -15c-6-6 1-9 0-15 7 5 8 11 0 15z" fill="#E8742C"/></g>`
      + (f.help >= 3 ? '<path class="mft-ray" fill="none" stroke-width="4" stroke-linecap="round"/>' : '') + `<path d="M${CX} 164v-34" stroke="#7A4A2C" stroke-width="9" stroke-linecap="round"/>`
      + `<g class="mft-turn"><path d="M${CX - 34} ${CY + 5}Q${CX} ${CY - 21} ${CX + 34} ${CY + 5}Q${CX} ${CY - 9} ${CX - 34} ${CY + 5}z" fill="${gold ? '#F2C14E' : '#C98F3C'}" stroke="#5B3A22" stroke-width="2.4" stroke-linejoin="round"/>${gold ? Array.from({ length: 7 }, (_, i) => `<path d="M${CX - 27 + i * 9} ${(CY - 1 - 6 * Math.cos((i - 3) / 3)).toFixed(1)}v11" stroke="#A3271B" stroke-width="2.2" stroke-linecap="round"/>`).join('') : ''}<circle cx="${CX}" cy="${CY - 11}" r="4" fill="#FFF3DC" stroke="#5B3A22" stroke-width="2"/></g></svg>`
      + `<p>${esc(tr('Tournez le bouclier'))}</p><i class="mft-time" aria-hidden="true"><b></b></i>`;
    dial.tabIndex = 0; dial.setAttribute('role', 'slider'); dial.setAttribute('aria-label', tr('Tournez le bouclier')); dial.setAttribute('aria-valuemin', '-60'); dial.setAttribute('aria-valuemax', '90'); parts = { shield: dial.querySelector('.mft-turn'), ray: dial.querySelector('.mft-ray'), time: dial.querySelector('.mft-time b') }; if (!MFUI.touch) dial.focus({ preventScroll: true });
  }
  /* --- The hand between the teeth of Fenrir: what the camera is too far to show. The mouse leads it with no button held, a finger by sliding ; both feel every move while he growls. --- */
  let maw = null, bits = null, pull = 0, from = null, moods = ''; const pledging = () => { const f = F(); return !!f && f.kind === 'liens' && f.state === 'pledge'; };
  const lend = (v) => { if (v && pledging()) pull += F().hand.mood === 'growl' ? Math.abs(v) : v; };
  function slide(e) { if (!pledging() || (e.pointerType !== 'mouse' && (!from || from.id !== e.pointerId))) { if (e.pointerType === 'mouse') from = null; return; } if (from) { const dx = e.clientX - from.x, dy = e.clientY - from.y; lend((F().hand.mood === 'growl' ? Math.hypot(dx, dy) : dx) / Math.max(240, Math.min(620, window.innerWidth * 0.45))); } from = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
  window.addEventListener('pointerdown', (e) => { if (pledging()) from = { id: e.pointerId, x: e.clientX, y: e.clientY }; }, true); window.addEventListener('pointermove', slide, true); for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (e.pointerType !== 'mouse') from = null; }, true);
  function jaws(f) {
    if (!maw) { if (!f) return; maw = document.createElement('section'); maw.className = 'mft-gauge mft-mirror mft-jaws'; maw.hidden = true; dial.parentNode.appendChild(maw); }
    if (maw.hidden === !!f) { maw.hidden = !f; pull = 0; from = null; moods = ''; if (f) {
      maw.innerHTML = '<svg viewBox="0 0 300 150" aria-hidden="true"><path d="M206 34L300 12V150H262L214 104z" fill="#6E6A66"/><g class="is-hand"><path d="M-190 74h142v36h-142z" fill="#7A4A2C"/><path d="M-52 70h16v44h-16z" fill="#C9A24A"/><path d="M-36 76h20c10 0 14 2 18 6l10 2c4 2 3 7-1 8l-4 0c2 3 1 7-2 8-1 5-5 8-10 8h-31z" fill="#E0A982" stroke="#5B3A22" stroke-width="2" stroke-linejoin="round"/></g>'
        + '<g class="is-low"><path d="M222 92L128 116l6 10 54 6 44-14z" fill="#57534F" stroke="#2A1018" stroke-width="2.400" stroke-linejoin="round"/><path d="M134 114l5-17 7 14zM156 109l3-10 6 8zM174 104l3-9 6 7z" fill="#FFF7E6"/></g>'
        + '<g class="is-ear"><path d="M222 34L232-2l22 34z" fill="#57534F" stroke="#2A1018" stroke-width="2.400" stroke-linejoin="round"/></g><path d="M226 92L132 72l-22-6-2-14 16-6 58-18 40-2 34 22z" fill="#7D7873" stroke="#2A1018" stroke-width="2.400" stroke-linejoin="round"/><path d="M106 50h15v10h-13z" fill="#2A1018"/><path d="M126 70l6 20 8-17zM150 75l3 11 7-9zM170 79l3 9 6-7z" fill="#FFF7E6"/><path class="is-eye" d="M178 44l16-6 6 8-14 4z" fill="#E8A92C" stroke="#2A1018" stroke-width="2"/></svg><p></p><i class="mft-time" aria-hidden="true"><b></b></i>';
      bits = { hand: maw.querySelector('.is-hand'), low: maw.querySelector('.is-low'), ear: maw.querySelector('.is-ear'), say: maw.querySelector('p'), bar: maw.querySelector('.mft-time b') }; } }
    if (!f) return; const H = f.hand; if (pull) { const d = pull; pull = 0; order({ k: 'feat', a: 'hand', d: Math.round(d * 1e4) / 1e4 }, () => {}); }
    const growl = H.mood === 'growl', j = growl ? 1.6 * Math.sin(performance.now() / 22) : 0; bits.hand.setAttribute('transform', `translate(${(92 + 116 * H.k).toFixed(1)} ${(-2 + j * 0.3).toFixed(1)})`); bits.low.setAttribute('transform', `rotate(${(growl ? 7 : 0) + j * 0.5} 224 94)`); bits.ear.setAttribute('transform', `rotate(${H.mood === 'calm' ? 0 : 62} 238 34)`); bits.bar.style.transform = `scaleX(${H.k.toFixed(3)})`;
    if (moods !== H.mood) { moods = H.mood; maw.dataset.mood = H.mood; bits.say.textContent = { calm: tr('Avancez la main'), warn: tr('Ses oreilles ! Arrêtez-vous !'), growl: tr('Il grogne : ne bougez plus !') }[H.mood]; if (H.mood === 'warn') Sound.quest('grogne'); }
  }
  /* --- The sphinxes of Osiris speak (docs/20 « La crosse d'Osiris »): one begins the sentence, the other ends it, and the answers come out of the smoke. No clock: the pair waits. --- */
  /* [what the left one says, what the right one says, the right answer, two others], four for each pair ; the rules only know that 0 is right. */
  const ASKS = [[
    [() => tr('Le maître et l\'ouvrier en ont chaque jour…'), () => tr('… l\'un se mange, l\'autre se boit, et tous deux viennent du grain.'), () => tr('Le pain et la bière'), () => tr('Le riz et le thé'), () => tr('Les dattes et le lait')],
    [() => tr('Il pousse les pieds dans l\'eau…'), () => tr('… et il garde les paroles des hommes.'), () => tr('Le papyrus'), () => tr('Le lotus'), () => tr('Le palmier')],
    [() => tr('Je sors du fleuve et je sèche au soleil…'), () => tr('… et j\'abrite le paysan comme le roi.'), () => tr('La brique de terre'), () => tr('Le bloc de granit'), () => tr('Le tronc de cèdre')],
    [() => tr('Chaque nuit, il porte une tête…'), () => tr('… et lui ne dort jamais.'), () => tr('L\'appui-tête'), () => tr('Le masque du prêtre'), () => tr('Le porteur d\'eau')],
  ], [
    [() => tr('Bleu quand il fleurit…'), () => tr('… blanc quand on le porte.'), () => tr('Le lin'), () => tr('Le coton'), () => tr('La laine')],
    [() => tr('Elle s\'en met, il s\'en met aussi…'), () => tr('… et leurs yeux s\'en portent mieux.'), () => tr('Le fard noir'), () => tr('Le sel de natron'), () => tr('Le jus d\'oignon')],
    [() => tr('Notre année n\'a pas d\'automne…'), () => tr('… combien a-t-elle de saisons ?'), () => tr('Trois'), () => tr('Deux'), () => tr('Quatre')],
    [() => tr('Sa tête est rasée, sauf une mèche sur le côté…'), () => tr('… et il la perdra en grandissant.'), () => tr('L\'enfant'), () => tr('Le prêtre'), () => tr('Le soldat')],
  ], [
    [() => tr('Nos ouvriers comptent les jours…'), () => tr('… combien en faut-il pour faire une semaine ?'), () => tr('Dix'), () => tr('Sept'), () => tr('Huit')],
    [() => tr('Il creuse la tombe du roi depuis un mois…'), () => tr('… avec quoi le paie-t-on ?'), () => tr('Du blé et de l\'orge'), () => tr('Des pièces d\'or'), () => tr('Des lingots de cuivre')],
    [() => tr('Sa femme est morte, et depuis il tombe malade…'), () => tr('… où lui écrit-il pour se plaindre ?'), () => tr('Sur un bol, dans sa tombe'), () => tr('Sur le mur du temple'), () => tr('Nulle part')],
    [() => tr('On l\'appelle, et il répond : « Me voici ! »'), () => tr('… puis il travaille à votre place, dans l\'au-delà.'), () => tr('L\'oushebti'), () => tr('Le scarabée'), () => tr('Le chat')],
  ]];
  let sph = null, said = '';
  const PUFF = '<span class="mft-puffs" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  function speak(f) {
    if (!sph) {
      if (!f) return; sph = document.createElement('section'); sph.className = 'mft-sphinx'; sph.hidden = true; sph.setAttribute('aria-live', 'polite'); el.parentNode.parentNode.appendChild(sph);
      sph.addEventListener('click', (e) => { const b = e.target.closest('button[data-say]'); if (b && F()) send({ a: 'say', i: +b.dataset.say }); }); sph.addEventListener('submit', (e) => { e.preventDefault(); if (F()) send({ a: 'said' }); }); sph.addEventListener('keydown', (e) => e.stopPropagation());
    }
    const s = f && ['read', 'ask', 'blank', 'joke'].includes(f.state) ? f.state : '', key = s && [s, f.at, f.ask ? f.ask.q : '', MFI18N.getLang()].join(); if (key === said) return; said = key; sph.hidden = !s; if (!s) { sph.innerHTML = ''; return; }
    const G = Glyphs.FORMULA[f.at];
    if (s === 'read') { sph.innerHTML = `<div class="mft-carved">${Glyphs.html(G[0], { right: true })}${Glyphs.html(G[1])}</div><p class="is-formula"><i lang="egy">${esc(G[2])}</i>${esc(fill(tr('« {0} »'), G[3]()))}</p>`; return; }
    if (s === 'ask') { const q = ASKS[f.ask.at][f.ask.q]; sph.innerHTML = `<p class="is-left">${esc(q[0]())}</p><p class="is-right">${esc(q[1]())}</p><div class="mft-answers">${PUFF}${f.ask.order.map((k, i) => `<button type="button" data-say="${i}">${esc(q[2 + k]())}</button>`).join('')}</div>`; return; }
    if (s === 'blank') { sph.innerHTML = `<p class="is-great">${esc(tr('Comment la grande pyramide de Gizeh a-t-elle été construite ?'))}</p><form class="mft-answers is-free">${PUFF}<input type="text" maxlength="300" autocomplete="off" aria-label="${esc(tr('Votre réponse'))}"><button type="submit">${esc(tr('Répondre'))}</button></form>`; if (!MFUI.touch) setTimeout(() => { const q = sph.querySelector('input'); if (q) q.focus(); }, 1600); return; }
    sph.innerHTML = `<p class="is-great">${esc(tr('Non je déconne, tu peux prendre la crosse. Qu\'Osiris te protège.'))}</p>`;
  }
  /* The sheet of Anubis: six oaths, three to choose. */
  const oaths = () => (world.feat && world.feat.kind === 'serments' ? `<div class="mft-oaths">${FEATS.serments.list.map((id) => `<button type="button" data-oath="${id}" aria-pressed="${world.feat.oaths.includes(id)}">${esc(OATH[id][0]())}</button>`).join('')}</div>` : '');
  const ready = () => !world.feat || world.feat.kind !== 'serments' || world.feat.oaths.length === FEATS.serments.n;

  /* --- Scene: called every frame by Powers3D, with its shapes (P) --- */
  const GOLD = '#ffd25a', RIM = 4.2;
  /* Ra: his altar, and what grows, are the sculptures of the temple (js3d/temple3d.js). k: size on the battlefield, where a creature is twice as high as in the temple. lib: 1, from the plants of the Nile. */
  /* Osiris: the altar of the temple, the stelae and the crook (osiris.glb). lib: 2. */
  const PLANT = { dattes: ['datepalm', 1.15, 1], figues: ['figuier', 0.9], raisin: ['treille', 0.78], miel: ['ruches', 1.25], lotus: ['lotus', 1.5, 1], papyrus: ['papyrus', 1.3, 1], laitue: ['laitues', 0.95], poisson: ['poissons', 1.7] };
  let kit = null, asked = false, stand = null, grown = new Map();   // kit: the two files ; stand: what is on this battlefield, by id
  function clearStand() { beast = null; if (stand && stand.parent) stand.parent.remove(stand); stand = null; grown = new Map(); }
  function plant(id, name, x, z, k, lib, turn) {
    let o = grown.get(id); if (!o) { o = Temple3D.take(lib === 'fer' ? iron : kit[lib || 0], name); o.rotation.y = turn || 0; stand.add(o); grown.set(id, o); } o.position.set(x, 0.02, z); o.scale.setScalar(k); o.userData.seen = stand.userData.t; return o;
  }
  function sculptures(F) {
    if (!asked) { asked = true; Temple3D.sculpted().then((l) => { kit = l; }, () => { asked = false; }); } if (!kit || !kit[0]) return false;
    if (!stand) { stand = new THREE.Group(); stand.userData.t = 0; } if (stand.parent !== scene) scene.add(stand); stand.userData.t++; const z = wz(LANE_Y);
    plant('altar', 'autel', wx(F.altar), z, 1.35);
    for (const q of F.finds) { const p = PLANT[q.k]; if (q.k !== 'dattes') plant('f' + q.id, p[0], wx(q.x), wz(q.y), p[1] * 0.75, p[2], q.id * 1.7); }   // dates on the ground are a heap, not a tree
    for (const g of F.grove) { const p = PLANT[g.k]; plant('g' + g.id, p[0], wx(g.x), wz(g.y), p[1] * (g.grow > 0 ? 0.55 + 0.45 * (1 - g.grow / FEATS.offrandes.grove.ripe) : 1), p[2], g.k === 'raisin' || g.k === 'miel' ? 0 : g.id * 1.7); }
    for (const [id, o] of grown) if (o.userData.seen < stand.userData.t - 1) { stand.remove(o); grown.delete(id); }
    return true;
  }
  /* The stelae of the guard: two for each pair, one for the great sphinx. They look at whoever comes, and at the camera ; the two texts of a pair look at each other. */
  let lore = false;
  /* Zeus: his altar, the shield of bronze and the Aegis, from Delphi (js3d/delphes3d.js). */
  let arms = null, armed = false; function armory() { if (!armed) { armed = true; Delphes3D.arms().then((l) => { arms = l; }, () => { armed = false; }); } if (!arms) return false; if (!stand) { stand = new THREE.Group(); stand.userData.t = 0; } if (stand.parent !== scene) scene.add(stand); kit = kit || []; kit[3] = arms; return true; }
  function library() { if (!lore) { lore = true; Promise.all([Temple3D.sculpted(), Temple3D.life()]).then(([l, o]) => { kit = [l[0], l[1], o]; }, () => { lore = false; }); } return !!kit && !!kit[2]; }
  function guard(F, P) {
    if (!library()) return false; if (!stand) { stand = new THREE.Group(); stand.userData.t = 0; } if (stand.parent !== scene) scene.add(stand); stand.userData.t++; const R = FEAT_RULES.crosse, KF = FEATS.crosse;
    plant('altar', 'autel', wx(F.altar), wz(LANE_Y), 1.35);
    R.all(F).forEach((g, i) => (g === F.great ? [[F.altar - 4, 34, Glyphs.FORMULA[i].slice(0, 2), false]] : [[g.x - 13, -KF.side + 8, [Glyphs.FORMULA[i][0]], true], [g.x - 13, KF.side - 8, [Glyphs.FORMULA[i][1]], false]]).forEach(([x, dy, lines, right], j) => {
      const id = 's' + i + j, fresh = !grown.has(id), o = plant(id, 'stele', wx(x), wz(LANE_Y + dy), 1.55, 2, -0.62); if (fresh) o.add(Glyphs.face(lines, right));
      const lit = F.at === i && F.who && ['read', 'ask', 'blank', 'joke'].includes(F.state); if (lit) { P.lamp(o.position.x, 2.4, o.position.z + 1.4, '#7df0c8', 0.7, 7); P.ring(o.position.x, o.position.z, 1.9, 0.12, '#7df0c8', 0.6 + 0.3 * Math.sin(P.T * 4)); }
    }));
    for (const [id, o] of grown) if (o.userData.seen < stand.userData.t - 1) { stand.remove(o); grown.delete(id); } return true;
  }
  /* Thor: his three pillars, the horn, and the one who holds on (docs/20). Sculptures of Uppsala (js3d/uppsala3d.js). */
  const POST = { k: 2, tall: 3.8 }, FLY = 3.1; let beast = null; const WOLF = 3.0; let iron = null, asking = false, blows = [], hung = null, wake = [];
  function smithy() { if (!asking) { asking = true; Uppsala3D.sculpted().then((l) => { iron = l; }, () => { asking = false; }); } if (!iron) return false; if (!stand) { stand = new THREE.Group(); stand.userData.t = 0; } if (stand.parent !== scene) scene.add(stand); stand.userData.t++; return true; }
  /* Both hands on the handle, the body streaming behind. k: 0 on his feet, 1 in full flight ; x, y, z: his hands. */
  function hang(b, x, y, z, k, T) {
    const o = b.o, m = o.model; if (!m) return; if (!hung || hung.o !== o) { let_(); hung = { o: o, x: m.position.x, y: m.position.y, order: m.rotation.order, arms: Pails3D.limbs(m) }; }
    const a = k * (1.12 + 0.06 * Math.sin(T * 9)), far = b.h * (1 - 0.06 * k); m.rotation.order = 'ZYX'; m.rotation.z = -a; m.position.x = hung.x + x - b.x - Math.sin(a) * far; m.position.y = hung.y + Math.max(0, y - Math.cos(a) * far) * k; m.updateWorldMatrix(true, true);
    const at = new THREE.Vector3(x, y, z), pole = new THREE.Vector3(0, -1, 0); if (hung.arms.l && hung.arms.r) { Uppsala3D.grip(hung.arms.l.slice(0, 3), at.clone().setZ(z - 0.12), pole.clone().setZ(-0.7)); Uppsala3D.grip(hung.arms.r.slice(0, 3), at.clone().setZ(z + 0.12), pole.clone().setZ(0.7)); }
  }
  function let_() { if (!hung) return; const m = hung.o.model; if (m) { m.rotation.z = 0; m.rotation.order = hung.order; m.position.x = hung.x; m.position.y = hung.y; } hung = null; }
  /* Eris: her apple, the flag, and the trainee who carries it, posed by js3d/trainee3d.js. */
  let strife = null, called = false, held3 = null; const paw = new THREE.Vector3();
  function orchard() { if (!called) { called = true; Delphes3D.discord().then((l) => { strife = l; }, () => { called = false; }); } if (!stand) { stand = new THREE.Group(); stand.userData.t = 0; } if (stand.parent !== scene) scene.add(stand); stand.userData.t++; if (!strife) return false; kit = kit || []; kit[4] = strife; return true; }
  const DRAW = {
    pomme(F, P, dt) {
      const k = FEATS.pomme, R = FEAT_RULES.pomme, T = P.T, real = orchard(), M = held3 && held3.F === F ? held3 : (held3 = { F: F, size: F.size, x: wx(F.x), roll: 0, kick: 0, was: F.quiet, legs: 0, ux: null, body: null, of: null }), u = F.who, b = u && P.where(u.id);
      M.size += (F.size - M.size) * Math.min(1, dt * 7); if (F.quiet < M.was) M.kick = 1; M.was = F.quiet; M.kick = Math.max(0, M.kick - dt * 3.2); const r = R.body({ size: M.size }) * MAP.sx, puff = 1 + 0.09 * M.kick * Math.sin(M.kick * 9);
      if (b && b.o.model && F.help) {   // the trainee
        if (M.of !== b.o) { M.of = b.o; M.body = Trainee3D.limbs(b.o.model); M.ux = b.x; } const d = Math.abs(b.x - M.ux); M.ux = b.x; b.o.model.getWorldScale(paw); M.legs += d / (1.41 * paw.y); const move = dt > 0 ? d / dt > 0.25 : M.moved; M.moved = move;
        Trainee3D.pose(M.body, F.down > 0 ? 'stun' : F.state === 'carry' ? (move ? 'carry' : 'hold') : move ? 'sneak' : 'stand', dt, { p: M.legs }); b.o.model.updateMatrixWorld(true);
      }
      if (b) P.ring(b.x, b.z, b.r * 1.3, 0.12, F.truce > 0 ? '#d6f0a0' : GOLD, 0.95);
      const o = real && plant('apple', 'pomme', 0, 0, r * puff, 4); let X = wx(F.x), Y = r * 0.93, Z = wz(F.y);
      if (F.at === 'held' && b) {
        const way = u.x > F.home + 1 ? -1 : 1; if (M.body && F.help) { Trainee3D.hands(M.body, paw); b.o.model.localToWorld(paw); X = paw.x + way * r * 0.72; Y = Math.max(r * 0.95, paw.y + r * 0.35); Z = paw.z; } else { X = b.x + way * (b.r * 0.5 + r); Y = Math.max(r * 0.95, b.mid); Z = b.z; }
        M.roll = 0; if (F.truce <= 0) P.ring(b.x, b.z, k.near * MAP.sx, 0.07, M.kick > 0 ? '#ff6a4a' : '#ffd98a', 0.25 + 0.6 * M.kick);
      } else { M.roll -= (X - M.x) / Math.max(0.3, r); if (!F.roll) M.roll *= Math.exp(-dt * 5); P.ring(X, wz(LANE_Y), k.r * MAP.sx, 0.09, M.kick > 0 ? '#ff6a4a' : '#ffd98a', 0.3 + 0.6 * M.kick); if (R.small(F) && !F.roll) P.ring(X, Z, r * 1.5 + 0.12 * Math.sin(T * 5), 0.12, GOLD, 0.95); }
      M.x = X; if (o) { o.position.set(X, Y, Z); o.rotation.set(0.08 * Math.sin(T * 1.3) * (F.at === 'held' ? 1 : 0.2), 0.25 * Math.sin(T * 0.4), M.roll + 0.05 * M.kick * Math.sin(T * 40)); } else P.put('ball', '#efb63e', 1, 'lit', X, Y, Z, r, r, r);
      P.lamp(X, Y + r + 0.6, Z + r + 0.6, '#ffd98a', 0.5, 5 + r * 2); if (M.kick > 0) P.sparks(X, Y, Z + r * 0.6, 12, 1 - M.kick, 0.9, 3 + r * 2, '#ff8a5a', F.x | 0, 7, 0.14);
      if (F.at === 'road' && !F.roll && F.quiet > k.calm && R.bored(F) && F.size > 1) for (let i = 0; i < 7; i++) { const q = (T * 0.5 + i / 7) % 1, a = i * 2.4 + T * 0.3; P.put('ico', '#fff0b8', 1 - q, 'glow', X + Math.cos(a) * r * (1.25 - q * 0.6), Y + (q - 0.3) * r * 1.3, Z + Math.sin(a) * r * (1.25 - q * 0.6), 0.07, 0.07, 0.07); }
      if (F.truce > 0 && b) { const w = k.truce.r * MAP.sx, a = Math.min(1, F.truce); P.ring(b.x, b.z, w, 0.18, '#cfe89a', 0.9 * a); P.disc(b.x, b.z, w, '#b9dc80', 0.14 * a, 'add'); }
      const aim = spot('flag'), at = aim ? aim.X : F.flag != null ? wx(F.flag) : null;
      if (at != null) { if (real) { const f = plant('flag', 'fanion', at, wz(LANE_Y - 26), 1.15, 4); f.rotation.y = 0.16 * Math.sin(T * 1.7); } P.seg(at, 0.12, wz(LANE_Y - 24), at, 0.12, wz(LANE_Y + 24), 0.1, '#e0443a', aim ? 0.95 : 0.55, 'glow'); }
      if (real) for (const [id, q] of grown) if (q.userData.seen < stand.userData.t - 1) { stand.remove(q); grown.delete(id); }
    },
    renvoi(F, P) {
      const R = FEAT_RULES.renvoi, z = wz(LANE_Y), ax = wx(F.altar), T = P.T, gold = F.help >= 4, col = gold ? '#ffcf5a' : '#c98f3c', real = armory(), disc = (x, y, Z, turn, k) => { if (!real) return; const o = plant('shield', gold ? 'egide' : 'bouclier', x, Z, 1.9 * k, 3); o.visible = true; o.position.y = y; o.rotation.set(-1.15, 0, -turn, 'ZXY'); };   // it looks up, towards the cloud, and a little towards the player
      if (real) { plant('altar', 'foudre', ax, z, 0.95, 3); const o = grown.get('shield'); if (o) o.visible = false; } P.ring(ax, z, 2.6, 0.09, '#b9a8ff', 0.6);
      for (let i = 0; i < K(F).want; i++) P.put('ico', i < F.back ? '#ffe08a' : '#6a6480', 1, i < F.back ? 'glow' : 'lit', ax + (i - (K(F).want - 1) / 2) * 0.8, 3.2, z, 0.22, 0.22, 0.22);
      const u = F.who, b = u && P.where(u.id), o = F.bolt, up = R.raised(F); if (b) { const top = b.mid + b.h * 0.5 + 0.35; disc(b.x, top, b.z, up ? F.turn * Math.PI / 180 : 0.25, 1); P.ring(b.x, b.z, b.r * 1.3, 0.12, col, 0.95); if (up) P.lamp(b.x, top + 1, b.z + 1, '#c9b8ff', 0.8, 8); } else if (F.at === 'home') { const X = wx(F.home); disc(X, 1.1 + 0.08 * Math.sin(T * 2), z - 1, 1.2, 1.1); P.ring(X, z - 1, 1.3, 0.1, col, 0.8); }
      if (o && (F.help >= 1 || up)) { const X = wx(o.x), r = K(F).r * MAP.sx, k = P.cl(o.left / o.all); P.ring(X, z, r, 0.12, '#b9a8ff', 0.85); P.ring(X, z, r * k, 0.2, '#fff3c0', 0.9); P.disc(X, z, r, '#8a7ad0', 0.18, 'add'); }
      const s = F.shot; if (s && s.t < 0.9) { const X = wx(s.x), a = 1 - s.t / 0.9, y0 = 2.4, y1 = s.good ? 1.9 : s.out > R.way(F, s.x) ? 0.1 : 9, X1 = s.good ? ax : X + (ax - X) * 0.6; let px = X, py = y0; for (let i = 1; i <= 9; i++) { const q = i / 9, nx = X + (X1 - X) * q, ny = y0 + (y1 - y0) * q + (i < 9 ? Math.sin(q * Math.PI) * 1.6 + (P.rnd(i + Math.floor(s.t * 24) * 11) - 0.5) * 1.3 : 0); P.seg(px, py, z, nx, ny, z, 0.2, '#b9a8ff', 0.5 * a, 'add'); P.seg(px, py, z, nx, ny, z, 0.08, '#ffffff', a, 'glow'); px = nx; py = ny; }
        if (s.good) { P.ring(ax, z, 2 + s.t * 5, 0.3, '#ffe08a', a); P.lamp(ax, 3, z + 2, '#d9ccff', a, 14); } }
    },
    marteau(F, P, dt) {
      const real = smithy(), T = P.T, k = FEATS.marteau, z = (y) => wz(LANE_Y + y * k.lane), ice = '#9fe4ff';
      F.posts.forEach((p, i) => {
        const X = wx(p.x), Z = z(p.y); if (p.down) { if (real) for (let j = 0; j < 5; j++) { const o = plant('e' + i + j, 'eclat', X + (P.rnd(i * 5 + j) - 0.2) * 2.2, Z + (P.rnd(i * 5 + j + 30) - 0.5) * 1.6, 1.2 + P.rnd(j + 7) * 1.2, 'fer', j * 1.9); o.rotation.z = 1.2 * P.rnd(j); } return; }
        if (real) plant('p' + i, 'pilier', X, Z, POST.k, 'fer'); else { P.put('cyl', '#30343d', 1, 'lit', X, POST.tall / 2, Z, 0.24, POST.tall, 0.24); }
        P.ring(X, Z, k.wide * k.lane * MAP.sz + 0.35, 0.08, ice, F.state === 'ride' ? 0.95 : 0.45);
      });
      const wall = F.posts.find((p) => !p.down); if (wall) { const X = wx(wall.x); for (let i = 0; i < 9; i++) { const q = -1 + i / 4.5, j = (n) => (P.rnd(n + Math.floor(T * 9) * 0.37) - 0.5) * 0.7; P.seg(X + j(i), 0.25, z(q * 1.55), X + j(i + 1), 0.25, z((q + 0.222) * 1.55), 0.05, ice, 0.6, 'glow'); } }   // the lightning that closes the road
      const h = F.h, u = F.who, b = u && P.where(u.id), ride = F.state === 'ride' && b;
      if (h && u && F.state === 'free') { const X = wx(h.x), Z = wz(h.y); P.ring(X, Z, 2.1 + 0.15 * Math.sin(T * 6), 0.14, GOLD, 0.95); P.disc(X, Z, 2.1, GOLD, 0.12, 'add'); }
      if (F.horn) { const X = wx(F.horn.x), Z = wz(F.horn.y); if (real) { const o = plant('horn', 'corne', X, Z, 2.6, 'fer', T * 0.6); o.position.y = 0.35 + 0.08 * Math.sin(T * 3); } P.ring(X, Z, k.reach * MAP.sx * P.cl(F.left / k.wait), 0.14, GOLD, 0.95); P.lamp(X, 2, Z + 1, '#ffd98a', 0.6, 7); }
      if (b) { P.tint(b.o, '#ffcf7a', 0.22 + 0.06 * Math.sin(T * 3)); if (!ride) P.ring(b.x, b.z, b.r * 1.35, 0.13, GOLD, 0.95); if (F.state === 'run' && h) P.seg(b.x, 0.1, b.z, wx(h.x), 0.1, wz(h.y), 0.05, GOLD, 0.7, 'glow'); }
      if (!ride) { let_(); wake.length = 0; if (F.state !== 'ride') bent = null; }
      else {
        const R = F.ride, up = P.out(P.cl(R.t / k.lift)), x = b.x, y = 1 + (FLY - 1) * up + 0.08 * Math.sin(T * 13), Z = b.z, end = wx(world.players.right.sanctuaire.x - k.end);
        hang(b, x, y - 0.1, Z, up, T); P.prop('mjolnir', x + 0.62 + 0.25 * up, y + 0.12, Z - 0.3, 1, 1, 1, 0, 0, -0.3 - 1.27 * up); P.lamp(x + 1.4, y + 1, Z + 2, '#7fd8ff', 2, 13);
        P.ring(x, Z, 0.8, 0.1, ice, 0.9); P.disc(x, Z, 0.8, '#0d1c28', 0.4); for (let i = 0; i < 4; i++) P.seg(x - 1.4 - i * 0.9, y - 0.3 + 0.5 * Math.sin(T * 7 + i * 2), Z + (i - 1.5) * 0.35, x - 3.6 - i * 1.3, y - 0.4 + 0.4 * Math.sin(T * 6 + i), Z + (i - 1.5) * 0.5, 0.035, '#cfeeff', 0.5 * up, 'glow');
        if (F.help >= 4) for (let q = x + 1.6; q < end; q += 1.5) P.seg(q, 0.12, Z, q + 0.8, 0.12, Z, 0.09, ice, 0.85, 'glow');   // where it goes if nothing changes
        if (F.help >= 3) P.ring(x, z(R.to), 0.34, 0.12, GOLD, 0.9);   // where he leans
        if (dt > 0) panCamera((x + visibleWorldW() * 0.26 - panX) * Math.min(1, dt * 3), 0); point();
      }
      if (F.news && F.news.k === 'broken' && blows.n !== F.news.n) { blows.n = F.news.n; const q = F.posts.find((o) => o.down && Math.abs(o.x - F.news.x) < 1); if (q) { blows.push({ x: wx(q.x), z: z(q.y), t: 0 }); addShake(6); } }
      for (let i = blows.length - 1; i >= 0; i--) { const e = blows[i]; e.t += dt; if (e.t > 1) { blows.splice(i, 1); continue; } P.sparks(e.x, 1.6, e.z, 26, e.t, 0.95, 8, '#ffe0a0', 5, 14, 0.18); P.sparks(e.x, 1.4, e.z, 16, e.t, 1, 7, '#3b404b', 8, 14, 0.34, 'lit'); P.ring(e.x, e.z, 0.5 + 5 * P.out(e.t / 0.6), 0.4, '#d9f4ff', 1 - e.t); }
      if (real) for (const [id, o] of grown) if (o.userData.seen < stand.userData.t - 1) { stand.remove(o); grown.delete(id); }
    },
    offrandes(F, P) {
      const K = FEATS.offrandes, z = wz(LANE_Y), ax = wx(F.altar), T = P.T, thing = (k, x, y, Z, s) => {
        const ball = (dx, dy, dz, r, col) => P.put('ball', col, 1, 'lit', x + dx * s, y + dy * s, Z + dz * s, r * s, r * s, r * s);
        if (k === 'dattes' || k === 'raisin') { const col = k === 'dattes' ? '#a8501f' : '#5b2f7d'; for (let i = 0; i < 7; i++) ball((P.rnd(i) - 0.5) * 0.5, 0.18 + P.rnd(i + 9) * 0.35, (P.rnd(i + 20) - 0.5) * 0.5, 0.15, col); } else if (k === 'figues') for (let i = 0; i < 4; i++) ball((i % 2 - 0.5) * 0.36, 0.2, ((i >> 1) - 0.5) * 0.36, 0.2, '#6d3f78');
        else if (k === 'miel') { P.put('cyl', '#b5653a', 1, 'lit', x, y + 0.28 * s, Z, 0.26 * s, 0.5 * s, 0.26 * s); P.put('ball', '#f0b02e', 1, 'lit', x, y + 0.54 * s, Z, 0.22 * s, 0.1 * s, 0.22 * s); } else if (k === 'poisson') { P.put('ball', '#8fb0bd', 1, 'lit', x, y + 0.2 * s, Z, 0.5 * s, 0.18 * s, 0.14 * s); P.put('cone', '#7595a2', 1, 'lit', x - 0.55 * s, y + 0.2 * s, Z, 0.2 * s, 0.3 * s, 0.08 * s, 0, 0, -1.57); }
        else if (k === 'laitue') for (let i = 0; i < 6; i++) P.put('cone', i % 2 ? '#6fae4a' : '#8cc763', 1, 'lit', x + Math.cos(i) * 0.14 * s, y + 0.4 * s, Z + Math.sin(i) * 0.14 * s, 0.16 * s, 0.8 * s, 0.16 * s, Math.sin(i) * 0.25, 0, -Math.cos(i) * 0.25);
        else { const blue = k === 'lotus'; P.put('cyl', '#5d8a3c', 1, 'lit', x, y + 0.35 * s, Z, 0.05 * s, 0.7 * s, 0.05 * s); for (let i = 0; i < 8; i++) { const q = i * 0.785; P.put('cone', blue ? '#6f9cf0' : '#9cc45c', 1, 'lit', x + Math.cos(q) * 0.18 * s, y + 0.82 * s, Z + Math.sin(q) * 0.18 * s, 0.1 * s, 0.45 * s, 0.1 * s, Math.sin(q) * 0.6, 0, -Math.cos(q) * 0.6); } }
      };
      const real = sculptures(F); if (!real) { P.put('cyl', '#efe6d2', 1, 'lit', ax, 0.3, z, 1.5, 0.6, 1.5); P.put('cyl', '#fbf4e2', 1, 'lit', ax, 0.65, z, 0.8, 0.16, 0.8); for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; P.put('box', '#e3d7bd', 1, 'lit', ax + Math.cos(q) * 1.75, 0.28, z + Math.sin(q) * 1.75, i % 2 ? 1.3 : 0.8, 0.5, i % 2 ? 0.8 : 1.3); } }   // the altar of Abu Ghurob: a disc between four signs hotep
      P.ring(ax, z, 2.6, 0.08, '#ffe08a', 0.55); P.ring(ax, z, 2.6 * P.cl(F.hotep / 100), 0.2, GOLD, 0.95); P.disc(ax, z, 2.6, '#ffd25a', 0.1 + 0.2 * F.hotep / 100, 'add');
      for (const q of F.finds) { const x = wx(q.x), Z = wz(q.y), k = P.cl(q.left / 5); if (!real || q.k === 'dattes') thing(q.k, x, 0.05 + 0.06 * Math.sin(T * 3 + q.id), Z, 1.25); P.ring(x, Z, 1, 0.08, '#ffe9b0', 0.75 * k); }
      for (const g of F.grove) { const x = wx(g.x), Z = wz(g.y), ripe = g.grow <= 0; if (ripe) { if (!real) thing(g.k, x, 0.05 + 0.06 * Math.sin(T * 3 + g.id), Z, 1.35); P.ring(x, Z, 1.1, 0.1, '#9be08a', 0.9); } else P.ring(x, Z, 1.1 * P.cl(1 - g.grow / K.grove.ripe), 0.08, '#6f9c5c', 0.7); }
      for (const l of F.loads) { const b = P.where(l.u.id); if (b) thing(l.k, b.x, b.mid + b.h * 0.5 + 0.2, b.z, 0.9); }
      const u = F.who, b = u && P.where(u.id); if (!b) return; const pure = F.state === 'altar' || F.state === 'return';
      P.tint(b.o, pure ? '#ffffff' : '#7a5a34', pure ? 0.45 : 0.3); P.ring(b.x, b.z, b.r * 1.3, 0.1, pure ? '#ffffff' : '#c9a26a', 0.9); const y = b.mid + b.h * 0.5 + 0.15;
      if (F.state === 'bath') for (let i = 0; i < 3; i++) { const k = (T * 0.8 + i / 3) % 1; P.ring(b.x, b.z, 0.6 + k * 1.6, 0.08, '#bfe6ff', 1 - k); }
      if (F.tray.length) { Pails3D.tray(u, y - 0.08, 0.75); if (real) plant('tray', 'plateau', b.x, b.z, 1.7).position.y = y - 0.08; else P.put('cyl', '#d9b36a', 1, 'lit', b.x, y, b.z, 0.75, 0.08, 0.75); F.tray.forEach((k, i) => thing(k, b.x + (i - (F.tray.length - 1) / 2) * 0.5, y + 0.05, b.z, 0.6)); } else Pails3D.tray(null);
    },
    crosse(F, P) {
      const real = guard(F, P), T = P.T, z = wz(LANE_Y), C = F.crook, ax = wx(F.altar), R = FEAT_RULES.crosse, green = '#7df0c8';
      let x = ax, y = 1.55, Z = z, k = 1.15, tilt = 0, b = C.u && P.where(C.u.id); if (b) { x = b.x + b.r * 0.7; Z = b.z; y = 0.2; k = Math.max(1.1, (b.mid + b.h * 0.5) / 1.6); P.ring(b.x, b.z, b.r * 1.3, 0.12, GOLD, 0.95); } else if (C.at === 'down') { x = wx(C.x); Z = wz(C.y); y = 0.3; tilt = 1.35; P.ring(x, Z, FEATS.crosse.reach * MAP.sx * P.cl(C.left / FEATS.crosse.wait), 0.16, GOLD, 0.95); }
      if (real) { const o = plant('crook', 'crosse', x, Z, k, 2); o.position.y = y; o.rotation.set(tilt, C.at === 'altar' ? T * 0.6 : 0, 0); } else P.put('cyl', GOLD, 1, 'lit', x, y + 0.9 * k, Z, 0.08, 1.8 * k, 0.08);
      if (C.at !== 'altar') P.lamp(x, y + 1.6, Z + 1, '#ffd98a', 0.6, 7); else { P.ring(ax, z, 2.4, 0.09, GOLD, 0.6 + 0.2 * Math.sin(T * 2)); P.disc(ax, z, 2.4, GOLD, 0.06, 'add'); }
      R.all(F).forEach((g, i) => { for (const q of g.towers) { if (q.dead) continue; const X = wx(q.x), Q = wz(q.y); if (g.open) P.ring(X, Q, 2.6, 0.1, green, 0.55); else if (F.at === i && ['ask', 'blank'].includes(F.state)) for (let n = 0; n < 9; n++) { const h = (T * 0.22 + n / 9) % 1, a = n * 2.4 + T * 0.3; P.put('ball', '#cfe9dd', 0.34 * (1 - h) * P.cl(h * 6), 'fade', X + Math.cos(a) * (1.4 + h * 1.5), 0.6 + h * 5, Q + Math.sin(a) * (1.4 + h * 1.2), 0.5 + h * 1.3, 0.4 + h, 0.5 + h * 1.3); } } });
      const u = F.who, w = u && P.where(u.id); if (!w) return; P.tint(w.o, '#ffffff', 0.4); P.ring(w.x, w.z, w.r * 1.3, 0.1, green, 0.9);
      if (F.state === 'read' || F.state === 'ask') { const g = R.all(F)[F.at]; for (const q of g.towers) for (let n = 0; n < 6; n++) { const h = (T * 0.7 + n / 6) % 1; P.put('ball', green, 0.9 * Math.sin(h * Math.PI), 'glow', w.x + (wx(q.x) - w.x) * h, w.mid + 1.2 + Math.sin(h * Math.PI) * 2.2, w.z + (wz(q.y) - w.z) * h, 0.12, 0.12, 0.12); } }   // sia: what is understood without a word
    },
    biere(F, P) {
      for (const j of F.jars) {
        const x = wx(j.x), z = wz(LANE_Y), red = j.fed >= FEATS.biere.dead, beer = red ? '#c22a1e' : j.fed ? '#d9803a' : '#e6b850', k = red ? P.cl(j.drink / FEATS.biere.drink) : 1;
        P.put('ball', '#b0683a', 1, 'lit', x, 0.75, z, 0.72, 0.8, 0.72); P.put('cyl', '#8a4a28', 1, 'lit', x, 1.45, z, 0.42, 0.4, 0.42); P.put('cyl', '#c98a5a', 1, 'lit', x, 1.68, z, 0.52, 0.1, 0.52); P.put('cyl', beer, 1, 'glow', x, 1.74, z, 0.4, 0.05, 0.4);
        P.disc(x, z, 1.2, beer, 0.5); P.ring(x, z, FEATS.biere.r * MAP.sx, 0.1, red ? '#ff5a44' : '#ffe08a', 0.75);
        for (let i = 0; i < FEATS.biere.dead; i++) P.put('ico', i < j.fed ? '#ff4a34' : '#e9dcc0', 1, 'glow', x + (i - 1) * 0.55, 2.5, z, 0.17, 0.17, 0.17);
        if (red) { for (let i = 0; i < 7; i++) { const q = (P.T * 0.9 + i / 7) % 1; P.put('ball', '#e23a26', 1, 'glow', x + Math.sin(q * 7 + i) * 0.35, 1.8 + q * 5, z, 0.14 * (1 - q), 0.2 * (1 - q), 0.14 * (1 - q)); } P.lamp(x, 3, z + 1, '#ff4a34', 1 - k * 0.4, 8); }   // she drinks: it goes up to her
      }
    },
    /* Fenrir: the creature of the game, half as big again. Asleep, he lies as the dead do, and breathes. */
    liens(F, P, dt) {
      const k = FEATS.liens, W = F.wolf, T = P.T, real = smithy(), X = wx(W.x), z = wz(LANE_Y), u = F.who, b = u && P.where(u.id); if (!real) return;
      if (!beast) { beast = { g: null }; Uppsala3D.beast().then((f) => { const m = THREE.SkeletonUtils.clone(f.scene), g = new THREE.Group(), mix = new THREE.AnimationMixer(m), clip = {}; m.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.frustumCulled = false; } }); m.scale.setScalar(WOLF); g.add(m); for (const a of f.animations) clip[a.name] = mix.clipAction(a); beast = { g: g, m: m, mix: mix, clip: clip, on: '', turn: Math.PI / 2, x: X, neck: m.getObjectByName('Neck') || m.getObjectByName('Neck2'), jaw: m.getObjectByName('Jaw') }; }, () => { beast = null; }); }
      if (beast.g) {
        const B = beast, sleep = W.state === 'full', pull = W.state === 'strain', held = W.state === 'held', want = sleep ? 'Death' : W.state === 'eat' ? 'Attack' : pull || W.state === 'roam' ? 'Walk' : 'Idle'; if (B.g.parent !== stand) stand.add(B.g);
        if (B.on !== want) { const old = B.clip[B.on], a = B.clip[want]; B.on = want; a.reset(); a.enabled = true; a.setLoop(want === 'Death' ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.play(); if (old) old.crossFadeTo(a, 0.25, false); }
        const speed = want === 'Walk' ? (pull ? 2.6 : W.prey ? 1.9 : 0.9) : 1; B.mix.update(dt * speed); let d = (W.side > 0 ? Math.PI / 2 : -Math.PI / 2) - B.turn; B.turn += d * Math.min(1, dt * 9); B.x += (X - B.x) * Math.min(1, dt * 14);
        B.g.position.set(B.x + (pull ? 0.12 * Math.sin(T * 41) : 0), 0, z); B.g.rotation.set(0, B.turn + (pull ? 0.12 * Math.sin(T * 17) : 0), 0); B.m.scale.setScalar(WOLF * (sleep ? 1 + 0.018 * Math.sin(T * 2.2) : 1)); if (held && F.hand && B.jaw) B.jaw.rotateX(-0.45); B.g.updateMatrixWorld(true);
        const neck = B.neck ? B.neck.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(B.x, 3, z), side = W.side > 0 ? 1 : -1, links = (ax, ay, az, bx, by, bz, id, sag, share) => { const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay, bz - az) / 0.52)); for (let i = 0; i < n * share; i++) { const q = (i + 0.5) / n, o = plant(id + i, 'chainon', 0, 0, F.stage ? 2.5 : 1.9, 'fer'); o.position.set(ax + (bx - ax) * q, ay + (by - ay) * q - sag * Math.sin(q * Math.PI), az + (bz - az) * q); o.rotation.set(i % 2 ? Math.PI / 2 : 0, Math.atan2(-(bz - az), bx - ax), Math.atan2(by - ay, Math.hypot(bx - ax, bz - az)), 'YZX'); } };
        if (F.state === 'tie' && b) links(b.x, b.mid + 0.3, b.z + 0.2, neck.x, neck.y, z + 0.9, 'l', 0.7, P.cl(1.15 - F.left / k.tie[F.stage]));
        if (pull && F.state !== 'done') { const silk = F.stage === 2; for (const s of [-1, 1]) { const ax = B.x - side * 3.4, az = z + s * 2.4, j = 0.15 * Math.sin(T * 38 + s); if (silk) P.seg(ax, 0.1, az, neck.x, neck.y + j, z, 0.07, '#efe3ff', 0.95, 'glow'); else { links(ax, 0.1, az, neck.x, neck.y + j, z + s * 0.5, 'l' + s, 0.1, 1); } P.ring(ax, az, 0.6, 0.14, '#cfc6b4', 0.8); } P.ring(B.x, z, k.shock * MAP.sx * P.cl(1 - W.left / k.strain), 0.16, '#ff7a5a', 0.7); }
        if (W.state === 'bound' || (F.state === 'pledge' && b)) { const all = W.state === 'bound' ? 1 : F.hand.k, n = 40; let p = null; for (let i = 0; i <= n * all; i++) { const q = i / n, a = q * Math.PI * 7 + 0.6, c = new THREE.Vector3(B.x + side * (1.9 - 3.6 * q), neck.y * 0.72 + 1.0 * Math.cos(a) * (1.05 - 0.3 * q), z + 1.0 * Math.sin(a)); if (p) P.seg(p.x, p.y, p.z, c.x, c.y, c.z, 0.085, i % 2 ? '#f6eeff' : '#d9c3ff', 0.95, 'glow'); p = c; } P.lamp(B.x, 3, z + 2, '#e6d6ff', 0.6 + 0.5 * all, 10); }
        if (W.state === 'roam' && F.state === 'run' && F.help < 1) P.ring(B.x, z, k.hear * MAP.sx, 0.1, '#ff7a5a', 0.75);
        if (sleep) P.ring(B.x, z, 3.1 * P.cl(W.left / k.nap), 0.14, '#9fe4ff', 0.95); else if (W.state === 'roam') P.ring(B.x, z, 2.6, 0.12, '#ff5a44', 0.55);
        if (F.news && F.news.n !== blows.n && ['snap', 'eaten', 'bound'].includes(F.news.k)) { blows.n = F.news.n; blows.push({ x: wx(F.news.x), z: z, t: 0, k: F.news.k }); if (F.news.k === 'snap') addShake(7); }
      }
      for (let i = blows.length - 1; i >= 0; i--) { const e = blows[i]; e.t += dt; if (e.t > 1) { blows.splice(i, 1); continue; } if (e.k === 'eaten') { P.sparks(e.x, 1.4, e.z + 0.6, 12, e.t, 0.6, 5, '#ff7a5a', 4, 10, 0.16); continue; } if (e.k === 'bound') { P.ring(e.x, e.z, 1 + 7 * P.out(e.t), 0.3, '#efe3ff', 1 - e.t); continue; } P.sparks(e.x, 2, e.z, 26, e.t, 1, 10, '#8a8f9c', 7, 14, 0.36, 'lit'); P.sparks(e.x, 2, e.z, 20, e.t, 0.9, 9, '#ffe0a0', 5, 14, 0.16); P.ring(e.x, e.z, k.shock * MAP.sx * P.out(e.t / 0.5), 0.4, '#ff9a7a', 1 - e.t); }
      if (F.horn) { const hx = wx(F.horn.x), hz = wz(F.horn.y), o = plant('horn', 'corne', hx, hz, 2.6, 'fer', T * 0.6); o.position.y = 0.35 + 0.08 * Math.sin(T * 3); P.ring(hx, hz, FEATS.serment.reach * MAP.sx * P.cl(F.left / FEATS.serment.wait), 0.14, GOLD, 0.95); P.lamp(hx, 2, hz + 1, '#ffd98a', 0.6, 7); }
      if (b) { P.tint(b.o, '#ffcf7a', 0.22 + 0.06 * Math.sin(T * 3)); P.ring(b.x, b.z, b.r * 1.35, 0.13, GOLD, 0.95); if (F.state === 'run') P.seg(b.x, 0.1, b.z, X, 0.1, z, 0.05, GOLD, 0.7, 'glow'); }
      for (const [id, o] of grown) if (o.userData.seen < stand.userData.t - 1) { stand.remove(o); grown.delete(id); }
    },
    pluies(F, P) {
      const hill = (x, y, z, r, o) => { P.put('cone', '#7a6a4e', o, 'lit', x, y - 0.55, z, r * 0.8, 1.7, r * 0.72, Math.PI, 0, 0); P.put('ball', '#5f8a3c', o, 'lit', x, y + 0.35, z, r, 0.85, r * 0.8); P.put('ball', '#719c48', o, 'lit', x - r * 0.25, y + 0.95, z, r * 0.5, 0.75, r * 0.42); for (let i = 0; i < 6; i++) { const a = i * 1.05; P.put('cone', '#3f6b2c', o, 'lit', x + Math.cos(a) * r * 0.6, y + 1.35, z + Math.sin(a) * r * 0.42, 0.28, 0.95, 0.28); } };
      const r = FEATS.pluies.r * MAP.sx, u = F.mark && P.where(F.mark); if (F.hill) { const x = wx(F.hill.x), z = wz(LANE_Y); F.up = Math.min(1, (F.up || 0) + 0.07); hill(x, 1 + 4.6 * P.out(F.up), z, r * 0.86, 1); P.ring(x, z, r, 0.12, F.hill.ok ? '#8fe08a' : '#ff7a5a', 0.9); P.disc(x, z, r, '#1c2a18', 0.3); } else F.up = 0;
      if (u) for (let i = 0; i < 26; i++) { const q = (P.T * 1.6 + P.rnd(i)) % 1, a = P.rnd(i + 9) * 6.28, d = 3.4 * Math.sqrt(P.rnd(i + 30)), y = 8 - q * 8; if (F.hill && y < 5.5) continue; P.put('rod', '#a8d4ff', 0.7, 'fade', u.x + Math.cos(a) * d, y, u.z + Math.sin(a) * d, 0.025, 0.6, 0.025); }
      const a = spot('hill'); if (a) { P.ring(a.X, wz(LANE_Y), r, 0.14, '#8fe08a', 0.9); P.disc(a.X, wz(LANE_Y), r, '#8fe08a', 0.16); }
    },
    feux(F, P) {   // the hearth of each fire has its shape in the rite: round, square, half-moon. They all look round to who has not learnt them
      if (!F.lit) return; const K = FEATS.feux, z = wz(LANE_Y), T = P.T;
      for (let n = 0; n < F.fires.length; n++) {
        const f = F.fires[n], kind = F.help >= 2 ? f.kind : 'foyer', x = wx(f.x), R = (f.o ? f.o.r : powerDef(world.players.right, world.trial.def.power).radius) * MAP.sx + 0.9, brick = (X, Z, a, i) => P.put('box', i % 2 ? '#a4553b' : '#8c4430', 1, 'lit', X, 0.2, Z, 0.95, 0.42, 0.5, 0, a, 0);
        if (kind === 'offrandes') { const m = Math.round(R * 1.7); for (let s = 0; s < 4; s++) for (let i = 0; i < m; i++) { const q = -R + (i + 0.5) * 2 * R / m, a = s * Math.PI / 2, c = Math.cos(a), d = Math.sin(a); brick(x + q * c - R * d, z + (q * d + R * c), -a, i); } }
        else { const half = kind === 'ancetres', span = half ? Math.PI : Math.PI * 2, m = Math.round(R * span / 1.05), l = Math.round(R * 1.9); for (let i = 0; i < m; i++) { const a = (i + 0.5) / m * span; brick(x + Math.cos(a) * R, z + Math.sin(a) * R, Math.PI / 2 - a, i); } if (half) for (let i = 0; i < l; i++) brick(x - R + (i + 0.5) * 2 * R / l, z, 0, i); }
        if (f.ring) P.ring(x, z, R + 1.5, 1, '#1d1712', 0.85, 'fade');
        if (f.out) { P.disc(x, z, R - 0.4, '#2b2420', 0.7); if (!f.ring) { const k = 1 - P.cl(f.back / K.back); P.disc(x, z, (R - 0.6) * k, '#ff7a2e', 0.12 + 0.2 * k, 'add'); if (F.help >= 2) P.ring(x, z, (R - 0.5) * k, 0.2, '#ff9a4a', 0.95); } }
        else if (f.full > 0) for (let i = 0; i < K.gorge; i++) P.put('ball', i < Math.ceil(f.full) ? '#ffd25a' : '#5a4636', 1, i < Math.ceil(f.full) ? 'glow' : 'lit', x + (i - (K.gorge - 1) / 2) * 0.75, 6.2, z, 0.25, 0.3, 0.25);
        else if (F.help >= 2 && K.starve[f.kind]) P.ring(x, z, (R - 0.5) * P.cl(f.left / K.starve[f.kind]), 0.2, '#bfe6ff', 0.95);
        if (F.state === 'work' && F.job && F.job.i === n && F.job.k === 'ring') { const k = P.cl(1 - F.left / K.work.ring), m = 26; for (let i = 0; i < m; i++) if (i / m <= k) { const a = Math.PI - i / m * Math.PI * 2, h = 0.7 + 0.25 * Math.sin(T * 7 + i * 2.1); P.put('cone', i % 2 ? '#ffb24a' : '#ff7a2e', 1, 'glow', x + Math.cos(a) * (R + 1.5), h * 0.5, z + Math.sin(a) * (R + 1.5), 0.2, h, 0.2); } }
      }
      for (const id of ['butter', 'ring', 'feast']) { const a = spot(id); if (!a) continue; const f = F.fires.reduce((b, q) => (Math.abs(q.x - a.x) < Math.abs(b.x - a.x) ? q : b)), ok = Math.abs(f.x - a.x) <= K.reach, X = ok ? wx(f.x) : a.X; P.ring(X, z, ok ? CFG.agni.max * MAP.sx : 1, 0.2, ok ? '#ffe08a' : '#ff5a44', 0.95); }
    },
    promesse(F, P) {
      if (!F.ask) return; const z = wz(LANE_Y), a = spot('give'); for (const g of featGround(F)) { const ok = g[1] - g[0] >= F.ask.r * 2, X0 = wx(g[0]), X1 = wx(g[1]); for (const s of [-1, 1]) P.seg(X0, 0.12, z + s * RIM, X1, 0.12, z + s * RIM, 0.08, ok ? '#ffe08a' : '#ff7a5a', 1, 'glow'); }
      if (a) { const ok = featFits(F, a.x, F.ask.r), R = F.ask.r * MAP.sx; P.ring(a.X, z, R, 0.18, ok ? '#ffe08a' : '#ff5a44', 0.95); P.disc(a.X, z, R, ok ? '#ffcf6a' : '#ff5a44', 0.2); }
    },
    formes(F, P) {
      const b = P.where(F.who.id); if (!b) return; const top = b.mid + b.h * 0.5, W = FEATS.formes.weapons, w = W[F.list[F.i]], near = 1 - P.cl(F.left / 3), hue = { homme: '#e9dcc0', buffle: '#8a7ad0', lion: '#ffb24a', elephant: '#8fb4c8' }[F.form];
      P.tint(b.o, hue, F.form === 'homme' ? 0.05 : 0.4); P.ring(b.x, b.z, b.r * 1.4, 0.16, hue, 0.95); const y = top + 0.55, z = b.z + 0.1;
      if (F.form === 'buffle') for (const s of [-1, 1]) { P.seg(b.x + s * 0.15, y, z, b.x + s * 0.85, y + 0.15, z, 0.15, '#4a4160', 1, 'lit'); P.put('cone', '#cfc6e6', 1, 'lit', b.x + s * 0.95, y + 0.55, z, 0.14, 0.9, 0.14, 0, 0, s * 0.25); }
      if (F.form === 'lion') { for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; P.put('cone', i % 2 ? '#d9822b' : '#ffb24a', 1, 'lit', b.x + Math.cos(a) * 0.62, y + 0.35 + Math.sin(a) * 0.62, z, 0.2, 0.55, 0.12, 0, 0, a - Math.PI / 2); } P.put('ball', '#ffd98a', 1, 'lit', b.x, y + 0.35, z, 0.45, 0.45, 0.25); }
      if (F.form === 'elephant') { P.put('ball', '#8fa8b4', 1, 'lit', b.x, y + 0.5, z, 0.5, 0.5, 0.35); for (const s of [-1, 1]) { P.put('disc', '#a9c0ca', 1, 'lit', b.x + s * 0.72, y + 0.5, z, 0.42, 1, 0.5, Math.PI / 2, 0, 0); P.put('cone', '#fff6e0', 1, 'lit', b.x + s * 0.28, y + 0.02, z + 0.3, 0.09, 0.6, 0.09, 2.6, 0, 0); } P.seg(b.x, y + 0.35, z + 0.35, b.x + 0.1, y - 0.5, z + 0.6, 0.12, '#8fa8b4', 1, 'lit'); }
      const show = (name, X, Y, Z, k, rz) => { P.enter(X, Y, Z, 0, 0, rz || 0, k); P.arms[['trident', 'disque', 'epee', 'lance', 'arc', 'foudre', 'baton', 'hache'].indexOf(name)](); P.leave(); };
      const g = F.news && (F.news.k === 'held' || F.news.k === 'hit') ? F.news : null; if (g && F.shown !== g.n) { F.shown = g.n; F.blow = { w: g.w, ok: g.k === 'held', t: 0 }; }
      const e = F.blow; if (e && e.t < 0.7) { e.t += 1 / 60; const k = P.cl(e.t / 0.16); show(e.w, b.x + (e.ok ? P.out(P.cl((e.t - 0.16) / 0.5)) * 5 : 0), top + 6 * (1 - k) + (e.ok ? P.out(P.cl((e.t - 0.16) / 0.5)) * 4 : -0.6), z + 0.8, 1.7, Math.PI + (e.ok ? e.t * 9 : 0)); if (e.t > 0.16) { P.ring(b.x, b.z, b.r + 3 * P.out((e.t - 0.16) / 0.5), 0.3, e.ok ? '#ffe08a' : '#ff5a44', 1 - (e.t - 0.16) / 0.54); P.sparks(b.x, b.mid + 0.5, b.z + 0.5, 14, e.t - 0.16, 0.5, 6, e.ok ? '#ffe9a0' : '#ff5a44', 5, 9, 0.15); } if (!e.ok) P.tint(b.o, '#ff3a24', 0.7 * (1 - e.t / 0.7)); }
      else if (w) { show(w[0], b.x, top + 5.4 - near * 0.7, z, 1.35 + 0.25 * near, Math.PI); P.facing('disc', b.x, top + 5.4 - near * 0.7, z - 0.6, 1.9, '#ffb25a', 0.14 + 0.3 * near, 'add'); }
    },
    voeu(F, P) {
      const X = wx(F.to), z = wz(LANE_Y) - RIM + 0.4, a = spot('defy'), b = P.where(F.who.id); P.seg(X, 0, z, X, 3.4, z, 0.07, '#8a5a2c', 1, 'lit'); P.put('box', '#c9503a', 1, 'lit', X - 0.6, 2.95 + 0.04 * Math.sin(P.T * 4), z, 1.15, 0.7, 0.05); P.ring(X, wz(LANE_Y), 1.2, 0.1, '#ffb24a', 0.7);
      if (a) { P.ring(a.X, wz(LANE_Y), 1.5, 0.16, '#ffb24a', 0.95); P.disc(a.X, wz(LANE_Y), 1.5, '#ffb24a', 0.2); } if (b && F.open) { P.tint(b.o, '#ff5a44', 0.35 + 0.15 * Math.sin(P.T * 8)); P.ring(b.x, b.z, b.r * 1.5, 0.2, '#ff5a44', 0.95); P.lamp(b.x, 3, b.z + 2, '#ff8a5a', 0.9, 9); }
    },
  };
  DRAW.biereAim = (P) => { const a = spot('jar'); if (a) { P.ring(a.X, wz(LANE_Y), FEATS.biere.r * MAP.sx, 0.14, '#ffe08a', 0.9); P.disc(a.X, wz(LANE_Y), 0.8, '#ffe08a', 0.4); } };
  /* Where the pointer is on the road, while this is being aimed. */
  function spot(id) { if (aiming !== id || MFUI.overHud) return null; const g = pickGround(MFUI.nx, MFUI.ny); if (!g) return null; const f = world.feat, u = id === 'hill' && world.units.find((q) => q.id === f.mark), x = u && Math.abs(u.x - g.x) < 14 ? u.x : g.x; return { x: x, X: wx(x) }; }
  function draw(P, dt) {
    sky(dt); const f = world.feat; if (!f || !world.trial || (MFUI.mode !== 'play' && MFUI.mode !== 'pause') || Trials3D.waits()) return;
    if (DRAW[f.kind]) DRAW[f.kind](f, P, dt); if (f.kind === 'biere') DRAW.biereAim(P);
  }
  /* --- The hours of the day, for the challenges of Brahma and of Ra (morning, noon, evening) --- */
  const LIGHT = [['#fff2d6', 0.95, '#bcd2ff', 0.85, '#c9d7e3'], ['#ff9a5a', 0.75, '#e0a0b8', 0.62, '#d99a86'], ['#8fa8e6', 0.32, '#5a6ab0', 0.5, '#39426b'], ['#ffc08a', 0.7, '#c8b0d8', 0.66, '#d9b49a']];
  let was = null; const c1 = new THREE.Color(), c2 = new THREE.Color();
  function sky() {
    const f = world.feat, ra = !!f && f.kind === 'offrandes', on = !!f && (ra || f.kind === 'voeu') && !Trials3D.waits();
    if (!on) { if (was) { sunLight.color.copy(was.a); sunLight.intensity = was.b; hemiLight.color.copy(was.c); hemiLight.intensity = was.d; stage.fog.color.copy(was.e); was = null; } return; }
    if (!was) was = { a: sunLight.color.clone(), b: sunLight.intensity, c: hemiLight.color.clone(), d: hemiLight.intensity, e: stage.fog.color.clone() };
    const day = ra ? world.trial.def.hold / 3 : 0, h = ra ? { k: (world.trial.t - f.hour * day) / day } : featHour(world), k = Math.min(1, h.k * 4), A = LIGHT[ra ? [3, 3, 0][f.hour] : (h.i + 3) % 4], B = LIGHT[ra ? [3, 0, 1][f.hour] : h.i], mix = (a, b) => a + (b - a) * k;
    sunLight.color.copy(c1.set(A[0]).lerp(c2.set(B[0]), k)); sunLight.intensity = mix(A[1], B[1]); hemiLight.color.copy(c1.set(A[2]).lerp(c2.set(B[2]), k)); hemiLight.intensity = mix(A[3], B[3]); stage.fog.color.copy(c1.set(A[4]).lerp(c2.set(B[4]), k));
  }
  /* What is written over the scene. */
  function marks(g) {
    const f = F(); if (!f) return; g.save(); g.textAlign = 'center'; g.font = '700 15px Alegreya Sans, sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(24,16,26,.85)'; g.fillStyle = '#FFF3DC';
    const text = (s, x, y, h) => { const q = project(x, y, h); if (!q.vis) return; g.strokeText(s, q.x, q.y); g.fillText(s, q.x, q.y); };
    if (f.kind === 'formes' && !f.who.dead) { const v = unitVis(f.who); text(FORM[f.form](), v.x, v.y, 0.1); }
    if (f.kind === 'voeu' && !f.who.dead) { const v = unitVis(f.who); text(f.open ? tr('Vulnérable') : tr('Protégé par le vœu'), v.x, v.y, 5.2); }
    if (f.kind === 'feux' && f.lit && f.help >= 2) for (const q of f.fires) text(HEARTH[q.kind](), q.x, LANE_Y, 7.4);
    if (f.kind === 'liens' && f.wolf.state !== 'bound') text(f.wolf.state === 'full' ? 'Z' + 'z'.repeat(1 + Math.floor(performance.now() / 600) % 3) : 'Fenrir', f.wolf.x, LANE_Y, f.wolf.state === 'full' ? 3 : 5.6);
    if ((f.kind === 'marteau' || f.kind === 'liens') && f.who && !f.who.dead && f.state !== 'ride') { const v = unitVis(f.who); text(tr('Porte-serment'), v.x, v.y, 3.4); }
    if (f.kind === 'pomme' && f.who && !f.who.dead && f.help) { const v = unitVis(f.who); text(tr('Le stagiaire'), v.x, v.y, 3.6); }
    if (f.kind === 'pluies' && f.hill) text(f.hill.n + ' / ' + FEATS.pluies.need, f.hill.x, LANE_Y, 8.6);
    g.restore();
  }
  /* Why the challenge was lost, for the last screen. */
  const LOST = { offrandes: () => tr('Le soleil s\'est couché, et Rê n\'était pas satisfait.'), serments: () => fill(tr('Vous avez trahi votre serment : « {0} ».'), world.feat.broke ? OATH[world.feat.broke][0]() : ''), formes: () => tr('Votre champion est mort.'), promesse: () => tr("Vous n'avez pas tenu votre promesse.") };
  return { GIFT, SCENT, PIC, init, sync, marks, tap, catches, oaths, ready, press, goals: (kind) => GOALS[kind]().map((t) => [t]), line: (f) => LINE[f.kind](f), lost: () => (world.feat && LOST[world.feat.kind] ? LOST[world.feat.kind]() : tr('Votre Sanctuaire est tombé.')),
    swear: (id) => send({ a: 'oath', id: id }, 'give'), stop: () => { const on = !!aiming; aiming = ''; return on; }, aiming: () => aiming, riding: riding, pledging: pledging, lend: lend, point: point, steer: steer, reset: () => { hung = null; held3 = null; bent = null; blows = []; clearStand(); aiming = ''; sig = ''; news = 0; } };
})();
