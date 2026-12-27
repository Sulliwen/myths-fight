/* =====================================================================
 * Myths Fight 3D — pails3d.js
 * The two jars of the challenge of Hapy (docs/20): their three moves each in the line of the trial, top left, then the way to the altar ; their models by the Sanctuary, at the river or on the
 * head of the volunteer, and the volunteer himself: the Conscript without his spear and shield. The lessons of the temple (js3d/temple3d.js) borrow the jars and the arms.
 * Before the last lesson of his quest, « La jarre »: one jar handed to any soldier, or to the volunteer, the gauge at the river, the altar, and what the god has measured. Rules: js/pails.js. The words of Hapy: js3d/trials-ui.js.
 * ===================================================================== */
const Pails3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), P = () => (MFUI.mode === 'play' && world.pails && modelsReady() && !Trials3D.waits() ? world.pails : null);
  let el = null, pails = [], sig = '', trips = 0;
  const VASE = 'M12 4h16l-2 6c6 3 9 8 9 14 0 7-6 12-15 12S5 31 5 24c0-6 3-11 9-14z', pic = `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="mftPail"><path d="${VASE}"/></clipPath></defs><path class="w" d="${VASE}"/><g clip-path="url(#mftPail)"><g><rect width="40" height="40"/></g></g><path d="${VASE}" fill="none" stroke="#5B3A22" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
  const act = (o, step) => order(Object.assign({ k: 'pail' }, o), (r) => { if (r.ok) Sound.quest(step); else if (r.why) refuse(tr(r.why)); });
  /* What can be done with a jar, in the order of its buttons. */
  const MOVES = [['fill', () => tr('Remplir')], ['empty', () => tr('Vider')], ['pour', () => tr('Verser')]];
  const refusal = (i, move) => (move === 'pour' ? pourRefusal(world, i) : sendRefusal(world, i, move === 'fill'));
  function init() {
    const arrow = (i) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${i ? 'M12 20V5M6 11l6-6 6 6' : 'M12 4v15M6 13l6 6 6-6'}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;   // towards the other jar
    const row = (i) => `<div class="mft-pail" role="group">${pic}<b></b>${MOVES.map(([m]) => `<button type="button" data-pail="${i}" data-move="${m}"><span></span>${m === 'pour' ? arrow(i) : ''}</button>`).join('')}</div>`;
    el = document.createElement('div'); el.className = 'mft-pails'; el.hidden = true; el.innerHTML = row(0) + row(1); pails = [...el.querySelectorAll('.mft-pail')];
    // A move that would change nothing is greyed, but a tap on it still says why.
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !P()) return; const i = +b.dataset.pail, m = b.dataset.move; act(m === 'pour' ? { pour: true, i: i } : { i: i, full: m === 'fill' }, m === 'pour' ? 'water' : 'give'); });
    Trials3D.goalBox().appendChild(el);
    one = document.createElement('div'); one.className = 'mft-feat'; one.hidden = true; one.innerHTML = '<ul></ul><div></div>'; Trials3D.goalBox().appendChild(one);
    one.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (J()) press(b.dataset.jar); else if (P()) act(b.dataset.jar === 'offer' ? { offer: true, i: world.pails.hold.indexOf(world.pails.want) } : { stay: true, i: 0 }, 'give'); });
    gauge = document.createElement('section'); gauge.className = 'mft-gauge'; gauge.hidden = true; Trials3D.goalBox().parentNode.appendChild(gauge);
    gauge.addEventListener('click', (e) => { if (e.target.closest('button') && J()) lift(); }); gauge.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.target.type === 'range') lift(); });
  }
  /* --- « La jarre » --- */
  const J = () => (MFUI.mode === 'play' && world.jar && modelsReady() && !Trials3D.waits() ? world.jar : null), litres = (n) => (n / 10).toLocaleString(MFI18N.getLang());
  let one = null, gauge = null, aiming = false, jsig = '', was = '', spilt = 0, level = 0, shown = 0, water = null;
  const ICON = { give: '<path d="M8 3h8l-1.3 4C18 8.500 20 11 20 14c0 4-3.500 7-8 7s-8-3-8-7c0-3 2-5.500 5.300-7z"/>', go: '<path d="M5 12h13M12 5l7 7-7 7"/>', stay: '<path d="M8 5v14M16 5v14"/>', lift: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>', altar: '<path d="M4 20h16M6 20v-5h12v5M9 3h6l-.8 2.4C16 6.300 17 7.500 17 9.200 17 11.300 14.800 12.500 12 12.500S7 11.300 7 9.200C7 7.500 8 6.300 9.800 5.400z"/>' }, svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const STEP = { home: () => '', out: () => tr('va à la rivière'), fill: () => tr('remplit la jarre'), carry: () => tr('porte la jarre à l\'autel'), set: () => tr('attend le verdict'), fallen: () => '' };
  const send = (o, sound) => order(Object.assign({ k: 'jar' }, o), (r) => { if (r.ok) { if (sound) Sound.quest(sound); } else if (r.why) refuse(tr(r.why)); });
  function press(id) {
    if (id === 'stay') return send({ a: 'stay' }, 'give'); if (world.jar.vol) return send({ a: 'give' }, 'give'); aiming = !aiming; if (aiming) { Cards3D.cancel(); if (MFUI.placing) cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.buildMenu = false; } Sound.select();
  }
  /* A tap while the jar is in hand: the soldier under the finger, or the closest one. */
  function tap() {
    if (hitButtons(MFUI.mx, MFUI.my)) return true; let u = pickEntity(MFUI.nx, MFUI.ny); const g = pickGround(MFUI.nx, MFUI.ny); let d = 45;
    if (!jarTakes(u) && g) { u = null; for (const q of world.units) { if (!jarTakes(q)) continue; const e = groundDist(q, g.x, g.y); if (e < d) { d = e; u = q; } } }
    if (!u) { refuse(tr('Touchez une de vos créatures')); return true; } order({ k: 'jar', a: 'give', u: u.id }, (r) => { if (r.ok) { aiming = false; Sound.quest('give'); } else if (r.why) refuse(tr(r.why)); }); return true;
  }
  const lift = () => { if (shown > 0) send({ a: 'fill', n: Math.round(shown * 1000) }, 'water'); };
  /* The jar as it is, seen from the side: its belly tells how much each finger of water is worth. */
  function outline(s) { const L = [], R = []; for (let i = 0; i <= 24; i++) { const h = i / 24, w = jarWidth(s, h) * 42, y = 96 - h * 84; L.push((50 - w).toFixed(1) + ' ' + y.toFixed(1)); R.unshift((50 + w).toFixed(1) + ' ' + y.toFixed(1)); } return 'M' + L.concat(R).join('L') + 'Z'; }
  function openGauge(j) {
    level = shown = 0; const d = outline(j.shape), top = jarWidth(j.shape, 1) * 42;
    gauge.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="mftJar"><path d="${d}"/></clipPath></defs><path d="${d}" fill="#E3D2B0"/><g clip-path="url(#mftJar)"><path class="mft-water" fill="#4FB3E8" d="M-20 0q10-3 20 0t20 0 20 0 20 0 20 0 20 0 20 0V110H-20z"/></g><path d="${d}" fill="none" stroke="#5B3A22" stroke-width="3" stroke-linejoin="round"/><path d="M${(46 - top).toFixed(1)} 11h${(8 + 2 * top).toFixed(1)}" stroke="#5B3A22" stroke-width="5" stroke-linecap="round"/></svg>`
      + `<div><h2>${esc(fill(tr('{0} litres, à vue de nez'), litres(j.want)))}</h2><p>${esc(fill(tr('La jarre en contient {0}. Le courant fait bouger l\'eau.'), litres(j.cap)))}</p><input type="range" min="0" max="1000" value="0" step="1" aria-label="${esc(tr('Hauteur de l\'eau'))}"><button type="button" title="${esc(tr('Lever la jarre'))}" aria-label="${esc(tr('Lever la jarre'))}">${svg('lift')}</button></div>`;
    water = gauge.querySelector('.mft-water'); gauge.hidden = false; if (!MFUI.touch) gauge.querySelector('input').focus({ preventScroll: true });
  }
  function pour(dt) {   // the water follows the finger, and the current moves it
    const K = JAR, to = +gauge.querySelector('input').value / 1000, t = world.t * K.beat; level += (to - level) * Math.min(1, dt * K.slide);
    shown = level < 0.004 ? 0 : Math.max(0, Math.min(1, level + K.sway * Math.min(1, level * 8) * (Math.sin(t) + 0.6 * Math.sin(t * 2.3 + 1)) / 1.6)); water.setAttribute('transform', `translate(${(8 * Math.sin(t * 1.3)).toFixed(2)} ${(96 - 84 * shown).toFixed(2)})`); gauge.querySelector('button').disabled = !shown;
  }
  let last = 0, sent = null;
  /* The volunteer sets out for the first time: said once in a trial. */
  function leaves() { if (sent === world) return; sent = world; toast(tr('Un pagne, des sandales, une jarre. Il est prêt.')); MFUI.toastT = 3.5; }
  function syncJar() {
    const j = J(), now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (j && one.hidden) one.hidden = false; const fills = !!j && j.state === 'fill'; if (!fills && !gauge.hidden) gauge.hidden = true; if (!j) { aiming = false; return; }
    if (!paint) { paint = new Image(); paint.src = PAINT; }
    if (j.state !== was) { const from = was; was = j.state; if (was === 'fill') Sound.quest('water'); if (was === 'fallen' && from) { toast(tr('Le porteur est mort, et l\'eau est perdue. La jarre revient à votre Sanctuaire.')); MFUI.toastT = 4; Sound.quest('plant'); } if (was === 'set') { toast(tr('Hâpy mesure votre eau.')); MFUI.toastT = 3; Sound.quest('open'); } if (was === 'out') { spilt = 0; if (j.vol && j.tries === 1) leaves(); } }
    if (j.spilt > spilt) { spilt = j.spilt; toast(tr('Un coup reçu : un peu d\'eau est tombée.')); MFUI.toastT = 2.5; Sound.quest('water'); }
    if (fills) { if (gauge.hidden) openGauge(j); pour(dt); } if (aiming && (j.state !== 'home' || MFUI.placing || MFUI.divineMode !== null || MFUI.abilityMode !== null || Cards3D.busy())) aiming = false;
    const s = [j.state, j.stay, aiming, Math.ceil(j.left), MFI18N.getLang()].join('|'); if (s === jsig) return; jsig = s; const [ul, box] = one.children, moves = j.state === 'out' || j.state === 'carry';
    ul.innerHTML = aiming ? `<li class="is-tip">${esc(tr('Touchez une de vos créatures'))}</li>` : j.state === 'fallen' ? `<li>${esc(fill(tr('La jarre revient dans {0} s'), Math.ceil(j.left)))}</li>` : j.state === 'home' ? `<li>${esc(tr('La jarre est près de votre Sanctuaire'))}</li>` : `<li>${esc(j.vol ? tr('Le volontaire') : tr('Le porteur'))} <b>${esc(j.stay && moves ? tr('attend') : STEP[j.state]())}</b></li>`;
    const b = j.state === 'home' ? ['give', 'give', tr('Confier la jarre')] : moves ? ['stay', j.stay ? 'go' : 'stay', j.stay ? tr('Repartir') : tr('L\'arrêter là')] : null; box.hidden = !b; box.innerHTML = b ? `<button type="button" class="is-icon" data-jar="${b[0]}" aria-pressed="${b[0] === 'give' ? aiming : j.stay}" title="${esc(b[2])}" aria-label="${esc(b[2])}">${svg(b[1])}</button>` : '';
  }
  const far = () => { const j = world.jar, p = world.pails; if (p) return p.state === 'set' ? 1 : p.state !== 'offer' ? 0 : Math.max(0, Math.min(1, (p.who.x - pailSpot(world, 0).x) / (jarAltar(world) - pailSpot(world, 0).x))); if (!j || j.state !== 'carry' && j.state !== 'set') return 0; return j.state === 'set' ? 1 : Math.max(0, Math.min(1, (j.who.x - jarBank()) / (jarAltar(world) - jarBank()))); };
  const lost = () => { const j = world.jar; return !j || j.given === null ? tr('Le volontaire est mort.') : fill(tr('Hâpy a mesuré {0} litres. Il en voulait exactement {1}.'), litres(j.given), litres(j.want)); };
  /* --- The right measure, before the victory screen: its jar, painted, rises from the altar to the middle of the screen, then its light and its words --- */
  const RISE = 0.8, FULL = 1.5, LAST = 4.4, PAINT = 'assets/ui/menus/jarre.webp';   // s: at the middle ; the light ; the victory screen
  let show = null, paint = null;   // show: { el, t, step } ; paint: loaded as soon as the challenge begins
  function reveal(x, words) {
    const at = project(x, LANE_Y - SIDE, 0.6), el = document.createElement('div'); el.className = 'mft mft-measure'; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="mft-veil"></div><figure style="--x:${Math.round(at.x - window.innerWidth / 2)}px;--y:${Math.round(at.y - window.innerHeight / 2)}px"><i></i><img src="${PAINT}" alt="" draggable="false"></figure><p>${esc(words)}</p>`;
    document.body.appendChild(el); show = { el: el, t: 0, step: 0 }; el.addEventListener('click', () => { if (show && show.step > 1) show.t = LAST; }); void el.offsetWidth; el.classList.add('is-in'); Sound.quest('give');
  }
  function hide() { if (show) show.el.remove(); show = null; }
  /* At each image once the game is over. True while the measure is shown: the victory screen waits. A tap goes on, once it has been seen. */
  function finale(dt) {
    const j = world.jar, p = world.pails || j, good = !!p && world.winner === p.side; if (!p || p.shown || p.given === null) return false;
    if (!show) { if (j) reveal(jarAltar(world), good ? fill(tr('Exactement {0} litres'), litres(j.want)) : fill(tr('{0} litres, et non {1}'), litres(j.given), litres(j.want))); else reveal(jarAltar(world), fill(tr('Exactement {0} litres'), p.want)); } show.t += Math.min(dt, 0.1);
    if (show.step < 1 && show.t >= RISE) { show.step = 1; Sound.quest('water'); }
    if (show.step < 2 && show.t >= FULL) { show.step = 2; show.el.classList.add('is-full'); if (!good) show.el.classList.add('is-short'); Sound.quest(good ? 'open' : 'plant'); }
    if (show.t < LAST) return true;
    p.shown = true; hide(); return false;
  }
  const away = (p, i) => p.i === i && ['out', 'work', 'back', 'offer', 'set'].includes(p.state);
  /* Once a jar holds what the god wants: the way to his altar. */
  let osig = '';
  function syncOffer(p) {
    const i = p.hold.indexOf(p.want), go = p.state === 'offer', set = p.state === 'set', on = go || set || (p.state === 'home' && i >= 0); if (one.hidden === on) one.hidden = !on; const s = on ? [p.state, p.stay, MFI18N.getLang()].join('|') : ''; if (s === osig) return; osig = s; if (!on) return;
    if (set) { toast(tr('Hâpy mesure votre eau.')); MFUI.toastT = 3; Sound.quest('open'); } const b = set ? null : go ? ['stay', p.stay ? 'go' : 'stay', p.stay ? tr('Repartir') : tr('L\'arrêter là')] : ['offer', 'altar', tr('Porter la jarre à l\'autel')], [ul, box] = one.children;
    ul.innerHTML = go || set ? `<li>${esc(tr('Le volontaire'))} <b>${esc(set ? tr('attend le verdict') : p.stay ? tr('attend') : tr('porte la jarre à l\'autel'))}</b></li>` : `<li class="is-tip">${esc(fill(tr('Le compte est bon : {0} litres'), p.want))}</li>`;
    box.hidden = !b; box.innerHTML = b ? `<button type="button" class="is-icon${b[0] === 'offer' ? ' is-call' : ''}" data-jar="${b[0]}" title="${esc(b[2])}" aria-label="${esc(b[2])}">${svg(b[1])}</button>` : '';
  }
  function sync() {   // every frame, after the line of the trial
    syncJar();
    const p = P(), off = !p || p.state === 'offer' || p.state === 'set'; if (el.hidden !== off) el.hidden = off;   // on the way to the altar, the two rows only hide the road
    if (show) show.el.hidden = !p && !J(); if (!p) { if (!J() && !one.hidden) one.hidden = true; return; } syncOffer(p); if (!paint) { paint = new Image(); paint.src = PAINT; }
    if (p.state === 'out' && !p.trips) leaves(); if (p.trips > trips) { trips = p.trips; Sound.quest('water'); }
    const s = [p.state, p.i, p.hold.join(), MFI18N.getLang()].join('|'); if (s === sig) return; sig = s;
    const now = p.state === 'home' || p.state === 'offer' || p.state === 'set' ? '' : p.state === 'pour' ? 'pour' : p.full ? 'fill' : 'empty';   // what he is doing
    pails.forEach((row, i) => {
      const n = p.hold[i], cap = p.caps[i]; row.children[1].textContent = n + ' / ' + cap; row.classList.toggle('is-away', away(p, i)); row.setAttribute('aria-label', fill(tr('Jarre de {0}, contenant {1}'), cap, n));
      row.querySelector('g g').setAttribute('transform', 'translate(0 ' + (36 - 31 * n / cap).toFixed(1) + ')');
      row.querySelectorAll('button').forEach((b, k) => {
        const [m, word] = MOVES[k], on = now === m && p.i === i; b.firstChild.textContent = word(); b.classList.toggle('is-on', on); b.setAttribute('aria-disabled', String(!!refusal(i, m)));
        if (m === 'pour') { const t = fill(tr('Verser la jarre de {0} dans celle de {1}'), cap, p.caps[1 - i]); b.setAttribute('aria-label', t); b.title = t; }
      });
    });
  }

  /* --- Models: a jar of Nile clay, a dark band at the shoulder, two small handles, and the water in its mouth --- */
  let objs = [];
  const size = (cap) => 0.34 + cap * 0.032, TALL = 2.15;   // radius of the belly ; height, in radii
  const CLAY = [[0, 0], [0.42, 0.02], [0.8, 0.34], [1, 0.86], [0.94, 1.24], [0.62, 1.62], [0.46, 1.8], [0.5, 2.02], [0.62, 2.15], [0.52, 2.13], [0.4, 1.84]];
  function build(cap, own) {   // own: the shape of a jar unlike the others (js/pails.js)
    const SHAPE = own ? [[0, 0]].concat(Array.from({ length: 13 }, (_, i) => [jarWidth(own, i / 12), i / 12 * 1.9]), [[own.neck + 0.12, 2.15], [own.neck, 2.13], [own.neck - 0.08, 1.84]]) : CLAY, g = new THREE.Group(), r = size(cap), clay = new THREE.MeshLambertMaterial({ color: '#C4743F', side: THREE.DoubleSide });
    g.add(new THREE.Mesh(new THREE.LatheGeometry(SHAPE.map(([x, y]) => new THREE.Vector2(x * r, y * r)), 18), clay));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * (wide(SHAPE, 1.5) + 0.02), r * (wide(SHAPE, 1.26) + 0.03), r * 0.24, 18, 1, true), mat('#5A2E1C')); band.position.y = r * 1.38; g.add(band);
    for (const k of [-1, 1]) { const ear = new THREE.Mesh(new THREE.TorusGeometry(r * 0.24, r * 0.07, 6, 10), mat('#A65C30')); ear.position.set(0, r * 1.62, k * r * 0.68); ear.rotation.y = Math.PI / 2; g.add(ear); }
    const water = new THREE.Mesh(new THREE.CircleGeometry(r * 0.5, 14), new THREE.MeshLambertMaterial({ color: '#4FB3E8', emissive: '#123A52' })); water.rotation.x = -Math.PI / 2; g.add(water);
    g.traverse((m) => { if (m.isMesh && m !== water) m.castShadow = true; }); g.userData = { r: r, h: r * TALL, water: water, cap: cap, shape: SHAPE }; return g;
  }
  /* --- The one who bears it: the volunteer has empty hands and poses of his own (volontaire.glb, docs/12) ; a soldier of another rank hides his weapons. Only a jar changes the arms --- */
  let body = null;   // { o: his model on screen, l, r: shoulder, arm, forearm and hand of each side, head, fists: he keeps the arms of a soldier }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), R = new THREE.Quaternion();
  const ARM = ['UpperArm', 'Forearm', 'Hand', 'Shoulder'], bones = (model, l, s) => l.map((n) => findBone(model, n + s));
  /* The arms of a model. Each bone keeps which of its own directions looks to his left at rest, when he stands with his arms down: elbows turn about it, and the palms look along it, inwards. */
  function armsOf(model) {
    const own = new Map(); model.traverse((m) => { if (m.isSkinnedMesh) m.skeleton.bones.forEach((b, i) => own.set(b, new THREE.Quaternion().setFromRotationMatrix(M.copy(m.skeleton.boneInverses[i])))); });
    const of = (s) => { const l = bones(model, ARM, s); for (const b of l) if (b && own.has(b)) b.userData.left = square(new THREE.Vector3(1, 0, 0).applyQuaternion(own.get(b)), Y); return l; }; return { l: of('L'), r: of('R') };
  }
  function dress(u) {
    const o = U3.get(u.id); if (!o || !o.animated) return null; if (body && body.o === o) return body; undress(); const gear = [];
    o.model.traverse((m) => { if (m.isMesh && /Props/.test((m.name || '') + (m.parent ? m.parent.name || '' : ''))) { m.visible = false; gear.push(m); } });
    body = Object.assign({ o: o, head: findBone(o.model, 'Head'), gear: gear, fists: gear.length > 0, low: ['Pelvis', 'Spine', 'Neck'].map((n) => findBone(o.model, n)), legs: ['L', 'R'].map((s) => bones(o.model, ['Thigh', 'Shin', 'Foot'], s)) }, armsOf(o.model));
    if (!body.head || body.l.concat(body.r).some((b) => !b)) body = Object.assign(body, { l: null }); return body;
  }
  /* He gives the jar back: his weapons, and his own arms and legs. */
  function undress() { if (!body) return; for (const m of body.gear) m.visible = true; if (body.l) free(body.l.concat(body.r)); stand(body); body = null; }
  /* Turns a bone (its length is its own Y) towards a direction of the scene. */
  function aim(bone, dir) {
    bone.getWorldQuaternion(Q); C.copy(Y).applyQuaternion(Q); R.setFromUnitVectors(C, dir).multiply(Q);
    bone.parent.getWorldQuaternion(Q).invert(); bone.quaternion.copy(Q.multiply(R)); bone.updateMatrixWorld(true);
  }
  const at = (b) => b.getWorldPosition(new THREE.Vector3()), square = (v, n) => v.addScaledVector(n, -v.dot(n)).normalize();   // v, made square to n
  /* Two bones and a target: where the joint and the end go, the joint bending towards `pole`. */
  function bend(limb, x, y, z, pole) {
    const S = at(limb[0]), E = at(limb[1]), H = at(limb[2]), a = S.distanceTo(E), b = E.distanceTo(H);
    const to = A.set(x, y, z).sub(S), d = Math.max(Math.abs(a - b) * 1.05, Math.min(to.length(), (a + b) * 0.995)), n = to.normalize().clone(), k = (a * a - b * b + d * d) / (2 * d), side = B.copy(pole).addScaledVector(n, -pole.dot(n)).normalize();
    const mid = S.clone().addScaledVector(n, k).addScaledVector(side, Math.sqrt(Math.max(0, a * a - k * k))); return { mid: mid, end: S.clone().addScaledVector(n, d), from: S };
  }
  function reach(leg, x, y, z, pole) { const w = bend(leg, x, y, z, pole); aim(leg[0], w.mid.clone().sub(w.from).normalize()); aim(leg[1], w.end.sub(at(leg[1])).normalize()); }
  const F = new THREE.Vector3(1, 0, 0), L = new THREE.Vector3(0, 0, -1), OUT = new THREE.Vector3();   // where he faces, and his left
  const from = (v, f, l, y) => new THREE.Vector3(v.x + F.x * f + L.x * l, v.y + y, v.z + F.z * f + L.z * l);
  /* The clips only write a bone when it moves: an arm set by hand is given back to them first, or one frame would pile up on the other. */
  function free(arm) { for (const b of arm) { const u = b.userData; if (!u.put || !b.quaternion.equals(u.put)) u.clip = b.quaternion.clone(); else b.quaternion.copy(u.clip); u.put = null; b.updateMatrixWorld(true); } }
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3();
  const basis = (y, x) => { X.copy(x).addScaledVector(y, -x.dot(y)).normalize(); Z.crossVectors(X, y); return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, y, Z)); };
  /* The turn of a bone whose length goes along y, and whose left side (armsOf) is as near as can be to x. */
  const frame = (b, y, x) => basis(y, x).multiply(basis(Y, b.userData.left).invert());
  function set(b, q) { b.parent.getWorldQuaternion(Q).invert(); b.quaternion.copy(Q.multiply(q)); b.updateMatrixWorld(true); }
  /* A whole arm, twist included. s: 1 for the left one ; wrist: where it goes ; along: where the fingers point ; palm: where the palm looks ; lift: how far the shoulder follows, in radians.
   * The forearm takes half of the turn of the hand, as a real one does. */
  function place(arm, s, wrist, pole, along, palm, lift) {
    if (lift) { const b = arm[3]; b.getWorldQuaternion(R); set(b, new THREE.Quaternion().setFromAxisAngle(F, -s * lift).multiply(R)); }
    const w = bend(arm, wrist.x, wrist.y, wrist.z, pole), u = w.mid.clone().sub(w.from).normalize(), f = w.end.clone().sub(w.mid).normalize(), h = new THREE.Vector3().crossVectors(f, u).normalize();
    set(arm[0], frame(arm[0], u, h)); const x = palm.clone().multiplyScalar(-s), low = frame(arm[1], f, h), turned = frame(arm[1], f, x);
    set(arm[1], low.slerp(turned, 0.5)); set(arm[2], frame(arm[2], along, x)); for (const b of arm) b.userData.put = b.quaternion.clone();
  }
  /* The outline of a jar: how wide it is at this height, both in the units of its shape. */
  function wide(shape, y) { for (let i = 1; i < shape.length; i++) { const [r0, y0] = shape[i - 1], [r1, y1] = shape[i]; if (y <= y1 && y1 > y0) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0)); } return shape[shape.length - 1][0]; }
  const LOW = 0.12, WIDE = 0.86;   // the lowest place for a hand on a jar, and its belly
  /* A hand flat on the jar, on this side of him: as high on its belly as the arm goes with the elbow still bent. o: the jar, or anything with a shape and a radius ; up: it is on his head. */
  function hold(arm, s, o, up) {
    const D = o.userData, k = arm[0].getWorldScale(C).x, r = D.r * o.scale.x, q = o.getWorldQuaternion(new THREE.Quaternion()), back = q.clone().invert(), lift = up ? 0.38 : 0;
    const out = L.clone().multiplyScalar(s).addScaledVector(F, up ? 0.3 : -0.15).applyQuaternion(back).setY(0).normalize(), S = at(arm[0]), arms = at(arm[1]).distanceTo(S) + at(arm[1]).distanceTo(at(arm[2])); if (up) S.y += 0.05 * k;
    for (let y = D.top || WIDE; ; y -= 0.08) {
      const y0 = Math.max(LOW, y), w = wide(D.shape, y0), slope = (wide(D.shape, y0 + 0.08) - wide(D.shape, y0 - 0.08)) / 0.16;
      const along = out.clone().multiplyScalar(slope).setY(1).normalize().applyQuaternion(q), palm = out.clone().negate().setY(slope).normalize().applyQuaternion(q);   // up its side, and into the clay
      const spot = out.clone().multiplyScalar(w * r).setY(y0 * r).applyQuaternion(q).add(o.position), wrist = spot.addScaledVector(palm, -0.03 * k);
      if (!up) square(along.lerp(F, 0.75), palm);                                                       // held in front of him: the fingers point forward
      wrist.addScaledVector(along, -0.1 * k); if (y0 > LOW && wrist.distanceTo(S) > arms * 0.93) continue;
      place(arm, s, wrist, up ? OUT.copy(L).multiplyScalar(s).addScaledVector(F, 0.45) : OUT.copy(L).multiplyScalar(s * 0.7).addScaledVector(F, -0.5).setY(-0.6), along, palm, lift); return;
    }
  }
  /* Down on his knees over the water, his feet where they were: the hips go down and back, the back leans, the head stays up. */
  const squat = (m) => !!m.low && m.low.every(Boolean) && m.legs.every((l) => l.every(Boolean));
  function stand(m) { if (!m.down) return; m.down = false; const p = m.low[0]; if (p.userData.at && p.position.equals(p.userData.set)) p.position.copy(p.userData.at); free(m.low.concat(...m.legs)); }
  const tip = (b, a) => { b.getWorldQuaternion(R); set(b, new THREE.Quaternion().setFromAxisAngle(L, a).multiply(R)); };   // forward
  function crouch(m) {
    if (!squat(m)) return; stand(m); m.down = true; const p = m.low[0], k = p.getWorldScale(C).x, all = m.low.concat(...m.legs); free(all);
    const feet = m.legs.map((l) => [at(l[2]), l[2].getWorldQuaternion(new THREE.Quaternion())]), to = from(at(p), -0.2 * k, 0, -0.32 * k); p.userData.at = p.position.clone(); p.position.copy(p.parent.worldToLocal(to)); p.userData.set = p.position.clone(); p.updateMatrixWorld(true);
    tip(p, 0.2); tip(m.low[1], 0.48); tip(m.low[2], -0.42); m.legs.forEach((l, i) => { const [a, q] = feet[i]; reach(l, a.x, a.y, a.z, OUT.copy(F)); set(l[2], q); });
    for (const b of all) b.userData.put = b.quaternion.clone();
  }
  /* The jar in front of him, its mouth over the water: tilt, in radians. */
  function dip(m, o, tilt) { if (m.l) { stand(m); crouch(m); } o.position.copy(from(m.o.group.position, 0.42, 0, m.down ? 0.65 : 0.75)); o.rotation.set(0, Math.atan2(-F.z, F.x), 0); o.rotateZ(-tilt); o.updateMatrixWorld(true); if (m.l) pose(m, o, false); }
  /* A soldier without his weapons, and nothing in his hands: his arms hang. */
  function hang(arm, s) { const S = at(arm[0]), k = arm[0].getWorldScale(C).x, palm = L.clone().multiplyScalar(-s); place(arm, s, from(S, 0.04 * k, s * 0.07 * k, -0.53 * k), OUT.copy(F).negate(), square(from(new THREE.Vector3(), 0.1, 0, -1), palm), palm, 0); }
  /* After the animations of the frame. `jar`: the one he holds, or null ; `up`: on his head. */
  function pose(m, jar, up) { if (up || !jar) stand(m); arms(m, jar, up); }
  function arms(m, jar, up) { for (const [arm, s] of [[m.l, 1], [m.r, -1]]) { free(arm); if (jar) hold(arm, s, jar, up); else if (m.fists) hang(arm, s); } }
  /* A tray on the head of the volunteer of Ra (js3d/feats3d.js). u: his unit, or null once it is laid down ; y: its height ; r: its radius. */
  const TRAY = new THREE.Object3D(); TRAY.userData = { shape: [[0, 0], [1, 0.12], [1, 0.3]], top: 0.12 };
  function tray(u, y, r) { if (!u) { undress(); return; } const m = dress(u); if (!m || !m.l) return; facing(m); TRAY.userData.r = r; TRAY.position.copy(at(m.head)).setY(y); TRAY.updateMatrixWorld(true); arms(m, TRAY, true); }
  function facing(m) { const y = m.o.model.rotation.y - m.o.faceOffset; F.set(Math.sin(y), 0, Math.cos(y)); L.set(F.z, 0, -F.x); m.o.model.updateWorldMatrix(true, true); }
  /* The same for a model of the temple, k times as large. b: from limbs() ; yaw: where it faces ; bend: 0 to 1, how far the knees are bent, the feet staying where they are ; hold: a thing with the outline of a jar, held in front of him where it is. */
  const limbs = (model) => { return Object.assign(armsOf(model), { model: model, legs: ['L', 'R'].map((s) => bones(model, ['Thigh', 'Shin', 'Foot'], s)), head: findBone(model, 'Head') }); };
  function carry(b, yaw, jar, o) {
    F.set(Math.sin(yaw), 0, Math.cos(yaw)); L.set(F.z, 0, -F.x); b.model.position.y = 0; b.model.updateWorldMatrix(true, true); b.legs.forEach(free);
    if (o.bend > 0) { const feet = b.legs.map((l) => [l[2].getWorldPosition(new THREE.Vector3()), l[2].getWorldQuaternion(new THREE.Quaternion())]); b.model.position.y = -0.17 * o.bend; b.model.updateWorldMatrix(true, true); b.legs.forEach((l, i) => { const [p, q] = feet[i]; reach(l, p.x, p.y, p.z, OUT.copy(F)); l[2].parent.getWorldQuaternion(Q).invert(); l[2].quaternion.copy(Q.multiply(q)); l[2].updateMatrixWorld(true); l.forEach((n) => { n.userData.put = n.quaternion.clone(); }); }); }
    if (jar) { b.head.getWorldPosition(A); jar.position.copy(A).setY(A.y + HEAD * o.k); jar.rotation.z = o.lean || 0; jar.updateMatrixWorld(true); arms(b, jar, true); }
    else { arms(b, o.hold || null, false); if (o.reach) place(b.r, -1, from(at(b.r[0]), o.reach[0], -0.05, o.reach[1]), OUT.copy(L).negate().setY(-0.8), from(new THREE.Vector3(), 0.6, 0, 0.8).normalize(), L.clone(), 0.1); }
  }
  const HEAD = 0.35;   // from the bone of the head to its top
  const SIDE = 34;   // from the middle of the road: beside it, where nobody walks
  let single = null, altar = null, kit = null, asked = false;
  /* The one jar, wherever it is, and the altar of the god. */
  function jarScene() {
    const j = world && world.jar; if (!j && single) single.visible = false; if (j && body && (!j.who || U3.get(j.who.id) !== body.o)) undress(); if (!j && !(world && world.pails)) { if (altar) altar.visible = false; return; }
    if (!asked) { asked = true; Temple3D.sculpted().then((l) => { kit = l; }, () => { asked = false; }); } if (!altar && kit) { altar = Temple3D.take(kit[0], 'autel'); altar.scale.setScalar(1.35); scene.add(altar); } if (altar) { altar.visible = true; altar.position.set(wx(jarAltar(world)), 0.02, wz(LANE_Y)); } if (!j) return;
    if (!single || single.userData.made !== j.shape) { if (single) scene.remove(single); single = build(6, j.shape); single.userData.made = j.shape; scene.add(single); } const o = single, D = o.userData, u = j.who, m = u && !u.dead ? dress(u) : null; o.visible = true; o.rotation.set(0, 0, 0);
    D.water.visible = j.hold > 0; D.water.position.y = D.r * 1.9 * Math.max(0.1, jarLevel(j, j.hold)); D.water.scale.setScalar(Math.max(0.4, jarWidth(j.shape, jarLevel(j, j.hold)) * 1.9));
    if (m) facing(m);
    if (j.state === 'set') { o.position.set(wx(jarAltar(world)), TOP, wz(LANE_Y)); if (m && m.l) pose(m, null, false); }
    else if (j.state === 'home') { const at = jarHome(world); o.position.set(wx(at.x + (j.vol ? PAILS.gap : 0)), 0, wz(LANE_Y - SIDE)); if (m && m.l) pose(m, null, false); }
    else if (m && j.state === 'fill') dip(m, o, 1.1);
    else if (m) { if (m.head) { m.head.getWorldPosition(A); B.copy(Y).applyQuaternion(m.head.getWorldQuaternion(Q)); o.position.copy(A).addScaledVector(m.l ? B : Y, HEAD); } else o.position.copy(m.o.group.position).setY(m.o.group.position.y + (m.o.fxSize ? m.o.fxSize.mid + m.o.fxSize.h / 2 : 2)); if (m.l) pose(m, o, true); }
    else if (j.state === 'fallen' && j.at) { o.position.set(wx(j.at.x), D.r * 0.9, wz(j.at.y)); o.rotation.z = 1.75; }
  }
  const TOP = 0.95;   // where the jar stands on the altar
  function scene_() {
    jarScene(); const p = world && world.pails; if (!p) { for (const o of objs) o.visible = false; if (!world || !(world.jar || world.feat)) body = null; return; }
    const u = p.who, m = u && !u.dead ? dress(u) : null, up = p.state === 'out' || p.state === 'back' || p.state === 'offer';
    if (m) facing(m);
    p.caps.forEach((cap, i) => {
      let o = objs[i]; if (!o || o.userData.cap !== cap) { if (o) scene.remove(o); o = objs[i] = build(cap); scene.add(o); } o.visible = true;
      const D = o.userData, k = p.hold[i] / cap; D.water.visible = k > 0; D.water.position.y = D.r * (1.72 + 0.36 * k); o.rotation.set(0, 0, 0);
      if (p.state === 'set' && p.i === i) o.position.set(wx(jarAltar(world)), TOP, wz(LANE_Y));
      else if (m && m.l && away(p, i)) {
        if (p.state === 'work') dip(m, o, p.full ? 1.1 : 1.9);   // held out over the water: tipped over to empty it, laid down to fill it
        else { m.head.getWorldPosition(A); B.copy(Y).applyQuaternion(m.head.getWorldQuaternion(Q)); o.position.copy(A).addScaledVector(B, HEAD); }
      } else {
        const at = pailSpot(world, i); o.position.set(wx(at.x), 0, wz(LANE_Y - SIDE));
        if (p.state === 'pour' && p.i === i) { o.rotation.z = (i ? 1 : -1) * 1.9; o.position.x = wx(pailSpot(world, 1 - i).x) + (i ? 1 : -1) * D.r * 1.9; o.position.y = size(p.caps[1 - i]) * TALL + D.r * 1.5; }
      }
    });
    if (m && m.l && p.state !== 'work') pose(m, up ? objs[p.i] : null, up);
  }
  /* What each jar holds, above it, and where the volunteer is. */
  function marks(g) {
    const j = J(); if (j) { g.save(); g.textAlign = 'center'; g.font = '700 15px Alegreya Sans, sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(24,16,26,.85)'; g.fillStyle = '#EAF7FF'; const put = (s, x, y, h) => { const q = project(x, y, h); if (!q.vis) return; g.strokeText(s, q.x, q.y); g.fillText(s, q.x, q.y); }; if (j.state !== 'set') put(fill(tr('{0} litres'), litres(j.want)), jarAltar(world), LANE_Y, 3.4); if (j.who && !j.who.dead && j.state !== 'set') { const v = unitVis(j.who); put(j.vol ? tr('Volontaire') : tr('Le porteur'), v.x, v.y, j.state === 'home' ? 3.1 : 4.3); } g.restore(); }
    const p = P(); if (!p) return; g.save(); g.textAlign = 'center'; g.font = '700 15px Alegreya Sans, sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(24,16,26,.85)'; g.fillStyle = '#EAF7FF';
    const text = (s, x, y, h) => { const q = project(x, y, h); if (!q.vis) return; g.strokeText(s, q.x, q.y); g.fillText(s, q.x, q.y); };
    if (p.state === 'offer' || p.state === 'home') text(fill(tr('{0} litres'), p.want), jarAltar(world), LANE_Y, 3.4);
    p.caps.forEach((cap, i) => { if (p.state === 'set' && p.i === i) return; const u = p.who, v = !u.dead && away(p, i) ? unitVis(u) : null, s = p.hold[i] + ' / ' + cap; if (v) text(s, v.x, v.y, p.state === 'work' ? 3.1 : 4.3); else text(s, pailSpot(world, i).x, LANE_Y - SIDE, 1.9); });
    if (!p.who.dead && !['out', 'work', 'back', 'offer', 'set'].includes(p.state)) { const v = unitVis(p.who); text(tr('Volontaire'), v.x, v.y, 3.1); } g.restore();
  }
  return { vase: build, limbs: limbs, carry: carry, tray: tray, VASE: VASE, init: init, sync: sync, finale: finale, scene: scene_, marks: marks, tap: tap, lost: lost, far: far, aiming: () => aiming, stop: () => { const on = aiming; aiming = false; return on; }, reset: function () { sig = jsig = osig = was = ''; trips = spilt = 0; aiming = false; body = null; hide(); } };
})();
