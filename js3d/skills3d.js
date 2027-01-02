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
    // the effects shared by the other lineages (js/skill-trees.js)
    venom: { c: '#86B04E', at: 'to', from: 4, r: 10 }, chill: { c: '#A9C6E6', at: 'to', from: 11, r: 6 }, frost: { c: '#A9C6E6', at: 'to', from: 5, r: 12 }, sunder: { c: '#FF8A45', at: 'to', from: 10, r: 5 }, daunt: { c: '#7A5BB0', at: 'to', from: 11, r: 6 },
    thud: { c: '#F2C14E', at: 'to', from: 5, r: 11 }, hold: { c: '#DCCDB0', at: 'to', from: 15, r: 8 }, disarm: { c: '#FFFAF0', at: 'to', from: 5, r: 12 }, slumber: { c: '#6F7FD0', at: 'to', from: 15, r: 9 }, rune: { c: '#C8372A', at: 'to', from: 4, r: 14 },
    splash: { c: '#FF8A45', at: 'to', from: 4 }, pierce: { c: '#FFD9A8', at: 'to', from: 4, r: 9 }, bolt: { c: '#FFF6C8', at: 'to', from: 3, r: 16 }, drag: { c: '#C98A4B', at: 'to', from: 18, r: 5 }, curse: { c: '#7A5BB0', at: 'to', from: 18, r: 7 },
    feast: { c: '#C8372A', from: 16, r: 6 }, plunder: { c: '#F2C14E', at: 'to', from: 4, r: 11 }, devotion: { c: '#A9C6E6', at: 'to', from: 4, r: 11 }, offering: { c: '#F2C14E', from: 9, r: 4 }, trophy: { c: '#FF8A45', from: 5, r: 15 }, terror: { c: '#7A5BB0', from: 6 },
    shed: { c: '#CBD9B2', from: 7, r: 14 }, molt: { c: '#CBD9B2', from: 14, r: 5 }, grow: { c: '#CBD9B2', from: 6, r: 14 }, pounce: { c: '#FF8A45', from: 4, r: 12 }, taunt: { c: '#C8372A', from: 6 }, stomp: { c: '#DCCDB0', from: 5 }, gust: { c: '#CFE3EE', from: 6 },
    blaze: { c: '#FF8A45', from: 8 }, pyre: { c: '#FF8A45', from: 4 }, bequest: { c: '#F2C14E', from: 4 }, plague: { c: '#86B04E', from: 4 },
  };
  const RINGS = { herd: '#F2C14E', banner: '#FF8A45', tempo: '#FFD9A8', mend: '#9DB785', cold: '#A9C6E6', dread: '#7A5BB0' };   // what a creature spreads around it: the first of these it has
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
    if (world.skilled) for (const u of world.units) if (u.skills && !u.dead) for (const k in RINGS) { const n = skill(u, k); if (n) { put(u, 'thin', RINGS[k], u.x, u.y, n.radius, 0.22).visible = !Fog3D.hides(u); break; } }
    for (const [key, m] of live) if (!m.userData.seen) { m.parent.remove(m); m.material.dispose(); live.delete(key); }
  }
  return { sync };
})();
