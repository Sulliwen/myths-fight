/* =====================================================================
 * Myths Fight 3D — recruit-rim.js
 * When the next creature of a dwelling comes out (docs/04, docs/07 « Cadre de recrutement »): the frame of the card lying under it turns
 * gold all around, a spark at its tip, like the draw piles (js3d/cards3d.js). One lozenge per creature of a group, lit once it is ready.
 * Grey, with a pause lozenge, when the production is stopped. Only for the player's own camp, allies included: the enemy's timing is secret.
 * The frame is drawn by a shader on a single flat square: nothing is redrawn on a canvas, whatever the number of dwellings.
 * ===================================================================== */
const RecruitRim = (function () {
  const PAD = 0.5, FLASH = 0.6, GEM = 0.56, STEP = 0.43;   // room for the glow around the frame ; s the frame shines when a creature is ready ; lozenges, in world units
  const BARE = { w: 3.15, d: 4.68 };                          // no card under the dwelling (sandbox): its footprint
  let rims = new Map(), gameOf = null, geo = null, gems = null;

  /* --- What the frame says (no display here: tested in test/grouper.test.js) --- */
  /* The production of this building is known to the player: a dwelling of their camp, on a road they play on. */
  function shown(b) {
    if (b.dead || b.type !== 'recruit' || !(b.interval > 0) || (b.side !== player().side && !MFUI.watch)) return false;
    const war = War3D.on() && War3D.war(); return !war || !!War3D.me().views[war.roads.indexOf(world)];
  }
  /* { k: share of the wait, off: stopped, pause: by the player, gems: one per creature of the group, true when ready } */
  function look(b) {
    const n = b.musterSize | 0 || (b.sync ? 1 : 0), ready = Math.min(n, b.reserve | 0);   // sync: leaves with others (docs/04 « Sortir ensemble »), even one by one
    return { k: Math.max(0, Math.min(1, 1 - b.spawnTimer / b.interval)), off: !!b.paused || swayPace(b) === 0, pause: !!b.paused, sync: !!b.sync, gems: Array.from({ length: n }, (_, i) => i < ready) };
  }

  /* --- Drawing --- */
  const VERTEX = 'varying vec2 p; uniform vec2 size; void main() { p = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0); }';
  const FRAGMENT = `
    varying vec2 p; uniform vec2 box; uniform float k, off, flash;
    const float R = 0.2, HALF_PI = 1.5707963;
    void main() {
      vec2 a = abs(p), c = box - R, q = a - c;
      float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - R, d = abs(sd);
      float corner = R * HALF_PI, quarter = c.x + corner + c.y, all = 4.0 * quarter;           // from the middle of the foot, clockwise on the screen
      float s = q.x > 0.0 && q.y > 0.0 ? c.x + R * atan(q.x, q.y) : q.x > q.y ? c.x + corner + c.y - a.y : a.x;
      float at = p.x < 0.0 ? (p.y < 0.0 ? s : 2.0 * quarter - s) : (p.y > 0.0 ? 2.0 * quarter + s : all - s);
      float tip = k * all, aa = fwidth(sd) + 0.004, lit = max(smoothstep(0.02, -0.02, at - tip) * step(0.002, k), flash);
      float shade = clamp(0.5 - p.y / box.y * 0.5, 0.0, 1.0);
      vec3 gold = mix(mix(vec3(1.0, 0.94, 0.72), vec3(1.0, 0.78, 0.26), smoothstep(0.0, 0.5, shade)), vec3(0.95, 0.66, 0.16), smoothstep(0.55, 1.0, shade));
      gold += 0.22 * smoothstep(0.06, 0.0, abs(sd - 0.025));                                      // bevel
      gold = mix(gold, vec3(0.63, 0.60, 0.57), off);
      vec3 metal = mix(vec3(0.33, 0.25, 0.20), gold, lit);
      float edge = 1.0 - smoothstep(0.135 - aa, 0.135 + aa, d), band = 1.0 - smoothstep(0.09 - aa, 0.09 + aa, d);
      vec3 col = mix(vec3(0.11, 0.06, 0.09), metal, band);
      float glow = lit * (1.0 - off) * (0.7 + 0.3 * flash) * exp(-max(d - 0.1, 0.0) * 7.0) * smoothstep(0.46, 0.3, d);
      col = mix(vec3(1.0, 0.76, 0.30), col, edge);
      float alpha = max(edge, glow);
      float far = length(vec2(sd, at - tip)), on = (1.0 - off) * step(0.002, k) * step(k, 0.998);
      float core = on * (1.0 - smoothstep(0.13, 0.19, far)), halo = on * 0.8 * exp(-far * 7.0) * smoothstep(0.46, 0.3, d);
      col = mix(mix(col, vec3(1.0, 0.86, 0.5), halo), vec3(1.0, 0.985, 0.9), core);
      gl_FragColor = vec4(col, max(alpha, max(core, halo)));
    }`;
  /* The three lozenges: waiting, ready, pause. One picture each, shared by all the dwellings. */
  function gemMaterial(kind) {
    const c = document.createElement('canvas'), S = c.width = c.height = 128, g = c.getContext('2d'), m = S / 2;
    const lozenge = (r, fill) => { g.beginPath(); g.moveTo(m, m - r); g.lineTo(m + r, m); g.lineTo(m, m + r); g.lineTo(m - r, m); g.closePath(); g.fillStyle = fill; g.fill(); };
    const rim = g.createLinearGradient(0, m - 48, 0, m + 48); (kind === 'pause' ? ['#d8d2c8', '#a09890', '#5f5852'] : ['#fff0b8', '#e0a526', '#8a5a12']).forEach((s, i) => rim.addColorStop(i / 2, s));
    if (kind === 'ready') { g.shadowColor = 'rgba(255,200,90,1)'; g.shadowBlur = 12; }
    lozenge(56, '#1d1017'); g.shadowBlur = 0; lozenge(49, rim); lozenge(35, '#2a1822');
    if (kind === 'ready') { const l = g.createLinearGradient(m - 20, m - 20, m + 20, m + 20); l.addColorStop(0, '#fff3cf'); l.addColorStop(0.45, '#ffb24d'); l.addColorStop(1, '#d9661c'); lozenge(33, l); }
    if (kind === 'pause') { g.fillStyle = '#fff4e2'; g.fillRect(m - 13, m - 15, 9, 30); g.fillRect(m + 4, m - 15, 9, 30); }
    const map = new THREE.CanvasTexture(c); map.anisotropy = 4;
    return new THREE.MeshBasicMaterial({ map: map, transparent: true, depthWrite: false });
  }
  /* The horn of the dwellings that leave together. */
  function hornMaterial() {
    const c = document.createElement('canvas'), S = c.width = c.height = 128, g = c.getContext('2d'), map = new THREE.CanvasTexture(c), im = new Image(); map.anisotropy = 4;
    const disc = (r, fill) => { g.beginPath(); g.arc(S / 2, S / 2, r, 0, 7); g.fillStyle = fill; g.fill(); }; disc(60, '#1d1017'); disc(54, '#e0a526'); disc(46, '#2a1822');
    im.onload = () => { g.drawImage(im, 22, 22, 84, 84); map.needsUpdate = true; }; im.src = paintSrc('skills/horn'); return new THREE.MeshBasicMaterial({ map: map, transparent: true, depthWrite: false });
  }
  function flat(material, size, order) { const m = new THREE.Mesh(geo, material); m.scale.setScalar(size); m.rotation.x = -Math.PI / 2; m.renderOrder = order; return m; }
  function build(b) {
    if (!geo) { geo = new THREE.PlaneGeometry(1, 1); gems = { waiting: gemMaterial('waiting'), ready: gemMaterial('ready'), pause: gemMaterial('pause'), horn: hornMaterial() }; }
    const card = b.cards ? Cards3D.PLATE : BARE, group = new THREE.Group();
    const frame = flat(new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, extensions: { derivatives: true },
      uniforms: { size: { value: new THREE.Vector2(card.w + PAD * 2, card.d + PAD * 2) }, box: { value: new THREE.Vector2(card.w / 2, card.d / 2) }, k: { value: 0 }, off: { value: 0 }, flash: { value: 0 } } }), 1, 3);
    frame.frustumCulled = false; frame.position.y = 0.11; group.add(frame); group.position.set(wx(b.x), 0, wz(b.y)); scene.add(group);
    return { group: group, frame: frame, card: card, gems: [], pause: null, wait: b.spawnTimer, lit: 0 };
  }
  const lay = (o, x) => { o.position.set(x, 0.13, 0); return o; };
  function draw(o, b, dt) {
    const L = look(b), u = o.frame.material.uniforms, foot = o.card.d / 2; o.group.position.set(wx(b.x), 0, wz(b.y));   // the mode « Rééquilibrage » moves buildings
    if (b.spawnTimer > o.wait + 0.5) o.lit = 1; o.wait = b.spawnTimer; o.lit = Math.max(0, o.lit - dt / FLASH);   // a creature has just come out, or joined its group
    u.k.value = L.k; u.off.value = L.off ? 1 : 0; u.flash.value = L.off ? 0 : o.lit;
    while (o.gems.length < L.gems.length) { const m = lay(flat(gems.waiting, GEM, 4), 0); o.gems.push(m); o.group.add(m); }
    o.gems.forEach((m, i) => { m.visible = i < L.gems.length; if (m.visible) { m.material = L.gems[i] ? gems.ready : gems.waiting; m.position.x = (i - (L.gems.length - 1) / 2) * STEP; m.position.z = foot; } });
    if (L.sync && !o.horn) { o.horn = lay(flat(gems.horn, GEM * 1.7, 5), 0); o.group.add(o.horn); }
    if (o.horn) { o.horn.visible = L.sync; o.horn.position.set(o.card.w / 2, 0.14, foot - 0.75); }
    if (L.pause && !o.pause) { o.pause = lay(flat(gems.pause, GEM * 1.35, 5), 0); o.group.add(o.pause); }
    if (o.pause) { o.pause.visible = L.pause; o.pause.position.set(L.gems.length ? -o.card.w / 2 : 0, 0.14, L.gems.length ? foot - 0.75 : foot); }
  }
  function drop(id, o) { if (o.group.parent) o.group.parent.remove(o.group); o.frame.material.dispose(); rims.delete(id); }

  /* After Cards3D.sync. `dt`: simulation time step. */
  function sync(dt) {
    const game = world.war || world, seen = new Set();
    if (game !== gameOf) { for (const [id, o] of rims) drop(id, o); gameOf = game; }
    War3D.each(() => { for (const b of world.buildings) if (shown(b)) { seen.add(b.id); let o = rims.get(b.id); if (!o) rims.set(b.id, o = build(b)); draw(o, b, dt); } });
    for (const [id, o] of rims) if (!seen.has(id)) drop(id, o);
  }
  return { sync, shown, look };
})();
