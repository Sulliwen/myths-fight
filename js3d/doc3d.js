/* =====================================================================
 * Myths Fight 3D — doc3d.js
 * The last scene of the challenge of Zeus in the free version (docs/20 « La scène finale »): a nod to a famous film, written by the designer. A car that travels in time bursts out of the Sanctuary that the lightning has struck.
 * NOT FOR THE PAID VERSION. There, ALPHA.film (js/data.js) is false and Archimedes plays the scene (js3d/zeus3d.js). To take it out altogether, delete this file, its name in index.html, assets/models/olympe/decor/doc.glb and its sources, assets/ui/menus/doc.jpg and its lines in js/i18n.js: Zeus3D falls back on Archimedes by itself.
 * Same shape as the other scene: LINES, CUES, DONE, then at(t), camera(t), draw(t). The model: assets/models/sources/decor/doc.py.
 * ===================================================================== */
const Doc3D = (function () {
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, cl = (v) => Math.max(0, Math.min(1, v)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, part = (t, a, b) => cl((t - a) / (b - a));
  const Z = 'zeus', D = 'doc', FILE = 'assets/models/olympe/decor/doc.glb';
  /* s from the bolt on the golden statue: the car comes out, stops, its door opens, he is out ; the bolt beside him, he jumps back in, the door shuts, the wheels fold, it takes off, and it is gone in a flash. */
  const BURST = 5.2, STOP = 7.8, OPEN = 9.6, OUT = 10.35, LEAVE = 1.85, WARN = 29.2, JUMP = 29.7, SHUT = 30.6, SONG = 32.2, FACE = SONG + 1, FOLD = SONG + 8.3, FLY = SONG + 9.4, DASH = FLY + 1.7, GONE = DASH + 0.62, RUIN = GONE + 0.9, DONE = SONG + 17.6;   // SONG: the music of the departure, sixteen seconds ; the designer set his three lines on it, at 1.4, 4 and 6.5 ; RUIN: the first tremor of the Sanctuary he came out of
  /* when, who, mood of the face, text, how long it stays (until the next one if nothing is said), then, for Doc, how long he takes for a syllable */
  const LINES = [   // he talks to himself as he gets out, and sees neither the place nor the god (the designer's choice)
    [8.4, Z, 'ahuri', () => tr('Qu\'est-ce que…')], [OUT, D, '', () => tr('2,22 gigowatts !'), 0, 0.25], [12.3, D, '', () => tr('2,22 gigowatts ! Mon Dieu !'), 0, 0.23], [15.8, Z, 'colere', () => tr('Mortel ! Comment osez-vous interrompre mon défi !')],
    [18.8, D, '', () => tr('Nom de Zeus ! La Grèce antique !')], [21.4, D, '', () => tr('J\'avais pourtant paramétré le 5 novembre 1955 !')],
    [24.2, Z, 'colere', () => tr('« Nom de Zeus » ?! Mais c\'est MOI, Zeus ! Insolent !')], [27.0, Z, 'colere', () => tr('Partez, mortel, avant que je… ah… aah…')], [WARN, Z, 'colere', () => tr('ATCHOUM !'), 1.5], [WARN + 1.65, Z, 'colere', () => tr('Et quittez cette route !'), 2.15],   // his last word is "route", and it is over just before we see Doc, who takes it up
    [SONG + 1.4, D, '', () => tr('La route ?'), 2.6, 0.27], [SONG + 4, D, '', () => tr('Là où on va, on n\'a pas besoin…'), 2.5, 0.2], [SONG + 6.5, D, '', () => tr('… de route.'), 1.8, 0.3],
  ];
  /* when, step of QUEST_SFX, gain, rate, { rise } for a music: the one of the departure swells for two seconds (the designer's choice) ; 'foudre': his thunder. The banks do_* are generated for this scene alone (Sound.bring) ; the tune of mystery, ours, comes with the statue (js3d/zeus3d.js). */
  const SOUNDS = { do_lueurs: 0.6, do_arrivee: 0.95, do_derape: 0.8, do_fume: 0.45, do_porte: 0.7, do_claque: 0.8, do_moteur: 0.75, do_roues: 0.7, do_envol: 0.85, do_saut: 0.85 }, OWN = { depart: 0.9 };   // OWN: a file the designer may add himself, assets/audio/sfx/depart.ogg ; without it the scene plays all the same, with no music there
  const CUES = [[BURST - 3.4, 'do_lueurs', 0.45], [BURST - 0.3, 'do_arrivee', 1], [STOP - 1.95, 'do_derape', 1], [STOP + 0.2, 'do_fume', 1], [OPEN, 'do_porte', 1], [WARN, 'foudre'], [SHUT + 0.3, 'do_claque', 1], [SHUT + 0.6, 'do_moteur', 0.8], [SONG, 'depart', 1, 1, { rise: 2 }], [FOLD, 'do_roues', 1], [DASH - 2.45, 'do_envol', 1], [GONE - 0.75, 'do_saut', 1], [RUIN + 0.3, 'ecroule']];

  let car = null, parts = null, asked = false, face = null;
  const NODES = ['voiture', 'porte_g', 'porte_d', 'roue_avg', 'roue_avd', 'roue_arg', 'roue_ard', 'doc', 'doc_tete', 'doc_bras_g', 'doc_bras_d', 'doc_avant_g', 'doc_avant_d', 'doc_jambe_g', 'doc_jambe_d',
    'caisse', 'volant', 'bobines', 'feux_ar', 'phares', 'flux', 'doc_buste', 'doc_tibia_g', 'doc_tibia_d', 'doc_pied_g', 'doc_pied_d', 'doc_main_g', 'doc_main_d', 'doc_machoire', 'doc_yeux', 'doc_paupieres', 'doc_sourcils', 'doc_cheveux', 'doc_pan_g', 'doc_pan_d', 'doc_lunettes', 'bobines_g', 'bobines_d'];
  /* Of the model: which way each part turns, where he sits, where it blows. */
  const SIGN = { door: 1, leg: 1, arm: 1, wheel: 1 }, AJAR = 1.45, SEAT = [0.0451, -0.3255, -0.29], LEAN = 0.34, BEND = 1.56, TUCK = 0.70, LEG = 0.26, VENTS = [-1.65, 0.985, 0.355], BIG = 1.6, EYES = [-0.186, 0.721, -0.29];
  function load() {
    if (asked) return; asked = true; Sound.bring(SOUNDS); Sound.bring(OWN); face = new Image(); face.src = 'assets/ui/menus/doc.jpg';
    new THREE.GLTFLoader().load(FILE, (f) => { car = new THREE.Group(); parts = {}; for (const k of NODES) parts[k] = f.scene.getObjectByName(k); f.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); for (const k of ['bobines', 'bobines_g', 'bobines_d', 'feux_ar', 'phares', 'flux']) if (parts[k]) parts[k].traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.userData.tone = o.material.color.clone(); } }); for (const k in parts) if (parts[k]) parts[k].userData.rest = [parts[k].position.x, parts[k].position.y, parts[k].position.z]; for (const k of ['voiture', 'doc']) car.add(parts[k]); }, undefined, (e) => MFReport.send('modele', 'doc', String(e && e.message || e)));
  }
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const spin = (k, a, v) => { const o = parts[k]; if (o) o.rotation[a] = v; };

  /* --- What he does. Each pose is reached at its second, in the time its last number gives, and held until the next one. Angles in radians, all 0 when he stands with his arms down:
   * bz lean back (+) or forward (-), by turn of the chest, hy hz head, gx gy gz and dx dy dz where the fingers of each hand are, from the middle of his waist: forward, up, away from the body (arm), t* the palm turned up, d how far he crouches, m mouth, b eyebrows, g gaze up or down. --- */
  const REST = { bz: 0, by: 0, hy: 0, hz: 0, gx: 0.06, gy: -0.235, gz: 0.20, dx: 0.06, dy: -0.235, dz: 0.20, tg: 0, td: 0, d: 0, m: 0, b: 0, g: 0 };
  const POSES = [
    [0, { bz: -0.05, hz: 0 }, 0.1], [OUT + 0.3, { gx: 0.22, gy: 0.02, gz: 0.2, dx: 0.2, dy: 0.02, dz: 0.22, hz: -0.05, hy: 0.3, b: 0.5 }, 0.4], [OUT + 0.9, { gx: 0.23, gy: -0.1, gz: 0.14, dx: 0.23, dy: -0.1, dz: 0.14, hz: 0.15, hy: -0.3, b: 0.6 }, 0.45], [OUT + 1.5, { gx: 0.1, gy: -0.18, gz: 0.25, dx: 0.1, dy: -0.18, dz: 0.25, hz: -0.05, hy: 0.3, b: 1 }, 0.4],   // getting out (leave): a hand on each side, then on his knees to stand up
    [12.2, { gx: 0.02, gy: 0.52, gz: 0.17, dx: 0.02, dy: 0.52, dz: 0.17, bz: 0.14, hz: 0.12, b: 1, m: 1 }, 0.25], [13.5, { gx: 0.02, gy: 0.52, gz: 0.17, dx: 0.34, dy: 0.14, dz: 0.24, bz: -0.12, by: 0.35, hy: 0.4, b: 1, m: 1 }, 0.25], [14.2, { gx: 0.13, gy: 0.49, gz: 0.35, dx: 0.13, dy: 0.49, dz: 0.35, bz: 0.18, hz: 0.25, b: 1, g: 0.5, m: 1 }, 0.3],   // 2.22 gigawatts: his head in his hands, then both arms to the sky
    [16.0, { gx: 0.24, gy: 0.17, gz: -0.02, dx: 0.06, dy: -0.235, dz: 0.2, bz: -0.14, hz: -0.35, hy: -0.35, b: -0.3, g: -0.6 }, 0.35], [17.2, { gx: 0.24, gy: 0.17, gz: -0.02, dx: 0.21, dy: 0.17, dz: -0.05, bz: -0.2, hz: -0.4, hy: -0.35, b: -0.4, g: -0.6 }, 0.25],   // Zeus shouts: he looks at his watch, and taps it
    [18.6, { gx: 0.12, gy: -0.14, gz: 0.3, dx: 0.12, dy: -0.14, dz: 0.3, hz: 0.05, hy: 0.5, bz: 0.05, b: 1, g: 0.2 }, 0.2], [19.4, { gx: 0.2, gy: 0.16, gz: 0.44, dx: 0.2, dy: 0.16, dz: 0.44, tg: -1.2, td: -1.2, bz: 0.2, hz: 0.22, b: 1, m: 1, g: 0.4 }, 0.45],   // ancient Greece: arms wide open
    [21.4, { gx: 0.26, gy: 0.2, gz: 0.38, dx: 0.11, dy: -0.19, dz: 0.23, bz: -0.08, by: -0.45, hy: -0.6, b: 0.5, m: 1 }, 0.25], [22.7, { gx: 0.28, gy: 0.03, gz: 0.24, dx: 0.28, dy: 0.03, dz: 0.24, tg: -1.2, td: -1.2, bz: -0.1, by: 0.1, hy: 0.1, b: -0.4, m: 1 }, 0.25],   // the date: he points at the car, then shows empty hands
    [24.4, { gx: 0.1, gy: -0.15, gz: 0.24, dx: 0.1, dy: -0.15, dz: 0.24, bz: 0.05, hz: 0.45, hy: -0.2, b: 1, g: 0.8 }, 0.4], [27.2, { gx: 0.25, gy: 0.18, gz: 0.2, dx: 0.25, dy: 0.18, dz: 0.2, bz: 0.12, hz: 0.5, hy: -0.15, d: 0.35, b: 1, g: 1 }, 0.6], [28.6, { gx: 0.2, gy: 0.42, gz: 0.17, dx: 0.2, dy: 0.42, dz: 0.17, bz: -0.1, hz: 0.5, d: 0.75, b: 1, g: 1, m: 0.4 }, 0.5],   // the voice comes from the sky: he looks up, and shrinks
    [WARN + 0.05, { gx: 0.02, gy: 0.46, gz: 0.38, dx: 0.02, dy: 0.46, dz: 0.38, bz: 0.3, hz: 0.2, hy: 0.5, d: 0.1, b: 1, m: 1 }, 0.12], [JUMP, { gx: 0.34, gy: 0.2, gz: 0.16, dx: -0.14, dy: -0.12, dz: 0.28, bz: -0.35, hz: 0.2, d: 0.2, b: 1, m: 1 }, 0.2], [JUMP + 0.65, { bz: -0.05, hz: 0 }, 0.3],
    [SHUT + 0.35, { bz: -0.05, hy: 0.55, hz: 0.1, b: 0.4, m: 0.4 }, 0.3], [SONG + 1.35, { bz: 0.02, hy: 0, hz: -0.02, b: 1, m: 1 }, 0.3], [SONG + 2.7, { bz: 0.04, hy: -0.22, hz: 0.12, b: 1, m: 0.3 }, 0.5],
    [SONG + 3.9, { bz: -0.03, hy: 0.06, hz: -0.04, b: 0.3, m: 1 }, 0.35], [SONG + 5.4, { bz: 0, hy: -0.05, hz: 0.03, b: 0.6, m: 0.3 }, 0.5], [SONG + 6.5, { bz: -0.05, hy: 0, hz: -0.1, b: -0.3, m: 1 }, 0.3], [SONG + 7.5, { bz: 0.06, hy: 0, hz: 0.02, b: -0.2, m: 0.6 }, 0.3],   // the road? he looks at us, tilts his head ; his fingers go to his goggles (grab), he lowers them on his last words, then takes the wheel again
  ];
  const back = (x) => { x = cl(x); const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };   // goes a little too far, then settles
  function pose(t) { let p = REST; for (let i = 0; i < POSES.length; i++) { const [at, to, d] = POSES[i], k = back(part(t, at - d * 0.4, at + d * 0.9)); if (k <= 0) break; const q = {}; for (const n in REST) { const v = to[n] == null ? REST[n] : to[n]; q[n] = p[n] + (v - p[n]) * k; } p = q; } return p; }
  /* Where he stands, from the car: ahead (+x) and to the side (its door is at -z), and which way he looks: 0 at the camera, + to the left of the screen. */
  const STEPS = [[OUT + LEAVE, -0.15, -1.6, 0.05], [13.4, 0.25, -1.75, 0.5], [14.4, -0.25, -1.8, -0.25], [18.5, -0.25, -1.8, -0.1], [19.3, -0.3, -1.95, -1.1], [20.8, -0.2, -1.95, 0.9], [21.4, -0.1, -1.8, 0.6], [22.6, -0.1, -1.8, 0.05], [WARN, -0.1, -1.8, 0.0], [WARN + 0.3, 0.05, -1.6, 0.1], [JUMP + 0.05, 0.05, -1.5, 2.6], [JUMP + 0.5, 0.05, -0.75, 3.1]];
  function place(t) { let i = 0; while (i < STEPS.length - 1 && t > STEPS[i + 1][0]) i++; const a = STEPS[i], b = STEPS[Math.min(i + 1, STEPS.length - 1)], k = ease(part(t, a[0], b[0] + 1e-4)); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; }

  /* Where the car is: straight out of the Sanctuary, a drift that throws its tail out, a halt ; then up, a turn, and away over the trees. [x, y, z, yaw] ; its nose looks to +x in the file. */
  const HALT = PI - 0.5, kick = (t, at, soft, fast) => (t < at ? 0 : Math.exp(-soft * (t - at)) * sin(fast * (t - at)));   // kick: what a shock leaves in the springs
  /* How far it has flown: it glides, hangs in the air for an instant, then all its speed comes at the very end, faster and faster until it vanishes (the designer's choice). HEAD: how far it turns before that: it leaves the road by its right and goes over the trees (the designer's choice). */
  const HEAD = 1.36, dash = (t) => { const h = t - DASH, k = part(t, FLY + 0.5, DASH - 0.1); return h < 0 ? 1.6 * k * k * (3 - 2 * k) - 0.35 * sin(PI / 2 * part(t, DASH - 0.3, DASH)) : 1.25 + 5 * h + 72 * Math.pow(h / 0.62, 2.4); };
  function at(t, e) {
    const a = e.x - 2, b = e.x - 17.8, k = part(t, BURST, STOP), q = 1 - Math.pow(1 - k, 2.2), f = Math.max(0, t - FLY), slip = part(t, STOP - 1.5, STOP), g = dash(t);
    return [a + (b - a) * q + g * 0.97 * cos(HALT + HEAD), 1.5 * ease(f / 0.95) + 0.10 * g + 0.0025 * g * g + 0.08 * sin(t * 3) * cl(f), e.z + 1.1 * sin(slip * PI) + g * 0.97 * sin(HALT + HEAD), HALT * ease(slip) + PI * (1 - ease(slip)) - 1.0 * sin(PI * ease(slip)) + HEAD * ease((f - 0.15) / 1.2)];
  }
  /* x, z, width, yaw, pitch */
  function camera(t, e) {
    if (t < BURST + 0.3) return [e.x - 2, -3, 36, -0.35, 0.36];
    const x = at(t, e)[0], near = ease(part(t, OUT, 15)) * (1 - ease(part(t, SHUT, FLY))), flat = window.innerWidth > window.innerHeight * 2; return [x + 0.4, flat ? -1.2 : 0, t < STOP ? 24 : (flat ? 23 : 16) - 3.2 * near, -0.35 + 0.05 * sin(t * 0.32) * near, 0.34 - 0.04 * near];   // flat: a phone on its side
  }

  /* The last shot, in one move: from close behind the way it will go, the camera draws back slowly, rises, and slips to the right, at an even pace and without ever stopping, while he flies straight to the horizon: Olympus, the sky, everything open before him ; then, in the foreground, the Sanctuary he came out of falls down (the designer's choice). */
  function away(t, e) {
    const [x, , z] = at(FOLD, e), slim = window.innerWidth < window.innerHeight, way = HALT + HEAD, C = cos(way), S = sin(way), T = t - FOLD, D = (slim ? 19 : 9.5) + 3.28 * Math.pow(T, 1.15), side = (slim ? 11.5 : 8) * ease(part(t, slim ? DASH : FOLD, RUIN + 2)), up = 2.3 + (slim ? 10 : 8.3) * Math.pow(T / (DONE - FOLD), 1.8);
    const eye = [x - C * D - S * side, up, z - S * D + C * side], dip = 0.045 - 0.08 * ease(part(t, FLY, GONE + 0.3)) + (slim ? 0.075 : 0.10) * ease(part(t, GONE + 0.2, RUIN + 2.2)) - 0.04 * ease(part(t, RUIN + 2, DONE + 0.5)), turn = way + (slim ? 0 : 0.05) * ease(part(t, GONE, RUIN + 1.5));
    return { eye: eye, aim: [eye[0] + cos(turn) * 100, up - 100 * dip, eye[2] + sin(turn) * 100], roll: 0, still: true };
  }
  /* From the front, through the windscreen, while he says his last words: his eyes in the middle, the temple behind him. The camera comes slowly closer, at an even pace, and the car stays perfectly still (the designer's choice). In world units, in place of the camera of the game. */
  function shot(t, e) {
    if (t >= FOLD) return away(t, e); if (t < FACE) return null; const [x, y, z, yaw] = at(t, e), C = cos(yaw), S = sin(yaw), k = part(t, FACE, FOLD), p = (dx, up, dz) => [x + (C * dx - S * dz) * BIG, y + up * BIG, z + (S * dx + C * dz) * BIG];
    return { eye: p(EYES[0] + 1.62 - 0.32 * k, EYES[1] + 0.13, EYES[2] + 0.16), aim: p(EYES[0], EYES[1] - 0.07, EYES[2] + 0.03), roll: 0, still: true };
  }
  const blink = (u) => (u < 0 || u > 0.3 ? 0 : 0.6 * (1 - u / 0.3)), r = (i, t) => { const v = sin(i * 127.1 + Math.floor(t * 16) * 311.7) * 43758.5; return v - Math.floor(v); }, arc = (P, s, a, b, k) => { if (k > 0.02) s.bolt(P, a, b, k); };   // blink: how white the screen goes, twice at most in a second
  /* Sparks as short streaks that follow their own flight: fine from near as from far. */
  function streaks(P, x, y, z, n, u, life, v, c, seed) {
    if (u < 0 || u > life) return; const k = 1 - u / life; for (let i = 0; i < n; i++) { const a = P.rnd(seed * 31 + i) * 2 * PI, h = v * (0.35 + 0.65 * P.rnd(seed * 17 + i)), w = v * (0.3 + 0.9 * P.rnd(seed * 11 + i + 90)), at2 = (q) => [x + cos(a) * h * q, y + w * q - 7 * q * q, z + sin(a) * h * q], p = at2(u), o = at2(Math.max(0, u - 0.05)); if (p[1] < 0.05) continue; P.seg(...o, ...p, 0.022 * k * (0.5 + P.rnd(i + seed)), c, 1, 'glow'); }
  }
  /* s: { P, e, bolt, plant, flash, now } lent by Zeus3D. */
  function draw(t, s) {
    const P = s.P, e = s.e; load(); crumble(P, t); if (car && car.parent !== scene) scene.add(car); if (parts) parts.voiture.visible = parts.doc.visible = false;
    if (t < BURST + 0.5) for (let i = 0; i < 3; i++) { const pulse = Math.pow(Math.abs(sin(t * (2 + t * 0.7) + i * 1.3)), 8) * cl(t / 1.5), x = e.x - 2.2 - i * 0.3, z = e.z + (i - 1) * 1.6; P.lamp(x, 2.6, z + 2, i % 2 ? '#8fd0ff' : '#e8f6ff', 3 * pulse, 22); if (pulse > 0.25) arc(P, s, [x - 0.4, 3.6, z], [x - 1.6 - 2 * r(i, t), 0.2, z + 3 * (r(i + 5, t) - 0.5)], 0.35 * pulse); }   // flashes inside the temple
    if (t < BURST) return; const [x, y, z, yaw] = at(t, e), f = Math.max(0, t - FLY), run = t < STOP, g = t - BURST, C = cos(yaw), S = sin(yaw), put = (dx, dz) => [x + (C * dx - S * dz) * BIG, z + (S * dx + C * dz) * BIG];
    s.flash(Math.max(blink(g), blink(g - 0.45))); if (g < 0.9) { const v = [x, y + 1.2, z]; P.lamp(v[0], 3, v[2] + 2, '#bfe4ff', 3.5 * (1 - g / 0.9), 26); for (let i = 0; i < 7; i++) arc(P, s, v, [v[0] + 7 * (r(i, t) - 0.5), 0.1 + 4 * r(i + 9, t), v[2] + 5 * (r(i + 17, t) - 0.5)], 0.4 * (1 - g / 0.9)); }   // two flashes and it is there
    if (g < 1.2) streaks(P, e.x - 3, 1.5, e.z, 34, g, 1.2, 9, '#cfeaff', 5);
    const track = (u, side) => { const w = at(u, e), c = cos(w[3]), n = sin(w[3]); return [w[0] + (c * -0.98 - n * side) * BIG, w[2] + (n * -0.98 + c * side) * BIG]; }, worn = 0.5 * cl((FLY - t) / 3);
    if (worn > 0) for (let i = 0; i < 26; i++) { const u = STOP - 1.5 + i * 0.058; if (t < u + 0.058) break; for (const side of [-0.62, 0.62]) { const p = track(u, side), q = track(u + 0.058, side), l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 0.004) P.put('box', '#1d1a1c', worn, 'fade', (p[0] + q[0]) / 2, 0.05, (p[1] + q[1]) / 2, l, 0.02, 0.26, 0, -Math.atan2(q[1] - p[1], q[0] - p[0]), 0); } }   // tyre marks, from one place of each back wheel to the next
    const hot = run ? 1 : 0.75 * cl((FLY - t) / 2) + 0.25;
    for (let i = 0; i < 44; i++) { const q = (P.T * (run ? 0.9 : 0.35) + i / 44) % 1, v = put(VENTS[0] + 0.2 * sin(i), (i % 2 ? 1 : -1) * VENTS[2]), r = (0.14 + (run ? 0.5 : 0.7) * q) * (0.6 + 0.7 * P.rnd(i + 5)); P.put('ball', i % 3 ? '#dfe5ea' : '#b9c0c8', 0.26 * hot * (1 - q) * Math.min(1, q * 8), 'fade', v[0] + 0.5 * sin(q * 4 + i), y + VENTS[1] * BIG + q * (run ? 0.8 : 2.8), v[1] + 0.3 * cos(i * 2), r, r, r); }   // it smokes
    if (run && t > STOP - 1.4) for (let i = 0; i < 14; i++) { const q = (P.T * 1.3 + i / 14) % 1, v = put(-0.95 + 1.9 * (i % 2), i % 4 < 2 ? 0.65 : -0.65), r = 0.25 + 0.7 * q; P.put('ball', '#cfc8bc', 0.55 * (1 - q), 'fade', v[0], 0.2 + 0.7 * q, v[1] + 0.8 * q, r, r * 0.7, r); }   // tyres on the stone
    if (t > WARN && t < WARN + 1.5) { const u = t - WARN, v = [x + 2.9, z + 3]; s.plant(v[0], 9 * (1 - part(u, 0, 0.1)), v[1], 0.9); if (u < 0.5) s.bolt(P, [v[0] + 4, 24, v[1] - 8], [v[0], 0.2, v[1]], 1 - u / 0.5); streaks(P, v[0], 0.3, v[1], 34, u, 1.1, 7, '#ffe08a', 4); P.lamp(v[0], 3, v[1] + 1, '#ffd23a', 2 * cl(1 - u), 14); }
    if (f > 0 && f < 2) for (let i = 0; i < 60; i++) { const q = cl((f - 0.25 * P.rnd(i + 7)) / (0.9 + 0.7 * P.rnd(i + 31))), a2 = i / 60 * 2 * PI + P.rnd(i), d = 0.9 + (1.6 + 2.4 * P.rnd(i + 60)) * Math.sqrt(q), w = at(FLY, e), R = (0.10 + 0.34 * q) * (0.6 + 0.8 * P.rnd(i + 90)); if (q > 0 && q < 1) P.put('ball', i % 3 ? '#cfc3a8' : '#bdb095', 0.26 * (1 - q) * Math.min(1, q * 6), 'fade', w[0] + cos(a2) * d * 1.35, 0.12 + 0.5 * q * P.rnd(i + 3), w[2] + sin(a2) * d, R, R * 0.7, R); }   // the dust it blows away as it leaves the ground
    blaze(P, t, e);
    if (t > GONE) { const u = t - GONE; s.flash(blink(u)); if (u < 1.6) { const q = Math.pow(1 - u / 1.6, 2); P.facing('disc', x, y, z, 5 * q, '#dff1ff', 0.5 * q, 'add'); P.facing('disc', x, y, z, 1.8 * q, '#ffffff', q, 'add'); } if (u < 0.5) { for (let i = 0; i < 7; i++) arc(P, s, [x, y + 1, z], [x + 9 * (r(i, t) - 0.5), y + 1 + 6 * (r(i + 9, t) - 0.5), z + 5 * (r(i + 17, t) - 0.5)], 0.45 * (1 - u / 0.5)); P.lamp(x, y, z + 3, '#bfe4ff', 4 * (1 - u / 0.5), 30); } streaks(P, x, y + 1, z, 34, u, 1.2, 8, '#cfeaff', 6); return; }
    if (!car) return; moveCar(t, x, y, z, yaw, f, run); jets(P, t, f); moveDoc(t, s, x, y, z, yaw, put, f);
  }
  /* Behind him, the Sanctuary of Zeus gives way (js3d/ruin3d.js): the bolt on its roof, then a car at full speed through its middle. Its pieces are ready from the start of the scene, so that nothing halts when it falls. */
  let ruin = null;
  function crumble(P, t) { const g = sanc3.right && sanc3.right.group; if (!g || typeof Ruin3D === 'undefined') return; if (!ruin || ruin.of !== g) ruin = { of: g, it: Ruin3D.of(g, 3) }; if (t > RUIN) { ruin.it.at(t - RUIN); ruin.it.dust(P, t - RUIN); } }
  /* A jet under each folded wheel, straight down from the car however it leans, and its light on the stones. */
  function jets(P, t, f) {
    const push = part(t, FOLD + 0.55, FOLD + 0.95); if (push <= 0) return; const lean = parts.voiture.getWorldQuaternion(new THREE.Quaternion()), down = new THREE.Vector3(0, -1, 0).applyQuaternion(lean), turn = new THREE.Euler().setFromQuaternion(lean.multiply(new THREE.Quaternion(1, 0, 0, 0))), o = new THREE.Vector3();
    ['roue_avg', 'roue_avd', 'roue_ard', 'roue_arg'].forEach((k, i) => {
      if (!parts[k]) return; parts[k].getWorldPosition(o); o.addScaledVector(down, 0.12); const room = Math.max(0.1, o.y - 0.03), l = Math.min(room, push * (0.75 + 0.5 * cl(f) + 0.22 * sin(P.T * 41 + i * 2)));
      [['#4aa8ff', 0.30, 1, 0.4, 'add'], ['#9fd8ff', 0.19, 0.72, 0.6, 'add'], ['#ffffff', 0.09, 0.45, 1, 'glow']].forEach(([c, w, q, op, how]) => { const h = l * q / 2; P.put('cone', c, op, how, o.x + down.x * h, o.y + down.y * h, o.z + down.z * h, w, l * q, w, turn.x, turn.y, turn.z); });
      if (o.y < 2.6) { const n = 1 - o.y / 2.6; for (const w of [1, 0.6, 0.3]) P.disc(o.x + down.x * room, o.z + down.z * room, w * (0.45 + 0.6 * (1 - n)), '#8fd0ff', 0.16 * n * push, 'add'); }
    });
  }
  /* The dart: a flame out of each vent, then two lines of fire left in the air along its way, which die out one after the other. */
  function blaze(P, t, e) {
    const h = t - DASH; if (h < -0.35) return; const way = (u, side) => { const [x, y, z, yaw] = at(u, e), C = cos(yaw), S = sin(yaw); return [x + (C * VENTS[0] - S * side * VENTS[2]) * BIG, y + VENTS[1] * BIG, z + (S * VENTS[0] + C * side * VENTS[2]) * BIG]; }, last = Math.min(t, GONE);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 32; i++) { const u = DASH + i * 0.02, v = Math.min(u + 0.02, last); if (u >= last) break; const old = t - u, k = 1 - old / 4; if (k <= 0) continue; const a = way(u, side), b = way(v, side), n = 0.10 * sin(P.T * 9 + i * 0.7) * (1 - k), w = 0.10 * k * (0.92 + 0.08 * sin(P.T * 31 + i * 0.6)); a[1] -= n; b[1] -= n; P.seg(...a, ...b, w * 2.2, '#ff7a1c', 0.45 * k, 'add'); P.seg(...a, ...b, w, k > 0.6 ? '#fff0c0' : '#ffb347', 0.9 * k, 'glow'); }
      if (t < GONE) { const o = way(t, side), q = way(t - 0.03, side), d = [o[0] - q[0], o[1] - q[1], o[2] - q[2]], l = Math.hypot(...d) || 1, [, , , yaw] = at(t, e), D = h > 0.02 ? d.map((v) => -v / l) : [-cos(yaw), 0, -sin(yaw)], L = h < 0 ? 0.5 * (1 + h / 0.35) : 1.7 + 3 * cl(h / 0.4) + 0.35 * sin(P.T * 53 + side); for (const [c, w, m, op, how] of [['#ff8a24', 0.26, 1, 0.5, 'add'], ['#ffe39a', 0.15, 0.6, 1, 'glow']]) for (let j = 0; j < 5; j++) P.seg(o[0] + D[0] * L * m * j / 5, o[1] + D[1] * L * m * j / 5, o[2] + D[2] * L * m * j / 5, o[0] + D[0] * L * m * (j + 1) / 5, o[1] + D[1] * L * m * (j + 1) / 5, o[2] + D[2] * L * m * (j + 1) / 5, w * (1 - j / 5.5), c, op, how); if (side > 0) P.lamp(o[0], o[1], o[2] + 1, '#ff9a3a', 2.2 * cl(h * 6 + 1), 14); }
    }
  }
  const glow = (k, v) => { if (parts[k]) parts[k].traverse((o) => { if (o.isMesh && o.userData.tone) o.material.color.copy(o.userData.tone).multiplyScalar(v); }); };
  function moveCar(t, x, y, z, yaw, f, run) {
    const V = parts.voiture, B = parts.caisse || V, brake = part(t, STOP - 1.4, STOP - 0.9) * (1 - part(t, STOP - 0.05, STOP + 0.12)), slide = sin(PI * part(t, STOP - 1.5, STOP)), hum = t < FOLD && t > STOP ? 0.004 * sin(t * 47) * cl((SHUT + 0.9 - t) * 9) + (t > SHUT + 0.9 ? 0.007 * sin(t * 61) : 0) : 0, calm = t >= FACE - 0.05 && t < FOLD ? 0 : 1;
    V.visible = true; V.scale.setScalar(BIG); V.position.set(x, y, z);
    /* Up: it staggers off the ground, one side after the other, then leans into its turn and noses up. */
    const lift = Math.exp(-1.6 * f) * (f > 0 ? 1 : 0), climb = ease((t - DASH + 0.35) / 0.3), roll = lift * 0.10 * sin(f * 5.2) + 0.34 * ease((f - 0.1) / 0.6) * (1 - ease((f - 1) / 0.5)), nose = lift * 0.07 * sin(f * 4.1 + 1) + 0.20 * climb;
    V.rotation.set(roll, -yaw, nose, 'YXZ');
    /* On its springs: it dives when it brakes, leans out of the drift, rocks when it stops, sinks when he climbs out or jumps in. */
    const pitch = -0.055 * brake + 0.075 * kick(t, STOP, 3.2, 11), lean = -0.085 * slide + 0.07 * kick(t, STOP, 2.8, 9) + 0.028 * kick(t, OUT + 1.0, 3.5, 10) - 0.05 * kick(t, JUMP + 0.55, 3, 11) - 0.03 * kick(t, SHUT + 0.4, 5, 14), heave = (run ? 0.022 * Math.abs(sin(t * 27)) : 0) - 0.05 * kick(t, JUMP + 0.55, 3, 12) - 0.03 * kick(t, STOP, 3, 13) + hum, r = B.userData.rest;
    if (B !== V) { B.rotation.set(lean * calm, 0, pitch * calm); B.position.set(r[0], r[1] + heave * calm, r[2]); } else { V.rotation.x += lean * calm; V.rotation.z += pitch * calm; V.position.y += heave * calm * BIG; }
    const swing = part(t, OPEN, OPEN + 1.1), open = swing < 1 ? ease(swing) + 0.05 * sin(PI * swing) : 1 + 0.035 * kick(t, OPEN + 1.1, 4, 9), shut = Math.pow(part(t, SHUT, SHUT + 0.38), 2.2); spin('porte_d', 'x', SIGN.door * AJAR * open * (1 - shut));
    const steer = 0.55 * slide - 0.25 * part(t, STOP - 0.3, STOP + 0.1) * (1 - part(t, SHUT + 0.6, SHUT + 1.4)); spin('volant', 'x', steer * 3);
    const turned = -26 * (Math.min(t, STOP - 1.35) - BURST) - 26 * 0.12 * (1 - Math.exp(-Math.max(0, t - STOP + 1.35) / 0.12));   // the brakes lock the wheels
    ['roue_avg', 'roue_avd', 'roue_ard', 'roue_arg'].forEach((k, i) => { const o = parts[k]; if (!o) return; const at = FOLD + i * 0.11, flat = back(part(t, at, at + 0.55)); o.rotation.set((k.endsWith('g') ? 1 : -1) * PI / 2 * flat, i < 2 ? steer * (1 - flat) : 0, flat > 0.02 ? 0 : turned, 'XYZ'); const q = o.userData.rest; o.position.set(q[0], q[1] - 0.05 * flat, q[2]); });
    const buzz = t < STOP ? 1.25 : t < FOLD ? 0.55 + 0.45 * (sin(t * 31) * sin(t * 13.7) > 0.25 ? 1 : 0) * cl(1.4 - (t - STOP) / 6) : 0.75 + 0.6 * part(t, FOLD, FLY + 1) + 0.12 * sin(t * 24); for (const k of ['bobines', 'bobines_g', 'bobines_d']) glow(k, buzz); glow('flux', 0.6 + 0.6 * Math.abs(sin(t * (t < STOP || t > FOLD ? 14 : 5)))); glow('feux_ar', brake > 0 || (t > STOP - 0.1 && t < STOP + 1.2) ? 1.5 : 0.7); glow('phares', t < OPEN || t > SHUT + 1.1 ? 1.1 : 0.75);
    V.updateMatrixWorld(true);
  }
  /* An arm, from the place of its fingers (p.gx...): the elbow only ever bends the way an elbow does, and points down and outwards. Seated (low), his hands are on the wheel. */
  const WHEEL = [1.58, 0.204, -0.19], FOLDED = 0.32;   // FOLDED: how far the forearm of the model is already bent at rest
  function arm(side, x, y, z, twist, low) {
    const A = parts['doc_bras_' + side], F = parts['doc_avant_' + side], H = parts['doc_main_' + side], w = side === 'g' ? 1 : -1, V3 = (a, b, c) => new THREE.Vector3(a, b, c); if (!A || !F || !H) return;
    const d = V3(x, y, z * w).sub(A.position), a = F.position.length(), b = 0.28, D = Math.min(0.43, Math.max(0.15, d.length())); d.normalize();
    const pole = V3(-0.4 + 1.1 * cl(y - 0.05), -0.6, 0.75 * w); pole.addScaledVector(d, -pole.dot(d)).normalize(); const c = (a * a + D * D - b * b) / (2 * a * D), e = d.clone().multiplyScalar(a * c).addScaledVector(pole, a * Math.sqrt(Math.max(0, 1 - c * c))), h = d.clone().multiplyScalar(D).sub(e); e.normalize(); h.normalize();
    const n = V3(0, 0, 0).crossVectors(e, h).normalize(), basis = (v, m) => { const Y = v.clone().negate(), Z = m.clone().addScaledVector(Y, -m.dot(Y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, 0).crossVectors(Y, Z), Y, Z)); };
    const up = basis(e, n).multiply(basis(F.position.clone().normalize(), V3(0, 0, 1)).inverse());
    A.quaternion.copy(up).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, WHEEL[1] * w, WHEEL[0])), low); F.rotation.set(0, 0, (Math.acos(Math.max(-1, Math.min(1, e.dot(h)))) - FOLDED) * (1 - low)); H.rotation.set(0, twist * w * (1 - low), WHEEL[2] * low);
  }
  /* His hands on his goggles: the arm of the pose that was measured on the model (up on his forehead, then in front of his eyes), then turned so that his fingers stay on the frame whatever his head does. k: 0 the arm of the pose, 1 on the goggles ; on: 1 when the goggles are down. */
  const GRIP = [0.082, 0.0894, 0.070], TIP = [0.045, -0.1237, 0.0062], DOWN = -1.024, HELD = [[-0.30, 0.162, 2.308, 0.902, -0.481], [-0.307, 0.428, 1.512, 1.551, -0.034]];
  function grab(side, k, on) {
    const A = parts['doc_bras_' + side], F = parts['doc_avant_' + side], H = parts['doc_main_' + side], w = side === 'g' ? 1 : -1; if (k <= 0 || !H || !parts.doc_lunettes) return;
    const p = mix(HELD[0], HELD[1], on), Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)); A.quaternion.slerp(Q(p[0] * w, p[1] * w, p[2]), k); F.quaternion.slerp(Q(0, 0, p[3]), k); H.quaternion.slerp(Q(0, 0, p[4]), k);
    parts.doc.updateMatrixWorld(true); const from = (o, v) => A.parent.worldToLocal(o.localToWorld(new THREE.Vector3(v[0], v[1], v[2] * w))).sub(A.position).normalize(); A.quaternion.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(from(H, TIP), from(parts.doc_lunettes, GRIP)), k));
  }
  /* His mouth follows the words of the bubble, in whatever language: one opening for each syllable, wide on an a, narrow on an i, shut between the words that a comma or dots keep apart, and shut for good after the last one. */
  const spoken = {}, WIDE = { a: 1, o: 0.7, e: 0.65, u: 0.45, i: 0.4, y: 0.4 }, HUSH = { ',': 0.2, ':': 0.2, '…': 0.4, '.': 0.35, '!': 0.35, '?': 0.35, '，': 0.2, '。': 0.35, '！': 0.35, '？': 0.35 };
  function syllables(text, pace) {
    const key = pace + text; if (spoken[key]) return spoken[key]; const out = []; let at = 0.06;
    for (const w of text.replace(/(\d),(\d)/g, '$1$2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]+|\d|[\u4e00-\u9fff]|[^\sa-z\d]/g) || []) {
      if (HUSH[w]) { if (out.length) at += HUSH[w]; continue; } if (!/[a-z\d\u4e00-\u9fff]/.test(w)) continue;
      const v = /[a-z]/.test(w) ? (w.length > 3 ? w.replace(/(e|es)$/, '') : w).match(/[aeiouy]+/g) || [] : ['aeo'[out.length % 3]]; for (const x of v) { out.push([at, pace, Math.max(...x.split('').map((c) => WIDE[c] || 0.5))]); at += pace; }
    }
    return (spoken[key] = { all: out, end: out.length ? out[out.length - 1][0] + pace : 0 });
  }
  /* What he says at t: { open: 0 to 1, his jaw ; on: 1 while he speaks ; bubble: whether his words are on the screen } */
  function speech(t) {
    for (let i = 0; i < LINES.length; i++) { const l = LINES[i], to = l[4] ? l[0] + l[4] : i + 1 < LINES.length ? LINES[i + 1][0] : l[0] + 4; if (l[1] !== D || t < l[0] || t >= to) continue; const q = syllables(l[3](), l[5] || 0.17), u = t - l[0]; let open = 0; for (const [at, d, wide] of q.all) if (u >= at && u < at + d) open = wide * Math.pow(sin(PI * (u - at) / d), 0.8); return { open: open, on: cl((q.end + 0.15 - u) / 0.15), bubble: true }; }
    return { open: 0, on: 0, bubble: false };
  }
  /* How he gets out, seen from the car (ahead, up, to the side ; its door is at -z), u seconds after he starts: he turns on his seat, puts one foot out, then the other, leans forward, stands up and takes two steps. HIPS: the middle of his hips, which way he faces, how far he leans back, how far his chest is bent. FEET: his ankles, still while they carry him. */
  const HIP = 0.585, HIPS = [[0, -0.150, 0.226, -0.29, 0, LEAN, -0.05], [0.45, -0.13, 0.26, -0.37, -0.8, 0.2, -0.12], [0.85, -0.10, 0.30, -0.62, -1.3, 0, -0.5], [1.2, -0.10, 0.41, -0.92, -1.3, 0, -0.5], [1.55, -0.12, 0.54, -1.26, -1.15, 0, -0.18], [LEAVE, -0.15, HIP, -1.6, PI / 2 + 0.05 - HALT, 0, 0]];
  const FEET = { d: [[0, 0.338, 0.216, -0.358], [0.45, 0.14, 0.36, -0.76], [0.78, -0.14, 0.065, -1.0], [1.25, -0.14, 0.065, -1.0], [1.42, -0.18, 0.15, -1.36], [1.6, -0.208, 0.065, -1.636]], g: [[0.2, 0.338, 0.216, -0.222], [0.7, 0.20, 0.36, -0.68], [1.05, 0, 0.065, -1.0], [1.48, 0, 0.065, -1.0], [1.66, -0.05, 0.14, -1.3], [LEAVE, -0.092, 0.065, -1.564]] };
  /* Along such a list without ever stopping at a line, except where two lines are the same. */
  function along(l, u) {
    if (u <= l[0][0]) return l[0].slice(1); let i = 0; while (i < l.length - 1 && u > l[i + 1][0]) i++; if (i === l.length - 1) return l[i].slice(1); const a = l[i], b = l[i + 1], d = b[0] - a[0], k = (u - a[0]) / d, slope = (j, n) => { const p = l[j - 1], q = l[j], r = l[j + 1]; if (!p || !r) return 0; const v = (q[n] - p[n]) / (q[0] - p[0]), w = (r[n] - q[n]) / (r[0] - q[0]); return v * w <= 0 ? 0 : 2 * v * w / (v + w); };
    return a.slice(1).map((v, j) => { const n = j + 1, w = b[n], m0 = slope(i, n) * d, m1 = slope(i + 1, n) * d, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * v + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * w + (k3 - k2) * m1; });
  }
  function leave(u, yaw) {
    const V = parts.voiture, M = parts.doc, [hx, hy, hz, turn, lean] = along(HIPS, u); M.rotation.set(0, -(yaw + turn), lean, 'YXZ'); M.position.copy(V.localToWorld(new THREE.Vector3(hx, hy, hz))).sub(new THREE.Vector3(0, HIP * BIG, 0).applyQuaternion(M.quaternion)); M.updateMatrixWorld(true);
    for (const k of ['g', 'd']) {
      const J = parts['doc_jambe_' + k], T = parts['doc_tibia_' + k], F = parts['doc_pied_' + k]; if (!J || !T || !F) continue; const v = M.worldToLocal(V.localToWorld(new THREE.Vector3(...along(FEET[k], u)))).sub(J.position), down = Math.hypot(Math.min(v.y, 0), v.z * cl(-v.y * 5)), y = v.y > 0 ? v.y : -down, D = Math.min(2 * LEG - 1e-4, Math.hypot(v.x, y)), aim = Math.atan2(v.x, -y), half = Math.acos(D / (2 * LEG));
      J.rotation.set(v.y < 0 ? Math.atan2(-v.z, Math.max(0.15, -v.y)) * cl(-v.y * 5) : 0, 0, aim + half); T.rotation.set(0, 0, -2 * half); F.rotation.set(0, 0, -(aim - half) - lean * cl(u * 3));
    }
  }
  function moveDoc(t, s, x, y, z, yaw, put, f) {
    const V = parts.voiture, M = parts.doc, since = t - OUT, going = since > 0 && since < LEAVE, out = ease(part(since, 0.25, LEAVE - 0.05)) * (1 - ease(part(t, JUMP + 0.12, JUMP + 0.62))), low = 1 - out, chest = going ? along(HIPS, since)[5] : 0, p = pose(t), [ahead, side, look] = place(t), was = place(t - 0.05), to = put(ahead, side);
    const speed = Math.hypot(ahead - was[0], side - was[1]) / 0.05 * out, stride = Math.min(1, speed / 1.1), beat = t * (t > WARN ? 19 : 11), leap = 0.55 * sin(PI * part(t, JUMP + 0.05, JUMP + 0.6)) + 0.32 * sin(PI * part(t, WARN + 0.02, WARN + 0.34)), sit = new THREE.Vector3(...SEAT).applyMatrix4(V.matrixWorld);
    const knee = parts.doc_tibia_g ? 1 : 0, bend = p.d * out, L = LEG, drop = knee ? 2 * L * (1 - cos(bend)) : 0;   // crouched: both halves of the leg fold by the same angle, the feet stay under him
    M.visible = true; M.scale.setScalar(BIG); M.position.set(sit.x + (to[0] - sit.x) * out, sit.y * low + leap - drop * BIG + 0.05 * stride * Math.abs(sin(beat)), sit.z + (to[1] - sit.z) * out);
    M.rotation.set(V.rotation.x * low, -(yaw + (PI / 2 + look - yaw) * out), (LEAN + V.rotation.z) * low, 'YXZ');
    const breath = 0.02 * sin(t * 2.6) * out, voice = speech(t), talk = voice.on, nod = talk * (0.02 + 0.04 * out) * sin(t * 9.5), shake = talk * (0.015 + 0.055 * out) * sin(t * 6.3), jolt = kick(t, STOP, 4, 12) * 0.25 * low + kick(t, WARN, 5, 16) * 0.2;
    if (parts.doc_buste) { spin('doc_buste', 'z', (going ? chest + p.bz * part(since, LEAVE - 0.3, LEAVE) : p.bz * out) + breath + jolt); spin('doc_buste', 'y', p.by * out + 0.10 * stride * sin(beat)); }
    spin('doc_tete', 'z', p.hz + nod - jolt); spin('doc_tete', 'y', p.hy + shake); spin('doc_tete', 'x', 0.05 * sin(t * 1.3) * out);
    const say = 0.028 * talk * out, swing = 0.13 * stride * sin(beat), tap = t > 17.35 && t < 18.4 ? 0.035 * Math.max(0, sin((t - 17.35) * 17)) : 0;   // his hands beat time while he speaks, swing when he walks, and one taps the watch
    const still = going ? 1 - ease(part(since, 0, 0.4)) : low;   // still: his hands are on the wheel
    arm('g', p.gx + say * sin(t * 7.1) + swing, p.gy + say * sin(t * 8.7 + 1), p.gz, p.tg, still); arm('d', p.dx + say * sin(t * 7.1 + 1.4) - swing + tap, p.dy + say * sin(t * 8.7 + 2.1) + tap, p.dz, p.td, still);
    const on = ease(part(t, SONG + 6.5, SONG + 7.05)); spin('doc_lunettes', 'z', DOWN * on); const hold = ease(part(t, SONG + 3.45, SONG + 4.05)) * (1 - ease(part(t, SONG + 7.25, SONG + 7.8))); grab('g', hold, on); grab('d', hold, on);
    const step = (k, side2) => { const w = beat + side2, sw = stride * sin(w); spin('doc_jambe_' + k, 'z', BEND * low + bend + 0.55 * sw * out + 0.6 * leap); spin('doc_tibia_' + k, 'z', -(TUCK * low + 2 * bend + stride * out * (0.15 + 0.75 * Math.max(0, cos(w))) + 0.9 * leap)); spin('doc_pied_' + k, 'z', bend + 0.25 * sw * out - 0.86 * low); }; if (going) leave(since, yaw); else { for (const k of ['g', 'd']) spin('doc_jambe_' + k, 'x', 0); step('g', 0); step('d', PI); }
    spin('doc_machoire', 'z', -(voice.bubble || (t >= SONG && t < FOLD) ? 0.36 * voice.open : 0.11 * p.m)); spin('doc_yeux', 'z', 0.35 * p.g); spin('doc_yeux', 'y', 0.18 * sin(t * 1.7) * out);
    const brow = parts.doc_sourcils; if (brow) brow.position.y = brow.userData.rest[1] + 0.022 * p.b; const lid = parts.doc_paupieres; if (lid) lid.visible = t % 3.1 < 0.11 || (t > WARN && t < WARN + 0.16);
    const lag = pose(t - 0.09); spin('doc_cheveux', 'z', 0.5 * (lag.hz + lag.bz - p.hz - p.bz) - 0.04 * stride * sin(beat * 2) - 0.25 * leap); spin('doc_cheveux', 'x', 0.05 * sin(t * 5) * (0.3 + stride));
    for (const [k, w] of [['doc_pan_g', 0], ['doc_pan_d', 1.5]]) spin(k, 'z', 1.5 * low - 0.12 * bend - (0.16 * stride + 0.5 * leap) * (0.6 + 0.4 * sin(beat + w)) + 0.02 * sin(t * 2.2 + w));
  }
  /* His face in the bubble is painted, as those of the helpers of the quests, and it never moves (the designer's choice). */
  function portrait(c) {
    if (!face || !face.complete || !face.naturalWidth) return; const n = Math.max(1, Math.round(c.clientWidth * Math.min(2, window.devicePixelRatio || 1))); if (c.width !== n) c.width = c.height = n;
    c.getContext('2d').drawImage(face, 0, 0, n, n);
  }
  const HOLD = 1.5, later = (l) => l.map((q) => [q[0] + HOLD].concat(q.slice(1)));   // HOLD: how long the temple waits before the car, so that the third phrase of the tune of mystery is heard ; every time above is counted without it
  return { LINES: later(LINES), CUES: later(CUES), BURST: BURST + HOLD, DONE: DONE + HOLD, name: () => tr('Doc'), load: load, camera: (t, e) => camera(t - HOLD, e), draw: (t, s) => draw(t - HOLD, s), shot: (t, e) => shot(t - HOLD, e), portrait: portrait, drop: () => { if (car && car.parent) car.parent.remove(car); } };
})();
