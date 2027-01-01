/* =====================================================================
 * Myths Fight 3D — forge-stage.js
 * The model being made, in the workshop (docs/28): shown under the light of the game, next to a creature of the game, with its four movements ; the ground goes by at the real pace, so that feet that slide are seen.
 * Also what the browser does for the files: pictures drawn again at the size of the game (`recode`), and the pictures of the cards and sheets (`snap`), framed as those of the game were.
 * Used by js3d/forge-ui.js only. One drawing area for the whole visit: a browser does not give many.
 * ===================================================================== */
const ForgeStage = (function () {
  const W = 760, H = 620, SHOT = 900, TALL = 620, SPEED = MAP.sx;   // SPEED: from the speeds of js/data.js to what is seen
  let R = null, canvas = null, S = null, cam = null, hold = null, peer = null, ground = null, mix = null, acts = {}, root = null, size = 1, M = null, P = null, mode = 'idle', last = 0, spin = 0.62, drag = null, peerMix = null, walk = 0, far = 1;

  function light(s) { s.add(new THREE.HemisphereLight(0xdfe6ff, 0x6a5648, 0.8)); const a = new THREE.DirectionalLight(0xfff2d6, 0.85), b = new THREE.DirectionalLight(0xffa870, 0.45); a.position.set(4, 7, 6); b.position.set(-5, 3, -5); s.add(a, b); return s; }   // the one of the cards
  function begin() {
    if (R) return; canvas = document.createElement('canvas'); canvas.className = 'mfk-canvas'; canvas.tabIndex = 0;
    R = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setClearColor(0, 0); S = light(new THREE.Scene()); cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 200); hold = new THREE.Group(); S.add(hold);
    const g = new THREE.BufferGeometry(), v = [], c = []; for (let i = -14; i < 14; i++) for (let j = -7; j < 7; j++) { const k = (i + j) & 1 ? [0.72, 0.62, 0.45] : [0.66, 0.56, 0.4]; for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { v.push(j + b, 0, i + a); c.push(...k); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); ground = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); hold.add(ground);
    canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', (e) => { if (drag == null) return; spin += (e.clientX - drag) * 0.01; drag = e.clientX; }); for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => { drag = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); far = Math.max(0.5, Math.min(1.8, far * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false }); canvas.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') spin -= 0.15; else if (e.key === 'ArrowRight') spin += 0.15; else return; e.preventDefault(); e.stopPropagation(); });
  }
  const load = (bytes) => new Promise((ok, no) => new THREE.GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '', ok, no));
  function each(o3, f) { o3.updateMatrixWorld(true); const v = new THREE.Vector3(); o3.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 4000)); if (o.isSkinnedMesh) o.skeleton.update(); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i); if (o.isSkinnedMesh) o.boneTransform(i, v); f(v.applyMatrix4(o.matrixWorld), i, o); } }); }
  /* Weights kept as small whole numbers: the graphics card turns them into parts of one, `boneTransform` does not. */
  const parts = (a) => { const k = a.array instanceof Uint8Array ? 255 : 65535, n = a.count, f = new Float32Array(n * 4); for (let i = 0; i < n; i++) { f[i * 4] = a.getX(i) / k; f[i * 4 + 1] = a.getY(i) / k; f[i * 4 + 2] = a.getZ(i) / k; f[i * 4 + 3] = a.getW(i) / k; } return new THREE.BufferAttribute(f, 4); };
  const ready = (o) => o.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; const w = m.isSkinnedMesh && m.geometry.attributes.skinWeight; if (w && w.normalized) m.geometry.setAttribute('skinWeight', parts(w)); for (const t of [].concat(m.material)) { t.side = THREE.DoubleSide; if (t.userData.mfDisplayTexture && t.map) t.map.encoding = THREE.LinearEncoding; } } });
  function pose(name, f) { const a = acts[name]; if (!a) return false; mix.stopAllAction(); a.reset().play(); mix.setTime(a.getClip().duration * f); return true; }
  const drop = (g) => { if (!g) return; g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const t of [].concat(o.material)) { if (t.map) t.map.dispose(); t.dispose(); } } }); if (g.parent) g.parent.remove(g); };
  /* Its height as the game measures it, at rest before any movement ; then its settings. */
  function fit() { if (!root) return; const k = M.height / size; root.scale.setScalar(k); root.rotation.y = (M.turn || 0) * Math.PI / 2; root.position.y = -low * k; }
  let low = 0;
  /* p: { place, speed: of the creature in js/data.js }. */
  async function show(bytes, settings, p) {
    begin(); const g = await load(bytes); if (root) drop(root.parent); M = settings; P = p; const box = new THREE.Box3(); g.scene.updateMatrixWorld(true); box.setFromObject(g.scene); size = Math.max(1e-4, box.max.y - box.min.y); low = box.min.y;
    root = g.scene; ready(root); const turn = new THREE.Group(); turn.add(root); hold.add(turn); mix = new THREE.AnimationMixer(root); acts = {}; for (const a of g.animations) acts[a.name] = mix.clipAction(a); mode = 'idle'; fit(); play('idle'); return true;
  }
  function play(what) {
    mode = what; if (!root || P.place) return; const a = acts[M.clips[what]]; mix.stopAllAction(); mix.setTime(0); if (!a) return;
    if (what === 'contact') return; a.reset(); a.setLoop(what === 'death' ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.timeScale = what === 'walk' ? pace() * M.walk : 1; a.play();
  }
  const pace = () => Math.max(0.6, Math.min(2.2, P.speed / 18));   // as in js3d/render3d.js
  function set(settings) { const was = M; M = settings; fit(); if (mode === 'contact') { pose(M.clips.attack, M.contact); return; } if (was && JSON.stringify([was.clips, was.walk]) !== JSON.stringify([M.clips, M.walk])) play(mode); }
  function at() { if (!root || P.place) return; mode = 'contact'; pose(M.clips.attack, M.contact); }   // stopped at the very moment of the blow
  /* The pace of the steps: how fast what touches the ground goes backwards, against the speed of the creature. The other foot, low too but on its way forward, does not count. */
  function stride() {
    if (!root || P.place || !acts[M.clips.walk]) return 1; const dur = acts[M.clips.walk].getClip().duration, N = 24, was = {}, l = []; const turn = root.parent, y = turn.rotation.y; turn.rotation.y = 0; const hy = hold.rotation.y; hold.rotation.y = 0;
    for (let i = 0; i < N; i++) { pose(M.clips.walk, i / N); const now = {}; const back = []; each(turn, (v, k, o) => { if (v.y > M.height * 0.06) return; const id = o.id + '.' + k; now[id] = v.z; if (was[id] - v.z > 0) back.push(was[id] - v.z); }); if (back.length > 3) l.push(back.sort((a, b) => a - b)[back.length >> 1]); for (const k in was) delete was[k]; Object.assign(was, now); }
    turn.rotation.y = y; hold.rotation.y = hy; play(mode); const good = l.filter((d) => d > 0).sort((a, b) => a - b), v = good.length > 5 ? good[good.length >> 1] * N / dur : 0; return v > 0.05 ? Math.max(0.4, Math.min(2.5, Math.round(P.speed * SPEED / v / pace() * 100) / 100)) : 1;
  }
  /* A creature of the game next to it: the same tier of the lineage that lends its body. def: unitModelDef(…), or null. */
  let peerUrl = '';
  function beside(def, scale) {
    begin(); const url = def ? def.url : ''; if (url === peerUrl) return; peerUrl = url; if (peer) { drop(peer); peer = peerMix = null; } if (!def) return;
    new THREE.GLTFLoader().load(url, (g) => { if (peerUrl !== url) return; ready(g.scene); const b = new THREE.Box3().setFromObject(g.scene), k = def.scale ? def.scale * scale : (def.height || 2.6) * scale / (b.max.y - b.min.y || 1); peer = new THREE.Group(); g.scene.scale.setScalar(k); g.scene.rotation.y = def.faceOffset || 0; g.scene.position.y = -b.min.y * k; peer.add(g.scene); hold.add(peer); peerMix = new THREE.AnimationMixer(g.scene); const a = g.animations.find((x) => x.name === (def.clips || {}).idle); if (a) peerMix.clipAction(a).play(); });
  }
  function draw(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!root || !canvas.isConnected) return; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1); if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (mix && mode !== 'contact') mix.update(dt); if (peerMix) peerMix.update(dt); walk = mode === 'walk' ? (walk + P.speed * SPEED * dt) % 2 : 0; ground.position.z = -walk; hold.rotation.y = spin; const side = peer ? Math.max(1.5, M.height * 0.55) : 0; root.parent.position.x = -side; if (peer) peer.position.x = side;
    const tall = Math.max(M.height, 2.4), d = far * tall * (peer ? 3.1 : 2.7) * Math.max(1, 1.15 / cam.aspect); cam.position.set(0, tall * 0.5 + d * 0.26, d); cam.lookAt(0, tall * 0.46, 0); R.render(S, cam);
  }
  /* The pictures of the game: seen from the side and a little above, cut to what is drawn, on nothing. */
  async function snap() {
    const turn = root.parent, was = [hold, turn.position.x, turn.rotation.y, mode], sc = light(new THREE.Scene()), c = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000), el = P.place ? 0.5 : 0.2; sc.add(turn); turn.position.set(0, 0, 0); turn.rotation.y = P.place ? 0.7 : 0.62;
    c.position.set(0, Math.sin(el), Math.cos(el)); c.lookAt(0, 0, 0); c.updateMatrixWorld(true); const inv = c.matrixWorld.clone().invert(), poses = P.place ? [['idle', '', 0]] : [['idle', M.clips.idle, 0.1], ['attack', M.clips.attack, M.contact]], B = new THREE.Box3();
    for (const [, n, f] of poses) { if (n) pose(n, f); each(turn, (v) => B.expandByPoint(v.clone().applyMatrix4(inv))); }
    const x = (B.min.x + B.max.x) / 2, y = (B.min.y + B.max.y) / 2, h = Math.max(B.max.x - B.min.x, B.max.y - B.min.y) / 2 * 1.04; c.left = x - h; c.right = x + h; c.top = y + h; c.bottom = y - h; c.updateProjectionMatrix(); R.setPixelRatio(1); R.setSize(SHOT, SHOT, false); const shots = [];
    for (const [k, n, f] of poses) { if (n) pose(n, f); R.render(sc, c); const t = document.createElement('canvas'); t.width = t.height = SHOT; t.getContext('2d').drawImage(canvas, 0, 0); shots.push([k, t]); }
    let x0 = SHOT, x1 = -1, y0 = SHOT, y1 = -1; for (const [, t] of shots) { const d = t.getContext('2d').getImageData(0, 0, SHOT, SHOT).data; for (let j = 0; j < SHOT; j++) for (let i = 0; i < SHOT; i++) if (d[(j * SHOT + i) * 4 + 3] > 12) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); } }
    was[0].add(turn); turn.position.x = was[1]; turn.rotation.y = was[2]; play(was[3] === 'contact' ? 'idle' : was[3]); if (x1 < x0) return null;
    const w = x1 - x0 + 1, hh = y1 - y0 + 1, k = Math.min(1, TALL / Math.max(w, hh)), out = {};
    for (const [n, t] of shots) { const o = document.createElement('canvas'); o.width = Math.round(w * k); o.height = Math.round(hh * k); const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(t, x0, y0, w, hh, 0, 0, o.width, o.height); out[n] = new Uint8Array(await (await blob(o, 'image/webp', 0.88)).arrayBuffer()); }
    return out;
  }
  const blob = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b && b.type === type ? ok(b) : no(new Error(type))), type, q));
  /* See MFContribGlb.tidy: the same picture, at most `max` wide, a JPEG unless one sees through it. */
  async function recode(bytes, mime, opaque, max) {
    const im = await createImageBitmap(new Blob([bytes], { type: mime }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), k = Math.min(1, max / Math.max(im.width, im.height)); if (k === 1 && mime === 'image/jpeg' && bytes.length < 700000) return { bytes: bytes, mime: mime };
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (opaque) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(im, 0, 0, c.width, c.height);
    const type = opaque ? 'image/jpeg' : 'image/png', b = await blob(c, type, 0.9); return { bytes: new Uint8Array(await b.arrayBuffer()), mime: type };
  }
  return { show: show, play: play, set: set, at: at, stride: stride, beside: beside, draw: draw, snap: snap, recode: recode, mode: () => mode, clear: () => { if (root) drop(root.parent); root = null; },
    /* Puts the drawing area in its place, again after each redraw of the page. */
    sit: (el) => { if (el && canvas && root && canvas.parentNode !== el) el.appendChild(canvas); } };
})();
