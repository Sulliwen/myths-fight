/* =====================================================================
 * Myths Fight 3D — gallery-stage.js
 * The stage of the 3D gallery (docs/07 « Galerie 3D »): a carved plinth, the light and the mist of one sky, and what stands on it.
 * The painting of the sky is in the page, behind this canvas (js3d/gallery.js). The plinth turns, the painting does not.
 *
 * Models are placed as in the game: same size, same height above the ground, same axis (js3d/models.js, buildModelUnit of render3d.js).
 * No file for the plinths: their stone and their carvings are drawn here, one design per sky.
 * ===================================================================== */
const GalleryStage = (function () {
  const TAU = Math.PI * 2, FOV = 26, V = THREE.Vector3;
  /* One look per sky. stone, joint: the slab ; ink, gold, extra: its inlays ; key: main light ; rims: light of the sky, from behind (left, right) ;
   * up, down: soft light from above and from the ground ; mist, mote: what floats around ; fall: speed of the motes, down or up */
  const LOOKS = {
    olympe: { stone: '#E6E0D4', joint: '#A9A199', ink: '#27467F', gold: '#D2A03A', extra: '#8E3A2C', key: '#FFEBD2', rims: ['#FF9E78', '#6F8CFF'], up: '#C9D2F5', down: '#7A5F68', mist: '#8C86AC', mote: '#FFE2B8', fall: 0.05 },
    khemet: { stone: '#DDBB82', joint: '#97713F', ink: '#1F4E96', gold: '#E3AE3C', extra: '#1F9A8E', key: '#FFE3B0', rims: ['#FFA53A', '#38B0A8'], up: '#D8DCC0', down: '#8A5F35', mist: '#B98A4E', mote: '#FFD67A', fall: 0.04 },
    asgard: { stone: '#8A929C', joint: '#4B525C', ink: '#2C3B52', gold: '#C7974A', extra: '#8FD6E6', key: '#FFF0DC', rims: ['#FFB25C', '#4FE0A0'], up: '#BFD6F0', down: '#4E5A6E', mist: '#9DB0C8', mote: '#F2F8FF', fall: -0.22 },
    svarga: { stone: '#BE6446', joint: '#7A3524', ink: '#7A2442', gold: '#EBB244', extra: '#F0A3B4', key: '#FFE6BE', rims: ['#C47AFF', '#FF9A38'], up: '#E6D2E4', down: '#8A4A38', mist: '#D79A78', mote: '#FFC2CF', fall: -0.08 },
  };
  let renderer, scene, camera, hemi, key, rims, table, crowd, plinth, mist, motes, ring, still = false;
  let look = null, actors = [], hole = { x: 0, y: 0, w: 1, h: 1 }, spin = true, held = false, ticket = 0;
  const view = { yaw: 0.45, lift: 0.17, zoom: 1, w: 1, h: 1, top: 1, dist: 8, turn: 0 };

  /* --- Carvings, drawn on a canvas: 1024 px for a plinth of radius 1 --- */
  const S = 1024, C = S / 2;
  function random(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const circle = (g, r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(C, C, r, 0, TAU); g.stroke(); };
  const disc = (g, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(C, C, r, 0, TAU); g.fill(); };
  /* n times around the centre: draw(i) in a frame whose origin is on the circle r, y pointing outwards. */
  function around(g, n, r, draw) { for (let i = 0; i < n; i++) { g.save(); g.translate(C, C); g.rotate(i * TAU / n); g.translate(0, -r); g.scale(1, -1); draw(i); g.restore(); } }
  function grain(g, w, h, L, seed) {   // veins and wear of the stone
    const rnd = random(seed);
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(30,14,10,.055)'; const r = 1 + rnd() * 9; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * (0.3 + rnd()), rnd() * 3, 0, TAU); g.fill(); }
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { let x = rnd() * w, y = rnd() * h, a = rnd() * TAU; g.strokeStyle = i % 3 ? 'rgba(60,40,40,.09)' : 'rgba(255,255,255,.12)'; g.lineWidth = 0.6 + rnd() * 1.8; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); } g.stroke(); }
  }
  function slabs(g, L, r0, r1, n, seed) {   // paving between two circles, each stone a little different
    const rnd = random(seed);
    for (let i = 0; i < n; i++) { const a = i * TAU / n; g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${rnd() * 0.12})` : `rgba(40,18,10,${rnd() * 0.12})`; g.beginPath(); g.arc(C, C, r1, a, a + TAU / n); g.arc(C, C, r0, a + TAU / n, a, true); g.fill(); g.strokeStyle = L.joint; g.lineWidth = 2.5; g.beginPath(); g.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0); g.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1); g.stroke(); }
  }
  const petal = (g, w, h, fill, line, lw) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, h * 0.25, w * 0.9, h * 0.7, 0, h); g.bezierCurveTo(-w * 0.9, h * 0.7, -w, h * 0.25, 0, 0); if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = line; g.lineWidth = lw; g.stroke(); };
  /* Bands that go around the top and along the side: draw one pattern in a cell w × h, origin at the bottom left. */
  const BANDS = {
    olympe: { n: 26, draw: (g, w, h, L) => { g.strokeStyle = L.gold; g.lineWidth = h * 0.11; g.lineJoin = 'miter'; g.lineCap = 'butt'; const a = h * 0.12, b = h * 0.88, u = w / 6;   // Greek key
      g.beginPath(); g.moveTo(-1, a); g.lineTo(u * 0.6, a); g.lineTo(u * 0.6, b); g.lineTo(u * 5, b); g.lineTo(u * 5, h * 0.36); g.lineTo(u * 2.2, h * 0.36); g.lineTo(u * 2.2, h * 0.62); g.lineTo(u * 3.6, h * 0.62); g.stroke(); g.beginPath(); g.moveTo(u * 0.4, a); g.lineTo(w + 1, a); g.stroke(); } },
    khemet: { n: 44, draw: (g, w, h, L, i) => { g.fillStyle = [L.ink, L.gold, L.extra, L.gold, '#B2402B', L.gold][i % 6]; const thin = i % 2; g.fillRect(thin ? w * 0.3 : w * 0.02, h * 0.1, thin ? w * 0.4 : w * 0.96, h * 0.8); } },   // block border of the painted tombs
    asgard: { n: 24, draw: (g, w, h, L) => {   // two-strand braid
      const m = h / 2, A = h * 0.3, wave = (s, x0, x1) => { g.beginPath(); for (let x = x0; x <= x1 + 0.01; x += w / 24) g[x === x0 ? 'moveTo' : 'lineTo'](x, m + s * A * Math.sin(x / w * TAU)); };
      const strand = (s, x0, x1) => { g.lineCap = 'butt'; wave(s, x0, x1); g.strokeStyle = L.ink; g.lineWidth = h * 0.3; g.stroke(); wave(s, x0, x1); g.strokeStyle = L.gold; g.lineWidth = h * 0.17; g.stroke(); wave(s, x0, x1); g.strokeStyle = 'rgba(255,236,190,.5)'; g.lineWidth = h * 0.05; g.stroke(); };
      strand(1, 0, w); strand(-1, 0, w); strand(1, w * 0.375, w * 0.625); } },
    svarga: { n: 30, draw: (g, w, h, L) => { g.save(); g.translate(w / 2, h * 0.04); petal(g, w * 0.62, h * 0.94, L.extra, L.gold, h * 0.06); petal(g, w * 0.3, h * 0.62, L.ink, L.gold, h * 0.035); g.restore(); } },   // lotus petals
  };
  const RUNES = ['M-8 0V40M-8 40L10 30M-8 26L10 16', 'M-9 0V40M9 0V30L-9 40', 'M0 0V40M0 40L12 26M0 28L12 14', 'M-9 0V40L9 28L-9 18L9 0', 'M-9 40L9 0M-9 0L9 40', 'M-9 0V40M9 0V40M-9 26L9 14', 'M0 0V40M-11 28L11 12', 'M0 0V40M0 40L-12 27M0 40L12 27', 'M0 0V40M-12 40L0 27L12 40', 'M-9 0V40L9 28L-9 14', 'M-10 0L10 40M10 0L-10 40M-10 0V40M10 0V40', 'M0 0L-11 13L0 26L11 13L0 0M0 26L-10 40M0 26L10 40'];
  const HEARTS = {   // the middle of the top
    olympe: (g, L) => { disc(g, 214, L.ink); circle(g, 214, 9, L.gold); around(g, 16, 40, (i) => { g.fillStyle = L.gold; g.beginPath(); g.moveTo(-11, 0); g.lineTo(0, i % 2 ? 118 : 158); g.lineTo(11, 0); g.fill(); }); disc(g, 46, L.gold); circle(g, 32, 4, L.extra); },
    khemet: (g, L) => { disc(g, 218, L.ink); circle(g, 218, 10, L.gold); around(g, 36, 98, (i) => { g.fillStyle = i % 2 ? L.gold : L.extra; g.beginPath(); g.moveTo(-5, 0); g.lineTo(-9, 100); g.lineTo(9, 100); g.lineTo(5, 0); g.fill(); }); disc(g, 88, '#B2402B'); circle(g, 88, 8, L.gold); },
    asgard: (g, L) => { disc(g, 214, L.ink); circle(g, 214, 8, L.gold); g.lineCap = 'round'; g.lineJoin = 'round'; around(g, 8, 26, () => { g.strokeStyle = L.gold; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 160); for (const y of [66, 96]) { g.moveTo(-18, y); g.lineTo(18, y); } g.moveTo(-26, 166); g.lineTo(0, 132); g.lineTo(26, 166); g.stroke(); }); disc(g, 28, L.extra); },
    svarga: (g, L) => { disc(g, 222, L.ink); circle(g, 222, 9, L.gold); around(g, 16, 74, () => petal(g, 40, 136, '#D9708C', L.gold, 5)); g.save(); g.translate(C, C); g.rotate(TAU / 32); g.translate(-C, -C); around(g, 12, 30, () => petal(g, 32, 104, L.extra, L.gold, 4)); g.restore(); disc(g, 40, L.gold); },
  };
  function drawTop(sky) {
    const L = LOOKS[sky], [c, g] = canvas(S, S), B = BANDS[sky], r0 = 372, r1 = 442;
    g.fillStyle = L.stone; g.fillRect(0, 0, S, S); grain(g, S, S, L, 7); slabs(g, L, 226, r0, 16, 11); slabs(g, L, r1, C, 32, 5);
    g.lineWidth = r1 - r0; g.strokeStyle = sky === 'khemet' || sky === 'svarga' ? L.joint : L.ink; g.beginPath(); g.arc(C, C, (r0 + r1) / 2, 0, TAU); g.stroke();
    const w = TAU * (r0 + r1) / 2 / B.n; around(g, B.n, r0, (i) => { g.translate(-w / 2, 0); B.draw(g, w, r1 - r0, L, i); });
    for (const r of [r0, r1]) circle(g, r, 7, L.gold);
    if (sky === 'asgard') { g.lineCap = 'round'; around(g, 24, 276, (i) => { const p = new Path2D(RUNES[i % 12]); g.scale(1.25, 1.25); g.strokeStyle = 'rgba(20,28,40,.75)'; g.lineWidth = 8; g.stroke(p); g.strokeStyle = L.extra; g.lineWidth = 3.4; g.stroke(p); }); }
    HEARTS[sky](g, L);
    if (sky === 'asgard') { const rnd = random(23); for (let i = 0; i < 420; i++) { const a = rnd() * TAU, r = C - Math.pow(rnd(), 1.6) * 90, q = 5 + rnd() * 20; g.fillStyle = 'rgba(240,247,255,.34)'; g.beginPath(); g.ellipse(C + Math.cos(a) * r, C + Math.sin(a) * r, q, q * 0.6, a, 0, TAU); g.fill(); } }   // snow on the edge
    const dusk = g.createRadialGradient(C, C, S * 0.2, C, C, C); dusk.addColorStop(0, 'rgba(20,8,16,0)'); dusk.addColorStop(1, 'rgba(20,8,16,.3)'); g.fillStyle = dusk; g.fillRect(0, 0, S, S);
    return c;
  }
  function drawSide(sky) {   // goes four times around the plinth
    const L = LOOKS[sky], B = BANDS[sky], n = sky === 'khemet' ? 12 : B.n / 2 | 0, [c, g] = canvas(1024, 128), w = 1024 / n;
    g.fillStyle = sky === 'khemet' || sky === 'svarga' ? L.joint : L.ink; g.fillRect(0, 0, 1024, 128); grain(g, 1024, 128, L, 3);
    for (let i = 0; i < n; i++) { g.save(); g.translate(i * w, 114); g.scale(1, -1); B.draw(g, w, 100, L, i); g.restore(); }
    g.fillStyle = L.gold; g.fillRect(0, 0, 1024, 9); g.fillRect(0, 119, 1024, 9); return c;
  }
  function drawStone(sky, joints) {
    const L = LOOKS[sky], [c, g] = canvas(1024, 128); g.fillStyle = L.stone; g.fillRect(0, 0, 1024, 128); grain(g, 1024, 128, L, 13);
    g.strokeStyle = L.joint; g.lineWidth = 3; for (let i = 0; i < joints; i++) { g.beginPath(); g.moveTo(i * 1024 / joints + 2, 0); g.lineTo(i * 1024 / joints + 2, 128); g.stroke(); } return c;
  }
  const texture = (c, repeat) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (repeat) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = repeat; } return t; };

  /* --- Plinth: radius 1, its top at y = 0 --- */
  const plinths = {}, DIM = '#8F8A92';   // the stone stays below the brightness of the model, and shows its shadow
  function buildPlinth(sky) {
    if (plinths[sky]) return plinths[sky];
    const g = new THREE.Group(), stone = (map, o) => new THREE.MeshStandardMaterial(Object.assign({ color: DIM, map: map, bumpMap: map, bumpScale: 0.004, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.5 }, o));
    const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.receiveShadow = true; g.add(m); return m; };
    const wall = (r0, r1, h, mat, y) => add(new THREE.CylinderGeometry(r0, r1, h, 96, 1, true), mat, y - h / 2);
    const flat = (r0, r1, mat, y) => { const m = add(new THREE.RingGeometry(r0, r1, 96), mat, y); m.rotation.x = -Math.PI / 2; return m; };
    const plain = stone(texture(drawStone(sky, 10), 3)), step = new THREE.MeshStandardMaterial({ color: new THREE.Color(LOOKS[sky].stone).multiply(new THREE.Color(DIM)), roughness: 0.75, envMapIntensity: 0.4 }), gold = new THREE.MeshStandardMaterial({ color: LOOKS[sky].gold, roughness: 0.32, metalness: 0.75, envMapIntensity: 1.6 });
    add(new THREE.CircleGeometry(1, 96), stone(texture(drawTop(sky)), { roughness: 0.42 }), 0).rotation.x = -Math.PI / 2;
    const lip = add(new THREE.TorusGeometry(1, 0.014, 10, 128), gold, -0.006); lip.rotation.x = Math.PI / 2;
    wall(1, 1, 0.13, stone(texture(drawSide(sky), 4)), -0.015); flat(1, 1.16, step, -0.145); wall(1.16, 1.16, 0.1, plain, -0.145); flat(1.16, 1.34, step, -0.245); wall(1.34, 1.3, 0.13, plain, -0.245); wall(1.3, 0.7, 1.1, plain, -0.375);
    return (plinths[sky] = g);
  }

  /* --- Mist and motes --- */
  function softDot() { const [c, g] = canvas(128, 128), l = g.createRadialGradient(64, 64, 0, 64, 64, 64); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(0.4, 'rgba(255,255,255,.42)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
  function buildAir() {
    const dot = softDot(); mist = new THREE.Group();
    for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, opacity: 0.3, depthWrite: false })); s.userData = { a: i / 16 * TAU, r: 1.25 + (i * 7 % 5) * 0.13, y: -0.42 - (i * 3 % 4) * 0.07, v: 0.012 + (i % 3) * 0.006 }; s.scale.set(1.5, 0.52, 1); mist.add(s); }
    const n = 46, p = new Float32Array(n * 3), rnd = random(77); for (let i = 0; i < n; i++) { p[i * 3] = (rnd() - 0.5) * 3.4; p[i * 3 + 1] = rnd() * 2.6 - 0.3; p[i * 3 + 2] = (rnd() - 0.5) * 3.4; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, size: 0.028, transparent: true, opacity: 0.75, depthWrite: false })); motes.frustumCulled = false;
    ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012;
  }

  /* --- Models --- */
  const files = new Map(), loader = new THREE.GLTFLoader();
  function fetchModel(url) {
    if (files.has(url)) { const p = files.get(url); files.delete(url); files.set(url, p); return p; }   // the last one used goes to the end
    const p = new Promise((ok, no) => loader.load(url, ok, undefined, no)).then((gltf) => {
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
        // r128 boneTransform reads byte weights as 0-255 instead of 0-1: the model would measure 255 times its size.
        const w = o.isSkinnedMesh && o.geometry.attributes.skinWeight;
        if (w && w.normalized) { const max = w.array instanceof Uint8Array ? 255 : 65535; o.geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Float32Array.from({ length: w.count * 4 }, (_, k) => [w.getX, w.getY, w.getZ, w.getW][k % 4].call(w, k >> 2) / max), 4)); }
        for (const m of [].concat(o.material)) { m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide; m.envMapIntensity = 0.55; if (m.userData.mfDisplayTexture && m.map) m.map.encoding = THREE.LinearEncoding; }   // as in render3d.js
      });
      paintPlot(gltf.scene);
      return gltf;
    });
    files.set(url, p); p.catch(() => files.delete(url));
    if (files.size > 24) { const old = files.keys().next().value; files.get(old).then((f) => { if (!actors.some((a) => a.file === f)) f.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const m of [].concat(o.material)) { if (m.map) m.map.dispose(); m.dispose(); } } }); }, () => {}); files.delete(old); }
    return p;
  }
  /* Extent of a model as it is drawn, skeleton applied: how far from its axis, how high. */
  function measure(root) {
    root.updateMatrixWorld(true); const box = new THREE.Box3(), v = new V(), feet = []; let far = 0;
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 3000)); if (o.isSkinnedMesh) o.skeleton.update();
      for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i); if (o.isSkinnedMesh) o.boneTransform(i, v); v.applyMatrix4(o.matrixWorld); box.expandByPoint(v); feet.push(v.x, v.y, v.z); far = Math.max(far, Math.hypot(v.x, v.z)); }
    });
    const low = []; for (let i = 0; i < feet.length; i += 3) if (feet[i + 1] < box.max.y * 0.35) low.push(Math.hypot(feet[i], feet[i + 2])); low.sort((a, b) => a - b);
    return { box: box, far: far, foot: low[Math.floor(low.length * 0.97)] || far };
  }
  /* spec: { url, clips, size: { scale | height, times, lift }, yaw } → what stands on the plinth */
  function makeActor(gltf, spec) {
    const body = THREE.SkeletonUtils.clone(gltf.scene), group = new THREE.Group(), box = new THREE.Box3().setFromObject(body), size = box.getSize(new V());
    body.scale.setScalar(spec.scale || spec.height / (size.y || 1)); body.position.y = -new THREE.Box3().setFromObject(body).min.y + (spec.lift || 0); body.rotation.y = spec.yaw || 0; group.add(body);
    if (spec.shade) body.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) m.color.setScalar(spec.shade); });   // very light painting: the lamps of the Gallery would burn it
    const mixer = new THREE.AnimationMixer(body), actions = {}; for (const c of gltf.animations) actions[c.name] = mixer.clipAction(c);
    const a = { file: gltf, spec: spec, group: group, mixer: mixer, actions: actions, now: null };
    const first = actions[spec.clips && spec.clips.idle] || Object.values(actions)[0]; if (first) { a.now = first; first.play(); mixer.update(0.001); }
    Object.assign(a, measure(group)); return a;
  }
  function clear() { for (const a of actors) { a.mixer.stopAllAction(); crowd.remove(a.group); } actors = []; table.visible = false; }   // no model, no plinth

  const light = (k) => { hemi.intensity = 0.5 * k; key.intensity = 0.95 * k; rims.forEach((l) => { l.intensity = 0.75 * k; }); };   // the plain colours of the buildings are brighter than the textures of the creatures

  /* Puts these models on the plinth, side by side when there are several. Resolves to false when another request came meanwhile. */
  async function show(specs) {
    const mine = ++ticket, got = await Promise.all(specs.map((s) => fetchModel(s.url))); if (mine !== ticket) return false;
    const many = specs.length > 1, next = got.map((g, i) => makeActor(g, specs[i])); clear(); actors = next; table.visible = true;
    let x = 0; const gap = Math.max(...actors.map((a) => a.box.max.y)) * 0.1;
    if (many) { for (const a of actors) { const w = Math.min(a.far * 2, a.box.max.x - a.box.min.x) + gap; a.x = x + w / 2; x += w; } for (const a of actors) a.x -= x / 2; }
    for (const a of actors) { a.group.position.set(many ? a.x : 0, 0, many ? -Math.pow(Math.abs(a.x) / (x / 2), 2) * x * 0.06 : 0); crowd.add(a.group); }
    view.h = Math.max(...actors.map((a) => a.box.max.y)); view.w = many ? x / 2 : Math.max(...actors.map((a) => a.far));
    const r = many ? x / 2 * 1.06 : Math.max(Math.max(...actors.map((a) => a.foot)) * 1.28, view.h * 0.4); view.r = r;
    light(specs[0].dim || 1); table.scale.setScalar(r); crowd.scale.setScalar(1 / r); view.many = many; view.zoom = 1; view.turn = many ? 0 : view.yaw; view.pop = still ? 1 : 0; if (many) view.lift = 0.2;
    const sc = key.shadow.camera, e = Math.max(r * 1.35, view.h * 0.8); sc.left = sc.bottom = -e; sc.right = sc.top = e; sc.near = 0.1; sc.far = e * 8; sc.updateProjectionMatrix(); key.position.set(-0.45, 1, 0.75).normalize().multiplyScalar(e * 4).add(new V(0, view.h / 2, 0)); key.target.position.set(0, view.h / 2, 0); key.shadow.normalBias = e * 0.004; key.shadow.radius = 3;
    frame(); return true;
  }
  function play(name, once) {
    for (const a of actors) {
      const next = a.actions[a.spec.clips && a.spec.clips[name]] || a.actions[name]; if (!next) continue;
      const old = a.now; next.reset().setEffectiveWeight(1); next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); next.clampWhenFinished = !!once; next.play();
      if (old && old !== next) { if (old.paused) old.stop(); else { old.fadeOut(0.25); next.fadeIn(0.25); } } a.now = next;
    }
  }

  /* --- Camera: the subject is centred in the free part of the page --- */
  function frame() {
    const W = innerWidth, H = innerHeight, t = Math.tan(FOV / 2 * Math.PI / 180), low = view.many ? view.r * 0.12 : view.r * 0.2;
    const tall = (view.h * 1.06 + low) / 2, wide = Math.max(view.w, view.r * (view.many ? 1 : 1.05));
    view.dist = Math.max(tall / t * H / hole.h, wide / t * H / hole.w) + (view.many ? 0 : wide * 0.6);
    view.mid = tall - low; camera.aspect = W / H; camera.near = view.dist * 0.05; camera.far = view.dist * 12;
    camera.setViewOffset(W, H, W / 2 - (hole.x + hole.w / 2), H / 2 - (hole.y + hole.h / 2), W, H);
  }
  function resize(rect) { hole = rect; renderer.setSize(innerWidth, innerHeight); if (view.r) frame(); }
  function drag(dx, dy) { view.turn += dx * 0.008; view.lift = Math.max(-0.02, Math.min(1.25, view.lift + dy * 0.006)); }
  const zoom = (k) => { view.zoom = Math.max(0.28, Math.min(1.5, view.zoom * k)); };

  const v3 = new V(); let seen = 1, seenAt = 0;
  function tick(dt) {
    if (!actors.length) { renderer.render(scene, camera); return; }
    for (const a of actors) a.mixer.update(dt);
    if (spin && !held && !still) view.turn = view.many ? view.turn + (Math.sin(performance.now() / 4200) * 0.16 - view.turn) * Math.min(1, dt * 1.5) : view.turn + dt * 0.22;
    seen += (view.zoom - seen) * Math.min(1, dt * 9); table.rotation.y += (view.turn - table.rotation.y) * Math.min(1, dt * 14);
    const near = Math.max(0, Math.min(1, (1 - seen) / 0.7)), aim = view.mid + (view.many ? 0 : near * (view.h * 0.74 - view.mid)), d = view.dist * seen; seenAt += (view.lift - seenAt) * Math.min(1, dt * 12);
    camera.position.set(0, aim + Math.sin(seenAt) * d, Math.cos(seenAt) * d); camera.lookAt(0, aim, 0); camera.updateProjectionMatrix();
    if (view.pop < 1) { view.pop = Math.min(1, view.pop + dt * 2.2); const e = 1 - Math.pow(1 - view.pop, 3); crowd.scale.setScalar((0.9 + 0.1 * e) / view.r); ring.scale.setScalar(0.35 + 0.72 * e); ring.material.opacity = 0.55 * (1 - e); }
    if (!still) {
      for (const s of mist.children) { const u = s.userData; u.a += u.v * dt; s.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r); }
      const p = motes.geometry.attributes.position, now = performance.now() / 1000; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + look.fall * dt * (0.6 + i % 5 * 0.2); if (y > 2.4) y = -0.3; if (y < -0.3) y = 2.4; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(now * 0.5 + i) * 0.02 * dt); } p.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  /* Where the feet of each model are, on the page. */
  function feet() { return actors.map((a) => { v3.set(a.group.position.x, 0, a.group.position.z + a.foot * 0.9).multiplyScalar(1 / view.r).applyMatrix4(table.matrixWorld).project(camera); return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight }; }); }

  function setSky(sky, painting) {
    look = LOOKS[sky]; if (plinth) table.remove(plinth); table.add(plinth = buildPlinth(sky));
    key.color.set(look.key); hemi.color.set(look.up); hemi.groundColor.set(look.down); rims.forEach((l, i) => l.color.set(look.rims[i])); mist.children.forEach((s) => s.material.color.set(look.mist)); motes.material.color.set(look.mote); ring.material.color.set(look.gold);
    new THREE.TextureLoader().load(painting, (t) => { if (look !== LOOKS[sky]) return; const pm = new THREE.PMREMGenerator(renderer), old = scene.environment; scene.environment = pm.fromEquirectangular(t).texture; if (old) old.dispose(); pm.dispose(); t.dispose(); });   // metal reflects the painted sky
  }
  function init(el, reduced) {
    still = reduced; renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.5); key = new THREE.DirectionalLight(0xffffff, 0.95); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    rims = [[-1, 0.55, -0.8], [1, 0.5, -0.75]].map((p) => { const l = new THREE.DirectionalLight(0xffffff, 0.75); l.position.set(...p); return l; });
    table = new THREE.Group(); table.visible = false; crowd = new THREE.Group(); buildAir(); table.add(crowd, ring); const air = new THREE.Group(); air.add(mist, motes); scene.add(hemi, key, key.target, ...rims, table, air);
    scene.onBeforeRender = () => air.scale.setScalar(view.r || 1);
  }
  return {
    LOOKS, init, setSky, show, clear: () => { ticket++; clear(); }, play, resize, drag, zoom, tick, feet, preload: (url) => fetchModel(url).catch(() => {}),
    hold: (v) => { held = v; }, spin: (v) => { if (v !== undefined) spin = v; return spin; },
    facts: () => actors[0] && { size: actors[0].box.getSize(new V()), clips: Object.keys(actors[0].actions) },
  };
})();
