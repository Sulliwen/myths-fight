/* =====================================================================
 * Myths Fight 3D — fog3d.js
 * Fog of war, display side (docs/01 « Brouillard de guerre »). What a side sees is decided in js/sim.js
 * (sightSources / sideSees), shared with the AI ; this file only hides what the player's side cannot see and
 * lays a dark veil over the ground.
 * ===================================================================== */
const Fog3D = (function () {
  const X0 = -90, X1 = MAP_W + 90, Y0 = LANE_Y - 130, Y1 = LANE_Y + 130, W = 256, H = 64;   // sim rectangle covered by the texture
  let veil = null, ctx = null, tex = null;

  const on = () => !!world.fog && !MFUI.watch && world.state === 'playing';   // lifted at the end of the game, and for whoever only watches
  /* Is this spot out of the player's sight? `slack` (sim units) for effects drawn slightly off their target. */
  const veiled = (x, y, slack) => on() && !sideSees(world, MFUI.controlledSide, x, y, slack);
  /* Is this enemy hidden? The Sanctuaries never are: everybody knows where they stand. */
  const hides = (e) => on() && e.kind !== 'sanctuaire' && !seenBy(world, MFUI.controlledSide, e);

  function build() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; ctx = c.getContext('2d');
    tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false,   // no depth test: scenery and hills standing in the fog darken too
      uniforms: { map: { value: tex }, lo: { value: new THREE.Vector2(wx(X0), wz(Y0)) }, hi: { value: new THREE.Vector2(wx(X1), wz(Y1)) } },
      vertexShader: 'varying vec2 p; void main() { vec4 w = modelMatrix * vec4(position, 1.0); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform sampler2D map; uniform vec2 lo; uniform vec2 hi; varying vec2 p; void main() {'
        + ' float far = length(max(max(lo - p, p - hi), 0.0));'   // fades out in the distance, instead of cutting the horizon
        + ' gl_FragColor = vec4(0.035, 0.05, 0.1, 0.66 * texture2D(map, (p - lo) / (hi - lo)).a * (1.0 - smoothstep(0.0, 45.0, far))); }',
    });
    veil = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), m);
    veil.rotation.x = -Math.PI / 2; veil.renderOrder = -1; veil.frustumCulled = false;   // before the other transparent shapes: divine powers stay bright
    stage.add(veil);
  }
  function sync() {
    if (!on()) { if (veil) veil.visible = false; return; }
    if (!veil) build();
    veil.visible = true;
    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'destination-out';
    for (const s of sightSources(world, MFUI.controlledSide)) {
      ctx.setTransform(W / (X1 - X0), 0, 0, H / (Y1 - Y0), (s.x - X0) * W / (X1 - X0), (s.y - Y0) * H / (Y1 - Y0));
      const g = ctx.createRadialGradient(0, 0, s.r * 0.72, 0, 0, s.r * 1.05); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s.r * 1.05, 0, 6.2832); ctx.fill();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); tex.needsUpdate = true;
    // an inspected enemy that walks back into the fog leaves the selection
    if (MFUI.selected && selectionOf(MFUI).some(hides)) setSelection(MFUI, selectionOf(MFUI).filter(e => !hides(e)));
  }
  return { on: on, veiled: veiled, hides: hides, sync: sync };
})();
