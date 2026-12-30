/* =====================================================================
 * Myths Fight 3D — bell3d.js
 * The great bell of the knell (docs/19 « Glas des dieux »): it comes down over the bridge, swings, splits a little more at each toll, draws the souls in, and bursts at the fourth.
 *   - Turned in bronze (one profile, both walls), relief and patina computed in the shader. It is cut in advance into SHARDS pieces: the cracks that glow are the very lines it breaks along.
 *   - Also the whirl of souls that rises into it, and the mist it drags over the ground.
 * One per road. Everything follows the time of the match (`age`: seconds since the last toll), so pause and speed need nothing. Used by knell3d.js only.
 * ===================================================================== */
const Bell3D = (function () {
  const SHARDS = 26, SIZE = 0.76, HANG = 5.4, PIVOT = 17, BEAT = Math.PI * 8 / 15, DROP = 4.2;   // its size, next to the numbers of PROFILE ; height of its lip ; of the point it swings from, above the lip ; four full swings between two tolls, 15 s apart ; seconds it takes to come down
  const PROFILE = [[0, 6.34], [0.6, 6.33], [1.15, 6.2], [1.52, 5.95], [1.7, 5.62], [1.74, 5.42], [1.9, 5.34], [1.92, 5.2], [1.79, 5.1], [1.81, 4.95], [1.84, 4.2], [1.96, 4.1], [1.97, 3.98], [1.88, 3.88], [1.97, 3.2], [2.1, 2.5], [2.26, 2.0], [2.4, 1.92], [2.43, 1.62], [2.36, 1.5], [2.58, 1.05], [2.92, 0.55], [3.24, 0.2], [3.36, 0.04], [3.3, -0.08], [3.08, -0.04], [2.84, 0.3], [2.5, 0.85], [2.2, 1.7], [1.9, 3.1], [1.68, 4.6], [1.42, 5.5], [0.7, 5.86], [0, 5.9]];
  const NOISE = `
    float hs(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float ns(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hs(i), hs(i + vec3(1, 0, 0)), f.x), mix(hs(i + vec3(0, 1, 0)), hs(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hs(i + vec3(0, 0, 1)), hs(i + vec3(1, 0, 1)), f.x), mix(hs(i + vec3(0, 1, 1)), hs(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float fb(vec3 p) { return 0.55 * ns(p) + 0.3 * ns(p * 2.1 + 7.0) + 0.15 * ns(p * 4.3 + 13.0); }`;
  const rnd = (n) => { const x = Math.sin(n * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); }, cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), io = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
  let shapes = null, seeds = null;

  function radius(y) { for (let i = 1; i < 25; i++) { const a = PROFILE[i - 1], b = PROFILE[i]; if (y <= a[1] && y >= b[1]) return a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1] || 1); } return 3; }
  /* Every triangle belongs to the nearest seed ; `whole`: the piece stays with the chain. */
  function cut(g, whole) {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), R = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; let k = 0, d = 1e9;
      seeds.forEach((s, j) => { const q = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) + (s.z - z) * (s.z - z); if (q < d) { d = q; k = j; } });
      for (let v = i; v < i + 3; v++) { C.set([seeds[k].x, seeds[k].y, seeds[k].z], v * 3); R.set(whole ? [-1, 0, 0] : [rnd(k), rnd(k + 40), rnd(k + 80)], v * 3); }
    }
    g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 3)); return g;
  }
  function build() {
    seeds = []; for (let i = 0; i < SHARDS; i++) { const y = 0.15 + 5.9 * Math.pow((i + 0.5) / SHARDS, 1.15), a = i * 2.39996 + rnd(i) * 0.7, r = radius(y) * 0.94; seeds.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
    const pts = []; for (let i = 1; i < PROFILE.length; i++) { const a = PROFILE[i - 1], b = PROFILE[i], n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.12)); for (let k = 0; k < n; k++) pts.push(new THREE.Vector2(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)); } pts.push(new THREE.Vector2(0, 5.9));
    const ring = (r, t, sy) => { const g = new THREE.TorusBufferGeometry(r, t, 10, 20); g.scale(1, sy, 1); return g; };
    shapes = { bell: cut(new THREE.LatheBufferGeometry(pts, 132)), ear: cut(ring(0.46, 0.15, 1.25), true), link: cut(ring(0.44, 0.13, 1.55), true), ball: cut(new THREE.SphereBufferGeometry(0.62, 20, 14), true), rod: cut(new THREE.CylinderBufferGeometry(0.1, 0.17, 5.2, 10).translate(0, -2.6, 0), true),
      tube: new THREE.CylinderBufferGeometry(1, 1, 1, 72, 26, true).translate(0, 0.5, 0), disc: new THREE.CircleBufferGeometry(1, 48).rotateX(-Math.PI / 2) };
  }

  function bronze(U) {
    return new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aC, aR; uniform float uHum, uT, uBreak, uLip; varying vec3 vP, vW, vN, vO; varying float vCast;
        void main() {
          vec3 p = position, n = normal; vP = p; vO = n; vCast = aR.x < 0.0 ? 0.0 : 1.0; p.xz *= 1.0 + uHum * 0.045 * cos(2.0 * atan(p.z, p.x)) * sin(uT * 40.0) * clamp(1.0 - p.y / 6.4, 0.0, 1.0);   // it rings: the lip turns oval, one way then the other
          if (uBreak > 0.0 && aR.x >= 0.0) {   // each shard flies, turns, lands once and sinks
            vec3 way = normalize(vec3(aC.x, 0.001, aC.z)) * (1.6 + 5.0 * aR.y); float vy = 1.0 + 4.5 * aR.z - 0.35 * aC.y, land = (vy + sqrt(vy * vy + 32.0 * (uLip + aC.y))) / 16.0, t = min(uBreak, land), a = t * (1.0 + 4.0 * aR.x);
            vec3 k = normalize(aR - 0.5 + vec3(0.01)), q = p - aC; float c = cos(a), s = sin(a); q = q * c + cross(k, q) * s + k * dot(k, q) * (1.0 - c); n = n * c + cross(k, n) * s + k * dot(k, n) * (1.0 - c);
            p = aC + way * t + vec3(0.0, vy * t - 8.0 * t * t, 0.0) + q; p.y -= 1.1 * max(0.0, uBreak - land - 1.6);
          }
          vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `uniform vec3 uHot, uSun, uSunDir, uSkyC, uGroundC, uSeed[${SHARDS}]; uniform float uCrack, uGlow, uFlash, uSouls, uT; varying vec3 vP, vW, vN, vO; varying float vCast; ${NOISE}
        float relief(vec3 p) {   // chevrons at the shoulder, beads at the waist, shallow staves between
          float a = atan(p.z, p.x), h = 0.0;
          float band = smoothstep(4.2, 4.28, p.y) * smoothstep(4.92, 4.84, p.y), t = abs(fract(a * 3.8197) - 0.5) * 2.0, y = (p.y - 4.28) / 0.56; h += band * smoothstep(0.16, 0.05, abs(y - t));
          vec2 b = vec2((fract(a * 5.0929) - 0.5) * 0.196 * 2.4, p.y - 1.77); h += smoothstep(0.115, 0.07, length(b));
          h += 0.35 * smoothstep(2.5, 2.65, p.y) * smoothstep(3.85, 3.7, p.y) * smoothstep(0.1, 0.03, abs(fract(a * 1.9099) - 0.5)); return h;
        }
        void main() {
          vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; bool inner = vCast > 0.5 && dot(vO.xz, vP.xz) > 0.0 && vP.y < 5.9 && vP.y > 0.02;   // the profile runs down the outside, then up the inside
          float h = inner || vCast < 0.5 ? 0.0 : relief(vP), n1 = fb(vP * 1.7), e0 = 0.035, b0 = h + 0.55 * ns(vP * 5.0);
          if (!inner && vCast > 0.5) { vec3 g = vec3(relief(vP + vec3(e0, 0, 0)) + 0.55 * ns((vP + vec3(e0, 0, 0)) * 5.0), relief(vP + vec3(0, e0, 0)) + 0.55 * ns((vP + vec3(0, e0, 0)) * 5.0), relief(vP + vec3(0, 0, e0)) + 0.55 * ns((vP + vec3(0, 0, e0)) * 5.0)) - b0; g -= N * dot(g, N); N = normalize(N - g * 0.75); }   // relief: slope of the surface, measured beside the point
          float worn = smoothstep(0.35, 0.8, n1), green = smoothstep(0.5, 0.72, fb(vec3(vP.x * 1.6, vP.y * 0.45, vP.z * 1.6) + 4.0)) * (1.0 - 0.8 * h);
          vec3 base = mix(vec3(0.20, 0.115, 0.05), vec3(0.56, 0.35, 0.15), worn); base = mix(base, vec3(0.16, 0.33, 0.28), green * 0.62); base = mix(base, vec3(0.80, 0.55, 0.26), h * 0.6);
          vec3 R = reflect(-V, N), H = normalize(V + uSunDir); float nl = max(0.0, dot(N, uSunDir)), nv = max(0.0, dot(N, V)), metal = 1.0 - 0.7 * green;
          vec3 c = base * (mix(uGroundC, uSkyC, 0.5 + 0.5 * N.y) * 0.75 + uSun * nl * 0.85); c += base * metal * (mix(uGroundC, uSkyC * 1.6, smoothstep(-0.25, 0.7, R.y)) * 1.1 + uSun * 2.6 * pow(max(0.0, dot(N, H)), 46.0)); c += uHot * uGlow * 0.55 * pow(1.0 - nv, 3.0);
          if (inner) c = c * 0.3 + uHot * uSouls * (0.35 + 0.5 * fb(vP * 1.5 + vec3(0.0, -uT * 1.4, 0.0)));
          vec3 q = vP + 0.42 * (vec3(ns(vP * 2.3), ns(vP * 2.3 + 9.0), ns(vP * 2.3 + 21.0)) - 0.5); float f1 = 1e9, f2 = 1e9; for (int i = 0; i < ${SHARDS}; i++) { float d = distance(q, uSeed[i]); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
          float e = f2 - f1, run = smoothstep(0.0, 1.3, uCrack * 8.4 - vP.y - 1.6 * fb(vP * 0.9 + 3.0)), wide = 0.03 + 0.11 * uCrack; run *= vCast; e = mix(9.0, e, step(0.001, run)); wide *= run;   // they climb from the lip
          float line = smoothstep(wide, wide * 0.35, e), halo = run * smoothstep(0.75, 0.0, e); c *= 1.0 - 0.55 * smoothstep(wide * 2.2, wide, e) * run;
          c = mix(c, mix(uHot, vec3(1.0, 0.93, 0.8), 0.25 + 0.5 * smoothstep(wide * 0.5, 0.0, e)) * 1.15, line * step(0.001, run)); c += uHot * halo * halo * (0.16 + 0.5 * uFlash) + uHot * 0.35 * uFlash * (0.3 + pow(1.0 - nv, 2.0));
          gl_FragColor = vec4(c, 1.0);
        }` });
  }
  /* Souls: threads of light turning up into the bell ; `flat`: the same, dragged over the ground towards the centre. */
  function whirl(U, flat, way) {
    return new THREE.ShaderMaterial({ uniforms: Object.assign({ uWay: { value: way } }, U), side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT, uWay; varying vec3 vQ; varying float vF; void main() { vQ = position; vec3 p = position; ${flat ? 'vF = 1.0;' : `float y = p.y, a = atan(p.z, p.x), r = mix(4.6, 1.55, pow(y, 0.55)) * (0.55 + 0.45 * abs(uWay)) + 0.35 * sin(a * 3.0 + y * 5.0 - uT * 2.0) * (1.0 - y); p = vec3(cos(a) * r, y * 6.4, sin(a) * r);
        vec3 n = normalize(mat3(modelViewMatrix) * vec3(cos(a), 0.35, sin(a))), v = normalize((modelViewMatrix * vec4(p, 1.0)).xyz); vF = abs(dot(n, v));`} gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uT, uK, uWay; uniform vec3 uTint; varying vec3 vQ; varying float vF; ${NOISE}
        void main() {
          ${flat ? 'float d = length(vQ.xz), a = atan(vQ.z, vQ.x) + 2.6 * log(d + 0.12) + uT * 0.9, y = d * 3.0 + uT * 0.5, edge = smoothstep(1.0, 0.35, d) * (0.25 + 0.75 * smoothstep(0.0, 0.3, d));' : 'float y = vQ.y, a = atan(vQ.z, vQ.x) + y * 3.4 * uWay - uT * 1.5 * uWay, edge = smoothstep(0.0, 0.16, y) * smoothstep(1.0, 0.86, y) * smoothstep(0.05, 0.75, vF); y = y * 1.7 - uT * 0.85;'}
          float n = fb(vec3(cos(a) * 2.1, sin(a) * 2.1, y)), thread = pow(1.0 - abs(2.0 * n - 1.0), 9.0), o = (thread * 0.85 + 0.16 * smoothstep(0.35, 0.8, n)) * edge * uK;
          gl_FragColor = vec4(mix(uTint, vec3(0.95, 1.0, 0.98), thread * 0.7) * o, o);
        }` });
  }

  /* One bell, for one road. */
  function make() {
    if (!shapes) build(); const v3 = (h) => ({ value: new THREE.Vector3() });
    const U = { uT: { value: 0 }, uHum: { value: 0 }, uBreak: { value: 0 }, uLip: { value: HANG }, uCrack: { value: 0 }, uGlow: { value: 0 }, uFlash: { value: 0 }, uSouls: { value: 0 }, uHot: { value: new THREE.Color('#ff7424') }, uSun: { value: new THREE.Color() }, uSkyC: { value: new THREE.Color() }, uGroundC: { value: new THREE.Color() }, uSunDir: v3(), uSeed: { value: seeds } };
    const W = { uT: U.uT, uK: { value: 0 }, uTint: { value: new THREE.Color('#5fe8c4') } }, metal = bronze(U), root = new THREE.Group(), swing = new THREE.Group(), body = new THREE.Group(), chain = new THREE.Group(), clapper = new THREE.Group(), mesh = (g, m, to) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; to.add(o); return o; };
    const bell = mesh(shapes.bell, metal, body); bell.castShadow = true; bell.onBeforeRender = () => { U.uSun.value.copy(sunLight.color).multiplyScalar(sunLight.intensity); U.uSkyC.value.copy(hemiLight.color).multiplyScalar(hemiLight.intensity); U.uGroundC.value.copy(hemiLight.groundColor).multiplyScalar(hemiLight.intensity); U.uSunDir.value.copy(sunLight.position).normalize(); };
    for (let i = 0; i < 3; i++) { const e = mesh(shapes.ear, metal, chain); e.position.set(0, 6.62, 0); e.rotation.y = i * Math.PI / 3; }
    for (let i = 0; i < 11; i++) { const l = mesh(shapes.link, metal, chain); l.position.set(0, 7.55 + i * 1.08, 0); l.rotation.y = i % 2 * Math.PI / 2; l.castShadow = i < 3; }
    const ball = mesh(shapes.ball, metal, clapper), rod = mesh(shapes.rod, metal, clapper); ball.position.y = -5.3; clapper.position.y = 5.8; body.add(clapper); rod.castShadow = false;
    swing.scale.setScalar(SIZE); swing.position.y = HANG + PIVOT * SIZE; body.position.y = chain.position.y = -PIVOT; swing.add(body); swing.add(chain); root.add(swing);
    const souls = [mesh(shapes.tube, whirl(W, false, 1), root), mesh(shapes.tube, whirl(W, false, -0.35), root), mesh(shapes.disc, whirl(W, true, 1), root)]; souls[2].position.y = 0.2; souls[2].scale.set(11, 1, 11); for (const s of souls) s.renderOrder = 4;
    /* phase 0 while it comes down (age < 0: seconds before the first toll) ; tolls 1 to 3 ; 4: it bursts. */
    function set(T, phase, age, tint) {
      const soft = phase === 4 ? 0 : 1, c = phase === 4 ? 0 : (age + 15) % 15, amp = 0.05 + 0.075 * (Math.exp(-c * 0.35) + Math.exp(-(15 - c) * 0.7)), low = phase ? 1 : io((age + DROP) / (DROP - 0.5));
      U.uT.value = T; swing.rotation.z = soft * amp * Math.cos(c * BEAT); clapper.rotation.z = Math.max(-0.44, Math.min(0.44, 0.3 * Math.cos(c * BEAT) + 0.16 * Math.exp(-c * 5) + 0.16 * Math.exp(-(15 - c) * 5))); swing.position.y = HANG + PIVOT * SIZE + 24 * (1 - low);
      const hit = phase ? Math.exp(-age * 1.5) : 0; U.uHum.value = hit; U.uFlash.value = phase ? Math.exp(-age * 2.4) : 0; U.uHot.value.lerp(tint, phase ? 0.12 : 1); U.uGlow.value = phase ? 0.5 + 0.5 * hit : 0.2;
      U.uCrack.value = phase === 0 ? 0 : phase === 4 ? 1 : (phase - 1) * 0.3 + 0.3 * (1 - Math.exp(-age * 1.6)); U.uBreak.value = phase === 4 ? Math.max(1e-4, age) : 0; U.uLip.value = HANG / SIZE;
      chain.position.y = -PIVOT + (phase === 4 ? 22 * io(age / 0.9) : 0); chain.visible = phase !== 4 || age < 1; clapper.position.y = 5.8 - (phase === 4 ? Math.min(7.5, 7 * age * age) : 0); clapper.visible = phase !== 4 || age < 3; bell.castShadow = phase !== 4; bell.visible = phase !== 4 || age < 6; root.visible = phase !== 4 || age < 6;
      const k = phase === 2 ? io(age / 2.5) : phase === 3 ? 1 - io(age / 1.2) : 0; W.uK.value = k; U.uSouls.value = Math.max(k, phase === 3 ? 0.8 : 0); for (const s of souls) s.visible = k > 0.01;
    }
    function dispose() { if (root.parent) root.parent.remove(root); metal.dispose(); for (const s of souls) s.material.dispose(); }
    return { root: root, set: set, dispose: dispose, lean: () => swing.rotation.z };
  }
  return { make: make, HANG: HANG, DROP: DROP };
})();
