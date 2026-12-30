/* =====================================================================
 * Myths Fight 3D — gleipnir3d.js
 * The four lessons of Uppsala against Tyr (docs/20 « Le loup de Týr »): the cat, what does not exist, the ribbon, the pledge. Words, buttons, things that move.
 * The place, the page, the camera and the persons belong to js3d/uppsala3d.js, which calls GleipnirLessons(kit) once and asks it for whatever concerns these lessons (`has`).
 * Rules: js/lessons-asgard.js ; numbers: LESSONS ; what they bring: FEATS.liens (js/data.js). Models: assets/models/sources/decor/uppsala.py ; the dog: loup.glb.
 * ===================================================================== */
const GleipnirLessons = function (kit) {
  const { esc, fill, line, V3, cl, touch, pips, walk, spark, between, grip } = kit, IDS = ['chat', 'riens', 'ruban', 'gage'], has = (id) => IDS.includes(id);

  /* --- Words --- */
  const NAME = { chat: () => tr('Le pas du chat'), riens: () => tr('Ce qui n\'existe pas'), ruban: () => tr('Le ruban'), gage: () => tr('Le gage') };
  const INTRO = {
    chat: () => tr('Ils ont fêté son serment toute la nuit. La chatte de la halle, elle, sait quelles planches ne grincent pas. Regardez où elle passe, puis faites passer le Raider par les mêmes.'),
    riens: () => tr('Les nains ont fait Gleipnir avec six choses qui n\'existent pas. Sur trois pots, un seul est vide : c\'est celui-là que je veux. Le nerf d\'ours, je vous le donne. N\'y réfléchissez pas trop.'),
    ruban: () => tr('Quatre fils par carton, et seul celui du haut se voit. Accordez les cartons au modèle du dessus. Un carton qui tourne entraîne son voisin de droite. Puis tassez.'),
    gage: () => tr('Voici Sámr. Il est vieux, il est doux, et il garde un os au fond de la gueule. Glissez vers lui pour avancer la main. Dès qu\'il couche les oreilles, ne bougez plus.'),
  };
  const THING = {
    pas: () => tr('le bruit du pas d\'un chat'), femme: () => tr('la barbe d\'une femme'), montagne: () => tr('les racines d\'une montagne'), poisson: () => tr('le souffle d\'un poisson'), oiseau: () => tr('la salive d\'un oiseau'),
    moule: () => tr('la barbe d\'une moule'), nid: () => tr('le nid d\'un poisson'), phoque: () => tr('les larmes d\'un phoque'), dent: () => tr('la racine d\'une dent'), seiche: () => tr('l\'os d\'une seiche'),
    narval: () => tr('la dent torsadée d\'une baleine'), glace: () => tr('le chant d\'un lac gelé'), cheval: () => tr('la toux d\'un cheval'), bourdon: () => tr('le miel d\'un bourdon'), crabe: () => tr('le sang bleu d\'un crabe'),
  };
  const JAR = {   // what the volva says when a jar is opened
    pas: () => tr('Vide. Vous avez entendu passer la chatte, vous ?'), femme: () => tr('Vide. Je vérifie chaque matin, à mon âge.'), montagne: () => tr('Vide. On a creusé, pourtant.'), poisson: () => tr('Vide, et un peu humide.'), oiseau: () => tr('Vide. L\'hirondelle proteste. Les nains ne l\'ont pas consultée.'),
    moule: () => tr('Celui-ci est plein. La moule a une barbe : les fils qui la tiennent au rocher.'), nid: () => tr('Celui-ci est plein. L\'épinoche bâtit un nid au fond de l\'eau, et le père le garde.'), phoque: () => tr('Celui-ci est plein. Les yeux du phoque coulent sans cesse. Il n\'est pas triste pour autant.'),
    dent: () => tr('Celui-ci est plein. Demandez à quelqu\'un qui s\'en est fait arracher une.'), seiche: () => tr('Celui-ci est plein. On en ramasse sur toutes les plages.'), narval: () => tr('Celui-ci est plein. La corne du narval est une dent, qui pousse à travers sa lèvre.'),
    glace: () => tr('Celui-ci est plein. Quand la glace travaille, un lac chante la nuit entière.'), cheval: () => tr('Celui-ci est plein. Un cheval tousse, surtout les matins de bataille.'), bourdon: () => tr('Celui-ci est plein. Le bourdon fait du miel, très peu, et il le garde pour lui.'), crabe: () => tr('Celui-ci est plein. Ne me demandez pas comment je le sais.'),
  };
  const BRINGS = {
    chat: () => tr('Fenrir n\'entendra plus venir votre porte-serment.'), riens: () => tr('Le ruban de Týr ne prendra plus votre porte-serment : il sait de quoi il est fait.'),
    ruban: () => tr('Votre porte-serment aura le vrai ruban. Celui-là ne casse pas.'), gage: () => tr('Le loup le préviendra plus longtemps, et une morsure ne le fera plus reculer.'),
  };
  /* What is known, then what the game invents. Sources: docs/20. */
  const SHEET = {
    chat: [() => tr('Les chats étaient précieux dans le Nord : on en a retrouvé dans de riches tombes. Dans l\'Edda, deux chats tirent le char de Freyja. Et la völva de la saga d\'Erik porte des gants en peau de chat blanc.'), () => tr('Un guerrier qui marche comme un chat après une matinée. L\'Edda ne dit pas non plus que Fenrir se couche quand il a bien mangé.')],
    riens: [() => tr('La liste est de Snorri : le bruit du pas d\'un chat, la barbe d\'une femme, les racines d\'une montagne, les nerfs d\'un ours, le souffle d\'un poisson, la salive d\'un oiseau. Tout a servi, dit-il, et voilà pourquoi il n\'en reste plus.'), () => tr('Les pots. Et la liste triche : les ours ont des nerfs, les oiseaux de la salive. Snorri s\'amusait. Les dix choses étranges des autres pots, elles, existent toutes.')],
    ruban: [() => tr('On tissait des rubans avec des cartons carrés, percés de quatre trous. Dans la tombe d\'Oseberg, un ouvrage inachevé était encore monté sur ses cinquante-deux cartons.'), () => tr('Un vrai carton n\'entraîne pas son voisin : ici, c\'est l\'énigme qui le veut. Gleipnir, lui, fut fait par des nains, et il était doux comme un ruban de soie.')],
    gage: [() => tr('Fenrir n\'accepta le ruban que si un dieu mettait la main dans sa gueule, en gage. Seul Týr osa. Quand le lien tint bon, tous rirent, sauf Týr, dit Snorri : il y perdit la main.'), () => tr('L\'exercice : on ne prend jamais un os dans la gueule d\'un chien. Sámr porte le nom du chien de Gunnar, dans la saga de Njáll : son dernier cri réveilla son maître.')],
  };
  const FAULT = { bite: () => tr('Il a serré les dents. Il lui en reste trois, par chance. Attendez qu\'il se calme, et ne bougez pas un doigt quand il grogne.') };
  const ICON = {
    chat: line('M5 21v-7c0-4 2-6 7-6s7 2 7 6v7M7 9L6 3l4 4M17 9l1-6-4 4M9.500 12.500v.500M14.500 12.500v.500M11 15.500l1 1 1-1'), riens: line('M8 4h8M9 4c0 3-4 4-4 10 0 4 3 7 7 7s7-3 7-7c0-6-4-7-4-10M9 14h6'), ruban: line('M12 2l9 10-9 10L3 12zM12 6.500v.500M12 17v.500M7.500 12h.500M16 12h.500'), gage: line('M3 6l8 2 10-3-4 6M3 6v4l6 3M3 18l8-2 8 3-3-6M6 9l1 3M10 9.500l1 3M6 16l1-3M10 15l1-3'), main: line('M3 12h11M10 7l5 5-5 5M19 5v14', 2.4), oeil: line('M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 1 0 .1 0z'),
  };
  function answer(L) {
    const at = kit.at(), w = L.word, K = LESSONS[at];
    if (at === 'chat') return L.show ? (w && w.k === 'creak' && L.s < 2.4 ? [tr('Elle a grincé ! Personne ne bouge. Bien, on repart du seuil.'), tr('Celle-là aussi. L\'un d\'eux a ouvert un œil. Regardez la chatte.'), tr('Encore une. Il est plus lourd que la chatte, il faut le dire.')][(L.creaks - 1) % 3] : tr('Chut. Regardez où elle pose les pattes.')) : L.n ? fill(tr('Bien. Planche {0} sur {1}.'), L.n, L.path.length) : tr('À lui. Touchez la première planche, à gauche.');
    if (at === 'riens') return L.shown && w ? JAR[w.of]() : [tr('Lequel de ces trois pots est vide ?'), tr('Et parmi ceux-ci ?'), tr('Lequel n\'existe pas ?')][L.got.length % 3];
    if (at === 'ruban') return !w ? tr('Touchez un carton pour le tourner d\'un quart de tour.') : w.k === 'loose' ? tr('Il ne tient pas : tous les fils du haut doivent suivre le modèle.') : w.k === 'hint' ? tr('Commencez par la gauche : un carton n\'entraîne jamais que celui de droite.') : [tr('Bien serré. Un carton de plus, maintenant.'), tr('Bien. Dernier rang, cinq cartons.')][L.r - 1] || tr('Bien.');
    const H = L.H; return H.mood === 'growl' ? tr('Il grogne. Ne bougez plus !') : H.mood === 'warn' ? tr('Ses oreilles ! Arrêtez-vous !') : w && w.k === 'bone' && H.k < 0.15 ? [tr('Un os. Il en a un autre, plus au fond.'), tr('Deux. Le dernier, il y tient.')][L.r - 1] || '' : H.k > 0.05 ? tr('Doucement. Avancez encore.') : tr('Il est calme. Avancez la main.');
  }
  function spots(L) {
    const at = kit.at(), K = LESSONS[at];
    if (at === 'chat') { if (L.show) return ''; let s = ''; for (let r = 0; r < K.rows; r++) for (let c = 0; c < K.cols; c++) s += touch('plank:' + r + '.' + c, fill(tr('Planche {0}, rang {1}'), c + 1, r + 1), 'is-plank'); return s; }
    if (at === 'riens') return L.jars.map((j, i) => `<button type="button" data-tap="jar:${i}" data-spot="jar:${i}" class="mtu-jar${L.shown ? (K.want.includes(j.id) ? ' is-none' : '') + (j.open ? ' is-open' : ' is-shut') : ''}"${L.shown ? ' disabled' : ''}><b>${esc(THING[j.id]())}</b></button>`).join('');
    if (at === 'ruban') return L.tabs.map((_, i) => touch('turn:' + i, fill(tr('Tourner le carton {0}'), i + 1), 'is-tab')).join('');
    return `<div class="mtu-hint is-hand" data-spot="hand">${kit.svg(ICON.main)}</div>`;
  }
  function board(L) {
    const at = kit.at(), K = LESSONS[at], big = (act, text) => `<button type="button" data-tap="${act}" class="mfm-play">${esc(text)}</button>`;
    if (at === 'chat') return pips(L.r, K.paths.length) + (L.show ? '' : `<div class="mtp-tools is-two">${kit.tap('look', 'oeil', tr('Revoir la chatte'))}</div>`);
    if (at === 'riens') return pips(L.got.length + 1, K.want.length + 1) + (L.shown ? big('next', L.left.length ? tr('Continuer') : tr('Remuer le chaudron')) : '');
    if (at === 'ruban') return pips(L.r, K.rows.length) + big('beat', tr('Tasser le rang'));
    return pips(L.r, K.rounds.length) + `<ul class="mtp-gauges"><li><span>${esc(tr('La main'))}</span><div class="mtp-bar is-count"><b></b></div></li></ul><div class="mtu-mood"></div>`;
  }
  const sig = (L) => (kit.at() === 'chat' ? [L.show, L.r].join() : kit.at() === 'riens' ? L.jars.map((j) => j.id + +j.open).join() : kit.at() === 'ruban' ? L.r : L.r);
  function heard(L, what, done) {
    if (what === 'plank') { if (done === 'wrong') { const [r, c] = [L.word.r, L.word.c]; bad = { i: r * LESSONS.chat.cols + c, t: 0 }; jump = 0; Sound.quest('creak'); } else { step = L.path === seen ? step : 0; Sound.quest(done === 'step' ? 'patte' : 'give'); } }
    if (what === 'look') Sound.select(); if (what === 'jar') { pop = 0; Sound.quest(done === 'good' ? 'give' : 'plant'); } if (what === 'next') { pop = 9; Sound.select(); } if (what === 'turn') Sound.quest('patte'); if (what === 'beat') { if (done === 'wrong') Sound.error(); else { thump = 0; Sound.quest('ruban'); } }
  }
  function said(k) { if (k === 'bite') return; if (k === 'bone') Sound.quest('give'); }

  /* --- The things. IN: the hall seen from inside stands apart, far from the court --- */
  const IN = 60, STEP = 0.9, SIDE = 0.65, plankAt = (r, c) => [IN + (r - 2.5) * STEP, (c - 1.5) * SIDE], TABLE = [3.9, 0.95], POT = 0.74, LOOM = [4.7, -2.5], GAP = 0.38, DOG = [7.5, -3.3], HUE = ['#f4ecd8', '#e9b52f', '#c5352b', '#2d5fa8'];
  const SPOT = {
    chat: { c: [IN - 0.15, 0.1, 0.05], w: 4.1, h: 2.35, from: [0, 1.35, 1], tall: { c: [IN - 0.15, 0.1, 0], w: 1.75, h: 2.7, from: [-1, 1.75, 0] }, inside: true, stand: [IN - 3.3, 0], seer: [-1.2, -3.6], label: [-1.9, 1.75, -4.6], door: [-2.2, -4.2] },
    riens: { c: [TABLE[0], 0.72, TABLE[1]], w: 1.45, h: 0.8, from: [0, 0.62, 1], tall: { w: 1.2, h: 1, from: [0, 0.7, 1] }, stand: [TABLE[0] - 1.65, TABLE[1] + 0.5], seer: [TABLE[0] + 1.65, TABLE[1] + 0.1], label: [TABLE[0] - 0.3, 0.5, TABLE[1] + 0.9] },
    ruban: { c: [LOOM[0], 1.02, LOOM[1]], w: 1.3, h: 0.9, from: [0, 0.16, 1], tall: { w: 1.05, h: 1, from: [0, 0.16, 1] }, stand: [LOOM[0] - 1.7, LOOM[1] + 0.55], seer: [LOOM[0] + 1.75, LOOM[1] + 0.4], label: [LOOM[0] - 0.5, 1.45, LOOM[1]] },
    gage: { c: [DOG[0] - 0.92, 0.80, DOG[1]], w: 0.62, h: 0.42, from: [-0.12, 0.3, 1], stand: [DOG[0] - 1.32, DOG[1] + 0.06], via: [[5.8, 2.6], [6.1, -0.8]], seer: [DOG[0] - 1.6, DOG[1] - 1.4], label: [DOG[0] + 0.5, 1.35, DOG[1] - 0.3] },
  };
  const INK = { moule: '#3a2f3a', nid: '#7d6a35', phoque: '#bcd8e2', dent: '#efe6d2', seiche: '#f4f0e6', narval: '#e9dfc6', glace: '#a9dcec', cheval: '#8a6a4a', bourdon: '#e8a92c', crabe: '#3f74c8' };   // what a full jar shows
  let planks = [], men = [], cat = null, jars = [], tabs = [], threads = [], band = null, dog = null, bone = null, room = null, stuff = [], bad = null, jump = 9, step = 0, seen = null, pop = 9, thump = 9, lean = 0, drawn = '', t = 0, reach = 0;
  const c = new THREE.Color();
  function build(up, S, put, hound) {
    const take = (n) => Temple3D.take(up, n), add = (o, x, y, z) => { o.position.set(x, y, z); S.add(o); return o; }, solid = (col) => new THREE.MeshLambertMaterial({ color: col });
    room = new THREE.Group(); room.position.set(IN, 0, 0); room.add(take('salle')); S.add(room); const night = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#1b1210' })); night.rotation.x = -Math.PI / 2; night.position.y = -0.02; room.add(night);
    for (let r = 0; r < 6; r++) for (let q = 0; q < 4; q++) { const g = new THREE.Group(), m = take('planche'); g.add(m); m.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); g.userData.mat = n.material; } }); const [x, z] = plankAt(r, q); add(g, x, 0.045, z); g.rotation.y = (r * 7 + q * 3) % 2 ? Math.PI : 0; g.userData.k = 0; planks.push(g); }
    for (const [x, z, k, yaw] of [[-2.9, -1.95, 1, 0], [-1.35, -1.95, 2, Math.PI], [0.75, -1.95, 3, 0], [2.6, -1.95, 1, Math.PI], [-2.3, 1.95, 3, Math.PI], [0, 1.95, 2, 0], [2.0, 1.95, 1, Math.PI]]) { const g = add(take('dormeur' + k), IN + x, 0.37, z); g.rotation.y = yaw; men.push(g); }
    cat = new THREE.Group(); cat.add(take('chat')); cat.scale.setScalar(1.25); S.add(cat); const lamp = new THREE.PointLight('#ffc37a', 0.75, 9, 1.3); lamp.position.set(IN, 2.3, 0.4); S.add(lamp); stuff = [];
    stuff.push(put(up, 'table', TABLE[0], TABLE[1]), put(up, 'chaudron', TABLE[0] - 2.25, TABLE[1] - 0.95), put(up, 'cadre', LOOM[0], LOOM[1]));
    jars = [0, 1, 2].map((i) => { const g = new THREE.Group(), pot = new THREE.Group(), cloth = take('toile'), full = new THREE.Mesh(new THREE.SphereGeometry(0.098, 18, 10), solid('#fff')); full.scale.y = 0.32; full.position.y = 0.245; pot.add(take('pot'), cloth, full); g.add(pot); add(g, TABLE[0] + (i - 1) * POT, 0.64, TABLE[1] + 0.05); g.userData = { pot: pot, cloth: cloth, full: full }; stuff.push(g); return g; });
    const ball = new THREE.SphereGeometry(0.029, 12, 8), rod = new THREE.CylinderGeometry(0.0095, 0.0095, 1, 6); tabs = [0, 1, 2, 3, 4].map(() => { const g = new THREE.Group(); g.add(take('carton')); HUE.forEach((h, i) => { const a = Math.PI / 2 - i * Math.PI / 2, b = new THREE.Mesh(ball, solid(h)); b.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.018); g.add(b); }); g.userData.a = 0; S.add(g); stuff.push(g); const l = new THREE.Mesh(rod, solid('#fff')); S.add(l); threads.push(l); stuff.push(l); return g; });
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; band = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.75), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); band.userData = { cv: cv, tex: tex }; add(band, LOOM[0], 1.20, LOOM[1] + 0.03); stuff.push(band);
    dog = kit.person(hound, DOG, -Math.PI / 2, 0.8); dog.jaw = dog.body.getObjectByName('Jaw'); dog.head = dog.body.getObjectByName('Head'); dog.neck = dog.body.getObjectByName('Neck'); dog.lick = dog.body.getObjectByName('Tongue'); dog.ears = ['Ear.L', 'Ear.R', 'EarL', 'EarR'].map((n) => dog.body.getObjectByName(n)).filter(Boolean); dog.rest = [dog.jaw, dog.head, dog.neck].concat(dog.ears).map((b) => b && b.quaternion.clone()); bone = take('os'); S.add(bone); stuff.push(dog.g, bone);
  }
  /* The band: the rows already woven, then the pattern to follow. */
  function paint(L, live) {
    const K = LESSONS.ruban, s = live ? L.woven.length + '|' + L.want.join('') + (L.done ? 'x' : '') : '-'; if (s === drawn) return; drawn = s; const g = band.userData.cv.getContext('2d'), W = 1024, u = GAP / 2 * W; g.clearRect(0, 0, W, 384);
    const row = (l, y, h, k) => l.forEach((q, i) => { const x = W / 2 + (i - l.length / 2) * u; g.fillStyle = HUE[q]; g.globalAlpha = 1; if (k) { g.fillRect(x + 22, y, u - 44, h); g.lineWidth = 8; g.strokeStyle = '#2a1018'; g.strokeRect(x + 22, y, u - 44, h); return; } g.fillRect(x, y, u + 1, h); g.globalAlpha = 0.24; g.fillStyle = '#000'; for (let j = 0; j < 9; j++) { g.beginPath(); g.moveTo(x + j * u / 8, y); g.lineTo(x + j * u / 8 + 12, y + h / 2); g.lineTo(x + j * u / 8, y + h); g.lineTo(x + j * u / 8 - 5, y + h); g.lineTo(x + j * u / 8 + 7, y + h / 2); g.lineTo(x + j * u / 8 - 5, y); g.fill(); } g.globalAlpha = 1; });
    const done = live ? L.woven : [[2, 0, 3], [0, 1, 0]]; done.forEach((l, i) => row(l, 4 + i * 62, 60)); if (live && !L.done) row(L.want, 262, 104, true); band.userData.tex.needsUpdate = true;
  }
  const where = {
    plank: (id) => { const [r, q] = id.split('.').map(Number), [x, z] = plankAt(r, q); return [x, 0.05, z]; }, jar: (i) => [TABLE[0] + (i - 1) * POT, 0.5, TABLE[1] + 0.42], turn: (i) => tabs[i].position.toArray(), hand: () => { const p = bone.position; return [p.x - 0.22, p.y - 0.34, p.z + 0.1]; },
  };
  /* A plank, a tablet: their buttons have the size they have on the screen. */
  const SIZE = { plank: [STEP * 0.96, SIDE * 0.96, true], turn: [GAP * 0.96, GAP * 0.96, false] };
  function fit(b, w, id, cam, W, H) {
    if (w === 'jar') { const u = V3(TABLE[0], 0.5, TABLE[1] + 0.42).project(cam), v = V3(TABLE[0] + POT, 0.5, TABLE[1] + 0.42).project(cam); b.style.width = Math.min(260, (v.x - u.x) / 2 * W * 0.96).toFixed(1) + 'px'; return; }
    const k = SIZE[w]; if (!k) return; const p = where[w](id), px = (x, y, z) => { const v = V3(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, a = px(p[0] - k[0] / 2, p[1], p[2]), e = px(p[0] + k[0] / 2, p[1], p[2]), n = k[2] ? [px(p[0], p[1], p[2] - k[1] / 2), px(p[0], p[1], p[2] + k[1] / 2)] : [px(p[0], p[1] - k[1] / 2, p[2]), px(p[0], p[1] + k[1] / 2, p[2])];
    b.style.width = Math.max(Math.abs(e[0] - a[0]), Math.abs(n[1][0] - n[0][0])).toFixed(1) + 'px'; b.style.height = Math.max(Math.abs(e[1] - a[1]), Math.abs(n[1][1] - n[0][1])).toFixed(1) + 'px';
  }
  /* Every image: her: the Raider ; live: a lesson is under way. on: the quest of Tyr is the one taught here. Returns where his right hand must be, if it matters. */
  function act3d(dt, L, at, live, her, on) {
    t += dt; jump += dt; pop += dt; thump += dt; for (const o of stuff) o.visible = on; if (bad && (bad.t += dt) > 0.9) bad = null; const still = !her.path.length, q = her.g.position; let hand = null;
    // the hall: planks that give way, sleepers who breathe, the cat who hops
    if (at === 'chat') {
      const K = LESSONS.chat, go = live && at === 'chat', path = go ? L.path : null, now = go && L.n ? L.path[L.n - 1] : null; seen = path;
      planks.forEach((g, i) => { const r = Math.floor(i / K.cols), k = i % K.cols, on2 = now && now[0] === r && now[1] === k, trod = go && !L.show && L.path.slice(0, L.n).some((p) => p[0] === r && p[1] === k), no = bad && bad.i === i; g.userData.k += ((no ? 1 : on2 ? 0.45 : 0) - g.userData.k) * Math.min(1, dt * 14); g.position.y = 0.045 - 0.05 * g.userData.k; g.rotation.z = no ? 0.05 * Math.sin(bad.t * 40) * (1 - bad.t) : 0; g.userData.mat.emissive.set(no ? '#7a1408' : trod ? '#4a3208' : '#000000'); });
      men.forEach((g, i) => { const b = Math.sin(t * 1.5 + i * 1.7), up = jump < 1.4 ? Math.sin(jump / 1.4 * Math.PI) : 0; g.scale.set(1, 1 + 0.045 * b + 0.12 * up, 1); g.rotation.x = 0.10 * up * (i % 2 ? 1 : -1); });
      let from = [IN - 3.25, 0.35], to = [IN + 3.25, 0.2], k = 1; if (go && L.show) { const s = Math.min(L.path.length + 0.999, L.s / K.pace[L.r]), i = Math.floor(s), P = [from].concat(L.path.map(([r, x]) => plankAt(r, x)), [to]); from = P[i]; to = P[Math.min(P.length - 1, i + 1)]; k = cl((s - i) / 0.62); }
      else if (!go) { to = from; } const e = k * k * (3 - 2 * k), dx = to[0] - from[0], dz = to[1] - from[1]; cat.position.set(from[0] + dx * e, 0.05 + 0.26 * Math.sin(Math.PI * e), from[1] + dz * e); const yaw = go && !L.show ? Math.PI : dx || dz ? Math.atan2(-dz, dx) : 0; let d = (yaw - cat.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; cat.rotation.y += d * Math.min(1, dt * 14); cat.children[0].rotation.z = 0.35 * Math.cos(Math.PI * e) * Math.sin(Math.PI * e);
      if (go && L.show && !bad) { if (Math.abs(q.x - (IN - 3.3)) > 0.05 && L.n === 0 && still) walk(her, [IN - 3.3, 0]); } else if (go && now) { const [x, z] = plankAt(...now), p = her.path[her.path.length - 1]; if (step !== L.n) { step = L.n; her.path.push([x, z]); } else if (!p && Math.hypot(q.x - x, q.z - z) > 0.1) her.path = [[x, z]]; } else if (go && !L.n) step = 0;
    }
    // the jars: the one that is opened tips, and shows what it holds
    if (on) jars.forEach((g, i) => { const j = at === 'riens' && live ? L.jars[i] : null, open = !!j && j.open, none = open && LESSONS.riens.want.includes(j.id), k = open ? cl(pop / 0.45) : 0, e = 1 - (1 - k) * (1 - k); g.userData.cloth.position.set(-0.26 * e, 0.290 + 0.20 * Math.sin(Math.PI * e) - 0.22 * e * (k >= 1 ? 1 : e), 0.10 * e); g.userData.cloth.rotation.z = 1.1 * e; g.userData.cloth.scale.setScalar(1); g.userData.pot.rotation.x = 0.62 * e; g.userData.pot.position.z = 0.02 * e; g.position.y = 0.64 + 0.045 * e; g.userData.full.visible = open && !none; if (open && !none) g.userData.full.material.color.set(INK[j.id] || '#d9c9a6'); if (open && !none && pop < dt * 1.5) spark([g.position.x, 0.98, g.position.z + 0.15], 9, 0.9); });
    // the loom
    if (on) { const go = at === 'ruban' && live, l = go ? L.tabs : [0, 0, 0]; paint(L, go); tabs.forEach((g, i) => { const v = i < l.length && !(go && L.done); g.visible = threads[i].visible = v; if (!v) return; const want = l[i] * Math.PI / 2; let d = (want - g.userData.a) % (Math.PI * 2); if (d < -0.01) d += Math.PI * 2; g.userData.a += d * Math.min(1, dt * 11); if (d < 0.004) g.userData.a = want; g.rotation.z = g.userData.a; g.position.set(LOOM[0] + (i - (l.length - 1) / 2) * GAP, 0.70 + (thump < 0.25 ? 0.10 * Math.sin(thump / 0.25 * Math.PI) : 0), LOOM[1] + 0.05); const m = threads[i]; m.material.color.set(HUE[l[i]]); between(m, V3(g.position.x, g.position.y + 0.105, LOOM[1] + 0.07), V3(g.position.x, go ? 0.86 : 1.28, LOOM[1] + 0.06)); }); }
    // the dog and his bone
    if (on) {
      const go = at === 'gage' && live, H = go ? L.H : null, growl = !!H && H.mood === 'growl', flat = H && H.mood !== 'calm' ? 1 : 0, B = [dog.jaw, dog.head, dog.neck].concat(dog.ears); B.forEach((b, i) => { if (b) b.quaternion.copy(dog.rest[i]); }); if (at === 'gage') dog.idle.time = 0.15 + 0.12 * Math.sin(t * 1.7); kit.play2(dog, dog.idle, at === 'gage' ? 0 : 0.8, dt); reach += ((at === 'gage' ? 1 : 0) - reach) * Math.min(1, dt * 5); dog.flat = (dog.flat || 0) + (flat - (dog.flat || 0)) * Math.min(1, dt * 12);
      if (dog.neck) dog.neck.rotateX(0.30 * reach);
      if (dog.jaw) dog.jaw.rotateX(-0.5 * reach * (1 - 0.18 * dog.flat)); if (dog.head && growl) dog.head.rotateZ(0.025 * Math.sin(t * 46)); dog.ears.forEach((b) => b.rotateX(-1.3 * dog.flat)); if (dog.lick) dog.lick.scale.setScalar(1 - 0.99 * reach); dog.g.updateMatrixWorld(true);
      const lip = V3(), deep = V3(); mouth(lip, deep); bone.visible = !go || !L.done; bone.position.copy(deep); bone.rotation.set(0, Math.PI / 2 + 0.2, 0.05); bone.scale.setScalar(0.5); if (at === 'gage' && still && live) { lean += ((H ? H.k : 0) - lean) * Math.min(1, dt * 9); q.x = SPOT.gage.stand[0] + 0.34 * lean; hand = lip.clone().lerp(deep, 0.92 * (H ? H.k : 0)).add(V3(-0.04, growl ? 0.004 * Math.sin(t * 60) : 0, 0.02)); }
    }
    return hand;
  }
  /* The lips and the bottom of the jaws, between the head and the jaw. */
  function mouth(lip, deep) { const a = dog.jaw.getWorldPosition(V3()), b = dog.lick.getWorldPosition(V3()), d = b.clone().sub(a).normalize(); deep.copy(b).addScaledVector(d, 0.10); deep.y += 0.03; lip.copy(b).addScaledVector(d, 0.30); lip.y += 0.06; }
  function gauges(L, root) {
    if (kit.at() !== 'gage') return; const b = root.querySelector('.mtp-bar b'), m = root.querySelector('.mtu-mood'); if (b) b.style.transform = `scaleX(${L.H.k.toFixed(3)})`; if (m && m.dataset.mood !== L.H.mood) { m.dataset.mood = L.H.mood; m.textContent = { calm: tr('Calme'), warn: tr('Attention'), growl: tr('Il grogne') }[L.H.mood]; Sound.quest(L.H.mood === 'warn' ? 'grogne' : ''); }
  }
  return { IDS: IDS, has: has, NAME: NAME, INTRO: INTRO, BRINGS: BRINGS, SHEET: SHEET, FAULT: FAULT, ICON: ICON, SPOT: SPOT, answer: answer, spots: spots, board: board, sig: sig, heard: heard, said: said, build: build, where: where, fit: fit, act3d: act3d, gauges: gauges, dog: () => dog, IN: IN };
};
