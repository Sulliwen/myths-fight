/* =====================================================================
 * Myths Fight 3D — ronde3d.js
 * « La fausse ronde » (docs/20): Zeus leans out of the clouds above Delphi, and the trainee gathers the pieces of the Aegis behind his back. What js3d/delphes3d.js shows of it: the god, the hiding places, the trainee, the words.
 * Rules: LESSON_RULES.ronde (js/lessons-olympe.js) ; numbers and places: LESSONS.ronde (js/data.js) ; poses: js3d/trainee3d.js. Models: assets/models/sources/decor/ronde.py.
 * ===================================================================== */
const Ronde3D = (function () {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), K = () => LESSONS.ronde, sin = Math.sin, cos = Math.cos, PI = Math.PI, clamp01 = (v) => Math.max(0, Math.min(1, v)), ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
  /* Where a thing lies, beside the point where he stands to reach it. */
  const LIES = { metier: [-5.7, 0.25, 0.3], cypres: [-7.35, 0.25, 6.45], olivier: [-3.6, 0.25, -1.1], lauriers: [3.0, 0.25, 6.6], trepied: [5.85, 1.05, 4.75], jarres: [11.1, 1.05, 5.0], omphalos: [-0.1, 1.85, -6.1], autel: [4.55, 1.85, -5.85], salle: [7.6, 2.1, -8.2], verger: [2.1, 1.85, -10.4] };
  const HOMES = { tisser: [-10.75, 0.42, 4.75], reflet: [-10.75, 0.42, 5.5], meduse: [-10.75, 0.5, 6.25] };
  const MODEL = { tisser: 'frange', reflet: 'peau', meduse: 'tete', sandale: 'sandale', fromage: 'fromage' };
  const SKY = [0.6, 9.6, -14.6], WIFE = [10.9, 9.0, -17.0], WAY = [[20, 6.5, -25.5], [12.5, 8.4, -24.5], WIFE], SIZE = 2.7, BIG = 1.9;   // where the head of Zeus is, where Hera comes, both in the gorge between the two cliffs, by which way: from behind the one on the right, and how big ; how much taller the trainee is here than in the lessons: his gestures must be read from afar
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ICON = {
    lance: line('M12 9v13M8 22h8M12 2l3 5-3 3-3-3z'), ask: line('M8.500 9a3.500 3.500 0 1 1 5 3.200c-1 .5-1.500 1.200-1.500 2.300M12 18v.3', 2.6), none: line('M6 12h12', 2.6), home: line('M3 10l9-6 9 6M5 10v9M10 10v9M14 10v9M19 10v9M3 20h18'), eye: line('M2 12c5-8 15-8 20 0-5 8-15 8-20 0z') + '<circle cx="12" cy="12" r="3.200" fill="currentColor"/>',
    tisser: line('M4 5h16M6 5c0 5-3 5-1 10M10 5c0 6 3 6 1 13M14 5c0 6-3 6-1 13M18 5c0 5 3 5 1 10'), reflet: line('M5 8h14v9H5zM8 8c-3-1-3 9 0 9M12 5c-3-3-5 0-3 3M12 5c3-3 5 0 3 3'), meduse: line('M12 8a5 5 0 1 0 .1 0zM8 10C4 10 5 6 3 5M10 8c-2-2 0-4-2-6M14 8c2-2 0-4 2-6M16 10c4 0 3-4 5-5M11 16v2.500M13 16v2.500'),
  };

  /* --- Words. Athena speaks to the player, and whispers to the trainee: « tu ». --- */
  const PIECE = { tisser: () => tr('la frange de serpents'), reflet: () => tr('la peau de la chèvre Amalthée'), meduse: () => tr('la tête de Méduse') };
  const PLACE = { metier: () => tr('Derrière le métier à tisser'), cypres: () => tr('Au pied du cyprès'), olivier: () => tr('Sous l\'olivier'), lauriers: () => tr('Dans les lauriers-roses'), trepied: () => tr('Derrière le trépied'), jarres: () => tr('Parmi les jarres'), omphalos: () => tr('Derrière l\'omphalos'), autel: () => tr('Derrière l\'autel'), salle: () => tr('Dans la salle aux colonnes'), verger: () => tr('Au fond de la terrasse'), athena: () => tr('Le temple d\'Athéna') };
  const pick = (l, n) => l[n % l.length]();
  const THROWN = [() => tr('« T\'étais pas obligé de le lancer aussi loin… »'), () => tr('« Fais attention ! C\'est la tête de quelqu\'un, tout de même. »'), () => tr('« Ce bouclier a survécu aux Géants. Il survivra peut-être à toi. »'), () => tr('« Joli lancer. Mauvaise direction. »'), () => tr('« La prochaine fois, pose-le. Poser. Tu connais ? »')];
  const LOUD = [() => tr('« Fais attention ! »'), ...THROWN.filter((_, i) => i !== 1)];
  const LANDED = [() => tr('« Pile dedans ! Toi aussi, ça t\'étonne ? »'), () => tr('« Joli lancer. Personne n\'a rien vu. »'), () => tr('« Voilà. On dirait presque que c\'était voulu. »')];
  const MISSED = [() => tr('« Tu visais vraiment là ? »'), () => tr('« Fais attention ! »'), () => tr('« Joli lancer. Mauvaise direction. »'), () => tr('« L\'autre côté. L\'AUTRE côté. »'), () => tr('« Bon. Au moins, il est caché. »')];
  const EMPTY = [() => tr('« Rien ici. Et baisse ton derrière, on le voit de l\'Olympe. »'), () => tr('« Rien. Un lézard, à la rigueur. »'), () => tr('« Vide. Je savais pourtant que je l\'avais cachée quelque part… »')];
  const AGAIN = [() => tr('« Tu l\'as ! File vers mon temple. »'), () => tr('« Et cette fois, jusqu\'au bout. »'), () => tr('« Rebonjour, toi. Allez, on y retourne. »')];
  const GO = { sieste: () => tr('« Il dort ! Sur la pointe des pieds, vite ! »'), hera: () => tr('« Ma belle-mère l\'appelle. Ça peut durer. File ! »'), aigle: () => tr('« Il joue avec son aigle. Tu as peu de temps ! »'), feinte: () => tr('« C\'est bon… Non, attends, il n\'a pas fini ! »') };
  function says(L) {
    const w = L.word, n = w ? w.n : 0; if (!w) return tr('« Marche droit, il te regarde. Dès qu\'il tourne la tête, tu files. »');
    switch (w.k) {
      case 'go': return GO[w.why](); case 'warn': return w.hold ? tr('« Il remue ! Jette ça, et fais semblant de garder ! »') : w.round ? tr('« Il remue ! Continue, marche droit. »') : tr('« Il remue ! Fais semblant de garder ! »');
      case 'thrown': return w.piece !== 'meduse' ? pick(LOUD, n) : pick(THROWN, n); case 'landed': return pick(LANDED, n); case 'missed': return pick(MISSED, n); case 'armed': return tr('« Et ça, dans tes bras ? Jette-le d\'abord ! »');
      case 'caught': return tr('« En flagrant délit, l\'Égide dans les bras… Tu fumes. Rien de cassé ? »'); case 'bolt': return tr('« Trois fois qu\'il te trouve louche… Tu fumes. Rien de cassé ? »');
      case 'feet': return w.again >= K().eyes - 1 ? tr('« Fais attention ! Encore une fois, et c\'est perdu. »') : tr('« Il t\'a vu ! C\'est une ronde, pas un ballet. »'); case 'air': return tr('« Il l\'a vu passer, juste sous son nez… Tu fumes. Rien de cassé ? »');
      case 'found': return w.again ? pick(AGAIN, n) : w.piece === 'tisser' ? tr('« La frange de serpents ! Tiens-la par le haut. Ils mordent. »') : w.piece === 'reflet' ? tr('« La peau de la chèvre Amalthée ! Elle a nourri mon père. Évite de le lui rappeler. »') : tr('« La tête de Méduse ! Surtout, ne lui ouvre pas les yeux. »');
      case 'sandale': return tr('« Une sandale. Hermès la cherche depuis des siècles. Laisse. »'); case 'fromage': return tr('« Un fromage de chèvre. Déjà entamé. Repose ça. »'); case 'empty': return pick(EMPTY, n); case 'above': return tr('« Il est encore en l\'air. Regarde plus haut. »');
      case 'full': return tr('« Il y a déjà quelque chose ici. Trouve une autre cachette. »'); case 'nothing': return tr('« Et tes mains vides, tu me les offres ? »');
      default: return L.got.length >= K().pieces.length ? tr('« Les trois ! Tu ferais presque un bon garde. »') : tr('« Bien joué. Je le range. Au suivant ! »');
    }
  }
  /* Why the round is lost: said to the player. */
  const LOST = { piece: () => tr('Mon père a vu un morceau de l\'Égide dans ses bras.'), air: () => tr('Mon père a vu passer un morceau de l\'Égide. Il faut lancer plus tôt.'), feet: () => tr('Trois fois sur la pointe des pieds : mon père n\'y croit plus.') };
  /* What the player can do now: [icon, words]. */
  function now(L) {
    const warn = L.god === 'warn', piece = K().hides.some((h) => L.seen[h] && K().pieces.indexOf(L.items[h]) >= 0); if (L.lost) return ['eye', tr('Zeus a tout vu.')];
    if (L.god === 'look') return ['eye', tr('Zeus regarde. Ne touchez à rien avant qu\'il se détourne.')];
    if (warn) return L.hold ? ['lancer', tr('Zeus va regarder ! Touchez une cachette, sous une flèche, pour y lancer le morceau.')] : L.body === 'fetch' ? ['lance', tr('Zeus va regarder ! Le stagiaire court reprendre sa lance.')] : L.body !== 'round' ? ['lance', tr('Zeus va regarder ! Touchez la lance, sous la flèche : le stagiaire la reprend et fait semblant de monter la garde.')] : ['eye', tr('Zeus va regarder. Le stagiaire fait semblant de monter la garde, tout va bien.')];
    if (L.hold) return L.goal === 'athena' ? ['home', tr('Le stagiaire rapporte le morceau. Surveillez Zeus.')] : ['home', tr('Touchez le temple d\'Athéna, sous la flèche, pour y rapporter le morceau.')];
    if (L.body === 'search') return ['ask', tr('Le stagiaire fouille. Surveillez Zeus.')]; if (L.goal) return ['eye', tr('Le stagiaire y va. Surveillez Zeus.')];
    return piece ? ['ask', tr('Zeus est occupé. Touchez le morceau pour aller le reprendre.')] : ['ask', tr('Zeus est occupé. Touchez un « ? » pour y fouiller.')];
  }
  /* What is heard from the clouds. */
  /* Hera scolds, he denies: Io the heifer, Leda and the swan. */
  const ROW = [[() => tr('Zeus ! Cette génisse, on en parle ?'), () => tr('Quelle génisse ?')], [() => tr('Où étais-tu, hier soir ?'), () => tr('Oui, ma chère…')], [() => tr('Et ce cygne, c\'était qui ?'), () => tr('Un cygne ? Quel cygne ?')]];
  const row = (L) => { const n = Math.floor(L.since / 2.3); return { her: n % 2 === 0, text: ROW[(L.calls + (n >> 1)) % ROW.length][n % 2] }; };
  const HEARD = { sieste: () => tr('Rrrr… pfff…'), aigle: () => tr('Oh, mon bel aigle !'), feinte: () => tr('Bon. Où en étais-je…'), warn: () => tr('Hm ?'), look: [() => tr('Rien à signaler, stagiaire ?'), () => tr('Ça, c\'est une ronde.'), () => tr('Plus haut, la jambe !')], doubt: { reflet: () => tr('J\'ai vu voler une chèvre ?'), tisser: () => tr('J\'ai vu voler des serpents ?'), meduse: () => tr('Une tête vient de passer, non ?') }, feet: () => tr('Pourquoi sur la pointe des pieds ?'), piece: () => tr('QU\'EST-CE QUE TU TIENS LÀ ?'), angry: () => tr('STAGIAIRE !') };
  function cloudSays(L) { return L.god === 'look' ? (L.body === 'stun' ? (L.lost === 'piece' ? HEARD.piece() : L.lost === 'air' ? HEARD.doubt[L.flew]() : HEARD.angry()) : L.caught === 'feet' ? HEARD.feet() : pick(HEARD.look, Math.floor(L.t / 20))) : L.god === 'warn' ? HEARD.warn() : L.why === 'hera' ? row(L).text() : HEARD[L.why] ? HEARD[L.why]() : ''; }

  /* --- The page --- */
  /* What each place shows: '' for not looked at yet. */
  const known = (L, h) => (!L.seen[h] ? '' : L.items[h] && K().pieces.indexOf(L.items[h]) >= 0 ? L.items[h] : 'none');
  const places = () => K().hides.concat('athena');
  /* Where an arrow points, and whether the hiding places are targets now. Before the round, all of it is shown at once. */
  const target = (L, h) => h !== 'athena' && L.god === 'warn' && !!L.hold && known(L, h) in { '': 1, none: 1 } && !(L.toss && L.toss.to === h);
  function pointed(L, h) {
    if (!L) return true; if (L.lost || L.god === 'look') return false; if (L.god === 'warn') return target(L, h); if (L.goal || L.toss || L.body === 'search') return false;
    if (L.hold) return h === 'athena'; if (h === 'athena') return false; const k = known(L, h); return PIECE[k] ? true : !k && !Object.keys(L.seen).length;
  }
  const LABEL = (id) => (id === 'lance' ? post().clone().setY(post().y + long() / 2) : id === 'athena' ? V3(-9.7, 1.1, 5.0) : V3(LIES[id][0], LIES[id][1] + 1.0, LIES[id][2]));

  /* --- The scene --- */
  const way = new THREE.CatmullRomCurve3(WAY.map((p) => V3(...p))), smooth = ease;
  let zeus = null, hera = null, things = {}, eagle = null, beam = null, pool = null, on = false, jars = null, S = null, zap = 0, smoke = [];
  const N = { yaw: 0, pitch: 0, roll: 0, up: 0, gx: 0, gy: 0 };
  function build(scene, put, lib, plants, bird, he, she, finds) {
    S = scene; const Z = Gods3D.zeus(he), at = Z.g; at.position.set(...SKY); at.scale.setScalar(SIZE); S.add(at); zeus = { at: at, head: Z.head, show: Z.show, pose: Z.pose, clouds: [], mood: 'dort', sorry: 0 };
    [['cloud', 0.1, -3.05, 1.15, 0.30, 0], ['cloud2', -0.9, -3.15, 1.0, 0.24, 5], ['cloud2', -2.4, -2.3, -0.5, 0.36, 1], ['cloud', 2.5, -2.4, -0.4, 0.38, 2], ['cloud2', -4.1, -1.9, 0.5, 0.36, 3], ['cloud', 5.4, -2.3, 0.3, 0.40, 4]].forEach(([n, x, y, z, s, r]) => { const g = new THREE.Group(); g.add(Temple3D.take(plants, n)); g.position.set(x, y, z); g.scale.setScalar(s / SIZE); g.rotation.y = r; g.traverse((o) => { if (o.isMesh) { o.material = sculptPaint({ color: '#dfe6f2', emissive: '#5a6a8a', emissiveIntensity: 0.12 }); o.castShadow = o.receiveShadow = false; } }); at.add(g); zeus.clouds.push({ g: g, x: x, y: y }); });
    { hera = Gods3D.hera(she); hera.near = 0; hera.mood = 'base'; const g = hera.g; g.position.set(...WIFE); g.scale.setScalar(SIZE * 0.92); S.add(g);
      const c = new THREE.Group(); c.add(Temple3D.take(plants, 'cloud')); c.position.set(0, -2.7, 0.5); c.scale.setScalar(0.42 / SIZE); c.traverse((o) => { if (o.isMesh) { o.material = sculptPaint({ color: '#dfe6f2', emissive: '#5a6a8a', emissiveIntensity: 0.12 }); o.castShadow = o.receiveShadow = false; } }); g.add(c); }
    for (const id in MODEL) { const g = new THREE.Group(), m = Temple3D.take(finds.scene.getObjectByName(MODEL[id]) ? finds : lib, MODEL[id]); g.add(m); m.scale.setScalar(1.75); S.add(g); things[id] = g; } jars = put(lib, 'jarres', 11.35, 0.8, 5.05, { r: 0.4 });
    eagle = { g: new THREE.Group(), fly: null }; { const b = THREE.SkeletonUtils.clone(bird.scene), q = new THREE.Box3().setFromObject(b), s = 1.25 / Math.max(0.1, q.max.y - q.min.y); b.scale.multiplyScalar(s); b.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.material = m.material.clone(); m.material.side = THREE.DoubleSide; if (m.material.map) m.material.map.encoding = THREE.LinearEncoding; } }); eagle.g.add(b); eagle.mix = new THREE.AnimationMixer(b); eagle.mix.clipAction(bird.animations.find((a) => a.name === 'Walk') || bird.animations[0]).play(); S.add(eagle.g); }
    // his look: a pool of light on the ground, and what leads to it
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,240,180,.9)'); r.addColorStop(0.75, 'rgba(255,225,130,.55)'); r.addColorStop(0.92, 'rgba(255,215,110,.25)'); r.addColorStop(1, 'rgba(255,215,110,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128);
    const mat = (o) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }, o)); pool = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), mat({ map: new THREE.CanvasTexture(cv) })); pool.rotation.x = -PI / 2; S.add(pool);
    const g = new THREE.CylinderGeometry(0.25, 2.3, 1, 32, 14, true); g.translate(0, -0.5, 0); g.rotateX(-PI / 2);   // nothing near his face, then clearer and clearer down to the ground
    { const P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const k = 0.9 * ease((P.getZ(i) - 0.30) / 0.6); C.push(k, k, k); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); } beam = new THREE.Mesh(g, mat({ color: '#ffe9a0', side: THREE.DoubleSide, vertexColors: true })); S.add(beam);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshLambertMaterial({ color: '#4a4542', transparent: true })); m.visible = false; S.add(m); smoke.push(m); }
    dots = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe08a', fog: false })); m.visible = false; S.add(m); return m; });
    zap = 0; pool.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fff6cf', side: THREE.DoubleSide, fog: false })); pool.bolt.frustumCulled = false; S.add(pool.bolt);
  }
  /* The god. L: the state of the round, or null when nobody plays: then he sleeps. */
  function god(L, me, dt, t) {
    const G = L ? L.god : 'away', why = L ? L.why : 'sieste', w = { yaw: 0, pitch: 0.36, roll: 0, up: 0, gx: 0, gy: 0 }, warn = L && G === 'warn', done = warn ? 1 - L.left / (why === 'feinte' ? K().feint.warn : K().warn) : 0, snore = (sin(t * 1.9) + 1) / 2; let mood = 'ahuri', chat = 0, peek = 0;
    eagle.want = 0; if (L) { if (L.why !== god.why || G !== 'away' && god.why) { god.why = G === 'away' ? L.why : ''; if (god.why === 'hera') L.calls = (L.calls || 0) + 1; if (god.why === 'aigle') god.fun = god.fun === undefined ? false : Math.random() < 0.65 ? !god.fun : god.fun; L.since = 0; } else if (G === 'away') L.since += dt; } const toHer = Math.atan2(WIFE[0] - SKY[0], WIFE[2] - SKY[2]), talk = L && G === 'away' && why === 'hera' ? row(L) : null;
    if (L && L.stun > 0) zeus.sorry = 2.4; else zeus.sorry = Math.max(0, zeus.sorry - dt);   // his anger never lasts: then he is a little ashamed of it
    if (G === 'look') { const q = zeus.at.position, d = Math.hypot(me.x - q.x, me.z - q.z), a = Math.atan2(me.x - q.x, me.z - q.z), angry = L.stun > 0; Object.assign(w, { yaw: a * 0.75, pitch: Math.atan2(q.y - me.y, d) * 0.40, gx: a * 23, gy: -15, up: angry ? 0.05 : 0.02 }); mood = angry ? 'colere' : zeus.sorry ? 'gene' : L.eyes ? 'soupcon' : 'ahuri'; if (angry) { w.roll = 0.012 * sin(t * 50); chat = 0.12 * sin(t * 24); } }
    else if (why === 'sieste') { mood = 'dort'; Object.assign(w, { pitch: 0.36 + 0.06 * snore, roll: 0.24, up: -0.05 + 0.03 * snore }); chat = 0.45 * snore; if (warn) { mood = 'guette'; Object.assign(w, { pitch: 0.34 - 0.06 * done, roll: 0.24 - 0.10 * done, up: -0.03, gx: Math.atan2(me.x - SKY[0], me.z - SKY[2]) * 23 + 5 * sin(t * 2.2), gy: -8 }); chat = 0; peek = ease(Math.min(1, done * 1.8)); } }   // he still pretends to sleep, and watches the trainee with one eye
    else if (why === 'hera') { const he = talk && !talk.her; mood = 'gene'; Object.assign(w, { yaw: toHer * 0.52, pitch: 0.02 + (he ? 0.08 * sin(t * 6) : 0.03 * sin(t * 1.5)), roll: he ? 0.07 * sin(t * 3) : 0.10, gx: 26 }); chat = he ? 0.45 + 0.35 * sin(t * 13) : 0; if (warn) { Object.assign(w, { yaw: toHer * 0.52 * (1 - ease(done)), pitch: 0.02 + 0.2 * done, roll: 0 }); mood = done > 0.5 ? 'ahuri' : 'gene'; } }
    else if (why === 'aigle') { const a = Math.atan2(eagle.g.position.x - SKY[0], eagle.g.position.z - SKY[2]), up = SKY[1] - eagle.g.position.y; eagle.want = warn ? 0 : 1; mood = warn ? 'ahuri' : god.fun ? 'rire' : 'distrait'; Object.assign(w, { yaw: Math.max(-1.1, Math.min(1.1, a * 0.7)), pitch: Math.max(-0.4, Math.min(0.3, up * 0.08)), gx: Math.max(-24, Math.min(24, a * 20)), gy: Math.max(-16, Math.min(16, -up * 5)), up: 0.03 }); chat = warn ? 0 : god.fun ? 0.25 * Math.abs(sin(t * 11)) : 0.08 * sin(t * 1.7);   // each time his eagle comes, he gapes at it or he laughs
      if (warn) Object.assign(w, { yaw: 0.5 * (1 - done), pitch: -0.3 + 0.5 * done }); }
    else { Object.assign(w, { yaw: -0.25, pitch: -0.30, roll: 0.10, gx: 11, gy: 22 }); if (warn) Object.assign(w, { yaw: -0.25 * (1 - done), pitch: -0.30 + 0.5 * ease(done), gy: 22 * (1 - done) }); }   // he looks for his words in the sky
    const k = 1 - Math.exp(-dt * (G === 'look' ? 11 : 5)); for (const n in N) N[n] += (w[n] - N[n]) * k; zeus.mood = mood;
    zeus.pose(N.pitch, N.yaw, N.roll, N.up + 0.015 * sin(t * 0.9));
    const hop = mood === 'ahuri' && t % 4.4 < 1.1 ? Math.abs(sin(t % 4.4 / 1.1 * PI * 2)) * 0.45 : 0, first = t % 4.4 < 0.55;   // now and then his brows jump, one after the other
    zeus.show(mood, dt, { talk: chat, look: [N.gx, N.gy], brow: [first ? hop : 0, first ? 0 : hop], blink: mood !== 'colere' && mood !== 'rire' && t % 3.7 < 0.12, peek: peek });
    zeus.clouds.forEach((c, i) => { c.g.position.x = c.x + 0.10 * sin(t * 0.25 + i * 2); c.g.position.y = c.y + 0.05 * sin(t * 0.4 + i); });
    eagle.near = (eagle.near || 0) + (eagle.want - (eagle.near || 0)) * Math.min(1, dt * 1.6); eagle.g.visible = eagle.near > 0.02; if (eagle.g.visible) { const a = t * 1.5, r = 5.2, far = 1 - eagle.near; eagle.g.position.set(SKY[0] + sin(a) * r - far * 26, SKY[1] - 1.6 + 1.1 * sin(t * 1.1) + far * 7, SKY[2] + 5.6 + cos(a) * 1.7); eagle.g.rotation.y = Math.atan2(cos(a) * r, -sin(a) * 1.7); eagle.g.rotation.z = 0.3; eagle.mix.update(dt * 1.3); }
    // his wife, who comes round the cliff behind him, and goes back the same way
    const come = talk ? 1 : 0; hera.near = clamp01(hera.near + (come ? dt / 1.1 : -dt / 1.3)); hera.g.visible = hera.near > 0; if (hera.g.visible) { const she = talk && talk.her, k = ease(hera.near), wag = she ? 1 : 0.12; way.getPoint(k, hera.g.position); hera.g.position.y += 0.12 * sin(t * 1.3); hera.g.rotation.y = (toHer - PI) * 0.62 * smooth(k) + (1 - k) * (come ? -0.9 : 1.0); hera.g.rotation.z = 0.10 * sin(k * PI);
      if (come) hera.last = L.calls; hera.mood = she ? 'gronde' : come ? 'blasee' : hera.last % 2 ? 'ciel' : 'fond';   // she goes away with her eyes to the sky, or melting in spite of herself
      hera.head(0.05 + 0.05 * wag * sin(t * 7), -0.22 + 0.05 * sin(t * 2), 0.06 * wag * sin(t * 3.4)); hera.wag(0.42 * wag * sin(t * 9), 0.10 * wag); hera.show(hera.mood, dt, { talk: she ? 0.5 * Math.abs(sin(t * 11)) : 0, blink: t % 4.1 < 0.12 }); }
    // his look
    const lit = G === 'look' ? 1 : 0; pool.glow = (pool.glow || 0) + (lit - (pool.glow || 0)) * Math.min(1, dt * 9); pool.visible = beam.visible = pool.glow > 0.02; pool.material.opacity = 0.5 * pool.glow; beam.material.opacity = 0.13 * pool.glow; pool.position.set(me.x, me.y + 0.06, me.z);
    const from = zeus.head.localToWorld(V3(0, 0.2, 0.95)); beam.position.copy(from); beam.lookAt(me.x, me.y, me.z); beam.scale.set(1, 1, from.distanceTo(me));
  }
  /* The things: hidden, seen, carried, thrown, home. have: the pieces kept in the temple. */
  const tmp = V3();
  function goods(L, trainee, have, t) {
    for (const id in things) {
      const g = things[id]; let shown = false; g.rotation.set(0, 0, 0); g.scale.setScalar(1);
      if (have.indexOf(id) >= 0) { shown = true; g.position.set(...HOMES[id]); g.rotation.y = 0.5; }
      else if (L) {
        const h = Object.keys(L.items).find((k) => L.items[k] === id), body = trainee.body, W = trainee.g.children[0];
        if (L.hold === id || L.toss && L.toss.item === id && L.toss.t < WIND) { shown = true; Trainee3D.hands(body, tmp); W.localToWorld(tmp); g.position.copy(tmp); shot.copy(tmp); g.rotation.y = trainee.g.rotation.y; g.position.x += sin(trainee.g.rotation.y) * 0.22; g.position.z += cos(trainee.g.rotation.y) * 0.22; g.position.y += 0.08; g.scale.setScalar(0.95); }
        else if (L.toss && L.toss.item === id) { shown = true; const T = L.toss, k = clamp01((T.t - WIND) / (K().toss - WIND)), b = LIES[T.to]; fly(shot, b, k, T.far ? 5 : 0, g.position); g.rotation.set(k * (T.far ? 14 : 8), 0, k * 3); }
        else if (h && L.seen[h] && K().pieces.indexOf(id) >= 0) { shown = true; const b = LIES[h]; g.position.set(b[0], b[1] + 0.15 + 0.05 * sin(t * 2.4), b[2]); g.rotation.y = 0.4 * sin(t * 0.8); }
      }
      g.visible = shown;
    }
    if (L && L.word && L.word.n !== goods.n) { goods.n = L.word.n; if (L.word.k === 'sandale' || L.word.k === 'fromage') { goods.junk = L.word.k; goods.left = 1.6; } }
    if (goods.left > 0 && L) { goods.left -= 1 / 60; const g = things[goods.junk]; g.visible = true; Trainee3D.hands(trainee.body, tmp); trainee.g.children[0].localToWorld(tmp); g.position.copy(tmp); g.position.y += 0.2; g.rotation.y = trainee.g.rotation.y; }
  }
  const WIND = 0.26, shot = V3();   // s before the piece leaves his hands, and from where
  /* On its way from his hands to a place, k from 0 to 1. */
  function fly(a, b, k, high, out) { const h = high || Math.min(3.2, 0.9 + 0.17 * Math.hypot(b[0] - a.x, b[2] - a.z)); return out.set(a.x + (b[0] - a.x) * k, a.y + (b[1] - a.y) * k + h * 4 * k * (1 - k), a.z + (b[2] - a.z) * k); }
  /* What the player aims at: a dotted line, which trembles all the more as he may miss. */
  let aimed = '', dots = [];
  function aim(id) { aimed = id || ''; }
  function aiming(L, me, t) {
    const show = !!(L && aimed && L.hold); if (show) { Trainee3D.hands(me.body, tmp); me.g.children[0].localToWorld(tmp); }
    const odds = show ? LESSON_RULES.ronde.odds(L, K(), aimed) : 0, n = dots.length; dots.forEach((m, i) => { m.visible = show; if (!show) return; const k = ((i + (t * 1.4) % 1) / n), w = odds * 1.5 * k; fly(tmp, LIES[aimed], k, 0, m.position); m.position.x += w * sin(t * 5 + k * 5); m.position.y += w * 0.5 * sin(t * 6.3 + k * 4); m.scale.setScalar(0.7 + 0.5 * k); });
  }

  /* His spear. On his round he bears it ; as soon as he leaves, he throws it at his post, and it stands there until he comes back. Touched, or called for by a Zeus about to look, it glows and trembles. */
  let lance = null, near = false; const at0 = V3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), LAND = 0.34;
  const post = () => tmpPost.set(...K().map.poste), tmpPost = V3(), long = () => (lance ? lance.size * lance.g.scale.x : 2.6), planted = (L) => ['idle', 'sneak', 'search'].indexOf(L.body) >= 0;
  function spear(L, me, dt, t) {
    if (!lance) { lance = Trainee3D.spear(me.g, me.body); lance.g.visible = false; S.add(lance.g); const m = lance.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: pool.material.map, color: '#ffd76a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; S.add(m); } const O = lance, g = O.g, out = L.body !== 'round';
    if (!out) { O.t = -1; g.visible = O.glint.visible = false; g.children.forEach((m) => m.scale.set(1, 1, 1)); O.bone.scale.setScalar(1); O.bone.getWorldPosition(at0); O.bone.getWorldQuaternion(q0); O.bone.getWorldScale(g.scale); at0.addScaledVector(tmp.copy(Trainee3D.SPEAR).applyQuaternion(q0), O.lo * g.scale.x); q0.multiply(O.unup); return; }
    O.bone.scale.setScalar(1e-4); O.t = O.t < 0 ? 0 : O.t + dt; g.visible = true; const k = clamp01(O.t / LAND), s = O.t - LAND, call = L.god === 'warn' && !L.hold && planted(L), shake = (s > 0 ? 0.20 * Math.exp(-4.5 * s) * sin(s * 30) : 0) + (call ? 0.045 * sin(t * 44) : 0);
    q1.setFromEuler(e1.set(0.05, 0, -0.09 + shake)); g.quaternion.copy(q0).slerp(q1, k); g.position.copy(at0).lerp(post(), k); g.position.y += 1.5 * 4 * k * (1 - k) - 0.10 * k;
    const glow = near && planted(L) && L.god !== 'look' ? 0.9 : call ? 0.65 + 0.35 * sin(t * 9) : 0, wide = 1 + 1.1 * k; for (const m of g.children) { m.scale.set(wide, 1, wide); if (m.material.emissive) { m.material.emissive.set('#ffb52e'); m.material.emissiveIntensity = glow; } }   // a little thicker in the ground: it must be seen from afar
    O.glint.visible = glow > 0; O.glint.position.set(0, O.size * 0.96, 0).applyMatrix4(g.updateMatrixWorld(true) || g.matrixWorld); O.glint.scale.setScalar(1.1 + 0.9 * glow); O.glint.material.opacity = Math.min(1, glow);
  }
  /* The trainee: where the rules say, and what his body does. me: { g, body, p } */
  let pace = 0, gest = null, before = '';
  function trainee(L, me, dt, t) {
    const k = K(), g = me.g.position, p = LESSON_RULES.ronde.spot(L, k), step = Math.hypot(p[0] - g.x, p[2] - g.z), way = [p[0] - g.x, p[2] - g.z]; g.set(...p); let name = 'stand', yaw = null, look = false;
    if (gest) { gest.t += dt; if (gest.t > gest.all) gest = null; }
    if (L.toss && L.toss !== before) { gest = { name: 'toss', t: 0, all: 0.75, to: L.toss.aim || L.toss.to }; } else if (L.word && L.word.k === 'warn' && me.word !== L.word.n && L.body !== 'round') gest = null;
    if (L.word && me.word !== L.word.n) { me.word = L.word.n; if (L.word.k === 'home') gest = { name: 'cheer', t: 0, all: 1.3 }; else if (L.word.k === 'found') gest = { name: 'hold', t: 0, all: 0.4 }; else if (L.word.k === 'sandale' || L.word.k === 'fromage') gest = { name: 'hold', t: 0, all: 1.6 }; } before = L.toss; if (gest && L.body === 'round' && !L.toss && (L.god === 'look' || L.halt <= 0 || gest.name === 'toss')) gest = null;   // he stops playing about when Zeus looks
    if (gest && L.body !== 'sneak' && (L.body !== 'fetch' || step < 1e-4)) { name = gest.name; if (gest.to) { const b = LIES[gest.to]; yaw = Math.atan2(b[0] - g.x, b[2] - g.z); } }
    else { gest = null; if (step > 1e-4) yaw = Math.atan2(way[0], way[1]);
      if (L.body === 'stun') name = 'stun'; else if (L.body === 'scare') name = 'scare'; else if (L.body === 'idle') name = L.hold ? 'hold' : 'stand'; else if (L.body === 'search') { name = 'search'; const b = LIES[L.near]; if (b) yaw = Math.atan2(b[0] - g.x, b[2] - g.z); } else if (L.body === 'sneak') { name = L.hold ? 'carry' : 'sneak'; pace += step / (Trainee3D.STEP[name] * 0.56 * BIG); } else if (L.body === 'fetch') { name = 'dash'; pace += Math.min(step / 2.6, dt * 4.5); } else { name = L.hold ? 'carry' : 'march'; pace += L.halt > 0 ? dt * 0.9 : step / (Trainee3D.STEP[name] * 0.56 * BIG); look = true; if (L.beat && !L.toss) { const b = L.beat[L.beat[2]]; yaw = Math.atan2(b[0] - g.x, b[1] - g.z); } } if (aimed && L.hold && L.body !== 'sneak') { const b = LIES[aimed]; yaw = Math.atan2(b[0] - g.x, b[2] - g.z); } }
    if (yaw !== null) { let a = (yaw - me.g.rotation.y) % (2 * PI); if (a > PI) a -= 2 * PI; if (a < -PI) a += 2 * PI; me.g.rotation.y += a * Math.min(1, dt * (look ? 8 : 14)); }
    Trainee3D.pose(me.body, name, dt, { p: pace, k: gest ? gest.t / gest.all : L.body === 'scare' ? 1 - L.stun / k.scare : 0 }); me.g.updateMatrixWorld(true); spear(L, me, dt, t);
    // struck: a small bolt, then smoke
    if (L.body === 'stun' && !zap) { zap = 1; const a = zeus.at.localToWorld(V3(1.89, -1.60, 2.3)), V = [], I = [], n = 9; for (let i = 0; i <= n; i++) { const f = i / n, j = i && i < n ? 0.5 : 0, x = a.x + (g.x - a.x) * f + (Math.random() - 0.5) * j * 2, y = a.y + (g.y + 1.5 - a.y) * f, z = a.z + (g.z - a.z) * f, w = 0.13 * (1 - f * 0.7); V.push(x - w, y, z, x + w, y, z); if (i) { const o = i * 2; I.push(o - 2, o - 1, o, o - 1, o + 1, o); } } pool.bolt.geometry.dispose(); pool.bolt.geometry = new THREE.BufferGeometry(); pool.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); pool.bolt.geometry.setIndex(I); }
    pool.bolt.visible = L.body === 'stun' && L.stun > k.stun - 0.25; if (L.body !== 'stun') zap = 0; const burnt = L.body === 'stun' ? Math.min(1, L.stun / k.stun * 2) : 0; for (const [m, c] of me.cloth) m.color.copy(c).multiplyScalar(1 - 0.72 * burnt);
    smoke.forEach((m, i) => { m.visible = L.body === 'stun'; if (!m.visible) return; const f = (t * 0.7 + i / 6) % 1; m.position.set(g.x + 0.12 * sin(i * 2.4 + t), g.y + 1.7 + f * 1.8, g.z + 0.12 * cos(i * 2.4)); m.scale.setScalar(0.5 + f); m.material.opacity = 0.7 * (1 - f); });
  }
  function reset() { aim(''); pace = 0; gest = null; before = null; zap = 0; goods.left = 0; goods.n = 0; near = false; if (lance) { lance.t = -1; lance.g.visible = lance.glint.visible = false; lance.bone.scale.setScalar(1); } for (const m of smoke) m.visible = false; if (pool) pool.bolt.visible = false; }
  /* Every image. on: the round is on screen ; L: its state ; have: pieces kept by Athena. */
  function draw(shown, L, me, have, dt, t) {
    on = shown; zeus.at.visible = shown; aiming(shown ? L : null, me, t); eagle.g.visible = false; if (!shown) { hera.near = 0; hera.g.visible = false; god.why = ''; pool.visible = beam.visible = pool.bolt.visible = false; pool.glow = 0; for (const m of smoke) m.visible = false; goods(null, me, have, t); return; }
    god(L, me.g.position, dt, t); goods(L, me, have, t);
  }
  /* Where what is heard comes from, and on which side of it to write: 1 for the right, -1 for the left, 0 for under. */
  function mouth(L) { if (L && L.god === 'away' && L.why === 'hera') return row(L).her ? { at: V3(WIFE[0], WIFE[1] - 4.7, WIFE[2] + 2), side: 0 } : { at: zeus.at.localToWorld(V3(-1.15, -0.1, 0.4)), side: -1 }; return { at: zeus.at.localToWorld(V3(1.12, -0.15, 0.6)), side: 1 }; }
  /* The light of the day: 1 when he watches. */
  const watch = () => (on ? pool.glow || 0 : 0);
  return { build: build, draw: draw, trainee: trainee, reset: reset, watch: watch, aim: aim, over: (v) => { near = v; }, planted: planted, post: post, long: long, says: says, now: now, cloudSays: cloudSays, known: known, places: places, target: target, pointed: pointed, label: LABEL, mouth: mouth, BIG: BIG, PIECE: PIECE, PLACE: PLACE, LOST: LOST, ICON: ICON, state: () => ({ gest: gest, N: N, mood: zeus && zeus.mood }) };
})();
