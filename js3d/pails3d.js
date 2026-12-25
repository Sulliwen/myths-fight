/* =====================================================================
 * Myths Fight 3D — pails3d.js
 * The two jars of the challenge of Hapy (docs/20): their three moves each in the line of the trial, top left, their models by the Sanctuary, at the river or on the
 * head of the volunteer, and the volunteer himself: the Conscript without his spear and shield. Rules: js/pails.js. The words of Hapy: js3d/trials-ui.js.
 * ===================================================================== */
const Pails3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), P = () => (MFUI.mode === 'play' && world.pails && modelsReady() && !Trials3D.waits() ? world.pails : null);
  let el = null, pails = [], sig = '', trips = 0;
  const JAR = 'M12 4h16l-2 6c6 3 9 8 9 14 0 7-6 12-15 12S5 31 5 24c0-6 3-11 9-14z', pic = `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="mftPail"><path d="${JAR}"/></clipPath></defs><path class="w" d="${JAR}"/><g clip-path="url(#mftPail)"><g><rect width="40" height="40"/></g></g><path d="${JAR}" fill="none" stroke="#5B3A22" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
  const act = (o, step) => order(Object.assign({ k: 'pail' }, o), (r) => { if (r.ok) Sound.quest(step); else if (r.why) refuse(tr(r.why)); });
  /* What can be done with a jar, in the order of its buttons. */
  const MOVES = [['fill', () => tr('Remplir')], ['empty', () => tr('Vider')], ['pour', () => tr('Verser')]];
  const refusal = (i, move) => (move === 'pour' ? pourRefusal(world, i) : sendRefusal(world, i, move === 'fill'));
  function init() {
    const arrow = (i) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${i ? 'M12 20V5M6 11l6-6 6 6' : 'M12 4v15M6 13l6 6 6-6'}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;   // towards the other jar
    const row = (i) => `<div class="mft-pail" role="group">${pic}<b></b>${MOVES.map(([m]) => `<button type="button" data-pail="${i}" data-move="${m}"><span></span>${m === 'pour' ? arrow(i) : ''}</button>`).join('')}</div>`;
    el = document.createElement('div'); el.className = 'mft-pails'; el.hidden = true; el.innerHTML = row(0) + row(1); pails = [...el.querySelectorAll('.mft-pail')];
    // A move that would change nothing is greyed, but a tap on it still says why.
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !P()) return; const i = +b.dataset.pail, m = b.dataset.move; act(m === 'pour' ? { pour: true, i: i } : { i: i, full: m === 'fill' }, m === 'pour' ? 'water' : 'give'); });
    Trials3D.goalBox().appendChild(el);
  }
  /* --- The right measure, before the victory screen: its jar, painted, rises from the Sanctuary to the middle of the screen, then its light and its words --- */
  const RISE = 0.8, FULL = 1.5, LAST = 4.4, PAINT = 'assets/ui/menus/jarre.webp';   // s: at the middle ; the light ; the victory screen
  let show = null, paint = null;   // show: { el, t, step } ; paint: loaded as soon as the challenge begins
  function reveal(p) {
    const i = p.hold.indexOf(p.want), at = project(pailSpot(world, i).x, LANE_Y - SIDE, 0.6), el = document.createElement('div'); el.className = 'mft mft-measure'; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="mft-veil"></div><figure style="--x:${Math.round(at.x - window.innerWidth / 2)}px;--y:${Math.round(at.y - window.innerHeight / 2)}px"><i></i><img src="${PAINT}" alt="" draggable="false"></figure><p>${esc(fill(tr('Exactement {0} mesures'), p.want))}</p>`;
    document.body.appendChild(el); show = { el: el, t: 0, step: 0 }; el.addEventListener('click', () => { if (show && show.step > 1) show.t = LAST; }); void el.offsetWidth; el.classList.add('is-in'); Sound.quest('give');
  }
  function hide() { if (show) show.el.remove(); show = null; }
  /* At each image once the game is over. True while the measure is shown: the victory screen waits. A tap goes on, once it has been seen. */
  function finale(dt) {
    const p = world.pails; if (!p || p.shown || world.winner !== p.side || p.hold.indexOf(p.want) < 0) return false;
    if (!show) reveal(p); show.t += Math.min(dt, 0.1);
    if (show.step < 1 && show.t >= RISE) { show.step = 1; Sound.quest('water'); }
    if (show.step < 2 && show.t >= FULL) { show.step = 2; show.el.classList.add('is-full'); Sound.quest('open'); }
    if (show.t < LAST) return true;
    p.shown = true; hide(); return false;
  }
  const away = (p, i) => p.i === i && (p.state === 'out' || p.state === 'work' || p.state === 'back');
  function sync() {   // every frame, after the line of the trial
    const p = P(); if (el.hidden === !!p) el.hidden = !p; if (show) show.el.hidden = !p; if (!p) return; if (!paint) { paint = new Image(); paint.src = PAINT; }
    if (p.trips > trips) { trips = p.trips; Sound.quest('water'); }
    const s = [p.state, p.i, p.hold.join(), MFI18N.getLang()].join('|'); if (s === sig) return; sig = s;
    const now = p.state === 'home' ? '' : p.state === 'pour' ? 'pour' : p.full ? 'fill' : 'empty';   // what he is doing
    pails.forEach((row, i) => {
      const n = p.hold[i], cap = p.caps[i]; row.children[1].textContent = n + ' / ' + cap; row.classList.toggle('is-away', away(p, i)); row.setAttribute('aria-label', fill(tr('Jarre de {0}, contenant {1}'), cap, n));
      row.querySelector('g g').setAttribute('transform', 'translate(0 ' + (36 - 31 * n / cap).toFixed(1) + ')');
      row.querySelectorAll('button').forEach((b, k) => {
        const [m, word] = MOVES[k], on = now === m && p.i === i; b.firstChild.textContent = word(); b.classList.toggle('is-on', on); b.setAttribute('aria-disabled', String(!!refusal(i, m)));
        if (m === 'pour') { const t = fill(tr('Verser la jarre de {0} dans celle de {1}'), cap, p.caps[1 - i]); b.setAttribute('aria-label', t); b.title = t; }
      });
    });
  }

  /* --- Models: a jar of Nile clay, a dark band at the shoulder, two small handles, and the water in its mouth --- */
  let objs = [];
  const size = (cap) => 0.34 + cap * 0.032, TALL = 2.15;   // radius of the belly ; height, in radii
  const SHAPE = [[0, 0], [0.42, 0.02], [0.8, 0.34], [1, 0.86], [0.94, 1.24], [0.62, 1.62], [0.46, 1.8], [0.5, 2.02], [0.62, 2.15], [0.52, 2.13], [0.4, 1.84]];
  function build(cap) {
    const g = new THREE.Group(), r = size(cap), clay = new THREE.MeshLambertMaterial({ color: '#C4743F', side: THREE.DoubleSide });
    g.add(new THREE.Mesh(new THREE.LatheGeometry(SHAPE.map(([x, y]) => new THREE.Vector2(x * r, y * r)), 18), clay));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.95, r * 0.24, 18, 1, true), mat('#5A2E1C')); band.position.y = r * 1.38; g.add(band);
    for (const k of [-1, 1]) { const ear = new THREE.Mesh(new THREE.TorusGeometry(r * 0.24, r * 0.07, 6, 10), mat('#A65C30')); ear.position.set(0, r * 1.62, k * r * 0.68); ear.rotation.y = Math.PI / 2; g.add(ear); }
    const water = new THREE.Mesh(new THREE.CircleGeometry(r * 0.5, 14), new THREE.MeshLambertMaterial({ color: '#4FB3E8', emissive: '#123A52' })); water.rotation.x = -Math.PI / 2; g.add(water);
    g.traverse((m) => { if (m.isMesh && m !== water) m.castShadow = true; }); g.userData = { r: r, h: r * TALL, water: water, cap: cap }; return g;
  }
  /* --- The volunteer: the model of the Conscript, spear and shield hidden, whose arms follow the jar instead of his weapons --- */
  let body = null;   // { o: his model on screen, arms, head }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), R = new THREE.Quaternion();
  function dress(u) {
    const o = U3.get(u.id); if (!o || !o.animated) return null; if (body && body.o === o) return body;
    o.model.traverse((m) => { if (m.isMesh && /SoldatProps/.test(m.name || '') || (m.isMesh && m.parent && /SoldatProps/.test(m.parent.name || ''))) m.visible = false; });
    const arm = (s) => ['UpperArm', 'Forearm', 'Hand'].map((n) => findBone(o.model, n + s)); body = { o: o, l: arm('L'), r: arm('R'), head: findBone(o.model, 'Head') };
    if (!body.head || body.l.concat(body.r).some((b) => !b)) body = Object.assign(body, { l: null }); return body;
  }
  /* Turns a bone (its length is its own Y) towards a direction of the scene. */
  function aim(bone, dir) {
    bone.getWorldQuaternion(Q); C.copy(Y).applyQuaternion(Q); R.setFromUnitVectors(C, dir).multiply(Q);
    bone.parent.getWorldQuaternion(Q).invert(); bone.quaternion.copy(Q.multiply(R)); bone.updateMatrixWorld(true);
  }
  /* Two bones and a target: the elbow bends towards `pole`. */
  function reach(arm, x, y, z, pole) {
    const S = arm[0].getWorldPosition(new THREE.Vector3()), E = arm[1].getWorldPosition(new THREE.Vector3()), H = arm[2].getWorldPosition(new THREE.Vector3()), a = S.distanceTo(E), b = E.distanceTo(H);
    const to = A.set(x, y, z).sub(S), d = Math.min(to.length(), (a + b) * 0.995), n = to.normalize().clone(), k = (a * a - b * b + d * d) / (2 * d), side = B.copy(pole).addScaledVector(n, -pole.dot(n)).normalize();
    const elbow = S.clone().addScaledVector(n, k).addScaledVector(side, Math.sqrt(Math.max(0, a * a - k * k))), hand = S.clone().addScaledVector(n, d);
    aim(arm[0], elbow.clone().sub(S).normalize()); const f = hand.sub(arm[1].getWorldPosition(new THREE.Vector3())).normalize(); aim(arm[1], f); aim(arm[2], f);
  }
  const F = new THREE.Vector3(1, 0, 0), L = new THREE.Vector3(0, 0, -1), OUT = new THREE.Vector3();   // where he faces, and his left
  const from = (v, f, l, y) => new THREE.Vector3(v.x + F.x * f + L.x * l, v.y + y, v.z + F.z * f + L.z * l);
  function hang(arm, side, swing) { const t = from(arm[0].getWorldPosition(A), swing, side * 0.5, -5); reach(arm, t.x, t.y, t.z, OUT.copy(L).multiplyScalar(side * 0.4).sub(F)); }
  /* After the animations of the frame. `jar`: the one he holds, or null ; `up`: on his head. */
  function pose(m, jar, up) {
    const act = m.o.activeAction, walk = m.o.current === 'walk' && act ? Math.sin(act.time / (act._dur || 1) * 2 * Math.PI) : 0, D = jar && jar.userData;
    if (up) { const t = from(jar.position, D.r * 0.25, -D.r * 0.9, D.r * 0.75); reach(m.r, t.x, t.y, t.z, OUT.copy(L).negate()); hang(m.l, 1, walk * 1.6); }
    else if (jar) for (const [arm, s] of [[m.l, 1], [m.r, -1]]) { const t = from(jar.position, D.r * 0.5, s * D.r * 0.95, 0.05); reach(arm, t.x, t.y, t.z, OUT.copy(L).multiplyScalar(s).addScaledVector(F, -0.4)); }
    else { hang(m.l, 1, walk * 1.6); hang(m.r, -1, -walk * 1.6); }
  }
  const HEAD = 0.35;   // from the bone of the head to its top
  const SIDE = 34;   // from the middle of the road: beside it, where nobody walks
  function scene_() {
    const p = world && world.pails; if (!p) { for (const o of objs) o.visible = false; body = null; return; }
    const u = p.who, m = u && !u.dead ? dress(u) : null, up = p.state === 'out' || p.state === 'back';
    if (m) { const y = m.o.model.rotation.y - m.o.faceOffset; F.set(Math.sin(y), 0, Math.cos(y)); L.set(F.z, 0, -F.x); m.o.model.updateWorldMatrix(true, true); }
    p.caps.forEach((cap, i) => {
      let o = objs[i]; if (!o || o.userData.cap !== cap) { if (o) scene.remove(o); o = objs[i] = build(cap); scene.add(o); } o.visible = true;
      const D = o.userData, k = p.hold[i] / cap; D.water.visible = k > 0; D.water.position.y = D.r * (1.72 + 0.36 * k); o.rotation.set(0, 0, 0);
      if (m && m.l && away(p, i)) {
        if (p.state === 'work') { o.position.copy(from(m.o.group.position, 0.5, 0, 0.75)); o.rotation.z = p.full ? -1.1 : -1.9; }   // held out over the water: tipped over to empty it, laid down to fill it
        else { m.head.getWorldPosition(A); B.copy(Y).applyQuaternion(m.head.getWorldQuaternion(Q)); o.position.copy(A).addScaledVector(B, HEAD); }
      } else {
        const at = pailSpot(world, i); o.position.set(wx(at.x), 0, wz(LANE_Y - SIDE));
        if (p.state === 'pour' && p.i === i) { o.rotation.z = (i ? 1 : -1) * 1.9; o.position.x = wx(pailSpot(world, 1 - i).x) + (i ? 1 : -1) * D.r * 1.9; o.position.y = size(p.caps[1 - i]) * TALL + D.r * 1.5; }
      }
    });
    if (m && m.l) pose(m, up || p.state === 'work' ? objs[p.i] : null, up);
  }
  /* What each jar holds, above it, and where the volunteer is. */
  function marks(g) {
    const p = P(); if (!p) return; g.save(); g.textAlign = 'center'; g.font = '700 15px Alegreya Sans, sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(24,16,26,.85)'; g.fillStyle = '#EAF7FF';
    const text = (s, x, y, h) => { const q = project(x, y, h); if (!q.vis) return; g.strokeText(s, q.x, q.y); g.fillText(s, q.x, q.y); };
    p.caps.forEach((cap, i) => { const u = p.who, v = !u.dead && away(p, i) ? unitVis(u) : null, s = p.hold[i] + ' / ' + cap; if (v) text(s, v.x, v.y, p.state === 'work' ? 3.1 : 4.3); else text(s, pailSpot(world, i).x, LANE_Y - SIDE, 1.9); });
    if (!p.who.dead && !['out', 'work', 'back'].includes(p.state)) { const v = unitVis(p.who); text(tr('Volontaire'), v.x, v.y, 3.1); } g.restore();
  }
  return { init: init, sync: sync, finale: finale, scene: scene_, marks: marks, reset: function () { sig = ''; trips = 0; body = null; hide(); } };
})();
