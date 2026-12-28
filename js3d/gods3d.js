/* =====================================================================
 * Myths Fight 3D — gods3d.js
 * The faces of Zeus and Hera (docs/20 « La fausse ronde »): one skin with shape keys, eyeballs and lids that turn apart. A mood is a set of numbers ; the face goes from one to the next.
 * Used by js3d/ronde3d.js. Models: assets/models/sources/decor/dieux/.
 * ===================================================================== */
const Gods3D = (function () {
  const RAD = Math.PI / 180, sin = Math.sin, abs = Math.abs;
  /* Shape keys, then: haut, bas: how far the lids are open, in degrees (haut_g, haut_d: one eye alone) ; look: where the eyes turn, to the side and up, in degrees ; fast: how quickly the mood comes. */
  const ZEUS = {
    ahuri: { sourcil_haut_g: 1, sourcil_haut_d: 1, yeux_ronds: 1, machoire: 0.25, sourire: 0.5, haut: 50, bas: 40 },
    distrait: { sourcil_haut_g: 1.1, sourcil_haut_d: 1.1, yeux_ronds: 1, machoire: 0.3, sourire: -0.5, haut: 50, bas: 40 },
    rire: { sourcil_haut_g: 0.6, sourcil_haut_d: 0.6, machoire: 0.6, sourire: 1.4, haut: -18, bas: 17 },
    soupcon: { sourcil_haut_g: 1, sourcil_bas_d: 0.9, machoire: -0.35, sourire: -0.4, haut_g: 44, haut_d: 18, bas: 26 },
    colere: { sourcil_bas_g: 1.5, sourcil_bas_d: 1.5, machoire: 1, sourire: -0.7, moustache: 0.6, cheveux_dresses: 0.4, haut: 24, bas: 26, fast: 14, glow: 1 },
    gene: { sourcils_tristes: 1, machoire: -0.2, sourire: 0.7, haut: 36, bas: 26 },
    dort: { machoire: 0.35, moustache: 0.6, sourire: -2.2, haut: -24, bas: 30, shut: true },
    guette: { sourcil_haut_g: 0.9, sourcil_bas_d: 0.8, machoire: -0.35, sourire: -1, moue: 1, haut: -24, bas: 24, shut: true, open: 16 },
  };
  const HERA = {
    base: { sourcil_haut_d: 0.8, haut: 21, bas: 16 },
    gronde: { sourcil_bas_g: 1, sourcil_bas_d: 1, machoire: 0.45, sourire: -1.9, yeux_ronds: 0.1, haut: 22, bas: 14, look: [-14, 0], fast: 12 },
    blasee: { sourire: -1.5, sourcil_haut_d: 0.7, haut: 4, bas: 12, look: [-16, 0] },
    ciel: { sourcils_tristes: 0.6, sourcil_haut_g: 0.5, sourcil_haut_d: 0.5, machoire: 0.15, sourire: -1.3, haut: 24, bas: 14, look: [6, 24] },
    fond: { sourcils_tristes: 0.9, sourire: 0.9, haut: 16, bas: 12, look: [-22, 0] },
  };
  /* They lean over, so their faces are in their own shadow ; they give a little light of their own. */
  function paint(root) {
    root.traverse((o) => { if (!o.isMesh) return; const m = o.material, map = m.map; if (map) map.encoding = THREE.LinearEncoding; o.frustumCulled = false; o.castShadow = o.receiveShadow = false;
      o.material = new THREE.MeshLambertMaterial({ map: map, side: THREE.DoubleSide, vertexColors: !map, morphTargets: !!o.morphTargetInfluences, skinning: !!o.isSkinnedMesh, emissive: map ? '#ffffff' : '#d99a73', emissiveMap: map, emissiveIntensity: 0.34 }); if (/zeus_buste/.test(o.name + ' ' + o.parent.name)) { o.material.emissiveIntensity = 0.12; o.material.color.setScalar(0.80); } });
  }
  /* jaw: how far it drops at 1, in degrees ; the same number is in the sources. */
  function face(root, name, moods, jaw) {
    paint(root); let hung = 0; const by = {}, skins = [], now = {}, get = (n) => root.getObjectByName(name + '_' + n); for (const n of ['langue', 'oeil_g', 'oeil_d', 'paupiere_haut_g', 'paupiere_haut_d', 'paupiere_bas_g', 'paupiere_bas_d']) { const o = by[n] = get(n); o.userData.rest = o.quaternion.clone(); }
    root.traverse((o) => { if (o.morphTargetInfluences) skins.push(o); }); const main = skins.reduce((a, b) => (b.morphTargetInfluences.length > a.morphTargetInfluences.length ? b : a)); const E = new THREE.Euler(), Q = new THREE.Quaternion(), turn = (n, x, y) => { const o = by[n]; o.quaternion.copy(o.userData.turned || o.userData.rest).multiply(Q.setFromEuler(E.set(x, y, 0, 'YXZ'))); };
    /* o: talk: how much more the mouth opens ; look: [side, up] in degrees, over the mood ; brow: a hop of one brow, [left, right] ; blink ; peek: one eye alone, from 0 to 1 (open, in the mood: how far). */
    function show(mood, dt, o) {
      const w = moods[mood], k = dt ? 1 - Math.exp(-dt * (w.fast || 7)) : 1, go = (n, v) => (now[n] = now[n] === undefined ? v : now[n] + (v - now[n]) * k), D = main.morphTargetDictionary; o = o || {}; const chat = now.talk = dt ? (now.talk || 0) + ((o.talk || 0) - (now.talk || 0)) * (1 - Math.exp(-dt * 16)) : o.talk || 0;   // the jaw never jumps
      for (const n in D) { if (n === 'barbe') continue; let v = go(n, w[n] || 0); if (n === 'machoire') now.jaw = v = Math.max(-0.35, v + chat); if (o.brow && n.indexOf('sourcil_haut_') === 0) v += o.brow[n.slice(-1) === 'g' ? 0 : 1]; for (const s of skins) { const i = s.morphTargetDictionary[n]; if (i !== undefined) s.morphTargetInfluences[i] = v; } }
      if (D.barbe !== undefined) for (const s of skins) if (s.morphTargetDictionary.barbe !== undefined) s.morphTargetInfluences[s.morphTargetDictionary.barbe] = Math.max(0, Math.min(1.6, hung + 0.4 * now.jaw));
      turn('langue', jaw * RAD * now.jaw, 0); const L = o.look || w.look || [0, 0], x = go('x', L[0]), y = go('y', L[1]), glow = go('glow', w.glow || 0);
      for (const e of ['g', 'd']) {
        turn('oeil_' + e, -y * RAD, x * RAD); let up = go('up' + e, w['haut_' + e] === undefined ? w.haut : w['haut_' + e]), low = go('low' + e, w.bas); if (o.blink && !w.shut) { up = -20; low = 20; } if (o.peek && e === 'g') up += ((w.open || 34) - up) * o.peek; turn('paupiere_haut_' + e, -up * RAD, 0); turn('paupiere_bas_' + e, low * RAD, 0);
        by['oeil_' + e].traverse((m) => { if (!m.isMesh) return; m.material.emissive.setRGB(1, 1 - 0.12 * glow, 1 - 0.5 * glow); m.material.emissiveIntensity = 0.34 + 0.75 * glow; });
      }
    }
    return { show: show, now: now, hang: (v) => { hung = v; } };   // hang: how far the beard comes forwards
  }
  /* Bones that turn around the axes of the scene, not around their own. root: what they are measured from. */
  function skeleton(m, root, names) {
    const back = root.getWorldQuaternion(new THREE.Quaternion()).invert(), E = new THREE.Euler(), Q = new THREE.Quaternion(), bones = {};
    for (const n of names) { const b = m.getObjectByName(n); bones[n] = { b: b, rest: b.quaternion.clone(), at: b.position.clone(), up: back.clone().multiply(b.parent.getWorldQuaternion(new THREE.Quaternion())) }; }
    return { bones: bones, turn: (n, x, y, z) => { const o = bones[n]; o.b.quaternion.copy(o.up).invert().multiply(Q.setFromEuler(E.set(x, y, z, 'YXZ'))).multiply(o.up).multiply(o.rest); } };
  }
  /* Zeus: his neck follows his head ; when he bows, his head comes forwards and his beard lies on his chest instead of going through it. FORTH, UP, BEARD: measured by sources/decor/dieux/barbe.py. */
  const FORTH = 0.5, UP = 0.06, BEARD = 1.9, FOLLOW = 0.85;
  function zeus(gltf) {
    const g = new THREE.Group(), head = new THREE.Group(), off = new THREE.Vector3(); g.add(head); const f = face(gltf.scene, 'zeus', ZEUS, 17); for (const o of gltf.scene.children.slice()) (o.name === 'zeus_os' ? g : head).add(o); g.updateMatrixWorld(true); const sk = skeleton(g, g, ['zeus_nuque']), nape = sk.bones.zeus_nuque, un = nape.up.clone().invert();
    return { g: g, head: head, show: f.show, pose: (x, y, z, up) => { head.rotation.set(x, y, z, 'YXZ'); head.position.set(0, UP + (up || 0), FORTH * Math.max(0, x)); f.hang(BEARD * x + 0.1 * abs(y)); sk.turn('zeus_nuque', x * FOLLOW, y * FOLLOW, z * FOLLOW); nape.b.position.copy(nape.at).add(off.copy(head.position).applyQuaternion(un)); } };
  }
  const TALL = 6.4, EYES = 0.655;   // Hera: her size beside his, and how high her eyes are in the model
  function hera(gltf) {
    const g = new THREE.Group(), m = gltf.scene; g.add(m); m.scale.setScalar(TALL); m.position.y = -EYES * TALL; g.updateMatrixWorld(true); const f = face(m, 'hera', HERA, 16), turn = skeleton(m, g, ['Neck', 'Head', 'RightForeArm', 'RightHand']).turn;
    /* wag: her finger, from side to side */
    return { g: g, show: f.show, head: (x, y, z) => { turn('Neck', x * 0.3, y * 0.3, z * 0.3); turn('Head', x * 0.7, y * 0.7, z * 0.7); }, wag: (a, b) => { turn('RightForeArm', b, 0, a * 0.5); turn('RightHand', 0, 0, a * 0.5); } };
  }
  return { zeus: zeus, hera: hera, ZEUS: ZEUS, HERA: HERA };
})();
