/* =====================================================================
 * Myths Fight 3D — oar3d.js
 * The oar of Odysseus (docs/20): its model on the road, its line in the top left corner, and the taps that entrust it, plant it, and have it taken further.
 * Rules: js/oar.js. The words of Tiresias and the page of the mode: js3d/trials-ui.js.
 * ===================================================================== */
const Oar3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);
  let root = null, el = null, p, bar, note, btn, sig = '', aiming = false, told = 0, ended = 0, broken = 0, last = '', lost = 0, cut = 0, hinted = false;
  const O = () => (MFUI.mode === 'play' && world.oar && modelsReady() && !(world.trial && Trials3D.waits()) ? world.oar : null);

  /* --- Taps: one button, whose word follows the oar --- */
  function stop() { aiming = false; }
  const said = (o, step) => order(Object.assign({ k: 'oar' }, o), (r) => { if (r.ok) { stop(); Sound.quest(step); } else if (r.why) refuse(tr(r.why)); });
  function press() {
    const o = O(); if (!o) return;
    if (o.state === 'carried') return said({ plant: true }, 'plant');
    if (o.state === 'planted') return grab();
    if (o.state !== 'home') return;
    const on = !aiming; if (on) { Cards3D.cancel(); if (MFUI.placing) cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null; MFUI.buildMenu = false; }
    aiming = on; Sound.select();
  }
  function grab() { const u = oarTaker(world); if (u) said({ u: u.id }, 'give'); }
  /* A tap on the planted oar itself, while a creature is near enough to take it. */
  function tapOar() {
    const o = O(); if (!o || o.state !== 'planted' || !oarTaker(world)) return false;
    const q = project(o.x, o.y, LEN * 0.6); if (!q.vis || Math.hypot(q.x - MFUI.mx, q.y - MFUI.my) > (MFUI.touch ? 30 : 20)) return false;
    grab(); return true;
  }
  const NEAR = 45;   // a finger next to a creature still means this creature
  function bearerAt(g) {
    let best = null, bd = NEAR; for (const u of world.units) { if (!canTakeOar(world, u)) continue; const d = groundDist(u, g.x, g.y); if (d < bd) { bd = d; best = u; } } return best;
  }
  /* True when the tap was for the oar. */
  function tap() {
    const o = O(); if (!aiming || !o) return false;
    const g = pickGround(MFUI.nx, MFUI.ny); if (!g) return true;
    const u = bearerAt(g) || pickEntity(MFUI.nx, MFUI.ny); if (!u) { refuse(tr('Touchez une de vos créatures')); return true; }
    said({ u: u.id }, 'give'); return true;
  }

  /* --- Line --- */
  function init() {
    root = document.createElement('div'); root.className = 'mft is-oar'; root.hidden = true;
    el = document.createElement('div'); el.className = 'mft-oar'; el.innerHTML = '<div><p></p><small></small></div><button type="button"></button><i aria-hidden="true"><b></b></i>';
    p = el.querySelector('p'); bar = el.querySelector('b'); note = el.querySelector('small'); btn = el.querySelector('button'); btn.addEventListener('click', press);
    document.body.appendChild(root);
  }
  /* What the people met on the way say of the oar: the nearer the end, the less they know the sea. Said once each. */
  const TALK = [[0.52, () => tr('« Quelle belle rame ! »')], [0.72, () => tr("« Une rame ? Si loin de l'eau ? »")]];
  function words(o) {
    if (o.state === 'home') return [aiming ? tr('Touchez une de vos créatures') : o.quest ? tr("La Rame d'Ulysse") : '', '', aiming ? tr('Annuler') : tr('Confier la rame')];
    if (o.state === 'carried') return [o.quest ? fill(tr('{0} porte la rame'), creatureName(o.holder.creatureId, o.holder.rankNum || o.holder.rank)) : '', '', tr('Planter ici')];
    if (o.state === 'planted') return [o.quest ? tr('Rame plantée') : '', '', tr('Saisir la rame')];
    return [tr('« Drôle de pelle à grain que tu portes là ! »'), tr("La Rame d'Ulysse est à vous."), ''];
  }
  const say = (text) => { toast(text); MFUI.toastT = 4; };
  function sync() {   // every frame, after the trial's own line
    const o = O(), show = !!o && !(o.state === 'done' && performance.now() - ended > 9000 && last === 'done');
    if (!o || o.state !== 'home' || MFUI.placing || MFUI.divineMode !== null || MFUI.abilityMode !== null || Cards3D.busy()) aiming = false;
    if (el.hidden === show) el.hidden = !show;
    const host = world.trial ? Trials3D.goalBox() : root; if (el.parentNode !== host) host.appendChild(el);
    const alone = show && !world.trial; if (root.hidden === alone) root.hidden = !alone;
    document.body.classList.toggle('is-oar', alone);
    if (!o) return;
    if (o.state !== last) { last = o.state; if (last === 'done') { ended = performance.now(); Sound.quest('won'); } }
    if (o.quest && o.state === 'carried') { const w = oarWay(world); while (told < TALK.length && w >= TALK[told][0]) { say(TALK[told][1]()); told++; } }
    if (o.lost > lost) { lost = o.lost; say(tr('Sa porteuse est tombée : la rame revient au Sanctuaire.')); } if (o.cut > cut) { cut = o.cut; say(tr('La rame est abattue : elle revient au Sanctuaire.')); }
    if (o.state === 'planted' && !hinted) { hinted = true; say(tr('Quand une de vos créatures passe près de la rame, appuyez sur « Saisir la rame ».')); }
    if (!o.quest && o.broken > broken) { broken = o.broken; if (broken === 1) say(tr('La vague se brise sur la rame !')); }
    const W = words(o), s = W.join('|'); el.classList.toggle('has-way', o.quest && o.state !== 'home'); el.classList.toggle('is-aiming', aiming);
    if (s !== sig) { sig = s; p.textContent = W[0]; p.hidden = !W[0]; note.textContent = W[1]; note.hidden = !W[1]; p.parentNode.hidden = !W[0] && !W[1]; btn.textContent = W[2]; btn.hidden = !W[2]; }
    const idle = o.state === 'planted' && !oarTaker(world); if (btn.disabled !== idle) btn.disabled = idle;   // nobody near enough to take it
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
    const o = world.oar, on = !!o && o.state !== 'done';
    if (!on) { if (obj) obj.visible = false; return; }
    if (!obj) { obj = build(); scene.add(obj); } obj.visible = true;
    const dir = o.side === 'left' ? 1 : -1;
    if (o.state === 'carried' && o.holder) {   // on the shoulder, blade behind and up
      const v = unitVis(o.holder), h = 1.15; obj.position.set(wx(v.x) + dir * 0.9, h, wz(v.y) + 0.28); obj.rotation.set(0, 0, dir * 1.12);
    } else { const hit = o.wall && o.wall.flash > 0 ? Math.sin(t * 70) * 0.05 : 0; obj.position.set(wx(o.x), -0.35, wz(o.y)); obj.rotation.set(0, 0.5, hit); }   // planted, blade to the sky, as on Elpenor's grave
  }
  /* --- Marks over the scene: who can take it, where it can be planted, where it lies --- */
  function marks(g, t) {
    const o = O(); if (!o) return;
    const arrow = (x, y, h) => { const q = project(x, y, h); if (!q.vis) return; const b = Math.sin(t * 5) * 3; g.fillStyle = '#FF8A45'; g.strokeStyle = '#FFF3DC'; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x - 8, q.y - 16 + b); g.lineTo(q.x + 8, q.y - 16 + b); g.lineTo(q.x, q.y - 4 + b); g.closePath(); g.fill(); g.stroke(); };
    if (o.state === 'home' && !aiming) arrow(o.x, o.y, 3.7);
    else if (aiming) { for (const u of world.units) if (canTakeOar(world, u)) { const v = unitVis(u); arrow(v.x, v.y, 3.2); } }
    else if (o.state === 'planted') { const u = oarTaker(world); if (u) { const v = unitVis(u); arrow(o.x, o.y, 3.7); arrow(v.x, v.y, 3.2); } }
    else if (o.state === 'carried' && o.holder) {
      const v = unitVis(o.holder); arrow(v.x, v.y, 4.4); if (o.quest) return;   // against Poseidon: how far the wave would fall back on his troops, planted here
      g.beginPath(); for (let i = 0; i < 28; i++) { const q = project(v.x + Math.cos(i / 28 * 6.283) * OAR.splash.r, LANE_Y + Math.sin(i / 28 * 6.283) * 40, 0); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); } g.closePath(); g.strokeStyle = 'rgba(191,230,242,.7)'; g.lineWidth = 2; g.stroke();
    }
  }
  return { init: init, sync: sync, scene: drawModel, marks: marks, tap: tap, tapOar: tapOar, stop: () => { const was = aiming; aiming = false; return was; }, aiming: () => aiming,
    reset: function () { aiming = false; told = 0; broken = 0; lost = 0; cut = 0; hinted = false; last = ''; sig = ''; } };
})();
