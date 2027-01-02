/* =====================================================================
 * Myths Fight 3D — uppsala-land.js
 * The land of Uppsala (docs/20 « La quête : Uppsala »): light, sky, ground, buildings, plants, water, smoke. What does not belong to a lesson. Screen and lessons: js3d/uppsala3d.js.
 * Models: assets/models/sources/decor/uppsala.py, and asgard.py for the pines and the reeds. A person is 1.1 high. The court: x -11 to 11 ; z -8 to 7.5 ; the camera is in front (+z). The ride goes north, x 5.4 to 9.2, down to z -48, flat at y 0.
 * The relief, its painting and the place of every plant, post and length of fence are made by uppsala.py: here they are only laid.
 * ===================================================================== */
const UppsalaLand = (function () {
  /* Where things are. The lessons need these places: a building may change, not them. */
  const FORGE = [-6.2, -2.1], POOLS = [[-7.1, 3.1], [-4.9, 2.7], [-2.8, 3.2], [-6.4, 5.4], [-4.1, 5.5], [-2, 5.3]], LANE = { x: 7.3, z: 6.9, step: 0.92, half: 1.75 };
  const inForge = (x, y, z) => [FORGE[0] + x, y, FORGE[1] + z], BAG = { g: inForge(-1.05, 0.5, -0.86), d: inForge(-1.05, 0.5, -0.24) }, EMBER = inForge(0.02, 0.72, -0.55), BLOCK = inForge(1.15, 0.62, 0.35), cl = (x) => Math.max(0, Math.min(1, x));
  const HALL = [0.8, -7.25, 0.75], SPRING = [11.4, -4.7], YEW = [13.4, -8.6];   // as in uppsala.py, where the ground is shaped around them
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const q = new THREE.CanvasTexture(c); q.anisotropy = 4; return q; };
  /* What nobody walks through, for Gait3D.route (js3d/gait3d.js): [x, z, radius], or [x0, z0, x1, z1]. To keep true when a piece moves. The rim of the bog opens on its right, at the height of the path between the pools. */
  const BOG = { x: -4.6, z: 4.15, rx: 3.72, rz: 2.48, open: 0.22 }, RIM = Array.from({ length: 52 }, (_, i) => i / 52 * Math.PI * 2).filter((a) => Math.min(a, Math.PI * 2 - a) > BOG.open).map((a) => { const r = 1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a); return [BOG.x + Math.cos(a) * BOG.rx * r, BOG.z + Math.sin(a) * BOG.rz * r, 0.3]; });
  const alongHall = (x, r) => [HALL[0] + x * Math.cos(HALL[2]), HALL[1] - x * Math.sin(HALL[2]), r];
  const BLOCKS = [...RIM, ...POOLS.map(([x, z]) => [x, z, 0.9]),
    [FORGE[0] - 2.3, FORGE[1] - 1.5, FORGE[0] + 2.3, FORGE[1] - 0.95], [FORGE[0] - 1.55, FORGE[1] - 1.2, FORGE[0] + 0.75, FORGE[1] + 0.1], [BLOCK[0], BLOCK[2], 0.34],   // the back wall, the hearth and its bellows, the anvil
    ...[-2.1, -1.05, 0, 1.05, 2.1].map((x) => alongHall(x, 1.95)), [2.1, -2.1, 3.7, -0.95], [SPRING[0], SPRING[1], 1.4], [YEW[0], YEW[1], 1.1], [0.55, -2.55, 0.5], [-3.35, -4.35, 0.62],   // hall, loom, spring, yew, runestone, logs
    [5, -15.2, 5.3, -4.6], [9.35, -15.2, 9.65, 8.4], [5, 6.65, 5.3, 8.4]];   // the fence of the meadow, open towards the court and behind the rider

  /* --- Light and sky. The shadows follow the gaze along the ride ; the sky is hidden inside the hall, where the fog is dark --- */
  function weather(S) {
    const sun = new THREE.DirectionalLight('#ffedcb', 0.92), wide = window.innerWidth > 900 ? 3072 : 2048; sun.position.set(-17, 26, 17); sun.castShadow = true; sun.shadow.mapSize.set(wide, wide); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; const q = sun.shadow.camera; q.left = -17; q.right = 17; q.bottom = -14; q.top = 15; q.near = 1; q.far = 80;
    S.add(new THREE.HemisphereLight('#d3e2fb', '#6a7046', 0.58), sun, sun.target); S.background = new THREE.Color('#c3d9e4'); S.fog = new THREE.Fog('#c3d9e4', 45, 130);
    const r = makeRNG(21), dome = canvas(1024, 512, (g, w, h) => {
      const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#5f93c4'); l.addColorStop(0.30, '#8fb8d8'); l.addColorStop(0.47, '#c3d9e4'); l.addColorStop(1, '#c3d9e4'); g.fillStyle = l; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { const x = r() * w, y = h * (0.26 + 0.185 * r()), k = 1.25 - (y / h - 0.26) * 4, n = 7 + Math.floor(r() * 8); for (let j = 0; j < n; j++) { const a = x + (j - n / 2) * 15 * k, b = y - Math.sin(j / n * Math.PI) * 11 * k * r(), R = (9 + 15 * r()) * k; for (const dx of [-w, 0, w]) { const c = g.createRadialGradient(a + dx, b, 0, a + dx, b, R); c.addColorStop(0, 'rgba(255,252,244,.30)'); c.addColorStop(1, 'rgba(255,252,244,0)'); g.fillStyle = c; g.fillRect(a + dx - R, b - R, 2 * R, 2 * R); } } }
    }), sky = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), new THREE.MeshBasicMaterial({ map: dome, side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -10; sky.frustumCulled = false; S.add(sky);
    const gaze = new THREE.Vector3();
    S.onBeforeRender = (_r, _s, cam) => {
      for (const m of far) m.visible = cam.position.distanceTo(m.geometry.boundingSphere.center) < 30;   // the grass of the long way, drawn when one comes near
      if (roofed) roofed.visible = cam.position.y < 12; sky.visible = S.fog.color.g > 0.4; sky.position.copy(cam.position); sky.updateMatrixWorld(); cam.getWorldDirection(gaze); const z = sky.visible && gaze.y < -0.05 ? Math.min(0, Math.round(cam.position.z - gaze.z / gaze.y * cam.position.y) + 3) : 0;
      if (sun.target.position.z !== z) { sun.target.position.z = z; sun.position.z = z + 17; sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); }
    };
    return sun;
  }

  /* --- The ground: three windows on one painting, and a grain that repeats, so that it stays sharp under the feet and beyond the painting --- */
  const WINDOWS = { sol: [-17, -17, 34, 34], route: [-1.2, -51, 17, 34], tourbe: [-9.9, 0.7, 10.2, 6.9] };
  function ground(S, up) {
    const r = makeRNG(7); fine = canvas(512, 512, (g, n) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); const all = (x, y, R, f) => { for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) if (x + dx > -R && x + dx < n + R && y + dy > -R && y + dy < n + R) f(x + dx, y + dy); };
      for (let i = 0; i < 260; i++) { const R = 18 + r() * 70, k = i % 2 ? 255 : 0; all(r() * n, r() * n, R, (x, y) => { const l = g.createRadialGradient(x, y, 0, x, y, R); l.addColorStop(0, `rgba(${k},${k},${k},.13)`); l.addColorStop(1, `rgba(${k},${k},${k},0)`); g.fillStyle = l; g.fillRect(x - R, y - R, 2 * R, 2 * R); }); }
      g.lineWidth = 2.2; for (let i = 0; i < 4200; i++) { const k = i % 2 ? 235 : 30, a = -Math.PI / 2 + (r() - 0.5) * 1.5, l = 7 + r() * 13; g.strokeStyle = `rgba(${k},${k},${k},${0.10 + 0.14 * r()})`; all(r() * n, r() * n, 20, (x, y) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }); }
    }); fine.wrapS = fine.wrapT = THREE.RepeatWrapping; fine.anisotropy = 8;
    for (const name in WINDOWS) {
      const w = WINDOWS[name], o = up.scene.getObjectByName(name), map = o.material.map; map.encoding = THREE.LinearEncoding; map.anisotropy = 8; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.needsUpdate = true; const mat = new THREE.MeshLambertMaterial({ map: map });
      mat.onBeforeCompile = (h) => {
        h.uniforms.fine = { value: fine }; h.uniforms.win = { value: new THREE.Vector4(...w) };
        h.vertexShader = 'uniform vec4 win;\nvarying vec2 vGround;\n' + h.vertexShader.replace('#include <uv_vertex>', 'vGround = position.xz; vUv = (position.xz - win.xy) / win.zw;');
        h.uniforms.beyond = { value: name === 'sol' ? 1 : 0 }; h.fragmentShader = 'uniform sampler2D fine;\nuniform vec4 win;\nuniform float beyond;\nvarying vec2 vGround;\n' + h.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat away = smoothstep(13.0, 17.0, max(abs(vGround.x - 2.0), max(vGround.y, -30.0 - vGround.y))); float g1 = texture2D(fine, vGround * 0.62).r * 2.0, g2 = texture2D(fine, vGround.yx * 0.071 + 0.37).r * 2.0, g3 = texture2D(fine, vGround * 0.019).r * 2.0;\nvec2 past = max(win.xy - vGround, vGround - win.xy - win.zw); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.396, 0.475, 0.227), smoothstep(0.0, 0.05, max(past.x, past.y)) * beyond);\ndiffuseColor.rgb *= mix(1.0, g1, 0.55) * mix(1.0, g2, 0.24 + 0.50 * away) * mix(1.0, g3, 0.55 * away);');
      };
      const m = new THREE.Mesh(o.geometry, mat); m.receiveShadow = true; S.add(m);
    }
  }

  /* --- What grows or stands many times: one triangle of the file for each (foot, heading x size, up x size, tint), drawn as instances, by lengths of the land so that what is behind is not drawn --- */
  let roofed = null;   // what the roof of the forge hides from high above
  const far = [], wind = { value: 0 }, GRASSY = /^(herbe|fleur)/;
  function swaying() {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (h) => { h.uniforms.wind = wind; h.vertexShader = 'uniform float wind;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 foot = instanceMatrix[3].xyz; float gust = sin(wind * 1.7 + foot.x * 0.55 + foot.z * 0.35) + 0.5 * sin(wind * 3.9 + foot.x * 2.3 + foot.z * 1.7); transformed.xz += vec2(0.55, 0.25) * gust * position.y * position.y * 1.5;'); h.fragmentShader = h.fragmentShader.replace(/gl_FrontFacing/g, 'true'); };
    return m;
  }
  function sow(S, up, decor) {
    const grassy = swaying(), mat = new THREE.Matrix4(), turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Color();
    for (const node of up.scene.children.slice()) {
      if (!node.name.startsWith('semis_')) continue; const name = node.name.slice(6), lib = up.scene.getObjectByName(name) ? up : decor, model = Temple3D.take(lib, name), G = node.geometry, P = G.attributes.position, C = G.attributes.color, I = G.index, grass = GRASSY.test(name), beds = {};
      for (let i = 0; i < I.count; i += 3) { const k = I.getX(i); a.fromBufferAttribute(P, k); b.fromBufferAttribute(P, I.getX(i + 1)).sub(a); const s = Math.hypot(b.x, b.z), bed = grass ? (a.z > -12 ? 0 : Math.ceil((-12 - a.z) / 6)) : name === 'lisiere' ? Math.round(a.x / 24) + ':' + Math.round(a.z / 24) : a.z > -17 ? 0 : a.z > -33 ? 1 : 2; (beds[bed] = beds[bed] || []).push([a.clone(), Math.atan2(-b.z, b.x), s, C.getX(k) / (C.normalized ? 255 : 1) / 0.8]); }
      model.traverse((o) => {
        if (!o.isMesh) return; o.geometry.computeBoundingSphere(); const reach = o.geometry.boundingSphere.radius + o.geometry.boundingSphere.center.length();
        for (const k in beds) {
          const L = beds[k], g = new THREE.BufferGeometry(); g.index = o.geometry.index; for (const n in o.geometry.attributes) g.setAttribute(n, o.geometry.attributes[n]); const m = new THREE.InstancedMesh(g, grass ? grassy : o.material, L.length), box = new THREE.Box3();
          L.forEach(([p, yaw, s, t], i) => { mat.compose(p, turn.setFromAxisAngle(UP, yaw), b.set(s, s, s)); m.setMatrixAt(i, mat); m.setColorAt(i, c.setScalar(t)); box.expandByPoint(p); }); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += reach * 1.6; m.castShadow = !grass && name !== 'lisiere'; m.receiveShadow = true; S.add(m); if (grass && k > 0) far.push(m);
        }
      });
    }
  }

  /* --- The pools: water brown with peat, and on it the skin of the bacteria that make the iron: dull silver, old gold, pale rose, in patches --- */
  const R = 0.72;
  function film() {
    const r = makeRNG(33), T = Array.from({ length: 1024 }, () => r()), fade = (t) => t * t * (3 - 2 * t), at = (x, y, n, k) => T[(((y % n) + n) % n * 37 + ((x % n) + n) % n + k * 131) & 1023];
    const noise = (x, y, n, k) => { const X = Math.floor(x * n), Y = Math.floor(y * n), u = fade(x * n - X), v = fade(y * n - Y), p = at(X, Y, n, k), q = at(X, Y + 1, n, k); return (p + (at(X + 1, Y, n, k) - p) * u) * (1 - v) + (q + (at(X + 1, Y + 1, n, k) - q) * u) * v; }, cloud = (x, y, n, k) => noise(x, y, n, k) * 0.55 + noise(x, y, n * 2, k + 1) * 0.29 + noise(x, y, n * 4, k + 2) * 0.16;
    const HUES = [[96, 108, 122], [136, 150, 162], [182, 190, 188], [194, 176, 120], [190, 140, 96], [172, 118, 132], [118, 112, 156], [82, 126, 148], [104, 150, 142], [96, 108, 122]], t = canvas(256, 256, (g, n) => { const D = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {   // the colour follows the thickness of the skin, as on oil: rings that wander, never lines
      const u = x / n, v = y / n, wx = cloud(u, v, 4, 1) - 0.5, wy = cloud(u, v, 4, 5) - 0.5, thick = cloud(u + 0.30 * wx, v + 0.30 * wy, 3, 2), q = thick * 3.1, k = (q - Math.floor(q)) * (HUES.length - 1), i = Math.floor(k), h = k - i, grey = cl((cloud(u + 0.2 * wy, v, 5, 7) - 0.38) * 3.2), o = (y * n + x) * 4; for (let j = 0; j < 3; j++) { const c = HUES[i][j] + (HUES[i + 1][j] - HUES[i][j]) * h; const pale = grey * 0.62; D.data[o + j] = c * pale + [124, 136, 146][j] * (1 - pale) * (0.62 + 0.5 * thick); } D.data[o + 3] = 255 * (0.20 + 0.72 * cl((cloud(u + 0.25 * wx, v + 0.25 * wy, 4, 3) - 0.40) * 3.4)); } g.putImageData(D, 0, 0); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  /* A skin cut in plates, as ice: each plate is the part of the pool nearest to its own point ; the cuts are rough, and both sides of a cut agree. */
  function plates(rn) {
    const rough = (p) => [p[0] + 0.022 * Math.sin(p[1] * 31 + p[0] * 9) + 0.012 * Math.sin(p[1] * 67), p[1] + 0.022 * Math.sin(p[0] * 29 + 2 + p[1] * 11) + 0.012 * Math.sin(p[0] * 71)], dots = []; for (let n = 0; dots.length < 15 && n < 900; n++) { const a = rn() * 6.283, d = R * Math.sqrt(rn()), p = [Math.cos(a) * d, Math.sin(a) * d]; if (dots.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.24)) dots.push(p); }
    return dots.map((p) => {
      let c = Array.from({ length: 40 }, (_, i) => [Math.cos(i / 40 * 6.2832) * R * 0.97, Math.sin(i / 40 * 6.2832) * R * 0.97]);
      for (const q of dots) { if (q === p) continue; const nx = q[0] - p[0], ny = q[1] - p[1], k = (nx * (p[0] + q[0]) + ny * (p[1] + q[1])) / 2, side = (v) => v[0] * nx + v[1] * ny - k, out = []; c.forEach((v, i) => { const w = c[(i + 1) % c.length], a = side(v), b = side(w); if (a <= 0) out.push(v); if (a * b < 0) { const t = a / (a - b); out.push([v[0] + (w[0] - v[0]) * t, v[1] + (w[1] - v[1]) * t]); } }); c = out; }
      const fine = []; c.forEach((v, i) => { const w = c[(i + 1) % c.length], n = Math.max(1, Math.round(Math.hypot(w[0] - v[0], w[1] - v[1]) / 0.06)); for (let j = 0; j < n; j++) fine.push(rough([v[0] + (w[0] - v[0]) * j / n, v[1] + (w[1] - v[1]) * j / n])); }); return fine;
    });
  }
  function pools(S) {
    const skin = film(), flat = (o, y, n) => { o.rotation.x = -Math.PI / 2; o.position.y = y; o.renderOrder = n; return o; };
    const deep = canvas(256, 256, (g, n) => { const l = g.createRadialGradient(n * 0.52, n * 0.55, 0, n / 2, n / 2, n / 2); l.addColorStop(0, '#140c08'); l.addColorStop(0.62, '#1f120a'); l.addColorStop(0.84, '#2b190d'); l.addColorStop(1, 'rgba(36,21,11,0)'); g.fillStyle = l; g.fillRect(0, 0, n, n); const r = makeRNG(5); for (let i = 0; i < 16; i++) { const x = r() * n, y = r() * n * 0.8, w = 20 + r() * 60; const q = g.createRadialGradient(x, y, 0, x, y, w); q.addColorStop(0, `rgba(122,150,170,${0.10 + 0.10 * r()})`); q.addColorStop(1, 'rgba(122,150,170,0)'); g.fillStyle = q; g.fillRect(x - w, y - w, 2 * w, 2 * w); } });
    return POOLS.map(([x, z], i) => {
      const g = new THREE.Group(), rn = makeRNG(i * 7 + 3); g.position.set(x, -0.012, z); S.add(g); const water = flat(new THREE.Mesh(new THREE.CircleGeometry(R * 1.14, 36), new THREE.MeshPhongMaterial({ map: deep, shininess: 70, specular: '#5f7686', transparent: true, depthWrite: false })), 0, 0); water.scale.y = 0.88; water.receiveShadow = true; g.add(water);
      const mat = new THREE.MeshLambertMaterial({ map: skin, transparent: true, opacity: 0.8, depthWrite: false }), dx = rn(), dy = rn(), spin = rn() * 6.283, cs = Math.cos(spin) / 2.6, sn = Math.sin(spin) / 2.6;
      const bits = plates(rn).map((c) => { const mx = c.reduce((s, p) => s + p[0], 0) / c.length, my = c.reduce((s, p) => s + p[1], 0) / c.length, geo = new THREE.ShapeGeometry(new THREE.Shape(c.map((p) => new THREE.Vector2(p[0] - mx, p[1] - my)))), uv = geo.attributes.uv, po = geo.attributes.position; for (let j = 0; j < uv.count; j++) { const u = po.getX(j) + mx, v = po.getY(j) + my; uv.setXY(j, u * cs - v * sn + dx, u * sn + v * cs + dy); } const m = flat(new THREE.Mesh(geo, mat), 0, 2); m.userData = { x: mx, y: my, a: (rn() - 0.5) * 2, far: 0.10 + 0.13 * rn(), dx: (rn() - 0.5) * 0.07, dy: (rn() - 0.5) * 0.07, small: 0.10 + 0.12 * rn() }; g.add(m); return m; });
      const hole = flat(new THREE.Mesh(new THREE.CircleGeometry(1, 30), new THREE.MeshBasicMaterial({ color: '#1a0f08', transparent: true, opacity: 0.92, depthWrite: false })), 0.012, 3); hole.visible = false; g.add(hole); const ring = flat(new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 40), new THREE.MeshBasicMaterial({ color: '#cfdbe0', transparent: true, opacity: 0, depthWrite: false })), 0.014, 4); g.add(ring); return { g: g, bits: bits, mat: mat, hole: hole, ring: ring, t: 9, k: 0 };
    });
  }

  /* --- Smoke: slow, grey, from the hearth of the hall and from the forge --- */
  let puffs = [];
  function smoke(S) {
    const r = makeRNG(9), soft = canvas(128, 128, (g, n) => { for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = r() * 30, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d, q = 14 + r() * 20, l = g.createRadialGradient(x, y, 0, x, y, q); l.addColorStop(0, 'rgba(255,255,255,.16)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, n, n); } });
    puffs = []; const from = (x, y, z, n, size, col) => { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: col, transparent: true, depthWrite: false })); s.userData = { x: x, y: y, z: z, t: i / n, size: size, a: r() * 6 }; S.add(s); puffs.push(s); } }, h = alongHall(0.55); from(h[0], 3.35, h[1], 7, 1, '#d5d7d6'); from(FORGE[0] + 0.1, 3.02, FORGE[1], 6, 0.8, '#a9a8a6');
  }

  /* The turf of the roof wears the grain of the ground where it is green. */
  let fine = null;
  function grassy(g) { g.traverse((o) => { if (!o.isMesh) return; const was = o.material.onBeforeCompile; o.material = o.material.clone(); o.material.onBeforeCompile = (h) => { if (was) was(h); h.uniforms.fine = { value: fine }; h.vertexShader = 'varying vec2 vRoof;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoof = (modelMatrix * vec4(position, 1.0)).xz;'); h.fragmentShader = 'uniform sampler2D fine;\nvarying vec2 vRoof;\n' + h.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat green = smoothstep(0.01, 0.10, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)); diffuseColor.rgb *= mix(1.0, texture2D(fine, vRoof * 0.85).r * 2.0, 0.85 * green) * mix(1.0, texture2D(fine, vRoof.yx * 0.16).r * 2.0, 0.5 * green);'); }; }); return g; }

  /* up: uppsala.glb ; decor: decor.glb. Gives the scene, the sun, the pools, and put, to lay a piece of a file. */
  function build(up, decor) {
    far.length = 0; const S = new THREE.Scene(), sun = weather(S); ground(S, up); sow(S, up, decor);
    const put = (lib, name, x, z, o) => { const m = Temple3D.take(lib, name), k = Object.assign({ y: 0, r: 0, s: 1 }, o), g = new THREE.Group(); g.add(m); g.position.set(x, k.y, z); g.rotation.y = k.r; g.scale.setScalar(k.s); S.add(g); return g; };
    put(up, 'tourbiere', 0, 0); grassy(put(up, 'forge', FORGE[0], FORGE[1])); roofed = put(up, 'foyer', FORGE[0], FORGE[1]); put(up, 'enclume', BLOCK[0], BLOCK[2]); put(up, 'halle', HALL[0], HALL[1], { r: HALL[2] }); put(up, 'metier', 2.9, -1.7, { r: -0.35 }); put(up, 'pierre', 0.55, -2.55, { r: -0.22, s: 0.9 }); put(up, 'buches', -3.35, -4.35, { s: 1.1, r: 0.35 }); put(up, 'if', YEW[0], YEW[1], { s: 1.15, r: 0.4 });
    put(up, 'source', SPRING[0], SPRING[1]); const eye = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshPhongMaterial({ shininess: 90, specular: '#8fb0bd', transparent: true, opacity: 0.9, map: canvas(128, 128, (g, n) => { const l = g.createRadialGradient(64, 60, 4, 64, 64, 64); l.addColorStop(0, '#12363c'); l.addColorStop(0.6, '#2b6468'); l.addColorStop(1, '#6d9a86'); g.fillStyle = l; g.fillRect(0, 0, n, n); for (let i = 0; i < 7; i++) { const x = 28 + i * 12, y = 26 + (i * 37) % 74, q = g.createRadialGradient(x, y, 0, x, y, 22); q.addColorStop(0, 'rgba(206,232,236,.20)'); q.addColorStop(1, 'rgba(206,232,236,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); } }) })); eye.rotation.x = -Math.PI / 2; eye.scale.y = 0.8; eye.position.set(SPRING[0], -0.035, SPRING[1]); eye.receiveShadow = true; S.add(eye);
    for (const [n, x, z, s] of [['heather', -9.5, 6.7, 0.9], ['heather', 0.1, 6.9, 0.85], ['heather', -8.9, 1.1, 0.8], ['heather', 11.6, 3.6, 0.9], ['reed', -9.1, 3.4, 0.8], ['reed', -8.3, 6.5, 0.85], ['reed', -0.55, 6.1, 0.7]]) put(decor, n, x, z, { s: s, r: x * 3 + z });
    for (const [n, x, z, s, y] of [['caillou1', -9.6, -1.3, 2.4, -0.1], ['caillou2', -9.25, -0.8, 1.3, -0.04], ['caillou2', 4.5, -5.6, 2.2, -0.08], ['caillou1', 4.2, -5.1, 1.1, -0.04], ['caillou1', 3.4, 6.6, 1.6, -0.06], ['caillou2', 3.75, 6.9, 0.9, -0.03]]) put(up, n, x, z, { s: s, r: x * 7, y: y });
    const all = pools(S), out = S.children.filter((o) => (o.isMesh || o.isGroup) && o.renderOrder !== -10); smoke(S); return { S: S, sun: sun, pools: all, put: put, out: out };   // out: all but the sky, hidden from inside the hall, which stands further on, over the same ground
  }

  /* Every image. state(i): the pool of the lesson, or null. A film of iron breaks and drifts, a film of grease closes again. Wind and smoke too. */
  function water(pools, dt, state) {
    wind.value += dt;
    for (const s of puffs) { const u = s.userData; u.t = (u.t + dt / 7.5) % 1; const k = u.t; s.position.set(u.x + 0.9 * k * k + 0.10 * Math.sin(u.a + k * 5), u.y + 1.9 * k, u.z - 0.35 * k); s.scale.setScalar(u.size * (0.35 + 1.25 * k)); s.material.opacity = 0.55 * Math.min(1, k * 6) * (1 - k); s.material.rotation = u.a + k * 0.8; }
    pools.forEach((p, i) => {
      p.t += dt; const q = state(i), broke = q && q.seen && q.iron ? cl(p.t / 0.55) : 0, grease = q && q.seen && !q.iron, shut = grease ? Math.sin(cl(p.t / 1.6) * Math.PI) : 0, e = broke * (2 - broke), d = broke * Math.min(1.6, 0.8 + p.t * 0.05); p.mat.opacity = q && q.done ? 0.34 : 0.78 + 0.22 * broke;
      for (const b of p.bits) { const u = b.userData, k = 1 + u.far * e, m = 1 - u.small * e; b.position.set(u.x * k + u.dx * d, 0.006, -(u.y * k + u.dy * d) * 0.86); b.scale.set(m, m * 0.86, 1); b.rotation.z = u.a * 0.20 * e + 0.03 * broke * Math.sin(p.t * 0.9 + u.a * 9); }
      p.hole.visible = shut > 0.02; p.hole.scale.set(0.34 * shut, 0.29 * shut, 1); const w = q && q.seen ? cl(p.t / 1.3) : 1; p.ring.visible = w < 1; p.ring.material.opacity = 0.45 * (1 - w); p.ring.scale.set(0.1 + 0.6 * w, (0.1 + 0.6 * w) * 0.86, 1);
    });
  }
  return { FORGE: FORGE, BLOCKS: BLOCKS, POOLS: POOLS, LANE: LANE, BAG: BAG, EMBER: EMBER, BLOCK: BLOCK, inForge: inForge, build: build, water: water };
})();
