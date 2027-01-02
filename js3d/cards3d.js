/* =====================================================================
 * Myths Fight 3D — cards3d.js
 * Interface of the cards during a match (docs/18): hand, draw piles, dragging, magnet, incarnation and
 * the card lying under each building. Rules live in js/cards.js; this file only shows and sends.
 *
 * Two ways to play a card: drag it (press, move, release), or click it, then click the target. A ground
 * card taken with a click uses the usual placement (press to fix, drag to orient, release to build), with
 * the magnet. Either way the card floats beside a red ghost, or lies on the ground under a valid one.
 * « Rendre au destin » (to the discard, « burn » in the code) takes a card both ways too, even one that cannot be played: a click takes it only to burn it.
 * A right click on a card of the hand does it at once, when nothing is held.
 *
 * The building cards of the "cartes" HUD (js3d/hud-ui.js, any match without a deck) follow the same gesture: the
 * "fan" grab. They are not in a hand: they cost gold only, and stay available once built.
 * A card of the hand says what it does before it is played: the pointer over it, or a finger resting on it, opens the sheet of its building (js3d/hud-ui.js, docs/18 « Lire une carte »).
 * main3d.js calls: active, down/move/up/tap/wheel/cancel (input), draw (HUD), updateAim and sync (scene).
 * ===================================================================== */
