/* =====================================================================
 * Myths Fight 3D — pails3d.js
 * The two pails of the challenge of Hapy (docs/20): their buttons in the line of the trial, top left, and their models by the Sanctuary, at the river or in
 * the hands of the volunteer. Rules: js/pails.js. The words of Hapy: js3d/trials-ui.js.
 * ===================================================================== */
const Pails3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), P = () => (MFUI.mode === 'play' && world.pails && modelsReady() && !Trials3D.waits() ? world.pails : null);
  let el = null, pails = [], pours = [], note = null, sig = '', spilt = 0, trips = 0;
  const pic = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="mftPail"><path d="M6 9h28l-4 27H10z"/></clipPath></defs><path class="w" d="M6 9h28l-4 27H10z"/><g clip-path="url(#mftPail)"><g><rect x="4" width="32" height="40"/></g></g><path d="M6 9h28l-4 27H10z" fill="none" stroke="#5B3A22" stroke-width="2.6" stroke-linejoin="round"/><path d="M8 9C8-1 32-1 32 9" fill="none" stroke="#5B3A22" stroke-width="2"/></svg>';
  const act = (o, step) => order(Object.assign({ k: 'pail' }, o), (r) => { if (r.ok) Sound.quest(step); else if (r.why) refuse(tr(r.why)); });
  function init() {
    const pail = (i) => `<button type="button" class="mft-pail" data-pail="${i}">${pic}<b></b><span></span></button>`, pour = (i) => `<button type="button" class="mft-pour" data-pour="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${i ? 'M20 12H5M11 6l-6 6 6 6' : 'M4 12h15M13 6l6 6-6 6'}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
    el = document.createElement('div'); el.className = 'mft-pails'; el.hidden = true; el.innerHTML = pail(0) + '<div>' + pour(0) + pour(1) + '</div>' + pail(1) + '<small></small>';
    pails = [...el.querySelectorAll('.mft-pail')]; pours = [...el.querySelectorAll('.mft-pour')]; note = el.querySelector('small');
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !P()) return; if (b.dataset.pail) act({ i: +b.dataset.pail }, 'give'); else act({ pour: true, i: +b.dataset.pour }, 'water'); });
    Trials3D.goalBox().appendChild(el);
  }
  const say = (text) => { toast(text); MFUI.toastT = 4; };
  const away = (p, i) => p.i === i && (p.state === 'out' || p.state === 'work' || p.state === 'back');
  function sync() {   // every frame, after the line of the trial
    const p = P(); if (el.hidden === !!p) el.hidden = !p; if (!p) return;
    if (p.spilt > spilt) { spilt = p.spilt; say(tr("Le volontaire est tombé, et son seau s'est renversé.")); }
    if (p.trips > trips) { trips = p.trips; Sound.quest('water'); }
    const s = [p.state, p.i, p.hold.join(), Math.ceil(p.state === 'down' ? p.left : 0), MFI18N.getLang()].join('|'); if (s === sig) return; sig = s;
    pails.forEach((b, i) => {
      const n = p.hold[i], cap = p.caps[i], word = away(p, i) ? tr('En route') : n === 0 ? tr('Remplir') : n === cap ? tr('Vider') : tr('Entamé');
      b.disabled = !canSendPail(world, i); b.classList.toggle('is-away', away(p, i)); b.children[1].textContent = n + ' / ' + cap; b.children[2].textContent = word;
      b.querySelector("g g").setAttribute('transform', 'translate(0 ' + (36 - 27 * n / cap).toFixed(1) + ')'); b.setAttribute('aria-label', fill(tr('Seau de {0}, contenant {1} : {2}'), cap, n, word));
    });
    pours.forEach((b, i) => { b.disabled = !canPourPail(world, i); const t = fill(tr('Verser le seau de {0} dans celui de {1}'), p.caps[i], p.caps[1 - i]); b.setAttribute('aria-label', t); b.title = t; });
    note.textContent = p.state === 'down' ? fill(tr('Un autre volontaire arrive dans {0} s'), Math.ceil(p.left)) : ''; note.hidden = p.state !== 'down';
  }

  /* --- Models: staves of wood, two bronze bands, a handle, and the water inside --- */
  let objs = [];
  const size = (cap) => 0.62 + cap * 0.055;
  function build(cap) {
    const g = new THREE.Group(), r = size(cap), h = r * 1.5, wood = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.46, h, 12, 1, true), new THREE.MeshLambertMaterial({ color: '#9A6A3C', side: THREE.DoubleSide }));
    wood.position.y = h / 2; const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.46, r * 0.46, 0.05, 12), mat('#6E4826')); base.position.y = 0.03; g.add(wood, base);
    for (const k of [0.2, 0.82]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(r * (0.475 + 0.16 * k), r * (0.465 + 0.16 * k), h * 0.09, 12, 1, true), mat('#C08A3A')); band.position.y = h * k; g.add(band); }
    const handle = new THREE.Mesh(new THREE.TorusGeometry(r * 0.6, 0.035, 5, 12, Math.PI), mat('#6E4826')); handle.position.y = h * 0.97; g.add(handle);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 14), new THREE.MeshLambertMaterial({ color: '#4FB3E8', emissive: '#123A52' })); water.rotation.x = -Math.PI / 2; g.add(water);
    g.traverse((m) => { if (m.isMesh && m !== water) m.castShadow = true; }); g.userData = { r: r, h: h, water: water, cap: cap }; return g;
  }
  const SIDE = 34;   // from the middle of the road: beside it, where nobody walks
  function scene_() {
    const p = world && world.pails; if (!p) { for (const o of objs) o.visible = false; return; }
    p.caps.forEach((cap, i) => {
      let o = objs[i]; if (!o || o.userData.cap !== cap) { if (o) scene.remove(o); o = objs[i] = build(cap); scene.add(o); } o.visible = true;
      const D = o.userData, k = p.hold[i] / cap, u = p.who, v = u && !u.dead && away(p, i) ? unitVis(u) : null;
      D.water.visible = k > 0; D.water.position.y = D.h * (0.12 + 0.78 * k); D.water.scale.setScalar(D.r * (0.47 + 0.13 * k));
      if (v) { const dir = p.state === 'back' ? -1 : 1; o.position.set(wx(v.x) + dir * 0.35, p.state === 'work' ? 0.05 : 0.45, wz(v.y) + 0.95); o.rotation.z = p.state === 'work' && p.hold[i] ? -1.1 : 0; }
      else { const at = pailSpot(world, i); o.position.set(wx(at.x), 0, wz(LANE_Y - SIDE)); o.rotation.z = p.state === 'pour' && p.i === i ? (i ? 1 : -1) * 0.9 : 0; if (p.state === 'pour' && p.i === i) { o.position.x = wx(pailSpot(world, 1 - i).x) + (i ? 1 : -1) * D.r * 1.1; o.position.y = objs[1 - i] ? objs[1 - i].userData.h * 0.95 : 1; } }
    });
  }
  /* What each pail holds, above it, and where the volunteer is. */
  function marks(g) {
    const p = P(); if (!p) return; g.save(); g.textAlign = 'center'; g.font = '700 15px Alegreya Sans, sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(24,16,26,.85)'; g.fillStyle = '#EAF7FF';
    const text = (s, x, y, h) => { const q = project(x, y, h); if (!q.vis) return; g.strokeText(s, q.x, q.y); g.fillText(s, q.x, q.y); };
    p.caps.forEach((cap, i) => { const u = p.who, v = u && away(p, i) ? unitVis(u) : null, s = p.hold[i] + ' / ' + cap; if (v) text(s, v.x, v.y, 3.3); else text(s, pailSpot(world, i).x, LANE_Y - SIDE, 2.3); });
    if (p.who && !p.who.dead && !['out', 'work', 'back'].includes(p.state)) { const v = unitVis(p.who); text(tr('Volontaire'), v.x, v.y, 3.1); } g.restore();
  }
  return { init: init, sync: sync, scene: scene_, marks: marks, reset: function () { sig = ''; spilt = 0; trips = 0; } };
})();
