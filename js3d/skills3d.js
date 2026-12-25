/* =====================================================================
 * Myths Fight 3D — skills3d.js
 * What the skills of a creature show on the ground (docs/24): a short mark each time one of them works, and what lasts (foam, the ring of a guardian).
 * Read-only on the simulation: world.skillFx, world.pools, unit.skills. Loaded after render3d.js, called at the end of syncScene.
 * Sober on purpose: flat rings, no model, no particle.
 * ===================================================================== */
const Skills3D = (() => {
  /* c: colour ; at: 'to' = under the other creature ; from, r: radius in units of the simulation at the start and at the end (r of the mark itself when it has one) ; half: only behind the creature. */
  const MARKS = {
    howl: { c: '#C98A4B', from: 6 }, gate: { c: '#7A5BB0', at: 'to', from: 26, r: 9 }, tail: { c: '#86B04E', from: 6, half: true }, leap: { c: '#FF8A45', at: 'to', from: 5, r: 17 },
    raw: { c: '#C8372A', from: 15, r: 6 }, snakes: { c: '#86B04E', at: 'to', from: 5, r: 12 }, spikes: { c: '#DCCDB0', at: 'to', from: 5, r: 10 }, rush: { c: '#FF8A45', from: 5, r: 24 },
    // the Phalanx
    butt: { c: '#C98A4B', at: 'to', from: 15, r: 5 }, cover: { c: '#A9C6E6', from: 6, r: 11 }, rest: { c: '#CBD9B2', from: 5, r: 11 }, kneel: { c: '#DCCDB0', from: 15, r: 9 }, hymn: { c: '#F2C14E', from: 6, r: 32 },
    teeth: { c: '#DCCDB0', from: 2, r: 12 }, stone: { c: '#C8372A', at: 'to', from: 8, r: 11 }, five: { c: '#F2C14E', from: 4, r: 22 }, cry: { c: '#C8372A', from: 6, r: 34 }, battle: { c: '#C8372A', from: 6 }, jar: { c: '#C98A4B', from: 34, r: 22 },
  };
  const live = new Map(), UP = 0.06, geo = {};   // mark, pool or creature of the simulation → mesh
  const shape = (k) => geo[k] || (geo[k] = (k === 'disc' ? new THREE.CircleBufferGeometry(1, 36) : k === 'half' ? new THREE.RingBufferGeometry(0.8, 1, 28, 1, Math.PI / 2, Math.PI) : new THREE.RingBufferGeometry(k === 'thin' ? 0.94 : 0.8, 1, 44)).rotateX(-Math.PI / 2));
  const make = (k, c) => { const m = new THREE.Mesh(shape(k), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 2; scene.add(m); return m; };
  function put(key, k, c, x, y, r, op, turn) {
    let m = live.get(key); if (!m) live.set(key, m = make(k, c));
    m.position.set(wx(x), UP, wz(y)); m.scale.set(r * MAP.sx, 1, r * AOE_YSCALE * MAP.sz); m.material.opacity = op; m.visible = true; if (turn) m.rotation.y = Math.PI; m.userData.seen = true; return m;
  }
  function sync(world) {
    if (!live.size && !world.skilled) return;
    for (const m of live.values()) m.userData.seen = false;
    const by = new Map(world.units.map((u) => [u.id, u]));
    for (const f of world.skillFx || []) {
      const M = MARKS[f.k], on = by.get(M.at === 'to' ? f.to : f.id), x = on ? on.x : f.x, y = on ? on.y : f.y, p = 1 - f.t / f.life, k = 1 - (1 - p) * (1 - p), r = M.from + ((M.r || f.r) - M.from) * k;
      put(f, M.half ? 'half' : 'ring', M.c, x, y, r, 0.7 * (1 - p), M.half && f.fx < 0).visible = !Fog3D.hides({ side: f.side, x: x, y: y });
    }
    for (const P of world.pools || []) put(P, 'disc', '#5E7F3A', P.x, P.y, P.r, 0.38 * Math.min(1, P.t / 1.2, (P.life - P.t) / 0.4 + 0.2)).visible = !Fog3D.hides(P);
    if (world.skilled) for (const u of world.units) { const n = !u.dead && skill(u, 'herd'); if (n) put(u, 'thin', '#F2C14E', u.x, u.y, n.radius, 0.22).visible = !Fog3D.hides(u); }
    for (const [key, m] of live) if (!m.userData.seen) { scene.remove(m); m.material.dispose(); live.delete(key); }
  }
  return { sync };
})();
