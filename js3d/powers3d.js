/* =====================================================================
 * Divine powers drawn as volumes in the scene (docs/19). Read-only on the simulation: reads `world.powers`,
 * `world.waves`, `world.pendingStrikes`, `unit.spectral` and `Powers3D.aim`. Loaded after render3d.js ; called at the end of syncScene.
 *
 * Every shape goes through one pool of instanced meshes, refilled each frame: a power costs a handful of
 * draw calls whatever its number of flames, and nothing is allocated for the GPU while it plays.
 * World units ; `d` = +1 when the caster is on the left, -1 on the right.
 * ===================================================================== */
/* One maker, one instance: several roads (roads3d.js) need one each. `from`: the models already there, shared. */
const makePowers3D = (from) => {
  /* --- easing --- */
  const PI2 = Math.PI * 2, cl = x => x < 0 ? 0 : x > 1 ? 1 : x, f = (t, a, b) => cl((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
  const out = x => 1 - Math.pow(1 - cl(x), 3), inn = x => Math.pow(cl(x), 3), io = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const back = x => { x = cl(x) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };
  const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* --- instanced shapes: 'lit' (shaded facets), 'soft' (the same without a shadow), 'glow' (flat colour), 'fade' (transparent), 'add' (additive) --- */
  const GEO = from ? from.GEO : {
    box: () => new THREE.BoxBufferGeometry(1, 1, 1), ico: () => new THREE.IcosahedronBufferGeometry(1, 0), oct: () => new THREE.OctahedronBufferGeometry(1, 0),
    ball: () => new THREE.IcosahedronBufferGeometry(1, 1), cone: () => new THREE.ConeBufferGeometry(1, 1, 6), leaf: () => new THREE.ConeBufferGeometry(1, 1, 3),
    cyl: () => new THREE.CylinderBufferGeometry(1, 1, 1, 8), rod: () => new THREE.CylinderBufferGeometry(1, 1, 1, 5),
    shaft: () => new THREE.CylinderBufferGeometry(0.3, 1, 1, 14, 1, true),   // light falling from a small source, wide at the foot
    beam: () => new THREE.CylinderBufferGeometry(0.45, 1, 1, 24, 1, true),   // the same light with soft edges, lost in the sky
    haze: () => new THREE.PlaneBufferGeometry(2, 2).rotateX(-Math.PI / 2),   // soft glow, flat
    shard: () => { const p = [-0.5, 0, -0.22, 0.5, 0.2, 0.34, 0.5, 0, 0.24, -0.5, -0.18, -0.36], v = [], g = new THREE.BufferGeometry(); for (let i = 1; i < 5; i++) for (const j of [0, i, i + 1]) v.push(p[j * 2], 0, p[j * 2 + 1]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; },   // splinter of a split in the ground
    dome: () => new THREE.SphereBufferGeometry(1, 28, 9, 0, Math.PI * 2, 0, Math.PI / 2),
    disc: () => new THREE.CircleBufferGeometry(1, 40).rotateX(-Math.PI / 2),
    ring: () => {   // the inner edge is moved per instance (aFx.y), so that the band keeps its width at any radius
      const g = new THREE.RingBufferGeometry(0.5, 1, 48).rotateX(-Math.PI / 2), p = g.attributes.position, a = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) a[i] = Math.hypot(p.getX(i), p.getZ(i)) < 0.75 ? 1 : 0;
      g.setAttribute('aInner', new THREE.BufferAttribute(a, 1)); return g;
    },
  };
  GEO.wave = GEO.wave || (() => { const g = new THREE.RingBufferGeometry(0.5, 1, 128).rotateX(-Math.PI / 2), p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = Math.hypot(p.getX(i), p.getZ(i)) < 0.75 ? 1 : 0; g.setAttribute('aInner', new THREE.BufferAttribute(a, 1)); return g; });   // ring with soft edges
  GEO.cut = GEO.cut || (() => { const v = [], n = 18, g = new THREE.BufferGeometry(), at = (i, k) => { const a = (i / n - 0.5) * 2.3, w = k * 0.2 * Math.cos((i / n - 0.5) * Math.PI); return [Math.sin(a) * (1 - w), Math.cos(a) * (1 - w) - 0.72, 0]; }; for (let i = 0; i < n; i++) v.push(...at(i, 0), ...at(i, 1), ...at(i + 1, 0), ...at(i + 1, 0), ...at(i, 1), ...at(i + 1, 1)); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; });   // thin crescent left by a blade, upright
  const LAYER = { disc: 1, ring: 2 };
  const batches = {}, colors = {}, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const root = new THREE.Group(), stack = [new THREE.Matrix4()]; let depth = 0;
  const color = c => colors[c] || (colors[c] = new THREE.Color(c));

  function passMaterial(geo, pass) {
    if (pass === 'lit' || pass === 'soft') return new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, flatShading: true, shininess: 12, specular: 0x222222 });
    if (pass === 'glow') return new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: pass !== 'add', blending: pass === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending });
    const ring = geo === 'ring' || geo === 'wave', dome = geo === 'dome';   // dome: a veil, clear in the middle and denser on its outline
    m.onBeforeCompile = s => {
      s.vertexShader = 'attribute vec2 aFx;\nvarying float vOp;\n' + (ring ? 'attribute float aInner;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = aFx.x;' + (ring ? '\ntransformed.xz *= mix(1.0, 2.0 * aFx.y, aInner);' : dome ? '\nvec3 dS = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));\nvec3 dN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * (normal / dS)), dV = normalize(-(modelViewMatrix * instanceMatrix * vec4(position, 1.0)).xyz);\nvOp *= 0.12 + 0.88 * pow(1.0 - abs(dot(dN, dV)), 2.0);' : ''));
      s.fragmentShader = 'varying float vOp;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vOp;');
    };
    if (geo === 'wave' || geo === 'haze' || geo === 'beam') {   // soft edges
      const first = m.onBeforeCompile; m.onBeforeCompile = s => {
        first(s); s.vertexShader = 'varying vec4 vSoft;\n' + s.vertexShader.replace('vOp = aFx.x;', 'vOp = aFx.x;\n' + (geo === 'wave' ? 'vSoft = vec4(aInner);' : geo === 'haze' ? 'vSoft = vec4(position.xz, 0.0, 0.0);'
          : 'vec3 bS = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)); vec3 bN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * (normal / bS)), bV = normalize((modelViewMatrix * instanceMatrix * vec4(position, 1.0)).xyz); vSoft = vec4(bN.x, bN.y, position.y, length(cross(bN, bV)));'));
        s.fragmentShader = 'varying vec4 vSoft;\n' + s.fragmentShader.replace('diffuseColor.a *= vOp;', 'diffuseColor.a *= vOp * ' + (geo === 'wave' ? '4.0 * vSoft.x * (1.0 - vSoft.x);' : geo === 'haze' ? 'pow(max(0.0, 1.0 - dot(vSoft.xy, vSoft.xy)), 2.0);' : 'pow(max(0.0, 1.0 - vSoft.w * vSoft.w), 0.9) * (1.0 - smoothstep(-0.1, 0.5, vSoft.z));'));
      };
    }
    m.customProgramCacheKey = () => 'mfpower' + (geo === 'wave' || geo === 'haze' || geo === 'beam' ? geo : ring ? 'ring' : dome ? 'dome' : '');
    return m;
  }
  /* --- modelled props (assets/models/<pantheon>/powers, sources/pouvoirs): vertex colours, one pass per kind of matter ---
   * matte (lit), metal (reflections of a painted studio: gold and steel shine under any light), glow (own light), flame, water */
  const PROPS = from ? from.PROPS : {}, uT = from ? from.uT : { value: 0 };
  function studio() {   // what metal reflects, seen from the camera: bright sky, dark horizon, warm ground
    const n = 64, a = new Uint8Array(n * n * 4), st = (e0, e1, x) => { x = cl((x - e0) / (e1 - e0)); return x * x * (3 - 2 * x); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, k = Math.hypot(x + 0.38, y - 0.52);
      const v = 0.42 + 0.3 * st(-0.15, 0.75, y) - 0.12 * st(0.1, -0.12, y) * st(-0.5, -0.2, y) + 0.2 * st(-0.45, -0.95, y) + 0.5 * st(0.42, 0.05, k) + 0.16 * st(0.55, 0.95, x);
      a.fill(Math.round(255 * cl(v)), (j * n + i) * 4, (j * n + i) * 4 + 3); a[(j * n + i) * 4 + 3] = 255;
    }
    const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  let reflections = null;
  const FACING = '#include <begin_vertex>\nvec3 pS = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));\nvN = mat3(modelViewMatrix) * mat3(instanceMatrix) * (normal / pS); vV = -(modelViewMatrix * instanceMatrix * vec4(position, 1.0)).xyz;';
  function propMaterial(pass) {
    const clear = pass.endsWith('~'), kind = clear ? pass.slice(0, -1) : pass, o = { side: THREE.DoubleSide, vertexColors: true, transparent: clear };
    const m = kind === 'metal' ? new THREE.MeshMatcapMaterial(Object.assign(o, { matcap: reflections || (reflections = studio()) }))
      : kind === 'matte' ? new THREE.MeshPhongMaterial(Object.assign(o, { shininess: 14, specular: 0x1c1c1c }))
      : kind === 'water' ? new THREE.MeshPhongMaterial(Object.assign(o, { shininess: 70, specular: 0x4f7f90 })) : new THREE.MeshBasicMaterial(o);
    m.onBeforeCompile = s => {
      const add = (k, a, b) => { s[k] = s[k].replace(a, b); };
      if (clear) { add('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvOp = aFx.x;'); add('fragmentShader', '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vOp;'); s.vertexShader = 'attribute vec2 aFx;\nvarying float vOp;\n' + s.vertexShader; s.fragmentShader = 'varying float vOp;\n' + s.fragmentShader; }
      if (kind === 'metal') {   // closed shapes: the normal of the file is right even in a mirrored prop (left foot of Vishnu)
        add('fragmentShader', '#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;');
        add('fragmentShader', 'vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;', 'float shine = matcapColor.r; vec3 outgoingLight = diffuseColor.rgb * (0.3 + 1.25 * shine) + vec3(1.0, 0.95, 0.84) * 0.42 * pow(shine, 5.0);');
      }
      if (kind === 'flame' || kind === 'fury') {   // fury: the same fire, blood red (Sekhmet). Red channel = height. The tongues lean and lick, each at its own time ; pale heart, red edge
        s.uniforms.uT = uT;
        s.vertexShader = 'uniform float uT;\nvarying vec3 vN, vV;\nvarying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', FACING + '\nfloat fp = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 3.1 + color.g * 4.0, fh = color.r;\nvH = fh; transformed.x += (sin(uT * 7.0 + fp - fh * 4.0) * 0.13 + sin(uT * 12.7 + fp * 1.7 - fh * 7.0) * 0.05) * fh; transformed.z += cos(uT * 6.1 + fp - fh * 4.5) * 0.1 * fh; transformed.y *= 0.9 + 0.13 * sin(uT * 9.3 + fp * 1.3);');
        s.fragmentShader = 'varying vec3 vN, vV;\nvarying float vH;\n' + s.fragmentShader.replace('#include <color_fragment>', 'float ff = abs(dot(normalize(vN), normalize(vV)));\nvec3 heart = ' + (kind === 'fury' ? 'mix(vec3(1.0, 0.62, 0.36), vec3(0.98, 0.24, 0.12)' : 'mix(vec3(1.0, 0.95, 0.68), vec3(1.0, 0.68, 0.2)') + ', smoothstep(0.1, 0.75, vH)), rim = ' + (kind === 'fury' ? 'mix(vec3(0.92, 0.14, 0.08), vec3(0.5, 0.02, 0.05)' : 'mix(vec3(1.0, 0.52, 0.12), vec3(0.86, 0.17, 0.06)') + ', smoothstep(0.05, 0.8, vH));\ndiffuseColor.rgb = mix(rim, heart, smoothstep(0.3, 0.88, ff - vH * 0.16));' + (clear ? 'diffuseColor.a *= vOp;' : ''));
      }
    };
    m.customProgramCacheKey = () => 'mfprop' + pass; return m;
  }
  function props(scene3) {   // called once per file, when it has arrived
    for (const node of scene3.children) { const list = PROPS[node.name] = []; node.traverse(m => { if (!m.isMesh) return; const k = node.name + '/' + m.material.name; GEO[k] = () => m.geometry; list.push([k, m.material.name]); }); }
  }
  /* --- painted water (wave of Poseidon, flood of the Nile): a sheet of points moved by the game ; its streaks and its lace of foam are drawn by the shader.
   * aSea = (place along the flow, place across it) ; lace = shader expression, 0..1, how much foam there is at vSea */
  function seaMaterial(o) {
    const m = new THREE.MeshPhongMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide, shininess: 60, specular: 0x0f1e1f }, o.look));
    m.onBeforeCompile = s => {
      s.uniforms.uT = uT; s.vertexShader = 'attribute vec2 aSea;\nvarying vec2 vSea;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = aSea;');
      s.fragmentShader = 'uniform float uT;\nvarying vec2 vSea;\nfloat h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\n'
        + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.paint);
    };
    m.customProgramCacheKey = () => 'mfsea' + o.key; return m;
  }
  function sheet(rows, cols, material) {   // (rows + 1) x (cols + 1) points
    const n = (rows + 1) * (cols + 1), g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; I.push(a, b + 1, b, a, a + 1, b + 1); }
    for (const [k, w] of [['position', 3], ['normal', 3], ['color', 3], ['aSea', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * w), w)); g.setIndex(I);
    for (const k of ['position', 'normal']) g.attributes[k].setUsage(THREE.DynamicDrawUsage); const m = new THREE.Mesh(g, material); m.frustumCulled = false; return m;
  }
  const _g = new THREE.Matrix4();
  function emitProp(name, c, o) {   // at the matrix _g ; c = tint, multiplied with the colours of the model
    const list = PROPS[name]; if (!list || !(o > 0.012)) return;
    for (const [k, pass] of list) { _m.copy(_g); emit(k, c, o, o < 0.99 ? pass + '~' : pass, 0); }
  }
  function prop(name, x, y, z, sx, sy, sz, rx, ry, rz, c, o) {
    if (sx == null) sx = 1; if (sy == null) sy = sz = sx;
    _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)); _g.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); emitProp(name, c || '#ffffff', o == null ? 1 : o);
  }
  function faced(name, x, y, z, s, rz, c, o) {   // prop modelled in the plane (x, y), turned towards the camera
    const p = camera.position, dx = p.x - x, dz = p.z - z; enter(x, y, z, 0, Math.atan2(dx, dz), 0); prop(name, 0, 0, 0, s, s, s, -Math.atan2(p.y - y, Math.hypot(dx, dz)), 0, rz || 0, c, o); leave();
  }
  function limb(name, a, b, ux, uy, uz, w, len) {   // prop laid from a to b along its z axis, its back (y) towards (ux, uy, uz)
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _a.length(); if (L < 1e-4) return; _a.multiplyScalar(1 / L); _c.set(ux, uy, uz).cross(_a).normalize(); _b.crossVectors(_a, _c);
    _g.makeBasis(_c.multiplyScalar(w), _b.multiplyScalar(w), _a.multiplyScalar(L * (len || 1))).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); emitProp(name, '#ffffff', 1);
  }
  function grow(b, cap) {
    const old = b.mesh, g = b.geometry, m = new THREE.InstancedMesh(g, b.material, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    if (b.fx) { const fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); fx.setUsage(THREE.DynamicDrawUsage); if (old) fx.array.set(b.fx.array); b.fx = fx; g.setAttribute('aFx', fx); }
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); root.remove(old); old.dispose(); }
    m.frustumCulled = false; m.castShadow = b.pass === 'lit' || b.pass === 'matte' || b.pass === 'metal'; m.renderOrder = b.pass === 'add' ? 4 : b.pass === 'fade' ? (LAYER[b.geo] || 3) : b.pass.endsWith('~') ? 3 : 0;
    b.mesh = m; b.cap = cap; root.add(m);
  }
  function put(geo, c, o, pass, x, y, z, sx, sy, sz, rx, ry, rz) {
    _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); emit(geo, c, o, pass, 0);
  }
  function emit(geo, c, o, pass, inner) {
    if (!(o > 0.012)) return;
    const own = geo.includes('/'), clear = own && pass.endsWith('~'); if (o < 0.99 && pass !== 'add' && !own) pass = 'fade';
    const k = geo + pass; let b = batches[k];
    if (!b) { b = batches[k] = { geo: geo, pass: pass, geometry: clear ? GEO[geo]().clone() : GEO[geo](), material: own ? propMaterial(pass) : passMaterial(geo, pass), fx: pass === 'fade' || pass === 'add' || clear, n: 0, cap: 0, mesh: null }; grow(b, 64); }
    if (b.n === b.cap) grow(b, b.cap * 2);
    if (depth) _m.premultiply(stack[depth]);
    const i = b.n++, q = color(c); _m.toArray(b.mesh.instanceMatrix.array, i * 16);
    q.toArray(b.mesh.instanceColor.array, i * 3);
    if (b.fx) { b.fx.array[i * 2] = Math.min(1, o); b.fx.array[i * 2 + 1] = inner; }
  }
  function enter(x, y, z, rx, ry, rz, sx, sy, sz) {   // local frame, closed by leave()
    if (sx == null) sx = 1; if (sy == null) sy = sz = sx;
    _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)); const m = stack[depth + 1] || (stack[depth + 1] = new THREE.Matrix4());
    m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); if (depth) m.premultiply(stack[depth]); depth++;
  }
  const leave = () => { depth--; };
  function flush() {
    for (const k in batches) {
      const b = batches[k], m = b.mesh; m.count = b.n; m.visible = b.n > 0;
      if (b.n) for (const a of [m.instanceMatrix, m.instanceColor, b.fx]) if (a) { a.updateRange.count = b.n * a.itemSize; a.needsUpdate = true; }
      b.n = 0;
    }
  }

  /* --- shapes built from the pool --- */
  const disc = (x, z, r, c, o, pass, y) => { if (r > 0.02) put('disc', c, Math.min(o, 0.98), pass || 'fade', x, y == null ? 0.1 : y, z, r, 1, r); };
  const wave = (x, z, r, w, c, o, y) => { if (r <= 0.02) return; _m.makeScale(r, 1, r).setPosition(x, y == null ? 0.2 : y, z); emit('wave', c, Math.min(o, 0.98), 'add', Math.max(0, r - w) / r); };
  const haze = (x, z, r, c, o, y, rz, ry) => { if (r > 0.02) put('haze', c, Math.min(o, 0.98), 'add', x, y == null ? 0.16 : y, z, r, 1, rz || r, 0, ry || 0, 0); };   // glow on the ground
  const ring = (x, z, r, w, c, o, pass, y) => { if (r <= 0.02) return; _m.makeScale(r, 1, r).setPosition(x, y == null ? 0.13 : y, z); emit('ring', c, Math.min(o, 0.98), pass || 'fade', Math.max(0, r - w) / r); };
  const between = (geo, ax, ay, az, bx, by, bz, w, c, o, pass) => {   // shape stretched from a to b, w = its radius
    _b.set(bx - ax, by - ay, bz - az); const L = _b.length() || 1e-4; _q.setFromUnitVectors(UP, _b.multiplyScalar(1 / L));
    _m.compose(_p.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q, _s.set(w, L, w)); emit(geo, c, o, pass, 0);
  };
  const seg = (...a) => between('rod', ...a);
  const shaft = (ax, ay, az, bx, by, bz, w, c, o, pass) => between('shaft', bx, by, bz, ax, ay, az, w, c, o, pass);   // from the source a to the foot b, w = radius at the foot
  const beam = (x, z, w, c, o, h) => between('beam', x, 0.05, z, x, h || 30, z, w, c, o, 'add');
  const eye = new THREE.Vector3();   // the camera, seen from this road (a side road is turned: roads3d.js)
  const facing = (geo, x, y, z, r, c, o, pass, inner) => {   // disc or ring turned towards the camera
    _q.setFromUnitVectors(UP, _b.set(eye.x - x, eye.y - y, eye.z - z).normalize()); _m.compose(_p.set(x, y, z), _q, _s.set(r, r, r)); emit(geo, c, Math.min(o, 0.98), pass, inner || 0);
  };
  /* jagged bolt: coloured halo and white core, new shape 15 times a second */
  const bolt = (ax, ay, az, bx, by, bz, seed, w, c, amp, n) => {
    const k = Math.floor(T * 15) * 13 + seed * 57; let x = ax, y = ay, z = az; n = n || 6;
    for (let i = 1; i <= n; i++) {
      const q = i / n, j = i < n ? amp : 0, X = mix(ax, bx, q) + (rnd(k + i) - 0.5) * 2 * j, Y = mix(ay, by, q) + (rnd(k + i + 40) - 0.5) * 1.2 * j, Z = mix(az, bz, q) + (rnd(k + i + 80) - 0.5) * 2 * j;
      seg(x, y, z, X, Y, Z, w * 1.9, c, 0.55, 'add'); seg(x, y, z, X, Y, Z, w * 0.7, '#ffffff', 1, 'glow'); x = X; y = Y; z = Z;
    }
  };
  const sparks = (x, y, z, n, age, life, v, c, seed, grav, size, pass) => {
    if (age < 0 || age > life) return; const k = 1 - age / life;
    for (let i = 0; i < n; i++) {
      const a = rnd(seed * 31 + i) * PI2, s = v * (0.4 + 0.6 * rnd(seed * 17 + i + 50)), vy = v * (0.5 + rnd(seed * 11 + i + 90)), py = y + vy * age - grav * age * age / 2; if (py < 0.05) continue;
      const S = size * (0.5 + k * 0.7) * (0.6 + rnd(i + seed) * 0.8); put('ico', c, 1, pass || 'glow', x + Math.cos(a) * s * age, py, z + Math.sin(a) * s * age, S, S, S, age * 7 + i, i, 0);
    }
  };
  const dust = (x, z, r, age, life, c, n, seed) => {
    if (age < 0 || age > life) return; const k = age / life;
    for (let i = 0; i < n; i++) { const a = i / n * PI2 + rnd(seed + i) * 0.4, R = r * (0.45 + 0.75 * out(k)), S = (0.35 + 0.5 * rnd(i + seed + 20)) * (1 - k * 0.5) * Math.min(1, r / 2.4); put('ball', c, 0.75 * (1 - k), 'fade', x + Math.cos(a) * R, 0.25 + k * 0.9 * rnd(seed + i + 9), z + Math.sin(a) * R, S, S, S, i, i, 0); }
  };
  const crater = (x, z, r, k, light) => {   // road broken by the hammer ; light = glow left in its cracks
    if (k <= 0) return; disc(x, z, r * 1.25, '#1d1712', 0.6 * Math.min(1, k)); prop('crater', x, 0.02 - 0.3 * (1 - Math.min(1, k)), z, r * (0.75 + 0.25 * k), r * 0.95 * k, r * (0.75 + 0.25 * k)); if (light > 0) prop('crater_glow', x, 0.03, z, r * 1.12, 1, r * 1.12, 0, 0, 0, '#ffffff', Math.min(1, light));
  };
  const flame = (x, z, h, w, i, y, lean, dir) => {   // lean: how far it bends towards the angle `dir`
    if (h < 0.06) return; const l = lean || 0, a = dir || 0; enter(x, y || 0, z, -0.42 + l * Math.sin(a) * 0.6, 0, -l * Math.cos(a)); prop('flame' + (1 + i % 3), 0, 0, 0, w * 2.5, h, w * 2.5, 0, (i % 5) * 0.5 - 1 + (i % 2) * Math.PI, 0); leave();   // tilted back a little: seen from above, a flame must still stand up
  };
  const plus = (x, y, z, s, c, o) => { put('box', c, o, 'glow', x, y, z, s, s * 0.28, s * 0.28); put('box', c, o, 'glow', x, y, z, s * 0.28, s, s * 0.28); };

  /* --- two lamps, always in the scene: adding a light later would recompile every material in mid-game --- */
  const lamps = [0, 1].map(() => new THREE.PointLight(0xffffff, 0, 16, 1.4)); let lit = 0;
  const lamp = (x, y, z, c, i, dist) => { if (lit >= lamps.length) return; const l = lamps[lit++]; l.position.set(x, y, z); l.color.copy(color(c)); l.intensity = i * 0.5; l.distance = dist; };

  /* --- creatures --- */
  let W = null, T = 0, byId = new Map();
  const bodyOf = id => { const o = U3.get(id); if (o) return o; for (const q of DEAD3) if (q.o.group.userData.simRef && q.o.group.userData.simRef.id === id) return q.o; return null; };
  /* where the body stands (world), its middle height and half width ; measured once per body */
  function where(id) {
    const o = bodyOf(id); if (!o || !o.group.visible) return null;   // hidden by the fog of war: no effect may give it away
    if (!o.fxSize) { const g = o.group.position, b = new THREE.Box3().setFromObject(o.model || o.group), h = Math.min(6, Math.max(0.8, b.max.y - b.min.y)); o.fxSize = { mid: Math.min(6, (b.max.y + b.min.y) / 2 - g.y), h: h, r: Math.min(1.7, Math.max(0.75, h * 0.4)) }; }
    return { x: o.group.position.x, z: o.group.position.z, mid: o.fxSize.mid, h: o.fxSize.h, r: o.fxSize.r, o: o };
  }
  const meshes = o => { if (!o.meshList) { o.meshList = []; if (o.model) o.model.traverse(m => { if (m.isMesh) o.meshList.push(m); }); } return o.meshList; };
  /* coloured glow on a creature: its materials are shared between clones, so it gets private copies while it lasts */
  const tinted = new Map();
  function tint(o, c, k) {
    if (!o || !o.model || o.petrified || o.spectral) return; let q = tinted.get(o);
    if (!q) { if (k < 0.02) return; q = { list: [], idle: 0 }; for (const m of meshes(o)) { const src = m.material, own = Array.isArray(src) ? src.map(x => x.clone()) : src.clone(); q.list.push([m, src, own]); m.material = own; } tinted.set(o, q); }
    if (k > (q.k || 0)) { q.k = k; q.c = c; }
  }
  function flushTints(dt) {
    for (const [o, q] of tinted) {
      q.idle = q.k ? 0 : q.idle + dt; const end = q.idle > 0.5 || o.petrified || !o.group.parent;
      for (const [m, src, own] of q.list) {
        if (end) { if (m.material === own) m.material = src; else if (m.userData._origMat === own) m.userData._origMat = src; for (const x of [].concat(own)) x.dispose(); continue; }
        [].concat(own).forEach((x, i) => { if (!x.emissive) return; const s = [].concat(src)[i]; x.emissive.copy(s.emissive).lerp(color(q.c || '#000000'), q.k || 0); if (!x.emissiveMap) x.emissiveIntensity = q.k ? 1 : s.emissiveIntensity; });
      }
      if (end) tinted.delete(o); q.k = 0;
    }
  }
  /* golden translucent body of Odin's chosen */
  let goldSkin = null, goldStill = null;
  function gild(root3) {
    if (!goldSkin) { goldSkin = new THREE.MeshPhongMaterial({ color: '#ffd158', emissive: '#ffd158', emissiveIntensity: 0.3, transparent: true, opacity: 0.85, skinning: true, flatShading: true, side: THREE.DoubleSide }); goldStill = goldSkin.clone(); goldStill.skinning = false; }
    root3.traverse(m => { if (m.isMesh) { m.material = m.isSkinnedMesh ? goldSkin : goldStill; m.castShadow = false; } });
  }
  const spectral = new Map();   // unit id -> last position, for the burst when it leaves
  const bursts = [];
  function syncSpectral(world, dt) {
    for (const u of world.units) {
      if (!u.spectral) continue; const o = U3.get(u.id); if (!o || !o.group.visible) continue;
      if (!o.spectral) { o.spectral = true; if (o.model) { gild(o.model); o.meshList = null; } if (o.rings) for (const r of o.rings) r.visible = false; }
      const x = o.group.position.x, z = o.group.position.z, d = u.side === 'left' ? 1 : -1, s = spectral.get(u.id), v = s && dt > 0 ? Math.abs(x - s.x) / dt : 0; if (!s) bursts.push({ x: x, z: z, t: 0 });
      if (v > 0.3) for (let j = 1; j < 5; j++) disc(x - d * j * 0.55, z, 0.42 - j * 0.06, '#ffd158', 0.36 * (1 - j / 5), 'add');
      spectral.set(u.id, { x: x, z: z });
    }
    for (const [id, s] of spectral) if (!byId.has(id)) { bursts.push({ x: s.x, z: s.z, t: 0 }); spectral.delete(id); }
    for (let i = bursts.length - 1; i >= 0; i--) { const b = bursts[i]; b.t += dt; sparks(b.x, 1.1, b.z, 12, b.t, 0.7, 5, '#ffe08a', i + 40, 7, 0.15); ring(b.x, b.z, 0.4 + 1.4 * out(b.t / 0.5), 0.14, '#fff0b8', 1 - b.t / 0.6); if (b.t > 0.8) bursts.splice(i, 1); }
  }

  /* --- props --- */
  const L = (g, c, x, y, z, sx, sy, sz, rx, ry, rz) => put(g, c, 1, 'lit', x, y, z, sx, sy, sz, rx, ry, rz);
  const hammer = () => prop('mjolnir', 0, 0, 0, 1.12);
  const REST = 0.95, LEAN = 0.2, TIP = -0.5;   // the planted hammer: height of its head, sunk in the road, and its slant: the carved side looks up at the player
  /* --- animated models: a rigged body with its clips, driven by the time of the power (POWER_MODELS.beasts) --- */
  const BEASTS = from ? from.BEASTS : {};
  const beast = (name, gltf, def) => { gltf.scene.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } }); BEASTS[name] = { gltf: gltf, size: def.size }; };
  function callBeast(name) {
    const B = BEASTS[name]; if (!B) return null;
    const body = THREE.SkeletonUtils.clone(B.gltf.scene), mixer = new THREE.AnimationMixer(body), clips = {}, bones = {}; body.scale.setScalar(B.size); body.traverse(m => { if (m.isBone) bones[m.name] = m; });
    for (const c of B.gltf.animations) { clips[c.name] = mixer.clipAction(c); clips[c.name].setLoop(THREE.LoopOnce, 1); clips[c.name].clampWhenFinished = true; }
    scene.add(body); return { body: body, mixer: mixer, clips: clips, bones: bones, size: B.size };
  }
  function pose(b, clip, t) { for (const k in b.clips) if (k !== clip) b.clips[k].stop(); const a = b.clips[clip].play(); a.paused = false; a.time = Math.min(t, a.getClip().duration - 1e-3); b.mixer.update(0); }
  /* --- a prey carried in the jaws: its weapons fall to the ground at the bite, its limp body is laid between the jaws, which open just enough for it --- */
  const GEAR = /^(Spear|Shield|BowGrip|Bow|String|StringCenter|NockedArrow|Arrow|Hammer|Staff|Club|Cauldron|Axe|Sword|Javelin|Shovel|Sceptre|Weapon|Banner|Pike|Vina|Relic|Vase|Snake|Ring)$/;   // bones of everything a creature carries, at every rank
  const plain = b => b.name.replace(/^mixamorig:?/, '');
  const GAPE = 56 * Math.PI / 180, SHUT = 14 * Math.PI / 180;   // lower jaw under the line of the snout: widest, shut
  const palate = u => 0.052 - 0.283 * (u - 0.04);   // height of the palate at u in front of the hinge (units of the model, measured in Blender)
  const _sm = new THREE.Matrix4(), _sv = new THREE.Vector3(), _st = new THREE.Vector3();
  function skinPoint(k, i, out) {   // world position of a skinned point ; the weights of some models are whole numbers (0 to 255), hence the division
    const S = k.skeleton, I = k.geometry.attributes.skinIndex, G = k.geometry.attributes.skinWeight; let sum = 0; _sv.fromBufferAttribute(k.geometry.attributes.position, i).applyMatrix4(k.bindMatrix); out.set(0, 0, 0);
    for (const c of ['X', 'Y', 'Z', 'W']) { const w = G['get' + c](i); if (!w) continue; const j = I['get' + c](i); sum += w; out.addScaledVector(_st.copy(_sv).applyMatrix4(_sm.multiplyMatrices(S.bones[j].matrixWorld, S.boneInverses[j])), w); }
    return out.divideScalar(sum || 1);
  }
  function takePrey(o, S, d) {
    for (const x of [o.ghost && o.ghost.root].concat(o.flames || [])) if (x) x.userData.aura = true;   // its spirit and its flames go out
    const g = o.group, m = THREE.SkeletonUtils.clone(o.model), auras = []; m.traverse(x => { if (x.userData.aura) auras.push(x); }); for (const x of auras) x.parent.remove(x);
    const q = new THREE.Group(), bones = [], P = { body: q, bones: bones, gear: [] };
    q.name = 'prey'; q.position.copy(g.position); q.quaternion.copy(g.quaternion); q.scale.copy(g.scale); q.add(m); scene.add(q); P.p0 = g.position.clone(); P.q0 = g.quaternion.clone(); P.s0 = g.scale.clone();
    const skins = []; m.traverse(x => { if (x.isBone) bones.push({ b: x, p: x.position.clone(), q: x.quaternion.clone(), s: x.scale.clone() }); if (x.isMesh) { x.frustumCulled = false; if (x.isSkinnedMesh) skins.push(x); } });
    const clip = o.actions && o.actions.death && o.actions.death.getClip();
    if (clip) {   // limp: the last pose of its death
      const X = new THREE.AnimationMixer(m), a = X.clipAction(clip); a.play(); a.time = clip.duration - 1e-3; X.update(0); for (const e of bones) { e.P = e.b.position.clone(); e.Q = e.b.quaternion.clone(); e.S = e.b.scale.clone(); } X.stopAllAction(); X.uncacheRoot(m);
    }
    const carried = new Set(); for (const e of bones) if (GEAR.test(plain(e.b))) e.b.traverse(x => carried.add(x));
    const points = (want, max) => {   // skinned points, world ; want(bone) keeps the points led by such bones
      const out = []; q.updateMatrixWorld(true);
      for (const k of skins) { k.skeleton.update(); const I = k.geometry.attributes.skinIndex, G = k.geometry.attributes.skinWeight, n = I.count, step = Math.max(1, Math.floor(n * skins.length / max)); for (let i = 0; i < n; i += step) { let j = 0, w = -1; for (const c of ['X', 'Y', 'Z', 'W']) { const x = G['get' + c](i); if (x > w) { w = x; j = I['get' + c](i); } } const b = k.skeleton.bones[j]; if (want(b)) out.push([skinPoint(k, i, new THREE.Vector3()), b]); } }
      return out;
    };
    const lay = k => { for (const e of bones) { if (e.free) continue; if (!e.P) continue; e.b.position.lerpVectors(e.p, e.P, k); e.b.quaternion.copy(e.q).slerp(e.Q, k); e.b.scale.lerpVectors(e.s, e.S, k); } }; P.lay = lay;
    lay(1); const inv = P.q0.clone().invert(), pts = points(b => !carried.has(b), 900).map(x => x[0].sub(P.p0).applyQuaternion(inv).toArray()); lay(0); q.updateMatrixWorld(true);
    P.hold = fitJaws(pts, S, d);
    const tops = bones.filter(e => carried.has(e.b)); for (const e of tops) e.free = true;
    const bow = tops.find(e => /^Bow/.test(plain(e.b))), lead = tops.filter(e => { for (let x = e.b.parent; x; x = x.parent) if (carried.has(x)) return false; return true; }), gp = lead.length ? points(b => carried.has(b), 2400) : [];
    for (const e of lead) { if (bow && e !== bow && /^(String|Nocked|Arrow)/.test(plain(e.b))) bow.b.attach(e.b); else scene.attach(e.b); }
    for (const e of lead) if (e.b.parent === scene) {   // each one: middle, thin side, size ; it will lie on its thin side
      const b = e.b; b.updateMatrixWorld(true); const own = new Set(); b.traverse(x => own.add(x)); const M = b.matrixWorld.clone().invert(), box = new THREE.Box3(); let n = 0; for (const x of gp) if (own.has(x[1])) { box.expandByPoint(x[0].clone().applyMatrix4(M)); n++; }
      if (!n) { P.gear.push({ b: b }); continue; }
      const mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).multiply(b.scale), ax = size.x <= size.y && size.x <= size.z ? 0 : size.y <= size.z ? 1 : 2, thin = new THREE.Vector3().setComponent(ax, 1).applyQuaternion(b.quaternion);
      const flat = new THREE.Quaternion().setFromUnitVectors(thin, new THREE.Vector3(0, thin.y < 0 ? -1 : 1, 0)).multiply(b.quaternion); const way = new THREE.Vector3().setComponent(size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2, 1).applyQuaternion(flat); P.gear.push({ b: b, mid: mid.multiply(b.scale), q0: b.quaternion.clone(), q1: flat, yaw: Math.atan2(way.z, way.x), c0: mid.clone().applyQuaternion(b.quaternion).add(b.position), half: size.getComponent(ax) / 2, wide: size.x + size.y + size.z - size.getComponent(ax) - Math.max(size.x, size.y, size.z) });
    }
    return P;
  }
  /* Lays the points (frame of the body) across the jaws: long axis from one side to the other, turned so that the jaws open the least, well in view: near the front teeth, the longer part towards the camera. S = size of the beast, d = side of the power. */
  function fitJaws(pts, S, d) {
    const box = [0, 1, 2].map(i => { let a = 1e9, b = -1e9; for (const p of pts) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); } return [a, b]; }), L = [0, 1, 2].sort((i, j) => box[j][1] - box[j][0] - box[i][1] + box[i][0])[0], B = (L + 1) % 3, C = (L + 2) % 3; let best = null;
    for (let k = 1; k > 0.3; k *= 0.92) {   // too thick for her jaws: crushed as she bites
      for (let i = 0; i < 24; i++) for (const cut of [0.5, 0.42, 0.58, 0.34, 0.66]) {
        const a = i * Math.PI / 12, co = Math.cos(a), si = Math.sin(a), at = mix(box[L][0], box[L][1], cut), sl = []; let u0 = 1e9, u1 = -1e9;   // up = co B + si C ; forward = side x up = co C - si B
        for (const p of pts) if (Math.abs(p[L] - at) * k < 0.15 * S) { const u = (co * p[C] - si * p[B]) * k / S, w = (co * p[B] + si * p[C]) * k / S; sl.push([u, w]); u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
        if (sl.length < 4) continue;
        for (const near of [0.03, 0.08, 0.13, 0.18]) {
          const du = near - u0; let dw = 1e9, open = SHUT; for (const [u, w] of sl) if (u + du < 0.37) dw = Math.min(dw, palate(u + du) - w); dw += 0.008;
          for (const [u, w] of sl) if (u + du < 0.31) open = Math.max(open, Math.atan2(-(w + dw) - 0.008, u + du));
          let behind = 0; for (const p of pts) if ((co * p[C] - si * p[B]) * k / S + du < -0.03) behind++;
          const cost = open + 1.6 * behind / pts.length + 0.7 * Math.abs(cut - 0.5 + 0.1 * d) + 2.5 * Math.max(0, 0.2 - near - (u1 - u0) / 2); if (open <= GAPE && (!best || cost < best.cost)) best = { cost: cost, open: open, k: k, a: a, at: at, du: du, dw: dw };
        }
      }
      if (best) break;
    }
    if (!best) best = { open: GAPE, k: 0.3, a: 0, at: (box[L][0] + box[L][1]) / 2, du: 0.15, dw: -0.05 };
    const e = i => new THREE.Vector3().setComponent(i, 1), co = Math.cos(best.a), si = Math.sin(best.a), up = e(B).multiplyScalar(co).addScaledVector(e(C), si), fw = e(C).multiplyScalar(co).addScaledVector(e(B), -si);
    const R = new THREE.Matrix4().makeBasis(e(L), up, fw).transpose();   // body -> jaws (side, up, forward)
    const off = new THREE.Vector3(-best.at * best.k, best.dw * S, best.du * S), step = Math.max(1, Math.floor(pts.length / 60)); let half = 0; for (const p of pts) half = Math.max(half, Math.abs(p[L] - best.at) * best.k);
    return { open: best.open, k: best.k, q: new THREE.Quaternion().setFromRotationMatrix(R), off: off, half: half, pts: pts.filter((p, i) => i % step === 0).map(p => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(R).multiplyScalar(best.k).add(off)) };
  }
  const _j = [0, 1, 2, 3].map(() => new THREE.Vector3()), _jq = new THREE.Quaternion(), _jp = new THREE.Quaternion();
  function bend(j, axis, a) { j.parent.getWorldQuaternion(_jp); _jq.setFromAxisAngle(axis, a).multiply(_jp).multiply(j.quaternion); j.quaternion.copy(_jp.invert().multiply(_jq)); j.updateMatrixWorld(true); }   // turns a bone about an axis of the world
  /* Every image: the lower jaw never closes further than the prey allows, and the body follows the head. k: 0 where it stood, 1 in the jaws. down: 0 above the ground, 1 on the way into the pit (a long body folds to go through it).
     A thick prey would be pushed into the ground: she then holds her head higher. */
  function carry(P, b, k, down, slip) {   // slip: 0 between the teeth, 1 out of the open jaws, by the front
    const h = P.hold, out1 = 2.1 * (slip || 0), low1 = 0.5 * (slip || 0);
    for (let i = 0; i < 2; i++) {
      const H = _j[0].setFromMatrixPosition(b.bones.Maw.matrixWorld), F = _j[1].setFromMatrixPosition(b.bones.MawTip.matrixWorld).sub(H).normalize(), U = _j[2].setFromMatrixPosition(b.bones.MawTop.matrixWorld).sub(H).normalize(), X = _a.crossVectors(U, F).normalize(); let low = 1e9, far = 1;
      for (const p of h.pts) { const y = H.y + X.y * p.x + U.y * (p.y - low1) + F.y * (p.z + out1); if (y < low) { low = y; far = p.z; } }
      const a = Math.min(0.5, Math.max(0, 0.12 - low) / (1.9 + Math.max(0, far))) * k * (1 - down); if (a < 0.004) break; bend(b.bones.Neck, X, -a);
    }
    const at = (n, v) => v.setFromMatrixPosition(b.bones[n].matrixWorld), H = at('Maw', _j[0]), F = at('MawTip', _j[1]).sub(H).normalize(), U = at('MawTop', _j[2]).sub(H).normalize(), J = at('JawTip', _j[3]).sub(H), X = _a.crossVectors(U, F).normalize(), now = Math.atan2(-J.dot(U), J.dot(F)), want = mix(now, Math.max(now, P.hold.open), k);
    if (want > now) bend(b.bones.Jaw, X, want - now);
    const fit = mix(1, Math.min(1, 1.7 / h.half), down); _g.makeBasis(X, U, F); _q.setFromRotationMatrix(_g).multiply(h.q); _p.copy(h.off).multiplyScalar(fit).applyMatrix4(_g).add(H).addScaledVector(F, out1).addScaledVector(U, -low1);
    P.lay(k); P.body.quaternion.copy(P.q0).slerp(_q, k); P.body.position.copy(P.p0).lerp(_p, k); P.body.scale.copy(P.s0).multiplyScalar(mix(1, h.k, k) * fit);
  }
  function dropGear(P, t, hx, hz, jx, jz, gone, back) {   // t: since the bite ; back: 0 on the ground, 1 in its hands again (a survivor) ; thrown to both sides of her head, along it, so that nothing crosses her ; they sink when the pit closes
    const ahead = Math.atan2(jz - hz, jx - hx), used = {};
    P.gear.forEach((e, i) => {
      if (!e.mid) { e.b.scale.setScalar(1e-4); return; }
      if (!e.to) {
        const lat = (e.c0.z - hz) * Math.cos(ahead) - (e.c0.x - hx) * Math.sin(ahead), side = lat < 0 ? -1 : 1, n = used[side] = (used[side] || 0) + 1, a = 3.6 + 0.6 * n + 0.5 * rnd(i + 3), w = side * (1.5 + 0.8 * n + e.wide / 2);
        e.to = [hx + Math.cos(ahead) * a - Math.sin(ahead) * w, hz + Math.sin(ahead) * a + Math.cos(ahead) * w]; e.v = 2.2 + rnd(i); e.T = (e.v + Math.sqrt(e.v * e.v + 44 * Math.max(0, e.c0.y - e.half))) / 22;
        let y = e.yaw - ahead + 0.35 * (rnd(i + 7) - 0.5); y -= Math.PI * Math.round(y / Math.PI); e.q1.premultiply(_jq.setFromAxisAngle(_a.set(0, 1, 0), y));
      }
      const k = Math.min(1, t / e.T), y = k < 1 ? e.c0.y + e.v * t - 11 * t * t : e.half + 0.05 + 0.16 * Math.abs(Math.sin(Math.min(1, (t - e.T) / 0.22) * Math.PI)), b = e.b;
      const h = 1 - Math.pow(1 - k, 5); b.quaternion.copy(e.q0).slerp(e.q1, h); b.position.set(mix(e.c0.x, e.to[0], h), Math.max(y, e.half + 0.05) - gone * (2 * e.half + 0.4), mix(e.c0.z, e.to[1], h)).sub(_a.copy(e.mid).applyQuaternion(b.quaternion));
      if (back > 0) { b.quaternion.slerp(e.q0, back); _a.copy(e.mid).applyQuaternion(e.q0).negate().add(e.c0); b.position.lerp(_a, back); }
      dust(e.to[0], e.to[1], 0.6, t - e.T, 0.4, '#d8cdb4', 3, 40 + i);
    });
  }
  /* A survivor put down: out of her jaws, the body stands up where the creature is. k: 0 as it leaves them, 1 standing. */
  function putDown(P, g, k) {
    if (!P.p1) { P.p1 = P.body.position.clone(); P.q1 = P.body.quaternion.clone(); P.s1 = P.body.scale.clone(); }
    P.lay(1 - k); P.body.position.lerpVectors(P.p1, g.position, k); P.body.quaternion.copy(P.q1).slerp(g.quaternion, k); P.body.scale.lerpVectors(P.s1, g.scale, k);
  }
  const showBody = (id, on) => { const o = bodyOf(id); if (o) for (const x of [o.model, o.ghost && o.ghost.root].concat(o.flames || [])) if (x) x.visible = on; };   // the creature itself, hidden while its double is in her jaws
  const LET = 1.62, SLID = 1.8, DOOM = 1.42;   // clip Release: the jaws are open, the prey has slipped out ; until DOOM it is the clip Thrash
  const freePrey = P => { for (const e of P.gear) scene.remove(e.b); freeSkin(P.body); };
  const freeSkin = o => { scene.remove(o); o.traverse(m => { if (m.isSkinnedMesh) m.skeleton.dispose(); }); };

  /* =====================================================================
   * One entry per power. v = view: { p, d, age, phase, pt (time in phase), gone (time since removed, or null), ev (recent events, .t = age) }
   * fade = how long the view outlives the simulation object.
   * ===================================================================== */
  const evs = (v, k) => v.ev.filter(e => e.k === k);
  const FX3 = {};

  /* ---- Asgard */
  /* Discharges of the planted hammer, for Thor's three spells: it opens to the edge of its zone, one bolt per enemy struck, then from one to the next. */
  const glare = v => { let k = 1 - f(v.land, 0.2, 1.1); for (const e of evs(v, 'spark')) k = Math.max(k, 1 - e.t / 0.45); return k * (v.gone == null ? 1 : 0); };   // light in the cracks: at the blow, then at each discharge
  function discharges(v, X, Z) {
    for (const e of evs(v, 'spark')) {
      if (e.t > 0.4) continue; const k = 1 - e.t / 0.4, R = CFG.mjolnir.sparkR * MAP.sx;
      ring(X, Z, R * out(e.t / 0.22), 0.16, '#d9f4ff', 0.9 * k); disc(X, Z, R, '#58c0ff', 0.14 * k, 'add');
      const struck = (b, i) => { tint(b.o, '#4fb8f0', 0.5 * k); sparks(b.x, b.mid, b.z, 5, e.t, 0.4, 4, '#bff0ff', e.n + i, 10, 0.1); };
      e.b.forEach((b, i) => { bolt(X, 2.4, Z, b.x, b.mid, b.z, e.n * 5 + i, 0.09 * k + 0.02, '#6fcff5', 0.5, 6); struck(b, i); });
      (e.links || []).forEach(([a, b], i) => { if (e.t < 0.035 * i) return; bolt(a ? a.x : X, a ? a.mid : 2.4, a ? a.z : Z, b.x, b.mid, b.z, e.n * 7 + i, 0.12 * k + 0.02, '#8fe0ff', 0.6, 6); ring(b.x, b.z, b.r + 0.3, 0.1, '#d9f4ff', k); struck(b, i + 40); });
    }
  }
  function struckBy(v, e) { e.b = (e.to || []).map(where).filter(Boolean); e.links = (e.chain || []).map(([a, b]) => [a == null ? null : where(a), where(b)]).filter(l => l[1]); }   // chain: the jumps of the lightning
  FX3.thorfall = FX3.thorchain = { fade: 1.2,   // falls from the sky, stays planted, goes back up
    phase(v) { if (v.phase === 'stuck') v.land = 0; if (v.phase === 'rise') { addShake(3); v.left = 0; } },
    event: struckBy,
    draw(v, p, dt) {
      const X = wx(p.x), Z = wz(p.y), R = p.r * MAP.sx, g = v.gone, F = CFG.thorfall, sky = 24;
      if (v.land != null) v.land += dt; if (v.left != null) v.left += dt;
      if (g == null) {
        const st = p.phase === 'stuck', k = p.phase === 'fall' ? 1 - cl(p.t / F.fall) : 1 - cl(p.t / F.rise), y = st ? REST : p.phase === 'fall' ? mix(sky, REST, k * k) : mix(REST, sky, inn(k)), warn = st ? 1 - f(p.left, 0, 0.6) : 0;
        enter(X, y + 0.25 * warn, Z, TIP, 0.3, Math.PI + LEAN + Math.sin(T * 60) * 0.06 * warn, 1.3); hammer(); leave(); lamp(X, Math.min(y, 6) + 2, Z + 2.2, '#7fd8ff', st ? 1.3 + 0.4 * Math.sin(T * 40) : 2.4, 13);
        if (st) for (let i = 0; i < 4; i++) { const q = i * 1.6 + Math.floor(T * 5) * 0.9; bolt(X, 1.9, Z, X + Math.cos(q) * 3, 0.15, Z + Math.sin(q) * 2.7, i + 9, 0.055, '#6fcff5', 0.4, 4); }
        else {
          for (let i = 0; i < 3; i++) bolt(X + (i - 1) * 0.5, y + 1, Z, X + (i - 1) * 0.9, y + 6 + i, Z, i + 1 + Math.floor(T * 20), 0.08, '#6fcff5', 0.5, 5);
          if (p.phase === 'fall') { ring(X, Z, R, 0.16, '#d9f4ff', 0.9); ring(X, Z, R * (1 - k), 0.12, '#9fe4ff', 0.8); disc(X, Z, R, '#58c0ff', 0.1 + 0.18 * k, 'add'); }
          else bolt(X, 0.2, Z, X, y, Z, 4 + Math.floor(T * 20), 0.12 * (1 - k) + 0.03, '#6fcff5', 0.6, 9);
        }
      }
      if (v.land != null) {
        crater(X, Z, 2.4, back(v.land / 0.2) * (1 - (g == null ? 0 : f(g, 0.2, 1.1))), glare(v)); ring(X, Z, R * out(v.land / 0.3), 0.45, '#d9f4ff', 0.9 * (1 - f(v.land, 0.1, 0.55)));
        dust(X, Z, 4, v.land, 1, '#d8cdb4', 12, 3); sparks(X, 0.5, Z, 16, v.land, 0.9, 7, '#8b7f6d', 4, 14, 0.2, 'lit'); if (v.left != null) dust(X, Z, 2.6, v.left, 0.7, '#d8cdb4', 9, 8);
      }
      for (const e of evs(v, 'hit')) if (e.t < 0.5) for (const b of e.b) tint(b.o, '#d9f4ff', 0.6 * (1 - e.t / 0.5));
      discharges(v, X, Z);
    } };
  FX3.mjolnir = { fade: 1.4,
    phase(v) { if (v.phase === 'stuck') v.land = 0; if (v.phase === 'back') { addShake(3); v.left = 0; } },
    event(v, e) { e.a = where(e.id); struckBy(v, e); },
    draw(v, p, dt) {
      const d = v.d, X0 = wx(p.x0), TX = wx(p.tx), Z = wz(p.y), span = Math.abs(TX - X0) || 1, g = v.gone;
      if (v.land != null) v.land += dt; if (v.left != null) v.left += dt;
      if (g == null) {
        const st = p.phase === 'stuck', x = st ? TX : wx(p.x), k = cl(Math.abs(x - X0) / span), s = p.phase === 'out' ? -d : d;
        const y = st ? REST : p.phase === 'out' ? mix(4.2, 1.5, out(k * 1.6)) : 1.5 + 2.8 * inn(1 - k), warn = st ? 1 - f(p.left, 0, 0.8) : 0;
        if (st) enter(x, y + 0.25 * warn, Z, TIP, 0.3, Math.PI + LEAN + Math.sin(T * 60) * 0.06 * warn, 1.3); else enter(x, y, Z, 0, 0, s * T * 26, 1.15); hammer(); leave();
        lamp(x, y + 2, Z + 2.2, '#7fd8ff', st ? 1.3 + 0.4 * Math.sin(T * 40) : 2.4, 13);
        if (st) for (let i = 0; i < 4; i++) { const q = i * 1.6 + Math.floor(T * 5) * 0.9; bolt(TX, 1.9, Z, TX + Math.cos(q) * 3, 0.15, Z + Math.sin(q) * 2.7, i + 9, 0.055, '#6fcff5', 0.4, 4); }
        else {
          for (let i = 0; i < 3; i++) bolt(x, y, Z, x + s * Math.min(4 + i * 1.4, Math.abs(x - (p.phase === 'out' ? X0 : TX)) + 1), y + (rnd(i + 3) - 0.5) * 1.4, Z + i - 1, i + 1, 0.07, '#6fcff5', 0.5);
          ring(x, Z, 1.9, 0.2, '#9fe4ff', 0.7); for (let i = 0; i < 9; i++) disc(x + s * (i + 0.6), Z, 0.8 - i * 0.07, '#6fc4f0', 0.3 * (1 - i / 9), 'add');
        }
      } else ring(X0, Z, 3.4 * out(g / 0.5), 0.3, '#d9f4ff', 1 - g / 0.5);
      if (v.land != null) {
        crater(TX, Z, 2.4, back(v.land / 0.2) * (1 - (g == null ? 0 : f(g, 0.3, 1.3))), glare(v)); ring(TX, Z, 1 + 6 * out(v.land / 0.55), 0.45, '#d9f4ff', 0.8 * (1 - f(v.land, 0, 0.55)));
        dust(TX, Z, 4, v.land, 1, '#d8cdb4', 12, 3); sparks(TX, 0.5, Z, 16, v.land, 0.9, 7, '#8b7f6d', 4, 14, 0.2, 'lit'); if (v.left != null) dust(TX, Z, 2.6, v.left, 0.7, '#d8cdb4', 9, 8);
      }
      discharges(v, TX, Z);
      for (const e of evs(v, 'hit')) {
        if (!e.a || e.t > 0.55) continue; const k = 1 - e.t / 0.55, a = e.a;
        tint(a.o, '#4fb8f0', 0.5 * k); sparks(a.x, 1.2, a.z, 9, e.t, 0.5, 5, '#bff0ff', e.n + 20, 10, 0.12); disc(a.x, a.z, 2.1, '#58c0ff', 0.16 * k, 'add'); ring(a.x, a.z, 2.1, 0.12, '#d9f4ff', k);
        e.b.forEach((b, i) => { tint(b.o, '#4fb8f0', 0.4 * k); bolt(a.x, a.mid, a.z, b.x, b.mid, b.z, e.n * 3 + i, 0.06 * k + 0.02, '#6fcff5', 0.4, 5); });
      }
    } };
  function drawAim(a) {   // the player is stretching the throw
    const d = a.side === 'left' ? 1 : -1, s = W.players[a.side].sanctuaire, X = wx(s.x) + d * 2.3, Z = wz(s.y), TX = wx(a.x), n = Math.min(120, Math.floor((TX - X) * d / 0.8)), c = '#bff0ff', pull = cl(a.pull);
    for (let i = 0; i < n; i++) disc(X + d * (0.7 + i * 0.8 + (T * 2 % 0.8)), Z, 0.15, c, 0.9);
    ring(TX, Z, 1.9, 0.17, c, 1); disc(TX, Z, 1.9, '#58c0ff', 0.22); disc(TX, Z, 0.3, c, 1);
    enter(X, 4.6 + 0.1 * Math.sin(T * 8), Z, 0, 0.3, d * (-0.5 * pull + Math.sin(T * 50) * 0.03 * pull), 0.95 + 0.15 * pull); hammer(); leave();
    if (pull > 0.3) for (let i = 0; i < 2; i++) { const q = Math.floor(T * 9) * 2.1 + i * 3; bolt(X, 4.6, Z, X + Math.cos(q) * 2.1, 4.6 + Math.sin(q) * 1.8, Z + 0.8, i + 5, 0.05, '#6fcff5', 0.35, 4); }
  }

  const SOUL = 1.3;   // time for a soul to reach the hall
  FX3.elus = { fade: 1.6,
    phase(v) { if (v.phase === 'charge') addShake(3); },
    event(v, e) {
      if (e.k !== 'soul') return; e.X = wx(e.x); e.Z = wz(e.y); const o = bodyOf(e.id);
      if (o && o.model) { e.body = new THREE.Group(); const m = THREE.SkeletonUtils.clone(o.model); gild(m); e.body.add(m); e.body.visible = false; scene.add(e.body); }
    },
    drop(v, e) { if (e.body) { scene.remove(e.body); e.body.traverse(m => { if (m.isSkinnedMesh) m.skeleton.dispose(); }); e.body = null; } },
    draw(v, p) {
      const d = v.d, gx = wx(p.x), Z = wz(p.y), op = out(v.age / 0.6) * (v.gone == null ? 1 : 1 - f(v.gone, 0.6, 1.3)), charge = v.phase === 'charge', bl = charge ? 1 - f(v.pt, 0.3, 1.1) : 0;
      lamp(gx + d * 2, 2.5, Z + 1.5, '#ffcf5a', 1.6 * op + 3 * bl, 20);
      const wide = out(f(v.age, 0.15, 0.9)) * (v.gone == null ? 1 : 1 - io(f(v.gone, 0.1, 0.7))) * 1.95, rise = back(v.age / 0.35) * (v.gone == null ? 1 : 1 - inn(f(v.gone, 0.8, 1.3)));   // the doors of the hall swing open on its light
      if (rise > 0.01) { enter(gx + d * 0.5, 0, Z, 0, d > 0 ? 0 : Math.PI, 0, 1, rise, 1); prop('valhalla_frame', 0, 0, 0); prop('valhalla_leaf', 0, 0, 1.5, 1, 1, 1, 0, -wide, 0); prop('valhalla_leaf', 0, 0, -1.5, 1, 1, 1, 0, Math.PI + wide, 0); leave(); }
      for (let i = 0; i < 4; i++) put('box', i ? '#ffc04a' : '#fff0c0', (0.2 + 0.12 * bl) * op, 'add', gx + d * (0.45 + i * 0.2), 1.55, Z, 0.06, 3.1 - i * 0.1, 2.9 - i * 0.2);
      disc(gx + d * 2.4, Z, 3.4 * op, '#ffcf5a', (0.3 + 0.35 * bl) * op, 'add'); ring(gx + d * 2.4, Z, 3.4 * op, 0.16, '#fff0b8', 0.8 * op);
      if (charge) ring(gx + d * 2, Z, 14 * out(v.pt / 0.9), 0.7, '#ffe9a0', 0.7 * (1 - f(v.pt, 0, 0.9)));
      let flying = 0;
      for (const e of evs(v, 'soul')) {
        const t = e.t, k = f(t, 0.5, SOUL), x = mix(e.X, gx, io(k)), z = mix(e.Z, Z, io(k)), y = 1.3 * f(t, 0, 0.5) + Math.sin(k * Math.PI) * 1.8; if (t < SOUL) flying++;
        if (t < 1) { const q = 1 - f(t, 0.4, 1); put('cyl', '#ffe08a', 0.2 * q, 'add', e.X, 4, e.Z, 0.42, 8, 0.42); put('cyl', '#fff6d0', 0.4 * q, 'add', e.X, 4, e.Z, 0.12, 8, 0.12); ring(e.X, e.Z, 0.4 + 1.2 * out(t / 0.5), 0.14, '#fff0b8', q); sparks(e.X, 0.4, e.Z, 7, t, 0.9, 3, '#ffe08a', e.n + 3, 1, 0.1); }
        if (e.body) { e.body.visible = t < SOUL; e.body.position.set(x, y, z); e.body.scale.setScalar(1 - 0.8 * f(t, SOUL - 0.2, SOUL)); if (t >= SOUL) this.drop(v, e); }
        if (t < SOUL && t > 0.3) for (let j = e.body ? 1 : 0; j < 5; j++) { const q = io(cl(k - j * 0.05)); put('oct', '#ffe9a0', 0.8 - j * 0.15, 'glow', mix(e.X, gx, q), y + 0.9, mix(e.Z, Z, q), 0.2 - j * 0.03, 0.2 - j * 0.03, 0.2 - j * 0.03); }
      }
      const n = p.cap, on = p.souls - flying, sx = wx(W.players[p.side].sanctuaire.x), fade = charge ? 1 - f(v.pt, 0, 0.35) : op;   // one golden shield of the roof of Valhalla per place
      for (let i = 0; i < n; i++) { const w = v.lit || (v.lit = []), lit = i < on; w[i] = lit ? (w[i] || 0) + 1 / 60 : 0; const pop = lit ? 1 + 0.5 * (1 - f(w[i], 0, 0.35)) : 1; prop('valhalla_shield', sx + d * (i - (n - 1) / 2) * 1.02, 6.6 + (lit ? Math.sin(T * 3 + i) * 0.06 : 0), Z, 0.44 * pop, 0.44 * pop, 0.44 * pop, -0.72, 0, lit ? 0 : 0.4, lit ? '#ffffff' : '#a39a90', fade * (lit ? 1 : 0.8)); if (lit) facing('disc', sx + d * (i - (n - 1) / 2) * 1.02, 6.6, Z - 0.2, 0.75 * pop, '#ffcf5a', 0.22 * fade, 'add'); }
    } };

  /* Ribbon of silk: one soft band along the points P (x, y, z, twist), pale in the middle, lilac on its hems */
  const SILK = 900; let silkMat = null;
  function buildSilk() {
    const g = new THREE.BufferGeometry(), I = [], C = new Float32Array(SILK * 12), tone = ['#9a78dc', '#f3eaff', '#ffffff', '#a98be6'];
    for (let i = 0; i < SILK; i++) for (let k = 0; k < 4; k++) { color(tone[k]).toArray(C, (i * 4 + k) * 3); if (k < 3 && i < SILK - 1) { const a = i * 4 + k; I.push(a, a + 1, a + 5, a, a + 5, a + 4); } }
    for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(SILK * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
    if (!silkMat) silkMat = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 40, specular: 0x8f7fc0, emissive: 0x5a4a86 });
    const m = new THREE.Mesh(g, silkMat); m.frustumCulled = false; m.castShadow = true; return m;
  }
  function drawSilk(v, P, from, to, w) {   // from..to = points shown
    if (!v.silk) { v.silk = buildSilk(); scene.add(v.silk); } const g = v.silk.geometry, A = g.attributes.position.array, N = g.attributes.normal.array, n = Math.min(P.length, SILK); to = Math.min(to, n - 1);
    v.silk.visible = to > from; if (to <= from) return;
    for (let i = from; i <= to; i++) {
      const p = P[i], a = P[Math.max(from, i - 1)], b = P[Math.min(to, i + 1)]; _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); _c.crossVectors(_a, UP); if (_c.lengthSq() < 1e-4) _c.set(0, 0, 1); _c.normalize(); _b.crossVectors(_c, _a);
      const t = p[3] || 0, co = Math.cos(t), si = Math.sin(t), end = i - from < 3 ? (i - from + 0.3) / 3.3 : 1;
      for (let k = 0; k < 4; k++) { const e = [-1, -0.62, 0.62, 1][k] * w * end, q = (i * 4 + k) * 3; A[q] = p[0] + (_b.x * co + _c.x * si) * e; A[q + 1] = p[1] + (_b.y * co + _c.y * si) * e; A[q + 2] = p[2] + (_b.z * co + _c.z * si) * e; N[q] = _c.x * co - _b.x * si; N[q + 1] = _c.y * co - _b.y * si; N[q + 2] = _c.z * co - _b.z * si; }
    }
    g.setDrawRange(from * 18, (to - from) * 18); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  /* The ribbon around a captive, q = 0..1. Drawn by hand from his id: one or two turns and a half, up or down, slanted loops that cross, uneven steps */
  function tied(u, i, d, pull) {
    const R = k => rnd((u.id || i) * 13 + k), st = R(1) < 0.5 ? 1 : -1, turns = (R(2) < 0.45 ? 1.5 : 2.5) + (R(3) - 0.5) * 0.3, dir = R(4) < 0.5 ? 1 : -1, slant = 0.22 + 0.4 * R(5), lean = R(6) * PI2, span = u.h * (0.3 + 0.24 * R(7)), mid = u.mid + (0.1 + (R(8) - 0.5) * 0.14) * u.h, r = u.r * (0.68 - 0.1 * pull), a0 = (d > 0 ? Math.PI : 0) + (R(9) - 0.5) * 0.9;
    return q => {
      const w = q + 0.09 * Math.sin(q * PI2 + R(10) * PI2) - 0.09 * Math.sin(R(10) * PI2), a = a0 + st * w * PI2 * turns, k = r * (1 + 0.13 * Math.sin(a * 1.4 + R(11) * PI2));
      return [u.x + Math.cos(a) * k, Math.max(0.15, mid + dir * (w - 0.5 + 0.12 * Math.sin(q * 9 + R(12) * PI2)) * span + k * slant * Math.cos(a - lean - q * 2.6) + 0.03 * Math.sin(T * 3 + i)), u.z + Math.sin(a) * k, 0.2 * Math.sin(a * 2) + 0.45 * Math.sin(q * 5 + R(13) * PI2)];
    };
  }
  FX3.gleipnir = { fade: 0.35,
    close(v) { if (v.silk) { scene.remove(v.silk); v.silk.geometry.dispose(); v.silk = null; } },
    event(v, e) { e.at = v.live ? Math.max(0, v.live.findIndex(q => q.id === e.id)) : 0; },
    phase(v) { v.pulse = null; },
    draw(v, p) {
      const S = v.live = p.ids.map(id => { const q = byId.has(id) && where(id); if (q) q.id = id; return q; }).filter(Boolean); if (!S.length) return;
      const d = v.d, pull = v.phase === 'pulled' ? io(v.pt / 0.5) : 0, PX = wx(p.x), PZ = wz(p.y), P = [], stop = [], thin = v.gone == null ? 1 : 1 - v.gone / 0.35;
      const wrap = S.map((u, i) => tied(u, i, d, pull)), g0 = wrap[0](0);
      for (let j = 0; j < 14; j++) { const q = j / 14; P.push([mix(g0[0] - d * 8, g0[0], q), mix(3.4, g0[1], q) + Math.sin(q * 7 - T * 5) * 0.3 * (1 - q), g0[2] - 0.6 * (1 - q), Math.sin(q * 6 + T * 3) * 0.9 * (1 - q)]); }   // the free end, floating behind
      S.forEach((u, i) => {   // around each body, then on to the next one
        for (let j = 0; j <= 44; j++) P.push(wrap[i](j / 44)); stop.push(P.length - 23);
        if (S[i + 1]) { const e = P[P.length - 1], g = wrap[i + 1](0), sag = 0.15 + 0.55 * rnd(i * 5 + 2); for (let j = 1; j < 10; j++) { const q = j / 10; P.push([mix(e[0], g[0], q), mix(e[1], g[1], q) + Math.sin(q * Math.PI) * sag * (1 - pull), mix(e[2], g[2], q) + Math.sin(q * PI2 + T * 2 + i) * 0.2 * (1 - pull), Math.sin(q * Math.PI) * 1.3 * (i % 2 ? 1 : -1)]); } }
      });
      const end = P.length - 1;
      if (pull > 0) for (let j = 0; j <= 60; j++) { const a = j / 60 * PI2 * 2.5, r = mix(5.5, 2.05, pull) * (1 + 0.07 * Math.sin(a * 1.7 + 1)); P.push([PX + Math.cos(a) * r, 1.35 + (j / 60 - 0.5) * 0.7 + 0.42 * Math.cos(a - 0.8 - j * 0.045), PZ + Math.sin(a) * r, 0.15 * Math.sin(a * 2) + 0.4 * Math.sin(j * 0.11)]); }
      const tie = f(v.age, 0, 0.35 + 0.16 * S.length), head = pull > 0 ? end + Math.floor(60 * f(v.pt, 0, 0.45)) : Math.max(1, Math.floor(tie * end));
      drawSilk(v, P, tie < 1 ? 0 : Math.min(13, Math.floor(14 * f(v.age, 0.35 + 0.16 * S.length, 0.9 + 0.16 * S.length))), head, 0.17 * thin);   // once tied, the free end follows
      S.forEach((u, i) => { const k = back(f(head, stop[i] + 8, stop[i] + 22)) * thin; if (k > 0.02) { const R = n => rnd((u.id || i) * 13 + n) - 0.5, a = Math.PI / 2 + 1.7 * R(20), z = (0.72 + 0.24 * R(21)) * k; prop('gleipnir_knot', u.x + Math.cos(a) * u.r * 0.74, u.mid + 0.3 + 0.5 * u.h * 0.6 * R(22), u.z + Math.sin(a) * u.r * 0.74, z, z, z, -0.6, Math.PI / 2 - a, 1.1 * R(23) + 0.06 * Math.sin(T * 4 + i)); } });
      if (tie < 1) { const e = P[head]; put('oct', '#ffffff', 1, 'glow', e[0], e[1], e[2], 0.28, 0.28, 0.28); lamp(e[0], e[1] + 0.6, e[2], '#cdb4ff', 1.8, 9); }
      for (const e of evs(v, 'echo')) {   // the blow runs along the ribbon, both ways from the one who was hit
        const q = e.t / 0.55, o = stop[Math.min(e.at, stop.length - 1)]; if (q >= 1.4) continue;
        for (const w of [-1, 1]) for (let j = 0; j < 7; j++) { const i = Math.round(o + w * (q * end - j * 2)); if (i < 1 || i > end || (i - o) * w < 0) continue; const s = 0.26 - j * 0.025; put('ico', j ? '#ff7a5c' : '#fff0d0', 1 - j / 8, 'glow', P[i][0], P[i][1], P[i][2], s * 0.8, s * 0.8, s * 0.8); }
        S.forEach((u, i) => { const a = e.t - 0.55 * Math.abs(stop[i] - o) / end; if (a < 0) return; tint(u.o, '#ff5a3a', 1 - a / 0.35); sparks(u.x, u.mid, u.z, 7, a, 0.4, 4, '#ff9a6a', i + e.n * 9, 9, 0.12); });
      }
      if (pull > 0) { const t = v.pt - 0.45; if (t > 0) { ring(PX, PZ, 5 * out(t / 0.55), 0.35, '#d9c8ff', 0.9 * (1 - t / 0.55)); dust(PX, PZ, 3, t, 0.8, '#d8cdb4', 12, 3); if (t < 0.35) S.forEach(u => tint(u.o, '#cdb4ff', 0.6 * (1 - t / 0.35))); } }
    } };

  /* ---- Svarga: attributes only, never a god's body */
  const FALL = 0.33;
  FX3.vajra = { fade: 2.2,
    phase(v) { if (v.phase === 'burst') addShake(6); },
    event(v, e) { if (e.k === 'hit') { v.beads = (v.beads || 0) + 1; e.X = wx(e.x); e.Z = wz(e.y); } else if (e.k === 'heal') e.b = (e.ids || []).map(where).filter(Boolean); },
    draw(v, p, dt) {
      const q = where(p.target); if (q) v.q = q; const u = v.q || { x: wx(p.x), z: wz(p.y), h: 2.2, mid: 1.1, r: 0.9 }, cx = u.x, cz = u.z, burst = v.phase === 'burst';
      v.fill = v.fill == null ? 0 : v.fill + (p.fill - v.fill) * Math.min(1, dt * 9); const S = v.fill;
      if (!burst) {
        const on = out(v.age / 0.8), N = 54, R = u.r * 1.1 + 0.3 + S * 0.7, H = Math.max(2.4, u.h * 1.1), w = 0.27 + 0.2 * S; let a0 = null;
        const at = i => { const k = i / N * on, a = k * 2.5 * PI2 + T * 0.7, r = R * (1 - k * 0.16) + 0.75 * inn(f(i, N - 9, N)), y = 0.25 + w * 0.6 + k * H + 0.55 * io(f(i, N - 9, N)) + 0.05 * Math.sin(i * 0.5 - T * 4); return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };   // the neck leaves the coil and rises
        for (let i = 0; i <= N; i++) { const e = at(i); if (a0) limb('vritra_body', a0, e, e[0] - cx, 0.35 * Math.hypot(e[0] - cx, e[2] - cz), e[2] - cz, w * (i < 16 ? 0.12 + 0.88 * Math.sqrt(i / 16) : i > N - 8 ? 1 - 0.16 * f(i, N - 8, N) : 1), 1.25); a0 = e; }
        const e = at(N), b = at(N - 2), gape = 0.06 * Math.sin(T * 5); prop('vritra_head', e[0], e[1] + 0.02, e[2], 0.98 + S * 0.42, null, null, 0.3 + gape, Math.atan2(e[0] - b[0], e[2] - b[2]), 0.05 * Math.sin(T * 3));
        put('ball', '#4fb4ea', 0.16 + 0.3 * S, 'fade', cx, H * 0.46, cz, R * 0.93 * on, H * 0.52 * on, R * 0.93 * on, 0, T * 0.5); disc(cx, cz, (R + 0.8) * on, '#174a80', 0.45);
        const n = Math.min(12, v.beads || 0); for (let i = 0; i < n; i++) { const a = i * 0.9 + T; put('oct', '#dff8ff', 1, 'glow', cx + Math.cos(a) * (R + 0.7), 1.2 + (i % 3) * 0.8, cz + Math.sin(a) * (R + 0.7), 0.17, 0.17, 0.17); }
        lamp(cx, H * 0.7, cz + 2.6, '#58c0ff', 0.6 + 1.5 * S, 11);
        for (const h of evs(v, 'hit')) { const k = h.t / 0.3; if (k < 1) put('ico', '#c9f3ff', 1, 'glow', mix(h.X, cx, k), 1.4 + Math.sin(k * Math.PI) * 0.8, mix(h.Z, cz, k), 0.24, 0.24, 0.24); }
      }
      if (burst || v.phase === 'fall') {
        const t = burst ? v.pt : v.pt - FALL, s = 1.35 * (1 - f(t, 1.2, 1.6));
        if (s > 0.01) { enter(cx, t < 0 ? mix(17, 3.9, inn(1 + t / FALL)) : 3.9 + 0.2 * Math.sin(T * 5), cz, 0, T * 5, 0, s); prop('vajra', 0, 0, 0); leave(); }
        if (t < 0.35) for (let i = 0; i < 3; i++) bolt(cx + (i - 1) * 0.7, 19, cz - 1, cx, 2.7, cz, i + 3, 0.09, '#ffc23a', 0.9, 7); lamp(cx, 4, cz + 2.5, '#ffd58a', 1.5 * (1 - f(t, 0, 0.95)), 20);
      }
      if (!burst) return;
      const t = v.pt, k = f(t, 0, 1), RR = Math.max(3, p.r * MAP.sx), R = 1 + (RR - 1) * out(k), h = 2.5 * Math.pow(1 - k, 0.8), m = Math.round(12 + RR * 2.6);
      disc(cx, cz, R, '#2f8fd0', 0.55 * (1 - f(t, 0.95, 1.95)));
      if (h > 0.05) for (let i = 0; i < m; i++) { const a = i / m * PI2, H = h * (0.75 + 0.4 * rnd(i)), x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, s = 0.42 * (0.6 + 0.5 * rnd(i + 9)) * (1 - k * 0.6); if (i % 2) put('ball', '#f4ffff', 1, 'soft', x + Math.cos(a) * 0.7, H * 1.15 + 0.3 * rnd(i + 3), z + Math.sin(a) * 0.7, s * 0.3, s * 0.3, s * 0.3); }
      if (h > 0.05) { const n = Math.max(8, Math.round(PI2 * R / 2.1)), w = PI2 * R / n * 1.03; for (const [q, y, o2, l] of [[1, 1, 1, 0], [0.86, 0.62, 1, 0.5]]) for (let i = 0; i < n; i++) { const a = (i + l) / n * PI2, tw = i % 2 ? 1 : 0.86; prop('splash', cx + Math.cos(a) * R * q, 0, cz + Math.sin(a) * R * q, (1.1 + 0.5 * h) * q, h * y * 1.25, w * q, 0, -a, 0); } }
      sparks(cx, 2, cz, 34, t, 1.3, 9, '#8fdcff', 5, 11, 0.2);
      if (t > 0.35) for (let i = 0; i < 46; i++) { const q2 = (T * 1.6 + rnd(i)) % 1, a = rnd(i + 60) * PI2, r = Math.sqrt(rnd(i + 90)) * RR; put('box', '#bfeaff', 0.8 * (1 - f(t, 1.4, 2.1)), 'glow', cx + Math.cos(a) * r, 7 * (1 - q2), cz + Math.sin(a) * r, 0.045, 0.6, 0.045); }
      for (const e of evs(v, 'heal')) e.b.forEach((u, i) => { const q3 = f(e.t, i * 0.06, 1.2 + i * 0.06); if (q3 <= 0 || q3 >= 1) return; tint(u.o, '#3fe0b0', 0.55 * Math.sin(q3 * Math.PI)); ring(u.x, u.z, 0.7 + 0.5 * q3, 0.12, '#8dffd8', 1 - q3); for (let j = 0; j < 4; j++) { const r = (q3 * 1.6 + j * 0.25) % 1; plus(u.x + (j - 1.5) * 0.35, 0.6 + r * 2, u.z + 0.5, 0.32, '#8dffd8', (1 - r) * (1 - q3)); } });
    } };

  /* ---- Dance of Shiva. The god is never shown: his ankles ring from print to print, his drum and his flame turn in his hands ; the crescent of his hair is seen only when it strikes.
   * Every beat is a figure: `lame` the crescent grows and mows the circle, `souffle` his hair comes loose and blows, `talon` his heel breaks the ground, `final` all three and a pillar of fire. */
  const WIND = '#dff4ff', MOON = '#eaf2ff';
  /* One sole on the ground. s: { x, z, r, ry, left, t, stay, m, big, n } */
  function danceStep(s, dt) {
    s.t += dt; const o = 1 - f(s.t, s.stay, s.stay + 0.6); if (o <= 0) return;
    const k = out(s.t / 0.16), y = 0.06 + (1 - k) * s.r * 0.9, hot = 1 - f(s.t, 0.1, 0.9), r = s.r * (1.25 - 0.25 * k);
    prop('shiva_foot', s.x, y, s.z, r, r * 1.5, r * (s.left ? -1 : 1), 0, s.ry, 0, hot > 0.3 ? '#ffd9a0' : '#ffc07a', o * (0.35 + 0.65 * k));
    if (s.big) { dust(s.x, s.z, s.r * 0.9, s.t - 0.1, 0.7, '#c9b59a', 14, 60 + s.n); return; }
    dust(s.x, s.z, 1, s.t, 0.3, '#e9dcc4', 4, s.n);
  }
  /* An arc of light left by a blade: it ends at the angle a, `len` radians long, thinner and fainter behind. */
  function slash(x, y, z, r, a, len, w, o) {
    const n = Math.max(8, Math.round(len * (6 + r * 1.1))); let X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r;
    for (let i = 1; i <= n; i++) { const b = a - len * i / n, k = 1 - i / n, U = x + Math.cos(b) * r, V = z + Math.sin(b) * r; seg(X, y, Z, U, y, V, w * (0.3 + 1.3 * k), '#5f9bff', 0.38 * o * k, 'add'); seg(X, y, Z, U, y, V, w * (0.1 + 0.5 * k), '#e6f0ff', 0.9 * o * k, 'add'); X = U; Z = V; }
  }
  /* A piece of a crack, flat on the ground. */
  function crack(x0, z0, x1, z1, w) { put('box', '#1a0d07', 1, 'glow', (x0 + x1) / 2, 0.07, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) + w * 0.6, 0.012, w, 0, -Math.atan2(z1 - z0, x1 - x0), 0); }
  /* The blows of the flurry, one per step. b: { m, t, x, z, mid, r, a: direction of the leap, d: +1 towards the right of the field, n, ids } */
  const BLOW = {
    talon(b, o) {   // the heel: the ground jumps
      const q = b.t / 0.35; if (q < 1) { ring(b.x, b.z, 0.4 + 2.4 * out(q), 0.35 * (1 - q) + 0.05, '#ffd9a0', 1 - q); disc(b.x, b.z, 1.6, '#ffb46a', 0.6 * (1 - q), 'add', 0.2); }
      for (let i = 0; i < 5; i++) { const a = b.n + i * 1.257, l = 2.3 * out(b.t / 0.1), X = b.x + Math.cos(a) * l * 0.5, Z = b.z + Math.sin(a) * l * 0.5; crack(b.x, b.z, X, Z, 0.13 * o); crack(X, Z, b.x + Math.cos(a + 0.35) * l, b.z + Math.sin(a + 0.35) * l, 0.08 * o); }
      sparks(b.x, 0.3, b.z, 9, b.t, 0.55, 7, '#7d6550', b.n, 20, 0.28, 'lit'); dust(b.x, b.z, 1.9, b.t, 0.45, '#cdb799', 7, b.n);
    },
    lame(b, o) {   // the crescent, thrown round the prey
      const k = io(b.t / 0.24), a = b.a - 2.4 + 5.2 * k, R = b.r + 1.1, s = 0.95 * o; prop('shiva_moon', b.x + Math.cos(a) * R * 0.75, b.mid, b.z + Math.sin(a) * R * 0.75, s + 0.001, s * 1.5 + 0.001, s + 0.001, 0, -a, 0); slash(b.x, b.mid, b.z, R, a + 0.5, 3.6 * Math.min(1, b.t / 0.1) * o, 0.13, o);
      const q = (b.t - 0.06) / 0.25, L = b.r * 1.7; if (q > 0 && q < 1) { const s2 = b.n % 2 ? 1 : -1, u = out(q * 2) * 2 - 1; seg(b.x - L * s2, b.mid + L * 0.6, b.z + 0.7, b.x + L * u * s2, b.mid - L * 0.6 * u, b.z + 0.7, 0.07 * (1 - q), '#ffffff', 1, 'glow'); sparks(b.x, b.mid, b.z, 6, q * 0.25, 0.25, 9, MOON, b.n, 10, 0.12); }
    },
    pousse(b, o) {   // the palm: walls of air leaving towards their side
      const dir = b.d > 0 ? 0 : Math.PI;
      for (let j = 0; j < 3; j++) { const k = (b.t - j * 0.045) / 0.3; if (k <= 0 || k >= 1) continue; const X = b.x + b.d * (-1.6 + 4.2 * out(k)), R = 1.2 + 0.9 * k; let px = null, py, pz; for (let i = 0; i <= 8; i++) { const u = (i / 8 - 0.5) * 2.5, x = X + Math.cos(dir + u) * R - b.d * R, y = b.mid + Math.sin(u * 1.2) * 0.25, z = b.z + Math.sin(dir + u) * R * 1.15; if (px != null) { const e = Math.sin((i - 0.5) / 8 * Math.PI), w = (1 - k) * e; seg(px, py, pz, x, y, z, 0.5 * w, WIND, 0.22 * w, 'add'); seg(px, py, pz, x, y, z, 0.09 * w, '#ffffff', 0.9 * w, 'add'); seg(px, 0.15, pz, x, 0.15, z, 0.2 * w, '#e9dcc4', 0.5 * w, 'add'); } px = x; py = y; pz = z; } }
      dust(b.x - b.d * 0.4, b.z, 1.7, b.t, 0.4, '#e9dcc4', 8, b.n);
    },
    flamme(b, o) {   // the fire of his left hand, thrown along the leap
      const k = out(b.t / 0.14), q = 1 - f(b.t, 0.18, 0.42);
      for (let i = 0; i < 7; i++) { const w = i / 6, L = 3.4 * (1 - w) * (1 - f(b.t, 0.08, 0.3)); flame(b.x - Math.cos(b.a) * L, b.z - Math.sin(b.a) * L, (0.9 + 1.5 * w) * k * q, 0.5 + 0.3 * w, i, 0.7 * (1 - w), 0.7, b.a); }
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + b.n; flame(b.x + Math.cos(a) * b.r * 1.1, b.z + Math.sin(a) * b.r * 1.1, 2.6 * k * q, 0.6, i, 0, 0.45, a); }
      sparks(b.x, b.mid, b.z, 10, b.t, 0.5, 7, '#ffcf6a', b.n, 6, 0.15);
    },
    trident(b, o) {   // his trident, driven down into the prey
      const k = io(b.t / 0.11), up = 4.6 * (1 - k), sl = 0.5 * b.d, X = b.x - b.d * (0.5 + up * 0.5), y = b.mid + 1.5 + up; if (b.t < 0.14) for (const z of [-0.3, 0, 0.3]) seg(X - b.d * 1.6, y + 3, b.z + z, X, y, b.z + z, 0.07, '#ffe9b0', 0.9, 'add');
      enter(X, y, b.z + 0.35, Math.PI, 0, sl, 1.9 * o + 0.001); prop('arm_trident', 0, 0, 0); leave();
      const q = (b.t - 0.1) / 0.25; if (q > 0 && q < 1) { for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, l = (0.6 + 1.9 * out(q)); seg(b.x + Math.cos(a) * l * 0.5, b.mid + Math.sin(a) * l * 0.5, b.z + 0.8, b.x + Math.cos(a) * l, b.mid + Math.sin(a) * l, b.z + 0.8, 0.09 * (1 - q), '#fff3c4', 1, 'glow'); } sparks(b.x, b.mid, b.z, 8, q * 0.25, 0.25, 9, '#ffd35a', b.n, 8, 0.13); }
    },
    souffle(b, o) {   // a small whirlwind and its petals
      const go = out(b.t / 0.32), h = 1 - f(b.t, 0.15, 0.42);
      for (let i = 0; i < 3; i++) { let X = null, Y, Z; for (let j = 0; j <= 10; j++) { const w = j / 10, r = (0.4 + 1.7 * w) * (0.5 + 0.7 * go), a = i * 2.094 + w * 4 + go * 7, x = b.x + Math.cos(a) * r, y = 0.2 + w * 2.8, z = b.z + Math.sin(a) * r; if (X != null) seg(X, Y, Z, x, y, z, 0.11 * h, WIND, 0.65 * h, 'add'); X = x; Y = y; Z = z; } }
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + go * 6, r = 0.8 + 2 * go * rnd(i + b.n), s = 0.45 * h; prop('petal', b.x + Math.cos(a) * r, 0.6 + 2 * rnd(i) + go, b.z + Math.sin(a) * r, s, s, s, b.t * 12 + i, -a, i); }
    },
  };
  const SPARK = { talon: '#ffb46a', lame: '#cfe0ff', pousse: '#ffffff', flamme: '#ff6a1c', trident: '#ffe08a', souffle: '#dff4ff' }, LAST_BLOW = 0.5;
  /* How fast he moves: 0.5 before the first beat, 1 at full speed (CFG.tandava.steps). Smoothed by dancer(). */
  const pace = (v) => { const s = CFG.tandava.steps; return 0.35 + 0.65 * s[v.p.beat || 0] / s[s.length - 1]; };
  const size = (v) => (v.p.held ? 1 : 0.4 + 0.6 * CFG.tandava.swell[v.p.beat || 0]);   // the crescendo, for what he holds and for the ring of fire
  /* All the blows still to be seen, and the flames they left on the bodies. */
  function flurry(v, dt) {
    for (const b of v.blows || []) {
      b.t += dt * b.pace; if (b.t < LAST_BLOW) {
        enter(b.x, 0, b.z, 0, 0, 0, b.v); BLOW[b.m](Object.assign({}, b, { x: 0, z: 0, mid: b.mid / b.v, r: b.r / Math.min(1, b.v) }), 1 - f(b.t, 0.24, LAST_BLOW)); leave();
        if (b.m === 'flamme' && b.t < 0.15) lamp(b.x, b.mid + 1.5, b.z + 1.5, '#ff8a3a', 2 * b.v, 9);
        for (const i of b.ids) { const q = where(i); if (q && b.t < 0.3) tint(q.o, SPARK[b.m], 0.3 * (1 - b.t / 0.3)); } }
      if (b.m === 'flamme') { const B = CFG.tandava.burn.dur, k = f(b.t, 0.1, 0.3) * (1 - f(b.t, B - 0.3, B)); if (k > 0) for (const i of b.ids) { const q = where(i); if (q) for (let j = 0; j < 4; j++) { const a = j * 1.57 + i; flame(q.x + Math.cos(a) * q.r * 0.55, q.z + Math.sin(a) * q.r * 0.55 + 0.2, (0.9 + 0.5 * rnd(j + i)) * k, 0.34, j, q.mid * (0.3 + 0.35 * j / 3), 0.15, a); } } }
    }
    if (v.blows) v.blows = v.blows.filter(b => b.t < (b.m === 'flamme' ? CFG.tandava.burn.dur : LAST_BLOW));
  }
  const FIGURE = {
    /* the crescent, as wide as the circle, mows it once and a half */
    lame(g, x, z, R) {
      const last = g.twin ? CFG.tandava.tail - 0.3 : 0.55, k = g.t / 0.55, a = g.a + (g.twin ? 10 * g.t : 9.6 * io(k)), r = R * 0.52, s = R * 0.5, end = 1 - f(g.t, last, last + 0.3);   // two moons for the last beat, turning to the end
      if (g.t < last + 0.06) for (const b of g.twin ? [0, Math.PI] : [0]) { const A = a + b, y = 1.15 + (b ? 0.7 : 0); prop('shiva_moon', x + Math.cos(A) * r, y, z + Math.sin(A) * r, s * out(k * 4), s * 1.5, s * out(k * 4), 0, -A, 0, '#ffffff', Math.min(1, end)); }
      if (end > 0) for (const b of g.twin ? [0, Math.PI] : [0]) { slash(x, 1.15 + (b ? 0.7 : 0), z, R * 0.99, a + b + 0.5, 3.4 * Math.min(1, k * 2) * end, 0.17, end); slash(x, 1.15 + (b ? 0.7 : 0), z, R * 0.66, a + b + 0.5, 2.5 * Math.min(1, k * 2) * end, 0.1, 0.7 * end); }
      for (const h of g.hit) {   // the cut, on each body
        const c = (h.a - g.a) % PI2, q = (g.t - 0.04 - 0.2 * ((c + PI2) % PI2) / PI2) / 0.32; if (q <= 0 || q >= 1) continue; const L = h.r * 1.6, w = 0.06 * (1 - q), u = (out(q * 2) * 2 - 1) * L;
        seg(h.x - L * 0.9, h.mid + L * 0.5, h.z + 0.6, h.x + u * 0.9, h.mid - u * 0.5, h.z + 0.6, w, '#ffffff', 1, 'glow'); seg(h.x - L * 0.9, h.mid + L * 0.5, h.z + 0.6, h.x + u * 0.9, h.mid - u * 0.5, h.z + 0.6, w * 2.6, '#5f9bff', 0.5 * (1 - q), 'add'); sparks(h.x, h.mid, h.z, 6, q * 0.32, 0.32, 7, MOON, h.n, 12, 0.13);
      }
    },
    /* his hair whips open: the arms of a whirlwind, petals torn from it, a wall of dust */
    souffle(g, x, z, R) {
      const k = g.t / 0.8; if (k >= 1) return; const go = out(k), o = 1 - f(k, 0.45, 1), n = 11;
      for (let i = 0; i < n; i++) { let X = null, Y, Z; for (let j = 0; j <= 9; j++) { const q = j / 9, r = R * 1.12 * go * (0.12 + 0.88 * q), a = g.a + i / n * PI2 + 2.1 * q * (1.3 - 0.5 * go) + 2.6 * go, y = 0.5 + 1.9 * Math.sin(q * Math.PI) * (1 - 0.5 * k) + (i % 3) * 0.3, U = x + Math.cos(a) * r, V = z + Math.sin(a) * r; if (X != null) seg(X, Y, Z, U, y, V, 0.11 * Math.sin((q - 0.03) * Math.PI) * (1 - 0.5 * k) + 0.02, WIND, (g.twin ? 0.3 : 0.55) * o, 'add'); X = U; Y = y; Z = V; } }
      wave(x, z, R * 1.15 * go, 1.5, WIND, (g.twin ? 0.3 : 0.5) * o); dust(x, z, R * 0.95, g.t, 0.8, '#efe6d4', 26, 90);
      for (let i = 0; i < 30; i++) { const a = g.a + rnd(i) * PI2 + 1.9 * go, r = R * (0.15 + (0.75 + 0.45 * rnd(i + 40)) * go), s = 0.55 * o * (0.6 + 0.5 * rnd(i + 9)); prop('petal', x + Math.cos(a) * r, 0.7 + 2.3 * rnd(i + 70) * Math.sin(Math.min(1, k * 1.2) * Math.PI), z + Math.sin(a) * r, s, s, s, g.t * 9 + i, -a, i); }
    },
    /* the heel comes down in the middle: the ground breaks in rays, stones jump */
    talon(g, x, z, R) {
      const t = g.t - 0.05; if (t < 0) return; const o = 1 - f(t, 1.5, 2.2), q = t / 0.55; if (o <= 0) return;
      for (let i = 0; i < 9; i++) { const a0 = i / 9 * PI2 + rnd(i) * 0.4, far = R * (0.75 + 0.25 * rnd(i + 5)) * out(t / 0.22); let X = x + Math.cos(a0) * 0.8, Z = z + Math.sin(a0) * 0.8; const n = 11, hot = 1 - f(t, 0.15, 1.2);
        for (let j = 1; j <= n; j++) { const r = 0.8 + (far - 0.8) * j / n, a = a0 + (rnd(i * 13 + j) - 0.5) * (1.5 / (1 + r * 0.45)), U = x + Math.cos(a) * r, V = z + Math.sin(a) * r, w = 0.15 * (1.1 - j / n) * o; if (far > 0.9) { crack(X, Z, U, V, w * 1.1); if (hot > 0) seg(X, 0.14, Z, U, 0.14, V, w * 1.1, '#ff5a14', 0.85 * hot, 'glow'); } X = U; Z = V; } }
      if (q < 1) { ring(x, z, R * 1.05 * out(q), 0.9 * (1 - q) + 0.1, '#ffd9a0', 1 - q); ring(x, z, R * 0.7 * out(q), 0.5 * (1 - q) + 0.1, '#ffffff', 0.8 * (1 - q)); }
      dust(x, z, R * 0.6, t, 0.8, '#bda384', 20, 30);
      for (let i = 0; i < 34; i++) { const a = rnd(i * 3) * PI2, r = R * (0.15 + 0.8 * rnd(i + 11)), up = 5 + 6 * rnd(i + 21), y = up * t - 11 * t * t; if (y < 0 || t > 1.2) continue; const s = 0.16 + 0.3 * rnd(i + 31); put('ico', i % 2 ? '#8b7058' : '#6b5442', 1, 'lit', x + Math.cos(a) * (r + t * 2), y, z + Math.sin(a) * (r + t * 2), s, s * 0.8, s, t * 7 + i, i, t * 4); }
    },
    final(g, x, z, R) {
      const t = g.t, tail = CFG.tandava.tail; FIGURE.lame(g, x, z, R); if (t < tail) FIGURE.souffle(Object.assign({}, g, { t: t % 0.85 }), x, z, R); FIGURE.talon(g, x, z, R);   // one gust after the other
      const o = out(t / 0.18) * (1 - 0.3 * f(t, 0.6, 1.1)) * (1 - f(t, tail - 0.2, tail + 0.7)); if (o <= 0) return;   // the end of a world: the fire bursts from the middle and runs to the rim, so that the blows stay in sight
      const run = out(t / 0.45), burst = out(t / 0.1) * (1 - f(t, 0.12, 0.4)); if (burst > 0) { beam(x, z, R * 0.42, '#ff6a1c', 0.5 * burst, 34); beam(x, z, R * 0.16, '#ffd98a', 0.6 * burst, 36); haze(x, z, R * 1.1, '#ff8a2a', 0.35 * burst); }
      if (t < 0.6) for (let i = 0; i < 40; i++) { const a = i / 40 * PI2 + 1.2 * run, r = R * mix(0.1, 0.97 + 0.05 * rnd(i + 3), run); flame(x + Math.cos(a) * r, z + Math.sin(a) * r, 3.6 * (0.7 + 0.5 * rnd(i)) * (1 - f(t, 0.35, 0.6)), 0.7, i, 0, 0.5, a); }
      for (let i = 0; i < 46; i++) { const q = (t * 0.9 + rnd(i)) % 1, a = i * 2.4 + q * 5, r = R * (0.86 + 0.2 * rnd(i + 5)), s = 0.2 * (1 - q) * o; put('oct', i % 3 ? '#ffcf6a' : '#fff6d8', 1, 'glow', x + Math.cos(a) * r, 0.5 + q * 11, z + Math.sin(a) * r, s, s * 1.8, s); }
      if (t < 0.15) disc(x, z, R * 1.1, '#ffd9a0', 0.45 * (1 - t / 0.15), 'add', 0.3);
    },
  };
  /* The dancer nobody sees: where he is, which way he faces, and the trails of his two hands. */
  function dancer(v, x, z, R, dt, fade) {
    const D = v.man || (v.man = { go: pace(v), big: size(v), turn: 0, x: x, z: z, h: 0, feet: [{ x: x, z: z, x0: x, z0: z, t: 9 }, { x: x, z: z, x0: x, z0: z, t: 9 }], trail: [] }), g = v.figs && v.figs[v.figs.length - 1], fast = g ? 1 - f(g.t, 0.25, 0.8) : 0, hop = Math.abs(Math.sin(Math.min(1, D.feet[v.foot || 0].t / 0.26) * Math.PI)) * 0.55;
    const tx = (D.feet[0].x + D.feet[1].x) / 2, tz = (D.feet[0].z + D.feet[1].z) / 2, e = 1 - Math.exp(-dt * 15 * D.go); D.go += (pace(v) - D.go) * (1 - Math.exp(-dt * 5)); D.big += (size(v) - D.big) * (1 - Math.exp(-dt * 5)); const big1 = D.big; D.turn += dt * D.go; D.x += (tx - D.x) * e; D.z += (tz - D.z) * e; D.h += dt * (1.8 + 4.7 * (D.go - 0.5) * 2 + 9 * fast);
    const hand = (s, y) => [D.x + Math.cos(D.h + (s > 0 ? 0 : Math.PI)) * (2 + 0.5 * fast), y + hop + 0.5 * Math.sin(T * 5 + s), D.z + Math.sin(D.h + (s > 0 ? 0 : Math.PI)) * (2 + 0.5 * fast)], d = hand(1, 3.5), fl = hand(-1, 3.2);
    D.feet.forEach((n, i) => { n.t += dt * D.go; const k = io(n.t / 0.15), up = Math.sin(Math.min(1, n.t / 0.15) * Math.PI) * 1.1; prop('nupura', mix(n.x0, n.x, k) - Math.cos(n.ry || 0) * 0.45, 0.62 + up, mix(n.z0, n.z, k) + Math.sin(n.ry || 0) * 0.45, 0.8 * fade + 0.001, 0.8 * fade + 0.001, 0.8 * fade + 0.001, 0.25 * Math.sin(T * 30) * (1 - k), 0, 0.2 * Math.sin(T * 26 + i) * (1 - f(n.t, 0, 0.3))); });
    if (dt > 0) { D.trail.unshift([d, fl, T]); while (D.trail.length > 34) D.trail.pop(); }
    for (let i = 1; i < D.trail.length; i++) { const a = D.trail[i - 1], b = D.trail[i], k = 1 - (T - b[2]) / 0.55; if (k <= 0) break; seg(...a[1], ...b[1], 0.34 * k * big1, '#ff6a1c', 0.55 * k * fade, 'add'); seg(...a[1], ...b[1], 0.14 * k * big1, '#ffe2a0', k * fade, 'add'); seg(...a[0], ...b[0], 0.11 * k * big1, '#ffcf5a', 0.8 * k * fade, 'add'); }
    for (let i = 0; i < 3; i++) flame(fl[0] + (i - 1) * 0.22, fl[2], (1.7 - 0.35 * Math.abs(i - 1)) * fade * big1, 0.42 * big1, i, fl[1] - 0.3);
    const beat = v.bt == null ? 1 : f(v.bt, 0, 0.22), sw = Math.sin(D.turn * 12) * 0.6; enter(d[0], d[1], d[2], 0, -D.h, 1.25 + sw * 0.4, (0.85 + 0.5 * (1 - beat)) * big1 * fade + 0.001); drum(sw); leave();
  }
  function drum(sw) {   // the damaru and its two beads
    prop('damaru', 0, 0, 0); for (const s of [-1, 1]) { const a = sw * 2.2 + (s > 0 ? 0 : Math.PI), X = Math.cos(a) * 1.05, Z = Math.sin(a) * 1.05; seg(0, 0, 0, X, s * 0.75, Z, 0.035, '#e9d7ae', 1, 'lit'); L('ball', '#f3e2bd', X, s * 0.75, Z, 0.16, 0.16, 0.16); }
  }
  /* Where the next foot falls: beside the enemy he strikes (at), or else along a path of the figure in the circle. */
  function footfall(v, m, R, at) {
    const n = v.sn = (v.sn || 0) + 1, left = n % 2; v.sa = (v.sa || 2.5) + (m === 'lame' ? 1.15 : m === 'souffle' ? 0.95 : m === 'talon' ? Math.PI * 0.62 : 2.39996);
    const k = m === 'lame' ? 0.56 : m === 'souffle' ? (left ? 0.3 : 0.7) : m === 'talon' ? 0.4 : 0.35 + 0.4 * rnd(n), rr = Math.max(0.9, R * k); let x = wx(v.p.x) + Math.cos(v.sa) * rr, z = wz(v.p.y) + Math.sin(v.sa) * rr * 0.92;
    if (at) { const from = v.man || at, a = Math.atan2(at.z - from.z, at.x - from.x), side = left ? 1 : -1; x = at.x - Math.cos(a) * 0.9 - Math.sin(a) * 0.55 * side; z = at.z - Math.sin(a) * 0.9 + Math.cos(a) * 0.55 * side; v.sa = a; }
    const s = { x: x, z: z, r: m === 'talon' ? 1.3 : 1.05, ry: at ? -v.sa : -v.sa - Math.PI / 2, left: left, t: 0, stay: m === 'final' ? 2.2 : 1.1, n: n, m: m }; (v.steps = v.steps || []).push(s); if (v.steps.length > 24) v.steps.shift();
    if (v.man) { const q = v.man.feet[left]; q.x0 = q.x; q.z0 = q.z; q.x = x; q.z = z; q.ry = s.ry; q.t = 0; v.foot = left; } return s;
  }
  /* What the fire leaves: grey ground, and a burnt line where the flames stood. Shiva wears ash on his body. q: 0 to 1, o: opacity */
  function ashes(x, z, R, o, t, age) {
    if (o <= 0.01) return; const n = Math.round(6 + R * 1.6);
    for (let i = 0; i < n; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / n) * R * 0.86, S = R * (0.26 + 0.16 * rnd(i + 3)); put('haze', i % 3 ? '#b9b4ac' : '#8f8a84', Math.min(0.98, 0.9 * o), 'fade', x + Math.cos(a) * r, 0.11 + i * 0.0015, z + Math.sin(a) * r, S, 1, S * (0.7 + 0.4 * rnd(i + 9)), 0, a, 0); }
    const m = Math.round(10 + R * 3), hot = 1 - f(age, 0.6, 2.6);   // the burnt line of the flames, its last embers
    for (let i = 0; i < m; i++) { const a = i / m * PI2, r = R * (0.97 + 0.06 * rnd(i + 20)), S = 0.75 + 0.5 * rnd(i + 30), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; put('haze', '#3a322e', 0.85 * o, 'fade', X, 0.14 + i * 0.0006, Z, S * 0.8, 1, S * 1.3, 0, -a, 0); if (hot > 0 && i % 2) { const e = 0.09 * hot * (0.7 + 0.3 * Math.sin(t * 9 + i)); put('ico', '#ff8a3a', 1, 'glow', X, 0.12, Z, e, e * 0.6, e, 0, i, 0); } }
    for (let i = 0; i < 12; i++) { const q = (t * 0.22 + rnd(i)) % 1, a = i * 2.4, r = R * 0.8 * Math.sqrt(rnd(i + 5)), S = 0.07 * o; put('oct', '#cfcac2', 1, 'soft', x + Math.cos(a) * r + Math.sin(t * 1.3 + i) * 0.3, 0.1 + (1 - q) * 2.4, z + Math.sin(a) * r, S * 1.6, S * 0.5, S, t + i, i, 0); }
  }
  const FLAMES = 1.2, ASH = 5.5;   // seconds the flames take to fall, seconds the ground stays grey
  FX3.tandava = { fade: ASH,
    event(v, e) {
      const R = v.p.r * MAP.sx;
      if (e.k === 'step') {
        const a = e.id == null ? null : where(e.id), s = footfall(v, e.m, R, a), b = a || { x: s.x, z: s.z, mid: 1.5, r: 0.9 }; addShake((e.m === 'talon' ? 1 : 0.3) * (e.v || 1));   // nobody there, or hidden by the fog: he dances all the same
        (v.blows = v.blows || []).push({ m: e.m, t: 0, x: b.x, z: b.z, mid: b.mid, r: b.r, a: v.sa, d: Math.sign(v.d) || 1, n: s.n, ids: a ? e.ids : [], pace: pace(v), v: 0.25 + 0.85 * (e.v || 1) });
      }
      else if (e.k === 'beat') {
        v.from = v.cur || 1.3; v.bt = 0; v.n = (v.n || 0) + 1; addShake(1.5 + v.n * 1.2); if (!e.m) return;   // no figure: led by the challenge of Shiva
        const x = wx(v.p.x), z = wz(v.p.y), hit = [];
        for (const u of W.units) if (u.side !== v.p.side && !u.dead) { const a = where(u.id); if (a && Math.hypot(a.x - x, a.z - z) <= R + 0.8) hit.push({ x: a.x, z: a.z, mid: a.mid, r: a.r, a: Math.atan2(a.z - z, a.x - x), n: u.id }); }
        (v.figs = v.figs || []).push({ m: e.m, t: 0, a: v.sa || 2.5, hit: hit, twin: e.m === 'final' }); addShake((e.m === 'talon' ? 4 : e.m === 'final' ? 7 : 2) * (e.v || 1));
        const s = footfall(v, e.m, R); if (e.m === 'talon' || e.m === 'final') Object.assign(s, { x: x, z: z, r: Math.max(2, R * 0.42), ry: v.d > 0 ? 0 : Math.PI, big: true, stay: 1.5 });
      } else if (e.k === 'pin') {
        const s = v.steps && v.steps[v.steps.length - 1], a = where(e.id); if (!s) return;
        Object.assign(s, { x: a ? a.x : wx(e.x), z: a ? a.z : wz(e.y), r: Math.max(2.2, a ? a.r * 2.4 : 0), stay: CFG.tandava.pin });
      }
    },
    draw(v, p, dt) {
      const ground = v.gone == null ? 0 : f(v.gone, 0, FLAMES) * (1 - f(v.gone, ASH - 1.5, ASH)); if (v.gone != null) ashes(wx(p.x), wz(p.y), v.cur || 1, ground, T, v.gone);
      for (const s of v.steps || []) danceStep(s, dt); flurry(v, dt);
      let gust = 0, blaze = 0; for (const g of v.figs || []) { g.t += dt; FIGURE[g.m](g, wx(p.x), wz(p.y), p.r * MAP.sx); if (g.m === 'souffle' || g.m === 'final') gust = Math.max(gust, Math.sin(Math.min(1, (g.m === 'final' && g.t < CFG.tandava.tail ? g.t % 0.85 : g.t) / 0.8) * Math.PI)); if (g.m === 'final') blaze = out(g.t / 0.18) * (1 - 0.3 * f(g.t, 0.6, 1.1)) * (1 - f(g.t, CFG.tandava.tail - 0.2, CFG.tandava.tail + 0.8)); }
      if (v.gone > FLAMES) return;
      const x = wx(p.x), z = wz(p.y), goal = p.r * MAP.sx, fade = v.gone == null ? 1 : 1 - v.gone / FLAMES; if (v.bt != null) v.bt += dt; const bt = v.bt == null ? 9 : v.bt;
      const R = v.cur = v.bt == null ? goal * out(v.age / 0.55) : mix(v.from, goal, back(bt / 0.3)), pul = 1 + 0.7 * (1 - f(bt, 0, 0.5)), m = Math.round(8 + R * 4.6);
      if (v.gone == null && !p.veiled && p.next != null && p.period) { const k = 1 - cl(p.next / p.period), near = p.next < 0.12; ring(x, z, mix(R + 3.4, R, k), near ? 0.24 : 0.13, '#fff7d8', 0.95, null, 0.3); }
      for (let i = 0; i < m; i++) { const a = i / m * PI2 + T * 0.55; flame(x + Math.cos(a) * (R + 0.15), z + Math.sin(a) * (R + 0.15), (1.55 + 0.16 * R) * pul * fade * (0.72 + 0.45 * rnd(i)) * (1 + 1.1 * blaze) * (v.man ? v.man.big : size(v)), 0.42 + R * 0.02, i, 0.1, 0.42 + 0.75 * gust, a); }
      { const n = Math.max(10, Math.round(PI2 * R / 1.05)), l = PI2 * R / n; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI2 + T * 0.55; prop('prabha', x + Math.cos(a) * (R - 0.15), 0, z + Math.sin(a) * (R - 0.15), 1.15, 1.15 * fade + 0.01, l, 0, -a, 0); } }   // the golden hoop of the dancing Shiva, flames outside
      ring(x, z, R + 0.25, 0.5, '#ff7a2a', 0.5 * fade, 'add'); disc(x, z, R, '#5a1c12', 0.32 * fade); if (bt < 0.45) { const k = bt / 0.45; disc(x, z, goal, '#ff9a3a', 0.6 * (1 - k), 'add'); ring(x, z, goal * (0.2 + 0.95 * out(k)), 0.7, '#ffe3a0', 1 - k); sparks(x, 1, z, 14, bt, 0.45, 8, '#ffcf6a', 77 + (v.n || 0), 6, 0.17); }
      lamp(x, 2.5 + 2 * blaze, z + 2.5, '#ff8a3a', (1.4 + 2.2 * (1 - f(bt, 0, 0.5)) + 3 * blaze) * fade, 18 + 10 * blaze);
      if (!p.held) { dancer(v, x, z, R, dt, fade); return; }
      const sw = Math.sin(T * 5.7) * 0.5; enter(x, 5.4 + 0.15 * Math.sin(T * 3), z - 2.2, 0, 0, 1.2 + sw * 0.35, (1.25 + 0.45 * (1 - f(bt, 0, 0.22))) * fade + 0.001); drum(sw); leave();
    } };

  FX3.agni = { fade: 0.9,
    event(v, e) { if (e.k === 'feed') { e.X = wx(e.x); e.Z = wz(e.y); } },
    draw(v, p, dt) {
      const x = wx(p.x), z = wz(p.y), goal = p.r * MAP.sx, on = out(v.age / 0.45), life = (v.gone == null ? 1 : 1 - v.gone / 0.9) * mix(0.45, 1, f(p.left, 0, 2));
      v.cur = v.cur == null ? goal : v.cur + (goal - v.cur) * Math.min(1, dt * 7); const R = v.cur * on, gust = Math.max(0, ...evs(v, 'feed').map(e => e.t > 0.5 ? 1 - f(e.t, 0.5, 0.95) : 0));
      const alt = on * (v.gone == null ? 1 : 1 - f(v.gone, 0.3, 0.9)); if (alt > 0.02) { prop('agni_altar', x, 0, z, 1, alt, 1, 0, 0.12, 0); }
      disc(x, z, R + 0.5, '#2a1512', 0.55 * life); disc(x, z, R, '#d9481c', 0.4 * life); ring(x, z, R + 0.1, 0.16, '#ffd27a', 0.9 * life); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; flame(x + (i ? Math.cos(a) * 0.36 : 0), z + (i ? Math.sin(a) * 0.36 : 0), (2.5 + R * 0.6) * on * life * (i ? 0.62 : 1), (0.62 + R * 0.06) * (i ? 0.7 : 1), i, 0.85, i ? 0.16 : 0, a); }
      const m = Math.min(120, Math.round(R * R * 2.6)); for (let i = 0; i < m; i++) { const a = i * 2.39996, r = Math.sqrt((i + 3) / (m + 3)) * R, X = Math.cos(a) * r, Z = Math.sin(a) * r; if (Math.abs(X) < 1.6 && Math.abs(Z) < 1.6) continue; flame(x + X, z + Z, (1.35 + 1.5 * rnd(i) * rnd(i + 70)) * (1 - 0.25 * r / (R || 1)) * life * (1 + 0.35 * gust), 0.42 + 0.16 * rnd(i + 40), i + 1, 0, 0.1, a); }
      lamp(x, 2.8, z + 2.4, '#ff8a3a', (1.6 + 0.3 * R + 0.25 * Math.sin(T * 13)) * life, 14 + R); for (let i = 0; i < 28; i++) { const q = (T * 0.55 + rnd(i)) % 1, a = i * 2.4, r = R * 0.7 * rnd(i + 5), s = 0.08 * (1 - q); put('ico', '#ffc46a', life, 'glow', x + Math.cos(a) * r + Math.sin(T * 2 + i) * 0.2, 1 + q * 5.5, z + Math.sin(a) * r, s, s, s); }
      for (const e of evs(v, 'feed')) { const q = e.t / 0.55; sparks(e.X, 1, e.Z, 8, e.t, 0.6, 4, '#ffb24a', e.n + 5, 6, 0.13); if (q < 1) for (let j = 0; j < 7; j++) { const w = cl(q * 1.25 - j * 0.04), s = 0.28 - j * 0.03; put('oct', j ? '#ffcf6a' : '#fff6d0', 1, 'glow', mix(e.X, x, io(w)), 1 + Math.sin(w * Math.PI) * 2.2 + w * 0.8, mix(e.Z, z, io(w)), s, s, s); } }
    } };

  /* ---- Khemet */
  /* Small scales hung in the air above a head (rank II): the heart sinks as its owner wounds. w: 0 to 1 */
  function hungScales(x, y, z, w, s, i) {
    const tilt = mix(-0.16, 0.34, w) + 0.03 * Math.sin(T * 2 + i); enter(x, y, z, 0, 0, 0, s); prop('scales_beam', 0, 0, 0, 1.15, 1.6, 1.6, 0, 0, tilt);
    for (const d of [-1, 1]) { enter(d * 3.05 * Math.cos(tilt), d * 3.05 * Math.sin(tilt), 0, 0, 0, 0.06 * Math.sin(T * 1.7 + d + i)); prop('scales_pan', 0, 0, 0, 1, 0.8, 1, 0, 0.5, 0); if (d > 0) prop('maat_feather', -0.62, -1.75, 0.1, 0.95, 0.95, 0.95, -0.25, 0.2, -0.8); else { const h = 1.15 + 0.75 * w; prop('heart_jar', 0, -1.95, 0, h, h, h, 0, 0.35, 0); } leave(); }
    leave();
  }
  /* Ranks II and III: what each enemy carries above its head. Rank II, its own scales, from its first blow. Rank III, a heart on every creature of the guilty lineage. Both sides see them. */
  function drawGuilt(v, p, dt) {
    v.lean = v.lean || new Map(); const each = p.kind === 'pesee_each', out1 = v.gone == null ? 1 : 1 - f(v.gone, 0, 0.5); if (out1 <= 0) return;
    for (const u of W.units) {
      if (u.dead || u.side === p.side || (!each && u.creatureId !== p.line)) continue; const L = platoonLeader(u); if (L && L !== u) continue;
      const w = each ? heartWeight(W, p, u) : 1, q = v.lean.get(u.id) || { w: 0, k: 0 }; if (!w && !q.k) continue; const b = where(u.id); if (!b) continue;
      q.w += (w - q.w) * Math.min(1, dt * 7); q.k = cl(q.k + (w > 0 ? dt : -dt) / 0.35); v.lean.set(u.id, q); const k = back(q.k) * out1, y = b.mid + b.h * 0.5;
      if (each) { hungScales(b.x, y + 1.15 + 0.5 * (u.id % 3) * (1 - q.w) + 0.05 * Math.sin(T * 2.2 + u.id), b.z, q.w, (0.15 + 0.13 * q.w) * k, u.id);   // small at first, in three tiers in a crowd ; the riper, the larger
        if (q.w > 0.6) tint(b.o, '#ff2a1a', 0.5 * (q.w - 0.6) / 0.4); }
      else { const t = p.target === u.id, h = (t ? 1.05 + 0.12 * Math.max(0, Math.sin(T * 9)) : 0.7) * k; prop('heart_jar', b.x, y + 0.55 + 0.06 * Math.sin(T * 2.2 + u.id), b.z, h, h, h, 0, 0.35 + 0.3 * Math.sin(T + u.id), 0); }
    }
  }
  const REACH = 3.05, TURN = 0.42;   // Ammit: from the pit to her prey, and how much she turns to the camera
  FX3.pesee = { fade: 2.6,
    rest(v) { v.jaw = null; if (v.beast) { freeSkin(v.beast.body); v.beast = null; } if (v.prey) { if (v.keep) showBody(v.prey.id, true); freePrey(v.prey); v.prey = null; } },
    close(v) { this.rest(v); },
    phase(v) { if (v.phase === 'rise') { this.rest(v); v.jaw = 0; v.bit = false; v.keep = false; const q = where(v.p.target); v.jx = q ? q.x : wx(v.p.x); v.jz = q ? q.z : wz(v.p.y); } },
    event(v, e) {
      if (e.k === 'hit') { e.X = wx(e.x); e.Z = wz(e.y); return; }
      if (e.k !== 'devour') return; v.bit = true; v.drop = 0; addShake(6); if (v.jaw == null) { v.jaw = 0.58; v.jx = wx(e.x); v.jz = wz(e.y); }
      v.keep = byId.has(e.id);   // a rank 7 lives: she shakes it, then puts it down
      const o = bodyOf(e.id); v.shake = !!o && (o.group.userData.simRef.rankNum || 1) >= CFG.pesee.rankBite; if (o && o.model && o.group.visible && BEASTS.ammit) { v.prey = takePrey(o, BEASTS.ammit.size, v.d); v.prey.id = e.id; }
      this.forget(e.id);
    },
    forget(id) {
      for (let i = DEAD3.length - 1; i >= 0; i--) if (DEAD3[i].o.group.userData.simRef.id === id) finishDeath(i);   // the body is in her jaws, not on the road
    },
    draw(v, p, dt) {
      const bx = wx(p.x), zz = wz(p.y), bz = wz(LANE_Y) - 5, on = back(v.age / 0.6) * (v.gone == null ? 1 : 1 - f(v.gone, 1.4, 1.9)), R = p.r * MAP.sx;
      v.w = v.w == null ? 0 : v.w + ((v.gone == null ? p.weight : 0) - v.w) * Math.min(1, dt * 6); const w = v.w, tilt = mix(-0.2, 0.3, w) + 0.02 * Math.sin(T * 2);
      v.up = cl((v.up || 0) + (p.awake || v.phase === 'rise' ? dt / 0.25 : -dt / 0.5));   // a trap: faint while it waits, bright once it is set off
      if (!R) drawGuilt(v, p, dt); else if (v.gone == null) { ring(bx, zz, R * on, 0.14, '#ffcf5a', 0.3 + 0.45 * v.up); disc(bx, zz, R * on, '#e2ab3a', 0.03 + 0.07 * v.up); }
      if (on > 0.02) {
        enter(bx, 0, bz, 0, 0, 0, on * 0.98); prop('scales_post', 0, 0, 0); prop('scales_beam', 0, 4.6, 0, 1, 1, 1, 0, 0, tilt);
        for (const s of [-1, 1]) {
          const ex = s * 3.05 * Math.cos(tilt), ey = 4.62 + s * 3.05 * Math.sin(tilt), sway = 0.05 * Math.sin(T * 1.7 + s); enter(ex, ey, 0, 0, 0, sway); prop('scales_pan', 0, 0, 0, 1, 1, 1, 0, 0.5, 0);
          if (s > 0) prop('maat_feather', -0.62, -2.3, 0.1, 0.95, 0.95, 0.95, -0.25, 0.2, -0.8);
          else { const h = 0.95 + 0.75 * w + 0.1 * Math.max(0, Math.sin(T * 9)); prop('heart_jar', 0, -2.5, 0, h, h, h, 0, 0.35, 0); }
          leave();
        }
        leave(); lamp(bx, 4, bz + 3, '#ffd06a', 1.1 * on, 14);
      }
      const q = v.gone == null && p.target != null && byId.has(p.target) && where(p.target);
      if (q) { ring(q.x, q.z, q.r + 0.2 + 0.1 * Math.sin(T * 6), 0.16, w > 0.75 ? '#ff4a3a' : '#ffcf5a', 0.9); disc(q.x, q.z, q.r + 0.15, '#c22f35', 0.18 + 0.4 * w); tint(q.o, '#ff2a1a', 0.45 * w); }
      for (const e of evs(v, 'hit')) { const t = e.t / 0.4; sparks(e.X, 1.3, e.Z, 5, e.t, 0.4, 4, '#ffd9a0', e.n, 9, 0.12); if (t < 1) for (let j = 0; j < 6; j++) { const g = cl(t * 1.2 - j * 0.04), s = 0.27 - j * 0.03; prop('blood', mix(e.X, bx - 2.8, g), 1.4 + Math.sin(g * Math.PI) * 1.6 + g * 1.6, mix(e.Z, bz, g), s, s, s); } }
      if (v.jaw == null) return; v.jaw += dt; if (!v.bit) v.jaw = Math.min(v.jaw, 0.56); const t = v.jaw, up = CFG.pesee.rise + CFG.pesee.shake;
      if (v.keep && v.prey) {
        if (byId.has(v.prey.id) ? t >= up : t >= DOOM) { showBody(v.prey.id, true); freePrey(v.prey); v.prey = null; }   // on its feet again
        else if (byId.has(v.prey.id)) showBody(v.prey.id, false);
        else { v.keep = false; v.shake = true; this.forget(v.prey.id); }   // killed in her jaws: she carries it off
      }
      const clip = v.keep ? 'Release' : v.shake ? 'Thrash' : 'Devour', end = v.keep ? 2.6 : v.shake ? 2.5 : 2.1;   // the jaws wait for the simulation to bite
      const hole = out(f(t, -0.05, 0.2)) * (1 - f(t, end - 0.12, end + 0.25)), hx = v.jx + v.d * Math.cos(TURN) * REACH, hz = v.jz - Math.sin(TURN) * REACH;   // the pit is a little behind the prey: she turns her face to the camera
      if (t > end + 0.3) { this.rest(v); return; }
      if (hole > 0.02) prop('pit', hx, 0.05, hz, 2.3 * hole, 2.2 * hole, 2.3 * hole);
      const b = v.beast || (v.beast = callBeast('ammit'));
      if (b) {
        b.body.visible = t < end; b.body.position.set(hx, 0.05, hz); b.body.rotation.y = -v.d * (Math.PI / 2 - TURN); pose(b, clip, t); b.body.updateMatrixWorld(true);
        if (v.prey) { v.prey.body.visible = t < end; const back = v.keep ? io(f(t, SLID, up)) : 0; if (v.keep && t >= SLID) putDown(v.prey, bodyOf(v.prey.id).group, back); else carry(v.prey, b, f(t, 0.575, 0.59), v.keep ? 0 : f(t, end - 0.95, end - 0.55), v.keep ? f(t, LET, SLID) : 0); dropGear(v.prey, t - 0.58, hx, hz, v.jx, v.jz, v.keep ? 0 : f(t, end - 0.15, end + 0.28), back); }
      }
      for (const s of [-1, 1]) { const w = s < 0 ? 0.23 : 0.16, a = (Math.PI / 2 - TURN) + s * 0.5, x = hx - v.d * Math.sin(a) * 2.7, z = hz + Math.cos(a) * 2.7; dust(x, z, 0.8, t - w, 0.5, '#d8cdb4', 4, 11 + s); dust(x, z, 0.7, t - end + 0.45, 0.5, '#d8cdb4', 3, 21 + s); }   // the paws strike the edge, then let go
      dust(hx, hz, 2.6, t - 0.02, 0.8, '#d8cdb4', 12, 3); dust(hx, hz, 2.3, t - end + 0.2, 0.7, '#d8cdb4', 8, 7);
      if (v.bit) { dust(v.jx, v.jz, 2.2, t - 0.58, 0.8, '#e6cf9a', 9, 5); sparks(v.jx, 1.6, v.jz, 14, t - 0.58, 0.7, 6, '#ff6a50', 8, 10, 0.15); if (v.keep) dust(v.jx, v.jz, 1.6, t - up + 0.05, 0.6, '#e6cf9a', 7, 9); if (v.prey && (v.keep || v.shake)) for (let i = 0; i < 4; i++) sparks(v.jx, 1.8, v.jz, 4, t - 0.76 - i * 0.16, 0.45, 4, '#e0453f', 30 + i, 9, 0.12); }
    } };

  FX3.pesee_each = FX3.pesee_line = FX3.pesee;

  const WN = 104, WM = 12, CW = 0.9, HALF = 4.7, NILE = ['#15666b', '#20827c', '#46a898'];
  let waterMat = null;
  function buildWater() {
    if (!waterMat) waterMat = seaMaterial({ key: 'nile', look: { transparent: true, opacity: 0.9 }, paint: 'vec2 q = vec2(vSea.x * 0.5 - uT * 1.3, vSea.y * 1.5 + 0.5 * sin(vSea.x * 0.7 + uT)); float a = n2(q), b = n2(q * vec2(1.7, 2.3) + 9.0);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.33, 0.38), 0.5 * smoothstep(0.62, 0.72, b)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.74, 0.67), 0.75 * smoothstep(0.7, 0.76, a)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.9, 0.86), smoothstep(0.84, 0.88, a) * 0.9);' });
    const m = sheet(WN, WM, waterMat), C = m.geometry.attributes.color.array, A = m.geometry.attributes.aSea.array; let q = 0, r = 0;
    for (let i = 0; i <= WN; i++) for (let j = 0; j <= WM; j++) { const z = j / WM * 2 - 1; color(NILE[Math.abs(z) > 0.8 ? 2 : (i * 7 + j * 3) % 5 ? 1 : 0]).toArray(C, 3 * q++); A[r++] = i * CW; A[r++] = z * HALF; }
    m.renderOrder = 1; return m;
  }
  FX3.crue = { fade: 1.3,
    close(v) { if (v.water) { scene.remove(v.water); v.water.geometry.dispose(); v.water = null; } },
    draw(v, p, dt) {
      const d = v.d, X0 = wx(p.x0), Z0 = wz(p.y), len = v.gone == null && v.phase !== 'silt' ? Math.max(0, (wx(p.front) - X0) * d) : 0, far = Math.max(0, (wx(p.far) - X0) * d), t = T;
      const edge = z => len + 0.7 * Math.sin(z * 1.7 + t * 2) + 0.35 * Math.sin(z * 4 - t * 3);
      if (v.phase !== 'rise') {   // black silt left behind, then shoots
        if (!v.born) v.born = []; const end = (v.phase !== 'silt' ? 1 : f(p.left, 0, 1.2)) * (v.gone == null ? 1 : 1 - f(v.gone, 0, 1.2));
        for (let i = 0; i * 1.9 + 1.2 < far; i++) {
          const u = 1.2 + i * 1.9, x = X0 + d * u; if (u < len || end <= 0.01) continue; if (v.born[i] == null) v.born[i] = v.age;
          for (let j = 0; j < 4; j++) { const n = i * 4 + j, r = (1.75 + 0.45 * rnd(n + 7)) * end; prop('silt' + (1 + Math.floor(rnd(n + 30) * 3) % 3), x + rnd(i * 9 + j) - 0.5, 0.05 + n % 7 * 0.004, Z0 - 3.15 + j * 2.1 + (rnd(n) - 0.5) * 0.9, r, 1.5 * end, r * 0.92, 0, rnd(n + 3) * PI2, 0); }
          for (let j = 0; j < 7; j++) { const n = i * 7 + j, k = back((v.age - v.born[i] - 0.25 - j * 0.07) / 0.6) * end, h = k * (0.75 + 0.45 * rnd(n + 5)); if (h > 0.02) prop(j % 4 ? 'sprout' : 'barley', x + 1.9 * rnd(n + 60) - 0.95, 0.12, Z0 - 3.8 + 7.6 * rnd(n + 200), h, h, h, 0, n * 1.7, 0); }
        }
      }
      if (v.phase !== 'rise' && v.gone == null) for (const u of W.units) {   // black earth heals too, three times slower: one small sign
        const o = u.side === p.side && !u.dead && u.hp < u.maxHp && U3.get(u.id); if (!o || !o.group.visible) continue;
        const g = o.group.position, w = (g.x - X0) * d, k = (t * 0.45 + u.id * 0.23) % 1; if (w > len - 0.5 && w > 0 && w < far) plus(g.x, 2.1 + k * 1.1, g.z + 0.4, 0.34, '#a9ffd9', 1 - k);
      }
      if (len < 0.5) { if (v.water) v.water.visible = false; return; }
      if (!v.water) { v.water = buildWater(); scene.add(v.water); } v.water.visible = true;
      const g3 = v.water.geometry, P = g3.attributes.position.array; let q = 0;
      for (let i = 0; i <= WN; i++) for (let j = 0; j <= WM; j++) {
        const z = -HALF + 2 * HALF * j / WM, u = Math.min(i * CW, edge(z)); P[q++] = X0 + d * u; P[q++] = Math.max(0.14, 0.42 * cl((len - u) / 1.6) * (1 - 0.7 * Math.pow(Math.abs(z / HALF), 6)) + 0.1 * Math.sin(u * 1.1 - t * 3.2 + z) + 0.08 * Math.sin(z * 2.1 + t * 2.3)); P[q++] = Z0 + z * (1 + 0.05 * Math.sin(u * 0.9 + 1) + 0.03 * Math.sin(u * 2.3));
      }
      g3.attributes.position.needsUpdate = true; g3.computeVertexNormals();
      for (let j = 0; j < 30; j++) { const z = -HALF + 2 * HALF * j / 29, s = 0.36 + 0.26 * rnd(j) + 0.05 * Math.sin(t * 6 + j); prop('foam' + (1 + j % 3), X0 + d * (edge(z) - 0.15 - 0.35 * rnd(j + 40)), 0.06, Z0 + z, s, s * 0.8, s, 0, j * 2 + t * 0.6, 0); }
      for (let i = 0; 3 + i * 2.35 < len - 1.5; i++) {   // lilies riding the water along both banks
        const x = X0 + d * (3 + i * 2.35 + 0.3 * Math.sin(t + i)), z = Z0 + (i % 2 ? 1 : -1) * (3.1 + 0.9 * rnd(i)), y = 0.5 + 0.05 * Math.sin(t * 2 + i), s = 0.55 + 0.3 * rnd(i + 8); prop('lily', x, y, z, s, s, s, 0.06 * Math.sin(t * 1.6 + i), i * 2.1, 0);
        if (i % 3 === 0) { const b = 0.62 * back((v.age - 0.6 - i * 0.05) / 0.8); prop('nile_lotus', x, y + 0.03, z, b, b, b, 0, i, 0); } else if (i % 3 === 1) prop('lily', x + s * 1.1, y - 0.02, z + 0.4, s * 0.6, s * 0.6, s * 0.6, 0, i, 0);
      }
      for (const u of W.units) {   // allies heal, enemies wade
        const o = U3.get(u.id); if (!o || u.dead || !o.group.visible) continue; const x = o.group.position.x, z = o.group.position.z; if ((x - X0) * d > len - 0.5 || (x - X0) * d < 0) continue;
        if (u.side === p.side) { if (u.hp < u.maxHp) { tint(o, '#36d8a0', 0.28 + 0.12 * Math.sin(t * 4 + u.id)); for (let j = 0; j < 2; j++) { const k = (t * 0.7 + u.id * 0.23 + j * 0.5) % 1; plus(x + (j ? 0.35 : -0.3), 1.3 + k * 1.7, z + 0.4, 0.36, '#a9ffd9', 1 - k); } } }
        else { const k = (t * 0.8 + u.id * 0.31) % 1; tint(o, '#2a6f9a', 0.25); ring(x, z, 0.8 + k * 0.6, 0.1, '#e9fff8', 0.8 * (1 - k), null, 0.55); }
      }
    } };

  /* ---- Olympus. Zeus: strikes are told by fxBolt (render3d.js) at the very tick of the damage, and announced by world.pendingStrikes. */
  const strikes = [], GOLD = { halo: '#ffc53a', tip: '#fff3c0' }, RED = { halo: '#ff4a2a', tip: '#ffe0b0' };
  function strike(x, y, crit) {
    if (!W) return; const s = W.pendingStrikes.find(q => q.t <= 0 && q.x === x && q.y === y) || {}, side = s.side, R = s.radius || 34;
    strikes.push({ X: wx(x), Z: wz(y), R: R * MAP.sx, crit: !!crit, t: 0, n: Math.floor(x * 7 + y * 13), hits: W.units.filter(u => u.side !== side && Math.hypot(u.x - x, u.y - y) <= R).map(u => where(u.id)).filter(Boolean) });
  }
  function drawStrike(s) {
    const t = s.t, c = s.crit ? RED : GOLD, X = s.X, Z = s.Z, big = s.crit ? 1.35 : 1, R = s.R;
    if (t < 0.34) {
      const k = 1 - t / 0.34, top = X + (rnd(s.n) - 0.5) * 3, ty = 21, tz = Z - 5; bolt(top, ty, tz, X, 0.1, Z, s.n, (0.1 + 0.2 * k) * big, c.halo, 1.1, 9); if (t < 0.2) bolt(top + 0.6, ty, tz, X, 0.1, Z, s.n + 5, 0.09 * big, c.halo, 1.5, 9);
      for (let i = 0; i < 3; i++) { const q = 0.19 + i * 0.19, y = ty * q, x = mix(X, top, q), z = mix(Z, tz, q); bolt(x, y, z, x + (i % 2 ? -1 : 1) * (1.6 + rnd(s.n + i)), Math.max(0.3, y - 2.4), z + 0.5, s.n + i + 9, 0.05 * big, c.halo, 0.4, 4); }
      disc(X, Z, R, c.halo, 0.5 * k, 'add');
    }
    lamp(X, 2.5, Z + 1.5, c.halo, 4 * (1 - f(t, 0, 0.5)), 18); ring(X, Z, R * out(t / 0.28), 0.32, s.crit ? '#ffd9c8' : '#fff6da', 1 - f(t, 0.12, 0.5));
    dust(X, Z, R * 0.75, t, 0.8, '#d8cdb4', 10, s.n); sparks(X, 0.4, Z, 14, t, 0.8, 7 * big, c.halo, s.n, 13, 0.16);
    const fade = 1 - f(t, 0.7, 1.6), len = R * 0.8 * out(t / 0.12);   // cracks run in the road, still glowing
    disc(X, Z, R * 0.42, '#2b2622', 0.7 * fade);
    for (let i = 0; i < 8; i++) { let a = i / 8 * PI2 + rnd(s.n + i) * 0.5, x = X, z = Z; for (let j = 0; j < 4; j++) { a += (rnd(s.n + i * 5 + j) - 0.5) * 1.3; const l = len / 4 * (0.7 + 0.6 * rnd(s.n + i + j * 3)), x2 = x + Math.cos(a) * l, z2 = z + Math.sin(a) * l; seg(x, 0.13, z, x2, 0.13, z2, 0.11 - j * 0.02, '#2b2622', 0.8 * fade, 'fade'); seg(x, 0.17, z, x2, 0.17, z2, 0.055 - j * 0.008, j < 2 ? c.halo : s.crit ? '#ff8a5c' : '#ffe08a', fade * (1 - f(t, 0.35, 1.1)), 'glow'); x = x2; z = z2; } }
    for (const h of s.hits) { if (t < 0.4) tint(h.o, c.halo, 0.75 * (1 - t / 0.4)); sparks(h.x, h.mid, h.z, 6, t, 0.45, 4, c.halo, s.n + Math.floor(h.x * 9), 9, 0.12); }
  }
  function syncZeus(world, dt) {
    // Storm and Tempest: a ring closes where the next bolt falls
    for (const q of world.pendingStrikes) if (q.t > 0 && q.t < 0.32) { const k = q.t / 0.32, R = q.radius * MAP.sx; ring(wx(q.x), wz(q.y), R * (0.25 + 0.75 * k), 0.14, q.crit ? '#ff6a4a' : '#ffe08a', 0.9 * (1 - k * 0.6)); }
    for (let i = strikes.length - 1; i >= 0; i--) { const s = strikes[i]; drawStrike(s); s.t += dt; if (s.t > 1.65) strikes.splice(i, 1); }
  }

  /* Poseidon's wave (world.waves): one great breaker. The sweep that hurts is CFG.tsunami.thickness around wave.x.
   * WAVE = section of the water, from the tail to the foot of the face: [u, height, u and height while it has not broken yet, colour].
   * Points 0-6 = back and crest, 7-9 = lip thrown forward, 10-16 = hollow face under the lip. */
  const WAVE = [[-11, 0.04, -11, 0.04, 0], [-8.4, 0.5, -8.4, 0.4, 0], [-6.2, 1.35, -6.2, 1.05, 0], [-4.4, 2.5, -4.4, 1.95, 1], [-3, 3.6, -3, 2.85, 1], [-1.8, 4.4, -2, 3.5, 2], [-0.6, 4.75, -1.2, 3.95, 3], [0.55, 4.6, -0.7, 3.95, 4],
    [1.4, 4.05, -0.4, 3.7, 5], [1.85, 3.2, -0.2, 3.42, 5], [1.25, 3.6, 0, 3.12, 4], [0.45, 3.65, 0.3, 2.66, 3], [-0.45, 3.25, 0.62, 2.16, 3], [-1, 2.5, 1, 1.62, 2], [-0.85, 1.5, 1.45, 1.06, 2], [0.2, 0.6, 2.05, 0.5, 1], [2.7, 0.04, 3.1, 0.04, 1]];
  const SEA = ['#12456e', '#155a85', '#1a7594', '#2b96a6', '#63bcbd', '#cfe9e6'], VM = 20, VH = 5.6;
  /* point of the water: i = place on the section (may be between two points), e = -1..1 across the road ; written in _w */
  const _w = { x: 0, y: 0, z: 0 };
  const broken = (v, e) => v.curl * io(0.92 - 0.85 * (e + 0.25) + 0.07 * Math.sin(e * 4.3 + T * 3.1));   // it peels: rolled over at the far side, still an open face near the camera
  function water(v, i, e, X, Z0, up) {
    const a = Math.min(WAVE.length - 2, Math.floor(i)), r = i - a, p = WAVE[a], q = WAVE[a + 1], d = v.d, t = T;
    const k = broken(v, e), s = (1 - 0.9 * Math.pow(Math.abs(e), 3.4)) * (1 + 0.05 * Math.sin(e * 5 + t * 5)), tail = cl(1 - i / 3.2);   // the shoulders come down to the road
    const u = mix(mix(p[2], p[0], k), mix(q[2], q[0], k), r), h = mix(mix(p[3], p[1], k), mix(q[3], q[1], k), r);
    _w.x = X + d * (u - 1.7 * e * e - 1.5 * e + 0.22 * Math.sin(e * 4 + t * 4) + tail * (4.2 * e * e + 0.8 * Math.sin(e * 8 + 1)));   // slanted: its face is turned towards the camera
    _w.y = Math.max(0.05, h * s * up + (a < 6 ? 0.1 * Math.sin(a * 2.1 + e * 6 + t * 6) * Math.min(1, h) : 0)); _w.z = Z0 + e * VH * (1 - 0.3 * tail * tail); return _w;
  }
  function buildWave() {
    const n = (WAVE.length - 1) * VM * 6, g = new THREE.BufferGeometry(), C = new Float32Array(n * 3); let q = 0;
    const tone = (i, j) => _seaC.copy(color(SEA[WAVE[i][4]])).multiplyScalar(0.94 + 0.12 * rnd(i * 17 + j * 5));   // one colour per corner: the water shades from deep blue to the bright lip
    for (let i = 0; i < WAVE.length - 1; i++) for (let j = 0; j < VM; j++) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) tone(i + a, j + b).toArray(C, 3 * q++);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.577), 3));
    if (!seaMat) seaMat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.95, shininess: 24, specular: 0x16303a, emissive: 0x06202e, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, seaMat); m.frustumCulled = false; m.castShadow = true; return m;
  }
  let seaMat = null; const _seaC = new THREE.Color();
  /* top of the water at a place of the road (x, e), 0 outside of the wave */
  function surface(v, x, e, X, Z0, up) {
    let h = 0, px = 0, py = 0;
    for (let i = 0; i < WAVE.length; i++) { water(v, i, e, X, Z0, up); const a = _w.x, b = _w.y; if (i && (px - x) * (a - x) <= 0 && a !== px) h = Math.max(h, mix(py, b, (x - px) / (a - px))); px = a; py = b; }
    return h;
  }
  /* the creatures it carries (wave.carried) float half under water, tossed about ; they are put down when it lets go of them */
  function ride(v, p, X, Z0, up, dt) {
    if (!v.riders) v.riders = new Map(); const t = T;
    if (v.gone == null) for (const c of p.carried) { const a = !c.u.dead && where(c.u.id); if (!a) continue; let r = v.riders.get(c.u.id); if (!r) v.riders.set(c.u.id, r = { y: 0, lean: 0, n: c.u.id }); r.a = a; r.on = true; }
    for (const [id, r] of v.riders) {
      const g = r.a.o.group, e = cl((r.a.z - Z0) / VH * 0.5 + 0.5) * 2 - 1;
      if (r.on) { r.off = 0;   // the wave is slanted: the water nearer to the camera must not hide them
        let h = 0; for (let n = 0; n < 4; n++) if (!n || e + n / VH < 0.95) h = Math.max(h, surface(v, r.a.x, e + n / VH, X, Z0, up) - n * 0.8); const k = Math.min(1, dt * 12); r.y += (Math.max(0, h - r.a.mid * 0.6) - r.y) * k; r.lean += (0.55 - r.lean) * k;
        if (h > 0.4) for (let j = 0; j < 4; j++) { const a = j * 1.57 + r.n + t * 3, s = 0.2 + 0.08 * Math.sin(t * 9 + j * 2 + r.n); put('ball', '#f4fffb', 1, 'soft', r.a.x + Math.cos(a) * r.a.r * 0.7, h + 0.05, r.a.z + Math.sin(a) * r.a.r * 0.7, s, s * 0.6, s); } }
      else r.off += dt;
      const k = 1 - f(r.off, 0, 0.35); r.on = false;
      g.position.y = r.y * k; g.rotation.set(0.35 * Math.sin(t * 5.3 + r.n) * r.lean * k, 0, (-v.d * r.lean + 0.3 * Math.sin(t * 4.1 + r.n * 2) * r.lean) * k); if (k <= 0) v.riders.delete(id);
    }
  }
  FX3.tsunami = { fade: 1.5,
    close(v) { if (v.riders) for (const r of v.riders.values()) { r.a.o.group.position.y = 0; r.a.o.group.rotation.set(0, 0, 0); } if (v.mesh) { scene.remove(v.mesh); v.mesh.geometry.dispose(); v.mesh = null; } },
    draw(v, p, dt) {
      const d = v.d, Z0 = wz(LANE_Y), X = wx(p.x) + d * CFG.tsunami.thickness * MAP.sx, t = T, up = out(v.age / 0.3) * (v.gone == null ? 1 : 1 - f(v.gone, 0, 0.4));
      if (v.x0 == null) { v.x0 = X; v.wake = []; v.curl = 0; v.hits = new Map(); addShake(3); }
      // the trident springs up in front of the Sanctuary
      if (v.age < 1.6) { const a = v.age, k = back(f(a, 0, 0.22)) * (1 - inn(f(a, 1.1, 1.6))), x = v.x0 + d * 2; enter(x, mix(-6, 2.3, k), Z0 - 1.2, -0.45, 0.35, d * -0.1, 1.1); prop('sea_trident', 0, 0, 0); leave(); ring(x, Z0 - 1.2, 1 + 4 * out(a / 0.5), 0.3, '#d9f7ff', 1 - f(a, 0.1, 0.6)); sparks(x, 0.3, Z0 - 1.2, 22, a, 0.9, 9, '#a6e6f0', 5, 15, 0.2); lamp(x, 3, Z0 + 1.5, '#7fd8ff', 2 * (1 - f(a, 0.2, 1)), 14); }
      // wet road and foam left behind
      for (let u = v.wake.length * 1.5; u < (X - v.x0) * d - 6 && v.gone == null; u += 1.5) v.wake.push(v.age);
      v.wake.forEach((b, i) => { const k = 1 - f(v.age - b, 0, 1.5); if (k <= 0) return; const x = v.x0 + d * i * 1.5; for (let j = 0; j < 3; j++) { const z = Z0 - 3 + j * 3 + rnd(i * 3 + j) * 1.4 - 0.7; disc(x + rnd(i + j * 5), z, 1.5, '#2b7fa8', 0.42 * k, 'fade', 0.08); const s = 0.26 * k * (0.5 + rnd(i * 7 + j)); put('ico', '#f2fff6', 1, 'glow', x + rnd(i * 5 + j), 0.12, z + rnd(i + j * 9) * 2 - 1, s * 1.5, s * 0.6, s, i, j, 0); } });
      if (up > 0.02) {
        if (!v.mesh) { v.mesh = buildWave(); scene.add(v.mesh); } v.mesh.visible = true; const P = v.mesh.geometry.attributes.position, A = P.array; let q = 0;
        v.curl = io(f(v.age, 0.1, 0.6));   // it swells, then breaks
        const at = (i, j) => { water(v, i, j / VM * 2 - 1, X, Z0, up); A[q++] = _w.x; A[q++] = _w.y; A[q++] = _w.z; };
        for (let i = 0; i < WAVE.length - 1; i++) for (let j = 0; j < VM; j++) { at(i, j); at(i + 1, j + 1); at(i + 1, j); at(i, j); at(i, j + 1); at(i + 1, j + 1); } P.needsUpdate = true;
        const foam = (x, y, z, r, i, c, flat) => put('ball', c || '#ffffff', 1, 'soft', x, y, z, r, r * (flat || 0.85), r, 0, i * 1.7 + t * 2, 0);
        for (let j = 0; j < 84; j++) {   // foam on the lip, and fingers of water falling where it rolls over
          const e = (j + rnd(j + 7)) / 84 * 1.92 - 0.96, b = broken(v, e), r = (0.07 + 0.19 * rnd(j) * rnd(j + 31)) * (0.7 + 0.8 * b); water(v, 7.9 + 1.1 * rnd(j + 3), e, X, Z0, up); const x = _w.x, y = _w.y, z = _w.z; foam(x, y, z, r * 1.2, j, null, 0.55); water(v, 6.9 + 0.8 * rnd(j + 13), e, X, Z0, up); put('disc', '#f4fffb', 0.75, 'fade', _w.x, _w.y + 0.08, _w.z, r * 1.6, 1, r * 2.6, 0, 0, 0);
          if (b > 0.5 && j % 2) { const k = (t * 2.6 + rnd(j + 60)) % 1; for (let i = 0; i < 3; i++) { const q = k + i * 0.16; if (q < 1) foam(x + d * 0.7 * q, y - 0.3 - (y - 0.3) * q * q, z, r * 0.6 * (1 - 0.6 * q), j + i, '#dff8fa'); } }
        }
        for (let j = 0; j < 24; j++) {   // pale lines drawn up the open face
          const e = (j + 0.5) / 24 * 1.7 - 0.75, k = (t * 1.3 + rnd(j)) % 1; let i = 15.8 - 2.2 * k; water(v, i, e, X, Z0, up); let x = _w.x, y = _w.y, z = _w.z;
          for (let n = 0; n < 4; n++) { i -= 0.9; water(v, i, e + 0.012 * n, X, Z0, up); seg(x + d * 0.04, y + 0.04, z, _w.x + d * 0.04, _w.y + 0.04, _w.z, 0.028, '#8fdcdc', 0.7, 'fade'); x = _w.x; y = _w.y; z = _w.z; }
        }
        for (let j = 0; j < 46; j++) { const k = (t * 0.9 + rnd(j)) % 1, e = (rnd(j + 30) * 2 - 1) * 0.92; water(v, 6.2 - 5.6 * k, e, X, Z0, up); const r = 0.17 * (1 - 0.8 * k) * (0.6 + rnd(j + 9)); put('disc', '#e4f7f5', 0.85, 'fade', _w.x, _w.y + 0.07, _w.z, r * 2.6, 1, r, 0, 0, 0); }   // lace sliding down the back
        for (let j = 0; j < 60; j++) {   // white water rolling at the foot, thick where the lip falls, a thin line under the open face
          const e = rnd(j) * 1.94 - 0.97, b = broken(v, e), a = t * 7 + j * 1.9, r = (0.1 + (0.12 + 0.3 * rnd(j + 11)) * b) * up; water(v, 16, e, X, Z0, up); foam(_w.x + d * b * (0.7 * rnd(j + 22) - 0.9 + 0.25 * Math.cos(a)), 0.08 + 0.3 * b * (1 + Math.sin(a)) * rnd(j + 5), _w.z, r, j, j % 4 ? '#ffffff' : '#cdeff3');
        }
        for (let j = 0; j < 44; j++) { const side = j % 3 - 1, e = side || rnd(j) * 2 - 1, r = 0.1 + 0.1 * rnd(j + 2); water(v, side ? 7 * (j / 43) : 0.1, e, X, Z0, up); put('disc', '#eefaf9', 0.9, 'fade', _w.x, 0.14, _w.z, r * 3.4 * (1 + 0.25 * Math.sin(t * 6 + j)), 1, r * 1.5, 0, 0, 0); }   // hem of foam on the road
        for (let j = 0; j < 26; j++) { const k = (t * 1.7 + rnd(j)) % 1, e = rnd(j + 30) * 2 - 1, r = 0.13 * (1 - k); water(v, 6.5, e * 0.9, X, Z0, up); put('ico', '#e6fdff', 1, 'glow', _w.x - d * k * 4.2, _w.y + (0.2 + 1.3 * Math.sin(k * 2.8)) * up, _w.z, r, r, r); }   // spray blown back from the crest
        lamp(X + d * 3, 2.2, Z0 + 3, '#a8f0f0', 0.8 * up, 11);
      } else if (v.mesh) v.mesh.visible = false;
      if (v.gone != null) { sparks(X, 0.6, Z0, 40, v.gone, 1.3, 11, '#a6e6f0', 9, 13, 0.24); sparks(X, 0.6, Z0, 24, v.gone, 1.1, 8, '#ffffff', 21, 12, 0.28); ring(X, Z0, 7 * out(v.gone / 0.6), 0.5, '#e6fbff', 1 - f(v.gone, 0.1, 0.8)); }
      ride(v, p, X, Z0, up, dt);
      for (const id in p.hit) if (!v.hits.has(id)) v.hits.set(id, { a: where(+id), t: 0 });
      for (const h of v.hits.values()) { if (h.a && h.t < 0.8) { tint(h.a.o, '#3aa6d8', 0.7 * (1 - h.t / 0.8)); sparks(h.a.x, h.a.mid, h.a.z, 9, h.t, 0.6, 5, '#d9f7ff', Math.floor(h.a.z * 9) + 7, 11, 0.16); } h.t += dt; }
    } };
  const waveView = new WeakMap();   // world.waves carry no id: one stable object per wave, in the shape of a power
  function wavesAsPowers(world) {
    return world.waves.map(w => { let p = waveView.get(w); if (!p) waveView.set(w, p = { id: 'wave' + (++waveN), kind: 'tsunami', side: w.side, phase: 'run', log: [], hit: w.hit }); p.x = w.x; p.carried = w.carried; return p; });
  }
  let waveN = 0;

  /* ---- Apple of discord (Eris): a golden apple over the one who holds it, and red anger on those who want it */
  FX3.discorde = { fade: 0.9,
    event(v, e) { if (e.k === 'grab') { v.from = v.at; v.hop = 0; } },
    draw(v, p, dt) {
      const g = v.gone, R = p.r * MAP.sx, b = p.prey && !p.prey.dead ? where(p.holder) : null; if (v.hop != null) v.hop += dt;
      if (b) v.on = { x: b.x, y: b.mid + b.h * 0.5 + 1.1, z: b.z }; if (!v.on) return;
      const fly = p.phase === 'fly' ? 1 - cl(p.left / CFG.discorde.fly) : 1, H = v.hop == null || !v.from ? 1 : f(v.hop, 0, 0.35), a = H < 1 ? v.from : v.on, k = g == null ? 1 : 1 - f(g, 0.35, 0.9);
      const X = mix(a.x, v.on.x, H), Z = mix(a.z, v.on.z, H), y = mix(a.y, v.on.y, H) + 1.6 * Math.sin(H * Math.PI), Y = g == null ? y + (1 - fly) * 13 + 0.12 * Math.sin(T * 3) : Math.max(0.45, y - 9 * g * g * 3), x = X - v.d * (1 - fly) * 9;
      v.at = { x: X, y: y, z: Z };
      const S = 1.55 * k; prop('apple', x, Y, Z, S, S, S, 0.12 * Math.sin(T * 2.1), T * 1.3, 0.16); if (fly === 1) { faced('apple_rays', x, Y, Z - 0.35, S * 0.98, T * 0.35, '#ffffff', 0.5 + 0.2 * Math.sin(T * 5)); faced('apple_rays', x, Y, Z - 0.4, S * 0.86, 0.2 - T * 0.25, '#ffc04a', 0.4); } lamp(x, Y - 1.2, Z + 2, '#ffc95a', 0.6 * k, 8);
      if (fly < 1) { for (let i = 1; i < 6; i++) disc(x - v.d * i * 0.35, Z, 0.2, '#ffd86a', 0.3 * (1 - i / 6), 'add', Y + i * 0.5); ring(v.on.x, v.on.z, R * (1.4 - 0.4 * fly), 0.12, '#ffd86a', 0.7 * fly); return; }
      const w = g == null ? 1 - 0.6 * (1 - f(p.left, 0, 1)) : 0; ring(X, Z, R, 0.13, '#ffc23a', 0.75 * w); disc(X, Z, R, '#c8322a', 0.1 * w);
      if (g == null) for (const u of W.units) if (u.grudge && !u.dead && u.side !== p.side) { const q = where(u.id); if (!q) continue; tint(q.o, u.id === p.holder ? '#c98a1c' : '#c8281c', 0.4 + 0.12 * Math.sin(T * 9 + u.id)); ring(q.x, q.z, q.r * 0.9, 0.08, '#e8502c', 0.7 * w); }
      for (const e of v.ev) sparks(X, Y, Z, 12, e.t, 0.6, 4, '#ffe08a', e.n + 3, 9, 0.13);
      if (g != null) sparks(X, 0.5, Z, 14, g - 0.3, 0.6, 5, '#ffd86a', 5, 10, 0.15);
    } };

  /* ---- Fury of Sekhmet: her creatures redden as the anger rises ; a kill sends blood back to the killer ; claws when she turns on them */
  const claws = (b, t, seed) => {   // three slashes across a body
    if (t > 0.5) return; const k = f(t, 0, 0.12), s = b.r * 1.05, y = b.mid + b.r * 0.2; enter(b.x, y + s * (1 - k), b.z + b.r * 0.9, 0, 0, 0, seed % 2 ? s : -s, s * k + 0.01, s); prop('claw_marks', 0, 0, 0, 1, 1, 1, -0.35, 0, 0, '#ffffff', 1 - f(t, 0.24, 0.5)); leave();
  };
  FX3.sekhmet = { fade: 0.6,
    phase(v) { if (v.phase === 'wrath') addShake(4); },
    event(v, e) { if (e.k === 'drink') { e.a = where(e.id); if (e.a) { e.x = wx(e.x); e.z = wz(e.y); } } },
    draw(v, p) {
      const k = v.gone == null ? out(v.age / 0.5) : 1 - f(v.gone, 0, 0.6), K = CFG.sekhmet, mad = p.phase === 'wrath', a = mad ? 1 : cl((p.fury || 0) * K.mightStep / (K.mightMax - K.might)), beat = Math.pow(Math.abs(Math.sin(T * (2 + 2.5 * a))), 6);
      const last = v.ev.filter(e => e.k === 'bite').pop();
      for (const u of W.units) {
        if (u.dead || u.side !== p.side) continue; const b = where(u.id); if (!b) continue;
        tint(b.o, mad ? '#ff2a14' : '#d8301c', (0.22 + 0.34 * a + 0.16 * beat * (0.4 + a)) * k); const F = b.r * (0.98 + 0.05 * beat), h = (0.55 + 0.3 * b.h) * (0.75 + 0.7 * a + 0.2 * beat) * k; disc(b.x, b.z, b.r * 1.15, '#b3170f', (0.2 + 0.2 * a) * k); const N = 5 + Math.round(a * 3); for (let i = 0; i < N; i++) { const q = (i + 0.7 * rnd(u.id * 3 + i)) / N * PI2, H = h * (0.4 + 0.6 * rnd(u.id + i * 5)) * (Math.sin(q) > 0 ? 0.45 : 0.82), w = 0.52 + 0.45 * H; enter(b.x + Math.cos(q) * F, 0.03, b.z + Math.sin(q) * F * 0.9, -0.5, 0, 0); prop('fury' + (1 + i % 2), 0, 0, 0, w, H * 1.25, w); leave(); }
        for (let i = 0; i < 1 + Math.round(a * 2); i++) { const q = (T * (0.8 + a * 0.6) + rnd(u.id + i * 7)) % 1, s = 0.1 * (1 - q) * k; put('oct', i ? '#ff8a3a' : '#ff4a2a', 1, 'glow', b.x + (rnd(u.id * 3 + i) - 0.5) * b.r * 1.5, 0.2 + q * b.h, b.z + 0.35, s, s * 1.9, s); }
        if (last) claws(b, last.t, u.id);
      }
      for (const e of v.ev) if (e.k === 'drink' && e.a) {
        const t = e.t; for (let i = 0; i < 7; i++) { const q = io(f(t, i * 0.035, 0.38 + i * 0.035)); if (q <= 0 || q >= 1) continue; const s = 0.17 * (1 - 0.4 * q); prop('blood', mix(e.x, e.a.x, q) + (rnd(i) - 0.5) * 0.5, mix(0.8, e.a.mid, q) + Math.sin(q * Math.PI) * 1.2, mix(e.z, e.a.z, q), s, s, s, 0, 0, 0.6 * (e.a.x < e.x ? -1 : 1)); }
        if (t > 0.4) ring(e.a.x, e.a.z, e.a.r * (0.9 + 0.9 * out(f(t, 0.4, 0.8))), 0.1, '#ff6a4a', 1 - f(t, 0.45, 0.85));
      }
    } };

  /* ---- Strides of Vishnu (Trivikrama): three golden footprints, each larger ; the holy ground is closed by a low blue veil */
  function footprint(x, z, r, d, left, k, o) {   // toes towards the enemy
    prop('vishnu_foot', x, 0.04 + 3.5 * Math.pow(Math.max(0, k - 1) / 0.35, 2), z, r * k, r * k * 1.5, r * k * (left ? -1 : 1), 0, d > 0 ? 0 : Math.PI, 0, '#ffffff', o);
  }
  /* n petals around a point: at the distance r, `len` long, raised by `lift` (0 = flat on the ground) */
  const lotusRow = (name, x, z, n, r, len, lift, turn, y, c) => { for (let i = 0; i < n; i++) { const a = i / n * PI2 + turn; enter(x, y == null ? 0.1 : y, z, 0, -a, 0); prop(name, r, 0, 0, len, len, len * Math.min(1.3, 14 * (r + len * 0.5) / (n * len)), 0, 0, lift, c); leave(); } };
  function gateLotus(x, z, r, k, d) {   // the step where new creatures arrive: a low lotus around the golden sole, and a column of light
    lotusRow('petal', x, z, 14, r * 0.6 * k, r * 0.4 * k, 0.1, T * 0.1, 0.08, '#c08f9d'); lotusRow('petal', x, z, 14, r * 0.55 * k, r * 0.27 * k, 0.3, T * 0.1 + PI2 / 28, 0.1, '#d9aeb8');
    shaft(x, 5.5, z, x, 0.15, z, r * 0.42 * k, '#ffe08a', 0.3 * k, 'add'); ring(x, z, r * 0.72 * k, 0.16, '#ffffff', 0.85 * k, 'fade', 0.2);
    for (let i = 0; i < 3; i++) { const q = (T * 0.9 + i / 3) % 1; put('leaf', '#fff0c0', 1, 'glow', x + d * (q - 0.5) * r * 0.9, 0.35, z, 0.22 * Math.sin(q * Math.PI) * k, 0.55 * k, 0.08, 0, 0, -d * Math.PI / 2); }   // the way they go
  }
  FX3.vishnou = { fade: 0.3,
    event(v, e) { if (e.k === 'arrive') { e.x = wx(e.x); return; } if (e.k === 'step') { addShake(3 + e.i * 2); const s = v.p.steps[e.i]; e.x = wx(s.x); e.r = s.r * MAP.sx; e.b = e.ids.map(where).filter(Boolean); } },
    draw(v, p, dt) {
      const V = CFG.vishnou, Z = wz(LANE_Y), gate = v.gone == null ? gateStep(p) : null; v.gk = gate === v.gate ? Math.min(1, (v.gk || 0) + dt / 0.3) : 0; v.gate = gate;
      if (gate) gateLotus(wx(gate.x), Z, gate.r * MAP.sx, back(v.gk) * f(gate.left, 0, 0.6), v.d);
      p.steps.forEach((s, n) => {
        const X = wx(s.x), R = s.r * MAP.sx;
        if (s.fall > 0) { const k = 1 - s.fall / V.fall; ring(X, Z, R, 0.14, '#8fc4ff', 0.8); disc(X, Z, R * (0.5 + 0.5 * k), '#1b3f78', 0.3 * k); footprint(X, Z, R, v.d, n % 2, 1.35 - 0.35 * k, 0.35 * k); return; }
        const t = s.last - s.left, o = f(s.left, 0, 1.2), h = out(t / 0.4) * (1 - 0.4 * (1 - o)), glow = 1 - f(t, 0, 0.8); if (o <= 0) return;
        disc(X, Z, R, '#ffcf6a', 0.13 * o + 0.3 * glow, 'add'); footprint(X, Z, R * 0.92, v.d, n % 2, 1, o); ring(X, Z, R, 0.16, '#ffe08a', 0.95 * o);
        for (let i = 1; i < 6; i++) ring(X, Z, R, 0.1, '#5aa0ff', (0.42 - i * 0.065) * o, 'add', i * 0.34 * h);
        for (let i = 0; i < 10 + n * 4; i++) { const q = (T * 0.35 + rnd(i + n * 20)) % 1, a = rnd(i * 3 + n) * PI2, S = 0.11 * (1 - q) * o; put('oct', i % 3 ? '#ffe08a' : '#8fc4ff', 1, 'glow', X + Math.cos(a) * R, 0.1 + q * 1.9 * h, Z + Math.sin(a) * R, S, S * 1.8, S); }
        if (n === p.steps.length - 1) lamp(X, 3, Z + 1.5, '#ffd97a', (0.6 + 1.8 * glow) * o, R * 2.4);
      });
      for (const e of v.ev) if (e.k === 'arrive') { ring(e.x, Z, 0.6 + 2.2 * out(e.t / 0.5), 0.18, '#ffffff', 1 - e.t / 0.6); sparks(e.x, 0.5, Z, 8, e.t, 0.6, 4, '#ffe08a', e.n + 5, 8, 0.12); }
      for (const e of v.ev) if (e.k === 'step') { dust(e.x, Z, e.r, e.t, 0.8, '#d9c9a0', 16, e.n * 9); ring(e.x, Z, e.r * (0.3 + 0.95 * out(e.t / 0.45)), 0.35, '#fff0c0', 1 - f(e.t, 0.1, 0.55)); for (const b of e.b) sparks(b.x, 0.4, b.z, 5, e.t, 0.5, 4, '#ffe08a', b.x, 10, 0.12); }
    } };

  /* ---- Weapons of Durga: allies run into the champion, and each becomes a weapon of the gods behind her, that flies to an enemy of its own at every blow */
  const ARMS = [
    () => prop('arm_trident', 0, 0, 0),                                 // trident of Shiva
    () => prop('arm_disc', 0, 0.3, 0, 1, 1, 1, 0, 0, T * 2.4),         // discus of Vishnu
    () => prop('arm_sword', 0, 0, 0),                                   // sword of Kala
    () => prop('arm_spear', 0, 0, 0),                                   // spear of Agni
    () => prop('arm_bow', 0, 0, 0),                                     // bow of Vayu
    () => prop('vajra', 0, 0.35, 0, 0.44, 0.44, 0.44, 0, T, 0),        // thunderbolt of Indra
    () => prop('arm_staff', 0, 0, 0),                                   // staff of Yama (Devi Mahatmya, 2 ; Kubera gives a cup, not a weapon)
    () => prop('arm_axe', 0, 0, 0),                                     // axe of Vishvakarman
  ];
  /* What each weapon leaves on the enemy it strikes, in the same order: a cut, a thrust, the thunderbolt or a heavy blow. The weapons themselves never leave the fan. */
  const MARKS = ['thrust', 'cut', 'cut', 'thrust', 'thrust', 'bolt', 'blow', 'cut'];
  function mark(kind, x, y, z, r, t, side, seed) {
    if (t < 0 || t > 0.42) return; const go = out(t / 0.13), o = 1 - f(t, 0.16, 0.42), a = side * (0.5 + 0.5 * rnd(seed)), lean = -0.55;
    if (kind === 'cut') for (const [c, pass, w, q] of [['#e0561a', 'fade', 1.45, 0.8], ['#fff0c4', 'fade', 1, 0.97]]) put('cut', c, q * o, pass, x - Math.cos(a) * r * (1 - go) * side, y, z + (w > 1 ? 0 : 0.04), r * 1.15 * go * side, r * 1.15 * w, 1, lean, 0, a);
    else if (kind === 'thrust') for (const [c, pass, w, q] of [['#e0561a', 'fade', 0.2, 0.8], ['#fff0c4', 'fade', 0.09, 0.97]]) put('oct', c, q * o, pass, x + side * r * (go - 1), y, z + (w > 0.1 ? 0 : 0.04), r * 1.3 * go, r * w * o, 0.02, lean, 0, 0.18 * side);
    else if (kind === 'bolt') { if (t < 0.26) bolt(x + 0.5 * side, y + 3.4, z - 0.4, x, y, z, seed, 0.07, '#ffb25a', 0.28, 5); }
    else for (let i = 0; i < 7; i++) { const b = i / 7 * PI2 + seed, d = r * (0.3 + 0.9 * go); put('oct', i % 2 ? '#ff9a3a' : '#fff3cf', 0.95 * o, 'fade', x + Math.cos(b) * d, y + Math.sin(b) * d * 0.8, z, r * 0.42, r * 0.08, 0.02, lean, 0, Math.atan2(Math.sin(b) * 0.8, Math.cos(b))); }
    sparks(x, y, z, 5, t - 0.05, 0.35, 4, '#ffd86a', seed + 3, 9, 0.1);
  }
  const sized = (o, k) => { if (o.ownScale == null) o.ownScale = o.group.scale.x; o.group.scale.setScalar(o.ownScale * k); };   // k times its own size
  FX3.durga = { fade: 0.7,
    event(v, e) { if (e.k === 'sweep') { e.at = e.to.map((q) => ({ id: q.id, x: wx(q.x), z: wz(q.y) })); v.blow = e; } },
    draw(v, p, dt) {
      const g = v.gone, b = g == null || !v.c ? where(p.champion) : v.c; if (b) v.c = b; if (!v.slots) v.slots = p.ids.map(id => ({ id: id, on: 0 })); const c = v.c; if (!c) return;
      const k = g == null ? out(v.age / 0.4) : 1 - f(g, 0, 0.6), n = v.slots.length, R = c.r + 1.6, y = c.mid + 1.1, join = CFG.durga.join, run = cl(v.age / join), armed = p.phase === 'arms';
      v.big = cl((v.big || 0) + (armed && g == null ? dt / 0.3 : -dt / 0.3)); if (byId.has(p.champion)) sized(c.o, 1 + 0.04 * p.ids.length * out(v.big));   // she grows with what she carries
      if (g == null) tint(c.o, '#e0701c', 0.22 + 0.06 * Math.sin(T * 5)); ring(c.x, c.z, c.r * 1.25, 0.12, '#ff9a3a', 0.9 * k); ring(c.x, c.z, c.r * 1.45, 0.05, '#ffe08a', 0.8 * k); facing('disc', c.x, y + 0.5, c.z - 0.9, R * 1.05, '#ff8a2e', 0.13 * k, 'add'); lamp(c.x, y + 2, c.z + 2, '#ffb25a', 0.9 * k, 9);
      v.slots.forEach((s, i) => {
        const held = g == null && p.ids.includes(s.id), q = where(s.id); s.on = cl(s.on + (held && armed ? dt / 0.35 : -dt / 0.3));
        if (q && g != null) sized(q.o, 0.35 + 0.65 * out(g / 0.35));   // back in its own body
        if (q && held && !armed) {   // it runs to her, and shrinks into her light
          sized(q.o, 1 - 0.6 * run * run); tint(q.o, '#ffb25a', 0.2 + 0.6 * run);
          for (let j = 0; j < 4; j++) { const w = (T * 1.6 + j / 4 + rnd(i)) % 1, S = 0.11 * Math.sin(w * Math.PI); put('oct', '#ffc95a', 1, 'glow', mix(q.x, c.x, w), mix(q.mid, y, w) + Math.sin(w * Math.PI) * 0.9, mix(q.z, c.z, w), S, S, S); }
        }
        if (s.on <= 0) return;
        const a = (n > 1 ? mix(-1.2, 1.2, i / (n - 1)) : 0), e = back(s.on), r = R * (0.5 + 0.5 * e) + (g || 0) * 3, X = c.x + Math.sin(a) * r, Y = y + Math.cos(a) * r * 0.95;
        enter(X, Y + 0.06 * Math.sin(T * 2.2 + i), c.z - 0.3, -0.35, 0, -a, 1.3 * e); ARMS[i % ARMS.length](); leave();
        const B = v.blow, lit = B && g == null && i < B.at.length ? 1 - f(B.t, 0.02, 0.3) : 0; if (lit) facing('haze', X + Math.sin(a) * 0.5, Y + 0.6, c.z - 0.5, 1.2 * e, '#ff8a2e', 0.5 * lit, 'add');   // the weapon that strikes lights up, where it stands
      });
      if (v.blow) v.blow.at.forEach((q, i) => {   // each enemy struck wears the mark of one weapon, the nearest first
        const b = where(q.id), x = b ? b.x : q.x, z = b ? b.z : q.z, r = b ? b.r : 0.9, t = v.blow.t - 0.035 * i; if (b) { q.x = x; q.z = z; }
        mark(MARKS[i % MARKS.length], x, (b ? b.mid : 1) + r * 0.5, z + r * 0.6, r, t, x < c.x ? -1 : 1, i + v.blow.n); if (b && t >= 0) tint(b.o, '#c2410c', 0.35 * (1 - f(t, 0.05, 0.35)));
      });
      if (g != null) sparks(c.x, y + 0.5, c.z, 16, g, 0.7, 5, '#ffd86a', 7, 8, 0.14);
    } };

  const spark = (v, c, r) => { for (const e of v.ev) if (e.X != null && e.t < 0.5) { ring(c.x, c.z, r * (1 + 0.6 * out(e.t / 0.4)), 0.1, '#ffffff', 0.9 * (1 - e.t / 0.5)); sparks(c.x, c.mid, c.z + c.r * 0.7, 5, e.t, 0.4, 5, '#fff0c0', e.n + 1, 9, 0.11); } };   // a blow that the boon stops
  /* ---- Boon of Brahma: a lotus under the creature, a clear veil around it, and its flaw in red above, for both players */
  FX3.brahma = { fade: 0.8,
    event(v, e) { if (e.k === 'refuse') { e.X = wx(e.x); e.Z = wz(e.y); } },
    draw(v, p) {
      const g = v.gone, b = g == null || !v.c ? where(p.ward) : v.c; if (b) v.c = b; const c = v.c; if (!c) return;
      const k = g == null ? back(v.age / 0.45) : 1 - f(g, 0, 0.5), last = v.ev[v.ev.length - 1], hit = last ? 1 - f(last.t, 0, 0.3) : 0, blink = g == null && p.left < 2 ? 0.65 + 0.35 * Math.sin(T * 14) : 1, r = c.r * 1.3; if (k <= 0) return;
      if (v.small) lotusRow('petal', c.x, c.z, 7, r * 0.6 * k + (g || 0) * 2, r * 0.62 * k, 0.2 + (g || 0), 0.1, 0.06);   // one of many
      else { const g2 = g || 0, open = 0.5 + 0.5 * k; lotusRow('petal', c.x, c.z, 11, r * 0.55 * k + g2 * 2, r * 1.35 * k, 0.12 + g2, 0.1, 0.08 + g2 * 0.5); lotusRow('petal', c.x, c.z, 9, r * 0.52 * k + g2 * 1.6, r * 1.15 * k, 0.55 * open + g2, 0.35, 0.1 + g2 * 0.7); lotusRow('petal_light', c.x, c.z, 8, r * 0.5 * k + g2 * 1.2, r * 0.85 * k, 0.95 * open + g2, 0, 0.12 + g2); }
      put('dome', hit > 0.05 ? '#ffffff' : '#ffe6a8', Math.min(0.97, ((v.small ? 0.16 : 0.5) + 0.45 * hit) * k * blink), 'fade', c.x, 0.1, c.z, r, c.h * 1.2, r); ring(c.x, c.z, r, 0.09, '#fff0c0', 0.9 * k);
      if (g == null) tint(c.o, '#d9a84a', 0.2 + 0.4 * hit); lamp(c.x, c.mid, c.z + 2.4, '#ffe6a8', (0.3 + 0.8 * hit) * k, 7);
      if (v.small && !v.alone) { spark(v, c, r); return; } const q0 = v.small ? 0.7 : 1, Y = c.mid + c.h * 0.5 + 1.9 * (v.small ? 0.8 : 1) + 0.08 * Math.sin(T * 2.5); facing('disc', c.x, Y, c.z - 0.15, 0.95 * k * q0, '#2a1210', 0.7 * k); facing('ring', c.x, Y, c.z - 0.1, 1.02 * k * q0, '#ffd86a', 0.95 * k, 'fade', 0.92); enter(c.x, Y, c.z + 0.25, 0, 0.25 * Math.sin(T * 1.5), 0, 0.85 * k * q0); if (!p.sealed) prop('flaw_' + p.flaw, 0, 0, 0, 0.78, 0.78, 0.78, -0.55); leave();
      spark(v, c, r);
    } };

  /* ---- Ranks II and III of this wonder: a great lotus opens under the whole group, then each creature wears a light veil ; one sign shows the flaw of all, over the middle of the group (a creature that strays has its own). Rank III: the staff of Brahma walks with them, and every blow goes back to the one who struck. */
  FX3.brahma_field = { fade: 0.8,
    event(v, e) { if (e.X != null) { e.A = where(e.id); e.B = { x: wx(e.X), z: wz(e.Y) }; } },
    draw(v, p, dt) {
      const g = v.gone, x = wx(p.x), z = wz(p.y), R = p.r * MAP.sx, k0 = back(v.age / 0.6) * (1 - f(v.age, 1.1, 1.9)), rod = p.kind === 'brahma_rod'; v.subs = v.subs || new Map();
      if (k0 > 0) { lotusRow('petal', x, z, 16, R * 0.45 * k0, R * 0.6 * k0, 0.16, 0.1, 0.08, '#ffffff'); lotusRow('petal_light', x, z, 12, R * 0.3 * k0, R * 0.45 * k0, 0.4, 0.3, 0.1); disc(x, z, R * k0, '#ffe6a8', 0.25 * k0, 'add'); lamp(x, 2, z, '#ffe6a8', 1.4 * k0, 14); }
      if (g == null) { let n = 0, X = 0, Z = 0, top = 0; for (const id of p.wards) { const b = where(id); if (b && (v.mx == null || Math.hypot(b.x - v.mx, b.z - v.mz) < R * 1.4)) { n++; X += b.x; Z += b.z; top = Math.max(top, b.mid + b.h * 0.5); } } if (n) { const q = v.mx == null ? 1 : 1 - Math.exp(-dt * 4); v.mx = mix(v.mx == null ? X / n : v.mx, X / n, q); v.mz = mix(v.mz == null ? Z / n : v.mz, Z / n, q); v.top = mix(v.top == null ? top : v.top, top, q); } }
      const show = g == null ? back(f(v.age, 0.1, 0.6)) : 1 - f(g, 0, 0.5);
      if (v.mx != null && show > 0) {
        const mx = v.mx, mz = v.mz - (rod ? R * 0.4 : 0), hot = Math.min(1, v.ev.filter(e => e.B && e.t < 0.3).length * 0.25), len = Math.max(2.1, (v.top + 1.6) / 2.7), head = rod ? len * 2.7 : v.top;
        if (rod) { enter(mx, len * 1.2 * show - 2 * (1 - show), mz, 0.03 * Math.sin(T * 0.9), T * 0.5, 0.03 * Math.cos(T * 0.7), len * 1.25, len, len * 1.25); prop('arm_staff', 0, 0, 0); leave(); disc(mx, mz, 1.3 * show, '#ffcf6a', 0.3 * show, 'add'); for (let i = 1; i < 5; i++) facing('disc', mx, head - 0.7, mz, (0.5 + 0.35 * i) * (1 + hot * 0.5) * show, '#ffc24a', (0.1 + 0.12 * hot) * show, 'add'); lamp(mx, head, mz + 1.5, '#ffcf6a', (0.8 + 1.4 * hot) * show, 12); }
        const Y = head + 1.5 + 0.08 * Math.sin(T * 2.5), w = 1.2 * show; facing('disc', mx, Y, mz - 0.15, 0.95 * w, '#2a1210', 0.7 * show); facing('ring', mx, Y, mz - 0.1, 1.02 * w, '#ffd86a', 0.95 * show, 'fade', 0.92); enter(mx, Y, mz + 0.25, 0, 0.25 * Math.sin(T * 1.5), 0, 0.85 * w); prop('flaw_' + p.flaw, 0, 0, 0, 0.78, 0.78, 0.78, -0.55); leave();
      }
      for (const id of p.wards) { let s = v.subs.get(id); if (!s) v.subs.set(id, s = { ev: [], age: 0, gone: null, small: true }); s.age = v.age; s.ev = v.ev.filter(e => e.k === 'refuse' && e.id === id); const b = byId.get(id); s.gone = g != null ? g : !b || b.dead ? (s.gone || 0) + dt : null; const at = where(id); s.alone = !!at && v.mx != null && Math.hypot(at.x - v.mx, at.z - v.mz) > R * 1.4; if (s.gone == null || s.gone < 0.8) FX3.brahma.draw(s, { ward: id, left: p.left, flaw: p.flaw }); }
      for (const e of v.ev) if (e.A && e.B && e.t < 0.45) {   // the blow, on its way back
        const q = out(cl(e.t / 0.18)), o = 1 - f(e.t, 0.2, 0.45), ax = mix(e.A.x, e.B.x, Math.max(0, q - 0.55)), az = mix(e.A.z, e.B.z, Math.max(0, q - 0.55)); shaft(ax, e.A.mid, az, mix(e.A.x, e.B.x, q), mix(e.A.mid, 1.1, q), mix(e.A.z, e.B.z, q), 0.13, '#ffd86a', 0.9 * o, 'fade'); if (q > 0.95) sparks(e.B.x, 1.1, e.B.z, 6, e.t - 0.16, 0.35, 5, '#ffd86a', e.n + 3, 9, 0.12);
      }
    } };
  FX3.brahma_rod = FX3.brahma_field;

  /* ---- Khemet: the two powers that stay on. Read from the player: toggles, raPhase (raCharging / raFiring / raTargetPoint) and osirisActive. */
  const suns = {}, wards = new Map(), veils = {};
  function drawSun(side, dt) {   // Ra: a sun over the pyramid, one shaft of sunlight, a pool of light on the road. Nothing else.
    const p = W.players[side], active = raLit(p) >= 0; let s = suns[side]; if (!active && !s) return;
    if (!s) s = suns[side] = { on: 0, fire: 0, x: null, z: 0 };
    s.on = cl(s.on + (active ? dt / 0.5 : -dt / 0.4)); if (!s.on) { delete suns[side]; return; }
    const cap = !p.raAt && caps[side], c = cap ? { x: cap.sx, y: cap.sy } : raCenter(side, p), ax = cap ? { dx: 0, dy: 0, h: cap.y + cap.r * 1.72 } : p.raAt ? { dx: 0, dy: 0, h: 2 } : (SANCTUARY_MODELS.khemet && SANCTUARY_MODELS.khemet.apex) || { dx: 0, dy: 0, h: 5.4 }, R = CFG.raProtection.aoeRadius * MAP.sx;
    const charge = active && raCharging(p) ? raChargeFrac(p) : 0, firing = active && raFiring(p), pt = active ? raTargetPoint(W, p) : null, manual = p.raManual && raManualUnlocked(p);
    s.fire = cl(s.fire + (firing && pt ? dt / 0.12 : -dt / 0.22));
    if (pt) { const x = wx(pt.x), z = wz(pt.y), k = s.x == null || !s.fire && !charge ? 1 : 1 - Math.exp(-dt * 14); s.x = mix(s.x == null ? x : s.x, x, k); s.z = mix(s.x == null ? z : s.z, z, k); } else if (!s.fire) s.x = null;
    const op = out(s.on), X = wx(c.x) + ax.dx * MAP.sx, Z = wz(c.y) + ax.dy * MAP.sz, r = (0.62 + 0.03 * Math.sin(T * 1.7) + 0.26 * out(charge) + 0.2 * s.fire) * back(s.on), Y = ax.h + 0.95;
    prop('ra_sun', X, Y, Z, r, r, r, 0.2, T * 0.25, 0); faced('uraeus', X, Y, Z, r * 1.12); for (let i = 1; i < 6; i++) facing('disc', X, Y, Z, r * (1 + i * 0.22), '#ff9d1f', (0.1 + 0.04 * s.fire) * op, 'add');
    lamp(X, Y + 1, Z + 2, '#ffc95a', (0.7 + 0.8 * Math.max(charge, s.fire)) * op, 13);
    ring(wx(c.x), wz(c.y), raRange(p) * MAP.sx * op, 0.13, '#ffd76a', (manual ? 0.75 : 0.3) * op); if (manual) disc(wx(c.x), wz(c.y), raRange(p) * MAP.sx, '#ffd24a', 0.07 * op);
    if (s.x == null) return; const k = s.fire, w = k * (0.96 + 0.04 * Math.sin(T * 23)), x = s.x, z = s.z;
    if (charge) { disc(x, z, R * out(charge), '#ffb52e', 0.2 * charge, 'add'); ring(x, z, R, 0.1, '#ffdf85', 0.7 * charge); }
    if (!k) return;
    shaft(X, Y, Z, x, 0.1, z, R * 0.5 * w, '#ffb02a', 0.11 * k, 'add'); shaft(X, Y, Z, x, 0.1, z, R * 0.25 * w, '#ffb838', 0.2 * k, 'add'); shaft(X, Y, Z, x, 0.1, z, R * 0.085 * w, '#fff0b8', 0.9 * k, 'fade');
    disc(x, z, R, '#ffa826', 0.24 * k, 'add'); disc(x, z, R * 0.56, '#ffc04a', 0.2 * k, 'add', 0.12); ring(x, z, R, 0.12, '#ffe9a6', 0.9 * k); lamp(x, 2.2, z + 0.8, '#ffc04a', 1.5 * w, 11);
    for (let i = 0; i < 9; i++) { const q = (T * 0.8 + rnd(i)) % 1, a = rnd(i + 20) * PI2, d = R * 0.75 * Math.sqrt(rnd(i + 40)), S = 0.085 * (1 - q) * k; put('oct', '#ffe08a', 1, 'glow', x + Math.cos(a) * d, 0.2 + q * 2, z + Math.sin(a) * d, S, S * 1.7, S); }   // golden dust rising in the light
    if (firing && pt) for (const u of W.units) if (u.side !== side && !u.dead && Math.hypot(u.x - pt.x, u.y - pt.y) <= CFG.raProtection.aoeRadius) { const o = bodyOf(u.id); if (o) tint(o, '#e08a1c', 0.42 + 0.08 * Math.sin(T * 9 + u.id)); }
  }
  /* The capstone once it has left the pyramid (ranks II and III): over a tower, on its way, or high above the road (FX3.ra_zenith moves it). The pyramid is cut where it stood (cutTop). */
  const caps = {}, CAP = { home: 4.78, r: 0.34, big: 0.95, cut: 4.805, high: 10.5, huge: 1.35 };
  const roofOf = (o) => { if (!o) return 3; if (o.capTop == null) { const b = new THREE.Box3().setFromObject(o.group); if (!isFinite(b.max.y)) return 3; o.capTop = b.max.y; } return o.capTop; };
  function cutTop(side, on) {
    const o = sanc3[side]; if (!o || !!o.cut === on) return; o.cut = on;
    o.group.traverse((m) => { if (!m.isMesh || !m.material) return; if (on) { m.capOwn = m.material; const own = (q) => { const c = q.clone(); c.onBeforeCompile = q.onBeforeCompile; c.customProgramCacheKey = q.customProgramCacheKey; c.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), CAP.cut)]; return c; }; m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material); } else if (m.capOwn) { for (const q of [].concat(m.material)) q.dispose(); m.material = m.capOwn; m.capOwn = null; } });
    if (on) renderer.localClippingEnabled = true;
  }
  function drawCap(side, dt) {
    const p = W.players[side], z = activePower(W, side, 'ra_zenith', p.seat), q = p.perch, out0 = !p.raAt && ((z && (z.phase !== 'back' || z.t < CFG.ra_zenith.back)) || (q && (q.fly || q.b))); let c = caps[side];
    if (!out0) { if (c) { delete caps[side]; cutTop(side, false); } return; }
    if (!c) { const h = raHome(p); c = caps[side] = { x: wx(h.x), z: wz(h.y), y: CAP.home, r: CAP.r, turn: 0, spin: 0 }; } cutTop(side, true);
    let X, Y, Z, r;
    if (z) { X = wx(z.x); Z = wz(z.y); const up = z.phase === 'rise' ? io(f(z.t, 0, z.up)) : z.phase === 'burn' ? 1 : 1 - io(f(z.t, 0, CFG.ra_zenith.back)); if (c.y0 == null) { c.y0 = c.y; c.r0 = c.r; }
      if (z.phase === 'back') { const b = q && q.b ? W.buildings.find(e => e.id === q.b) : null, h = b || raHome(p), k = 1 - up; X = mix(X, wx(h.x), k); Z = mix(Z, wz(h.y), k); c.y0 = b ? roofOf(B3.get(b.id)) + 0.7 : CAP.home; c.r0 = b ? CAP.big : CAP.r; }
      Y = mix(c.y0, CAP.high, up); r = mix(c.r0, CAP.huge, up); c.spin = mix(c.spin, z.phase === 'burn' ? 0.5 : 1.1, cl(dt * 2)); }
    else { c.y0 = null; X = wx(q.x); Z = wz(q.y); const o = q.b ? B3.get(q.b) : null, top = q.b ? roofOf(o) + 0.7 : CAP.home, size = q.b ? CAP.big : CAP.r;
      if (q.fly) { const d = Math.hypot(q.to.x - q.x, q.to.y - q.y), k = cl(1 - d / q.way); if (c.way !== q.way) { c.way = q.way; c.ya = c.y; c.ra = c.r; } Y = mix(c.ya, top, io(k)) + Math.sin(k * Math.PI) * 2.2; r = mix(c.ra, size, out(k)); c.spin = 1.6; }
      else { c.way = null; Y = top + 0.12 * Math.sin(T * 1.3); r = size; c.spin = mix(c.spin, 0.25, cl(dt * 2)); } }
    c.x = X; c.y = Y; c.z = Z; c.r = r; c.turn += c.spin * dt; c.sx = z ? z.x : q.x; c.sy = z ? z.y : q.y;
    prop('capstone', X, Y, Z, r, r, r, 0, c.turn, 0); disc(X, Z, r * 1.1, '#1a120c', 0.28); lamp(X, Y + 1.5, Z + 2, '#ffd27a', 0.6, 8);
  }
  /* Rank III: sunlight gathers in the capstone, and falls straight under it, with all its strength. */
  FX3.ra_zenith = { fade: 0.4,
    phase(v) { if (v.phase === 'burn') v.lit = 0; },
    draw(v, p, dt) {
      const c = caps[p.side], g = v.gone; if (!c || g != null) return; const burn = p.phase === 'burn'; v.fire = cl((v.fire || 0) + (burn ? dt / 0.35 : -dt / 0.3)); const k = v.fire, R = p.r * MAP.sx, x = c.x, z = c.z, top = c.y + c.r * 1.72, wake = p.phase === 'rise' ? f(p.t, 0.4 * p.up, p.up) : p.phase === 'burn' ? 1 : k, w = k * (0.97 + 0.03 * Math.sin(T * 19));
      for (let i = 0; i < 7; i++) { const a = i / 7 * PI2 + T * 0.12, d = 7 * (1 - 0.25 * k); shaft(x + Math.cos(a) * d, top + 9, z + Math.sin(a) * d * 0.6, x, top - 0.3, z, 0.55, '#ffe08a', (0.05 + 0.1 * k) * wake, 'add'); }   // the light of the sun, drawn in
      const S = (0.55 + 0.6 * k) * out(wake); prop('ra_sun', x, top + 0.75, z, S, S, S, 0.2, T * 0.4, 0); for (let i = 1; i < 7; i++) facing('disc', x, top + 0.75, z, S * (1 + i * 0.3), '#ff9d1f', (0.1 + 0.05 * k) * wake, 'add'); lamp(x, top + 2, z + 2, '#ffc95a', 0.6 + 1.2 * k, 18);
      if (p.phase === 'rise') { const X = wx(p.to.x), Z = wz(p.to.y); disc(X, Z, R, '#ffb52e', 0.16 * wake, 'add'); ring(X, Z, R, 0.1, '#ffdf85', 0.35 + 0.4 * wake); }   // where it will burn
      if (!k) return;
      shaft(x, c.y, z, x, 0.1, z, R * 0.95 * w, '#ffa51e', 0.13 * k, 'add'); shaft(x, c.y, z, x, 0.1, z, R * 0.6 * w, '#ffb838', 0.22 * k, 'add'); shaft(x, c.y, z, x, 0.1, z, R * 0.3 * w, '#fff0b8', 0.85 * k, 'fade');
      disc(x, z, R, '#ffa826', 0.3 * k, 'add'); disc(x, z, R * 0.6, '#ffe08a', 0.35 * k, 'add', 0.12); ring(x, z, R, 0.14, '#ffe9a6', 0.9 * k); lamp(x, 2.4, z + 1, '#ffc04a', 2 * w, 16);
      for (let i = 0; i < 26; i++) { const q = (T * 0.9 + rnd(i)) % 1, a = rnd(i + 20) * PI2, d = R * 0.9 * Math.sqrt(rnd(i + 40)), s = 0.12 * (1 - q) * k; put('oct', i % 3 ? '#ffe08a' : '#ff9a2e', 1, 'glow', x + Math.cos(a) * d, 0.2 + q * 3.4, z + Math.sin(a) * d, s, s * 1.8, s); }
      v.trail = v.trail || []; const last = v.trail[v.trail.length - 1]; if (burn && (!last || Math.hypot(last.x - x, last.z - z) > R * 0.45)) { v.trail.push({ x: x, z: z, t: 0 }); if (v.trail.length > 14) v.trail.shift(); }
      for (const e of v.trail) { e.t += dt; const q = 1 - f(e.t, 1, 5); if (q > 0) { disc(e.x, e.z, R * 0.8, '#2a1408', 0.34 * q); if (e.t < 2.4) flame(e.x + R * 0.3 * Math.cos(e.x * 9), e.z + R * 0.3 * Math.sin(e.z * 9), 0.9 * (1 - f(e.t, 0.6, 2.4)), 0.2, Math.round(e.x * 7), 0.05); } }   // scorched road behind it
      if (burn) for (const u of W.units) if (u.side !== p.side && !u.dead && groundDist(u, p.x, p.y) <= p.r) { const o = bodyOf(u.id); if (o) tint(o, '#ff8a1c', 0.5 + 0.1 * Math.sin(T * 11 + u.id)); }
    } };
  function drawWard(key, side, o, hp, big, dt, on) {   // one guarded building
    let w = wards.get(key); if (!w) { if (!on) return; wards.set(key, w = { on: 0, hit: 9, hp: hp, age: 9, r: 0, h: 0, n: wards.size }); }
    w.seen = true; if (!o) return; if (hp < w.hp - 0.01) w.hit = 0; w.hp = hp; w.hit += dt; w.age += dt; const g = o.group.position;
    if (w.age > 1) { w.age = 0; const b = new THREE.Box3().setFromObject(o.group); w.r = Math.min(big ? 7 : 3.4, Math.max(1.3, (b.max.x - b.min.x) / 2, (b.max.z - b.min.z) / 2) * 1.08); w.h = Math.min(big ? 7.4 : 6.5, Math.max(1.6, b.max.y - g.y) * 1.12); }
    const delay = w.delay == null ? (w.delay = Math.min(0.8, Math.abs(g.x - wx(W.players[side].sanctuaire.x)) * 0.02)) : w.delay;   // the blessing spreads from the Sanctuary
    w.on = on ? w.on + dt : Math.min(w.on, delay + 0.5) - dt * 1.6; if (w.on <= 0) { wards.delete(key); return; }
    const k = f(w.on, delay, delay + 0.5); if (!k) return; const e = out(k), hit = 1 - f(w.hit, 0, 0.45), birth = 1 - f(w.on, delay + 0.2, delay + 1), r = w.r * (0.7 + 0.3 * e);
    put('dome', hit > 0.05 ? '#b8ffe0' : '#35d6a4', Math.min(0.97, (0.42 + 0.05 * Math.sin(T * 2 + w.n) + 0.5 * hit + 0.35 * birth) * e), 'fade', g.x, 0.06, g.z, r, w.h * e, r);
    disc(g.x, g.z, r, '#1fa585', (0.16 + 0.2 * hit) * e); ring(g.x, g.z, r, 0.13, '#7df0c8', 0.85 * e); ring(g.x, g.z, r * 0.93, 0.05, '#ffd76a', 0.8 * e);
    const q = big ? 1.05 : 0.44 + 0.06 * r; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; enter(g.x + Math.cos(a) * r, (back(k) - 1) * 2.3 * q, g.z + Math.sin(a) * r, 0, 0, 0, q); prop('djed', 0, 0, 0); leave(); }
    const n = Math.round(PI2 * r / (big ? 1.5 : 0.95)), tile = PI2 * r / n; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI2; enter(g.x + Math.cos(a) * r, 0.05, g.z + Math.sin(a) * r, 0, -a, 0); prop('ward_frieze', 0, 0, 0, tile, tile * back(k), tile); leave(); }   // border of papyrus and buds
  }
  /* From level 3 the shield also covers the creatures: a thin veil, since there may be a hundred of them. At level 5 it burns with the fire of Ra. */
  function drawVeils(side, dt) {
    const on = osirisAllies(W, side) > 0, hot = osirisFire(W, side); let s = veils[side]; if (!s) { if (!on) return; s = veils[side] = { k: 0, hot: 0 }; }
    s.k = cl(s.k + (on ? dt / 0.6 : -dt / 0.35)); s.hot = cl(s.hot + (hot ? dt / 0.6 : -dt / 0.35)); if (!s.k) { delete veils[side]; return; }
    const k = out(s.k), h = s.hot * k, R = CFG.osiris.fire.radius * MAP.sx, own = W.units.filter(u => u.side === side && !u.dead);
    for (const u of own) {
      const b = where(u.id); if (!b) continue; const r = b.r * 1.05, q = rnd(u.id);
      put('dome', '#35d6a4', 0.5 * k * (1 - 0.6 * h), 'fade', b.x, 0.08, b.z, r, b.h * 1.12 * k, r); ring(b.x, b.z, r, 0.07, '#7df0c8', 0.6 * k);
      if (h) { put('dome', '#ffb52e', 0.75 * h, 'fade', b.x, 0.08, b.z, r * 1.06, b.h * 1.18 * k, r * 1.06); ring(b.x, b.z, R, 0.09, '#ffb52e', 0.55 * h); for (let i = 0; i < 5; i++) { const a = T * 1.3 + q * PI2 + i * PI2 / 5; flame(b.x + Math.cos(a) * R * 0.92, b.z + Math.sin(a) * R * 0.92, 0.8 * h, 0.17, u.id * 3 + i, 0.05); } }
    }
    if (h > 0.5) for (const u of W.units) if (u.side !== side && !u.dead && own.some(m => groundDist(m, u.x, u.y) <= CFG.osiris.fire.radius)) {   // the enemies it burns
      const b = where(u.id); if (!b) continue; tint(b.o, '#e8601c', 0.4 + 0.1 * Math.sin(T * 10 + u.id)); for (let i = 0; i < 2; i++) { const g = (T * 1.4 + rnd(u.id + i * 9)) % 1; put('oct', '#ff9a2e', 1, 'glow', b.x + (rnd(u.id + i) - 0.5) * b.r, b.mid + g * 1.2, b.z + 0.3, 0.09 * (1 - g), 0.16 * (1 - g), 0.09 * (1 - g)); }
    }
  }
  function syncKhemet(dt) {
    for (const w of wards.values()) w.seen = false;
    for (const side of ['left', 'right']) {
      drawCap(side, dt); drawSun(side, dt); drawVeils(side, dt); const on = osirisActive(W, side); if (!on && !wards.size) continue;
      drawWard('s' + side, side, sanc3[side], W.players[side].sanctuaire.hp, true, dt, on);
      for (const b of W.buildings) if (!b.dead && b.side === side && (b.type === 'recruit' || b.type === 'tower') && !Fog3D.hides(b)) drawWard(b.id, side, B3.get(b.id), b.hp, false, dt, on);
    }
    for (const [k, w] of wards) if (!w.seen) wards.delete(k);
  }

  /* --- one view per power, matched by id --- */
  const views = new Map();
  /* ---- Harmony of the spheres (docs/01, docs/19): a fragment of a sounding object rings one last time, breaks, and a sphere of sound leaves its building.
   * The wall is a thin glass: it bends the picture behind it (a copy of the frame, taken once per wave), it is dense on its outline only, and the figures of a
   * vibrating plate run over it. Two paler echoes follow. wall, edge: colours of the pantheon. */
  const CHIME = { olympe: ['#f2b63c', '#fff3c8'], khemet: ['#1fc7b6', '#d6fff4'], asgard: ['#e08a1e', '#e4f4ff'], svarga: ['#ff7a2a', '#ffe6b0'] };
  const RUBBLE = { olympe: ['#c9562f', '#e9e2d0', '#b8ab92'], khemet: ['#e3c98a', '#cdae6c', '#a8854c'], asgard: ['#5f4029', '#7b5636', '#e6edf2'], svarga: ['#c98068', '#eadcc4', '#a65f4a'] };   // roof, wall, stone
  const SOUND = { charge: 0.45, hold: 0.16, fade: 0.75, echoes: [[0.13, 0.42], [0.26, 0.2]] };
  let frame = null, shellGeo = null;
  function shellMaterial(glass) {
    return new THREE.ShaderMaterial({
      uniforms: { uFrame: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uWall: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uOp: { value: 0 }, uEat: { value: 0 }, uAge: { value: 0 }, uR: { value: 1 } },
      transparent: true, depthWrite: false, side: glass ? THREE.FrontSide : THREE.DoubleSide,
      vertexShader: `uniform float uAge, uR; varying vec3 vN, vV, vDir; varying float vY;
        void main() {
          vDir = position; float q = sin(acos(clamp(position.y, -1.0, 1.0)) * 26.0 - uAge * 34.0);
          vec3 p = position * (1.0 + 0.05 * q / max(uR, 3.0)); vec4 w = modelMatrix * vec4(p, 1.0), m = viewMatrix * w;
          vY = w.y; vN = normalize(normalMatrix * position); vV = -m.xyz; gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: `uniform sampler2D uFrame; uniform vec2 uRes; uniform vec3 uWall, uEdge; uniform float uOp, uEat, uAge, uR; varying vec3 vN, vV, vDir; varying float vY;
        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float pole(vec3 d, vec3 a) { return sin(acos(clamp(dot(d, normalize(a)), -1.0, 1.0)) * 21.0 - uAge * 9.0); }
        void main() {
          if (vY < 0.02) discard;
          vec3 d = normalize(vDir), n = normalize(vN); float ndv = abs(dot(n, normalize(vV))), out1 = 1.0 - ndv;
          float rim = pow(out1, 2.4), thin = pow(out1, 9.0), foot = exp(-vY * 1.5);
          float s = pole(d, vec3(0.0, 1.0, 0.0)) + pole(d, vec3(0.9, 0.25, 0.3)) + pole(d, vec3(-0.6, 0.3, 0.75)) + pole(d, vec3(-0.25, 0.3, -0.9));
          float figure = smoothstep(0.42, 0.0, abs(s)) * (0.34 + 0.9 * rim);
          float e = n3(d * uR * 2.6) * 0.6 + n3(d * uR * 6.0) * 0.4, eat = uEat * 1.1 - 0.08; if (e < eat) discard;   // the wall crumbles in fine grains, of the same size whatever its radius
          float burn = uEat > 0.0 ? smoothstep(0.07, 0.0, e - eat) * (0.12 + 0.6 * rim) : 0.0;
          float tone = clamp(rim * 0.70 + figure * 0.34 + foot * 0.45, 0.0, 0.92), light = clamp(thin * 0.95 + foot * foot * 0.55 + burn + figure * rim * 0.5, 0.0, 1.0);
          ${glass ? `vec2 uv = gl_FragCoord.xy / uRes, bend = -n.xy * vec2(uRes.y / uRes.x, 1.0) * (0.012 + 0.055 * rim + 0.010 * s * rim) * uOp * (1.0 - uEat) * (1.0 - uEat);
          vec3 c = vec3(texture2D(uFrame, uv + bend * 0.86).r, texture2D(uFrame, uv + bend).g, texture2D(uFrame, uv + bend * 1.14).b);
          c = mix(c, uWall, tone * uOp); c = mix(c, uEdge, light * uOp); gl_FragColor = vec4(c, 1.0);`
          : `gl_FragColor = vec4(mix(uWall, uEdge, light), clamp(tone * 0.75 + light * 0.6, 0.0, 1.0) * uOp);`}
        }`,
    });
  }
  function grabFrame(r) {   // what is behind the wall: everything opaque is already drawn when the first transparent shape comes
    const w = r.domElement.width, h = r.domElement.height;
    if (!frame || frame.image.width !== w || frame.image.height !== h) { if (frame) frame.dispose(); frame = new THREE.DataTexture(null, w, h, THREE.RGBFormat); frame.minFilter = frame.magFilter = THREE.LinearFilter; frame.generateMipmaps = false; }
    r.copyFramebufferToTexture(_flat, frame);
  }
  const _flat = new THREE.Vector2(0, 0);
  function shells(v) {   // far wall, near wall, echoes ; one set per wave
    if (v.shells) return v.shells;
    if (!shellGeo) { shellGeo = new THREE.SphereBufferGeometry(1, 96, 64); }
    const make = (glass, order, side) => { const m = new THREE.Mesh(shellGeo, shellMaterial(glass)); if (side) m.material.side = side; m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
    const o = v.shells = { near: make(true, 5), far: make(false, 4, THREE.BackSide), echoes: SOUND.echoes.map(() => make(false, 6, THREE.FrontSide)) };
    o.near.onBeforeRender = r => { grabFrame(r); const u = o.near.material.uniforms; u.uFrame.value = frame; u.uRes.value.set(frame.image.width, frame.image.height); };
    return o;
  }
  function shell(m, x, y, z, r, op, eat, age, c) {
    m.visible = r > 0.05 && op > 0.01; if (!m.visible) return; m.position.set(x, y, z); m.scale.setScalar(r); const u = m.material.uniforms;
    u.uWall.value.copy(color(c[0])); u.uEdge.value.copy(color(c[1])); u.uOp.value = op; u.uEat.value = eat; u.uAge.value = age; u.uR.value = r;
  }
  const glow = (x, y, z, r, c, heart, o) => { for (let i = 0; i < 7; i++) { const q = i / 6; facing('disc', x, y, z, r * (1 - 0.8 * q), q > 0.6 ? heart : c, o * (0.06 + 0.24 * q * q), 'add'); } };   // light without an edge
  /* the swept creature: lit by the wall, lifted, gone in motes carried outwards */
  function swept(e, X, Z, c) {
    const x = e.a ? e.a.x : e.x, z = e.a ? e.a.z : e.z, mid = e.a ? e.a.mid : 1, L = Math.hypot(x - X, z - Z) || 1, dx = (x - X) / L, dz = (z - Z) / L, k = f(e.t, 0.12, 0.75);
    if (e.a && e.a.o.group.parent) {
      const o = e.a.o; if (e.y0 == null) e.y0 = o.group.position.y;
      if (k < 1) { tint(o, c[1], 0.8 - 0.3 * k); const q = tinted.get(o); if (q) for (const [, , own] of q.list) for (const m of [].concat(own)) { m.transparent = true; m.opacity = 1 - io(k); } o.group.position.set(e.a.x + dx * 1.1 * out(k), e.y0 + 1.5 * out(k), e.a.z + dz * 1.1 * out(k)); }
      else o.group.visible = false;
    }
    if (e.t > 1.5) return; const n = 22, h = e.a ? e.a.h : 1.6, r = e.a ? e.a.r : 0.7;
    for (let i = 0; i < n; i++) {
      const s = e.n * 41 + i, t0 = 0.08 + 0.5 * rnd(s + 3), a = e.t - t0; if (a < 0 || a > 0.85) continue; const g = a / 0.85, S = 0.1 * (0.5 + rnd(s + 5)) * (1 - g);
      put('oct', i % 3 ? c[0] : c[1], 1, 'glow', x + (rnd(s) - 0.5) * 2 * r + dx * (0.8 + 2.4 * rnd(s + 7)) * out(g), mid + (rnd(s + 1) - 0.5) * h + 0.8 * t0 + 1.6 * g, z + (rnd(s + 2) - 0.5) * 2 * r + dz * (0.8 + 2.4 * rnd(s + 7)) * out(g), S, S * 1.5, S, a * 4 + i, i, 0);
    }
  }
  FX3.harmonie = { fade: SOUND.hold + SOUND.fade + 0.6,
    event(v, e) { e.a = where(e.id); if (!e.a) { e.x = wx(e.x); e.z = wz(e.y); } },
    draw(v, p, dt) {
      const c = CHIME[W.players[p.side].faction] || CHIME.olympe, X = wx(p.x), Z = wz(p.y), Y = v.h || (v.h = p.h || Harmony3D.height(p)), S = shells(v), g = v.gone;
      if (p.phase === 'charge') {   // the fragment trembles (js3d/harmony3d.js) ; dust and light run towards it
        const k = cl(v.pt / SOUND.charge);
        glow(X, Y + 0.5 * k, Z, 0.7 + 1.3 * k, c[0], c[1], 0.7 * k);
        for (let i = 0; i < 3; i++) { const q = k * 1.5 - i * 0.28; if (q > 0 && q < 1) facing('ring', X, Y + 0.5 * k, Z, 0.4 + 2.6 * out(q), c[1], 0.75 * (1 - q), 'fade', 1 - 0.05 / (0.2 + q)); }   // it tinkles
        for (let i = 0; i < 34; i++) { const t0 = 0.55 * rnd(i + 11), q = f(k, t0, t0 + 0.45); if (q <= 0 || q >= 1) continue; const a = rnd(i) * PI2, r = (3 + 4 * rnd(i + 5)) * (1 - inn(q)), y = mix(0.2 + 1.5 * rnd(i + 8), Y + 0.5, io(q)), s = 0.06 + 0.07 * rnd(i + 2); put('oct', i % 3 ? c[0] : c[1], 1, 'glow', X + Math.cos(a) * r, y, Z + Math.sin(a) * r, s, s, s, T * 5 + i, i, 0); }
        lamp(X, Y + 1, Z, c[0], 1.4 * k, 9); return;
      }
      if (v.r0 == null) { v.r0 = 0; v.path = []; addShake(2.5); }
      const R = Math.max(0.1, p.front * MAP.sx), born = f(v.pt, 0, 0.07), eat = g == null ? 0 : f(g, SOUND.hold, SOUND.hold + SOUND.fade), op = born * (1 - 0.75 * eat), age = v.pt + (g || 0);
      v.path.push([age, R]); const at = t => { if (t <= 0) return 0; for (let i = v.path.length - 1; i > 0; i--) if (v.path[i - 1][0] <= t) { const a = v.path[i - 1], b = v.path[i]; return b[0] > a[0] ? mix(a[1], b[1], cl((t - a[0]) / (b[0] - a[0]))) : b[1]; } return v.path[0][1]; };
      const cy = Math.min(Y, R * 0.5) * (1 - f(R, 2, 14));   // born at the height of the fragment, then centred on the ground of its building
      shell(S.far, X, cy, Z, R, op * 0.55, eat, age, c); shell(S.near, X, cy, Z, R * 1.001, eat < 1 ? op : 0, eat, age, c);
      S.echoes.forEach((m, i) => { const [late, o] = SOUND.echoes[i], r = at(age - late); shell(m, X, cy * 0.8, Z, r * 0.985, r < R * 0.995 || g == null ? o * (1 - f(g || 0, 0, SOUND.hold + 0.15)) : 0, 0, age - late, c); });
      const flash = 1 - f(v.pt, 0, 0.3); if (g == null && flash > 0) { glow(X, Math.max(1, Y * flash), Z, 2.2 + 5 * (1 - flash), c[0], c[1], flash); for (let i = 0; i < 12; i++) { const a = i / 12 * PI2 + rnd(i) * 0.5, L = 2 + 5 * (1 - flash) + 2 * rnd(i + 3), y = 0.15 + 0.75 * rnd(i + 6); seg(X + Math.cos(a) * L * 0.4, 1 + y * L * 0.4, Z + Math.sin(a) * L * 0.4, X + Math.cos(a) * L, 1 + y * L, Z + Math.sin(a) * L, 0.035 * flash, c[1], 0.9 * flash, 'add'); } }
      if (p.b || p.h) for (let i = 0; i < 34; i++) {   // the building flies apart
        const t = age, a = rnd(i) * PI2, w = 3.5 + 7 * rnd(i + 40), up = 5 + 7 * rnd(i + 20), y = 0.4 + 2 * rnd(i + 60) + up * t - 11 * t * t, q = 1 - f(t, 0.8, 1.5); if (y < -0.2 && t > 0.3 || q <= 0) continue;
        const b = (0.16 + 0.3 * rnd(i + 80)) * q; put('box', (RUBBLE[W.players[p.side].faction] || RUBBLE.olympe)[i % 3], 1, 'soft', X + Math.cos(a) * (0.6 + w * t), y, Z + Math.sin(a) * (0.6 + w * t), b * 1.5, b * 0.7, b, t * 9 + i, i, t * 7); }
      const k = (1 - eat) * (1 - eat); disc(X, Z, R, c[0], 0.05 * k, 'fade', 0.09); ring(X, Z, R * 0.997, Math.min(2.6, 0.3 + R * 0.12), c[0], 0.2 * k, 'fade', 0.11); ring(X, Z, R * 0.998, 0.2, c[1], 0.85 * k, 'fade', 0.14);
      const v0 = v.r1 == null || !(dt > 0) ? v.v1 || 0 : (R - v.r1) / dt; v.v1 = v0; v.r1 = R; const push = g == null ? cl(v0 / 14) : (1 - f(g, 0, 0.35)) * 0.35;   // dust raised by the foot of the wall
      if (push > 0.03) for (let i = 0; i < 90; i++) {
        const a = rnd(i) * PI2, L = 0.32 + 0.3 * rnd(i + 21), q = (age / L + rnd(i + 9)) % 1, late = q * L, r = at(age - late) + 0.6 * rnd(i + 33) - 0.2; if (r < 1.2) continue;
        const h = (0.5 + 0.9 * rnd(i + 14)) * 4 * q * (1 - q) * push, z = (0.07 + 0.11 * rnd(i + 27)) * (1 - 0.6 * q) * Math.min(1, R / 5); put('ico', i % 5 ? (i % 2 ? '#b59a68' : '#8d7a4e') : c[1], 1, i % 5 ? 'soft' : 'glow', X + Math.cos(a) * r, 0.08 + h, Z + Math.sin(a) * r, z, z, z, q * 6 + i, i, 0); }
      if (eat > 0) for (let i = 0; i < 220; i++) {   // the wall falls into motes
        const y = (i + 0.5) / 220, a = i * 2.39996, q = Math.sqrt(1 - y * y), t = g - SOUND.hold - 0.5 * SOUND.fade * rnd(i + 4); if (t < 0 || t > 0.8) continue;
        const h = t / 0.8, r = R + 0.5 * h; if (camera.position.distanceToSquared(_a.set(X + Math.cos(a) * q * r, y * r, Z + Math.sin(a) * q * r)) < 400) continue; const s = 0.17 * (0.5 + rnd(i)) * Math.sin(Math.PI * Math.min(1, h + 0.15)); put('oct', i % 2 ? c[0] : c[1], 1, 'glow', X + Math.cos(a) * q * r, y * r - 0.9 * h * h, Z + Math.sin(a) * q * r, s, s, s, h * 5 + i, i, 0);
      }
      lamp(X, 3, Z, c[0], 1.3 * (1 - f(v.pt, 0, 0.7)), 18);
      for (const e of v.ev) swept(e, X, Z, c);
    },
    close(v) { for (const e of v.ev) if (e.a && e.a.o.group.parent) e.a.o.group.visible = false; if (v.shells) for (const m of [v.shells.near, v.shells.far, ...v.shells.echoes]) { scene.remove(m); m.material.dispose(); } v.shells = null; } };

  function close(v) { const F = FX3[v.kind]; if (F.drop) for (const e of v.ev) F.drop(v, e); if (F.close) F.close(v); }
  function reset() { for (const v of views.values()) close(v); views.clear(); spectral.clear(); bursts.length = strikes.length = 0; delete suns.left; delete suns.right; for (const k of ['left', 'right']) { delete caps[k]; cutTop(k, false); } delete veils.left; delete veils.right; wards.clear(); api.aim = null; }
  function read(v, F) {   // phase changes and new events ; also run once after the removal, for a power that ends on an event
    const p = v.p; if (p.phase !== v.phase) { v.phase = p.phase; v.pt = 0; if (F.phase) F.phase(v); }
    const log = p.log; for (; v.seen < log.length; v.seen++) { const e = Object.assign({}, log[v.seen], { t: 0, n: v.seen }); if (F.event) F.event(v, e); v.ev.push(e); }
  }
  function sync(world, dt) {
    if (root.parent !== scene) { scene.add(root); if (!from) for (const l of lamps) scene.add(l); }
    if (world !== W) { reset(); W = world; }
    if (MFUI.mode === 'pause') dt = 0;   // the game loop keeps handing time to the scene during the pause
    eye.copy(camera.position); if (roadMatrix) { const m = roadMatrix.elements, x = eye.x - m[12], z = eye.z - m[14]; eye.set(x * m[0] + z * m[2], eye.y, x * m[8] + z * m[10]); }   // turned about the vertical only
    T += dt; uT.value = T; lit = 0; depth = 0; for (const l of lamps) l.intensity = 0;
    byId.clear(); for (const u of world.units) byId.set(u.id, u);
    const list = world.powers.concat(wavesAsPowers(world)); for (const v of views.values()) v.here = false;
    for (const p of list) {
      if (!FX3[p.kind]) continue; let v = views.get(p.id);
      if (!v) { v = { kind: p.kind, d: p.side === 'left' ? 1 : -1, age: 0, phase: null, pt: 0, seen: 0, ev: [], gone: null }; views.set(p.id, v); }
      v.p = p; v.here = true;
    }
    for (const [id, v] of views) {
      const F = FX3[v.kind]; v.age += dt; v.pt += dt; for (const e of v.ev) e.t += dt;
      if (!v.here) v.gone = v.gone == null ? 0 : v.gone + dt;
      read(v, F); if (v.gone > F.fade) { close(v); views.delete(id); continue; }
      if (v.kind !== 'ra_zenith') F.draw(v, v.p, dt);   // drawn after its capstone, below
      while (v.ev.length && v.ev[0].t > 2.2) { const e = v.ev.shift(); if (F.drop) F.drop(v, e); }
    }
    syncSpectral(world, dt); syncZeus(world, dt); syncKhemet(dt); for (const v of views.values()) if (v.kind === 'ra_zenith') FX3.ra_zenith.draw(v, v.p, dt); if (api.aim) drawAim(api.aim);
    shapes.T = T; if (api.scenery) api.scenery(shapes, dt);
    if (typeof Harmony3D !== 'undefined') Harmony3D.scene(shapes, dt);
    if (typeof Knell3D !== 'undefined') Knell3D.scene(shapes, dt);
    flushTints(dt); flush();
  }
  /* The same shapes for the challenges of the gods (js3d/feats3d.js), which draw their own things every frame through `scenery`. */
  const shapes = { T: 0, bolt, wave, haze, beam, put, prop, disc, ring, seg, facing, sparks, dust, lamp, shaft, enter, leave, where, tint, cl, out, rnd, arms: ARMS };
  const api = { shared: { GEO: GEO, PROPS: PROPS, BEASTS: BEASTS, uT: uT }, scenery: null, aim: null, props: props, beast: beast, sync: sync, clear: reset, strike: strike, stats: () => { let n = 0, calls = 0; for (const k in batches) { const c = batches[k].mesh.count; n += c; if (c) calls++; } return { shapes: n, calls: calls, views: views.size }; } };
  return api;
};
let Powers3D = makePowers3D();
