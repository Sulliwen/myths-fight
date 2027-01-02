/* =====================================================================
 * Myths Fight 3D — war-ui.js
 * What a match with several roads (js/war.js, docs/06 §2bis) adds to the screens: the small map with every Sanctuary at its place, the buttons that send a dwelling
 * to another road, the mark above it, and the room where everyone takes a seat. Styles: assets/ui/menus/hud.css and menus.css.
 * ===================================================================== */
const WarUI = (function () {
  const { esc, fill } = MFMenu, art = 'assets/ui/sanctuaries/';
  const MINE = '#8FD0FF', FOE = '#FF8A7A', PULSE = 3;   // PULSE: creatures too many in our half that make an emblem light up
  const war = () => world.war, SIDES = ['left', 'right'];
  /* The small map is there in every match: one with a single road is a board with one road and two seats. Neither in the introduction nor in « Rééquilibrage ». */
  const LONE = { roads: [[0, 1]], place: [{ x: 0, z: 0, a: 0 }] }, board = () => (war() ? war().map : LONE), lands = () => (war() ? war().roads : [world]), focus = () => (war() ? War3D.focus() : 0), shown = () => !world.tutorial && !world.workshop;
  const team = (s) => (war() ? war().seats[s].team : s), mySeat = () => (war() ? War3D.seat() : SIDES.indexOf(player().side)), myTeam = () => (MFUI.watch ? 0 : team(mySeat())), facOf = (s) => (war() ? war().seats[s].base.faction : world.players[SIDES[s]].faction);
  /* The end of a road held by our side (0 left, 1 right), or -1: two rivals fight there. */
  const ourEnd = (r) => board().roads[r].findIndex((s) => team(s) === myTeam());
  const foeOf = (r) => war().map.roads[r][ourEnd(r) === 0 ? 1 : 0];
  const nth = (s) => (war().seats[s].base.isAI ? tr('IA') : fill(tr('Joueur {0}'), s + 1));   // for a watcher
  function who(side) {   // under the name of a pantheon, at the top
    const s = war().map.roads[world.road][side === 'left' ? 0 : 1]; if (MFUI.watch) return nth(s); return s === War3D.seat() ? tr('Vous') : team(s) === myTeam() ? tr('Allié') : tr('Adversaire');
  }
  function faceOf(side) { const s = war().map.roads[world.road][side === 'left' ? 0 : 1]; return s === War3D.seat() && !MFUI.watch ? MFAccount.face() : Duel.face(s); }
  function nameOf(r) {
    if (!war() && !MFUI.watch) return tr('Votre route');
    const k = ourEnd(r), s = War3D.seat(), nom = (i) => FACTIONS[facOf(i)].nom; if (k < 0 || MFUI.watch) return fill(tr('{0} contre {1}'), nom(board().roads[r][0]), nom(board().roads[r][1]));
    if (war().map.roads[r][k] !== s) return fill(tr('Route de votre allié : {0}'), nom(war().map.roads[r][k]));
    return War3D.me().held.length > 1 ? fill(tr('Votre route contre {0}'), nom(foeOf(r))) : tr('Votre route');
  }
  const inDanger = (r) => { const k = ourEnd(r), w = lands()[r]; if (k < 0 || w.shut || MFUI.watch) return false; const side = k ? 'right' : 'left', x = w.players[side].sanctuaire.x; return warPressure(w, side) >= PULSE || w.units.some((u) => !u.dead && u.side !== side && Math.abs(u.x - x) < 130); };

  /* --- The small map --- */
  let box = null;   // { k, x, z, w, h }: scale, the spot of the map in the middle, and the size of the canvas
  const SIZES = [0.7, 1, 1.4, 1.9, 2.5], GOLD = '#F2C14E', EDGE = 22, SIEGE = 214;   // SIZES: chosen by the player (« mapSize », js/data.js) ; EDGE: room for the emblems around the roads ; SIEGE: side of the canvas of the triangle, which turns
  const colorOf = (s) => { const W = war(); if (team(s) === myTeam()) return MINE; return W && W.map.siege && W.seats.findIndex((q) => q.team !== myTeam()) !== s ? GOLD : FOE; };   // two rivals, two colours
  function frame() {
    const M = board(); if (M.siege) { box = { k: (SIEGE / 2 - EDGE) / Math.hypot(M.place[0].z, SANCTUARY_PAN), x: 0, z: 0, w: SIEGE, h: SIEGE }; return; }
    const xs = M.place.map((p) => p.x), zs = M.place.map((p) => p.z), x0 = Math.min(...xs) - MAP_WORLD_W / 2, x1 = Math.max(...xs) + MAP_WORLD_W / 2, z0 = Math.min(...zs) - MAP_WORLD_D_HALF, z1 = Math.max(...zs) + MAP_WORLD_D_HALF, w = 244, k = (w - 2 * EDGE) / (x1 - x0);
    box = { k: k, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: w, h: Math.round((z1 - z0) * k) + 2 * EDGE };
  }
  /* From a road to the canvas. The triangle turns with the camera: the top of the small map is always the top of the screen. */
  const turned = () => (board().siege ? War3D.yaw() : 0);
  function spot(r, x, z) {
    const p = board().place[r], c = Math.cos(p.a), s = Math.sin(p.a), X = p.x + x * c + z * s - box.x, Z = p.z + z * c - x * s - box.z, y = turned(), C = Math.cos(y), S = Math.sin(y);
    return [box.w / 2 + (X * C - Z * S) * box.k, box.h / 2 + (X * S + Z * C) * box.k];
  }
  /* The one Sanctuary of a player: at the end of his first road. */
  const endOf = (s, r) => wx(lands()[r].players[board().roads[r][0] === s ? 'left' : 'right'].sanctuaire.x), homeOf = (s) => { const r = war() ? war().seats[s].held[0] : 0; return spot(r, endOf(s, r), 0); };
  const campName = (s) => FACTIONS[facOf(s)].nom + ' · ' + (world.sandbox || (MFUI.watch && !war()) ? (s ? tr('Joueur 2') : tr('Joueur 1')) : MFUI.watch ? nth(s) : s === mySeat() ? tr('Vous') : team(s) === myTeam() ? tr('Allié') : tr('Adversaire'));
  const pct = (el, at) => { el.style.left = (at[0] / box.w * 100).toFixed(1) + '%'; el.style.top = (at[1] / box.h * 100).toFixed(1) + '%'; };
  function eye(g) {   // what the camera shows: always the same size for the same zoom, so it may stick out of the map
    g.beginPath(); viewCorners().forEach((c, i) => { const p = spot(focus(), c.x, c.z); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
  }
  /* The camera goes to a spot of the small map, given as parts of its width and height (the inverse of « spot »). */
  function seek(fx, fy) {
    const u = (fx - 0.5) * box.w / box.k, v = (fy - 0.5) * box.h / box.k, y = turned(), C = Math.cos(y), S = Math.sin(y); War3D.seek(box.x + u * C + v * S, box.z + v * C - u * S);
  }
  /* Pressed, then dragged: the camera follows the pointer, turned as it is. A plain click on an emblem glides to that Sanctuary and turns the camera to face its road (« goCamp »).
   * Taken before the buttons of the map, which only answer the keyboard ; the bar at the top moves the map itself (js3d/panels.js). */
  let held = null; const SLIP = 8;   // SLIP: px a click may slip before it is a drag, at least ; on an emblem, it is a click as long as the pointer is on it
  const landOf = (e) => (e.target.closest ? e.target.closest('.mfh-land') : null);
  function pull(e) { const r = held.el.getBoundingClientRect(); MFUI.hudAt = null; seek((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }   // hudAt: the edge of the screen does not scroll meanwhile
  function grab(e) { try { held.el.setPointerCapture(e.pointerId); } catch (x) {} }
  window.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) { held = null; return; }   // two fingers zoom
    const el = landOf(e); if (!el || e.button || !shown()) return; const camp = e.target.closest('.is-camp'); held = { el: el, id: e.pointerId, camp: camp && +camp.dataset.id, x: e.clientX, y: e.clientY, slip: Math.max(SLIP, camp ? camp.offsetWidth / 2 : 0) }; if (!camp) { grab(e); pull(e); }
  });
  window.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return; if (!shown() || !held.el.isConnected) { held = null; return; }
    if (held.camp != null) { if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < held.slip) return; held.camp = null; grab(e); } pull(e);
  });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => { if (!held || e.pointerId !== held.id) return; const s = held.camp; held = null; if (t === 'pointerup' && s != null && shown()) goCamp(s); });
  window.addEventListener('click', (e) => { if (e.detail && landOf(e)) e.stopPropagation(); }, true);
  const size = () => { const v = MFSettings.get('mapSize'); return SIZES.includes(v) ? v : 1; };
  function grow(d) { const i = SIZES.indexOf(size()) + d; if (!SIZES[i]) return; Sound.select(); MFSettings.set('mapSize', SIZES[i]); }
  /* Folded, only its bar is left. It starts folded, everywhere, until the player opens it. */
  const folded = () => MFSettings.get('mapFold') !== false;
  function fold() { const el = document.querySelector('.mfh-roads'), v = !folded(); Sound.select(); MFPanels.pin(el, () => { MFSettings.set('mapFold', v); el.firstElementChild.classList.toggle('is-folded', v); }); }
  const sizeBtn = (d, name, path) => `<button type="button" data-act="map-size" data-id="${d}" data-b="${d < 0 ? 'less' : 'more'}" aria-label="${esc(name)}" data-tip="${esc(name)}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="${path}"/></svg></button>`;
  const map = {
    key: () => (war() ? 'w' + war().kind + war().seats.map((s) => s.base.faction).join() + War3D.seat() : shown() ? 'l' + facOf(0) + facOf(1) + mySeat() + !!world.sandbox : ''),
    html: () => {
      frame(); return `<div class="mfh-map" style="--w:${box.w};--h:${box.h}" data-b="box"><p>${sizeBtn(-1, tr('Réduire la carte'), 'M6 12H18')}<i aria-hidden="true"></i>${sizeBtn(1, tr('Agrandir la carte'), 'M6 12H18M12 6V18')}<button type="button" class="is-fold" data-act="map-fold" data-b="fold"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15L12 9L18 15"/></svg></button></p><div class="mfh-land"><canvas data-b="map" aria-hidden="true"></canvas>`
        + board().roads.map((_, r) => `<button type="button" class="is-road" data-act="road" data-id="${r}" data-b="road${r}" aria-label="${esc(nameOf(r))}"${war() ? ` data-tip="${esc(nameOf(r))}"` : ''} style="width:${(MAP_WORLD_W * box.k / box.w * 100).toFixed(1)}%"></button>`).join('')
        + (war() ? war().seats : SIDES).map((_, s) => `<button type="button" class="is-camp" data-act="camp" data-id="${s}" data-b="camp${s}" aria-label="${esc(campName(s))}" data-tip="${esc(campName(s))}" style="--c:${colorOf(s)}"><img src="${art}${facOf(s)}.png" alt="" draggable="false"></button>`).join('') + '</div></div>';
    },
    live: (b) => {
      const S = size(), D = 2 * Math.max(1, S), W = Math.round(box.w * D), H = Math.round(box.h * D), g = b.map.getContext('2d'); if (b.map.width !== W || b.map.height !== H) { b.map.width = W; b.map.height = H; }
      b.box.style.setProperty('--k', S); b.less.setAttribute('aria-disabled', String(S === SIZES[0])); b.more.setAttribute('aria-disabled', String(S === SIZES[SIZES.length - 1]));
      const shut = folded(), name = shut ? tr('Déplier la carte') : tr('Replier la carte'); b.box.classList.toggle('is-folded', shut); b.fold.setAttribute('aria-expanded', String(!shut)); b.fold.setAttribute('aria-label', name); b.fold.setAttribute('data-tip', name); b.fold.classList.toggle('is-danger', shut && lands().some((_, r) => inDanger(r)));
      g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, box.w, box.h);
      lands().forEach((w, r) => {
        const el = b['road' + r]; el.setAttribute('aria-pressed', String(r === focus())); el.classList.toggle('is-danger', inDanger(r)); el.classList.toggle('is-shut', !!w.shut);
        pct(el, spot(r, 0, 0)); el.style.transform = `translate(-50%, -50%) rotate(${(turned() - board().place[r].a).toFixed(3)}rad)`;
        const a = spot(r, -MAP_WORLD_W / 2, 0), z = spot(r, MAP_WORLD_W / 2, 0); g.lineCap = 'round'; g.strokeStyle = w.shut ? 'rgba(255,243,220,.12)' : r === focus() ? 'rgba(255,243,220,.42)' : 'rgba(255,243,220,.22)'; g.lineWidth = 9; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(z[0], z[1]); g.stroke();
        const k = ourEnd(r), ours = k < 0 ? '' : k ? 'right' : 'left', dot = (e, R) => { if (e.dead || (world.fog && !MFUI.watch && e.side !== ours && !(ours && seenBy(w, ours, e)))) return; const q = spot(r, wx(e.x), wz(e.y)); g.fillStyle = colorOf(board().roads[r][e.side === 'left' ? 0 : 1]); g.beginPath(); g.arc(q[0], q[1], R, 0, 6.3); g.fill(); };
        for (const u of w.units) dot(u, 2);
      });
      eye(g);
      (war() ? war().seats : SIDES).forEach((s, i) => { const el = b['camp' + i]; pct(el, homeOf(i)); el.classList.toggle('is-shut', !!s.out); });
    },
  };
  function go(r, x) { if (r !== focus()) Sound.select(); War3D.look(r, true, x); }
  /* To the Sanctuary of a player. In the triangle, every click turns the camera: one of his two roads is laid level, ours first, or the other one when that road is level already. Elsewhere, by the road in focus if it leads there, else by one of ours. */
  let last = { s: -1, t: 0 };
  function goCamp(s) {
    const t = Date.now(), twice = last.s === s && t - last.t < 450; last = { s: s, t: t }; if (twice) return;   // a double click turns once
    const y = War3D.heading(); if (MFUI.watch) watchPlayer(war() ? { seat: s } : { side: SIDES[s] });
    if (!war()) { go(0, endOf(s, 0)); return; }
    if (war().map.siege) {
      const level = (r) => Math.cos(y - war().map.place[r].a) > 0.995, cost = (r) => (level(r) ? 4 : 0) + (war().roads[r].shut ? 2 : 0) + (War3D.me().held.includes(r) ? 0 : 1);
      const to = war().seats[s].held.slice().sort((a, b) => cost(a) - cost(b))[0]; go(to, endOf(s, to)); return;
    }
    const l = war().seats[s].held, r = l.includes(War3D.focus()) ? War3D.focus() : l.find((q) => War3D.me().held.includes(q)); const to = r == null ? l[0] : r; go(to, endOf(s, to)); }

  /* --- Another road for the creatures of a dwelling --- */
  const ARROWS = { up: 'M12 20V5M5 12L12 5L19 12', down: 'M12 4V19M5 12L12 19L19 12', left: 'M20 12H5M12 5L5 12L12 19', right: 'M4 12H19M12 5L19 12L12 19' };
  function way(from, to) { const p = war().map.place, a = p[from], x = p[to].x - a.x, z = p[to].z - a.z, lx = x * Math.cos(a.a) - z * Math.sin(a.a), lz = z * Math.cos(a.a) + x * Math.sin(a.a); return Math.abs(lx) > Math.abs(lz) ? (lx > 0 ? 'right' : 'left') : lz > 0 ? 'down' : 'up'; }
  const reach = () => (war() && War3D.me().views[world.road] ? warReach(war(), War3D.seat(), world.road) : []);
  const sendBtns = () => reach().map((r) => `<button type="button" data-act="send" data-id="${r}" data-b="send${r}"><svg class="is-bold" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="${ARROWS[way(world.road, r)]}"/></svg></button>`).join('');
  function liveSend(b, put) {
    const l = selectedDemeures(MFUI); for (const r of reach()) {
      const el = b['send' + r]; if (!el) continue; const lit = l.length > 0 && l.every((d) => d.road === r), name = lit ? tr('Rappeler sur sa route') : tr('Changer de route');
      put(el, '.is-on', lit); put(el, 'aria-pressed', String(lit)); put(el, 'aria-label', name + ', ' + nameOf(r)); put(el, 'data-tip', name + '\n' + (lit ? (player().guest ? tr('Ses prochaines créatures resteront sur cette route.') : tr('Ses prochaines créatures partiront de votre Sanctuaire.')) : nameOf(r) + '\n' + tr('Ses prochaines créatures y partiront, depuis le Sanctuaire de cette route.')));
    }
  }
  function send(r) {
    const l = selectedDemeures(MFUI), lit = l.length > 0 && l.every((d) => d.road === r); if (!l.length) return;
    order({ k: 'road', ids: idsOf(l), to: lit ? world.road : r }, (a) => { if (a.ok) { Sound.select(); toast(lit ? tr('Renfort rappelé') : fill(tr('Renfort envoyé : {0}'), FACTIONS[facOf(war().map.roads[r][ourEnd(r)])].nom)); } else refuse(tr(a.why)); });
  }
  function badges(g) {   // above the dwellings that send their creatures elsewhere
    if (!war()) return;
    for (const b of world.buildings) if (b.road != null && !b.dead && !Fog3D.hides(b) && b.side === player().side) {
      const p = project(b.x, b.y, 4.2); if (!p.vis) continue; g.save(); g.translate(p.x, p.y); g.fillStyle = 'rgba(24,14,22,.85)'; g.strokeStyle = MINE; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 10, 0, 6.3); g.fill(); g.stroke();
      g.scale(0.62, 0.62); g.translate(-12, -12); g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ARROWS[way(world.road, b.road)])); g.restore();
    }
  }

  /* --- The room --- */
  const KINDS = [['duo', '2 v 2', () => tr('Les Voies jumelles')], ['trio', '3 v 3', () => tr('Les Trois Voies')], ['etau', '2 v 1', () => tr("L'Étau")], ['discorde', '1 v 1 v 1', () => tr('La Pomme de discorde')]];
  const READY = KINDS.map((k) => k[0]);
  const ruleOf = (kind) => ({ duo: tr('Chacun tient sa route, un allié tient l’autre. Vos Sanctuaires partagent leur vie. Vous pouvez bâtir chez votre allié, et une demeure peut envoyer ses créatures sur l’autre route.'),
    trio: tr('Trois routes côte à côte. Vous pouvez bâtir chez tous vos alliés. Une demeure n’envoie ses créatures que sur la route voisine.'),
    etau: tr('Seul au centre d’une longue route, face à deux alliés qui l’attaquent des deux côtés et peuvent bâtir l’un chez l’autre. Il a deux fois plus de vie, d’or et de pioches.'),
    discorde: tr('Trois joueurs, trois Sanctuaires, une route entre chacun. Le dernier debout l’emporte.') })[kind];
  function lobby(r, bg, title, skies, img) {
    const T = r.table, map = WAR_MAPS[T.kind], fac = (f) => (f && FACTIONS[f] ? `<span class="mfm-pic">${img(f)}</span>` : '<span class="mfm-pic is-any">?</span>');
    const seat = (i) => {
      const s = T.seats[i], me = i === T.you, state = s.ai ? fill(tr('IA · {0}'), AI_LEVELS[s.ai].nom) : !s.on ? tr('Déconnecté') : s.ok ? tr('Prêt') : me && r.faction ? FACTIONS[r.faction].nom : tr('Choisit son peuple…');
      const levels = s.ai && T.host && !r.ok ? `<div class="mfm-seg" role="group" aria-label="${esc(tr('Niveau de l’IA'))}">${Object.keys(AI_LEVELS).map((l) => `<button type="button" data-act="war-ai" data-id="${i}" data-value="${l}" aria-pressed="${l === s.ai}">${esc(AI_LEVELS[l].nom)}</button>`).join('')}</div>` : '';
      const pick = s.ai && T.host && !r.ok ? ` data-act="war-sky" data-id="${i}" aria-label="${esc(tr('Changer le peuple de l’IA'))}" title="${esc(tr('Changer le peuple de l’IA'))}"` : ' disabled', face = MFFaces.img(me ? MFAccount.face() : Duel.face(i));
      return `<article class="mfm-seat${me ? ' is-me' : ''}${s.ok ? ' is-ready' : ''}"><button type="button" class="mfm-face"${pick}>${fac(me ? r.faction : s.faction)}</button>${face}<div><b>${esc(me ? tr('Vous') : s.ai ? (s.faction ? FACTIONS[s.faction].nom : tr('Au hasard')) : s.faction ? FACTIONS[s.faction].nom : tr('Joueur'))}</b><small>${esc(state)}</small>${levels}</div>`
        + (s.ai && !r.ok ? `<button type="button" class="mfm-second mfm-sit" data-act="war-sit" data-id="${i}" aria-label="${esc(tr('Prendre cette place'))}" title="${esc(tr('Prendre cette place'))}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8H19M15 4L19 8L15 12M20 16H5M9 12L5 16L9 20"/></svg></button>` : '') + '</article>';
    };
    const teams = map.teams.map((t, k) => `<section class="mfm-team is-t${k}" aria-label="${esc(fill(tr('Camp {0}'), k + 1))}"><h2>${esc(map.teams.length === 3 ? '' : t.includes(T.you) ? tr('Votre camp') : tr('Camp adverse'))}</h2>${t.map(seat).join('')}</section>`).join('<i class="mfm-versus" aria-hidden="true">' + esc(tr('contre')) + '</i>');
    const people = T.seats.filter((s) => !s.ai).length;
    return bg + `<div class="mfm-page is-war">${title}<div class="mfm-code"><span>${esc(tr('Code'))}</span><strong>${esc(r.code)}</strong><button type="button" class="mfm-second" data-act="duel-copy">${esc(tr('Copier le lien'))}</button>${FriendsUI.pick(!T.seats.some((s) => s.ai))}</div>`
      + `<p class="mfm-news"><b>${esc(KINDS.find((k) => k[0] === T.kind)[2]())}</b> ${esc(ruleOf(T.kind))}</p><main class="mfm-war">${teams}</main>`
      + `<footer>${T.host ? MFMenu.fogSwitch(`data-act="duel-fog" aria-checked="${T.fog}"${r.ok ? ' disabled' : ''}`) : `<p>${esc(T.fog ? tr('Avec brouillard de guerre') : tr('Sans brouillard de guerre'))}</p>`}${MFMenu.eyesSwitch()}<div class="mfm-hand" role="group" aria-label="${esc(tr('Votre peuple'))}">${skies.map((id) => `<button type="button" data-act="duel-sky" data-id="${id}" aria-pressed="${id === r.faction}"${r.ok ? ' disabled' : ''}><span class="mfm-pic">${img(id)}</span><b>${esc(FACTIONS[id].nom)}</b></button>`).join('')}</div><button type="button" class="mfm-play" data-act="duel-ready">${esc(r.ok ? tr('Attendre, je change') : people > 1 ? tr('Prêt') : tr('Jouer avec des IA'))}</button></footer></div>`;
  }
  /* --- The end of a match, and the wait before it (js/menu-ui.js) --- */
  const versus = () => { const T = war().teams.map((t) => t.seats.map((s) => FACTIONS[facOf(s)].nom).join(', ')), k = myTeam(); return [T[k]].concat(T.filter((_, i) => i !== k)).join(' ' + tr('contre') + ' '); };
  const modeName = () => KINDS.find((k) => k[0] === war().kind);
  function verdict() {
    const W = war(); if (MFUI.watch) return { best: facOf(W.map.teams[W.winner][0]), fallen: facOf(W.map.teams[(W.winner + 1) % W.teams.length][0]), names: W.map.teams[W.winner].map((s) => FACTIONS[facOf(s)].nom).join(', '), recap: modeName()[2]() + ' : ' + versus() };
    const won = W.winner === myTeam(), lone = W.map.teams[myTeam()].length === 1, sole = W.map.teams[W.winner] && W.map.teams[W.winner].length === 1;
    return { won: won, best: facOf(W.map.teams[W.winner][0]), fallen: facOf(won ? W.map.teams[(W.winner + 1) % W.teams.length][0] : War3D.seat()),
      line: won ? (W.map.siege ? tr('Vous êtes le dernier debout.') : sole || W.map.double == null ? tr('Les Sanctuaires ennemis sont tombés.') : tr('Le Sanctuaire ennemi est tombé.')) : lone ? tr('Votre Sanctuaire est tombé.') : tr('Vos Sanctuaires sont tombés.'), recap: modeName()[2]() + ' : ' + versus() };
  }
  /* 0: our side, 1: the adversary, 2: the second rival (assets/ui/menus/hud.css, « is-hue »). */
  const hueOf = (s) => [MINE, FOE, GOLD].indexOf(colorOf(s));
  return { colorOf, hueOf, verdict, versus, modeName, who, faceOf, nameOf, map, grow, fold, seek, go, goCamp, sendBtns, liveSend, send, badges, campName, lobby, KINDS, READY };
})();
