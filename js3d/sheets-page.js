/* =====================================================================
 * Myths Fight 3D — sheets-page.js
 * The complete sheets (docs/07 « Fiches complètes »), page sheets.html: every creature, one card per tier, and every divine power, sky by sky.
 * It is the reward of whoever has beaten all the gods (MFProgress.ended): nothing is face down here. Before that, the page only says how many gods are left. `?atelier=1` opens it for those who work on the game.
 * Figures and rules come from js/data.js, through js3d/gallery-sheets.js ; looks and sources from js3d/sheets-notes.js. Addresses: sheets.html#khemet, #oly_hoplite, #asg_thor.
 * ===================================================================== */
(function () {
  const root = document.getElementById('sheets'), $ = (s) => root.querySelector(s), S = GallerySheets, N = CardFace.NUMERALS, zh = MFI18N.getLang() === 'zh';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), fill = (s, ...v) => s.replace(/\{(\d)\}/g, (_, i) => v[+i]).replace(/ (?=[%s]([ ,.;:]|$))/g, '\u00a0');
  const TIERS = [[1, 2], [3, 4], [5, 6], [7]], tierName = [tr('Mortel'), tr('Surnaturel'), tr('Mythologique'), tr('Divin')], ranksOf = (l) => (l.length > 1 ? fill(tr('Rangs {0} et {1}'), N[l[0]], N[l[1]]) : fill(tr('Rang {0}'), N[l[0]]));
  const ROLES = { tank: tr('Tank'), melee: tr('Mêlée'), ranged: tr('Distance'), fast: tr('Rapide'), aoe: tr('Zone'), flyer: tr('Volant'), heavy: tr('Siège') };
  const p = (html, cls) => `<p${cls ? ` class="${cls}"` : ''}>${html}</p>`, more = (title, html) => `<details><summary>${esc(title)}</summary>${html}</details>`, uniq = (l) => l.filter((x, i) => l.indexOf(x) === i);

  /* --- How to read them --- */
  function guide() {
    const STEP = [tr('Commun'), tr('Champion'), tr('Héros'), tr('Prodige'), tr('Légende'), tr('Demi-dieu'), tr('Apothéose')], WHAT = [tr('Ce qu’un sceptique aurait vu'), tr('Peuples et prodiges, sans grande légende'), tr('Monstres et héros des grands récits'), tr('Dieux et immortels')];
    const said = [[tr('Recrutement'), tr('Une demeure fait naître une créature à chaque fois que ce délai s’écoule. Il ne change pas avec le rang.')], [tr('Prix'), tr('Au rang I, c’est celui de la demeure. Ensuite, c’est l’or à payer pour monter à ce rang, avec la carte de ce rang.')],
      [tr('Compétences'), tr('À chaque nouveau rang, vous en choisissez une. Chacune demande la précédente de sa branche.')]];
    return `<section id="lire"><div class="mfs-in"><h2>${esc(tr('Lire les fiches'))}</h2><div class="mfs-tiers">${TIERS.map((l, i) => `<div style="flex:${l.length}"><h3>${tierIcon(l[0])}${esc(tierName[i])}</h3><p>${esc(WHAT[i])}</p><ol>${l.map((r) => `<li><b>${N[r]}</b>${esc(STEP[r - 1])}</li>`).join('')}</ol></div>`).join('')}</div>${said.map(([t, s]) => p(`<b>${esc(t)}.</b> ${esc(s)}`)).join('')}</div></section>`;
  }

  /* --- Creatures --- */
  const bodyOf = (id, r) => (r === 2 && SHEET_NOTES[id].tiers[0].second ? 2 : cardPortraits(id)[r - 1]), upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);   // some cards show the same portrait at ranks 1 and 2, when the model changes
  function body(id, r, name) {
    const src = (pose) => `assets/ui/sheets/${id}-${bodyOf(id, r)}-${pose}.webp`;
    return `<div class="mfs-pic"><img src="${src('idle')}" alt="${esc(name)}" loading="lazy" decoding="async"><img class="is-attack" src="${src('attack')}" alt="" loading="lazy" decoding="async"></div>`;
  }
  function tier(L, i) {
    const id = L.creatureId, ranks = TIERS[i], first = ranks[0], st = ranks.map((r) => computeStats(id, r)), C = CREATURES[id], T = SHEET_NOTES[id].tiers[i], names = uniq(ranks.map((r) => creatureName(id, r))), other = ranks[1] && bodyOf(id, ranks[1]) !== bodyOf(id, first);
    const num = (v) => S.num(v, 2), costs = ranks.map((r) => S.worthOf(id, r)), rows = [[tr('PV'), ...st.map((s) => num(s.hp))], [tr('Dégâts'), ...st.map((s) => num(s.dmg))], ...costs[0].map(([, , , label], k) => [label, ...costs.map((c) => c[k][1])]),
      [tr('Cadence'), ...st.map((s) => num(s.atkSpeed) + ' /s')], [tr('Portée'), ...st.map((s) => num(s.range))], [tr('Vitesse'), ...st.map((s) => num(s.speed))], [tr('Vision'), ...st.map((s) => num(s.vision))]];
    const caps = ranks.slice().reverse().reduce((l, r) => l.concat(S.caps(id, r).filter((c) => !l.some((x) => x[0] === c[0]))), []), worn = S.worn(id, () => true), skills = S.skillsAt(id, ranks), count = (skills.match(/<dt>/g) || []).length;
    const atk = st[0].attack, arm = st[0].armor, against = (good, a, bad, b) => [[good, a], [bad, b]].filter((x) => x[1].length).map(([t, l]) => `${esc(t)} ${esc(l.join(', '))}`).join('<br>');
    const lore = uniq(ranks.map((r) => rankContent(L.rankLore, r)).filter(Boolean));
    return `<figure><header>${p(tierIcon(first) + esc(tierName[i] + ' · ' + ranksOf(ranks)))}<h4>${esc(names.join(' · '))}</h4></header>${body(id, first, names[0])}`
      + S.table([tr('Rang'), ...ranks.map((r) => N[r])], rows)
      + `<figcaption>${other ? `<div class="mfs-second">${body(id, ranks[1], names[names.length - 1])}${p(`<b>${esc(fill(tr('Rang {0}'), N[ranks[1]]))}</b><br>${T.second ? esc(upper(tr(T.second))) : ''}`)}</div>` : ''}${p(esc(tr(T.look)))}${lore.map((t) => p(esc(t), 'is-tale')).join('')}`
      + [[tr('Dans les textes'), T.source], [tr('Rang inventé'), T.idea], [tr('Écart assumé'), T.gap], ['', T.note]].filter((x) => x[1]).map(([t, s]) => p((t ? `<b>${esc(t)}.</b> ` : '') + esc(tr(s)), 'is-source')).join('') + '</figcaption>'
      + `<div class="mfs-rules">${p(`${statIcon(attackIcon(atk))}<span><b>${esc(tr('Attaque') + ' · ' + ATK_LABELS[atk])}</b><br>${against(tr('Forte contre'), strongAgainst(atk, true), tr('Faible contre'), strongAgainst(atk, false))}</span>`, 'is-type')}${p(`${statIcon(armorIcon(arm))}<span><b>${esc(tr('Armure') + ' · ' + ARM_LABELS[arm])}</b><br>${against(tr('Craint'), facingArmor(arm, true), tr('Résiste à'), facingArmor(arm, false))}</span>`, 'is-type')}`
      + S.block(tr('Capacités'), caps.length ? S.facts(caps) : p(esc(tr('Aucune')))) + (worn.length ? S.block(tr('Artefacts'), S.facts(worn)) : '') + (count ? more(tr('Compétences') + ' (' + count + ')', skills) : '') + '</div></figure>';
  }
  /* The whole tree, with where each skill comes from, then the ready-made paths. */
  function tree(id) {
    const T = LINEAGE_SKILLS[id]; if (!T) return ''; const all = Object.keys(T.skills).sort((a, b) => SKILL_TREE[a].rank - SKILL_TREE[b].rank);
    const branch = (b) => `<div><h5>${esc(T.branches[b]())}</h5>${all.filter((k) => (b === 'L' ? 'AL' : b === 'R' ? 'BR' : 'C').indexOf(k[0]) >= 0).map((k) => { const s = T.skills[k]; return p(`<b>${esc(s.nom())}</b> <small>${esc(fill(tr('Rang {0}'), N[SKILL_TREE[k].rank]))}</small><br>${esc(s.does(s.n))}${s.myth ? `<em>${esc(s.myth())}</em>` : ''}`); }).join('')}</div>`;
    return more(tr('Arbre de compétences'), `<div class="mfs-tree">${['L', 'C', 'R'].map(branch).join('')}</div><h5>${esc(tr('Voies toutes faites'))}</h5>${T.paths.map((w) => p(`<b>${esc(w.nom())}</b> · ${esc(w.why())}<br>${esc(w.own.map((k) => T.skills[k].nom()).join(zh ? '、' : ', '))}`)).join('')}`);
  }
  function lineage(L) {
    const id = L.creatureId, n = SHEET_NOTES[id];
    return `<article id="${id}"><header><h3>${esc(L.lignee)}</h3>${p(esc(ROLES[CREATURES[id].role] + ' · ' + BUILDING_DEFS[id].nom))}</header>${p(`<b>${esc(tr('Fil rouge'))}.</b> ${esc(tr(n.thread))}${n.rule ? ' ' + esc(tr(n.rule)) : ''}`, 'mfs-thread')}<div class="mfs-four">${TIERS.map((_, i) => tier(L, i)).join('')}</div><div class="mfs-tree-box">${tree(id)}</div></article>`;
  }

  /* --- Divine powers --- */
  function power(sky, P, i) {
    return `<article class="mfs-power" id="${sky.slice(0, 3)}_${P.id}"><img src="${powerArt(P)}" alt="" loading="lazy" decoding="async"><div><h3>${esc(P.nom)}</h3>${p(esc(P.desc || S.about(P)))}<div class="mfs-cols">${S.power(sky, i, Trials3D.godOf)}</div></div></article>`;
  }

  /* --- One sky --- */
  const section = (sky) => { const F = FACTIONS[sky]; return `<section class="is-${sky}" id="${sky}"><div class="mfs-banner"><img src="assets/ui/menus/bg-${sky}.jpg" alt="" loading="lazy"><div><h2>${esc(F.nom)}</h2>${p(`<b>${esc(tr(F.specialty.nom))}.</b> ${esc(specialtyText(sky))}`)}<nav class="mfs-pills" aria-label="${esc(F.nom)}">${F.lineages.map((L) => `<a href="#${L.creatureId}">${esc(L.lignee)}</a>`).join('')}<a class="is-powers" href="#pouvoirs-${sky}">${paintIcon('powers')}${esc(tr('Pouvoirs divins'))}</a></nav></div></div>`
    + `<div class="mfs-in">${F.lineages.map(lineage).join('')}<h2 id="pouvoirs-${sky}">${esc(tr('Pouvoirs divins'))}</h2>${F.powers.map((P, i) => power(sky, P, i)).join('')}</div></section>`; };

  /* --- The page --- */
  document.title = 'Myths Fight — ' + tr('Fiches complètes'); document.documentElement.lang = MFI18N.getLang(); if (parent !== window) root.classList.add('is-inside');
  const G = MFCollection.gods(), open = /[?&]atelier=1/.test(location.search) || MFProgress.ended(), leave = () => { if (parent !== window && parent.closeBestiaireOverlay) parent.closeBestiaireOverlay(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
  if (!open) { root.innerHTML = `<header><h1>${esc(tr('Fiches complètes'))}</h1></header><main class="mfs-closed"><img src="assets/ui/menus/card-dos.jpg" alt=""><p>${esc(fill(tr('Battez tous les dieux pour les ouvrir ({0} / {1}).'), G.won, G.all))}</p></main>`; return; }
  root.innerHTML = `<header><h1>${esc(tr('Fiches complètes'))}</h1><nav class="mfs-pills"><a href="#lire">${esc(tr('Lire les fiches'))}</a>${FACTION_MENU_IDS.map((s) => `<a href="#${s}">${esc(FACTIONS[s].nom)}</a>`).join('')}</nav><button type="button" class="mfs-pose" aria-pressed="false">${paintIcon('duel')}<span>${esc(tr('Voir à l’attaque'))}</span></button></header><main>${guide()}${FACTION_MENU_IDS.map(section).join('')}</main>`;
  /* Straight there, then again once what is around is really laid out (content-visibility: heights are guessed until then). */
  const go = (id) => { const to = document.getElementById(id); if (!to) return; let n = 0; const jump = () => { to.scrollIntoView({ behavior: 'instant' }); if (++n < 4) requestAnimationFrame(jump); }; jump(); };
  root.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'), b = e.target.closest('.mfs-pose');
    if (a) { e.preventDefault(); const id = a.getAttribute('href').slice(1); go(id); try { history.replaceState(null, '', '#' + id); } catch (x) { /* opened from a file */ } }
    if (b) { const on = root.classList.toggle('is-fighting'); b.setAttribute('aria-pressed', on); b.lastElementChild.textContent = on ? tr('Voir au repos') : tr('Voir à l’attaque'); }
  });
  addEventListener('hashchange', () => go(location.hash.slice(1))); if (location.hash) go(location.hash.slice(1));
})();
