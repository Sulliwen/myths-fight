/* =====================================================================
 * Myths Fight 3D — judgement3d.js
 * « Le Jugement » (docs/20): the golden apple on the road, its line in the top left corner, and the page where three goddesses plead for it.
 * Rules: js/judgement.js. What the choice brings against Eris is told by js3d/trials-ui.js.
 * ===================================================================== */
const Judgement3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);
  let root = null, el, p, note, bar, last = '', ended = 0, lost = 0, sig = '';
  const A = () => (MFUI.mode === 'play' && world.apple && modelsReady() ? world.apple : null);

  /* --- Line: nothing before the apple falls, Eris does not announce herself --- */
  function init() {
    root = document.createElement('div'); root.className = 'mft is-oar'; root.hidden = true;
    root.innerHTML = '<div class="mft-oar has-way"><div><p></p><small></small></div><i aria-hidden="true"><b></b></i></div>';
    el = root.firstChild; p = el.querySelector('p'); note = el.querySelector('small'); bar = el.querySelector('b'); document.body.appendChild(root);
  }
  const say = (text) => { toast(text); MFUI.toastT = 5; };
  function words(a) {
    if (a.state === 'done') return [tr("La pomme d'or est à vous"), tr('Trois déesses la veulent. Elles vous attendent au menu.')];
    if (a.state === 'wait') return [tr("La pomme d'or"), fill(tr('Éris la relance dans {0} s'), Math.ceil(a.left))];
    const left = a.need - a.held;
    return [tr("La pomme d'or"), a.mine && a.foes ? tr('Disputée : chassez l\'ennemi du cercle') : a.foes ? tr("L'ennemi la tient !") : a.mine ? fill(tr('Encore {0} s à tenir le cercle'), Math.ceil(left)) : tr('Amenez vos créatures dans le cercle')];
  }
  function sync() {
    const a = A(), show = !!a && (a.state === 'here' || (a.state === 'wait' && a.lost > 0) || (a.state === 'done' && (last !== 'done' || performance.now() - ended < 9000)));
    if (root.hidden === show) root.hidden = !show; document.body.classList.toggle('is-apple', show);
    if (!a) return;
    if (a.state !== last) {
      if (a.state === 'here') { say(a.lost ? tr('Éris relance sa pomme !') : tr("« À la plus belle ! » Éris jette une pomme d'or au milieu de la route.")); Sound.quest('jugement'); }
      else if (a.state === 'done') { ended = performance.now(); Sound.quest('won'); }
      last = a.state;
    }
    if (a.lost > lost) { lost = a.lost; say(tr("L'ennemi a gardé la pomme trop longtemps : Éris la reprend.")); }
    const W = words(a), s = W.join('|'); if (s !== sig) { sig = s; p.textContent = W[0]; note.textContent = W[1]; note.classList.toggle('is-soon', !!a.foes && a.state === 'here'); }
    bar.style.transform = `scaleX(${(a.state === 'done' ? 1 : Math.max(0, a.held / a.need)).toFixed(3)})`;
  }

  /* --- Model: a golden apple that turns above the road --- */
  let obj = null;
  function build() {
    const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#E9A21F', emissive: '#A85F00', emissiveIntensity: 0.55, metalness: 0.35, roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.72], [0.3, -0.78], [0.62, -0.52], [0.82, -0.02], [0.78, 0.4], [0.5, 0.68], [0.2, 0.62], [0, 0.46]].map((v) => new THREE.Vector2(v[0], v[1])), 14), gold);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.55, 6), mat('#6B4A2A')); stem.position.y = 0.78; stem.rotation.z = -0.25;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat('#6FAE4A')); leaf.scale.set(1, 0.16, 0.5); leaf.position.set(0.34, 0.95, 0); leaf.rotation.z = 0.5;
    g.add(body, stem, leaf); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); g.scale.setScalar(1.15); return g;
  }
  let fell = 0;
  function drawModel(t) {
    const a = world.apple, on = !!a && a.state === 'here';
    if (!on) { fell = 0; if (obj) obj.visible = false; return; }
    if (!obj) { obj = build(); scene.add(obj); } if (!fell) fell = t;
    const k = Math.min(1, Math.max(0, t - fell) / 0.7); obj.visible = true; obj.position.set(wx(a.x), 2.2 + (1 - k * k) * 14 + Math.sin(t * 2) * 0.15, wz(a.y)); obj.rotation.set(0.12, t * 0.9, 0);
  }
  /* The circle to hold, over the scene: it fills with gold for the player, with red for the enemy. */
  function marks(g) {
    const a = A(); if (!a || a.state !== 'here') return;
    const N = 48, at = (i) => { const w = -Math.PI / 2 + i / N * 6.2832; return project(a.x + Math.cos(w) * JUDGE.r, a.y + Math.sin(w) * JUDGE.r / 0.7 * 0.55, 0.05); };
    const arc = (n, style, width) => { g.beginPath(); for (let i = 0; i <= n; i++) { const q = at(i); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); } g.strokeStyle = style; g.lineWidth = width; g.stroke(); };
    g.save(); g.lineCap = 'round'; arc(N, 'rgba(24,16,26,.55)', 7); arc(N, 'rgba(255,217,122,.55)', 3);
    const f = a.held >= 0 ? a.held / a.need : -a.held / JUDGE.lose; if (f > 0.01) arc(Math.max(1, Math.round(N * Math.min(1, f))), a.held >= 0 ? '#FFC93C' : '#E0482E', 6);
    g.restore();
  }

  /* --- The Judgement: three pleas, one apple --- */
  const helped = () => MFQuests.count('egide') > 0;
  const G = () => JUDGE.goddesses, pct = (v) => Math.round(Math.abs(v - 1) * 100);
  /* id → name, medallion, plea, what she gives, what she does when another is chosen. */
  const WHO = {
    hera: { name: () => tr('Héra'), plea: () => tr('« Je suis la reine des dieux. Je fais les rois, et je leur donne de quoi régner. »'),
      gives: () => fill(tr("Elle détourne vers vous {0} or par seconde de l'or d'Éris."), G().hera.gold), spite: () => fill(tr('Héra verse à Éris {0} or de plus par seconde.'), G().hera.tribute) },
    athena: { name: () => tr('Athéna'), plea: () => (helped() ? tr('« Vous avez déjà eu mon aide contre mon père. Vous en souvenez-vous ? »') : tr('« Les cités que je protège ne tombent pas. La vôtre peut en être. »')),
      gives: () => fill(tr('Vos créatures frappent {0} % plus fort. Elles et votre Sanctuaire subissent {1} % de dégâts en moins.'), pct(G().athena.might), pct(G().athena.guard)), spite: () => fill(tr("Athéna rend les créatures d'Éris {0} % plus fortes."), pct(G().athena.wrath)) },
    aphrodite: { name: () => tr('Aphrodite'), plea: () => tr("« On ne se bat pas quand on aime. Laissez-moi m'occuper de ses pommes. »"),
      gives: () => fill(tr("Les pommes d'Éris ne sèment plus la dispute : ses créatures alentour baissent les armes {0} s."), G().aphrodite.charm), spite: () => fill(tr("Aphrodite fait durer {0} s de plus les disputes de vos troupes."), G().aphrodite.longer) },
  };
  for (const id in WHO) WHO[id].face = `<img src="assets/ui/menus/${id}.jpg" alt="" draggable="false">`;
  const IDS = Object.keys(WHO), others = (id) => IDS.filter((k) => k !== id);
  let pick = '';
  function page() {
    return '<div class="mfm-bg"><img src="assets/ui/menus/bg-olympe.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page">'
      + `<main class="mfj"><header><h1>${esc(tr('Le Jugement'))}</h1><p>${esc(tr("« À la plus belle », dit la pomme d'or. Trois déesses la réclament. À qui la donnez-vous ?"))}</p></header>`
      + `<div class="mfj-three">${IDS.map((id) => `<button type="button" data-act="judge" data-id="${id}" aria-pressed="${id === pick}"><span class="mfj-face">${WHO[id].face}</span><b>${esc(WHO[id].name())}</b><q>${esc(WHO[id].plea().replace(/^«\s*|\s*»$/g, ''))}</q><span class="mfj-gives">${esc(WHO[id].gives())}</span></button>`).join('')}</div>`
      + `<footer><p aria-live="polite">${pick ? `<b>${esc(tr('Les deux autres se vengeront :'))}</b> ${esc(others(pick).map((k) => WHO[k].spite()).join(' '))}` : esc(tr('Celle que vous choisirez vous aidera contre Éris. Les deux autres ne vous le pardonneront pas.'))}</p><button type="button" class="mfm-play" data-act="judge-give"${pick ? '' : ' disabled'}>${esc(pick ? fill(tr('Donner la pomme à {0}'), WHO[pick].name()) : tr('Choisissez une déesse'))}</button></footer></main></div>`;
  }
  /* True: the page is to be drawn again. */
  function act(name, id) {
    if (name === 'judge') { if (!WHO[id] || id === pick) return false; pick = id; Sound.select(); return true; }
    if (!pick) return false;
    MFQuests.choose('jugement', pick); pick = ''; Trials3D.unveil(); MFUI.mode = 'defis'; return false;
  }
  return { init: init, sync: sync, scene: drawModel, marks: marks, page: page, act: act, who: (id) => WHO[id], others: others,
    reset: function () { last = ''; lost = world.apple ? world.apple.lost : 0; sig = ''; fell = 0; } };
})();
