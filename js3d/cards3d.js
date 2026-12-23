/* =====================================================================
 * Myths Fight 3D — cards3d.js
 * Interface of the cards during a match (docs/18): hand, draw piles, dragging, magnet, incarnation and
 * the card lying under each building. Rules live in js/cards.js; this file only shows and sends.
 *
 * Two ways to play a card: drag it (press, move, release), or click it, then click the target. A ground
 * card taken with a click uses the usual placement (press to fix, drag to orient, release to build), with
 * the magnet. Either way the card floats beside a red ghost, or lies on the ground under a valid one.
 *
 * The building cards of the "cartes" HUD (js3d/hud-ui.js, any match without a deck) follow the same gesture: the
 * "fan" grab. They are not in a hand: they cost gold only, and stay available once built.
 * main3d.js calls: active, down/move/up/tap/wheel/cancel (input), draw (HUD), updateAim and sync (scene).
 * ===================================================================== */
const Cards3D = (function () {
  const RATIO = 1.5, DRAG_PX = 6, CLICK_PX = 80, CLICK_MS = 350;            // card height / width (same as assets/ui/menus/card-dos.jpg) ; drag threshold ; a shorter or quicker gesture that ends over the hand is still a click
  const FACE_W = 256, FACE_H = 384;
  const PLATE_W = 3.3, PLATE_D = PLATE_W * RATIO;   // card lying on the ground, in world units (footprint: 4.4 × 4.3)
  const BASE_SCALE = 0.84;                   // buildings shrink a little so that their card shows around them
  const MAGNET_REACH = 3.2, SNAP_PX = 95;    // magnet: ground (world units), dwelling or Sanctuary (px)
  const BORN_T = 1.15, RANK_T = 0.7, BURN_T = 1.3;
  const TITLE = "Macondo, 'Noto Serif SC', 'Songti SC', SimSun, Georgia, serif", BODY = "'Alegreya Sans', 'Segoe UI', 'Noto Sans SC', 'Microsoft YaHei', sans-serif";
  const STYLE = {   // frame, art background (top, bottom)
    mortel:   { frame: '#E9DEC8', sky: ['#7fb2d9', '#e9cf9f'] },          // cards of a lineage: one frame per tier, the numeral gives the rank
    mythique: { frame: '#C98A4B', sky: ['#7a4a2c', '#e0a86a'] },
    mythologique: { frame: '#A9C6E6', sky: ['#33507e', '#a9c8ea'] },
    legendaire: { frame: '#F2C14E', sky: ['#7a3d10', '#ffe08a'] },
    tour:     { frame: '#B9B7BE', sky: ['#6d7f99', '#c3bfae'], label: () => tr('Tour') },
    pouvoir:  { frame: '#7B5BC7', sky: ['#1c1240', '#6a4bb8'], label: () => tr('Pouvoir divin') },
  };

  let grab = null;        // { uid, fan (building card of the HUD, or null), mode: 'press'|'drag'|'held', x, y, t0, far, facing, ground, spot, target, stick, over }
  let hoverUid = 0, lastSnap = '', deckOf = null;
  const pos = new Map();  // uid → displayed { x, y, s, a } of a hand card (eased towards its slot)
  const faces = new Map(), textures = new Map();
  const beds = new Map(); // building id → { b, mesh, glow, count, t, kind, burn }
  let plate = null, rings = [], back = null, layout = null, art = 0;

  const cards = () => { const p = player(); return p && p.cards || null; };
  const active = () => MFUI.mode === 'play' && !!cards();
  const busy = () => !!grab;
  const kindOf = (card) => CARD_KINDS[card.kind];
  const NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const rankOf = (card) => (card.kind === 'lignee' ? 1 : card.rank || 0);   // 0: tower or power
  const styleOf = (card) => { const r = rankOf(card); return STYLE[r === 5 || r === 6 ? 'mythologique' : r ? tierOfRank(r) : card.kind]; };
  const ease = (k, dt) => 1 - Math.exp(-k * dt);

  /* --- Card faces (canvas): the same picture serves the HUD and the ground --- */
  function cardName(card) {
    if (card.kind === 'pouvoir') return FACTIONS[player().faction].powers[card.ref].nom;
    const def = BUILDING_DEFS[card.ref];
    if (card.kind === 'tour') return towerIdentity(card.ref, 1).nom;
    return card.kind === 'lignee' ? def.nom : creatureName(def.creatureId, card.rank);
  }
  function fitFont(g, text, max, size, family, weight) {
    do { g.font = (weight || 400) + ' ' + size + 'px ' + family; size -= 1; } while (size > 11 && g.measureText(text).width > max);
  }
  function face(card) {
    const im = card.kind === 'pouvoir' ? null : buildIcon(card.ref), ready = !im || (im.complete && im.naturalWidth > 0);
    const key = MFI18N.getLang() + '|' + card.kind + '|' + card.ref + '|' + rankOf(card) + '|' + ready + '|' + art;
    let c = faces.get(key);
    if (c) return c;
    const S = styleOf(card), numeral = NUMERALS[rankOf(card)], g = (c = document.createElement('canvas')).getContext('2d');
    c.width = FACE_W; c.height = FACE_H; c.mfKey = key;
    const round = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    round(0, 0, FACE_W, FACE_H, 18); g.fillStyle = S.frame; g.fill();
    g.save(); round(14, 14, FACE_W - 28, 262, 9); g.clip();
    const sky = g.createLinearGradient(0, 14, 0, 276); sky.addColorStop(0, S.sky[0]); sky.addColorStop(1, S.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, FACE_W, 280);
    if (im && ready) g.drawImage(im, 22, 50, 212, 212);
    else if (card.kind === 'pouvoir') drawIcon3D(g, powerIcon(FACTIONS[player().faction].powers[card.ref]), 63, 78, 130, '#ffe08a');
    g.restore();
    if (numeral) {   // rank given by the card
      g.font = '400 60px ' + TITLE; g.textAlign = 'left'; g.textBaseline = 'alphabetic';   // left side: the next card of the hand covers the right one
      g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#2A1822'; g.strokeText(numeral, 26, 136); g.fillStyle = '#FFF3DC'; g.fillText(numeral, 26, 136);
    }
    const cost = '' + cardCost(player(), card);   // gold cost, top left
    g.fillStyle = '#2A1822'; g.beginPath(); g.arc(46, 46, 33, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#F2C14E'; g.stroke();
    g.fillStyle = '#FFD54A'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitFont(g, cost, 50, 31, BODY, 800); g.fillText(cost, 46, 48);
    g.fillStyle = card.kind === 'pouvoir' ? '#FFF3DC' : '#2A1822'; g.textBaseline = 'alphabetic';
    const name = cardName(card); fitFont(g, name, FACE_W - 28, 37, TITLE); g.fillText(name, FACE_W / 2, 319);
    const label = S.label ? S.label() : rankLabel(rankOf(card)); fitFont(g, label, FACE_W - 40, 25, BODY, 700); g.fillText(label, FACE_W / 2, 354);
    faces.set(key, c);
    return c;
  }
  /* Same look as the building cards of the HUD (.is-cartes .mfh-slot, assets/ui/menus/hud.css). */
  function fanFace(card) {
    const im = buildIcon(card.ref), ready = im.complete && im.naturalWidth > 0, key = 'fan|' + MFI18N.getLang() + '|' + card.ref + '|' + ready + '|' + art;
    let c = faces.get(key);
    if (c) return c;
    const def = BUILDING_DEFS[card.ref], g = (c = document.createElement('canvas')).getContext('2d'), r = 20;
    c.width = FACE_W; c.height = FACE_H; c.mfKey = key;
    const pill = (x, y, w, h, q) => { g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.fill(); };
    g.fillStyle = '#E9DEC8'; pill(0, 0, FACE_W, FACE_H, r);
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '800 38px ' + BODY;
    const w = g.measureText('' + def.cost).width + 36; g.fillStyle = '#2A1822'; pill(16, 16, w, 54, 27); g.fillStyle = '#FFD98A'; g.fillText('' + def.cost, 16 + w / 2, 45);
    if (ready) g.drawImage(im, 43, 74, 170, 170);
    g.fillStyle = '#2A1822'; g.textBaseline = 'alphabetic'; g.font = '400 35px ' + TITLE;
    const words = def.nom.split(' '), lines = [''];
    for (const word of words) { const next = (lines[lines.length - 1] + ' ' + word).trim(); if (g.measureText(next).width > FACE_W - 28 && lines[lines.length - 1]) lines.push(word); else lines[lines.length - 1] = next; }
    const shown = lines.length > 2 ? [def.nom] : lines;
    shown.forEach((line, i) => { fitFont(g, line, FACE_W - 24, 35, TITLE); g.fillText(line, FACE_W / 2, (shown.length > 1 ? 280 : 298) + i * 36); });
    const note = card.kind === 'tour' ? tr('Tour de défense') : CREATURES[def.creatureId].nom.mortel; fitFont(g, note, FACE_W - 30, 27, BODY, 500); g.fillText(note, FACE_W / 2, 354);
    faces.set(key, c);
    return c;
  }
  function texture(card) {
    const c = face(card); let t = textures.get(c.mfKey);
    if (!t) { t = new THREE.CanvasTexture(c); t.anisotropy = 8; textures.set(c.mfKey, t); }
    return t;
  }
  if (document.fonts && document.fonts.load) Promise.all(['400 40px Macondo', "700 25px 'Alegreya Sans'", "800 31px 'Alegreya Sans'"].map(f => document.fonts.load(f))).then(() => { art++; }, () => {});

  /* --- Hand layout --- */
  function measure(W, H) {
    const n = cards().hand.length, narrow = W < 700, side = narrow ? 104 : 176;
    const cw = narrow ? 62 : Math.max(82, Math.min(112, W * 0.075)), ch = cw * RATIO;
    const room = W - side - (narrow ? 14 : side), step = n > 1 ? Math.min(cw * 0.9, (room - cw) / (n - 1)) : 0;
    const tucked = !!MFUI.selected || (grab && grab.mode !== 'press') || MFUI.divineMode !== null || MFUI.abilityMode !== null;
    const cx = side + room / 2, top = H - (tucked ? 46 : ch * 0.99);
    layout = { W: W, H: H, cw: cw, ch: ch, top: top, tucked: tucked, narrow: narrow, pw: narrow ? 40 : 66, slots: [] };
    for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; layout.slots.push({ x: cx + k * step, y: top + ch / 2 + k * k * 1.2, r: k * 0.028 }); }
    layout.burn = { x: W - (narrow ? 92 : 168) - (MFUI.touch ? 62 : 0), y: H - (MFEnv.compact ? 148 : 96),   // left of the touch back button
      w: narrow ? 84 : 154, h: 84 };
    return layout;
  }
  function cardAt(mx, my) {
    if (!layout || !cards()) return null;
    const hand = cards().hand, hit = (card) => {
      const q = pos.get(card.uid); if (!q) return false;
      const w = layout.cw * q.s, h = layout.ch * q.s;
      return Math.abs(mx - q.x) <= w / 2 && my >= q.y - h / 2 && my <= Math.max(q.y + h / 2, hoverUid === card.uid ? layout.H : 0);
    };
    const hov = hand.find(card => card.uid === hoverUid); if (hov && hit(hov)) return hov;
    for (let i = hand.length - 1; i >= 0; i--) if (hit(hand[i])) return hand[i];
    return null;
  }
  const inBurn = (mx, my) => { const b = layout && layout.burn; return !!b && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h; };
  const grabbed = () => !grab ? null : grab.fan || (cards() ? handCard(player(), grab.uid) : null);

  /* --- Building cards of the HUD --- */
  const FAN_PLATE = 1.3;                     // the building keeps its full size here: a larger card shows around it
  const fanCard = (ref) => ({ uid: 'fan', kind: BUILDING_DEFS[ref].type === 'tower' ? 'tour' : 'lignee', ref: ref, fan: true });
  /* Pointer pressed on a card of the HUD. Released there: usual placement ; further: drag. */
  function take(ref) {
    if (MFUI.mode !== 'play' || cards()) return;
    const again = MFUI.placing === ref, card = fanCard(ref);
    start(card, 'press'); grab.fan = card; grab.again = again; pos.delete('fan'); measureFan();
  }
  function measureFan() {
    const us = hudScale(), W = window.innerWidth / us, H = window.innerHeight / us, size = HUD3D.cardSize();
    layout = { W: W, H: H, cw: size.w * 0.74 / us, ch: size.h * 0.7 / us, top: H, tucked: true, narrow: W < 700, pw: 0, slots: [], burn: null };
  }
  /* A building chosen in the HUD, by a click or a key, is a held card. */
  function followPlacing() {
    if (cards()) return;
    const on = MFUI.mode === 'play' && MFUI.placing && HUD3D.style() === 'cartes';
    if (grab && grab.mode === 'held' && (!on || grab.fan.ref !== MFUI.placing)) grab = null;
    if (on && !grab) { const card = fanCard(MFUI.placing); grab = { uid: 'fan', fan: card, mode: 'held', x: 0, y: 0, t0: 0, far: 0, facing: null, ground: null, spot: null, target: null, stick: 0, over: false }; pos.delete('fan'); }
    if (grab) measureFan();
  }

  /* --- Input. Each function returns true when the cards used the event. --- */
  function start(card, mode) {
    cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null; MFUI.group = null;
    grab = { uid: card.uid, mode: mode, x: MFUI.mx, y: MFUI.my, t0: performance.now(), far: 0, facing: null, ground: null, spot: null, target: null, stick: 0, over: false };
  }
  /* The card is out of the hand, under the pointer (not when the pointer is over the hand or a panel). */
  const HAND_PX = 50;
  const floats = () => !!grab && (grab.mode === 'drag' || (grab.mode === 'held' && !!layout && (!!MFUI.aim || (MFUI.mx >= 0 && MFUI.my <= layout.H - HAND_PX))));
  function down() {
    if (!active() || MFUI.aim || (grab && grab.mode === 'held' && floats())) return false;
    const card = cardAt(MFUI.mx, MFUI.my);
    if (!card) return false;
    if (grab && grab.mode === 'held' && grab.uid === card.uid) { cancel(); return true; }
    start(card, 'press'); return true;
  }
  function move() {
    if (!grab || grab.mode === 'held') return;
    grab.far = Math.max(grab.far, Math.hypot(MFUI.mx - grab.x, MFUI.my - grab.y));
    if (grab.mode === 'press' && grab.far > DRAG_PX) { grab.mode = 'drag'; Sound.select(); }
  }
  function up() {
    if (!grab || grab.mode === 'held') return false;
    if (grab.fan) move();
    const click = grab.mode === 'press' || (layout && MFUI.my > layout.H - layout.ch && (grab.far < CLICK_PX || performance.now() - grab.t0 < CLICK_MS));   // the hand often moves a little during a click
    if (click) {
      const card = grabbed(), again = grab.again; grab = null;
      if (card && card.fan) { if (!again) startPlacing(card.ref); } else if (card) hold(card);
      return true;
    }
    aim(); drop(); return true;
  }
  /* Takes a card with a click or a key [1-7]: the next click plays it. */
  function hold(card) {
    const why = cardBlocked(world, player(), card);
    if (why) { grab = null; toast(tr(why)); Sound.error(); return; }
    start(card, 'held');
    if (kindOf(card).target === 'sol') { MFUI.placing = card.ref; MFUI.facing = null; }
    Sound.select();
  }
  function holdIndex(i) { const card = active() && cards().hand[i]; if (card) { if (grab && grab.uid === card.uid) cancel(); else hold(card); } }
  /* Click while a rank or power card is held. Ground cards go through the usual placement instead (see place). */
  function tap() {
    if (!grab || grab.mode !== 'held' || MFUI.placing) return false;
    if (hitButtons(MFUI.mx, MFUI.my)) return true;
    aim();
    if (grab.target) drop(); else { toast(tr('Choisissez une cible')); Sound.error(); }
    return true;
  }
  /* Usual placement, with the held card: called by commitPlacement (main3d.js). */
  function place(x, y, facing) {
    const card = grabbed(), at = card && snapSpot(world, player(), card.ref, x, y, facing, MAGNET_REACH, MAP.sx, MAP.sz) || { x: x, y: y };   // a turned building is wider: it may have to step aside
    if (card && card.fan) return buyBuilding(world, player(), card.ref, at.x, at.y, facing);   // stays held, for the next one
    const r = playCard(world, player(), card ? card.uid : 0, { x: at.x, y: at.y, facing: facing });
    if (r.ok) { pos.delete(card.uid); grab = null; }
    return r;
  }
  /* Where a click would put the held ground card, or null. */
  function spot() { if (!grab || grab.mode !== 'held') return null; aim(); return grab && grab.spot; }
  function drop() {
    const card = grabbed(), g = grab; grab = null; hideGhost();
    if (!card) return;
    const p = player(), q = pos.get(card.uid);
    if (g.over) { burnCard(p, card.uid); Sound.upgrade(); toast(tr('Carte brûlée') + '  +' + CFG.cards.burnGold + '◆'); pos.delete(card.uid); return; }
    if (g.spot || g.target) {
      const r = card.fan ? buyBuilding(world, p, card.ref, g.spot.x, g.spot.y, g.facing) : playCard(world, p, card.uid, g.spot ? { x: g.spot.x, y: g.spot.y, facing: g.facing } : { b: g.target });
      if (r.ok) { pos.delete(card.uid); (g.spot ? Sound.build : Sound.evolve)(); return; }
      toast(tr(r.why)); Sound.error();
    } else if (MFUI.my < layout.H - layout.ch) { const why = cardBlocked(world, p, card); toast(why ? tr(why) : kindOf(card).target === 'sol' ? tr('Emplacement invalide') : tr('Choisissez une cible')); Sound.error(); }
    if (q) { q.x = MFUI.mx; q.y = MFUI.my; }   // the card flies back to the hand from where it was released
  }
  function cancel() { if (!grab) return false; const placing = MFUI.placing; grab = null; if (placing) cancelPlacing(); hideGhost(); return true; }
  /* Wheel while dragging a ground card: turns the front by an eighth of a turn. */
  function wheel(dir) {
    const card = grabbed();
    if (!card || grab.mode !== 'drag' || kindOf(card).target !== 'sol') return false;
    const from = grab.facing == null ? (player().side === 'left' || card.kind === 'tour' ? Math.PI / 2 : -Math.PI / 2) : grab.facing;
    grab.facing = from + dir * Math.PI / 4; return true;
  }

  /* --- Aim: what the grabbed card would be played on --- */
  function aim() {
    const card = grabbed(); if (!card) { grab = null; return; }
    grab.ground = null; grab.spot = null; grab.target = null; grab.over = grab.mode === 'drag' && inBurn(MFUI.mx, MFUI.my);
    if (grab.over || cardBlocked(world, player(), card)) return;
    if (!floats() || (layout && MFUI.my > layout.H - HAND_PX && !MFUI.aim)) return;   // back over the hand, or over a panel
    const p = player(), us = hudScale(), K = kindOf(card);
    if (K.target === 'sol') {
      const gd = grab.ground = MFUI.aim || pickGround(MFUI.nx, MFUI.ny);
      if (grab.mode === 'held') grab.facing = MFUI.facing;
      grab.spot = gd && (card.fan || !buildBlocked(world, p, card.ref)) && snapSpot(world, p, card.ref, gd.x, gd.y, grab.facing, MAGNET_REACH, MAP.sx, MAP.sz);
    } else {
      let best = SNAP_PX;
      for (const e of K.target === 'demeure' ? cardTargets(world, p, card) : [p.sanctuaire]) {
        const s = project(e.x, e.y, 1.2), d = Math.hypot(s.x / us - MFUI.mx, s.y / us - MFUI.my);
        if (s.vis && d < best) { best = d; grab.target = e; }
      }
    }
    const at = grab.spot || grab.target, snap = at ? Math.round(at.x) + ',' + Math.round(at.y) : '';
    if (snap && !lastSnap) Sound.select();
    lastSnap = snap;
  }
  /* Ghost building and cursor. Returns true when the cards drive them (dragging), false to keep the usual placement. */
  function updateAim() {
    followPlacing();
    if (!active() && !(grab && grab.fan && MFUI.mode === 'play')) { if (grab) cancel(); return false; }
    const card = grabbed();
    if (!card) { if (grab) cancel(); return false; }
    if (MFUI.divineMode !== null || MFUI.abilityMode !== null || (grab.mode === 'held' && kindOf(card).target === 'sol' && !MFUI.placing)) { grab = null; return false; }   // another command took over
    if (grab.mode === 'press') return false;
    if (MFUI.aim) trackAim();   // the camera may scroll while the building is being turned
    aim(); if (!grab) return false;
    const side = player().side;
    if (kindOf(card).target === 'sol') {
      setGhost(card.ref);
      if (grab.spot) { showGhost(grab.spot.x, grab.spot.y, true, side, grab.facing); ghostFoot.visible = false; ghostBody.scale.setScalar(card.fan ? 1 : BASE_SCALE); }
      else if (grab.ground) showGhost(grab.ground.x, grab.ground.y, false, side, grab.facing);
      else { hideGhost(); if (!cardBlocked(world, player(), card)) { ensureZonePlanes(side, card.ref); for (const m of zonePlanes) m.visible = true; } }
    } else hideGhost();
    if (grab.mode === 'held') placementCursor(); else hud.style.cursor = 'grabbing';   // never hidden, see placementCursor (main3d.js)
    return true;
  }

  /* --- Scene: cards under the buildings, incarnation, targets --- */
  function flat(w, d, material, y, order) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = order; return m; }
  function light(color, opacity) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); }
  let beamTex = null;
  function beam() {   // column of light, fading upwards
    if (!beamTex) { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), l = g.createLinearGradient(0, 64, 0, 0); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 4, 64); beamTex = new THREE.CanvasTexture(c); }
    const m = light('#ffd98a', 0.6); m.map = beamTex;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 6, 24, 1, true), m); mesh.position.y = 3; mesh.renderOrder = 6; return mesh;
  }
  function dispose(bed) { scene.remove(bed.group); bed.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  function reset() { for (const bed of beds.values()) dispose(bed); beds.clear(); pos.clear(); grab = null; hoverUid = 0; hideRings(0); if (plate) plate.visible = false; }
  function hideRings(from) { for (let i = from; i < rings.length; i++) rings[i].visible = false; }

  function newBed(b) {
    const group = new THREE.Group(), mesh = flat(PLATE_W, PLATE_D, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 0.07, 1);
    const glow = flat(PLATE_W * 1.12, PLATE_D * 1.08, light('#ffd98a', 0), 0.09, 2), col = beam();
    group.add(mesh); group.add(glow); group.add(col); group.position.set(wx(b.x), 0, wz(b.y)); scene.add(group);
    const bed = { b: b, group: group, mesh: mesh, glow: glow, col: col, count: 0, t: 0, dur: BORN_T, born: true, burn: 0 };
    beds.set(b.id, bed); return bed;
  }
  const easeOutBack = (t) => { const c = 1.4, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
  /* After syncScene: `dt` = simulation time step, so that the effects follow the game speed and the pause. */
  function sync(dt) {
    const p = player(), c = p && p.cards;
    if (c !== deckOf) { reset(); deckOf = c; }
    if (!c) { if (plate || grab) syncGrab(); return; }
    for (const b of c.placed) {
      const bed = beds.get(b.id) || newBed(b), o = B3.get(b.id);
      if (bed.count !== b.cards.length) {   // new card on this building: born, or raised in rank
        bed.born = bed.count === 0; bed.t = 0; bed.dur = bed.born ? BORN_T : RANK_T; bed.count = b.cards.length;
        fxBurst(b.x, b.y, bed.born ? '#ffd98a' : RANK_AURA[b.rank], 16, 60);
      }
      const top = texture(b.cards[b.cards.length - 1]); if (bed.mesh.material.map !== top) { bed.mesh.material.map = top; bed.mesh.material.needsUpdate = true; }
      bed.t = Math.min(bed.dur, bed.t + dt);
      const k = bed.t / bed.dur, fade = 1 - k;
      bed.glow.material.opacity = 0.85 * fade * fade; bed.col.visible = k < 1; bed.col.material.opacity = 0.7 * Math.sin(Math.PI * Math.min(1, k * 1.05)); bed.col.scale.set(1 + k * 0.25, 0.5 + k, 1 + k * 0.25);
      if (o && o.base) {
        if (!o.cardBase) o.cardBase = o.base.scale.clone();
        const rise = bed.born ? easeOutBack(Math.max(0, Math.min(1, (k - 0.12) / 0.88))) : 1 + 0.16 * Math.sin(Math.PI * k), wide = bed.born ? 0.55 + 0.45 * Math.min(1, k * 1.8) : rise;
        o.base.scale.set(o.cardBase.x * BASE_SCALE * wide, o.cardBase.y * BASE_SCALE * Math.max(0.01, rise), o.cardBase.z * BASE_SCALE * wide);
      }
    }
    for (const [id, bed] of beds) {   // the card burns when its building falls
      if (!bed.b.dead) continue;
      bed.burn += dt / BURN_T; const k = Math.min(1, bed.burn), m = bed.mesh.material;
      m.color.setRGB(1 - k * 0.75, 1 - Math.min(1, k * 1.5) * 0.9, 1 - Math.min(1, k * 2)); m.opacity = 1 - k * k; bed.mesh.scale.setScalar(1 - k * 0.25);
      bed.glow.material.color.set('#ff6a1a'); bed.glow.material.opacity = 0.7 * Math.sin(Math.PI * k); bed.col.visible = false;
      if (k >= 1) { dispose(bed); beds.delete(id); }
    }
    syncGrab();
  }
  function syncGrab() {
    const card = grabbed(), at = card && (grab.spot || grab.target);
    if (!plate) { plate = flat(PLATE_W, PLATE_D, new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05 }), 0.16, -1); scene.add(plate); }   // drawn first and writes depth: the ghost stands on it
    plate.visible = !!at && grab.stick > 0.05;
    if (plate.visible) {
      const tx = texture(card); if (plate.material.map !== tx) { plate.material.map = tx; plate.material.needsUpdate = true; }
      const sanc = at === player().sanctuaire, low = sanc ? 5.2 : grab.target ? PLATE_D * 0.36 : 0;   // on a building: laid at its feet, towards the camera
      plate.scale.setScalar(card.fan ? FAN_PLATE : 1); plate.position.set(wx(at.x), 0.16 + (1 - grab.stick) * 2.2, wz(at.y) + low); plate.material.opacity = Math.min(1, grab.stick * 1.3);
    }
    let n = 0;
    if (card && grab.mode !== 'press' && kindOf(card).target !== 'sol' && !cardBlocked(world, player(), card)) {
      const pulse = 0.55 + 0.35 * Math.sin(gt * 6);
      for (const e of kindOf(card).target === 'demeure' ? cardTargets(world, player(), card) : [player().sanctuaire]) {
        if (!rings[n]) { const m = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.75, 40), light('#ffd24a', 1)); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; scene.add(m); rings.push(m); }
        const r = rings[n++], hot = grab.target === e; r.visible = true; r.material.opacity = hot ? 1 : pulse; r.scale.setScalar((hot ? 1.12 : 1) * (e.kind === 'sanctuaire' ? 2.6 : 1)); r.position.set(wx(e.x), 0.15, wz(e.y));
      }
    }
    hideRings(n);
  }

  /* --- HUD --- */
  function backImage() { if (!back) { back = new Image(); back.src = 'assets/ui/menus/card-dos.jpg'; } return back; }
  function paint(g, card, q, dim) {
    const w = layout.cw * q.s, h = w * RATIO;
    g.save(); g.globalAlpha = q.a; g.translate(q.x, q.y); g.rotate(q.r || 0);
    g.shadowColor = 'rgba(10,4,8,0.55)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(face(card), -w / 2, -h / 2, w, h);
    g.shadowColor = 'transparent';
    if (dim) { g.fillStyle = 'rgba(16,12,24,0.4)'; const r = w * 0.07; g.beginPath(); g.moveTo(-w / 2 + r, -h / 2); g.arcTo(w / 2, -h / 2, w / 2, h / 2, r); g.arcTo(w / 2, h / 2, -w / 2, h / 2, r); g.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r); g.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r); g.fill(); }
    g.restore();
  }
  function drawPile(g, pile, x, L) {
    const p = player(), c = p.cards, on = c.next === pile, w = L.pw, h = w * RATIO, full = c.hand.length >= CFG.cards.handMax;
    const y = L.tucked ? L.H - 46 : L.H - h - 44, name = pile === 'terre' ? tr('Terre') : tr('Ciel'), left = cardsLeft(p, pile), im = backImage();
    if (im.complete && im.naturalWidth) g.drawImage(im, x, y, w, h); else { g.fillStyle = '#2b1440'; g.fillRect(x, y, w, h); }
    if (on) {   // the next free card comes from here: gold fills up as it approaches
      const k = 1 - c.drawT / CFG.cards.drawEvery;
      g.fillStyle = 'rgba(255,210,74,0.28)'; g.fillRect(x, y + h * (1 - k), w, h * k); g.strokeStyle = '#ffd24a'; g.lineWidth = 3; g.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
    }
    g.fillStyle = 'rgba(24,18,28,0.82)'; g.fillRect(x, y, w, 20);
    T(g, name, x + w / 2, y + 15, on ? '#ffd24a' : '#E9DEC8', 'center', L.narrow ? 10 : 13);
    if (!L.tucked) T(g, on ? (full ? tr('pleine') : Math.ceil(c.drawT) + ' s') : '×' + left, x + w / 2, y + h - 9, '#FFF3DC', 'center', on && full ? 12 : 15);
    registerButton({ x: x, y: y, w: w, h: L.tucked ? 40 : h, action: () => { chooseCardPile(p, pile); Sound.select(); },
      tooltip: tr('Pioche') + ' ' + name + '  ·  ' + left + ' ' + tr('cartes') + '\n' + (pile === 'terre' ? tr('Lignées et tours') : tr('Rangs et pouvoirs')) + '\n' + (on ? tr('La prochaine carte gratuite vient d’ici') : tr('Cliquer pour y prendre la prochaine carte')) + '  ·  [' + keyLabel(Keybinds.get('build')) + ']' });
    if (L.tucked) return;
    const cost = cardBuyCost(p), dis = full || !left || p.gold < cost;
    winBtn(g, x - 3, L.H - 34, w + 6, 26, '+1 ◆' + cost, { center: true, size: L.narrow ? 9 : 12, disabled: dis, color: dis ? '#cc9' : '#ffd54a', border: '#7a5cff',
      tooltip: tr('Acheter une carte') + ' (' + name + ')\n' + tr('Le prix monte à chaque achat'), action: () => { const r = buyCard(p, pile); if (r.ok) Sound.select(); else { toast(tr(r.why)); Sound.error(); } } });
  }
  let lastDraw = 0;
  function draw(g, W, H) {
    const p = player(), c = p.cards, now = performance.now(), dt = Math.min(0.05, (now - lastDraw) / 1000), L = measure(W, H); lastDraw = now;
    drawPile(g, 'terre', 14, L); drawPile(g, 'ciel', 14 + L.pw + (L.narrow ? 8 : 14), L);
    const over = !grab ? cardAt(MFUI.mx, MFUI.my) : null; hoverUid = over ? over.uid : 0;
    for (const uid of pos.keys()) if (!handCard(p, uid)) pos.delete(uid);
    let hovered = null, dragged = null;
    c.hand.forEach((card, i) => {
      const slot = L.slots[i]; let q = pos.get(card.uid);
      if (!q) pos.set(card.uid, q = { x: 14 + (cardPile(card) === 'terre' ? 0.5 : 1.7) * L.pw, y: H - L.pw, s: L.pw / L.cw, a: 1, r: 0 });   // drawn: comes out of its pile
      if (grab && grab.uid === card.uid && floats()) { dragged = card; return; }
      const hot = over === card, up = (grab && grab.uid === card.uid) || hot, s = hot ? 1.55 : 1, k = ease(14, dt);
      const ty = hot ? H - L.ch * 1.55 / 2 - 8 : slot.y - (up ? L.ch * 0.3 : 0);
      q.x += (slot.x - q.x) * k; q.y += (ty - q.y) * k; q.s += (s - q.s) * k; q.a = 1; q.r = hot ? 0 : slot.r;
      if (hot) { hovered = card; return; }
      paint(g, card, q, !!cardBlocked(world, p, card));
    });
    if (hovered) {
      const why = cardBlocked(world, p, hovered), q = pos.get(hovered.uid); paint(g, hovered, q, false);
      T(g, why ? tr(why) : tr('Glisser pour jouer'), q.x, q.y - L.ch * q.s / 2 - 10, why ? '#ffb0a0' : '#ffe39a', 'center', 13);
    }
    if (dragged) drawDragged(g, dragged, dt, L); else if (grab) grab.stick = 0;
    if (grab && grab.mode === 'held' && !MFUI.placing && !grab.target && dragged) { const q = pos.get(dragged.uid); T(g, tr('Choisissez une cible'), q.x, q.y - L.ch * q.s / 2 - 10, '#ffd24a', 'center', 13); }
  }
  /* The card taken from the HUD: only what follows the pointer, the others are HTML. */
  function drawFan(g) {
    const now = performance.now(), dt = Math.min(0.05, (now - lastDraw) / 1000); lastDraw = now;
    if (!grab || !grab.fan || !floats()) { if (grab) grab.stick = 0; pos.delete('fan'); return; }
    if (!pos.has('fan')) pos.set('fan', { x: MFUI.mx, y: MFUI.my, s: 1, a: 1, r: 0 });
    drawDragged(g, grab.fan, dt, layout);
  }
  function drawDragged(g, card, dt, L) {
    const b = L.burn, q = pos.get(card.uid), us = hudScale(), at = grab.spot || grab.target;
    const held = grab.mode === 'held';
    if (b && !held) {
    g.fillStyle = grab.over ? 'rgba(150,52,14,0.95)' : 'rgba(58,24,20,0.85)'; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = grab.over ? '#ffd24a' : '#FF8A45'; g.lineWidth = grab.over ? 3 : 1.5; g.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    T(g, tr('Brûler'), b.x + b.w / 2, b.y + 38, '#FFF3DC', 'center', L.narrow ? 13 : 17); T(g, '+' + CFG.cards.burnGold + ' ◆', b.x + b.w / 2, b.y + 62, '#ffd54a', 'center', 14);
    }
    grab.stick += ((at ? 1 : 0) - grab.stick) * ease(at ? 16 : 22, dt); if (grab.stick < 0.01) grab.stick = 0;
    const s = grab.stick; let tx = MFUI.mx, ty = MFUI.my;
    if (at) { const e = project(at.x, at.y, 0.2); tx += (e.x / us - tx) * s; ty += (e.y / us - ty) * s; }
    if (grab.ground && !grab.over) {   // beside the red ghost, on the side where there is room
      const c = project(grab.ground.x, grab.ground.y, 0), half = Math.abs(project(grab.ground.x + BUILD_MIN_DX / 2, grab.ground.y, 0).x - c.x) / us + L.cw * 0.56 + 12;
      tx += (tx + half + L.cw * 0.6 > L.W ? -half : half) * (1 - s); ty -= L.ch * 0.2 * (1 - s);
    }
    const px = q.x; q.x += (tx - q.x) * ease(30, dt); q.y += (ty - q.y) * ease(30, dt); q.s += ((grab.over ? 0.8 : 1.12 - 0.5 * s) - q.s) * ease(16, dt); q.a = Math.max(0, 1 - s * 1.35);
    q.r = Math.max(-0.35, Math.min(0.35, (q.x - px) * 0.02));   // leans with the movement
    const why = cardBlocked(world, player(), card);
    if (q.a > 0.02) paint(g, card, q, !!why && !grab.over);
    q.a = 1;
    if (why && !grab.over) T(g, tr(why), q.x, q.y - L.ch * q.s / 2 - 10, '#ffb0a0', 'center', 13);
    else if (!held && kindOf(card).target === 'sol' && !grab.over && !MFEnv.compact) T(g, tr('molette = orienter'), MFUI.mx, L.H - (card.fan ? 96 : 58), '#9fe0ff', 'center', 13, 'normal');
  }

  return { active, busy, take, down, move, up, tap, hold, holdIndex, place, spot, cancel, wheel, updateAim, sync, draw, drawFan, reset, state: () => grab };
})();
