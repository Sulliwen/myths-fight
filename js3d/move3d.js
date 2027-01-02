/* =====================================================================
 * Myths Fight 3D — move3d.js
 * Moving a dwelling that stands in the wrong place (docs/04 « Déplacer »). Two ways:
 *   - the four arrows of its sheet, or the key « move »: the building follows the pointer, a click puts it down, held and slid it turns, as when it was built ;
 *   - with the mouse, from the building already selected: press, slide, release. The wheel turns it.
 * It goes through the usual placement (MFUI.placing, MFUI.aim, MFUI.facing in main3d.js), with MFUI.moving = the building. The rule and the price: moveBuilding, movePrice (js/sim.js).
 * Loaded before hud-ui.js ; world, player, order, refuse come from main3d.js.
 * ===================================================================== */
const Move3D = (function () {
  let drag = false, shown = null;   // shown: where the see-through building stands, { x, y, ok }
  /* The building being moved, or null. */
  function held() {
    const b = MFUI.placing && MFUI.moving; if (!b) return null;
    if (b.dead || world.buildings.indexOf(b) < 0) { cancelPlacing(); return null; }   // destroyed meanwhile, or another road is in hand
    return b;
  }
  const dragging = () => drag && !!held();
  const can = (b) => { const no = moveBlocked(world, player(), b); return !no || no.why !== 'Impossible ici'; };   // damaged: the button stays, and says why
  /* The one building selected, if it is one that moves. */
  function mover() {
    const l = MFUI.mode === 'play' && !MFUI.watch && !WorkshopUI.on() ? selectionOf(MFUI) : [], b = l.length === 1 ? l[0] : null;
    return b && b.defId && isMine(b) && can(b) ? b : null;
  }
  /* The same, when the pointer is on it. */
  const under = () => { const b = mover(); return b && pickEntity(MFUI.nx, MFUI.ny) === b ? b : null; };
  function start(b, slid) {
    const no = moveBlocked(world, player(), b); if (no) { refuse(tr(no.why)); return; }
    Cards3D.cancel(); cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.buildMenu = false; MFUI.selected = null; MFUI.group = null;
    MFUI.placing = b.defId; MFUI.moving = b; MFUI.facing = null; drag = !!slid; Sound.select();
  }
  /* Put back where it was, and selected again. */
  function cancel() { const b = held(); if (!b) return false; drag = false; cancelPlacing(); setSelection(MFUI, [b]); return true; }
  const turn = (b) => (MFUI.facing != null ? MFUI.facing : b.facing);
  const snap = (b, x, y) => snapSpot(world, player(), b.defId, x, y, turn(b), Cards3D.MAGNET, MAP.sx, MAP.sz, b);
  const why = (b, x, y) => { const r = canPlaceBuilding(world, player(), b.defId, x, y, turn(b), b); return r.why || 'Emplacement invalide'; };
  function aim(x, y) { const b = held(), at = snap(b, x, y); if (at) MFUI.aim = at; else refuse(tr(why(b, x, y))); }
  const dear = (b, at) => player().gold < movePrice(b, at.x, at.y);
  function put(x, y, slid) {
    const b = held(), at = snap(b, x, y); if (!at) { refuse(tr(why(b, x, y))); return; }   // turned, it needs more room
    if (dear(b, at)) { refuse(tr("Pas assez d'or")); if (slid) { cancelPlacing(); setSelection(MFUI, [b]); } return; }   // in hand still, for a nearer place
    const o = { k: 'move', b: b.id, x: at.x, y: at.y, facing: MFUI.facing == null ? undefined : MFUI.facing }; cancelPlacing(); setSelection(MFUI, [b]);
    order(o, (r) => { if (!r.ok) refuse(tr(r.why || 'Emplacement invalide')); else if (!r.still) { Sound.build(); if (r.paid) { Sound.upgrade(); fxFloat(b.x, b.y - 18, '-' + r.paid + '◆', '#ffd54a'); } } });   // laid down, and gold spent
  }
  function drop() {
    const b = held(), g = MFUI.overHud ? null : pickGround(MFUI.nx, MFUI.ny), at = g && snap(b, g.x, g.y); drag = false;
    if (at) { put(at.x, at.y, true); return; }
    cancelPlacing(); setSelection(MFUI, [b]); if (g) refuse(tr(why(b, g.x, g.y)));   // it stays where it was
  }
  function wheel(dir) {
    if (!dragging()) return false; const b = held(), g = pickGround(MFUI.nx, MFUI.ny), now = turn(b);
    MFUI.facing = (now != null ? now : defaultFacing(b.defId, b.side, g ? g.y : b.y)) + dir * Math.PI / 4; return true;
  }
  /* The building under the pointer, see-through, at its own size. True: nothing else has to be shown there. */
  function ghost() {
    const b = held(); shown = null; if (!b) { drag = false; return false; }
    if (MFUI.mode !== 'play' || (MFUI.overHud && !MFUI.aim)) { hideGhost(); return true; }
    trackAim(); setGhost(b.defId, b.rank);
    const g = MFUI.aim || pickGround(MFUI.nx, MFUI.ny), at = g && snap(b, g.x, g.y), o = B3.get(b.id); if (!g) { hideGhost(); return true; }
    shown = { x: at ? at.x : g.x, y: at ? at.y : g.y, ok: !!at && !dear(b, at) }; showGhost(shown.x, shown.y, shown.ok, b.side, turn(b)); ghostArrow.visible = MFUI.facing != null;
    const size = o ? o.group.scale.x : 1; ghostBody.scale.setScalar(size * (b.cards ? Cards3D.small(ghostBody, size) : 1)); return true;
  }
  /* The price, which grows with the distance, on a tag that hangs above the building in hand: seen while it slides, whatever the way it was taken. */
  function marks(g) {
    const b = held(); if (!b || !shown) return; const p = project(shown.x, shown.y, 4.4); if (!p.vis) return;
    const price = String(movePrice(b, shown.x, shown.y)), short = dear(b, shown), im = paintImage('gold'), us = hudScale(), H = 34 * us, coin = 26 * us;
    g.save(); g.font = `700 ${Math.round(20 * us)}px ${HUD_FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; const w = g.measureText(price).width, W = coin + w + 24 * us, x = Math.max(6, Math.min(window.innerWidth - W - 6, p.x - W / 2)), y = Math.max(6, p.y - H);
    g.globalAlpha = shown.ok ? 1 : 0.55; g.shadowColor = 'rgba(14,6,10,.55)'; g.shadowBlur = 8; g.fillStyle = '#2a1822'; g.beginPath(); g.roundRect(x, y, W, H, H / 2); g.fill(); g.shadowBlur = 0;
    g.lineWidth = 2; g.strokeStyle = short ? '#e5533d' : '#e0a526'; g.stroke(); if (im) g.drawImage(im, x + 8 * us, y + (H - coin) / 2, coin, coin);
    g.fillStyle = short ? '#ff8a78' : '#FFF4E2'; g.fillText(price, x + coin + 13 * us, y + H / 2 + 1); g.restore();
  }
  return { held, dragging, mover, under, start, cancel, aim, put, drop, wheel, ghost, marks };
})();
