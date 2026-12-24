/* =====================================================================
 * Myths Fight 3D — oar3d.js
 * The oar of Odysseus (docs/20): its model on the road, its line in the top left corner, and the tap that entrusts it, plants it or takes it back.
 * Rules: js/oar.js. The words of Tiresias and the page of the mode: js3d/trials-ui.js.
 * ===================================================================== */
const Oar3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);
  let root = null, el = null, p, bar, note, btn, sig = '', aiming = false, told = 0, ended = 0, broken = 0, last = '';
  const O = () => (MFUI.mode === 'play' && world.oar && modelsReady() && !(world.trial && Trials3D.waits()) ? world.oar : null);
  const ready = (o) => o.state === (o.quest ? 'home' : 'hand');

  /* --- Tap: one gesture for both halves of the quest --- */
  function stop() { aiming = false; }
  function toggle() {
    const o = O(); if (o && !o.quest && o.state === 'planted') { order({ k: 'oar', lift: true }, (r) => { if (r.ok) Sound.quest('give'); }); return; }
    if (!o || !ready(o)) return;
    const on = !aiming; if (on) { Cards3D.cancel(); if (MFUI.placing) cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null; MFUI.buildMenu = false; }
    aiming = on; Sound.select();
  }
  const NEAR = 45;   // a finger next to a creature still means this creature
  function bearerAt(g) {
    let best = null, bd = NEAR; for (const u of world.units) { if (!canCarryOar(world, u)) continue; const d = groundDist(u, g.x, g.y); if (d < bd) { bd = d; best = u; } } return best;
  }
  /* True when the tap was for the oar. */
  function tap() {
    const o = O(); if (!aiming || !o) return false;
    const g = pickGround(MFUI.nx, MFUI.ny); if (!g) return true;
    const u = o.quest ? bearerAt(g) || pickEntity(MFUI.nx, MFUI.ny) : null;
    if (o.quest && !u) { refuse(tr('Touchez une de vos créatures')); return true; }
    order(o.quest ? { k: 'oar', u: u.id } : { k: 'oar', x: g.x, y: clamp(g.y, LANE_Y - OAR.road, LANE_Y + OAR.road) }, (r) => { if (r.ok) { stop(); Sound.quest(o.quest ? 'give' : 'plant'); } else refuse(tr(r.why || 'Choisissez une créature encore de votre côté de la rivière')); });
    return true;
  }

  /* --- Line --- */
  function init() {
    root = document.createElement('div'); root.className = 'mft is-oar'; root.hidden = true;
    el = document.createElement('div'); el.className = 'mft-oar'; el.innerHTML = '<div><p></p><small></small></div><button type="button"></button><i aria-hidden="true"><b></b></i>';
    p = el.querySelector('p'); bar = el.querySelector('b'); note = el.querySelector('small'); btn = el.querySelector('button'); btn.addEventListener('click', toggle);
    document.body.appendChild(root);
  }
  /* What the people met on the way say of the oar: the nearer the end, the less they know the sea. Said once each. */
  const TALK = [[0.52, () => tr('« Quelle belle rame ! »')], [0.72, () => tr("« Une rame ? Si loin de l'eau ? »")]];
  function words(o) {
    if (!o.quest) {
      if (o.state === 'hand') return [aiming ? tr('Touchez la route') : '', '', aiming ? tr('Annuler') : tr('Planter la rame')];
      return o.state === 'planted' ? ['', '', tr('Reprendre la rame')] : ['', fill(o.cut ? tr('Rame abattue : {0} s') : tr('Rame en main dans {0} s'), Math.ceil(o.wait)), ''];
    }
    if (o.state === 'home') return [aiming ? tr('Touchez une de vos créatures') : tr("La Rame d'Ulysse"), aiming ? tr('Elle marchera sans se battre.') : o.wet ? tr("La rivière a ramené la rame chez vous.") : '', aiming ? tr('Annuler') : tr('Confier la rame')];
    if (o.state === 'carried') return [fill(tr('{0} porte la rame'), creatureName(o.holder.creatureId, o.holder.rankNum || o.holder.rank)), tr('Ouvrez-lui la route.'), ''];
    if (o.state === 'ground') return [tr('La rame est tombée'), tr('Une créature qui passe la ramassera.'), ''];
    return [tr('« Drôle de pelle à grain que tu portes là ! »'), tr("La Rame d'Ulysse est à vous."), ''];
  }
  function sync() {   // every frame, after the trial's own line
    const o = O(), show = !!o && !(o.state === 'done' && performance.now() - ended > 9000 && last === 'done');
    if (!o || !ready(o) || MFUI.placing || MFUI.divineMode !== null || MFUI.abilityMode !== null || Cards3D.busy()) aiming = false;
    if (el.hidden === show) el.hidden = !show;
    const host = world.trial ? Trials3D.goalBox() : root; if (el.parentNode !== host) host.appendChild(el);
    const alone = show && !world.trial; if (root.hidden === alone) root.hidden = !alone;
    document.body.classList.toggle('is-oar', alone);
    if (!o) return;
    if (o.state !== last) { last = o.state; if (last === 'done') { ended = performance.now(); Sound.quest('won'); } }
    if (o.quest && o.state === 'carried') { const w = oarWay(world); while (told < TALK.length && w >= TALK[told][0]) { toast(TALK[told][1]()); MFUI.toastT = 3; told++; } }
    if (!o.quest && o.broken > broken) { broken = o.broken; if (broken === 1) { toast(tr('La vague se brise sur la rame !')); MFUI.toastT = 3; } }
    const W = words(o), s = W.join('|'); el.classList.toggle('has-way', o.quest && o.state !== 'home');
    if (s !== sig) { sig = s; p.textContent = W[0]; p.hidden = !W[0]; note.textContent = W[1]; note.hidden = !W[1]; p.parentNode.hidden = !W[0] && !W[1]; btn.textContent = W[2]; btn.hidden = !W[2]; }
    if (o.quest) bar.style.transform = `scaleX(${(o.state === 'done' ? 1 : oarWay(world)).toFixed(3)})`;
  }

  /* --- Model: an ash shaft and a painted blade --- */
  let obj = null;
  const LEN = 3.6;
  function build() {
    const g = new THREE.Group(), wood = '#B98A50', dark = '#8A5F33';
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, LEN * 0.72, 7), mat(wood)); shaft.position.y = LEN * 0.36;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 7), mat(dark)); grip.position.y = 0.17;
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.13, LEN * 0.3, 8), mat(wood)); blade.scale.z = 0.24; blade.position.y = LEN * 0.85;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.215, 0.16, 8), mat('#2F6F8F')); band.scale.z = 0.27; band.position.y = LEN * 0.84;
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.1, 8), mat('#E9DEC8')); band2.scale.z = 0.28; band2.position.y = LEN * 0.765;
    g.add(shaft, grip, blade, band, band2); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); return g;
  }
  function drawModel(t) {
    const o = world.oar, on = !!o && o.state !== 'done' && o.state !== 'hand' && o.state !== 'down';
    if (!on) { if (obj) obj.visible = false; return; }
    if (!obj) { obj = build(); scene.add(obj); } obj.visible = true;
    const dir = o.side === 'left' ? 1 : -1;
    if (o.state === 'carried' && o.holder) {   // on the shoulder, blade behind and up
      const v = unitVis(o.holder), h = 1.15; obj.position.set(wx(v.x) + dir * 0.9, h, wz(v.y) + 0.28); obj.rotation.set(0, 0, dir * 1.12);
    } else if (o.state === 'ground') { obj.position.set(wx(o.x) - 1.6, 0.12, wz(o.y)); obj.rotation.set(Math.PI / 2, 0, -Math.PI / 2 + 0.25); obj.rotation.order = 'YXZ'; }
    else { const hit = o.wall && o.wall.flash > 0 ? Math.sin(t * 70) * 0.05 : 0; obj.position.set(wx(o.x), -0.35, wz(o.y)); obj.rotation.set(0, 0.5, hit); }   // planted, blade to the sky, as on Elpenor's grave
  }
  /* --- Marks over the scene: who can take it, where it can be planted, where it lies --- */
  function marks(g, t) {
    const o = O(); if (!o) return;
    const arrow = (x, y, h) => { const q = project(x, y, h); if (!q.vis) return; const b = Math.sin(t * 5) * 3; g.fillStyle = '#FF8A45'; g.strokeStyle = '#FFF3DC'; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x - 8, q.y - 16 + b); g.lineTo(q.x + 8, q.y - 16 + b); g.lineTo(q.x, q.y - 4 + b); g.closePath(); g.fill(); g.stroke(); };
    if (o.state === 'home' && !aiming) arrow(o.x, o.y, 3.7); else if (o.state === 'ground') arrow(o.x, o.y, 1.2); else if (o.state === 'carried' && o.holder) arrow(unitVis(o.holder).x, unitVis(o.holder).y, 4.4);
    if (!aiming) return;
    if (o.quest) { for (const u of world.units) if (canCarryOar(world, u)) { const v = unitVis(u); arrow(v.x, v.y, 3.2); } return; }
    const s = world.players[o.side].sanctuaire, fx = o.side === 'left' ? 1 : -1, x0 = s.x + fx * OAR.home, x1 = oarFront(world), at = pickGround(MFUI.nx, MFUI.ny);
    const path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => { const q = project(x, y, 0); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); g.closePath(); };
    path([[x0, LANE_Y - OAR.road], [x1, LANE_Y - OAR.road], [x1, LANE_Y + OAR.road], [x0, LANE_Y + OAR.road]]); g.fillStyle = 'rgba(255,138,69,.16)'; g.fill(); g.strokeStyle = 'rgba(255,243,220,.75)'; g.lineWidth = 2; g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]);
    if (at && MFUI.mx > -999) { const ok = canPlantOar(world, at.x, clamp(at.y, LANE_Y - OAR.road, LANE_Y + OAR.road)); path(Array.from({ length: 28 }, (_, i) => [at.x + Math.cos(i / 28 * 6.283) * OAR.splash.r, LANE_Y + Math.sin(i / 28 * 6.283) * OAR.road])); g.strokeStyle = ok ? '#BFE6F2' : '#D8553A'; g.lineWidth = 3; g.stroke(); }   // who the breaking wave will take
  }
  return { init: init, sync: sync, scene: drawModel, marks: marks, tap: tap, stop: () => { const was = aiming; aiming = false; return was; }, aiming: () => aiming,
    reset: function () { aiming = false; told = 0; broken = 0; last = ''; sig = ''; } };
})();