const Cards3D = (function () {
  const READ_MS = 450, NOTE_MS = 250;       // a finger resting that long on a card reads it, and does not take it ; the pointer waits that long before the first sheet
  const RATIO = CardFace.RATIO, DRAG_PX = 6, CLICK_PX = 80, DROP_PX = 28, CLICK_MS = 350;            // card height / width (same as assets/ui/menus/card-dos.jpg) ; drag threshold ; a shorter or quicker gesture that ends over the hand is still a click ; from DROP_PX on, a slow one with a place under it is a drop (phone on its side: the road is just above the hand)
  const FACE_K = 1.5;                       // pixels per unit of a card face (256 × 384 units, js3d/card-face.js)
  const PLATE_W = 3.12, PLATE_D = PLATE_W * RATIO;   // card lying on the ground, in world units: as large as its footprint (BUILD_MIN_DX × BUILD_MIN_DY), so that two neighbours touch
  const BASE_SCALE = 0.84, BODY_MAX = 3.5;   // buildings shrink a little so that their card shows around them ; the widest ones more, so that they do not enter their neighbours: widest side, in world units
  /* Scale of a building on its card. group: as built (buildBuilding), its model first ; rank: the scale its rank gives it. */
  function small(group, rank) {
    let w = group.userData.wide;
    if (!w) { const keep = [group.rotation.y, group.scale.x]; group.rotation.y = 0; group.scale.setScalar(1); group.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(group.children[0]).getSize(new THREE.Vector3()); w = group.userData.wide = Math.max(s.x, s.z, 0.1); group.rotation.y = keep[0]; group.scale.setScalar(keep[1]); }
    return Math.min(BASE_SCALE, BODY_MAX / (w * rank));
  }
  const RELIC = { x: 0.95, z: 0.5, turn: -0.14 };   // artefact under the card of its dwelling: what shows of it
  const RELIC_IN = { k: 0.4, x: 0.86, z: 1.25 };   // with a neighbour on that side, it would be covered: laid small on the card itself, in its lower corner
  const besideOf = (b) => world.buildings.some((o) => o !== b && !o.dead && o.x > b.x && wx(o.x) - wx(b.x) < PLATE_W + RELIC.x && Math.abs(wz(o.y) - wz(b.y)) < PLATE_D);
  function layRelic(relic, tight) {
    if (relic.userData.tight === tight) return; relic.userData.tight = tight;
    relic.position.set(tight ? RELIC_IN.x : RELIC.x, tight ? 0.1 : 0.05, tight ? RELIC_IN.z : RELIC.z); relic.scale.setScalar(tight ? RELIC_IN.k : 1); relic.renderOrder = tight ? 2 : 0;
  }
  const MAGNET_REACH = 3.2, SNAP_PX = 95;    // magnet: ground (world units), dwelling or Sanctuary (px)
  const BORN_T = 1.15, RANK_T = 0.7, BURN_T = 1.3, GONE_T = 0.7;

  let grab = null;        // { uid, fan (building card of the HUD, or null), mode: 'press'|'drag'|'held', x, y, t0, far, facing, ground, spot, target, stick, over, placed (held, through the usual placement) }
  let peek = null, noteAt = 0;   // { uid, t0 }: the card pressed ; when the pointer came over the hand
  let hoverUid = 0, lastSnap = '', deckOf = null, gameOf = null;
  const pos = new Map();  // uid → displayed { x, y, s, a } of a hand card (eased towards its slot)
  const faces = new Map(), textures = new Map();
  const beds = new Map(); // building id → { b, mesh, glow, count, t, kind, burn }
  const sent = new Set();   // online: cards played or burnt, whose order has not come back yet. Out of the hand meanwhile
  let gone = null;          // { card, q, t }: the card falling into the wheel of the stars, once returned to fate
  let heat = 0, shown = 0, gain = 0;  // the wheel: a card is over it ; its opacity ; the gold it promises
  let plate = null, rings = [], back = null, layout = null, art = 0;

  const cards = () => { const p = player(); return p && p.cards || null; };
  const active = () => MFUI.mode === 'play' && !!cards();
  const busy = () => !!grab;
  const kindOf = (card) => CARD_KINDS[card.kind];
  const rankOf = (card) => (hasRank(card) ? card.rank || 1 : 0);
  /* Why a card cannot be played now, or null. Several roads: another road of the player may take it, even if the one in focus does not. */
  const stuck = (card) => { const why = cardBlocked(world, player(), card); return why && War3D.mine().some((o) => o.world !== world && !cardBlocked(o.world, o.view, card)) ? null : why; };
  const ease = (k, dt) => 1 - Math.exp(-k * dt);

  /* --- Card faces (canvas, js3d/card-face.js): the same picture serves the HUD and the ground --- */
  function cardName(card) {
    if (card.kind === 'pouvoir') return FACTIONS[player().faction].powers[card.ref].nom;
    if (card.kind === 'artefact') return ARTEFACTS[card.ref].nom;
    if (card.kind === 'influence') return INFLUENCES[card.ref].nom;
    const def = BUILDING_DEFS[card.ref];
    if (isTowerCard(card)) return towerIdentity(card.ref, rankOf(card)).nom;
    return card.kind === 'lignee' ? def.nom : creatureName(def.creatureId, card.rank);
  }
  const images = {};
  const image = (src) => { if (!images[src]) (images[src] = new Image()).src = src; return images[src]; };
  /* The creature given by the card, the tower, or the painting of a power or of an artefact. */
  function picture(card) {
    if (card.kind === 'pouvoir') { const pw = FACTIONS[player().faction].powers[card.ref]; return image(powerArt(pw)); }
    if (card.kind === 'artefact') return image(artefactArt(card.ref));
    if (card.kind === 'influence') return image(influenceArt(card.ref));
    return image(CardFace.portrait(card.ref, rankOf(card)));
  }
  const label = (card) => (card.kind === 'pouvoir' ? tr('Pouvoir divin') : card.kind === 'artefact' ? tr('Artefact') : card.kind === 'influence' ? influenceKind(card.ref) : isTowerCard(card) ? tr('Tour') : rankLabel(card.rank || 1));
  function face(card, off, lit) {
    const im = picture(card), ready = im.complete && im.naturalWidth > 0, cost = cardCost(player(), card), rank = rankOf(card), dear = !!off && cardTooDear(player(), card);
    const key = [MFI18N.getLang(), card.kind === 'pouvoir' ? player().faction : '', card.kind, card.ref, rank, cost, off || '', dear, !!(off && lit), !!(off && paintImage(off)), ready, art].join('|');
    let c = faces.get(key);
    if (c) return c;
    c = CardFace.draw({ kind: CardFace.kindOf(card), wall: CardFace.wallOf(card), image: ready ? im : null, cover: !hasRank(card), rank: rank, cost: cost, name: cardName(card), label: label(card), off: off, dear: dear, lit: lit }, FACE_K);
    c.mfKey = key; faces.set(key, c);
    return c;
  }
  /* The card of a building that stands, at its rank (sheet of the selection, js3d/hud-ui.js). */
  function faceOf(b) {
    const rank = b.rankNum || 1, kind = rank > 1 ? 'rang' : BUILDING_DEFS[b.defId].type === 'tower' ? 'tour' : 'lignee';
    return face({ kind: kind, ref: b.defId, rank: rank });
  }
  /* Loads the pictures of the standing buildings, so that a sheet opens with its own. */
  function preload() { for (const b of world.buildings) if (!b.dead) image(CardFace.portrait(b.defId, b.rankNum || 1)); }
  function texture(card) {
    const c = face(card); let t = textures.get(c.mfKey);
    if (!t) { t = new THREE.CanvasTexture(c); t.anisotropy = 8; textures.set(c.mfKey, t); }
    return t;
  }
  if (document.fonts && document.fonts.load) Promise.all(['400 40px Macondo', "700 25px 'Alegreya Sans'", "800 31px 'Alegreya Sans'"].map(f => document.fonts.load(f))).then(() => { art++; }, () => {});

  /* --- Hand layout --- */
  function measure(W, H) {
    const n = cards().hand.length, narrow = W < 700, side = (narrow ? 104 : 176) + (cards().decks.length > 1 ? (narrow ? 34 : 46) : 0);
    const cw = narrow ? 62 : Math.max(82, Math.min(112, W * 0.075)), ch = cw * RATIO;
    const lying = window.innerHeight <= 540 && window.innerWidth >= window.innerHeight * 0.8;   // phone on its side: the powers sit right of the hand (hud.css, same test)
    const right = Math.max(narrow ? 14 : side, lying ? 178 / hudScale() : 0, narrow || lying || !HUD3D.altarWidth() ? 0 : HUD3D.altarWidth() / hudScale() + 40), room = W - side - right, step = n > 1 ? Math.min(cw * 0.9, (room - cw) / (n - 1)) : 0;
    const tucked = DivineUI.isOpen() || (grab && grab.mode !== 'press') || !!Move3D.held() || MFUI.divineMode !== null || MFUI.abilityMode !== null;
    const cx = narrow || lying ? side + room / 2 : Math.max(side + (cw + (n - 1) * step) / 2, Math.min(W / 2, W - right - (cw + (n - 1) * step) / 2)), top = H - (tucked ? 46 : ch * 0.99);
    layout = { W: W, H: H, cw: cw, ch: ch, top: top, tucked: tucked, narrow: narrow, pw: narrow ? 40 : 72, slots: [] };
    for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; layout.slots.push({ x: cx + k * step, y: top + ch / 2 + k * k * 1.2, r: k * 0.028 }); }
    const w = narrow ? 100 : 148, h = w * FateWheel.ratio;
    layout.burn = { x: W - w - (narrow ? 8 : 14) - (MFUI.touch ? 62 : 0), y: H - h - (MFEnv.compact ? 60 : 12), w: w, h: h };   // left of the touch back button
    return layout;
  }
  function cardAt(mx, my) {
    if (!layout || !cards()) return null;
    const hand = cards().hand.filter((card) => !sent.has(card.uid)), hit = (card) => {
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
    if (MFUI.mode !== 'play' || cards() || Tutorial.refuses('build', ref)) return;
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
    const on = MFUI.mode === 'play' && MFUI.placing && !Move3D.held() && HUD3D.style() === 'cartes';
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
  const floats = () => !!grab && (grab.mode === 'drag' || (grab.mode === 'held' && !!layout && (!!MFUI.aim || inBurn(MFUI.mx, MFUI.my) || (MFUI.mx >= 0 && MFUI.my <= layout.H - HAND_PX))));
  const refused = (card) => !!MFUI.watch || Tutorial.refuses('card', cardKey(card));   // introduction: only the card of the lesson
  function down() {
    peek = null;
    if (active() && !MFUI.aim && grab && grab.mode === 'held' && inBurn(MFUI.mx, MFUI.my)) { const card = grabbed(); cancel(); if (card) burn(card); return true; }
    if (!active() || MFUI.aim || (grab && grab.mode === 'held' && floats())) return false;
    const card = cardAt(MFUI.mx, MFUI.my);
    if (!card) return false;
    peek = { uid: card.uid, t0: performance.now() };   // reading is always allowed
    if (refused(card)) return true;
    if (grab && grab.mode === 'held' && grab.uid === card.uid) { cancel(); return true; }
    start(card, 'press'); return true;
  }
  function move() {
    if (!grab || grab.mode === 'held') return;
    grab.far = Math.max(grab.far, Math.hypot(MFUI.mx - grab.x, MFUI.my - grab.y));
    if (grab.mode === 'press' && grab.far > (tCard ? TAP_MOVE : DRAG_PX)) { grab.mode = 'drag'; Sound.select(); }
  }
  /* The card read by a finger that rests on it, or null. tCard (main3d.js): a finger holds a card, not the mouse. */
  const reading = () => (tCard && peek && cards() && performance.now() - peek.t0 >= READ_MS && (!grab || (grab.mode === 'press' && grab.uid === peek.uid)) ? handCard(player(), peek.uid) : null);
  function unread() { peek = null; document.body.classList.remove('is-reading'); }
  /* The card whose sheet is open, or null. */
  const read = () => (active() ? reading() || (!grab && hoverUid && performance.now() - noteAt >= NOTE_MS ? handCard(player(), hoverUid) : null) : null);
  function up(finger) {
    const done = finger && peek && performance.now() - peek.t0 >= READ_MS && (!grab || (grab.mode === 'press' && !grab.fan)); unread();
    if (done) { grab = null; return true; }   // it was read: it stays in the hand
    if (!grab || grab.mode === 'held') return false;
    if (grab.fan) move();
    aim(); if (!grab) return true;
    const click = grab.mode === 'press' || (layout && MFUI.my > layout.H - layout.ch && (grab.far < (grab.spot || grab.target ? DROP_PX : CLICK_PX) || performance.now() - grab.t0 < CLICK_MS));   // the hand often moves a little during a click
    if (click) {
      const card = grabbed(), again = grab.again; grab = null;
      if (card && card.fan) { if (!again) startPlacing(card.ref); } else if (card) hold(card);
      return true;
    }
    drop(); return true;
  }
  /* Takes a card with a click or a key [1-7]: the next click plays it. */
  function hold(card) {
    const why = stuck(card);
    start(card, 'held');
    if (why) refuse(tr(why)); else { toPlace(card); Sound.select(); }   // cannot be played now: it can still be burnt
  }
  function toPlace(card) { if (kindOf(card).target === 'sol') { MFUI.placing = card.ref; MFUI.facing = null; grab.placed = true; } }
  function holdIndex(i) { const card = active() && cards().hand[i]; if (card && !sent.has(card.uid) && !refused(card)) { if (grab && grab.uid === card.uid) cancel(); else hold(card); } }
  /* Click while a rank or power card is held. Ground cards go through the usual placement instead (see place). */
  function tap() {
    if (!grab || grab.mode !== 'held' || MFUI.placing) return false;
    if (hitButtons(MFUI.mx, MFUI.my)) return true;
    aim(); if (!grab) return true;
    const why = stuck(grabbed()); if (why) { cancel(); refuse(tr(why)); return true; }   // back to the hand
    if (grab.target) drop(); else refuse(tr('Choisissez une cible'));
    return true;
  }
  function sendCard(o, done) { sent.add(o.uid); order(o, (r) => { sent.delete(o.uid); done(r); }); }
  /* Usual placement, with the held card: called by commitPlacement (main3d.js). */
  function place(x, y, facing, done) {
    const card = grabbed(), at = card && snapSpot(world, player(), card.ref, x, y, facing, MAGNET_REACH, MAP.sx, MAP.sz) || { x: x, y: y };   // a turned building is wider: it may have to step aside
    if (!card || sent.has(card.uid)) return;
    if (card.fan) { order({ k: 'build', ref: card.ref, x: at.x, y: at.y, facing: facing }, done); return; }   // stays held, for the next one
    sendCard({ k: 'card', uid: card.uid, x: at.x, y: at.y, facing: facing }, (r) => { if (r.ok) { pos.delete(card.uid); if (grab && grab.uid === card.uid) grab = null; } done(r); });
  }
  /* Where a click would put the held ground card, or null. */
  function spot() { if (!grab || grab.mode !== 'held') return null; aim(); return grab && grab.spot; }
  function burn(card) {
    if (Tutorial.refuses('burn')) return;
    const q = pos.get(card.uid); if (q) gone = { card: card, q: Object.assign({}, q), t: 0 };
    sendCard({ k: 'burn', uid: card.uid }, (r) => { if (!r.ok) { gone = null; return; } Sound.upgrade(); toast(tr('Carte rendue au destin') + '  +' + MFMenu.fill(tr('{0} or'), burnGain(card, player()))); pos.delete(card.uid); });
  }
  /* Right click on a card of the hand: returned to fate at once. With a card in hand, a right click only cancels (main3d.js).
   * While one falls in the wheel, nothing more: the next card slides under the pointer, and a double click would lose it too. */
  function toss() {
    const card = active() && !grab ? cardAt(MFUI.mx, MFUI.my) : null; if (!card) return false;
    if (!gone && !refused(card)) burn(card);
    return true;
  }
  function drop() {
    const card = grabbed(), g = grab; grab = null; hideGhost();
    if (!card) return;
    const p = player(), q = pos.get(card.uid);
    if (g.over) { burn(card); return; }
    if (g.spot || g.target) {
      const done = (r) => { if (r.ok) { pos.delete(card.uid); if (g.spot) Sound.build(); else if (!r.sway) Sound.evolve(r.b && r.b.rankNum); } else refuse(tr(r.why)); };
      if (card.fan) order({ k: 'build', ref: card.ref, x: g.spot.x, y: g.spot.y, facing: g.facing }, done);
      else sendCard(g.spot ? { k: 'card', uid: card.uid, x: g.spot.x, y: g.spot.y, facing: g.facing } : { k: 'card', uid: card.uid, b: g.target.type ? g.target.id : null }, done);
    } else if (MFUI.my < layout.H - layout.ch) { const why = stuck(card); refuse(why ? tr(why) : kindOf(card).target === 'sol' ? tr('Emplacement invalide') : tr('Choisissez une cible')); }
    if (q) { q.x = MFUI.mx; q.y = MFUI.my; }   // the card flies back to the hand from where it was released
  }
  function cancel() { unread(); if (!grab) return false; const placing = MFUI.placing; grab = null; if (placing) cancelPlacing(); hideGhost(); return true; }
  /* Wheel while dragging a ground card: turns the front by an eighth of a turn. */
  function wheel(dir) {
    const card = grabbed();
    if (!card || grab.mode !== 'drag' || kindOf(card).target !== 'sol') return false;
    const at = grab.spot || grab.ground, from = grab.facing == null ? defaultFacing(card.ref, player().side, at ? at.y : LANE_Y) : grab.facing;
    grab.facing = from + dir * Math.PI / 4; return true;
  }

  /* --- Aim: what the grabbed card would be played on --- */
  function aim() {
    const card = grabbed(); if (!card) { grab = null; return; }
    if (grab.mode !== 'press') War3D.point();   // the road under the pointer, if it is another one of mine
    grab.ground = null; grab.spot = null; grab.target = null; grab.over = grab.mode !== 'press' && !MFUI.aim && inBurn(MFUI.mx, MFUI.my);
    if (grab.over || cardBlocked(world, player(), card)) return;
    if (!floats() || (layout && MFUI.my > layout.H - HAND_PX && !MFUI.aim)) return;   // back over the hand, or over a panel
    const p = player(), us = hudScale(), K = kindOf(card);
    if (K.target === 'sol') {
      const gd = grab.ground = MFUI.aim || pickGround(MFUI.nx, MFUI.ny);
      if (grab.mode === 'held') grab.facing = MFUI.facing;
      grab.spot = gd && (card.fan || !buildBlocked(world, p, card.ref)) && snapSpot(world, p, card.ref, gd.x, gd.y, grab.facing, MAGNET_REACH, MAP.sx, MAP.sz);
    } else {
      let best = SNAP_PX;
      for (const e of K.target === 'batiment' ? cardTargets(world, p, card) : [p.sanctuaire]) {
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
    if (MFUI.divineMode !== null || MFUI.abilityMode !== null || (grab.placed && !MFUI.placing)) { grab = null; return false; }   // another command took over
    if (grab.mode === 'press') return false;
    if (grab.mode === 'held' && !card.fan && !MFUI.placing && !cardBlocked(world, player(), card)) toPlace(card);   // the gold has come in the meantime
    if (MFUI.aim) trackAim();   // the camera may scroll while the building is being turned
    aim(); if (!grab) return false;
    const side = player().side;
    if (kindOf(card).target === 'sol') {
      setGhost(card.ref);
      if (grab.spot) { showGhost(grab.spot.x, grab.spot.y, true, side, grab.facing); ghostFoot.visible = false; ghostBody.scale.setScalar(card.fan ? 1 : small(ghostBody, 1)); }
      else if (grab.ground) showGhost(grab.ground.x, grab.ground.y, false, side, grab.facing);
      else { hideGhost(); if (!cardBlocked(world, player(), card)) { ensureZonePlanes(side, card.ref); for (const m of zonePlanes) m.visible = true; } }
    } else hideGhost();
    if (grab.mode === 'held' && grab.over) hud.style.cursor = 'pointer'; else if (grab.mode === 'held') placementCursor(); else hud.style.cursor = 'grabbing';   // never hidden, see placementCursor (main3d.js)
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
  function dispose(bed) { bed.group.parent.remove(bed.group); bed.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  function reset() { for (const bed of beds.values()) dispose(bed); beds.clear(); swayed = new Map(); pos.clear(); sent.clear(); grab = null; gone = null; shown = 0; hoverUid = 0; wasAt = 0; turnedAt = -1e9; hideRings(0); if (plate) plate.visible = false; }
  function hideRings(from) { for (let i = from; i < rings.length; i++) rings[i].visible = false; }

  function newBed(b) {
    const group = new THREE.Group(), plain = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), mesh = flat(PLATE_W, PLATE_D, plain(), 0.07, 1);
    const relic = flat(PLATE_W, PLATE_D, plain(), 0.05, 0); relic.position.x = RELIC.x; relic.position.z = RELIC.z; relic.rotation.z = RELIC.turn; relic.visible = false; group.add(relic);   // the artefact, slid under the card
    const glow = flat(PLATE_W * 1.12, PLATE_D * 1.08, light('#ffd98a', 0), 0.09, 2), col = beam();
    group.add(mesh); group.add(glow); group.add(col); group.position.set(wx(b.x), 0, wz(b.y)); scene.add(group);
    const bed = { b: b, group: group, mesh: mesh, relic: relic, glow: glow, col: col, count: 0, t: 0, dur: BORN_T, born: true, burn: 0 };
    beds.set(b.id, bed); return bed;
  }
  const easeOutBack = (t) => { const c = 1.4, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
  /* After syncScene: `dt` = simulation time step, so that the effects follow the game speed and the pause. */
  function sync(dt) {
    const p = player(), c = p && p.cards, game = world.war || world;
    if (c !== deckOf || game !== gameOf) { reset(); deckOf = c; gameOf = game; }
    if (!c) { if (plate || grab) syncGrab(); return; }
    War3D.each(() => syncBeds(dt));   // several roads: each one draws the cards of its own buildings, at its own place (roads3d.js)
    burnBeds(dt); syncGrab();
  }
  /* A boon or a bane has just been laid on this building, by anyone: a burst, its sound, and a word to the player who suffers it. */
  let swayed = new Map();   // building id → the effect already shown
  function struck(b) {
    swayed.set(b.id, b.sway); if (Fog3D.hides(b)) return;
    const S = b.sway, bane = INFLUENCES[S.ref].bane; fxBurst(b.x, b.y, CardFace.KINDS[bane ? 'fleau' : 'bienfait'].hi, 18, 60); Sound.sway(bane, b.x);
    if (bane && b.side === player().side) toast(MFMenu.fill(tr('{0} frappe : {1}'), INFLUENCES[S.ref].nom, BUILDING_DEFS[b.defId].nom));
  }
  /* The cards under the buildings of one road, whoever played them. Not from `cards.placed`: a player with two roads has a single list for both. */
  function syncBeds(dt) {
    for (const b of world.buildings) {
      if (!b.dead && b.sway && b.sway !== swayed.get(b.id)) struck(b);
      if (b.dead || !b.cards) continue;
      const bed = beds.get(b.id) || newBed(b), o = B3.get(b.id);
      bed.group.visible = !Fog3D.hides(b); bed.group.position.set(wx(b.x), 0, wz(b.y));   // it may be moved
      const count = b.cards.length + (b.artefact ? 1 : 0), gift = !!b.artefact && !bed.relic.visible;
      if (bed.count !== count) {   // new card on this building: born, raised in rank, or given an artefact
        bed.born = bed.count === 0; bed.t = 0; bed.dur = bed.born ? BORN_T : RANK_T; bed.count = count;
        fxBurst(b.x, b.y, bed.born ? '#ffd98a' : gift ? CardFace.KINDS.artefact.hi : RANK_AURA[b.rank], 16, 60);
      }
      if (gift) { bed.relic.material.map = texture(b.artefact); bed.relic.material.needsUpdate = true; bed.relic.visible = true; }
      if (bed.relic.visible) layRelic(bed.relic, besideOf(b));
      const top = texture(b.cards[b.cards.length - 1]); if (bed.mesh.material.map !== top) { bed.mesh.material.map = top; bed.mesh.material.needsUpdate = true; }
      bed.t = Math.min(bed.dur, bed.t + dt);
      const k = bed.t / bed.dur, fade = 1 - k;
      bed.glow.material.opacity = 0.85 * fade * fade; bed.col.visible = k < 1; bed.col.material.opacity = 0.7 * Math.sin(Math.PI * Math.min(1, k * 1.05)); bed.col.scale.set(1 + k * 0.25, 0.5 + k, 1 + k * 0.25);
      if (o && o.base) {
        if (!o.cardBase) { small(o.group, 1); o.cardBase = o.base.scale.clone(); }   // measured before it is shrunk
        const rise = bed.born ? easeOutBack(Math.max(0, Math.min(1, (k - 0.12) / 0.88))) : 1 + 0.16 * Math.sin(Math.PI * k), wide = bed.born ? 0.55 + 0.45 * Math.min(1, k * 1.8) : rise;
        const fit = small(o.group, o.group.scale.x); o.base.scale.set(o.cardBase.x * fit * wide, o.cardBase.y * fit * Math.max(0.01, rise), o.cardBase.z * fit * wide);
      }
    }
  }
  function burnBeds(dt) {
    for (const [id, bed] of beds) {   // the card burns when its building falls
      if (!bed.b.dead) continue;
      bed.burn += dt / BURN_T; const k = Math.min(1, bed.burn), m = bed.mesh.material;
      m.color.setRGB(1 - k * 0.75, 1 - Math.min(1, k * 1.5) * 0.9, 1 - Math.min(1, k * 2)); m.opacity = 1 - k * k; bed.mesh.scale.setScalar(1 - k * 0.25);
      bed.relic.material.color.copy(m.color); bed.relic.material.opacity = m.opacity;
      bed.glow.material.color.set('#ff6a1a'); bed.glow.material.opacity = 0.7 * Math.sin(Math.PI * k); bed.col.visible = false;
      if (k >= 1) { dispose(bed); beds.delete(id); }
    }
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
    if (card && grab.mode !== 'press' && kindOf(card).target !== 'sol' && !stuck(card)) {
      const pulse = 0.55 + 0.35 * Math.sin(gt * 6), onHomes = kindOf(card).target === 'batiment', lots = onHomes && War3D.on() ? War3D.mine() : [{ world: world, view: player(), x: 0, z: 0, a: 0 }];   // several roads: on each of mine
      for (const o of lots) for (const e of !onHomes ? [player().sanctuaire] : cardBlocked(o.world, o.view, card) ? [] : cardTargets(o.world, o.view, card)) {
        if (!rings[n]) { const m = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.75, 40), light('#ffd24a', 1)); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; scene.add(m); rings.push(m); }
        rings[n].material.color.set(card.kind === 'influence' ? CardFace.KINDS[CardFace.kindOf(card)].mid : '#ffd24a');
        const r = rings[n++], hot = grab.target === e; r.visible = true; r.material.opacity = hot ? 1 : pulse; r.scale.setScalar((hot ? 1.12 : 1) * (e.kind === 'sanctuaire' ? 2.6 : 1)); const x = wx(e.x), z = wz(e.y), c = Math.cos(o.a), s = Math.sin(o.a); r.position.set(o.x + x * c + z * s, 0.15, o.z + z * c - x * s);
      }
    }
    hideRings(n);
  }

  /* --- HUD --- */
  function choosePile(pile) { if (MFUI.watch || Tutorial.refuses('pile', pile)) return; order({ k: 'pile', pile: pile }); Sound.select(); }
  /* A set of decks (docs/18): the piles turn to the next one. */
  function turn() {
    if (MFUI.watch || !cards() || cards().decks.length < 2) return;
    order({ k: 'turn' }, (r) => { if (r.ok) Sound.deal(4, 0.05); else refuse(tr(r.why)); });
  }
  const otherPile = () => (cards().next === 'terre' ? 'ciel' : 'terre');
  /* Where a part of the cards is on the screen, for the introduction: 'hand', 'piles', one pile, the button that sells a card under it ('buy-terre', 'buy-ciel'), or the key of a card (js/decks.js), only the part its neighbour leaves in sight. { l, t, r, b } in px, or null.
   * The hand is measured at rest: the card under the pointer grows out of it without stretching it ('read' is that card, as drawn). */
  function rect(what) {
    if (!active() || !layout) return null;
    const L = layout, us = hudScale(), px = (l, t, r, b) => ({ l: l * us, t: t * us, r: r * us, b: b * us }), i = CARD_PILES.indexOf(what);
    if (what === 'piles' || i >= 0) { const next = pileStep(L); return px(14 + Math.max(0, i) * next, pileTop(L), 14 + (i < 0 ? 1 : i) * next + L.pw, L.H - 8); }
    if (/^buy-/.test(what)) { const b = buyBox(what.slice(4), L); return L.tucked ? null : px(b.x, b.y, b.x + b.w, b.y + b.h); }
    if (what === 'turn') { const b = turnBox(L); return cards().decks.length < 2 || L.tucked ? null : px(b.x, b.y, b.x + b.w, b.y + b.h); }
    if (what === 'burn') return L.burn && px(L.burn.x, L.burn.y, L.burn.x + L.burn.w, L.burn.y + L.burn.h);
    const list = cards().hand.filter((card) => (what === 'read' ? card.uid === readUid() : what === 'hand' || cardKey(card) === what)).slice(0, what === 'hand' ? 99 : 1).map((card) => pos.get(card.uid)).filter(Boolean);
    if (!list.length) return null;
    if (what === 'hand') { const at = L.slots; return at.length ? px(at[0].x - L.cw / 2, Math.min(...at.map((q) => q.y)) - L.ch / 2, at[at.length - 1].x + L.cw / 2, Math.max(...at.map((q) => q.y)) + L.ch / 2) : null; }
    const w = (q) => L.cw * q.s / 2, h = (q) => L.ch * q.s / 2, top = what !== 'read' && what === readKey();   // the card under the pointer hides its neighbour, whole
    const after = top || what === 'read' ? null : pos.get((cards().hand[cards().hand.findIndex((card) => cardKey(card) === what) + 1] || {}).uid), edge = after ? after.x - L.cw / 2 : Infinity;
    return px(Math.min(...list.map((q) => q.x - w(q))), Math.min(...list.map((q) => q.y - h(q))), Math.min(edge, Math.max(...list.map((q) => q.x + w(q)))), Math.max(...list.map((q) => q.y + h(q))));
  }
  const readUid = () => (tCard && peek ? peek.uid : hoverUid);
  function readKey() { const c = readUid() && cards() ? handCard(player(), readUid()) : null; return c ? cardKey(c) : ''; }   // the card under the pointer
  function backImage() { if (!back) { back = new Image(); back.src = 'assets/ui/menus/card-dos.jpg'; } return back; }
  function paint(g, card, q, off, lit) {
    const w = layout.cw * q.s, h = w * RATIO;
    g.save(); g.globalAlpha = q.a; g.translate(q.x, q.y); g.rotate(q.r || 0);
    g.shadowColor = 'rgba(10,4,8,0.55)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(face(card, off, lit), -w / 2, -h / 2, w, h);
    g.restore();
  }
  /* Rim of the cards (js3d/card-face.js), for the piles and their buttons. */
  const GOLD_RIM = ['#fff0b8', '#e0a526', '#8a5a12'], ENAMEL = '#2A1822';
  function rimOf(g, y, h) { const m = g.createLinearGradient(0, y, 0, y + h); GOLD_RIM.forEach((c, i) => m.addColorStop(i / 2, c)); return m; }
  function box(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  const say = (g, s, x, y, size, color) => { g.font = '800 ' + size + 'px ' + HUD_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; coinText(g, s, x, y); };
  /* The two piles (docs/07 « Bourse et pioches », and the divine one beside the altar, js3d/divine-ui.js): the back of the cards, in the colour of what they give, its sign in the lozenge. */
  const PILE_LOOK = { terre: { sign: 'earth', tint: '#a8642a', glow: '255,190,96' }, ciel: { sign: 'sky', tint: '#2f7fc4', glow: '150,212,255' }, divin: { sign: 'divine', tint: '#6a3fc4', glow: '205,189,255' } }, pileFaces = {};
  const pileStep = (L) => L.pw + (L.narrow ? 8 : 16), pileX = (pile, L) => 14 + CARD_PILES.indexOf(pile) * pileStep(L), pileTop = (L) => (L.tucked ? L.H - 46 : L.H - L.pw * RATIO - (L.narrow ? 24 : 28));
  function pileFace(pile, pw) {
    const look = PILE_LOOK[pile], im = backImage(), sign = paintImage(look.sign), k = pile + pw; if (pileFaces[k]) return pileFaces[k];
    if (!im.complete || !im.naturalWidth || !sign) return null;
    const cv = document.createElement('canvas'), w = cv.width = pw * 3, h = cv.height = Math.round(w * RATIO), g = cv.getContext('2d'), cy = h * 0.465, sz = w * 0.6;
    g.imageSmoothingQuality = 'high'; g.beginPath(); g.roundRect(0, 0, w, h, w * 0.075); g.clip(); g.drawImage(im, 0, 0, w, h);
    g.globalCompositeOperation = 'color'; g.globalAlpha = 0.72; g.fillStyle = look.tint; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'soft-light'; g.globalAlpha = 0.55; g.fillStyle = '#fff2d8'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const m = g.createRadialGradient(w / 2, cy, 0, w / 2, cy, w * 0.42); m.addColorStop(0, 'rgba(' + look.glow + ',0.75)'); m.addColorStop(0.55, 'rgba(' + look.glow + ',0.22)'); m.addColorStop(1, 'rgba(' + look.glow + ',0)'); g.fillStyle = m; g.fillRect(0, 0, w, h);
    g.shadowColor = 'rgba(12,5,10,0.8)'; g.shadowBlur = w * 0.05; g.shadowOffsetY = w * 0.02; g.drawImage(sign, (w - sz) / 2, cy - sz / 2, sz, sz); g.shadowColor = 'transparent';
    const e = w * 0.02; g.lineWidth = e * 2; g.strokeStyle = rimOf(g, 0, h); g.beginPath(); g.roundRect(e, e, w - e * 2, h - e * 2, w * 0.06); g.stroke();
    return (pileFaces[k] = cv);
  }
  /* The rim of a card, from the middle of its top and clockwise, drawn up to the share k: gold, with a spark at its tip. */
  function traceRim(g, x, y, w, h, r, k, glow, size) {
    const m = x + w / 2, all = 2 * (w + h) - (8 - 2 * Math.PI) * r, at = all * k;
    const path = () => { g.beginPath(); g.moveTo(m, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.lineTo(m, y); };
    g.save(); g.lineCap = 'round'; g.shadowColor = 'rgba(' + glow + ',0.95)'; g.shadowBlur = 9;
    path(); if (k < 1) g.setLineDash([at, all]); g.lineWidth = size; g.strokeStyle = rimOf(g, y, h); g.stroke();
    if (k < 1 && at > 1) { path(); g.setLineDash([0.1, all * 2]); g.lineDashOffset = -at; g.lineWidth = size * 1.7; g.strokeStyle = '#FFFBE6'; g.shadowBlur = 12; g.stroke(); g.stroke(); }
    g.restore();
  }
  /* The wait of a pile, in the rim of its card: dark for the part still to come, gold up to the share k. */
  function waitRim(g, pile, x, y, w, h, r, k, size) {
    const e = size / 2; box(g, x + e, y + e, w - e * 2, h - e * 2, r); g.lineWidth = size; g.strokeStyle = '#3a2420'; g.stroke();
    if (k > 0) traceRim(g, x + e, y + e, w - e * 2, h - e * 2, r, k, PILE_LOOK[pile].glow, size);
  }
  /* The cards of a pile that lie under the first one: the fewer are left, the thinner it is. */
  function pileDepth(g, x, y, w, h, r, deep) { for (let k = deep; k > 0; k--) { box(g, x + k * 1.6, y + k * 1.6, w, h, r); g.fillStyle = k % 2 ? '#6d4a1c' : '#2a1822'; g.fill(); } }
  /* The divine pile, on the canvas of its button: the same card and the same rim as the two others. The canvas leaves a margin around the card, for the glow. */
  const PILE_PAD = 12, painted = new WeakMap();
  function paintDivine(cv, k, left) {
    const W = cv.clientWidth, H = cv.clientHeight, w = W - PILE_PAD * 2, h = H - PILE_PAD * 2, s = Math.min(2, window.devicePixelRatio || 1); if (w <= 0 || h <= 0) return;
    const im = pileFace('divin', Math.round(w)), key = [W, H, s, k.toFixed(3), left, !!im].join(); if (painted.get(cv) === key) return; painted.set(cv, key);
    cv.width = Math.round(W * s); cv.height = Math.round(H * s); const g = cv.getContext('2d'), r = w * 0.075; g.scale(s, s); if (!left) return;
    pileDepth(g, PILE_PAD, PILE_PAD, w, h, r, w < 30 ? 0 : Math.min(3, left - 1));
    box(g, PILE_PAD, PILE_PAD, w, h, r); g.fillStyle = ENAMEL; g.fill(); if (im) { g.imageSmoothingQuality = 'high'; g.drawImage(im, PILE_PAD, PILE_PAD, w, h); }
    waitRim(g, 'divin', PILE_PAD, PILE_PAD, w, h, r, k, w < 30 ? 2 : w < 60 ? 2.5 : 3.5 * Math.max(1, w / 72));
  }
  let lastWait = 1e9, givenAt = -1e9;   // the moment the last free card was given: its pile lights up
  /* The pile of the next free card: its rim turns gold all around while it waits, the seconds written at its head. The other pile rests in the shade. */
  function drawPile(g, pile, L) {
    const p = player(), c = p.cards, on = c.next === pile, x = pileX(pile, L), y = pileTop(L), w = L.pw, h = w * RATIO, r = w * 0.075, full = c.hand.length >= CFG.cards.handMax;
    const name = pile === 'terre' ? tr('Terre') : tr('Ciel'), left = cardsLeft(p, pile), im = pileFace(pile, L.pw), over = MFUI.mx >= x && MFUI.mx <= x + w && MFUI.my >= y && MFUI.my <= y + h;
    const card = (cx, cy, dark, glow) => {
      g.save(); g.shadowColor = glow || 'rgba(10,4,8,0.55)'; g.shadowBlur = glow ? 18 : 9; g.shadowOffsetY = glow ? 0 : 3; box(g, cx, cy, w, h, r); g.fillStyle = ENAMEL; g.fill(); g.restore();
      if (im) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, cx, cy, w, h); }
      if (dark) { box(g, cx, cy, w, h, r); g.fillStyle = 'rgba(16,8,16,' + dark + ')'; g.fill(); }
    };
    const deep = L.tucked ? 0 : Math.min(3, Math.ceil(left / 6) - 1);   // a thick pile, then a thin one
    pileDepth(g, x, y, w, h, r, deep);
    if (left) card(x, y, on ? 0 : over ? 0.12 : 0.42, on ? 'rgba(' + PILE_LOOK[pile].glow + ',0.45)' : '');
    if (left && on) {
      const now = performance.now(); if (c.drawT > lastWait + 1 && !full) givenAt = now; lastWait = c.drawT;
      const lit = 1 - (now - givenAt) / 600, k = full ? 0 : Math.max(0, Math.min(1, 1 - c.drawT / CFG.cards.drawEvery)), size = L.narrow ? 2.5 : 3.5;
      waitRim(g, pile, x, y, w, h, r, k, size);
      if (lit > 0) { g.save(); g.globalAlpha = lit * 0.6; box(g, x, y, w, h, r); g.fillStyle = '#FFF3C4'; g.fill(); g.restore(); }
      if (!L.tucked) { const s = full ? tr('pleine') : Math.ceil(c.drawT) + ' s'; g.save(); g.shadowColor = 'rgba(14,6,10,1)'; g.shadowBlur = 5; for (let i = 0; i < 3; i++) say(g, s, x + w / 2, y + (L.narrow ? 11 : 17), L.narrow ? 12 : 17, full ? '#ffb0a0' : '#FFF4E2'); g.restore(); }
    }
    if (!left) { box(g, x, y, w, h, r); g.fillStyle = 'rgba(24,14,22,0.45)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(224,165,38,0.45)'; g.stroke(); }
    registerButton({ x: x, y: y, w: w, h: L.tucked ? 40 : h, action: () => choosePile(pile),
      tooltip: tr('Pioche') + ' ' + name + '  ·  ' + left + ' ' + tr('cartes') + '\n' + (pile === 'terre' ? (influencesFor(p.faction).length ? tr('Lignées, tours, Bienfaits et Fléaux') : tr('Lignées et tours')) : tr('Rangs et artefacts')) + '\n' + (on ? tr('La prochaine carte gratuite vient d’ici') : tr('Cliquer pour y prendre la prochaine carte')) + '  ·  [' + keyLabel(Keybinds.get('build')) + ']' });
    if (!L.tucked) drawBuy(g, pile, name, buyBox(pile, L), left, full);
  }
  /* Buys a card at once: the price hangs at the foot of the pile, on a plate pointed at both ends. It turns red when the gold is missing. */
  const buyBox = (pile, L) => { const h = L.narrow ? 24 : 30, w = L.narrow ? L.pw + 6 : 64; return { x: pileX(pile, L) + (L.pw - w) / 2, y: L.H - h - 8, w: w, h: h }; };
  function tagShape(g, x, y, w, h) { const d = h * 0.32, m = y + h / 2; g.beginPath(); g.moveTo(x, m); g.quadraticCurveTo(x + d * 0.8, m - h * 0.1, x + d, y); g.lineTo(x + w - d, y); g.quadraticCurveTo(x + w - d * 0.8, m - h * 0.1, x + w, m); g.quadraticCurveTo(x + w - d * 0.8, m + h * 0.1, x + w - d, y + h); g.lineTo(x + d, y + h); g.quadraticCurveTo(x + d * 0.8, m + h * 0.1, x, m); g.closePath(); }
  function drawBuy(g, pile, name, b, left, full) {
    const p = player(), cost = cardBuyCost(p), dear = p.gold < cost, shut = full || !left, dis = shut || dear, x = b.x, y = b.y, w = b.w, h = b.h, hot = !dis && MFUI.mx >= x && MFUI.mx <= x + w && MFUI.my >= y && MFUI.my <= y + h;
    g.save(); g.shadowColor = hot ? 'rgba(255,205,100,0.9)' : 'rgba(10,4,8,0.7)'; g.shadowBlur = hot ? 12 : 7; g.shadowOffsetY = hot ? 0 : 2; tagShape(g, x, y, w, h); g.fillStyle = dis ? '#6b5560' : rimOf(g, y, h); g.fill(); g.restore();
    tagShape(g, x + 3, y + 2, w - 6, h - 4); g.fillStyle = hot ? '#4a2a34' : ENAMEL; g.fill();
    say(g, '◆' + cost, x + w / 2, y + h / 2 + 1, w < 60 ? 13 : 17, shut ? '#9c8b8f' : dear ? '#ff8a78' : '#FFD54A');
    registerButton({ x: x, y: y, w: w, h: h, disabled: dis, tooltip: tr('Acheter une carte') + ' (' + name + ')\n' + (full ? tr('Main pleine') : !left ? tr('Pioche vide') : dear ? tr("Pas assez d'or") : tr('Le prix monte à chaque achat')),
      action: () => { if (Tutorial.refuses('draw', pile)) return; order({ k: 'draw', pile: pile }, (r) => { if (r.ok) Sound.select(); else refuse(tr(r.why)); }); } });
  }
  /* Beside the two piles: which deck of the set is in play, one small card for each (its number alone on a phone), and the button that passes to the next one. Its rim fills up again while the piles rest. */
  const turnBox = (L) => ({ x: pileX(CARD_PILES[1], L) + L.pw + (L.narrow ? 6 : 14), y: pileTop(L), w: L.narrow ? 30 : 36, h: L.pw * RATIO });
  let turnedAt = -1e9, wasAt = 0;
  function drawTurn(g, L) {
    const p = player(), c = p.cards, N = c.decks.length, b = turnBox(L), now = performance.now(), why = turnBlocked(p), next = nextDeck(p), hot = !why && MFUI.mx >= b.x && MFUI.mx <= b.x + b.w && MFUI.my >= b.y && MFUI.my <= b.y + b.h;
    if (c.at !== wasAt) { wasAt = c.at; turnedAt = now; } if (L.tucked) return;
    const r = Math.min(b.w, b.h) * 0.36, lit = Math.max(0, 1 - (now - turnedAt) / 900), rest = c.turnT > 0 ? 1 - c.turnT / CFG.cards.turnEvery : 1;
    g.save(); g.shadowColor = hot || lit ? 'rgba(255,205,100,0.9)' : 'rgba(10,4,8,0.7)'; g.shadowBlur = hot ? 12 : 7 + lit * 14; box(g, b.x, b.y, b.w, b.h, r); g.fillStyle = hot ? '#4a2a34' : ENAMEL; g.fill(); g.restore();
    box(g, b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, r - 1.5); g.lineWidth = 3; g.strokeStyle = next < 0 ? '#6b5560' : '#3a2420'; g.stroke();
    if (next >= 0 && rest > 0) traceRim(g, b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, r - 1.5, rest, '255,190,96', 3);
    const cx = b.x + b.w / 2, cw = 17, ch = 19, gap = 4, arrow = L.narrow ? 17 : 19, n = L.narrow ? 1 : N, all = n * ch + (n - 1) * gap + 7 + arrow; let y = b.y + (b.h - all) / 2;
    for (let i = 0; i < n; i++, y += ch + gap) {
      const k = L.narrow ? c.at : i, on = k === c.at, left = deckLeft(c.decks[k]); box(g, cx - cw / 2, y, cw, ch, 3); g.fillStyle = on ? rimOf(g, y, ch) : left ? '#6d4a1c' : 'rgba(110,90,96,0.35)'; g.fill();
      g.font = '800 13px ' + HUD_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#2A1822' : left ? '#FFF4E2' : '#9c8b8f'; g.fillText(String(k + 1), cx, y + ch / 2 + 1);
    }
    const a = cx, m = y - gap + 7 + arrow / 2, R = arrow * 0.42; g.save(); g.translate(a, m); g.rotate(lit * lit * -Math.PI * 2); g.lineWidth = 2.4; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = why ? '#9c8b8f' : '#FFD54A';   // a turning arrow
    g.beginPath(); g.arc(0, 0, R, -Math.PI * 0.35, Math.PI * 1.25); g.stroke(); const e = -Math.PI * 0.35, ex = Math.cos(e) * R, ey = Math.sin(e) * R; g.beginPath(); g.moveTo(ex - 4.6, ey - 3.4); g.lineTo(ex + 3.4, ey - 3.6); g.lineTo(ex + 1.4, ey + 4.2); g.closePath(); g.fill(); g.restore();
    registerButton({ x: b.x, y: b.y, w: b.w, h: b.h, disabled: !!why, action: turn, tooltip: MFMenu.fill(tr('Deck {0} sur {1}'), c.at + 1, N) + '\n' + (why ? tr(why) + (next >= 0 && c.turnT > 0 ? '  ·  ' + Math.ceil(c.turnT) + ' s' : '') : MFMenu.fill(tr('Passer au deck {0}'), next + 1) + '  ·  [' + keyLabel(Keybinds.get('turnDeck')) + ']') + '\n' + tr('Votre main reste. Chaque deck garde ses pioches et sa défausse.') });
  }
  let lastDraw = 0;
  function draw(g, W, H) {
    const p = player(), c = p.cards, now = performance.now(), dt = Math.min(0.05, (now - lastDraw) / 1000), L = measure(W, H); lastDraw = now;
    for (const pile of CARD_PILES) drawPile(g, pile, L);
    if (c.decks.length > 1) drawTurn(g, L);
    const under = reading(), over = under || (!grab ? cardAt(MFUI.mx, MFUI.my) : null); document.body.classList.toggle('is-reading', !!under); if (!hoverUid) noteAt = now; hoverUid = over ? over.uid : 0;
    for (const uid of pos.keys()) if (!handCard(p, uid)) pos.delete(uid);
    let hovered = null, dragged = null;
    c.hand.forEach((card, i) => {
      if (sent.has(card.uid)) return;
      const slot = L.slots[i]; let q = pos.get(card.uid);
      if (!q) pos.set(card.uid, q = { x: 14 + (cardPile(card) === 'terre' ? 0.5 : 1.7) * L.pw, y: H - L.pw, s: L.pw / L.cw, a: 1, r: 0 });   // drawn: comes out of its pile
      if (grab && grab.uid === card.uid && floats()) { dragged = card; return; }
      const hot = over === card, up = (grab && grab.uid === card.uid) || hot, s = hot ? 1.55 : 1, k = ease(14, dt);
      const ty = hot ? H - L.ch * 1.55 / 2 - 8 : slot.y - (up ? L.ch * 0.3 : 0);
      q.x += (slot.x - q.x) * k; q.y += (ty - q.y) * k; q.s += (s - q.s) * k; q.a = 1; q.r = hot ? 0 : slot.r;
      if (hot) { hovered = card; return; }
      paint(g, card, q, blockedIcon(stuck(card)));
    });
    if (hovered) {
      const why = stuck(hovered), q = pos.get(hovered.uid); paint(g, hovered, q, blockedIcon(why), true);
      const say = why ? tr(why) : tr('Glisser pour jouer'), size = L.narrow ? 10 : 13; g.font = 'bold ' + Math.round(size * 1.15) + 'px ' + HUD_FONT; const mid = g.measureText(say).width / 2 + 8;
      T(g, say, Math.max(mid, Math.min(L.W - mid, q.x)), q.y - L.ch * q.s / 2 - 10, why ? '#ffb0a0' : '#ffe39a', 'center', size);
    }
    drawBurn(g, L, dt);
    if (dragged) drawDragged(g, dragged, dt, L); else if (grab) grab.stick = 0;
    if (grab && grab.mode === 'held' && !MFUI.placing && !grab.target && !grab.over && dragged && !stuck(dragged)) { const q = pos.get(dragged.uid); T(g, tr('Choisissez une cible'), q.x, q.y - L.ch * q.s / 2 - 10, '#ffd24a', 'center', 13); }
  }
  /* The card taken from the HUD: only what follows the pointer, the others are HTML. */
  function drawFan(g) {
    const now = performance.now(), dt = Math.min(0.05, (now - lastDraw) / 1000); lastDraw = now;
    if (!grab || !grab.fan || !floats()) { if (grab) grab.stick = 0; pos.delete('fan'); return; }
    if (!pos.has('fan')) pos.set('fan', { x: MFUI.mx, y: MFUI.my, s: 1, a: 1, r: 0 });
    drawDragged(g, grab.fan, dt, layout);
  }
  /* The wheel of the stars, as soon as a card is taken, by a click or a drag, and until the card given has fallen in. */
  function drawBurn(g, L, dt) {
    const on = !!grab && grab.mode !== 'press', at = FateWheel.middle(L.burn);
    shown += ((on || gone ? 1 : 0) - shown) * ease(16, dt); heat += (((on && grab.over) || gone ? 1 : 0) - heat) * ease(9, dt);
    if (shown < 0.02) { shown = 0; if (!gone) return; }
    if (gone && (gone.t += dt / GONE_T) >= 1) gone = null;
    const k = gone ? gone.t : 0, card = gone ? gone.card : grabbed();
    if (card) gain = burnGain(card, player());   // kept while the wheel fades out
    FateWheel.draw(g, L.burn, dt, heat, Math.sin(Math.PI * k), shown, tr('Rendre au destin'), '+' + gain + ' ◆');
    if (!gone) return;
    const q = gone.q; q.x += (at.x - q.x) * ease(14, dt); q.y += (at.y - q.y) * ease(14, dt); q.s += (0.02 - q.s) * ease(5, dt); q.a = 1 - Math.pow(k, 4);
    q.r = FateWheel.calm() ? 0 : k * k * 7;   // turns as it falls
    g.save(); g.globalAlpha = q.a; paint(g, gone.card, q, ''); g.restore();
  }
  function drawDragged(g, card, dt, L) {
    const q = pos.get(card.uid), us = hudScale(), at = grab.spot || grab.target;
    const held = grab.mode === 'held';
    grab.stick += ((at ? 1 : 0) - grab.stick) * ease(at ? 16 : 22, dt); if (grab.stick < 0.01) grab.stick = 0;
    const s = grab.stick; let tx = MFUI.mx, ty = MFUI.my;
    if (at) { const e = project(at.x, at.y, 0.2); tx += (e.x / us - tx) * s; ty += (e.y / us - ty) * s; }
    if (grab.ground && !grab.over) {   // beside the red ghost, on the side where there is room
      const c = project(grab.ground.x, grab.ground.y, 0), half = Math.abs(project(grab.ground.x + BUILD_MIN_DX / 2, grab.ground.y, 0).x - c.x) / us + L.cw * 0.56 + 12;
      tx += (tx + half + L.cw * 0.6 > L.W ? -half : half) * (1 - s); ty -= L.ch * 0.2 * (1 - s);
    }
    if (grab.over) { const m = FateWheel.middle(L.burn); tx += (m.x - tx) * 0.65; ty += (m.y - ty) * 0.65; }   // drawn in, and small: the ribbon stays readable
    const px = q.x; q.x += (tx - q.x) * ease(30, dt); q.y += (ty - q.y) * ease(30, dt); q.s += ((grab.over ? (L.narrow ? 0.62 : 0.46) : 1.12 - 0.5 * s) - q.s) * ease(16, dt); q.a = Math.max(0, 1 - s * 1.35);
    q.r = Math.max(-0.35, Math.min(0.35, (q.x - px) * 0.02));   // leans with the movement
    const why = stuck(card);
    if (q.a > 0.02) paint(g, card, q, grab.over ? '' : blockedIcon(why));
    q.a = 1;
    if (why && !grab.over) T(g, tr(why), q.x, q.y - L.ch * q.s / 2 - 10, '#ffb0a0', 'center', 13);
    else if (!held && kindOf(card).target === 'sol' && !grab.over && !MFEnv.compact) T(g, tr('molette = orienter'), MFUI.mx, L.H - (card.fan ? 96 : 58), '#9fe0ff', 'center', 13, 'normal');
  }

  /* The pointer is on what lies at the foot of the screen, in the units of the canvas: the edge of the screen under it must not carry the view away (cameraScroll, main3d.js). 2: on the piles and their prices, down to the corner ; 1: on a card of the hand. */
  function atFoot(mx, my) {
    if (!active() || !layout) return 0; const L = layout, last = CARD_PILES[CARD_PILES.length - 1];
    const set = turnBox(L); return mx <= (cards().decks.length > 1 ? set.x + set.w : pileX(last, L) + L.pw) + 10 && my >= pileTop(L) - 6 ? 2 : cardAt(mx, my) ? 1 : 0;
  }
  return { stuck, atFoot, MAGNET: MAGNET_REACH, small, RELIC, PLATE: { w: PLATE_W, d: PLATE_D }, active, busy, rect, readKey, read, face, faceOf, preload, choosePile, otherPile, paintDivine, turn, take, down, move, up, tap, hold, holdIndex, place, spot, cancel, leave: () => { cancel(); pos.clear(); hoverUid = 0; }, toss, wheel, updateAim, sync, draw, drawFan, reset, state: () => grab, holds: () => !!gone || (!!grab && !grab.fan && grab.mode !== 'press') };
})();
