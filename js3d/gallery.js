/* =====================================================================
 * Myths Fight 3D — gallery.js
 * The 3D gallery (docs/07 « Galerie 3D »), page viewer.html: creatures, buildings and divine powers of the four skies, chosen as cards.
 * A card the player never had is face down, as in the Codex (MFCollection.known). The 3D part is js3d/gallery-stage.js.
 * Addresses: viewer.html#oly_hoplite@3 (creature or tower, at a rank), #sanc_olympe, #asg_thorfall (power).
 * `?atelier=1` is for those who make the models: everything is face up, with the file, its size and all its animations,
 * and the models that are not in the game yet (EXTRAS), whose own address opens the workshop too.
 * The figures and the rules written on the sheets come from js3d/gallery-sheets.js.
 * ===================================================================== */
(function () {
  const ART = 'assets/ui/menus/', RANKS = [1, 2, 3, 4, 5, 6, 7], $ = (s) => root.querySelector(s), root = document.getElementById('gallery');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), fill = (s, ...v) => josa(s.replace(/\{(\d)\}/g, (_, i) => v[+i]));
  const EXTRAS = {   // models of the workshop
    oly_minotaure: { sky: 'olympe', name: tr('Minotaure'), def: { url: 'assets/models/olympe/creatures/minotaure.glb', height: 3, clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' } } },
    kun_danseur: { sky: 'svarga', name: 'Danseur-singe 沐猴舞者', def: { url: 'assets/models/kunlun/creatures/danseur.glb', scale: 1.3, galleryShade: 0.85, clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' } } },   // Kunlun: model only, not in the game yet
    kun_yuan: { sky: 'svarga', name: 'Vieux Yuan 袁公', def: { url: 'assets/models/kunlun/creatures/yuan.glb', scale: 1.42, galleryShade: 0.76, clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' } } },   // Kunlun: model only, not in the game yet
    kun_wuzhiqi: { sky: 'svarga', name: 'Wuzhiqi 无支祁', def: { url: 'assets/models/kunlun/creatures/wuzhiqi.glb', scale: 1.72, height: 3.3, galleryShade: 0.85, clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' } } },   // Kunlun: model only, not in the game yet
    kun_wukong: { sky: 'svarga', name: 'Sun Wukong 孙悟空', def: { url: 'assets/models/kunlun/creatures/wukong.glb', scale: 1.5, galleryShade: 0.85, clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' } } },   // Kunlun: model only, not in the game yet
    neu_cheval: { sky: 'olympe', name: tr('Cheval'), def: UNIT_MODELS.neu_cheval },
  };
  const hash = () => location.hash.slice(1), workshop = /[?&]atelier=1/.test(location.search) || !!EXTRAS[hash()];
  const POWER_LEVELS = { foudre: [1, 3], osiris_ward: [1, 2, 3] };   // levels at which a power changes its look
  const KINDS = [['creatures', () => tr('Créatures')], ['batiments', () => tr('Bâtiments')], ['pouvoirs', () => tr('Pouvoirs')]];
  const GESTURES = { idle: () => tr('Repos'), walk: () => tr('Marche'), attack: () => tr('Attaque'), throw: () => tr('Lancer'), brace: () => tr('Garde'), braceWalkF: () => tr('Marche en garde'), shieldWalk: () => tr('Bouclier levé'), rally: () => tr('Appel aux armes'), death: () => tr('Mort') };
  let sky = 'olympe', kind = 'creatures', ref = '', rank = 1, line = false, gesture = 'idle', level = 0, power = null, tall = false, shown = '';

  /* --- What the player may see --- */
  const sees = (key, s) => workshop || MFCollection.known(key, s || sky), isTower = (id) => !!BUILDING_DEFS[id] && BUILDING_DEFS[id].type === 'tower';
  const ranksOf = (id) => (EXTRAS[id] ? [1] : RANKS.filter((r) => sees(id + '.' + r))), towerRanks = (id) => [1].concat(Object.keys(BUILDING_MODELS[id].tiers || {}).map((t) => RANK_TIER_FIRST[t]));
  // a tower keeps the same model for several ranks: one card for each model, known with any of its ranks
  const towerSees = (id, r) => { const all = towerRanks(id), next = all[all.indexOf(r) + 1] || 8; return RANKS.some((n) => n >= r && n < next && sees(id + '.' + n)); };
  const tale = (L) => { const r = ranksOf(L.creatureId); return r.length > 6 ? L.lore : rankContent(L.rankLore, r[r.length - 1] || 1) || L.lore; };   // the story of a lineage names its ranks: only when they are all known
  const lineOf = (id) => FACTIONS[sky].lineages.find((l) => l.creatureId === id);
  function items() {   // cards of the left column
    const F = FACTIONS[sky], lines = F.lineages.map((l) => l.creatureId), here = ' ' + CardFace.cssOfSky(sky);
    if (kind === 'pouvoirs') return F.powers.map((p, i) => ({ id: p.id, name: p.nom, css: 'is-pouvoir', art: powerArt(p), seen: sees('pouvoir.' + i) }));
    if (kind === 'batiments') return lines.map((id) => ({ id: id, name: BUILDING_DEFS[id].nom, css: 'is-t1 is-place' + here, art: artFile(`assets/ui/build-icons/${id}.png`), seen: ranksOf(id).length > 0 }))
      .concat(towersOf(sky).map((id) => ({ id: id, name: BUILDING_DEFS[id].nom, css: 'is-tour' + here, art: CardFace.portrait(id, 1), seen: ranksOf(id).length > 0 })), { id: 'sanc_' + sky, name: F.sanctuaire, css: 'is-t4 is-place' + here, art: artFile(`assets/ui/sanctuaries/${sky}.png`), seen: workshop || MFCollection.open(sky) });
    return lines.map((id) => { const r = ranksOf(id)[0]; return { id: id, name: lineOf(id).lignee, css: r ? CardFace.cssOf({ kind: 'rang', ref: id, rank: r }) : '', art: r ? CardFace.portrait(id, r) : '', seen: !!r }; })
      .concat(workshop ? Object.keys(EXTRAS).filter((id) => EXTRAS[id].sky === sky).map((id) => ({ id: id, name: EXTRAS[id].name, css: 'is-artefact', art: ART + 'card-menu.jpg', seen: true })) : []);
  }
  /* Keeps a choice that exists and is face up. */
  function settle() {
    const all = items(), it = all.find((i) => i.id === ref && i.seen) || all.find((i) => i.seen); ref = it ? it.id : '';
    if (!ref) return; const ok = kind === 'creatures' ? ranksOf(ref) : isTower(ref) ? towerRanks(ref).filter((r) => towerSees(ref, r)) : [1];
    if (ok.indexOf(rank) < 0) rank = ok.filter((r) => r < rank).pop() || ok[0] || 1; if (ok.length < 2 || kind !== 'creatures') line = false;
    if (kind === 'pouvoirs') { const L = POWER_LEVELS[powerNow().behavior] || []; if (L.indexOf(level) < 0) level = L[L.length - 1] || 0; }
  }
  const powerNow = () => FACTIONS[sky].powers.find((p) => p.id === ref);

  /* --- Models, sized as in the game (js3d/render3d.js: buildModelUnit, instBuildingModel) --- */
  function unitSpec(id, r) {
    if (EXTRAS[id]) { const d = EXTRAS[id].def; return { url: d.url, clips: d.clips, shade: d.galleryShade, scale: d.scale, height: d.height || 2.6, yaw: d.faceOffset || 0, lift: d.yOffset || 0 }; }
    const d = unitModelDef(UNIT_MODELS[id], tierOfRank(r), r), k = d.rankScale != null ? d.rankScale : RANK_SCALE[tierOfRank(r)];
    return { url: d.url, clips: d.clips, shade: d.galleryShade, scale: d.scale && d.scale * k, height: (d.height || 2.6) * k, yaw: d.faceOffset || 0, lift: (d.yOffset || 0) * (d.yOffsetRankScaled ? k : 1) };
  }
  const DIM = 0.66;
  function placeSpec(id, r) {
    if (id.startsWith('sanc_')) { const d = SANCTUARY_MODELS[id.slice(5)]; return { url: d.url, clips: d.clips, height: d.height, dim: DIM }; }
    const d = BUILDING_MODELS[id], t = Object.keys(d.tiers || {}).filter((k) => RANK_TIER_FIRST[k] <= r).pop(), m = t ? d.tiers[t] : d;
    return { url: m.url, clips: d.clips, height: m.height || 2.5, yaw: d.frontX ? -Math.PI / 2 : d.yaw || 0, dim: DIM };   // the front of the Sphinx is on +X: turned to face the visitor
  }
  const specs = () => (kind === 'batiments' ? [placeSpec(ref, rank)] : line ? ranksOf(ref).map((r) => unitSpec(ref, r)) : [unitSpec(ref, rank)]);

  /* --- What a creature beats and fears --- */
  const duel = (title, type, rows, pic) => `<div><h3>${statIcon(pic)}${esc(title)} <b>${esc(type)}</b></h3>${rows.filter((r) => r[1].length).map(([label, list]) => `<p><span>${esc(label)}</span> ${esc(list.join(', '))}</p>`).join('')}</div>`;

  /* --- The sheet, on the right --- */
  const stat = GallerySheets.stats, title = (name, sub, tier) => `<header><h2>${esc(name)}</h2><p>${esc(sub.filter(Boolean).join(' · '))}${tier ? ` · <span class="mfg-tier">${tierIcon(tier)}${esc(tierName(tier))}</span>` : ''}</p></header>`;
  const tierName = (r) => (r === 7 ? tr('Divin') : r > 4 ? tr('Mythologique') : r > 2 ? tr('Surnaturel') : tr('Mortel'));
  function sheet() {
    if (!ref) return title(tr('Cartes à découvrir'), [FACTIONS[sky].nom]) + `<p class="mfx-lore">${esc(MFCollection.open(sky) ? tr('Un modèle se dévoile quand sa carte rejoint votre collection.') : tr('Ce peuple se débloque chez la Cartomancienne. Ses cartes se dévoileront une à une.'))}</p>`;
    if (kind === 'pouvoirs') { const P = powerNow(); return title(P.nom, [tr('Pouvoir divin'), FACTIONS[sky].nom]) + `<p class="mfx-lore">${esc(P.desc || GallerySheets.about(P))}</p>` + GallerySheets.power(sky, FACTIONS[sky].powers.indexOf(P), Trials3D.godOf); }
    if (EXTRAS[ref]) return title(EXTRAS[ref].name, [tr('Atelier')]);
    if (kind === 'batiments' && !isTower(ref)) {
      if (ref.startsWith('sanc_')) return title(FACTIONS[sky].sanctuaire, [tr('Sanctuaire'), FACTIONS[sky].nom]) + `<p class="mfx-lore">${esc(getInfo({ kind: 'sanctuaire', faction: sky, hp: 1, maxHp: 1, armor: 'batiment' }).lore)}</p>`;
      const P = demeureParams(ref, 1); return title(BUILDING_DEFS[ref].nom, [tr('Demeure'), lineOf(ref).lignee]) + `<p class="mfx-lore">${esc(tale(lineOf(ref)))}</p>` + stat([[tr('Prix, en or'), P.cost], [tr('Revenu'), '+' + P.income + ' → +' + demeureParams(ref, RANK_MAX).income], [tr('Vague'), P.interval.toLocaleString(MFI18N.getLang()) + ' s']]);
    }
    const tower = isTower(ref), st = tower ? towerStats(ref, rank) : computeStats(ref, rank), who = tower ? towerIdentity(ref, rank) : null, L = tower ? null : lineOf(ref);
    if (line) return title(L.lignee, [tr('Toute la lignée'), FACTIONS[sky].nom]) + `<p class="mfx-lore">${esc(tale(L))}</p><p class="is-hint">${esc(tr('Chaque rang garde ici sa taille de la partie. Touchez un chiffre pour le voir seul.'))}</p>` + GallerySheets.lineage(ref, ranksOf(ref));
    const rows = [[tr('PV'), st.hp, 'hp'], [tr('Dégâts'), st.dmg, 'dmg'], [tr('Cadence'), st.atkSpeed.toLocaleString(MFI18N.getLang(), { maximumFractionDigits: 2 }) + ' /s', 'atkSpeed'], [tr('Portée'), st.range, 'range']].concat(tower ? [] : [[tr('Vitesse'), st.speed, 'speed'], [tr('Vision'), st.vision, 'vision']]);
    const atk = tower ? BUILDING_DEFS[ref].attack : st.attack, arm = tower ? 'batiment' : st.armor;
    return title(tower ? who.nom : creatureName(ref, rank), [tower ? tr('Tour') : L.lignee, fill(tr('Rang {0}'), CardFace.NUMERALS[rank])], rank) + `<p class="mfx-lore">${esc(tower ? who.lore : rankContent(L.rankLore, rank) || L.lore)}</p>` + stat(rows) + (tower ? '' : GallerySheets.worth(ref, rank))
      + `<div class="mfx-duel">${duel(tr('Attaque'), ATK_LABELS[atk], [[tr('Forte contre'), strongAgainst(atk, true)], [tr('Faible contre'), strongAgainst(atk, false)]], attackIcon(atk))}${duel(tr('Armure'), ARM_LABELS[arm], [[tr('Craint'), facingArmor(arm, true)], [tr('Résiste à'), facingArmor(arm, false)]], armorIcon(arm))}</div>`
      + (tower ? '' : GallerySheets.creature(ref, rank, sees));
  }
  /* On a phone held upright, the sheet is a strip at the bottom: this button gives it most of the screen. */
  const grow = () => `<button type="button" class="mfg-grow" data-act="grow" data-id="" aria-expanded="${tall}" aria-label="${esc(tr('Agrandir la fiche'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg></button>`;
  function facts() {   // workshop only
    const f = workshop && kind !== 'pouvoirs' && GalleryStage.facts(); if (!f) return '';
    const s = specs()[0], lost = Object.entries(s.clips || {}).filter(([, n]) => f.clips.indexOf(n) < 0).map(([k, n]) => k + ' → ' + n);
    return `<div class="mfg-facts"><b>${esc(s.url.split('/').pop())}</b><p>${esc(ref)} · ${[f.size.x, f.size.y, f.size.z].map((v) => v.toFixed(2)).join(' × ')} u</p>${lost.length ? `<p class="is-lost">${esc(tr('Animations absentes du fichier :') + ' ' + lost.join(', '))}</p>` : ''}<p>${f.clips.map((n) => `<button type="button" data-act="clip" data-id="${esc(n)}">${esc(n)}</button>`).join('')}</p></div>`;
  }

  /* --- The hand, below the plinth --- */
  function hand() {
    const hidden = tr('Carte à découvrir');
    if (!ref) return '';
    if (kind === 'pouvoirs') { const L = POWER_LEVELS[powerNow().behavior] || []; return L.length ? `<nav class="mfg-pills">${L.map((n) => `<button type="button" data-act="level" data-id="${n}" aria-pressed="${n === level}">${esc(tr('Niveau') + ' ' + n)}</button>`).join('')}</nav>` : ''; }
    const tower = isTower(ref), all = kind === 'creatures' && !EXTRAS[ref] ? RANKS : kind === 'batiments' && tower ? towerRanks(ref) : []; if (!all.length) return '';
    return `<nav class="mfg-hand" aria-label="${esc(tr('Rangs'))}" style="--n:${all.length}">${all.map((r, i) => ((tower ? towerSees(ref, r) : sees(ref + '.' + r)) ? CardFace.html({ act: 'rank', id: r, on: !line && r === rank, css: CardFace.cssOf({ kind: tower ? 'tour' : 'rang', ref: ref, rank: r }), art: CardFace.portrait(ref, r), name: tower ? towerIdentity(ref, r).nom : creatureName(ref, r), rank: r, style: `--i:${i}` }) : CardFace.html({ act: 'hidden', id: r, back: hidden, style: `--i:${i}` }))).join('')}</nav>`;
  }
  function gestures() {
    if (!ref || kind === 'pouvoirs') return '';
    const f = GalleryStage.facts(), clips = (kind === 'creatures' && f && specs()[line ? Math.max(0, specs().length - 1) : 0].clips) || {}, list = Object.keys(GESTURES).filter((g) => clips[g] && f && (line ? ['idle', 'walk', 'attack', 'death'].indexOf(g) >= 0 : f.clips.indexOf(clips[g]) >= 0) && (g !== 'throw' || clips.throw !== clips.attack));
    return list.map((g) => `<button type="button" data-act="gesture" data-id="${g}" aria-pressed="${g === gesture}">${esc(GESTURES[g]())}</button>`).join('')
      + (kind === 'creatures' && !EXTRAS[ref] && ranksOf(ref).length > 1 ? `<button type="button" class="is-line" data-act="line" data-id="" aria-pressed="${line}">${esc(tr('Toute la lignée'))}</button>` : '')
      + `<button type="button" class="is-turn" data-act="spin" data-id="" aria-pressed="${GalleryStage.spin()}" aria-label="${esc(tr('Faire tourner le socle'))}" title="${esc(tr('Faire tourner le socle'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 8.5A8 8 0 1 0 20 13M20 4v5h-5"/></svg></button>`;
  }

  /* --- The page --- */
  function build() {
    document.title = 'Myths Fight — ' + tr('Galerie 3D'); if (parent !== window) root.classList.add('is-inside');
    root.innerHTML = `<div class="mfm-bg"><img alt=""><img alt=""></div><i class="mfg-veil"></i><canvas></canvas><i class="mfg-veil is-front"></i><div class="mfg-feet"></div><div class="mfm-page mfg-page"><header class="mfm-head"><h1>${esc(tr('Galerie 3D'))}</h1><nav class="mfm-gods" aria-label="${esc(tr('Peuple'))}"></nav></header>`
      + `<main><section class="mfg-left"><nav class="mfg-pills is-kinds" aria-label="${esc(tr('À voir'))}"></nav><div class="mfg-cards"></div></section><section class="mfg-mid"><div class="mfg-hole" role="status"></div><nav class="mfg-pills is-gestures" aria-label="${esc(tr('Animations'))}"></nav><div class="mfg-below"></div></section><section class="mfm-panel mfx-sheet mfg-sheet" tabindex="0"></section></main></div>`;
    GalleryStage.init($('canvas'), matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function draw() {   // everything but the model
    root.dataset.kind = kind; root.dataset.sky = sky; settle();
    $('.mfm-gods').innerHTML = FACTION_MENU_IDS.map((s) => `<button type="button" data-act="sky" data-id="${s}" aria-pressed="${s === sky}">${esc(FACTIONS[s].nom)}</button>`).join('');
    $('.is-kinds').innerHTML = KINDS.map(([k, name]) => `<button type="button" data-act="kind" data-id="${k}" aria-pressed="${k === kind}">${esc(name())}</button>`).join('');
    const all = items(), box = $('.mfg-cards'); box.style.setProperty('--rows', Math.ceil(all.length / 2));
    box.innerHTML = all.map((it) => (it.seen ? CardFace.html({ act: 'ref', id: it.id, on: it.id === ref, css: it.css, art: it.art, name: it.name }) : CardFace.html({ act: 'hidden', id: it.id, back: tr('Carte à découvrir') }))).join('');
    $('.mfg-below').innerHTML = hand(); $('.is-gestures').innerHTML = gestures(); $('.mfg-sheet').innerHTML = grow() + sheet() + facts(); $('.mfg-sheet').scrollTop = 0; fit();
  }
  function backdrop() {
    const src = `${ART}bg-${sky}.jpg`, [a, b] = root.querySelectorAll('.mfm-bg img'), next = a.classList.contains('is-on') ? b : a, old = next === a ? b : a; if (old.classList.contains('is-on') && old.getAttribute('src') === src) return;
    next.onload = () => { next.classList.add('is-on'); old.classList.remove('is-on'); }; next.src = src; GalleryStage.setSky(sky, src);
  }
  const fit = () => { const r = $('.mfg-hole').getBoundingClientRect(); GalleryStage.resize({ x: r.x, y: r.y, w: Math.max(80, r.width), h: Math.max(80, r.height) }); };
  const say = (t) => { $('.mfg-hole').textContent = t; };
  /* Shows the choice. The address follows, so that it can be kept or sent. */
  async function show() {
    draw(); backdrop(); const here = !ref ? '' : kind === 'pouvoirs' ? sky.slice(0, 3) + '_' + ref : ref + (kind === 'creatures' && !EXTRAS[ref] || isTower(ref) ? '@' + rank : kind === 'batiments' ? '@demeure' : ''), key = here + (line ? '*' : '') + (level || '');
    try { history.replaceState(null, '', here ? '#' + here : location.pathname + location.search); } catch (e) {}
    if (kind === 'pouvoirs' && ref) { GalleryStage.clear(); say(''); playPower(); shown = key; return; }
    stopPower(); if (!ref) { GalleryStage.clear(); say(''); shown = ''; return; }
    if (key === shown) return; shown = key; const wait = setTimeout(() => say(tr('Chargement…')), 350);
    try {
      if (!await GalleryStage.show(specs())) return;
      gesture = 'idle'; say(''); feet(); draw();
      if (!line && kind === 'creatures' && !EXTRAS[ref]) { const all = ranksOf(ref), n = all[all.indexOf(rank) + 1]; if (n) GalleryStage.preload(unitSpec(ref, n).url); }
    } catch (e) { say(tr('Ce modèle n\'a pas pu être chargé.')); shown = ''; } finally { clearTimeout(wait); }
  }
  function feet() { $('.mfg-feet').innerHTML = line ? ranksOf(ref).map((r) => `<button type="button" data-act="rank" data-id="${r}" aria-label="${esc(fill(tr('Rang {0}'), CardFace.NUMERALS[r]))}">${CardFace.NUMERALS[r]}</button>`).join('') : ''; }

  /* --- Divine powers: the game itself, without its interface, plays them in a frame (js3d/power-demo.js) --- */
  function playPower() {
    const id = sky + '.' + ref;
    if (power) { power.contentWindow.postMessage({ mfPowerPlay: id, level: level }, location.origin); return; }
    say(tr('Chargement…')); power = document.createElement('iframe'); power.title = powerNow().nom; power.tabIndex = -1; power.src = 'index.html?pouvoir=' + id + (level ? '&niveau=' + level : ''); $('canvas').after(power);
  }
  function stopPower() { if (power) { power.remove(); power = null; } }
  addEventListener('message', (e) => {
    if (!power || e.source !== power.contentWindow || !e.data || !e.data.mfPowerText) return;
    power.classList.add('is-on'); say('');
  });

  /* --- Choices --- */
  function pickGesture(g) { gesture = g; GalleryStage.play(g, g === 'death'); $('.is-gestures').innerHTML = gestures(); }
  function step(d) { const all = kind === 'creatures' ? ranksOf(ref) : isTower(ref) ? towerRanks(ref).filter((r) => towerSees(ref, r)) : [], r = all[all.indexOf(rank) + d]; if (r) { rank = r; line = false; show(); } }
  function next(d) { const all = items().filter((i) => i.seen), i = all.findIndex((k) => k.id === ref); if (all.length > 1) { ref = all[(i + d + all.length) % all.length].id; show(); } }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, id = b.dataset.id;
    if (act === 'sky') { sky = id; show(); } else if (act === 'kind') { kind = id; show(); } else if (act === 'ref') { ref = id; show(); }
    else if (act === 'rank') { rank = +id; line = false; show(); } else if (act === 'line') { line = !line; show(); } else if (act === 'level') { level = +id; show(); }
    else if (act === 'gesture') pickGesture(id); else if (act === 'clip') GalleryStage.play(id);
    else if (act === 'grow') { tall = !tall; root.classList.toggle('is-tall', tall); b.setAttribute('aria-expanded', tall); fit(); }
    else if (act === 'spin') { GalleryStage.spin(!GalleryStage.spin()); $('.is-gestures').innerHTML = gestures(); }
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && parent !== window && parent.closeBestiaireOverlay) parent.closeBestiaireOverlay();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') step(e.key === 'ArrowRight' ? 1 : -1); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); next(e.key === 'ArrowDown' ? 1 : -1); }
  });

  /* --- Hand on the model: drag to turn, wheel or two fingers to come closer --- */
  function touch() {
    const el = $('canvas'), on = new Map(); let gap = 0;
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]); GalleryStage.hold(true); gap = 0; });
    el.addEventListener('pointermove', (e) => {
      const p = on.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; on.set(e.pointerId, [e.clientX, e.clientY]);
      if (on.size > 1) { const [a, b] = [...on.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) GalleryStage.zoom(gap / d); gap = d; return; }
      if (GalleryStage.spin() && Math.abs(dx) > 2) { GalleryStage.spin(false); $('.is-gestures').innerHTML = gestures(); }   // the visitor looks at something: the plinth stays where it is put
      GalleryStage.drag(dx, dy);
    });
    const up = (e) => { on.delete(e.pointerId); gap = 0; if (!on.size) GalleryStage.hold(false); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); GalleryStage.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }

  function read() {   // the address says what to show
    const m = /^(\w+?)(?:@(\w+))?$/.exec(hash()) || [], id = m[1] || '', s = FACTION_MENU_IDS.find((f) => f.slice(0, 3) === id.slice(0, 3) || id === 'sanc_' + f);
    if (EXTRAS[id]) { sky = EXTRAS[id].sky; ref = id; return; } if (!s) { sky = FACTION_MENU_IDS.find((f) => f === MFDecks.cur().faction) || 'olympe'; return; } sky = s;
    const pw = FACTIONS[s].powers.find((p) => id === s.slice(0, 3) + '_' + p.id); if (pw) { kind = 'pouvoirs'; ref = pw.id; return; }
    ref = id; rank = Math.min(7, Math.max(1, +m[2] || 1)); if (isTower(id)) rank = towerRanks(id).filter((r) => r <= rank).pop(); kind = isTower(id) || id.startsWith('sanc_') || m[2] === 'demeure' ? 'batiments' : 'creatures';
  }
  build(); touch(); read(); show(); addEventListener('resize', fit); addEventListener('hashchange', () => { read(); line = false; show(); });
  let last = 0; requestAnimationFrame(function loop(t) {
    requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000); last = t; if (power) return; GalleryStage.tick(dt);
    if (line) GalleryStage.feet().forEach((p, i) => { const b = $('.mfg-feet').children[i]; if (b) b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, 6px)`; });
  });
})();
