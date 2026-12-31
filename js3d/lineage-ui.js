/* =====================================================================
 * Myths Fight 3D — lineage-ui.js
 * The lineage card (docs/17 « La carte de lignée ») and its skill tree (docs/24): the page of the Collection, the arrival of a new lineage, and the choice of a skill during a match.
 * Rules: js/skills.js (match), MFCollection in js/decks.js (level, prepared path). Drawings: js3d/tree-art.js. Look: assets/ui/menus/lineage.css.
 * js/menu-ui.js shows the pages and sends here the actions whose name starts with 'line-' ; js3d/hud-ui.js shows `hud` as one of its parts.
 * ===================================================================== */
const LineageUI = (function () {
  const ART = 'assets/ui/menus/', TIERS = [1, 3, 5, 7], TABS = ['arbre', 'formes', 'parcours', 'cartes'], N = CardFace.NUMERALS;
  let ref = 'oly_limier', tab = 'arbre', at = 'A1', opened = true, back = 'collection';   // lineage on screen, page, skill on the panel, just opened, screen it was opened from
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), img = (src, cls) => `<img${cls ? ` class="${cls}"` : ''} src="${src}" alt="" draggable="false" decoding="sync">`;
  const LEAF = '<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 1Q23 12 12 31Q1 12 12 1Z"/></svg>';
  const TREE = paintIcon('skills/tree');
  const skyOf = (r) => BUILDING_DEFS[r].faction, nameOf = (r) => MFDeckUI.lineage(r), skillsOf = (r) => LINEAGE_SKILLS[r].skills, tall = () => matchMedia('(max-aspect-ratio: 4/5), (max-height: 540px)').matches;   // phones: a narrower tree, that scrolls
  const btn = (act, id, label, cls, off) => `<button type="button"${cls ? ` class="${cls}"` : ''} data-act="${act}" data-id="${id}"${off ? ' aria-disabled="true"' : ''}>${esc(label)}</button>`;
  const tierName = (r) => (r === 7 ? tr('Divin') : r > 4 ? tr('Mythologique') : r > 2 ? tr('Surnaturel') : tr('Mortel'));
  const branchOf = (r, id) => { const k = id[0] === 'A' ? 'L' : id[0] === 'B' ? 'R' : id[0]; return LINEAGE_SKILLS[r].branches[k](); };
  const skillText = (r, id) => skillsOf(r)[id].does(skillsOf(r)[id].n);
  /* The highest being born is the portrait of the card ; the first one until then. */
  const face = (r, l) => CardFace.portrait(r, Math.max(1, l.born)), faceName = (r, l) => creatureName(r, Math.max(1, l.born));

  /* --- The tree --- */
  /* Where things stand, in pixels of a scene of W × H that the page stretches. y: of ranks 2 to 7. */
  const PLANS = {
    wide: { W: 1010, H: 730, x: { A1: 0.36, B1: 0.64 }, side: { 3: 0.2, 4: 0.25, 5: 0.29, 6: 0.28, 7: 0.23 }, y: [0, 0, 588, 487, 386, 282, 176, 70], ground: 700, fork: 662, trunk: 66, k: 0.72 },
    tall: { W: 576, H: 940, x: { A1: 0.3, B1: 0.7 }, side: { 3: 0.29, 4: 0.33, 5: 0.34, 6: 0.34, 7: 0.33 }, y: [0, 0, 778, 648, 516, 380, 232, 84], ground: 912, fork: 862, trunk: 58, k: 0.66 },
  };
  const place = (P, id) => [(P.x[id] || 0.5 + (id[0] === 'L' ? -1 : id[0] === 'R' ? 1 : 0) * (P.side[SKILL_TREE[id].rank] || 0)) * P.W, P.y[SKILL_TREE[id].rank]];
  const stateIn = (path) => (id) => (path.indexOf(id) >= 0 ? 'own' : path.length < LINEAGE_CARD.levels.length && linkedTo(id, path) ? 'open' : 'shut');
  const linkedTo = (id, path) => { const from = SKILL_TREE[id].from; return !from.length || from.some((k) => path.indexOf(k) >= 0); };
  function links(P, path) {
    const w = (n) => [0, 0, 46, 38, 31, 25, 19, 13][n] * P.k, out = [], fork = [P.W / 2, P.fork];
    for (const id in SKILL_TREE) {
      const S = SKILL_TREE[id], to = place(P, id), own = path.indexOf(id) >= 0;
      if (!S.from.length) out.push({ c: TreeArt.curve(fork, to, 0.45), w: [w(2) * 1.25, w(2)], live: own });
      for (const f of S.from) out.push({ c: TreeArt.curve(place(P, f), to, id === 'C1' ? 0.62 : 0.5), w: id === 'C1' ? [w(5), w(5) * 0.8] : [w(SKILL_TREE[f].rank), w(S.rank)], live: own && path.indexOf(f) >= 0 });
    }
    return out;
  }
  /* The tree of the lineage r. path: skills taken ; state: id → own, open or shut ; sel: the one on the panel ; name: action of a click. ahead: skills prepared, during a match. */
  function scene(r, path, state, sel, name, ahead) {
    const P = PLANS[tall() ? 'tall' : 'wide'], T = LINEAGE_SKILLS[r], sky = TreeArt.SKIES[skyOf(r)], pc = (v, of) => (v / of * 100).toFixed(2) + '%';
    const sap = !T ? '' : links(P, path).filter((k) => k.live).map((k) => { const d = TreeArt.svgPath(k.c); return `<path d="${d}" stroke="#FF8A45" stroke-width="${15 * P.k}" opacity=".4"/><path d="${d}" stroke="#FFC25E" stroke-width="5"/><path class="mfl-flow" d="${d}" stroke="#FFF8DC" stroke-width="2.6" stroke-dasharray="14 30"/>`; }).join('');
    const node = (id) => { const S = skillsOf(r)[id], k = state(id), [x, y] = place(P, id), mark = !!ahead && k !== 'own' && ahead.indexOf(id) >= 0, say = { own: ahead ? tr('choisie') : tr('préparée'), open: tr('à portée'), shut: tr('fermée') }[k]; return `<button type="button" class="mfl-node is-${k}${mark ? ' is-ahead' : ''}" style="left:${pc(x, P.W)};top:${pc(y, P.H)}" data-act="${name}" data-id="${id}" aria-pressed="${sel === id}" aria-label="${esc(S.nom() + ', ' + fill(tr('Rang {0}'), N[SKILL_TREE[id].rank]) + ', ' + say + (mark ? ', ' + tr('Sur votre voie') : ''))}">${TreeArt.medal(S.icon, SKILL_TREE[id].rank, k)}<span>${esc(S.nom())}</span></button>`; };
    return `<section class="mfl-scene${tall() ? ' is-tall' : ''}" style="--w:${P.W};--h:${P.H};--soil:${sky.ground[0]};--deep:${sky.ground[1]}" aria-label="${esc(sky.nom())}"><i class="mfl-soil"></i><canvas></canvas>`
      + `<svg viewBox="0 0 ${P.W} ${P.H}" fill="none" stroke-linecap="round" aria-hidden="true">${sap}</svg>${T ? Object.keys(SKILL_TREE).map(node).join('') : ''}</section>`;
  }
  /* Called once the page is in place: a canvas has no HTML. */
  function painted(root) {
    const cv = root.querySelector('.mfl-scene canvas'); if (!cv) return;
    if (opened) { opened = false; const m = cv.closest('main'); if (matchMedia('(max-height: 540px)').matches) m.scrollTop = cv.parentNode.offsetHeight - m.clientHeight; }   // from the foot of the tree
    const l = MFCollection.line(ref); paintOn(cv, ref, l.path, stateIn(l.path));
  }
  function paintOn(cv, r, path, state) {
    const P = PLANS[tall() ? 'tall' : 'wide'], q = Math.max(1, Math.min(2, cv.clientWidth * (devicePixelRatio || 1) / P.W)), T = LINEAGE_SKILLS[r];
    cv.width = Math.round(P.W * q); cv.height = Math.round(P.H * q); const g = cv.getContext('2d'); g.scale(q, q);
    const cx = P.W / 2, trunk = { trunk: true, c: [[cx, P.ground + 12], [cx - 12, P.fork], [cx + 10, P.y[4]], place(P, 'C1')], w: [P.trunk, 25 * P.k] };
    TreeArt.paintTree(g, P.W, P.H, TreeArt.SKIES[skyOf(r)], [trunk].concat(links(P, path)), T ? Object.keys(SKILL_TREE).map((id) => ({ at: place(P, id), state: state(id) })) : [], [cx, P.ground], P.k);
  }
  /* The skill chosen on the tree, and the paths that can be prepared. */
  function treePanel(l) {
    const T = LINEAGE_SKILLS[ref]; if (!T) return level(l) + `<p class="mfl-later">${esc(tr("Son arbre de compétences n'a pas encore fleuri. Son niveau, lui, monte déjà."))}</p>`;
    const S = skillsOf(ref)[at], k = stateIn(l.path)(at), full = l.path.length >= LINEAGE_CARD.levels.length, from = SKILL_TREE[at].from.map((id) => skillsOf(ref)[id].nom()).join(' ' + tr('ou') + ' ');
    const say = k === 'own' ? tr('Retirer de la voie') : k === 'open' ? tr('Ajouter à la voie') : full ? tr('Voie complète') : fill(tr('Demande {0}'), from), same = (own) => own.length === l.path.length && own.every((id) => l.path.indexOf(id) >= 0);
    return level(l) + `<article class="mfl-skill"><small>${esc(branchOf(ref, at) + ' · ' + fill(tr('Rang {0}'), N[SKILL_TREE[at].rank]))}</small><h2>${esc(S.nom())}</h2><p>${esc(skillText(ref, at))}</p><p class="mfl-myth">${esc(S.myth())}</p>${btn('line-mark', at, say, 'mfd-pay' + (k === 'own' ? ' is-plain' : ''), k === 'shut')}</article>`
      + `<div class="mfl-paths"><h3>${esc(fill(tr('Voie préparée : {0} sur {1}'), l.path.length, LINEAGE_CARD.levels.length))}</h3><p>${esc(tr('En partie, ces compétences seront mises en avant. Vous restez libre de votre choix.'))}</p><div>${T.paths.map((p, i) => `<button type="button" data-act="line-path" data-id="${i}" aria-pressed="${same(p.own)}"><b>${esc(p.nom())}</b><small>${esc(p.why())}</small></button>`).join('')}</div></div>`;
  }
  function level(l, r) {
    const n = LINEAGE_CARD.levels.length, pts = !LINEAGE_SKILLS[r || ref] ? '' : l.level > 1 ? fill(tr('{0} points par partie'), l.level) : tr('1 point par partie');
    return `<div class="mfl-level"><div role="img" aria-label="${esc(fill(tr('Niveau {0} sur {1}'), l.level, n))}">${Array.from({ length: n }, (_, i) => `<i${i < l.level ? ' class="is-on"' : ''}>${LEAF}</i>`).join('')}</div><p><b>${esc(fill(tr('Niveau {0}'), l.level))}</b> ${esc(pts)}</p>`
      + (l.need ? `<i class="mfl-bar" style="--k:${(l.into / l.need).toFixed(3)}"></i><small>${paintIcon('mastery')}${esc(fill(tr('Maîtrise : {0} sur {1}'), l.into, l.need))}. ${esc(fill(tr('Victoire +{0}, défaite après {1} minutes +{2}, si la lignée a atteint le rang {3}.'), LINEAGE_CARD.win, LINEAGE_CARD.after / 60, LINEAGE_CARD.loss, N[LINEAGE_CARD.rank]))}</small>` : `<small>${esc(tr('Le plus haut niveau.'))}</small>`) + '</div>';
  }
  /* --- From the other screens --- */
  /* The prepared path, in small: a medal for each skill marked, an empty place for the others. */
  const medals = (r, l) => `<span class="mfl-path" aria-hidden="true">${LINEAGE_CARD.levels.map((_, i) => (l.path[i] ? TreeArt.medal(skillsOf(r)[l.path[i]].icon, SKILL_TREE[l.path[i]].rank, 'own') : '<i></i>')).join('')}</span>`;
  /* The way to the tree from the deck screen. '' for a tower, or a lineage never met. named: the screen does not say which lineage it is. */
  function link(r, named) {
    const l = MFCollection.line(r); if (!l) return '';
    return `<button type="button" class="mfl-link" data-act="line-open" data-id="${r}">${paintIcon('skills/leaf')}<span><b>${esc(named ? fill(tr('Compétences : {0}'), nameOf(r)) : tr('Arbre de compétences'))}</b>${LINEAGE_SKILLS[r] ? medals(r, l) : `<small>${esc(tr('Il fleurira plus tard'))}</small>`}</span></button>`;
  }
  /* A lineage card on the panel of the Collection. */
  function brief(r) {
    const l = MFCollection.line(r), T = LINEAGE_SKILLS[r];
    return `<header><h2>${esc(nameOf(r))}</h2><p>${esc(tr('Carte de lignée') + ' · ' + faceName(r, l))}</p></header>` + level(l, r) + (T ? `<div class="mfd-more"><h4>${esc(fill(tr('Voie préparée : {0} sur {1}'), l.path.length, LINEAGE_CARD.levels.length))}</h4>${l.path.length ? `<ul class="mfl-marked">${l.path.map((id) => `<li>${TreeArt.medal(skillsOf(r)[id].icon, SKILL_TREE[id].rank, 'own')}${esc(skillsOf(r)[id].nom())}</li>`).join('')}</ul>` : `<p>${esc(tr("Marquez d'avance les compétences que vous voulez prendre en partie."))}</p>`}</div>` : `<p class="mfd-more">${esc(tr("Son arbre de compétences n'a pas encore fleuri. Son niveau, lui, monte déjà."))}</p>`)
      + btn('line-open', r, T ? tr("Voir l'arbre") : tr('Voir la carte'), 'mfd-pay');
  }
  /* --- The other pages --- */
  function forms(l) {
    return `<section class="mfl-forms">${TIERS.map((r, i) => {
      const seen = r === 1 || l.born >= r, lore = rankContent(CREATURES[ref].rankLore, r) || CREATURES[ref].lore;
      return `<article class="is-t${i + 1} ${CardFace.cssOfSky(skyOf(ref))}${seen ? '' : ' is-shut'}"><div>${img(seen ? CardFace.portrait(ref, r) : ART + 'card-dos.jpg')}</div><h2>${esc(seen ? creatureName(ref, r) : tierName(r))}</h2><p>${esc(seen ? lore : fill(tr('Faites naître une créature de rang {0} pour la découvrir.'), N[r]))}</p></article>`;
    }).join('')}</section>`;
  }
  function record(l) {
    const row = (name, v) => `<div><dt>${esc(name)}</dt><dd>${v}</dd></div>`;
    return `<section class="mfl-record"><dl>${row(tr('Parties jouées'), l.games)}${row(tr('Victoires'), l.wins)}${row(tr('Plus haut rang atteint'), l.best ? N[l.best] : '–')}${row(tr('Maîtrise'), l.xp)}</dl>${l.games ? '' : `<p>${esc(tr("Jouez cette lignée une première fois pour ouvrir son parcours."))}</p>`}</section>`;
  }
  function cards() {
    const open = MFCollection.open(skyOf(ref));
    return `<section class="mfl-cards"><div>${[1, 2, 3, 4, 5, 6, 7].map((r) => {
      const key = ref + '.' + r, own = MFCollection.copies(key), c = { kind: r === 1 ? 'lignee' : 'rang', ref: ref, rank: r };
      return `<article class="${CardFace.cssOf(c)}${own ? '' : ' is-none'}">${img(own ? CardFace.portrait(ref, r) : ART + 'card-dos.jpg')}<b>${N[r]}</b><p>${own ? esc(fill(tr('{0} possédées'), own)) + `<small>${esc(fill(tr('Niveau {0}'), MFCollection.level(key)))}</small>` : esc(tr('À obtenir'))}</p></article>`;
    }).join('')}</div>${open ? btn('lot-for', ref, tr('Lot de cette lignée, chez la Cartomancienne'), 'mfd-pay') : ''}</section>`;
  }
  function page() {
    const l = MFCollection.line(ref), names = { arbre: tr("L'arbre"), formes: tr('Les formes'), parcours: tr('Le parcours'), cartes: tr('Les cartes') };
    return `<div class="mfm-bg">${img(ART + 'bg-' + skyOf(ref) + '.jpg')}</div><i class="mfd-dim"></i><div class="mfm-page mfl is-${tab}${tab === 'arbre' && !LINEAGE_SKILLS[ref] ? ' is-bare' : ''}"><header class="mfm-head mfd-head">${MFMenu.nav()}<span class="mfl-face">${img(face(ref, l))}</span><h1>${esc(nameOf(ref))}<small>${esc(faceName(ref, l))}</small></h1>`
      + `<div class="mfl-tabs" role="group" aria-label="${esc(tr('Carte de lignée'))}">${TABS.map((t) => `<button type="button" data-act="line-tab" data-id="${t}" aria-pressed="${t === tab}">${esc(names[t])}</button>`).join('')}</div></header>`
      + `<main class="mfl-main">${tab === 'arbre' ? scene(ref, l.path, stateIn(l.path), at, 'line-skill') : tab === 'formes' ? forms(l) : tab === 'parcours' ? record(l) : cards()}<aside class="mfm-panel mfl-panel">${tab === 'arbre' ? treePanel(l) : level(l)}</aside></main></div>`;
  }
  /* A lineage never met before: its card comes first. */
  function arrival() {
    const a = MFCollection.arrival(), F = FACTIONS[skyOf(a.ref)].nom;
    return `<div class="mfm-bg">${img(ART + 'bg-' + skyOf(a.ref) + '.jpg')}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page"><main class="mfm-reward mfl-new"><div class="mfm-prize is-new">${MFMenu.burst()}<div class="mfm-card ${CardFace.cssOf({ kind: 'lignee', ref: a.ref, rank: 1 })}"><span class="mfm-pic">${img(CardFace.portrait(a.ref, 1))}</span><b>${esc(creatureName(a.ref, 1))}</b><small>${esc(tr('Carte de lignée'))}</small>${img(ART + 'card-dos.jpg', 'mfm-veil')}</div></div>`
      + `<section><p class="mfm-gain">${esc(fill(tr('Nouvelle lignée : {0}'), F))}</p><h1>${esc(nameOf(a.ref))}</h1><p>${esc(tr('Sa carte de lignée est à vous pour toujours. Elle porte son arbre de compétences et monte de niveau quand vous jouez la lignée.') + (a.gift ? ' ' + tr('Elle apporte aussi une carte de rang I.') : ''))}</p>`
      + `<div class="mfm-next"><button type="button" class="mfm-play" data-act="line-met" data-id="">${esc(tr('Continuer'))}</button>${MFProgress.told('arbre') ? `<button type="button" class="mfm-second" data-act="line-met" data-id="${a.ref}">${esc(tr('Voir la carte'))}</button>` : ''}</div></section></main></div>`;
  }
  /* True: the page must be drawn again. */
  function act(name, id, ui) {
    if (name === 'line-open') { if (!MFCollection.line(id)) return false; back = ui.mode === 'decks' ? 'decks' : 'collection'; if (ref !== id) at = 'A1'; ref = id; tab = 'arbre'; opened = true; ui.mode = 'lignee'; return false; }
    if (name === 'line-tab') { if (tab === id) return false; tab = id; return true; }
    if (name === 'line-skill') { at = id; Sound.select(); return true; }
    if (name === 'line-mark') { if (!MFCollection.setPath(ref, id)) return false; at = id; Sound.select(); return true; }
    if (name === 'line-path') { const own = LINEAGE_SKILLS[ref].paths[id].own; if (!MFCollection.setPath(ref, own)) return false; at = own[own.length - 1]; Sound.select(); return true; }
    if (name === 'line-met') { MFCollection.arrivalSeen(); if (id) act('line-open', id, ui); else { if (!MFCollection.arrival() && ui.mode === 'lots') MFDeckUI.resume(); MFMenu.refresh(); } }
    return false;
  }
  let was = tall(); window.addEventListener('resize', () => { const t = tall(); if (t !== was) MFMenu.redraw('lignee'); was = t; });

  /* --- During a match: the skills within reach, above the hand (docs/24 « Pendant la partie »). The game never stops. --- */
  let picked = null;   // the selection at the last look: the choice goes to its lineage
  let shut = false, counted = {}, asked = '';   // the player has folded the choice ; points of each lineage at the last look: a new one opens the choice again, on that lineage ; the lineage shown
  const waiting = () => { const p = player(); return p.trees && !MFUI.watch && world.state === 'playing' ? Object.keys(p.trees).filter((r) => skillsOpen(p, r).length) : []; };
  const hud = {
    key: () => {
      const p = player(), l = waiting(), now = {};
      for (const r of l) { now[r] = treePoints(p, r); if (now[r] > (counted[r] || 0)) { shut = false; asked = r; } }
      if (picked !== MFUI.selected) { picked = MFUI.selected; const r = ownLine(); if (l.indexOf(r) >= 0) asked = r; }
      counted = now; if (l.indexOf(asked) < 0) asked = l[0] || '';
      return l.length ? asked + l.map((r) => r + treePoints(p, r) + skillsOpen(p, r).join('') + bestRank(p, r)).join('|') + shut + MFUI.controlledSide : '';
    },
    html: () => {
      const p = player(), r = asked, path = (MFCollection.line(r) || { path: [] }).path, open = skillsOpen(p, r), name = creatureName(r, bestRank(p, r));
      const one = (id) => { const S = skillsOf(r)[id], on = path.indexOf(id) >= 0; return `<button type="button" class="mfh-pick${on ? ' is-path' : ''}" data-act="skill" data-id="${r}/${id}">${TreeArt.medal(S.icon, SKILL_TREE[id].rank, 'own')}<span><b>${esc(S.nom())}</b><small>${esc(skillText(r, id))}</small>${on ? `<em>${esc(tr('Sur votre voie'))}</em>` : ''}</span></button>`; };
      const badge = (x) => `<button type="button" class="mfh-treebadge" data-act="skills" data-id="${x}" aria-expanded="${x === r && !shut}">${paintIcon('skills/leaf')}<b>${counted[x]}</b><span>${esc(x !== r ? creatureName(x, bestRank(p, x)) : fill(counted[x] > 1 ? tr('{0} : compétences à choisir') : tr('{0} : une compétence à choisir'), name))}</span></button>`;
      return `<div class="mfh-treebar">${waiting().map(badge).join('')}${treeBtn(r)}</div>${shut ? '' : `<div class="mfh-picks" role="group" aria-label="${esc(tr('Choisir une compétence, pour toute la partie'))}">${open.map(one).join('')}</div>`}`;
    },
    live: () => {},
  };
  /* --- The whole trees, to be read at any time of a match. The game goes on behind them, and the hand of cards stays free. --- */
  let big = '', on = '', of = null, drawn = null, fresh = false, scrolled = 0, held = null;   // lineage shown, skill on the panel, match it was opened in, last tree painted ; selecting something else on the field closes it
  const trees = () => (MFUI.watch ? [] : Object.keys(player().trees || {})), pathOf = (r) => (MFCollection.line(r) || { path: [] }).path;
  const inMatch = (p, r) => { const open = skillsOpen(p, r), own = p.trees[r].chosen; return (id) => (own.indexOf(id) >= 0 ? 'own' : open.indexOf(id) >= 0 ? 'open' : 'shut'); };
  /* The lineage of the creature or dwelling selected, when it is the player's and has a tree. */
  const ownLine = () => { const s = MFUI.selected; return s && s.creatureId && !s.dead && isMine(s) && trees().indexOf(s.creatureId) >= 0 ? s.creatureId : ''; };
  /* r: a lineage, or '' for the one selected, else the one that has a point to spend, else the first. The same button closes. Selecting another of one's creatures or dwellings turns the pages to its tree. */
  function consult(r) {
    const l = trees(); if (!l.length) return; if (big && (!r || r === big)) { big = ''; return; }
    show(r || ownLine() || (waiting().length && asked) || l[0]);
  }
  function follow() { if (!big || held === MFUI.selected) return; const r = ownLine(); if (r && r !== big) show(r, true); else if (r || !MFUI.selected) held = MFUI.selected; }
  function show(r, hush) { const p = player(), open = skillsOpen(p, r); big = r; of = world.war || world; held = MFUI.selected; fresh = true; on = pathOf(r).find((id) => open.indexOf(id) >= 0) || open[0] || p.trees[r].chosen.slice(-1)[0] || 'A1'; if (!hush) Sound.select(); }
  const book = {
    key: () => { const p = player(); follow(); if (!big || of !== (world.war || world) || held !== MFUI.selected || !p.trees || !p.trees[big]) { big = ''; return ''; } return [big, on, p.trees[big].chosen.join(), skillsOpen(p, big).join(), bestRank(p, big), treePoints(p, big), tall(), trees().join(), MFUI.controlledSide].join('|'); },
    html: () => {
      const p = player(), r = big, T = p.trees[r], state = inMatch(p, r), S = skillsOf(r)[on], k = state(on), rank = SKILL_TREE[on].rank, pts = treePoints(p, r), l = trees();
      const why = k === 'own' ? tr('Choisie pour cette partie') : !linked(on, T.chosen) ? fill(tr('Demande {0}'), SKILL_TREE[on].from.map((id) => skillsOf(r)[id].nom()).join(' ' + tr('ou') + ' ')) : rank > bestRank(p, r) ? fill(tr("S'ouvre au rang {0}"), N[rank]) : T.chosen.length >= T.level ? tr('Tous les points de votre carte de lignée sont dépensés') : tr('Un point arrive au prochain rang');
      return `<header><img src="${CardFace.portrait(r, Math.max(1, bestRank(p, r)))}" alt=""><h2>${esc(nameOf(r))}<small>${esc(fill(tr('Compétences : {0} sur {1}'), T.chosen.length, T.level) + (pts ? ' · ' + (pts > 1 ? fill(tr('{0} points à dépenser'), pts) : tr('1 point à dépenser')) : ''))}</small></h2>`
        + (l.length > 1 ? `<div class="mfh-booktabs" role="group">${l.map((x) => `<button type="button" data-act="tree-of" data-id="${x}" aria-pressed="${x === r}">${esc(nameOf(x))}</button>`).join('')}</div>` : '')
        + `<button type="button" class="mfh-bookclose" data-act="tree-close" aria-label="${esc(tr('Fermer'))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18"/></svg></button></header>`
        + `<div class="mfh-bookin">${scene(r, T.chosen, state, on, 'tree-look', pathOf(r))}<article><small>${esc(branchOf(r, on) + ' · ' + fill(tr('Rang {0}'), N[rank]))}</small><h3>${esc(S.nom())}</h3>${k !== 'own' && pathOf(r).indexOf(on) >= 0 ? `<em>${esc(tr('Sur votre voie'))}</em>` : ''}<p>${esc(skillText(r, on))}</p>`
        + (k === 'open' ? `<button type="button" class="mfh-bookpick" data-act="skill" data-id="${r}/${on}">${esc(tr('Choisir'))}<small>${esc(tr('Pour toute la partie'))}</small></button>` : `<p class="mfh-bookwhy${k === 'own' ? ' is-own' : ''}">${esc(why)}</p>`) + '</article></div>';
    },
    live: () => {},
    /* The tree itself is painted again only when it has changed, not at each skill looked at: the game is running. */
    placed: (box) => {
      const p = player(), cv = box.querySelector('.mfl-scene canvas'), room = box.querySelector('.mfh-bookin');
      if (fresh) { const n = box.querySelector('.mfl-node[aria-pressed="true"]'); fresh = false; const a = room.querySelector('article'), under = getComputedStyle(room).flexDirection === 'column' ? a.offsetHeight : 0; room.scrollTop = n.offsetTop - room.offsetTop - (room.clientHeight - under) / 2; } else room.scrollTop = scrolled;   // a phone held sideways shows a part of the tree
      room.addEventListener('scroll', () => { scrolled = room.scrollTop; }); scrolled = room.scrollTop;
      const sig = [big, p.trees[big].chosen.join(), skillsOpen(p, big).join(), tall(), cv.clientWidth, world.seed].join('|');
      if (drawn && drawn.sig === sig) { cv.replaceWith(drawn.cv); return; }
      paintOn(cv, big, p.trees[big].chosen, inMatch(p, big)); drawn = { sig: sig, cv: cv };
    },
  };
  function pick(id) {
    const [r, k] = id.split('/');
    order({ k: 'skill', ref: r, id: k }, (o) => { if (!o.ok) { refuse(tr(o.why)); return; } Sound.upgrade(); toast(fill(tr('{0} : vos prochaines créatures de rang {1} ou plus la porteront.'), skillsOf(r)[k].nom(), N[SKILL_TREE[k].rank])); });
  }
  /* Skills on the sheet of a dwelling (those its next creature gets) or of a creature. */
  const skillsFor = (e) => (e.type === 'recruit' ? bornSkills(world.players[e.side], e.creatureId, e.rankNum) : e.skills) || [];
  /* Opens the tree of a lineage: an icon, its name in the tip. */
  const treeBtn = (r) => `<button type="button" class="mfh-seetree" data-act="tree" data-id="${r}" aria-label="${esc(tr("Voir l'arbre"))}" data-tip="${esc(tr("Voir l'arbre"))}">${TREE}</button>`;
  const treeOf = (e) => (e.creatureId && isMine(e) && trees().indexOf(e.creatureId) >= 0 ? treeBtn(e.creatureId) : '');
  const note = (e) => { const l = skillsFor(e); return l.length ? `<div class="mfh-skills" role="group" aria-label="${esc(tr('Compétences'))}">${l.map((id) => `<span tabindex="0" data-tip="${esc(skillsOf(e.creatureId)[id].nom() + '\n' + skillText(e.creatureId, id))}">${TreeArt.medal(skillsOf(e.creatureId)[id].icon, SKILL_TREE[id].rank, 'own')}</span>`).join('')}</div>` : ''; };
  /* The same skills in full, for a sheet no tip can open on (a card of the hand): [medal, name, what it does]. */
  const written = (e) => skillsFor(e).map((id) => [TreeArt.medal(skillsOf(e.creatureId)[id].icon, SKILL_TREE[id].rank, 'own'), skillsOf(e.creatureId)[id].nom(), skillText(e.creatureId, id)]);
  /* The end of a match: what the lineages have learnt, and the powers, artefacts, boons and banes laid. */
  const gained = (w) => {
    const lines = w.mastery || [], cards = w.learnt || [], all = lines.concat(cards), name = (m) => (m.ref ? nameOf(m.ref) : MFDeckUI.playedName(m.key, m.sky)), up = (l) => l.filter((m) => m.to > m.from), sway = (m) => /^influence/.test(m.key), relics = up(cards).filter((m) => !sway(m)), sways = up(cards).filter(sway); if (!all.length) return [];
    const out = [];
    if (up(lines).length) out.push(fill(tr('Nouveau niveau : {0}'), up(lines).map((m) => name(m) + ' (' + m.to + ')').join(MFI18N.comma())));
    if (relics.length) out.push(fill(tr('Un exemplaire de plus dans vos decks : {0}'), relics.map(name).join(MFI18N.comma())));
    if (sways.length) out.push(fill(tr('Carte plus forte : {0}'), sways.map((m) => name(m) + ' (' + m.to + ')').join(MFI18N.comma())));
    return [{ icon: 'mastery', title: tr('Maîtrise'), note: all.map(name).join(MFI18N.comma()), more: out, faces: lines.map((m) => CardFace.portrait(m.ref, 1)), value: '+' + all[0].gain }];   // a line of the sheet (js3d/end-ui.js) ; one game is worth the same to all of them
  };
  TreeArt.init();
  return { show: (r) => { ref = r; tab = 'arbre'; at = 'A1'; }, page: page, written: written, painted: painted, arrival: arrival, act: act, hud: hud, book: book, trees: trees, leaf: LEAF, tree: TREE, treeOf: treeOf, consult: consult, look: (id) => { on = id; Sound.select(); }, reading: () => !!big, close: () => { const was = !!big; big = ''; return was; }, pick: pick, turn: (r) => { if (r !== big) show(r); }, fold: (r) => { if (r && r !== asked) { asked = r; shut = false; } else shut = !shut; }, skillsFor: skillsFor, note: note, gained: gained, link: link, brief: brief, from: () => back };
})();
