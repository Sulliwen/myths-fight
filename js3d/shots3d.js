/* =====================================================================
 * Myths Fight 3D — shots3d.js
 * The shots that are not an object: venom that is spat, a dart of sunlight, a gaze, a breath, a chord, the arrow of light (docs/04 « Contrat du projectile », docs/07) ;
 * the arrows of each people (arrow) ; what falls from the sky for three skills (sky).
 * Each one is a TUBE laid on its path, between a tail and a head ; it leaves the mouth, the beak or the eyes and shrinks into its target.
 * Read-only on the simulation: world.projectiles. Called by render3d.js (buildProjectile, updateProjectile, syncScene, updateProjFX).
 * ===================================================================== */
const Shots3D = (() => {
  const SEG = 22, SIDES = 9, END = 0.13;   // rings and sides of a tube ; seconds a shot takes to sink into its target
  /* len: part of the path it covers (1 = it stays tied to the eyes) ; arc: how high it curves ; r: radius ; the colour itself is pr.c (projColor, js/data.js).
   * core: colour of the heart, drawn inside a veil of the main colour ; wet: shiny matter instead of light ; drops: what falls behind ; lick: how much its edge flickers ; disc: the sun at its head ;
   * mid: a second colour between the veil and the heart ; string: it vibrates like a plucked string, one turn per number ; smoke: its drops rise ; arrow: an arrow flies at its head. */
  const LOOK = {
    spit: {
      mortel:       { len: 0.36, arc: 0.45, r: 0.125, wet: '#4a3000', drops: 4 },
      mythique:     { len: 0.4,  arc: 0.45, r: 0.15,  wet: '#1c2c06', drops: 5 },
      mythologique: { len: 0.5,  arc: 0.35, r: 0.16,  core: '#fff0a8', drops: 5, lick: 0.4 },                 // « he who is in his flame »
      legendaire:   { len: 0.5,  arc: 0.3, r: 0.21,   wet: '#1c0634', drops: 7 },
    },
    sunlance: {
      mortel:       { len: 0.3,  arc: 0, r: 0.1, core: '#fffbe0' },
      mythique:     { len: 0.4,  arc: 0, r: 0.15,  core: '#fff3b0', lick: 0.35 },
      mythologique: { len: 0.42, arc: 0, r: 0.13,  core: '#fff6c0', edge: '#1f8f6a' },                         // gold and green stone
      legendaire:   { len: 0.5,  arc: 0, r: 0.15,  core: '#ffe9a0', disc: '#e2391b' },
    },
    venom: {   // Naga, then Takshaka, who throws it from his fingers
      mythique:     { len: 0.4,  arc: 0.4, r: 0.14, wet: '#23380a', drops: 5 },
      mythologique: { len: 0.45, arc: 0.4, r: 0.17, wet: '#12300c', drops: 6 },
    },
    breath: { legendaire: { len: 0.62, arc: 0, r: 0.24, mid: '#ff6a22', core: '#ffe08a', drops: 7, lick: 0.5, smoke: '#57505f' } },   // Vasuki: black smoke mixed with flames
    note: { legendaire: { len: 0.6, arc: 0, r: 0.035, core: '#fffbe8', string: [3, 4, 5] } },   // Vishvavasu: three strings
    'trait-arrow': { legendaire: { len: 0.6, arc: 0, r: 0.13, core: '#fff6d8', arrow: true } },
    gaze: {
      mythique:     { len: 1, arc: 0, r: 0.02,  core: '#f2fff2' },
      mythologique: { len: 1, arc: 0, r: 0.026, core: '#f2fff2' },
      legendaire:   { len: 1, arc: 0, r: 0.03,  core: '#fff6cf' },
    },
  };
  const makes = (kind) => !!LOOK[kind], clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
  const mats = {}, material = (k, make) => mats[k] || (mats[k] = make());
  const light = (c, o) => material('l' + c + o, () => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o === 1, side: o < 1 ? THREE.BackSide : THREE.FrontSide }));   // a veil shows its far side only: the heart stays clear
  const wet = (c, deep) => material('w' + c, () => new THREE.MeshPhongMaterial({ color: c, emissive: deep, specular: '#ffffff', shininess: 70 }));
  const smoke = (c) => material('s' + c, () => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.42, depthWrite: false }));
  const ball = () => sharedG('shotBall', () => new THREE.IcosahedronGeometry(1, 2)), chip = () => sharedG('shotChip', () => new THREE.TetrahedronGeometry(1, 0)), halo = () => sharedG('shotHalo', () => new THREE.TorusGeometry(1, 0.13, 6, 28));
  const ray = () => sharedG('shotRay', () => new THREE.ConeGeometry(0.07, 1, 5).translate(0, 0.5, 0));

  /* --- tubes: their geometry is rewritten at each frame, and goes back to the shelf afterwards --- */
  const shelf = [], P = new THREE.Vector3(), Q = new THREE.Vector3(), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), HEAD = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1);
  function tube(m) {
    let mesh = shelf.pop();
    if (!mesh) {
      const g = new THREE.BufferGeometry(), I = [], n = SEG + 1;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * SIDES * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * SIDES * 3), 3));
      for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDES; k++) { const a = i * SIDES + k, b = i * SIDES + (k + 1) % SIDES; I.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
      g.setIndex(I); mesh = new THREE.Mesh(g); mesh.frustumCulled = false;
    }
    mesh.material = m; mesh.renderOrder = 0; return mesh;
  }
  /* The path of a shot: from (its origin) to `to`, straight or curved ; `side` moves the origin aside, for the second eye. */
  function at(o, s, side, out) {
    const F = o.from, G = o.to; out.set(F.x + (G.x - F.x) * s, F.y + (G.y - F.y) * s + o.look.arc * 4 * s * (1 - s), F.z + (G.z - F.z) * s);
    if (o.look.string) { const e = Math.sin(Math.PI * clamp01((s - o.tail) / (o.head - o.tail + 1e-3))) * 0.34 * (1 - (o.sunk || 0)), w = Math.sin(s * Math.PI * 2 * o.look.string[side + 1] - o.t * (17 + side * 3)); out.y += e * w * (side ? 0.8 : 1); out.x += o.across.x * e * w * side; out.z += o.across.z * e * w * side; }
    else if (side) { out.x += o.across.x * side * (1 - s); out.z += o.across.z * side * (1 - s); } return out;
  }
  /* Lays a tube from s = a to s = b. fat: radius ; grow: thin tail and round head, or even (a gaze). */
  function lay(mesh, o, a, b, fat, side) {
    const p = mesh.geometry.attributes.position.array, nn = mesh.geometry.attributes.normal.array, L = o.look, even = L.len === 1; let w = 0;
    at(o, a, side, P); at(o, b, side, Q); T.subVectors(Q, P); const span = T.length() || 1e-3, reach = o.from.distanceTo(o.to);
    for (let i = 0; i <= SEG; i++) {
      const u = 1 - Math.pow(1 - i / SEG, 1.7), s = a + (b - a) * u; at(o, s, side, P); at(o, Math.min(1, s + 0.02), side, Q); if (s > 0.98) { Q.copy(P); at(o, s - 0.02, side, P); T.subVectors(Q, P); P.copy(Q); } else T.subVectors(Q, P);
      T.normalize(); A.crossVectors(T, UP).normalize(); B.crossVectors(A, T);
      const cap = Math.min(0.5, fat / span), nose = L.wet ? cap : Math.min(0.6, cap * 2.6), tip = Math.sqrt(Math.max(0, 1 - Math.pow(clamp01((u - 1 + nose) / nose), 2)));   // round head for a liquid, longer for light
      let r = even ? fat * (1 + 0.45 * Math.sin(s * reach * 5 - o.t * 26)) * Math.min(1, (1 - u) * 6 + 0.25) : fat * (L.wet ? 0.16 + 0.84 * Math.pow(u, 5) : Math.pow(u, 1.3)) * tip;
      if (i === 0 || i === SEG) r = 0.001;
      if (L.lick) r *= 1 + L.lick * Math.sin(u * 13 - o.t * 38 + o.seed) * (1 - u); else if (L.wet) r *= 1 + 0.55 * Math.sin(u * 19 + o.seed - o.t * 22) * (1 - u);
      for (let k = 0; k < SIDES; k++) { const g = k / SIDES * Math.PI * 2, c = Math.cos(g), d = Math.sin(g), x = A.x * c + B.x * d, y = A.y * c + B.y * d, z = A.z * c + B.z * d; nn[w] = x; p[w++] = P.x + x * r - HEAD.x; nn[w] = y; p[w++] = P.y + y * r - HEAD.y; nn[w] = z; p[w++] = P.z + z * r - HEAD.z; }
    }
    mesh.geometry.attributes.position.needsUpdate = mesh.geometry.attributes.normal.needsUpdate = true; mesh.visible = span > 0.01;
  }

    function build(pr, from) {
    const L = rankContent(LOOK[pr.kind], pr.src ? pr.src.rankNum || pr.src.rank : 1) || Object.values(LOOK[pr.kind])[0], g = new THREE.Group(), o = { shot: true, kind: pr.kind, color: pr.c, look: L, group: g, lastPos: g.position, from: from.clone(), to: new THREE.Vector3(), across: new THREE.Vector3(), tubes: [], drops: [], t: 0, seed: (pr.id * 2.399) % 6.28, srcId: pr.srcId, head: 0, tail: 0 };
    if (L.string) o.across.set(-(wz(pr.ty) - from.z), 0, wx(pr.tx) - from.x).normalize();
    const add = (m, k, side, order) => { const mesh = tube(m); mesh.renderOrder = order; g.add(mesh); o.tubes.push([mesh, k, side]); };
    const eyes = L.string ? [-1, 0, 1] : pr.kind === 'gaze' ? [-1, 1] : [0];
    for (const e of eyes) if (L.wet) add(wet(pr.c, L.wet), 1, e, 0); else { add(light(L.edge || pr.c, 0.5), L.string ? 3 : 2, e, 3); if (L.edge || L.mid) add(light(L.mid || pr.c, 0.9), 1.35, e, 4); add(light(L.core, 1), 0.75, e, 5); }
    for (let i = 0; i < (L.drops || 0); i++) { const m = new THREE.Mesh(ball(), L.wet ? wet(pr.c, L.wet) : L.smoke ? smoke(L.smoke) : light(i % 2 ? pr.c : L.core, 1)); g.add(m); o.drops.push(m); }
    if (L.disc) { const s = new THREE.Mesh(ball(), light(L.disc, 1)), r = new THREE.Mesh(halo(), light('#ffd05a', 1)); s.scale.setScalar(0.2); r.scale.setScalar(0.255); r.renderOrder = s.renderOrder = 6; g.add(s, r); o.disc = [s, r]; }
    if (L.arrow) { o.arrow = arrow({ shaft: '#fff1c2', head: '#fffdf2', vane: '#ffcf5a', glow: true }); g.add(o.arrow); }
    if (pr.kind === 'gaze') for (const e of eyes) { const m = new THREE.Mesh(ball(), light(L.core, 1)); g.add(m); o.drops.push(m); }
    return o;
  }
  /* The eyes move with the head: read again at each frame, as long as she lives. */
  function eyes(o) {
    const su = U3.get(o.srcId); if (!su || !su.launchBone) return; const k = su.modelScale || 1.5;
    su.launchBone.updateWorldMatrix(true, false); su.launchBone.getWorldPosition(o.from); T.subVectors(o.to, o.from).setY(0).normalize();
    o.from.x += T.x * 0.1 * k; o.from.z += T.z * 0.1 * k; o.from.y += 0.09 * k; o.across.set(-T.z, 0, T.x).multiplyScalar(0.045 * k);
  }
  function draw(o) {
    const L = o.look, a = o.tail, b = o.head; at(o, b, 0, HEAD); o.group.position.copy(HEAD);
    for (const [m, k, side] of o.tubes) lay(m, o, a, b, L.r * k, side);
    if (o.kind === 'gaze') o.drops.forEach((m, i) => { at(o, a, i ? 1 : -1, P); m.position.subVectors(P, HEAD); m.scale.setScalar(L.r * 1.7 * (1 - a)); });
    else o.drops.forEach((m, i) => {   // they fall behind, out of the thread
      const n = o.drops.length, s = b - (b - a) * (0.35 + 0.95 * i / n), v = Math.sin(o.seed + i * 2.1), r = L.r * (0.55 - 0.3 * i / n); m.visible = s > 0.02 && s < 1; at(o, Math.max(0, s), 0, P);
      m.position.set(P.x - HEAD.x + v * 0.06, P.y - HEAD.y + (L.wet ? -0.09 - 0.16 * i / n : L.smoke ? 0.12 + 0.55 * i / n : 0.05 + 0.1 * i / n) + Math.cos(o.seed * 3 + i) * 0.05, P.z - HEAD.z + Math.cos(o.seed + i * 1.7) * 0.1); m.scale.setScalar(L.smoke ? L.r * (0.55 + 0.6 * i / n) * (1 - (o.sunk || 0)) + 0.001 : r);
    });
    if (o.arrow) { at(o, Math.max(0, b - 0.05), 0, P); at(o, Math.min(1, b + 0.05), 0, Q); T.subVectors(Q, P).normalize(); o.arrow.quaternion.setFromUnitVectors(AHEAD, T); o.arrow.position.copy(T).multiplyScalar(-0.35); o.arrow.scale.setScalar(1.25 * (1 - (o.sunk || 0)) + 0.001); }
    if (o.disc) { const k = 1 - o.sunk; o.disc[0].scale.setScalar(0.2 * k + 0.001); o.disc[1].scale.setScalar(0.255 * k + 0.001); o.disc[1].quaternion.copy(camera.quaternion); }
  }
  function fly(o, pr, dt) {
    const p = clamp01(Math.hypot(pr.x - pr.x0, pr.y - pr.y0) / (Math.hypot(pr.tx - pr.x0, pr.ty - pr.y0) || 1));
    o.to.set(wx(pr.tx), PROJ_LAUNCH_Y, wz(pr.ty + (pr.target ? SHOT_AIM : 0))); o.t += dt || 0; o.sunk = 0;
    if (o.kind === 'gaze') eyes(o);
    o.head = p; o.tail = Math.max(0, p - o.look.len); draw(o);
  }

  /* --- the end of a shot: it sinks into its target, and something flies off --- */
  const list = () => PFX.shots || (PFX.shots = []);
  function free(o) { scene.remove(o.group); for (const [m] of o.tubes) { o.group.remove(m); shelf.push(m); } }
  function land(o) {
    o.head = 1; o.end = 0; o.tail0 = o.tail; scene.add(o.group); list().push(o);
    const { x, y, z } = o.to, L = o.look, bit = (geo, m, size, sp, up, life, extra) => { const e = new THREE.Mesh(geo, m), a = fxr() * 6.28; e.position.set(x, y, z); e.scale.setScalar(size); e.rotation.set(fxr() * 6, fxr() * 6, 0); scene.add(e); list().push(Object.assign({ bit: e, size: size, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up, t: 0, life: life }, extra)); };
    if (o.kind === 'gaze') { for (let i = 0; i < 6; i++) bit(chip(), mat(i % 2 ? '#9a9c9e' : '#c3c5c2'), rr(fxr, 0.06, 0.12), rr(fxr, 0.8, 2.2), rr(fxr, 1.2, 3.2), rr(fxr, 0.35, 0.55)); return; }
    if (o.kind === 'spit' || o.kind === 'venom') { const m = L.wet ? wet(o.color, L.wet) : light(o.color, 1); for (let i = 0; i < 7; i++) bit(ball(), m, L.r * rr(fxr, 0.35, 0.75), rr(fxr, 0.7, 2.4), rr(fxr, 1, 3.4), rr(fxr, 0.3, 0.5)); return; }
    if (o.kind === 'breath') { for (let i = 0; i < 6; i++) bit(ball(), i % 2 ? light('#ff8a2e', 1) : smoke(L.smoke), rr(fxr, 0.1, 0.22), rr(fxr, 0.5, 1.6), rr(fxr, 2, 4), rr(fxr, 0.35, 0.6)); return; }
    if (L.string) { for (let i = 0; i < 2; i++) { const e = new THREE.Mesh(halo(), light(i ? L.core : o.color, 1)); e.position.set(x, y, z); e.quaternion.copy(camera.quaternion); scene.add(e); list().push({ wave: e, wide: 0.55 + i * 0.4, t: -0.06 * i, life: 0.34 }); } return; }
    const n = L.disc || L.arrow ? 10 : 7, turn = fxr() * 3;   // a sun: rays around the point, facing the camera
    for (let i = 0; i < n; i++) { const e = new THREE.Mesh(ray(), light(i % 2 ? L.core : o.color, 1)); e.position.set(x, y, z); e.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(T.set(0, 0, 1), turn + i / n * 6.283)); scene.add(e); list().push({ ray: e, long: (L.disc || L.arrow ? 1.15 : 0.5 + L.r * 2.4) * (i % 2 ? 0.7 : 1), t: 0, life: 0.24 }); }
  }
  function tick(dt) {
    const l = PFX.shots; if (!l) return;
    for (let i = l.length - 1; i >= 0; i--) {
      const e = l[i];
      if (e.shot) { e.end += dt; e.t += dt; e.sunk = clamp01(e.end / END); if (e.sunk >= 1) { free(e); l.splice(i, 1); continue; } e.tail = e.tail0 + (1 - e.tail0) * e.sunk; draw(e); continue; }
      if (e.sky) { if (!fall(e, dt)) l.splice(i, 1); continue; }
      e.t += dt; const m = e.bit || e.ray || e.wave, k = Math.max(0, e.t / e.life); if (k >= 1) { scene.remove(m); l.splice(i, 1); continue; }
      if (e.wave) { m.scale.set(e.wide * (0.15 + 0.85 * Math.sqrt(k)), e.wide * (0.15 + 0.85 * Math.sqrt(k)), 0.6 * (1 - k) + 0.01); m.visible = e.t > 0; continue; }
      if (e.ray) { const s = Math.sin(Math.PI * Math.sqrt(k)); m.scale.set(1.2 * (1 - k) + 0.1, e.long * s + 0.01, 1); continue; }
      e.vy -= 12 * dt; m.position.x += e.vx * dt; m.position.z += e.vz * dt; m.position.y = Math.max(0.05, m.position.y + e.vy * dt); m.rotation.x += 9 * dt; m.scale.setScalar(e.size * (1 - k * k));
    }
  }

  /* --- arrows: a wooden shaft, a leaf-shaped head, three vanes and a nock, in the colours of who shoots ---
   * One line per lineage, by tier. shaft, head, vane: colours ; band: a ring of colour behind the head ; big: size ; ribbon: a thin scarf of wind behind it ; star: a light at the tip. */
  const ARROWS = {
    oly_chasseur: { mortel: { shaft: '#9a7444', head: '#c98f4a', vane: '#f1ead8' }, mythique: { shaft: '#6b4a2c', head: '#e6dcc4', vane: '#5a3b25', band: '#c8372a', big: 1.12 },
      mythologique: { shaft: '#e9dcc0', head: '#f2c14e', vane: '#c8372a', band: '#f2c14e', big: 1.08, ribbon: '#fff3d0' }, legendaire: { shaft: '#dfe8f6', head: '#ffffff', vane: '#7f9fe0', band: '#f2c14e', big: 1.2, star: '#cfe0ff' } },
    oly_gorgone: { mortel: { shaft: '#6b4a2c', head: '#c98f4a', vane: '#3f7a4e', band: '#3f7a4e' } },
    sva_naga: { mortel: { shaft: '#8a5a2c', head: '#c8703a', vane: '#5f9a3c', band: '#e0a030' } },
    sva_gandharva: { mortel: { shaft: '#a03a2a', head: '#d9b25a', vane: '#2f8f9a', band: '#d9b25a' }, mythique: { shaft: '#c9a15a', head: '#f0dca0', vane: '#2f8f9a', band: '#7a3f9a', big: 1.08, ribbon: '#bfe6ea' },
      mythologique: { shaft: '#e0b04a', head: '#fff0b8', vane: '#1f6fb0', band: '#c8372a', big: 1.16, ribbon: '#ffe08a' } },
  };
  const PLAIN = { shaft: '#8a6a3c', head: '#d8c690', vane: '#f1ead8' }, ANG = Math.PI * 2 / 3;
  const parts = {
    shaft: () => new THREE.CylinderGeometry(0.042, 0.042, 1.4, 7).rotateX(Math.PI / 2),
    head: () => new THREE.ConeGeometry(0.13, 0.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.5).rotateX(Math.PI / 2).translate(0, 0, 0.88),
    band: () => new THREE.CylinderGeometry(0.058, 0.058, 0.12, 7).rotateX(Math.PI / 2).translate(0, 0, 0.6),
    vane: () => { const s = new THREE.Shape(); s.moveTo(-0.72, 0.03); s.lineTo(-0.66, 0.19); s.lineTo(-0.42, 0.17); s.lineTo(-0.26, 0.03); return new THREE.ShapeGeometry(s).rotateY(-Math.PI / 2); },   // stands on the shaft, along +Z
  };
  const part = (k) => sharedG('arrow-' + k, parts[k]), cloth = (c) => material('c' + c, () => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
  function arrow(A) {
    const g = new THREE.Group(), m = A.glow ? (c) => light(c, 1) : cloth, put = (k, c, turn) => { const e = new THREE.Mesh(part(k), m(c)); if (turn) e.rotation.z = turn; g.add(e); };
    put('shaft', A.shaft); put('head', A.head); if (A.band) put('band', A.band); for (let i = 0; i < 3; i++) put('vane', A.vane, i * ANG + 0.001);
    if (A.ribbon) for (let i = 0; i < 2; i++) { const e = new THREE.Mesh(sharedG('arrow-wind', () => new THREE.ConeGeometry(0.03, 1.5, 4).rotateX(-Math.PI / 2).translate(0, 0, -1.4)), light(A.ribbon, 0.6)); e.rotation.set(0.05 * (i ? 1 : -1), 0.07 * (i ? -1 : 1), 0); e.position.set(0.07 * (i ? 1 : -1), 0.05 * (i ? 1 : -1), 0); g.add(e); }
    if (A.star) { const s = new THREE.Mesh(sharedG('arrow-star', () => new THREE.OctahedronGeometry(0.16, 0).scale(1, 1, 1.7)), light(A.star, 1)); s.position.z = 1.02; const t = new THREE.Mesh(sharedG('arrow-wind', () => new THREE.ConeGeometry(0.03, 1.5, 4).rotateX(-Math.PI / 2).translate(0, 0, -1.4)), light(A.star, 0.6)); t.scale.set(2, 2, 1); g.add(s, t); }
    g.scale.setScalar(A.big || 1); const out = new THREE.Group(); out.add(g); return out;
  }
  const arrowOf = (u) => arrow((u && u.creatureId && rankContent(ARROWS[u.creatureId], u.rankNum || u.rank)) || PLAIN);

  /* --- three skills strike from afar (docs/24, world.skillFx 'bolt'): each people calls its own sky --- */
  const SKY = { khe_bia: 'star', khe_aigle: 'sun', sva_elephant: 'storm' }, LIFE = { star: 0.5, sun: 0.45, storm: 0.3 }, seen = new WeakSet();
  function sky(world) {
    for (const f of world.skillFx || []) {
      if (f.k !== 'bolt' || seen.has(f)) continue; seen.add(f);
      const u = world.units.find((e) => e.id === f.id), e = world.units.find((x) => x.id === f.to), k = u && SKY[u.creatureId]; if (!k || !e || Fog3D.hides(e)) continue;
      T.set(camera.position.x - wx(e.x), 0, camera.position.z - wz(e.y)).normalize();   // a step towards the camera: in front of the target, never behind it
      const g = new THREE.Group(), x = wx(e.x) + T.x * 0.75, z = wz(e.y) + T.z * 0.75, d = u.side === 'left' ? -1 : 1, o = { sky: k, group: g, t: 0, life: LIFE[k], x, z, d }; g.position.set(x, 0, z);
      if (k === 'star') {   // the star comes down with its tail: the blow is given at once, so the fall is short
        o.star = new THREE.Mesh(sharedG('sky-star', () => new THREE.OctahedronGeometry(0.34, 0)), light('#eaf2ff', 1)); o.tail = new THREE.Mesh(sharedG('sky-tail', () => new THREE.ConeGeometry(0.2, 6.5, 7).translate(0, 3.25, 0)), light('#8fb4ff', 0.75)); g.add(o.star, o.tail);
      } else if (k === 'sun') {   // a shaft of light, straight from noon
        o.rays = [[0.42, '#ffb52e', 0.45], [0.2, '#fff3c0', 0.9]].map(([r, c, a]) => { const m = new THREE.Mesh(sharedG('sky-ray', () => new THREE.CylinderGeometry(0.55, 1, 1, 14, 1, true).translate(0, 0.5, 0)), light(c, a)); m.userData.r = r; g.add(m); return m; });
      } else {   // lightning: broken segments down to the target, one branch
        const pts = [new THREE.Vector3(d * 0.6, 8, 0)]; for (let i = 1; i < 7; i++) pts.push(new THREE.Vector3(d * 0.6 * (1 - i / 7) + rr(fxr, -0.5, 0.5), 8 - i, rr(fxr, -0.4, 0.4))); pts.push(new THREE.Vector3(0, 0.6, 0));
        const seg = (a, b, r) => { T.subVectors(b, a); const len = T.length(); for (const [w, c, op] of [[r * 2.4, '#7fb6ff', 0.5], [r, '#f4faff', 1]]) { const m = new THREE.Mesh(sharedG('sky-bolt', () => new THREE.CylinderGeometry(1, 1, 1, 6)), light(c, op)); m.scale.set(w, len, w); m.quaternion.setFromUnitVectors(UP, T.clone().normalize()); m.position.copy(a).add(b).multiplyScalar(0.5); g.add(m); } };
        for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i], 0.05); seg(pts[3], pts[3].clone().add(A.set(d * -0.9, -1.1, 0.4)), 0.026);
      }
      fall(o, 0); scene.add(g); list().push(o);
    }
  }
  function fall(o, dt) {
    o.t += dt; const k = o.t / o.life; if (k >= 1) { scene.remove(o.group); return false; }
    if (o.sky === 'star') { const p = clamp01(o.t / 0.09), h = 5 * (1 - p), q = p < 1 ? 1 : 1 - (k - 0.09 / o.life) / (1 - 0.09 / o.life); o.star.position.set(o.d * h * 0.35, 0.8 + h, 0); o.star.rotation.y += dt * 14; o.star.scale.setScalar(q * 1.1 + 0.01); o.tail.position.copy(o.star.position); o.tail.rotation.z = -o.d * 0.336; o.tail.scale.set(q + 0.01, 1, q + 0.01); if (p >= 1 && !o.hit) { o.hit = true; burst(o, '#eaf2ff', '#8fb4ff', 8); } }
    else if (o.sky === 'sun') { const w = Math.sin(Math.PI * Math.sqrt(k)); for (const m of o.rays) m.scale.set(m.userData.r * w, 9, m.userData.r * w); if (!o.hit) { o.hit = true; burst(o, '#fff3c0', '#ffb52e', 8); } }
    else { o.group.visible = k < 0.45 || k > 0.6; if (!o.hit) { o.hit = true; burst(o, '#f4faff', '#7fb6ff', 6); } }
    return true;
  }
  function burst(o, a, b, n) {
    for (let i = 0; i < n; i++) { const e = new THREE.Mesh(ray(), light(i % 2 ? a : b, 1)); e.position.set(o.x, 0.9, o.z); e.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(T.set(0, 0, 1), i / n * 6.283 + 0.3)); scene.add(e); list().push({ ray: e, long: i % 2 ? 0.55 : 0.85, t: 0, life: 0.22 }); }
  }
  return { makes, build, fly, land, tick, free, sky, arrowOf, LOOK, ARROWS };
})();
