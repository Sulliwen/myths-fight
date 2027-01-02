/* =====================================================================
 * Myths Fight 3D — hall3d.js
 * The hall of king Heidrek, where the last two lessons of Uppsala against Odin are learnt (docs/20 « L'hôte aveugle »): « La table du roi », three problems of hnefatafl, and « Les énigmes ». Painted, not sculpted (assets/ui/hote/) ; only the board and its pieces are models (hote.glb). Words and buttons too.
 * Rules: LESSON_RULES.table, .enigmes and TAFL (js/lessons-odin.js) ; numbers: LESSONS (js/data.js) ; page: js3d/uppsala3d.js, which calls HallLesson(kit) once.
 * ===================================================================== */
const HallLesson = function (kit) {
  const { esc, fill, line, V3, cl, pips } = kit, IDS = ['table', 'enigmes'], has = (id) => IDS.includes(id), PI = Math.PI;

  /* --- Words --- */
  const NAME = { table: () => tr('La table du roi'), enigmes: () => tr('Les énigmes') };
  const INTRO = {
    table: () => tr('La halle est vide, le roi me cherche dehors. Profitons-en. Ici, on joue au hnefatafl. Vous tenez le roi rouge et ses gardes, les clairs l\'encerclent. Faites-le sortir par un bord du plateau. Celui qui joue vite et bien a tout son temps pour répondre à Odin.'),
    enigmes: () => tr('Il a posé ses énigmes ici même, avec ma voix et ma barbe. Je les ai toutes retenues, à force d\'avoir peur. Écoutez, regardez autour de vous, et touchez la réponse. Elle est toujours dans la halle. Presque toujours.'),
  };
  const BRINGS = { table: () => fill(tr('Vous aurez {0} secondes de plus pour répondre à chaque question.'), FEATS.joute.calm), enigmes: () => tr('Une fois dans le défi, demandez à Odin ce qu\'il a dit à l\'oreille de Baldr. Il se taira, et sa question sera gagnée.') };
  /* The notes of the mythologist (js3d/archives.js). Sources: docs/20. */
  const SHEET = {
    table: () => tr('On a retrouvé des plateaux et des pions de hnefatafl de la Suède à l\'Irlande, mais aucune règle écrite. En 1732, le savant suédois Linné voit des Samis de Laponie jouer au tablut, un jeu très proche : un roi et huit Suédois contre seize Moscovites. Il note tout dans son journal de voyage.'),
    enigmes: () => tr('Dans la saga de Hervör, Odin pose ses énigmes au roi Heidrek, qui les résout toutes. La dernière n\'a pas de réponse : qu\'a dit Odin à l\'oreille de Baldr, sur son bûcher ? Le roi comprend à qui il parle, et tire l\'épée. Odin s\'envole en faucon. L\'épée lui coupe la queue : voilà pourquoi les faucons l\'ont si courte.'),
  };
  Archives.keep('asgard', SHEET);
  const ICON = { table: line('M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18', 1.8), enigmes: line('M8 9a4 4 0 1 1 6 3.500c-1.500 1-2 1.500-2 3.500M12 20v.1', 2.6), retry: line('M5 12a7 7 0 1 0 2.500-5.300M8 2v5h5', 2.2), you: line('M3 12c3-5 15-5 18 0-3 5-15 5-18 0zM12 10a2 2 0 1 0 .1 0z', 2) };
  /* The riddles of the saga (Hervarar saga, after N. Kershaw, 1921), and what Gestumblindi adds when one is lost. */
  const RIDDLE = {
    biere: () => tr('Je voudrais retrouver ce que j\'avais hier. Cela épuise les hommes, arrête leurs mots, et les fait pourtant parler.'),
    marteau: () => tr('Qui est ce bruyant, qui suit un dur chemin déjà foulé ? Il embrasse très vite, il a deux bouches, et ne marche que sur l\'or.'),
    brume: () => tr('Quel est ce géant qui passe sur la terre, et avale les lacs et les étangs ? Il craint le vent, mais pas les hommes, et il fait la guerre au soleil.'),
    ancre: () => tr('Quel est ce géant qui commande à bien des choses, et dont une moitié regarde vers Hel ? Il sauve des vies et s\'agrippe à la terre, s\'il a un ami fidèle.'),
    poireau: () => tr('Devant la porte de Delling, j\'ai vu une merveille. Elle a la tête tournée vers Hel, et les pieds vers le soleil.'),
    soufflet: () => tr('Devant la porte de Delling, j\'ai vu une merveille : deux choses sans vie et sans repos, qui faisaient bouillir un poireau des blessures.'),
    fleche: () => tr('Devant la porte de Delling, j\'ai vu une merveille. Elle vole haut, avec le sifflement d\'un aigle. Elle est dure à saisir, ô roi.'),
    araignee: () => tr('Devant la porte de Delling, j\'ai vu une merveille. Elle a huit pieds et quatre yeux, et porte ses genoux plus haut que son corps.'),
    bouclier: () => tr('Quelle est cette bête qui protège les Danois ? Son dos est en sang, elle va au-devant des lances, et l\'homme glisse sa main dans son corps.'),
    tafl: () => tr('Qui sont ces filles qui se battent sans armes autour de leur seigneur ? Les sombres le protègent toujours, les claires cherchent à le détruire.'),
    balder: () => tr('Dis-moi encore ceci, si tu es le plus sage des rois : qu\'a dit Odin à l\'oreille de Baldr, avant qu\'on le pose sur le bûcher ?'),
  };
  const HINT = {
    biere: () => tr('Moi, après trois cornes, je chante. Après six, je m\'explique.'), marteau: () => tr('Il travaille chez l\'orfèvre. Et il cogne.'), brume: () => tr('Elle entre par la porte sans frapper. Fermez donc, on gèle.'), ancre: () => tr('Son ami fidèle est une corde. Sans elle, il reste au fond.'), poireau: () => tr('Sa tête pousse dans la terre. Je le préfère en soupe.'),
    soufflet: () => tr('Le poireau des blessures, c\'est l\'épée. Qui souffle sur le feu où elle chauffe ?'), fleche: () => tr('Elle a des plumes, et ce n\'est pas un oiseau. J\'en ai évité une ce matin.'), araignee: () => tr('Levez la tête. Oui, là-haut. Ne criez pas, on nous chercherait.'), bouclier: () => tr('On le tient par-derrière, et c\'est devant qu\'on tape.'), tafl: () => tr('Elles se battent sur du bois, et personne ne saigne.'),
    balder: () => tr('Ne cherchez pas dans la halle. Qui peut savoir ce qu\'un père dit à son fils, tout bas ?'),
  };
  const THING = { biere: () => tr('la bière'), marteau: () => tr('le marteau de l\'orfèvre'), brume: () => tr('la brume'), ancre: () => tr('l\'ancre'), poireau: () => tr('le poireau'), soufflet: () => tr('le soufflet du forgeron'), fleche: () => tr('la flèche'), araignee: () => tr('l\'araignée'), bouclier: () => tr('le bouclier'), tafl: () => tr('le jeu de tafl') };
  function answer(L) {
    const k = L.word ? L.word.k : '';
    if (L.id === 'table') return k === 'king' ? tr('Ils ont pris le roi, entre deux pions. Cela arrive aux meilleurs rois. Recommencez.') : k === 'moves' ? tr('Trop tard : la halle est pleine de gardes. Recommencez depuis le début.') : k === 'out' ? tr('Dehors ! Il court encore. J\'aurais dû faire comme lui.') : k === 'took' ? tr('Un de moins. Entre deux pions, on est pris.') : k === 'taken' ? tr('Ils vous ont pris un garde.')
      : L.tries >= 2 && L.left === LESSONS.table.boards[L.r].n ? tr('Bon. Je n\'ai rien dit, mais regardez la pièce qui brille.') : k === 'moved' ? tr('Ils ont joué. À vous.') : [tr('Une pièce va tout droit, aussi loin qu\'elle veut, sans sauter personne. Deux portes ouvertes valent mieux qu\'une : ils n\'en ferment qu\'une à la fois.'), tr('Un pion pris entre deux des vôtres quitte le plateau. Parfois, c\'est un garde qui ouvre la porte.'), tr('Le roi est sur son trône, au milieu. Une fois parti, plus personne n\'y passe. Il vous faudra trois coups.')][L.r];
    if (L.told) return fill(tr('C\'était {0}. On la reposera plus tard.'), THING[L.q]()); if (k === 'right' && L.rest > 0) return fill(tr('Oui, {0} ! Le roi aussi avait trouvé. Il était très content de lui.'), THING[L.last]());
    return L.miss ? HINT[L.q]() : L.q === 'balder' ? tr('La dernière. C\'est à celle-ci que le roi a tiré son épée. Moi, j\'étais sous un banc.') : over ? tr('Où est la réponse ? Faites glisser l\'image, et touchez-la.') : tr('Où est la réponse ? Touchez-la.');
  }
  function board(L) {
    if (L.id === 'table') { const n = LESSONS.table.boards[L.r].n; return pips(L.r, LESSONS.table.boards.length) + `<p class="mtr-left">${esc(L.left > 1 ? fill(tr('Encore {0} coups pour sortir'), L.left) : L.left === 1 ? tr('Dernier coup pour sortir') : tr('Plus aucun coup'))}</p><div class="mtp-tools">${L.turn === 'over' || L.left < n ? kit.tap('retry', 'retry', tr('Recommencer')) : ''}</div>`; }
    const n = L.good + (L.q === 'balder' ? 1 : 0); return pips(Math.min(L.good, LESSONS.enigmes.want), LESSONS.enigmes.want + 1) + (L.told ? `<button type="button" data-tap="next" class="mfm-play">${esc(tr('Énigme suivante'))}</button>` : `<blockquote class="mtr-verse">${esc(RIDDLE[L.q]())}</blockquote><div class="mtp-tools">${kit.tap('say:you', 'you', tr('Toi seul le sais'))}</div>`);
  }
  /* Where the things are in the picture, in hundredths of its width and height: [left, top, right, bottom]. */
  const ZONE = { ancre: [3.5, 42, 17, 76], bouclier: [8, 26, 16, 42.5], biere: [14.5, 68, 33, 87], tafl: [33.5, 73, 49.3, 87.500], poireau: [49.5, 71, 62, 90.5], marteau: [62, 77, 69.5, 90], soufflet: [73.500, 48, 82, 67.500], fleche: [85.3, 29.500, 93, 47], araignee: [81, 0, 92.5, 22], brume: [57, 32, 68, 53] };
  const LETTERS = 'ABCDEFGHI', cellName = (i) => LETTERS[i % 9] + (9 - Math.floor(i / 9));
  function spots(L) {
    if (L.id === 'enigmes') return Object.keys(ZONE).map((z) => `<button type="button" data-tap="say:${z}" data-spot="zone:${z}" class="mtr-zone${L.last === z && (L.rest > 0 || L.told) ? ' is-right' : ''}" title="${esc(THING[z]())}" aria-label="${esc(THING[z]())}"></button>`).join('');
    if (L.turn !== 'K') return ''; const to = L.pick >= 0 ? TAFL.to(L.B, L.pick) : [], hint = L.tries >= 2 && L.left === LESSONS.table.boards[L.r].n ? LESSONS.table.boards[L.r].first[0] : -1;
    return L.B.map((c, i) => (TAFL.side(c) === 'K' ? `<button type="button" data-tap="cell:${i}" data-spot="cell:${i}" class="mtr-man${L.pick === i ? ' is-on' : ''}${hint === i && L.pick < 0 ? ' is-hint' : ''}" aria-label="${esc((c === 'K' ? tr('Le roi') : tr('Un garde')) + ', ' + cellName(i))}"></button>` : to.includes(i) ? `<button type="button" data-tap="cell:${i}" data-spot="cell:${i}" class="mtr-to" aria-label="${esc(fill(tr('Case {0}'), cellName(i)))}"></button>` : '')).join('');
  }
  const sig = (L) => (L.id === 'table' ? [L.r, L.turn, L.left, L.pick, L.tries, L.B.map((c) => c || '.').join('')] : [L.q, L.good, L.miss, L.told, L.rest > 0]).join();
  function heard(L, what, done) {
    if (what === 'cell') { if (done === 'pick') Sound.select(); else Sound.quest('pion'); } else if (what === 'retry' || what === 'next') Sound.select(); else if (done === 'wrong') Sound.error(); else if (done === 'good') Sound.quest('give');
  }
  function said(k) { if (k === 'moved' || k === 'taken') Sound.quest('pion'); else if (k === 'king' || k === 'moves') Sound.error(); else if (k === 'next') Sound.quest('open'); else if (k === 'balder') Sound.quest('grogne'); }

  /* --- The hall: pictures behind, and a real board on a table --- */
  const CELL = 0.1, ART = 'assets/ui/hote/'; let S = null, ready = false, pics = {}, back = null, far = null, men = [], shown = null, marks = [], game = null, fire = null, t = 0, mode = '', rect = null, lib = null;
  const at3 = (i) => [(i % 9 - 4) * CELL, 0, (Math.floor(i / 9) - 4) * CELL];
  function build(files) {
    lib = files.hote; S = new THREE.Scene(); S.background = new THREE.Color('#120b08'); S.add(new THREE.HemisphereLight('#ffe9cc', '#4a3020', 0.62)); const sun = new THREE.DirectionalLight('#ffd9a0', 0.85); sun.position.set(-1.6, 3, 1.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.002; Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.5, far: 6 }); S.add(sun); fire = new THREE.PointLight('#ff8a3a', 0.7, 6, 2); fire.position.set(0, 0.6, -1.7); S.add(fire);
    const load = (name, f) => new THREE.TextureLoader().load(ART + name, f); const quad = (order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, fog: false })); m.renderOrder = order;   // opaque: painted first, under the board
       m.frustumCulled = false; S.add(m); return m; };
    far = quad(-12); back = quad(-11); far.material.color.set('#5a4a40'); pics.salle = load('salle.webp', (q) => { const c = document.createElement('canvas'); c.width = 40; c.height = 23; c.getContext('2d').drawImage(q.image, 0, 0, 40, 23); pics.blur = new THREE.CanvasTexture(c); }); pics.enigmes = load('enigmes.webp');
    game = new THREE.Group(); S.add(game); game.add(Temple3D.take(lib, 'plateau')); const wood = load('salle.webp'), timber = new THREE.MeshLambertMaterial({ map: wood, color: '#ffe2c4' }); wood.anisotropy = 8;   // the boards of the table: the painted one, five times
    for (let n = 0; n < 5; n++) { const g = new THREE.PlaneGeometry(4.2, 0.376), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); uv.setXY(i, [0.09, 0.14, 0.05, 0.12, 0.07][n] + 0.78 * (n % 2 ? 1 - u : u), 0.135 + 0.095 * uv.getY(i)); } const desk = new THREE.Mesh(g, timber); desk.rotation.x = -PI / 2; desk.position.set(0, -0.042, -0.66 + n * 0.38); desk.receiveShadow = true; game.add(desk); }
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), new THREE.MeshBasicMaterial({ color: '#b5261a', transparent: true, opacity: 0.35, depthWrite: false })); m.rotation.x = -PI / 2; m.visible = false; game.add(m); marks.push(m); } ready = true;
  }
  const KIND = { K: 'roi', G: 'garde', A: 'assaillant' };
  function man(c, i) { const g = new THREE.Group(); g.add(Temple3D.take(lib, KIND[c])); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); const p = at3(i); g.position.set(...p); game.add(g); return { c: c, i: i, g: g, from: p, t: 1, out: 0 }; }
  function follow(L) {   // the pieces go where the rules have put them
    if (!L || L.id !== 'table') { if (shown) { for (const m of men) game.remove(m.g); men = []; shown = null; } return; } if (L.B === shown) return; const was = shown; shown = L.B; const m = was && L.last && men.find((q) => !q.out && q.i === L.last[0]);
    const same = m && L.B[L.last[1]] === m.c && was[L.last[0]] === m.c && L.B.every((c, i) => i === L.last[1] || c === was[i] || !c); if (!same) { for (const q of men) game.remove(q.g); men = []; L.B.forEach((c, i) => { if (c) men.push(man(c, i)); }); return; }
    m.from = m.g.position.toArray(); m.i = L.last[1]; m.t = 0; for (const q of men) if (!q.out && !L.B[q.i]) q.out = 1e-4;
  }
  function act3d(dt, L) {
    if (!ready) return; t += dt; mode = L ? L.id : kit.at(); follow(L); game.visible = mode === 'table'; fire.intensity = 0.7 + 0.12 * Math.sin(t * 9) + 0.08 * Math.sin(t * 23);
    for (const m of men) { if (m.t < 1) { m.t = Math.min(1, m.t + dt / 0.34); const k = m.t * m.t * (3 - 2 * m.t), to = at3(m.i); m.g.position.set(m.from[0] + (to[0] - m.from[0]) * k, 0.05 * Math.sin(PI * k), m.from[2] + (to[2] - m.from[2]) * k); } else if (!m.out) m.g.position.y = L && L.pick === m.i ? 0.020 + 0.004 * Math.sin(t * 5) : 0; if (m.out) { m.out += dt; const k = cl((m.out - 0.3) / 0.35); m.g.position.y = 0.16 * k; m.g.scale.setScalar(Math.max(0.001, 1 - k)); if (k >= 1) m.g.visible = false; } }
    const last = L && L.id === 'table' ? L.last : null; marks.forEach((m, i) => { m.visible = !!last; if (last) { const p = at3(last[i]); m.position.set(p[0], 0.0016, p[2]); m.material.opacity = i ? 0.5 : 0.28; } });
  }
  /* The eye above the board, as near as it can be without cutting a corner ; the pictures are laid on the glass. */
  const box = new THREE.Vector3(), dir = new THREE.Vector3(); let sized = '', dist = 2, pan = 0, over = 0;   // pan, over: how far the picture of the riddles has slid, and how far it can, when it is wider than the screen
  function shoot(dt, L, cam, Q) {
    cam.fov = 34; cam.aspect = Q.W / Q.H; const ox = -(Q.x + Q.w / 2 - Q.W / 2), oy = -(Q.y + Q.h / 2 - Q.H / 2), key = [Q.x, Q.y, Q.w, Q.h, Q.W, Q.H].join(), aim = (d) => { cam.position.set(0, d * Math.sin(0.80), 0.02 + d * Math.cos(0.80)); cam.lookAt(0, 0, 0.02); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); };
    if (key !== sized) { sized = key; cam.clearViewOffset(); for (dist = 1.2; dist < 7; dist *= 1.03) { aim(dist); if ([[-0.57, -0.57], [0.57, -0.57], [-0.57, 0.57], [0.57, 0.57]].every(([x, z]) => { box.set(x, 0.03, z).project(cam); return Math.abs(box.x) * Q.W < Q.w * 0.97 && Math.abs(box.y) * Q.H < Q.h * 0.93; })) break; } }
    cam.setViewOffset(Q.W, Q.H, ox, oy, Q.W, Q.H); aim(dist);
    const lay = (m, x0, y0, x1, y1) => { const D = 12, at = (x, y) => { box.set(x / Q.W * 2 - 1, 1 - y / Q.H * 2, 0.5).unproject(cam).sub(cam.position); cam.getWorldDirection(dir); return box.multiplyScalar(D / box.dot(dir)).add(cam.position).clone(); }, a = at(x0, y0), b = at(x1, y1), c = at(x1, y0); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.copy(cam.quaternion); m.scale.set(a.distanceTo(c), c.distanceTo(b), 1); };
    if (mode === 'enigmes') { const w = kit.L() && Q.w < Q.h * 1.3 ? Math.min(Q.h * 16 / 9, Q.w * 2.2) : Math.min(Q.w, Q.h * 16 / 9), h = w * 9 / 16; over = Math.max(0, (w - Q.w) / 2); pan = Math.max(-over, Math.min(over, pan)); const x = Q.x + (Q.w - w) / 2 + pan, y = Q.y + (Q.h - h) / 2; rect = [x, y, w, h]; lay(back, x, y, x + w, y + h); back.material.map = pics[kit.L() ? 'enigmes' : 'salle']; }
    else { box.set(0, -0.042, -0.85).project(cam); const edge = (1 - box.y) / 2 * Q.H, w = Math.max(Q.W, Q.H * 16 / 9 * 0.8), h = w * 9 / 16, x = Q.x + Q.w / 2 - w / 2, y = edge - 0.742 * h; lay(back, Math.min(0, x), y, Math.max(Q.W, x + w), y + h); back.material.map = pics.salle; }
    far.visible = !!pics.blur; if (pics.blur && far.material.map !== pics.blur) { far.material.map = pics.blur; far.material.needsUpdate = true; } lay(far, -Q.W * 0.05, -Q.H * 0.05, Q.W * 1.05, Q.H * 1.05); if (back.userData.m !== back.material.map) { back.userData.m = back.material.map; back.material.needsUpdate = true; }
  }
  const where = { cell: (i) => { const p = at3(+i); return [p[0], 0.012, p[2]]; } };
  function fit(b, w, i, cam, W, H) { if (w !== 'cell') return; const p = at3(+i), at = (x, z) => { box.set(p[0] + x, 0, p[2] + z).project(cam); return [box.x * W / 2, box.y * H / 2]; }, a = at(-CELL / 2, CELL / 2), z = at(CELL / 2, -CELL / 2); b.style.width = (z[0] - a[0]).toFixed(1) + 'px'; b.style.height = (z[1] - a[1]).toFixed(1) + 'px'; }
  /* The things of the picture are pinned on the glass, not in the scene. */
  function place(b, w, i) { if (w !== 'zone') return false; if (!rect) return true; const z = ZONE[i], [x, y, W, H] = rect, w2 = Math.max(42, (z[2] - z[0]) / 100 * W), h2 = Math.max(42, (z[3] - z[1]) / 100 * H); b.style.width = w2.toFixed(1) + 'px'; b.style.height = h2.toFixed(1) + 'px'; b.style.transform = `translate(-50%, -50%) translate(${(x + (z[0] + z[2]) / 200 * W).toFixed(1)}px, ${(y + (z[1] + z[3]) / 200 * H).toFixed(1)}px)`; return true; }
  const SPOT = { table: { stand: [1.7, -1.7], seer: [0.5, 2.1], label: [-2.9, 2.2, -6.2], own: true }, enigmes: { stand: [1.7, -1.7], seer: [0.5, 2.1], label: [3.3, 2.6, -6.4], own: true } };
  return { IDS, has, NAME, INTRO, BRINGS, SHEET, FAULT: {}, ICON, SPOT, answer, spots, board, sig, heard, said, build, where, fit, place, act3d, gauges: () => {}, shoot, slides: () => over > 0, slide: (d) => { pan += d; }, leave: () => { follow(null); pan = 0; }, ready: () => ready, scene: () => S };
};
