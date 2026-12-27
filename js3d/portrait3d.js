/* =====================================================================
 * Myths Fight 3D — portrait3d.js
 * The living portrait of the selected creature, in its sheet (docs/07 « Portrait vivant »): its own model, playing its idle clip.
 *
 * Drawn with the renderer of the game, in a corner of its canvas, then copied into the sheet; the battlefield is drawn over that
 * corner right after. No second graphics context, no model loaded twice.
 * ===================================================================== */
const Portrait3D = (function () {
  const EVERY = 1 / 30, YAW = 0.5, FOV = 24, V = THREE.Vector3;   // s between two images ; the creature looks a little to its side
  const own = new WeakMap(), sizes = new Map(), skies = {};        // material of the game -> its copy lit for the portrait ; measures by model ; backdrops
  let stage = null, camera = null, canvas = null, unit = null, o = null, sig = '', wait = 0;

  function init() {
    stage = new THREE.Scene(); camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
    const light = (c, k, x, y, z) => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); stage.add(l); };
    stage.add(new THREE.HemisphereLight(0xe4e8ff, 0x6a5a4a, 0.75)); light(0xfff0d8, 0.85, 3, 5, 6); light(0xffc890, 0.55, -5, 3, -4);
  }
  function backdrop(sky) {
    if (skies[sky]) return skies[sky];
    const wall = CardFace.WALLS[sky] || CardFace.WALLS.olympe, c = document.createElement('canvas'); c.width = 128; c.height = 96;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 38, 6, 64, 44, 92); r.addColorStop(0, wall[0]); r.addColorStop(1, wall[1]); g.fillStyle = r; g.fillRect(0, 0, 128, 96);
    return (skies[sky] = new THREE.CanvasTexture(c));
  }
  /* A material keeps the lights it was compiled for: shared with the battlefield, it would be prepared again twice per image. */
  function copy(m) { let c = own.get(m); if (!c) { c = m.clone(); own.set(m, c); } return c; }

  /* What the idle pose takes, skeleton applied. Worked out here: boneTransform of three.js r128 misreads weights stored as bytes. */
  function measure(root) {
    const body = [], face = [], v = new V(), p = new V(), sum = new V(), m = new THREE.Matrix4(); let head = null;
    const ofHead = (b) => { for (; b && b.isBone; b = b.parent) if (/head/i.test(b.name)) return true; return false; };
    root.updateMatrixWorld(true);
    root.traverse((n) => {
      if (n.isBone && !head && /head$/i.test(n.name)) head = n.getWorldPosition(new V());
      const at = n.isMesh && n.visible && !n.userData.unitFx && n.geometry.attributes.position; if (!at) return;
      const si = n.isSkinnedMesh && n.geometry.attributes.skinIndex, sw = si && n.geometry.attributes.skinWeight, step = Math.max(1, Math.floor(at.count / 900));
      if (si) n.skeleton.update();
      const heads = si && n.skeleton.bones.map(ofHead);
      for (let i = 0; i < at.count; i += step) {
        v.fromBufferAttribute(at, i); let inHead = false;
        if (si) {
          const s = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)], b = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)], all = s[0] + s[1] + s[2] + s[3] || 1; v.applyMatrix4(n.bindMatrix); sum.set(0, 0, 0);
          for (let k = 0; k < 4; k++) if (s[k]) sum.addScaledVector(p.copy(v).applyMatrix4(m.fromArray(n.skeleton.boneMatrices, b[k] * 16)), s[k] / all);
          v.copy(sum).applyMatrix4(n.bindMatrixInverse); inHead = heads[b[s.indexOf(Math.max(...s))]];
        }
        v.applyMatrix4(n.matrixWorld); body.push(v.clone()); if (inHead) face.push(body[body.length - 1]);   // held by a head: its muzzle, its jaw, its horns
      }
    });
    return body.length ? { body: body, face: face, head: head } : null;
  }
  /* Nearest camera, looking straight ahead, that sees all these points. x, y: centre asked for ; z: least distance. */
  function fit(points, tx, ty, at) {
    let l = -1e9, r = -1e9, t = -1e9, b = -1e9;
    for (const p of points) { r = Math.max(r, p.z + p.x / tx); l = Math.max(l, p.z - p.x / tx); t = Math.max(t, p.z + p.y / ty); b = Math.max(b, p.z - p.y / ty); }
    const z = Math.max((l + r) / 2, (t + b) / 2, at ? at.z : -1e9), x = at ? at.x : (r - l) * tx / 2, y = at ? at.y : (t - b) * ty / 2;
    return { x: Math.max((r - z) * tx, Math.min((z - l) * tx, x)), y: Math.max((t - z) * ty, Math.min((z - b) * ty, y)), z: z };
  }
  /* Who stands upright is seen from the waist up, as a portrait ; the others whole. Nobody has the head cut by the edge. */
  function frame(m, ratio) {
    if (m.ratio !== ratio) {
      const span = (a) => { const l = m.body.map((p) => p[a]).sort((p, q) => p - q), k = Math.round((l.length - 1) * 0.01); return [l[k], l[l.length - 1 - k]]; };   // without the tip of a spear
      const [x0, x1] = span('x'), [y0, y1] = span('y'), w = x1 - x0, h = y1 - y0, up = m.head && m.head.y - y0, ty = Math.tan(FOV / 2 * Math.PI / 180) * 0.92, tx = ty * ratio;
      const bust = m.head && up > h * 0.6 && up > w * 0.75, tall = up * 0.8, at = bust && { x: m.head.x, y: m.head.y - tall * 0.16, z: tall / 2 / ty + w * 0.25 };
      m.ratio = ratio; m.cam = !bust ? fit(m.body, tx, ty) : m.face.length ? fit(m.face, tx, ty, at) : at;
    }
    const c = m.cam; camera.aspect = ratio; camera.near = c.z * 0.05; camera.far = c.z * 8; camera.position.set(c.x, c.y, c.z); camera.updateProjectionMatrix();
  }

  function drop() {
    if (!o) return;
    stage.remove(o.group); if (o.mixer) { o.mixer.stopAllAction(); o.mixer.uncacheRoot(o.model); }
    if (o.ghost) o.ghost.mat.dispose(); if (o.flames) for (const f of o.flames) f.material.dispose();
    o = null; sig = '';
  }
  function take(u, key) {
    drop(); sig = key; o = buildUnit(u.kind, u.side, u.rank, u.creatureId, u.rankNum, bareKey(world, u)); stage.background = backdrop(CREATURES[u.creatureId].faction);
    if (o.model) {
      for (const r of o.rings) r.visible = false;
      o.model.rotation.y = o.faceOffset + YAW;
      const act = o.actions.idle || o.actions.walk; if (act) { act.play(); o.activeAction = act; } o.current = 'idle'; o.mixer.update(0.001);
      o.model.traverse((n) => { if (n.isMesh && !n.userData.unitFx) { n.frustumCulled = false; n.material = Array.isArray(n.material) ? n.material.map(copy) : copy(n.material); } });
    } else o.group.rotation.y = -Math.PI / 2 + YAW;   // stand-in made of boxes, turned towards +x
    stage.add(o.group);
    if (!sizes.has(key)) sizes.set(key, measure(o.group)); o.size = sizes.get(key);
  }

  return {
    /* The sheet on show: where to draw, and whom. */
    show: (cv, u) => { canvas = cv; unit = u; },
    /* Once per image, just before the battlefield. dt: real seconds, the portrait breathes even when the match waits. */
    draw: (dt) => {
      if (!canvas || !canvas.isConnected || !unit || unit.dead || !canvas.clientWidth) { drop(); canvas = unit = null; return; }
      wait += dt; const key = [bestModelKey(unit.creatureId, unit.rank, unit.rankNum), unit.creatureId, unit.rank, unit.side].join('|'), fresh = key !== sig;
      if (!fresh && wait < EVERY) return;
      if (!stage) init(); if (fresh) take(unit, key);
      const k = Math.min(2, window.devicePixelRatio || 1), gl = renderer.domElement, w = Math.min(gl.width, Math.round(canvas.clientWidth * k)), h = Math.min(gl.height, Math.round(canvas.clientHeight * k)), r = renderer.getPixelRatio();
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (o.mixer) { o.mixer.update(fresh ? 0 : Math.min(wait, 0.1)); updateUnitFx(o, Math.min(wait, 0.1)); } wait = 0;
      if (!o.size) return; frame(o.size, w / h);
      renderer.setScissorTest(true); renderer.setViewport(0, 0, w / r, h / r); renderer.setScissor(0, 0, w / r, h / r);
      try { renderer.render(stage, camera); canvas.getContext('2d').drawImage(gl, 0, gl.height - h, w, h, 0, 0, w, h); }
      finally { renderer.setScissorTest(false); renderer.setViewport(0, 0, VW, VH); }
    },
  };
})();
