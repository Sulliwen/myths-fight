/* =====================================================================
 * Myths Fight 3D — select-rim.js
 * What is selected (docs/07 « Contour de sélection »): a building is outlined by the edge of the card lying under it, a Sanctuary by its
 * paved square. The line lies on the ground, just outside the gold frame of the recruitment (js3d/recruit-rim.js), and the building stands
 * in front of it. Creatures keep the small ring at their feet (drawSelMarker, js3d/main3d.js).
 * ===================================================================== */
const SelectRim = (function () {
  const PAD = 1.3, OPEN = 0.16;                     // room around the card for the line and its glow ; s the line takes to close on the card
  const TEMPLE = { w: 15.4, d: 14, r: 7 };          // the square of a Sanctuary (plaza, js3d/terrain3d.js)
  const BARE = { w: 3.15, d: 4.68, r: 0.2 };          // no card under the building (sandbox): its footprint, as for a click
  let rims = new Map(), geo = null;

  const VERTEX = 'varying vec2 p; uniform vec2 size; void main() { p = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0); }';
  const FRAGMENT = `
    varying vec2 p; uniform vec2 box; uniform float round, off; uniform vec3 tint;
    void main() {
      vec2 q = abs(p) - (box - round);
      float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round - off, d = abs(sd), aa = fwidth(sd) + 0.004;
      float edge = 1.0 - smoothstep(0.135 - aa, 0.135 + aa, d), line = 1.0 - smoothstep(0.085 - aa, 0.085 + aa, d);
      float glow = 0.55 * exp(-max(d - 0.1, 0.0) * 6.0) * smoothstep(0.7, 0.35, d) * step(0.0, sd);
      vec3 col = mix(mix(tint, vec3(0.07, 0.05, 0.09), edge), mix(tint, vec3(1.0), 0.35), line);
      gl_FragColor = vec4(col, max(edge * 0.9, glow));
    }`;
  const isTemple = (e) => e.kind === 'sanctuaire', takes = (e) => !!e && !e.dead && (isTemple(e) || world.buildings.indexOf(e) >= 0);
  const shape = (e) => (isTemple(e) ? TEMPLE : e.cards ? { w: Cards3D.PLATE.w, d: Cards3D.PLATE.d, r: 0.2 } : BARE);
  const tint = (e) => (War3D.on() && e.side ? campColor(e.side) : e.side === 'left' ? '#7fd2ff' : '#ff9d6e');

  function build(e) {
    if (!geo) geo = new THREE.PlaneGeometry(1, 1); const S = shape(e);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, extensions: { derivatives: true },
      uniforms: { size: { value: new THREE.Vector2(S.w + PAD * 2, S.d + PAD * 2) }, box: { value: new THREE.Vector2(S.w / 2, S.d / 2) }, round: { value: S.r }, off: { value: 0.7 }, tint: { value: new THREE.Color(tint(e)) } } }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.frustumCulled = false; scene.add(m); return { mesh: m, t: 0, w: S.w };
  }
  function drop(e, o) { if (o.mesh.parent) o.mesh.parent.remove(o.mesh); o.mesh.material.dispose(); rims.delete(e); }
  /* Every image, whatever the speed of the game: dt in real seconds. */
  function sync(dt) {
    const seen = new Set(), held = Move3D.held(), on = held ? selectionOf(MFUI).concat(held) : selectionOf(MFUI);
    if (on.length && MFUI.mode !== 'menu') War3D.each(() => { for (const e of on) if (takes(e) && !seen.has(e)) {
      seen.add(e); let o = rims.get(e); if (o && (o.mesh.parent !== scene || o.w !== shape(e).w)) { drop(e, o); o = null; } if (!o) rims.set(e, o = build(e));
      o.t = Math.min(1, o.t + dt / OPEN); o.mesh.material.uniforms.off.value = 0.3 + 0.4 * (1 - o.t) * (1 - o.t); o.mesh.position.set(wx(e.x), 0.12, wz(e.y));
    } });
    for (const [e, o] of rims) if (!seen.has(e)) drop(e, o);
  }
  return { sync, takes, shape };
})();
