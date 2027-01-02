/* =====================================================================
 * Myths Fight 3D — gallery-sheets.js
 * What the sheets of the 3D gallery say of a creature and of a divine power (docs/07 « Galerie 3D »): the same blocks for both, figures first, then how it works, then one table by level or by rank.
 * No number is written here: they all come from js/data.js, through the functions the game itself uses. A new power needs its entry in POWERS (test/codex.test.js).
 * ===================================================================== */
const GallerySheets = (function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), fill = (s, ...v) => josa(s.replace(/\{(\d)\}/g, (_, i) => v[+i])).replace(/ (?=[%s]([ ,.;:]|$))/g, '\u00a0');
  const num = (v, d) => v.toLocaleString(MFI18N.getLang(), { maximumFractionDigits: d == null ? 1 : d }), sec = (v) => num(v) + '\u00a0s', pct = (v) => num(v * 100, 0) + '\u00a0%', whole = (v) => num(v * 100);
  const L3 = [1, 2, 3], by = (list, f) => L3.map((l) => f(atLevel(list, l)));

  /* --- Blocks shared by the two sheets --- */
  const stats = (rows) => `<dl class="mfx-stats is-plain">${rows.map(([t, v, pic]) => `<div><dt>${pic ? statIcon(pic) : ''}${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const costs = (rows) => `<dl class="mfg-costs">${rows.map(([t, v, pic]) => `<div><dt>${statIcon(pic)}${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;   // one line each: their names are long
  const block = (title, html) => (html ? `<h3>${esc(title)}</h3>${html}` : '');
  const facts = (rows) => `<dl class="mfx-abilities">${rows.map(([t, v, how]) => `<div><dt>${esc(t)}${how ? ` <small>${esc(how)}</small>` : ''}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  /* A value that never changes from one column to the next is written once. */
  const table = (head, rows) => `<div class="mfx-table mfg-table"><table><thead><tr>${head.map((h, i) => (i ? `<th scope="col">${esc(h)}</th>` : `<td>${esc(h)}</td>`)).join('')}</tr></thead><tbody>${rows.map(([t, ...v]) => `<tr><th scope="row">${esc(t)}</th>${v.length > 1 && v.every((x) => x === v[0]) ? `<td colspan="${v.length}">${esc(v[0])}</td>` : v.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const levels = (rows) => table([tr('Niveau'), 1, 2, 3], rows), say = (l) => l.map((t) => `<p>${esc(t)}</p>`).join('');

  /* --- A creature, at one rank --- */
  const lab = {};   // one bench match per sky, to ask the game what a creature of this rank can do
  function born(id, r) {
    const f = BUILDING_DEFS[id].faction, w = lab[f] = lab[f] || makeWorld(1, f, f === 'olympe' ? 'khemet' : 'olympe', 'debutant', { sandbox: true }); w.units.length = 0;
    spawnUnit(w, { side: 'left', creatureId: id, defId: id, rank: tierOfRank(r), rankNum: r, faction: f, x: 100, y: 100, id: 900, statUp: {} }); return w.units.pop();
  }
  const priceOf = (id, r) => evolveCost(makePlayer('left', false, BUILDING_DEFS[id].faction), id, r);
  /* Under the six characteristics: what it costs and what it brings. */
  function worthOf(id, r) {   // [name, figure, icon, short name for the tables of js3d/sheets-page.js]
    const st = computeStats(id, r), D = demeureParams(id, r), dps = st.dmg * st.atkSpeed;
    return [[tr('Dégâts par seconde'), num(dps, dps < 20 ? 1 : 0), 'game/fury', tr('Dégâts par seconde')], [tr('Recrutement'), sec(D.interval), 'game/birth', tr('Recrutement')], [r === 1 ? tr('Prix de la demeure') : tr('Monter à ce rang'), num(priceOf(id, r)), 'game/gold', tr('Prix, en or')],
      [fill(tr('Revenu toutes les {0} s'), CFG.incomeTick), '+' + D.income, 'game/income', fill(tr('Revenu toutes les {0} s'), CFG.incomeTick)], [tr('Or pour qui la tue'), num(bountyOf({ creatureId: id, rankNum: r })), 'game/kills', tr('Or pour qui la tue')]];
  }
  const worth = (id, r) => costs(worthOf(id, r));
  /* Lists for `facts`: abilities ; artefacts it can carry (sees(key): has the player ever had this card?). */
  function caps(id, r) {
    const u = born(id, r); return creatureCaps(u).map((c) => {
      const more = [c.type === 'passive' ? tr('Permanente') : c.type === 'activable' ? tr('Vous la lancez') : tr('Se lance seule')], G = c.gauge && u.gauges && u.gauges[c.gauge];
      if (c.portee) more.push(fill(tr('portée {0}'), num(c.portee, 0))); if (c.def.cooldown) more.push(fill(tr('recharge {0} s'), num(c.def.cooldown))); if (c.cost && G && G.regen) more.push(fill(tr('jauge pleine en {0} s'), num(c.cost / G.regen)));
      return [tr(c.nom), c.desc, more.join(', ')];
    });
  }
  function worn(id, sees) {
    return Object.keys(ARTEFACTS).filter((a) => canCarry(a, id) && sees('artefact.' + a)).map((a) => [tr(ARTEFACTS[a].nom), artefactText(a).slice(1).map((t) => t.replace(/[.。]$/, '')).join(/zh|ja/.test(MFI18N.getLang()) ? '。' : '. ') + (/zh|ja/.test(MFI18N.getLang()) ? '。' : '.')]);
  }
  function creature(id, r, sees) {
    const can = caps(id, r), bears = worn(id, sees);
    return block(tr('Capacités'), can.length && facts(can)) + block(tr('Compétences au choix à ce rang'), skillsAt(id, [r])) + block(tr('Artefacts qu\'elle peut porter'), bears.length && facts(bears));
  }
  function skillsAt(id, ranks, branch) {
    const T = LINEAGE_SKILLS[id]; if (!T) return '';
    const l = Object.keys(T.skills).filter((k) => ranks.indexOf(SKILL_TREE[k].rank) >= 0 && (!branch || (branch === 'L' ? 'AL' : branch === 'R' ? 'BR' : 'C').indexOf(k[0]) >= 0)).sort((a, b) => SKILL_TREE[a].rank - SKILL_TREE[b].rank);
    return l.length ? facts(l.map((k) => [T.skills[k].nom(), T.skills[k].does(T.skills[k].n), branch ? fill(tr('Rang {0}'), CardFace.NUMERALS[SKILL_TREE[k].rank]) : ''])) : '';
  }
  /* Its whole lineage: the ranks the player knows, side by side, then the skill tree up to them. */
  function lineage(id, ranks) {
    const T = LINEAGE_SKILLS[id], rows = ranks.map((r) => { const st = computeStats(id, r), D = demeureParams(id, r); return [CardFace.NUMERALS[r] + ' ' + creatureName(id, r), num(st.hp), num(st.dmg), num(priceOf(id, r)), '+' + D.income]; });
    return `<div class="is-ranks">${table([tr('Rang'), tr('PV'), tr('Dégâts'), tr('Prix'), tr('Revenu')], rows)}</div>` + (T ? ['L', 'C', 'R'].map((b) => block(T.branches[b](), skillsAt(id, ranks, b))).join('') : '');
  }

  /* --- A divine power --- */
  const hits = () => tr('Créatures ennemies'), quiet = () => tr('Aucun dégât direct.'), magic = () => tr('Magiques.'), own = () => tr('Une de vos créatures'), map = () => tr('Toute la carte.');
  const dmgAt = (d) => L3.map((l) => Math.round(d.dmg * (1 + d.up.dmgStep * (l - 1)))), share = (list, k) => list.map((v) => num(Math.max(1, Math.round(v * k)), 0)), ints = (l) => l.map((v) => num(v, 0));
  const spare = () => fill(tr('Il laisse au moins {0} % de sa vie au Sanctuaire ennemi et {1} % à chaque bâtiment.'), whole(CFG.godsSpare.sanctuary), whole(CFG.godsSpare.building));
  const zeus = (d) => [d.whole ? tr('Toutes les créatures de la zone subissent les mêmes dégâts, quel que soit leur nombre.') : fill(tr('Au-delà de {0} créatures sous un éclair, elles se partagent ses dégâts.'), CFG.strikeCrowd), fill(tr('Un même lancer prend au plus {0} % de la vie du Sanctuaire et {1} % de celle d\'un bâtiment.'), whole(d.baseCap.sanctuary), whole(d.baseCap.building)), spare()];
  const struck = () => tr('Créatures, bâtiments et Sanctuaire ennemis'), aimed = () => tr('Un clic sur la zone visée.'), toggled = () => tr('Un clic l\'allume, un autre l\'éteint.'), rising = (v) => ' ' + fill(tr('Son coût monte de {0} Faveur chaque seconde.'), num(v));
  const after = () => tr('Se pose sur le rang précédent, une fois celui-ci au niveau 3.');
  const planted = (stay) => fill(tr('Étourdit {0} s. Planté {1} s, il lâche une décharge toutes les {2} à {3} s.'), num(CFG.thorfall.stun), num(stay), num(CFG.mjolnir.sparkMin), num(CFG.mjolnir.sparkMax));
  /* cast: the gesture ; zone ; who: is touched ; dmg: their type ; rows: what changes with the level of the power ; notes. d: its data. */
  const POWERS = {
    foudre: (d) => ({ cast: aimed(), zone: fill(tr('Rayon {0}, puis {1} au niveau 3.'), d.radius, d.radius * 1.5), who: struck(), dmg: magic(), rows: [[tr('Dégâts'), ...ints(dmgAt(d))]], notes: [fill(tr('Au niveau 3, le coup est toujours critique : {0} dégâts.'), dmgAt(d)[2] * 2), ...zeus(d)] }),
    orage: (d) => ({ cast: aimed(), zone: fill(tr('Rayon {0} par éclair, {1} pour un critique.'), d.radius, d.radius * 1.5), who: struck(), dmg: magic(), rows: [[tr('Dégâts par éclair'), ...ints(dmgAt(d))], [tr('Dernier éclair'), ...share(dmgAt(d), 2)]], notes: [after(), ...zeus(d)] }),
    tempete: (d, f) => ({ cast: aimed(), zone: fill(tr('Rayon {0} en tout.'), d.radius) + ' ' + fill(tr('Rayon {0} par éclair, {1} pour un critique.'), f.powers[0].radius, f.powers[0].radius * 1.5), who: struck(), dmg: magic(), rows: [[tr('Dégâts par éclair'), ...ints(dmgAt(d))], [tr('Salve finale'), ...share(dmgAt(d), 2)]], notes: [after(), ...zeus(d)] }),
    tsunami: () => { const T = CFG.tsunami; return { cast: tr('Un clic suffit : la vague ne se vise pas.'), zone: tr('Toute la largeur de la route, depuis votre Sanctuaire.'), who: tr('Créatures ennemies, et leur Sanctuaire au niveau 3'), dmg: tr('Magiques au choc. La vie perdue à la fin ignore l\'armure.'), rows: [[tr('Route parcourue'), ...by(T.reach, pct)], [tr('Dégâts du choc'), ...ints([T.hit, T.hit, T.hit])], [tr('Vie perdue à la fin'), ...by([T.hurt], pct)]], notes: [fill(tr('Au niveau 3, elle inflige aussi {0} dégâts au Sanctuaire ennemi.'), T.sancDmg), spare()] }; },
    discorde: (d) => ({ cast: tr('Un clic près d\'un ennemi. S\'il n\'a pas de voisin, rien n\'est payé.'), zone: fill(tr('Les ennemis à moins de {0} du porteur de la pomme.'), d.radius), who: hits(), dmg: tr('Aucun dégât direct : les ennemis se frappent entre eux.'), rows: [[tr('Durée de la dispute'), ...by(CFG.discorde.last, sec)]] }),
    ra_burn: (d) => { const R = CFG.raProtection; return { cast: toggled() + rising(d.rise) + ' ' + fill(tr('Il vise tout seul ; dès le niveau {0}, vous pouvez viser vous-même.'), R.manualReqLvl), zone: fill(tr('Rayon {0} autour de sa cible.'), R.aoeRadius), who: tr('Créatures ennemies, au sol et en vol'), dmg: magic(), rows: [[tr('Dégâts par seconde'), ...ints(dmgAt(d))], [tr('Portée'), ...L3.map((l) => num(R.baseRange + (l - 1) * R.rangePerLvl))]] }; },
    ra_perch: (d) => { const R = CFG.raProtection; return { cast: toggled() + rising(d.rise) + ' ' + tr('Un petit bouton l\'envoie au-dessus d\'une de vos tours, sans rien payer. Vous pouvez viser vous-même.'), zone: fill(tr('Rayon {0} autour de sa cible.'), R.aoeRadius), who: tr('Créatures ennemies, au sol et en vol'), dmg: magic(), rows: [[tr('Dégâts par seconde'), ...ints(dmgAt(d))], [tr('Portée'), ...L3.map((l) => num(R.baseRange + (l - 1) * R.rangePerLvl))]], notes: [after(), tr('Il ne brûle rien pendant son vol. Si la tour tombe, il rentre à la pyramide.')] }; },
    ra_zenith: (d) => { const Z = CFG.ra_zenith; return { cast: tr('Un clic l\'envoie au-dessus de la route, puis chaque clic le dirige, lentement.'), zone: fill(tr('Rayon {0} sous lui.'), d.radius), who: struck(), dmg: magic(), rows: [[tr('Durée, au plus'), ...by(Z.last, sec)]], notes: [after(), fill(tr('Il inflige {0} dégâts par seconde aux créatures et dévore {1} Faveur par seconde. Sans Faveur, il s\'éteint.'), d.dmg, Z.drain), fill(tr('Il blesse {0} fois moins les bâtiments et le Sanctuaire.'), num(1 / Z.stone)), spare()] }; },
    osiris_ward: (d) => { const O = CFG.osiris; return { cast: toggled() + rising(d.rise), zone: map(), who: tr('Vos bâtiments et votre Sanctuaire, puis vos créatures'), dmg: tr('Il protège au lieu de blesser.'), rows: [[tr('Coups sur vos bâtiments'), ...L3.map((l) => '−' + pct(O.resist + (l - 1) * O.resistStep))], [tr('Coups sur vos créatures'), ...by(O.allies, (v) => (v ? '−' + pct(v) : '–'))]], notes: [fill(tr('Au niveau {0}, les ennemis au contact de vos créatures brûlent : {1} dégâts par seconde.'), O.fire.lvl, O.fire.dps), fill(tr('Chaque coup reçu sous le bouclier coûte {0} Faveur.'), num(O.toll, 1))] }; },
    pesee: (d) => { const W = CFG.pesee; return { cast: tr('Un clic pose le piège, un autre le retire.'), zone: fill(tr('Rayon {0}.'), d.radius), who: tr('Créatures ennemies, une à la fois'), dmg: fill(tr('Mort immédiate. Un rang {0} perd {1} % de sa vie maximale.'), CardFace.NUMERALS[W.rankBite], whole(W.bite)), rows: [[tr('Une pesée toutes les'), ...by(W.every, sec)]], notes: [tr('Tant qu’aucun ennemi n’est dans la zone, elle ne coûte rien.'), fill(tr('Chaque sortie d’Ammit coûte {0} Faveur de plus.'), W.sortie)] }; },
    pesee_each: (d) => { const W = CFG.pesee; return { cast: toggled(), zone: map(), who: tr('Chaque ennemi qui blesse les vôtres'), dmg: fill(tr('Mort immédiate. Un rang {0} perd {1} % de sa vie maximale.'), CardFace.NUMERALS[W.rankBite], whole(W.bite)), rows: [[tr('Dégâts infligés avant d’être dévoré'), ...by(CFG.pesee_each.lives, (n) => fill(tr('{0} fois sa vie'), num(n, 2)))]], notes: [after(), tr('Le compte part du moment où vous l’allumez.'), tr('Tant que personne ne se bat, elle ne coûte rien.'), fill(tr('Chaque sortie d’Ammit coûte {0} Faveur de plus.'), W.sortie)] }; },
    pesee_line: (d) => { const W = CFG.pesee; return { cast: toggled(), zone: map(), who: tr('La lignée ennemie qui a fait le plus de dégâts depuis le début de la partie'), dmg: fill(tr('Mort immédiate. Un rang {0} perd {1} % de sa vie maximale.'), CardFace.NUMERALS[W.rankBite], whole(W.bite)), rows: [[tr('Une proie toutes les'), ...by(CFG.pesee_line.every, sec)]], notes: [after(), tr('Un cœur flotte au-dessus de chaque créature de cette lignée. L’adversaire le voit aussi.'), tr('Si aucune créature de cette lignée n’est sur la route, elle attend, sans rien coûter.'), fill(tr('Chaque sortie d’Ammit coûte {0} Faveur de plus.'), W.sortie)] }; },
    crue: (d) => { const N = CFG.crue; return { cast: toggled() + rising(d.rise), zone: fill(tr('L\'eau avance de {0} par seconde depuis votre Sanctuaire, jusqu\'à {1}.'), N.speed, N.reach), who: tr('Vos créatures et les ennemis au sol'), dmg: quiet(), rows: [[tr('Vie rendue par seconde'), ...by(N.heal, (v) => whole(v) + '\u00a0%')]], notes: [fill(tr('Dans l\'eau, les ennemis vont {0} % moins vite. La terre noire rend {1} % de vie par seconde pendant {2} s.'), whole(1 - N.slow), whole(N.siltHeal), N.silt)] }; },
    sekhmet: () => { const K = CFG.sekhmet; return { cast: toggled() + rising(K.rise), zone: map(), who: tr('Toutes vos créatures'), dmg: quiet(), rows: [[tr('Vie rendue en tuant'), ...by(K.drink, pct)]], notes: [fill(tr('Vos créatures font {0} % de dégâts en plus, puis {1} % de plus chaque seconde, jusqu\'à {2} %.'), whole(K.might), whole(K.mightStep), whole(K.mightMax)), fill(tr('Si la Faveur tombe à zéro, elles perdent {0} fois {1} % de leur vie.'), Math.round(K.wrath / K.tick), whole(K.bite))] }; },
    thorfall: (d) => ({ cast: tr('Un clic sur la zone visée. Le marteau repart tout seul.'), zone: fill(tr('Rayon {0} au choc, {1} pour sa foudre.'), d.radius, CFG.mjolnir.sparkR), who: hits(), dmg: tr('Contondants au choc, magiques pour la foudre.'), rows: [[tr('Dégâts du coup'), ...ints(dmgAt(d))], [tr('Par décharge'), ...share(dmgAt(d), CFG.thorfall.sparkFrac)]], notes: [planted(CFG.thorfall.stay)] }),
    thorchain: (d) => ({ cast: tr('Un clic sur la zone visée. Le marteau repart tout seul.'), zone: fill(tr('Rayon {0} au choc, {1} pour sa foudre.'), d.radius, CFG.mjolnir.sparkR), who: hits(), dmg: tr('Contondants au choc, magiques pour la foudre.'), rows: [[tr('Dégâts du coup'), ...ints(dmgAt(d))], [tr('Par décharge'), ...share(dmgAt(d), CFG.thorchain.sparkFrac)]], notes: [planted(CFG.thorfall.stay), fill(tr('Chaque décharge saute jusqu\'à {0} fois, à {1} au plus.'), CFG.thorchain.jumps, CFG.thorchain.reach)] }),
    mjolnir: (d) => { const M = CFG.mjolnir; return { cast: tr('Étirez la souris à l\'opposé de la cible, puis relâchez. Un second clic, gratuit, le rappelle.'), zone: fill(tr('Lancer de {0} à {1}. Arc électrique de {2}, foudre de {3}.'), M.minDist, M.maxDist, d.radius, M.sparkR), who: hits(), dmg: tr('Contondants au passage, magiques pour l\'arc et la foudre.'), rows: [[tr('Dégâts du coup'), ...ints(dmgAt(d))], [tr('Arc électrique'), ...share(dmgAt(d), M.arcFrac)], [tr('Par décharge'), ...share(dmgAt(d), CFG.thorchain.sparkFrac)]], notes: [fill(tr('Il frappe à l\'aller et au retour, et reste planté {0} s au plus.'), M.stay), fill(tr('Chaque décharge saute jusqu\'à {0} fois, à {1} au plus.'), CFG.thorchain.jumps, CFG.thorchain.reach)] }; },
    elus: () => { const E = CFG.elus; return { cast: fill(tr('Un clic ouvre le Valhalla {0} s, un autre renvoie les morts.'), E.open), zone: map(), who: fill(tr('Vos créatures mortes, sauf celles de rang {0}'), CardFace.NUMERALS[E.rankOut]), dmg: quiet(), rows: [[tr('Morts recueillis'), ...by(E.cap, num)]] }; },
    gleipnir: (d) => { const G = CFG.gleipnir; return { cast: tr('Un clic lie les ennemis de la zone, un autre serre le lien. Une zone vide ne coûte rien.'), zone: fill(tr('Rayon {0}.'), d.radius), who: hits(), dmg: tr('Aucun dégât direct : chacun ressent une part des coups reçus par les autres.'), rows: [[tr('Ennemis liés'), ...by(G.max, num)], [tr('Part ressentie'), ...by(G.share, pct)]], notes: [fill(tr('Le lien serré, ils restent immobiles {0} s.'), G.hold)] }; },
    vajra: (d) => { const V = CFG.vajra; return { cast: tr('Un clic près d\'un ennemi. S\'il n\'y en a pas, rien n\'est payé.'), zone: fill(tr('Rayon {0} autour de sa cible.'), d.radius), who: tr('Créatures ennemies ; vos créatures proches sont soignées'), dmg: magic(), rows: [[tr('Dégâts'), ...ints(dmgAt(d))]], notes: [fill(tr('S\'y ajoutent {0} % des blessures reçues par la cible en {1} s. Vos créatures proches retrouvent {2} % de leur vie.'), whole(V.share), V.coil, whole(V.heal))] }; },
    agni: (d) => { const A = CFG.agni; return { cast: tr('Un clic sur la route pour poser l\'autel.'), zone: fill(tr('Rayon {0}, plus {1} par mort, {2} au plus.'), d.radius, A.grow, A.max), who: hits(), dmg: magic(), rows: [[tr('Dégâts par seconde'), ...ints(dmgAt(d))]], notes: [fill(tr('Même nourri, il ne dure pas plus de {0} s.'), A.life)] }; },
    tandava: (d) => { const D = CFG.tandava; return { cast: fill(tr('Un clic ouvre le cercle, puis un clic à chaque battement, à {0} s près. Le premier vient après {1} s, les autres toutes les {2} s.'), num(D.tol, 2), num(D.lead), num(D.period)), zone: fill(tr('Rayon {0}, puis {1} après {2} battements.'), D.radii[0], D.radii[D.radii.length - 1], D.radii.length - 1), who: hits(), dmg: magic(), rows: [[tr('Dégâts par battement'), ...ints(dmgAt(d))]], notes: [fill(tr('Le feu brûle aussi : {0} dégâts par seconde.'), D.dps)] }; },
    vishnou: () => { const V = CFG.vishnou; return { cast: fill(tr('Un clic par pas. Seul le premier est payé ; vous avez {0} s pour poser le suivant.'), V.wait), zone: fill(tr('Rayons {0}, {1} et {2}. Un pas fait {3} au plus.'), ...V.radii, V.stride), who: tr('Les ennemis, volants compris'), dmg: quiet(), rows: [[tr('Durée des empreintes'), ...by(V.last, sec)]] }; },
    durga: (d) => { const U = CFG.durga; return { cast: tr('Un clic sur une de vos créatures. Sans alliée proche, rien n\'est payé.'), zone: fill(tr('Les alliées à moins de {0}.'), d.radius), who: own(), dmg: quiet(), rows: [[tr('Alliées fondues en elle, au plus'), ...ints(U.allies)], [tr('Durée'), ...by(U.last, sec)]], notes: [tr('Si l\'une d\'elles tire, elle tire aussi, aussi loin. Ses coups portent les effets d\'attaque de toutes.'), fill(tr('Elle reçoit toute leur vie et tous leurs dégâts d\'attaque, et frappe {0} % plus vite pour chacune. Elles quittent l\'arène pendant ce temps.'), whole(U.haste)),
      fill(tr('À chaque coup, elle touche aussi un ennemi de plus par alliée, à {0} % de ses dégâts, toujours avec le type d\'attaque qu\'il craint le plus.'), whole(U.share)), fill(tr('À la fin, chacune reprend son corps avec la même part de vie qu\'elle. Si elle meurt, elles reviennent avec {0} % de leur vie.'), whole(U.spare))] }; },
    brahma: () => ({ cast: tr('Un clic sur une de vos créatures.'), zone: tr('Une seule créature.'), who: own(), dmg: quiet(), rows: [[tr('Durée du vœu'), ...by(CFG.brahma.last, sec)]] }),
    brahma_field: (d) => ({ cast: aimed(), zone: fill(tr('Rayon {0}.'), d.radius), who: tr('Toutes vos créatures de la zone'), dmg: quiet(), rows: [[tr('Durée de la grâce'), ...by(CFG.brahma_field.last, sec)]], notes: [after(), tr('Sans créature à vous dans la zone, rien n\'est payé.')] }),
    brahma_rod: (d) => ({ cast: aimed(), zone: fill(tr('Rayon {0}.'), d.radius), who: tr('Toutes vos créatures de la zone'), dmg: tr('Ceux des coups qu\'elles reçoivent, rendus avec le même type d\'attaque.'), rows: [[tr('Dégâts renvoyés'), ...by(CFG.brahma_rod.back, pct)]], notes: [after(), fill(tr('Il dure {0} s.'), CFG.brahma_rod.last), tr('Les coups qui trouvent la faille sont renvoyés aussi.'), tr('Sans créature à vous dans la zone, rien n\'est payé.')] }),
  };
  /* For the powers whose data has no text of its own. */
  const POWER = {
    foudre: () => tr("Un éclair frappe l'endroit visé et blesse les ennemis autour."),
    orage: () => tr("Trois éclairs tombent autour de l'endroit visé, puis un dernier, critique, en plein centre."),
    tempete: () => tr('Douze éclairs balaient une zone immense, puis treize autres, tous critiques, tombent ensemble.'),
    mjolnir: () => tr("Vous lancez le marteau au loin : il frappe à l'aller, reste planté en lançant une foudre qui saute d'ennemi en ennemi, puis frappe encore en revenant."),
    ra_burn: () => tr("Un rayon de soleil part du Sanctuaire et brûle l'ennemi qui s'approche. Il ne coûte de la Faveur que lorsqu'il tire."),
    osiris_ward: () => tr("Le roi des morts étend sa protection : vos bâtiments et votre Sanctuaire encaissent mieux les coups."),
  };
  const about = (P) => (POWER[P.behavior] ? POWER[P.behavior]() : '');
  function power(sky, i, godOf) {
    const F = FACTIONS[sky], d = F.powers[i], S = POWERS[d.behavior](d, F), p = makePlayer('left', false, sky), toggle = d.mode === 'toggle', far = d.behavior === 'mjolnir' ? CFG.mjolnir.farCost : 0;
    p.faveurLvl = CFG.faveurUp.maxLvl;   // the full price: a small reserve would cut it short
    const at = (level, card, f) => { p.powerLvls[i] = level - 1; p.powerCards[i] = card; const v = f(); p.powerLvls[i] = 0; p.powerCards[i] = 1; return v; };
    const drain = () => num(toggleDrain(p, i)), cost = () => { const c = divineCost(p, i); return far ? num(c, 0) + ' – ' + num(c + far, 0) : num(c, 0); }, wait = () => num(divineCooldownVal(p, i), 0) + '\u00a0s';
    const rows = S.rows.concat([[tr('Prix du niveau, en or'), '–', ...[1, 2].map((l) => num(at(l, 1, () => powerUpCost(p, i))))]], toggle ? [[tr('Faveur par seconde'), ...L3.map((l) => at(l, 1, drain))]] : []);
    const card = [toggle ? [tr('Faveur par seconde'), ...L3.map((c) => at(1, c, drain))] : [tr('Faveur'), ...L3.map((c) => at(1, c, cost))]].concat(d.cooldown ? [[tr('Recharge'), ...L3.map((c) => at(1, c, wait))]] : []);
    const line = wonderRanks(sky, wonderOf(sky, i)), n = line.indexOf(i), T = trialsOf(sky).find((t) => t.power === line[0]), god = T && godOf(T.id);
    return stats([toggle ? [tr('Faveur par seconde'), at(1, 1, drain), 'game/favor'] : [tr('Faveur'), at(1, 1, cost), 'game/favor'], [tr('Recharge'), d.cooldown ? at(1, 1, wait) : tr('Aucune'), 'game/recharge']])
      + facts([[tr('Geste'), S.cast], [tr('Zone'), S.zone], [tr('Qui est touché'), S.who], [tr('Dégâts'), S.dmg]])
      + block(tr('Niveau du pouvoir'), levels(rows)) + say(S.notes || []) + block(tr('Niveau de la carte'), levels(card)) + say([tr('La carte monte de niveau quand vous la jouez, d\'une partie à l\'autre.')])
      + (god ? block(tr('Origine'), say([fill(n ? tr('Gagné avec {1}, dans le défi de ce dieu : {0}.') : tr('Gagné dans le défi de ce dieu : {0}.'), god, F.powers[line[0]].nom)].concat(n ? [fill(tr('Sa carte se pose sur celle de ce pouvoir, et la remplace : {0}.'), F.powers[line[n - 1]].nom)] : []))) : '');
  }
  return { stats, block, facts, table, num, worth, worthOf, creature, caps, worn, skillsAt, lineage, power, about, POWERS };
})();
