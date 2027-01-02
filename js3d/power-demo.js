/* =====================================================================
 * Divine powers shown in the 3D gallery (docs/07): the real game, without its interface, plays one power over and over
 * on a small staged fight. Loaded only by `index.html?pouvoir=<pantheon>.<power>[&niveau=n]` (viewer.html opens it in a frame).
 *
 * A scene only sets creatures and gives orders through js/sim.js, so what is seen is always the power of the game.
 * One entry per `behavior` (test/galerie-pouvoirs.test.js plays them all). A new power without an entry gets DEFAULT.
 * ===================================================================== */
window.PowerDemo = (() => {
  const START = 0.8, REST = 1.8, LONGEST = 26;   // seconds before the power, after its end, and at most
  /* n creatures standing in the road. o: gap between them, hp, speed, wound (share of health left) */
  function troop(w, side, creatureId, n, x, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      if (!spawnUnit(w, { side: side, x: x, creatureId: creatureId, rankNum: 1 })) return;
      const u = w.units[w.units.length - 1];
      u.x = x + i * (o.gap || 9) * (side === 'left' ? -1 : 1); u.maxHp = o.hp || 900; u.hp = u.maxHp * (o.wound || 1); u.speed = o.speed == null ? 3 : o.speed;
    }
  }
  const OWN = { olympe: 'oly_hoplite', asgard: 'asg_berserker', khemet: 'khe_chacal', svarga: 'sva_rakshasa' };
  const foes = (n, x, o) => (w) => troop(w, 'right', OWN[w.players.right.faction], n, x, o);
  const own = (w, n, x, o) => troop(w, 'left', OWN[w.players.left.faction], n, x, o);
  const running = (w, kind) => activePower(w, 'left', kind);
  const every = (S, seconds) => { if (S.t < (S.next || 0)) return false; S.next = S.t + seconds; return true; };

  /* Every `seconds`, the k-th enemy deals some harm to one of ours. */
  const wound = (w, seconds, harm) => { if (Math.floor(w.t / seconds) === Math.floor((w.t - 1 / 60) / seconds)) return; const mine = w.units.filter(u => u.side === 'left' && !u.dead); w.units.filter(u => u.side === 'right' && !u.dead).forEach((u, k) => { if (mine.length) damage(w, mine[k % mine.length], harm(k), 'magie', u); }); };

  /* set(w): the creatures ; at: where the power is cast ; view: [centre, width in metres] ; then(w, p, idx, S): orders given while
   * it runs, S.t = seconds since the cast ; off: seconds before a toggle is switched off */
  const DEFAULT = { set: foes(8, 445), at: 475, view: [470, 46] };
  const SCENES = {
    foudre:   { set: foes(7, 450), at: 475, view: [470, 40] },
    orage:    { set: foes(9, 440), at: 475, view: [470, 44] },
    tempete:  { set: foes(16, 370, { gap: 14, hp: 3000 }), at: 475, view: [475, 60] },
    tsunami:  { set: foes(10, 120, { gap: 26 }), at: 0, view: [150, 56], follow: (w) => w.waves.length ? w.waves[0].x : null },
    thorfall: { set: foes(8, 450), at: 475, view: [470, 40] },
    thorchain: { set: (w) => { foes(4, 455, { hp: 1500 })(w); foes(5, 530, { gap: 45, hp: 1500 })(w); }, at: 470, view: [560, 58] },
    mjolnir:  { set: foes(9, 330, { gap: 26, hp: 1500 }), at: 480, view: [270, 66],
      then: (w, p, i, S) => { const h = running(w, 'mjolnir'); if (h && h.phase === 'stuck' && !S.back) S.back = S.t + 3; if (h && S.back && S.t >= S.back && h.phase === 'stuck') castDivine(w, p, i, 0, 0); } },
    elus:     { set: (w) => { own(w, 6, 190, { gap: 12, speed: 0 }); foes(6, 330, { hp: 500 })(w); }, at: 0, view: [175, 56],
      then: (w, p, i, S) => {
        const o = running(w, 'elus'); if (!o || o.phase !== 'open' || !every(S, 0.35)) return;
        const u = S.t > 0.6 && w.units.find(v => v.side === 'left' && !v.dead && !v.spectral); if (u) damage(w, u, u.hp * 2, 'contondant'); else if (S.t > 5) castDivine(w, p, i, 0, 0);
      } },
    gleipnir: { set: foes(6, 440, { gap: 14 }), at: 475, view: [470, 40],
      then: (w, p, i, S) => { if (S.t > 1.5 && !S.blow) { S.blow = true; const u = w.units.find(v => v.side === 'right' && !v.dead); if (u) damage(w, u, 200, 'contondant'); } if (S.t > 3.5 && !S.pull) { S.pull = true; castDivine(w, p, i, 0, 0); } } },
    ra_burn:  { set: foes(7, 150, { gap: 14, hp: 6000 }), view: [110, 50], off: 6 },
    ra_perch: { set: (w) => { const p = w.players.left; p.gold = 9999; const r = buyBuilding(w, p, 'khe_tour'); if (r.ok) r.b.x = 330; foes(8, 400, { gap: 12, hp: 6000 })(w); }, view: [250, 66], off: 9,
      then: (w, p, i, S) => { const b = w.buildings.find(e => e.side === 'left' && e.type === 'tower'); if (b && !S.sent) S.sent = movePerch(w, p, b).ok; } },
    ra_zenith: { set: foes(14, 400, { gap: 12, hp: 2500, speed: 2 }), at: 420, view: [400, 66],
      then: (w, p, i, S) => { const o = running(w, 'ra_zenith'); if (!o || o.phase !== 'burn') return; if (!S.far) { S.far = true; S.from = S.t; castDivine(w, p, i, 560, LANE_Y); } else if (S.t > S.from + 6) lowerSun(w, p); } },
    osiris_ward: { set: (w) => { own(w, 6, 175, { hp: 2500 }); foes(6, 190, { hp: 2500 })(w); }, view: [110, 50], off: 7 },
    pesee:    { set: (w) => { own(w, 6, 450, { hp: 6000 }); foes(6, 465, { hp: 6000 })(w); }, at: 465, view: [460, 40], off: 11 },
    pesee_each: { set: (w) => { own(w, 6, 450, { hp: 9000 }); foes(6, 465, { hp: 700, gap: 15 })(w); }, at: 0, view: [470, 42], off: 13,   // each enemy wounds at its own pace
      then: (w) => wound(w, 0.25, (k) => 20 + 26 * k) },
    pesee_line: { set: (w) => { own(w, 6, 450, { hp: 9000 }); foes(4, 465, { hp: 900, gap: 14 })(w); troop(w, 'right', FACTIONS[w.players.right.faction].lineages[1].creatureId, 3, 472, { hp: 900, gap: 14 }); }, at: 0, view: [460, 46], off: 17,
      then: (w) => wound(w, 0.25, (k) => 30 + 8 * k) },
    crue:     { set: (w) => { own(w, 6, 110, { hp: 900, wound: 0.4, speed: 6 }); foes(6, 170, { gap: 12 })(w); }, view: [115, 52], off: 8 },
    vajra:    { set: (w) => { own(w, 5, 450, { hp: 2000, wound: 0.5 }); foes(7, 465, { hp: 2500 })(w); }, at: 470, view: [465, 42] },
    agni:     { set: foes(14, 440, { gap: 7, speed: 1 }), at: 475, view: [472, 40],
      then: (w, p, i, S) => { const o = running(w, 'agni'); if (!o || S.t < 1 || S.t > 5 || !every(S, 0.5)) return; const u = foesOf(w, 'left').find(v => groundDist(v, o.x, o.y) < o.r); if (u) damage(w, u, u.hp * 2, 'magie'); } },
    tandava:  { set: foes(12, 430, { gap: 8, hp: 1500, speed: 1 }), at: 475, view: [472, 44],
      then: (w, p, i) => { const o = running(w, 'tandava'); if (o && o.next != null && o.next <= 0.04) castDivine(w, p, i, 0, 0); } },
    discorde: { set: foes(9, 445, { gap: 8, hp: 420, speed: 2 }), at: 475, view: [472, 42] },
    sekhmet:  { set: (w) => { own(w, 7, 450, { hp: 2500, wound: 0.6 }); foes(9, 465, { hp: 260 })(w); }, view: [458, 44], off: 9 },
    vishnou:  { set: (w) => { foes(6, 230, { hp: 1500, speed: 14 })(w); foes(8, 360, { gap: 18, hp: 1500, speed: 14 })(w); }, at: 210, view: [360, 78],
      then: (w, p, i, S) => { const o = running(w, 'vishnou'); if (o && o.phase === 'stride' && every(S, 1.1) && S.t > 0.8) castDivine(w, p, i, o.x + 125, LANE_Y);
        if (!o || o.phase !== 'hold' || !every(S, 0.9)) return;   // waves arriving on the last step, then on the first one
        if (S.t > 6 && !S.near) { S.near = true; castDivine(w, p, i, o.steps[0].x, LANE_Y); }
        spawnUnit(w, { type: 'recruit', side: 'left', x: 60, creatureId: OWN.svarga, rankNum: 1 }); } },
    durga:    { set: (w) => { own(w, 1, 442, { hp: 4000 }); troop(w, 'left', 'sva_gandharva', 1, 436, { hp: 1500 }); own(w, 7, 428, { gap: 5, hp: 1500 }); foes(9, 486, { hp: 1100, gap: 7, speed: 5 })(w); }, at: 442, view: [462, 42] },   // one of them is an archer: she shoots first, then fights
    brahma:   { set: (w) => { own(w, 1, 462, { hp: 3000, wound: 0.5 }); foes(8, 474, { gap: 6, hp: 2500 })(w); }, at: 462, view: [466, 38] },
    brahma_field: { set: (w) => { own(w, 7, 462, { gap: 7, hp: 3000, wound: 0.5 }); foes(8, 474, { gap: 6, hp: 2500 })(w); }, at: 445, view: [460, 46] },
    brahma_rod: { set: (w) => { own(w, 7, 462, { gap: 7, hp: 3000, wound: 0.5 }); foes(9, 474, { gap: 6, hp: 700 })(w); }, at: 445, view: [460, 46] },
  };

  /* --- staging: pure simulation, shared with the test --- */
  function open(id) {   // 'asgard.thorfall' → its pantheon, slot and scene, or null
    const [faction, power] = String(id).split('.'), idx = FACTIONS[faction] ? FACTIONS[faction].powers.findIndex(d => d.id === power) : -1; if (idx < 0) return null;
    const def = FACTIONS[faction].powers[idx]; return { faction: faction, foe: faction === 'olympe' ? 'khemet' : 'olympe', idx: idx, def: def, scene: SCENES[def.behavior] || DEFAULT };
  }
  function stage(D, w, level) {   // sets the players and creatures ; returns the state of this run
    const p = w.players.left, lvl = level || CFG.powerUp.maxLvl;
    w.fog = false; p.unlocked = p.unlocked.map(() => true); p.faveurLvl = 9; p.powerLvls[D.idx] = lvl - 1;
    D.scene.set(w); return { clock: 0, t: 0, cast: false, ended: 0 };
  }
  function step(D, w, S, dt) {   // after updateWorld ; true when the run is over
    const p = w.players.left, d = D.def, scene = D.scene, toggle = d.mode === 'toggle'; p.faveur = faveurMax(p); S.clock += dt;
    if (S.clock < START) return false;
    if (!S.cast) { S.cast = true; S.ok = toggle ? toggleDivine(w, p, D.idx, scene.at, LANE_Y).ok : castDivine(w, p, D.idx, scene.at || 0, LANE_Y).ok; return false; }
    S.t += dt; if (scene.then) scene.then(w, p, D.idx, S);
    if (toggle && p.toggles[D.idx] && S.t >= (scene.off || 6)) toggleDivine(w, p, D.idx);
    const busy = p.toggles.some(Boolean) || w.waves.length || w.pendingStrikes.length || w.powers.some(o => o.phase !== 'silt') || w.units.some(u => u.spectral);
    S.ended = busy ? 0 : S.ended + dt; return S.ended >= REST || S.t >= LONGEST;
  }

  /* --- in the page --- */
  let D = null, S = null, level = 0;
  function restart() {
    newGame(D.faction, 'debutant', { sandbox: true, rightFaction: D.foe, upTo: 1 });
    S = stage(D, world, level); MFUI.mode = 'play'; look(D.scene.view[0]);
    parent.postMessage({ mfPowerText: HUD3D.powerText(D.idx) }, location.origin);
  }
  function look(x) { setZoom(Math.min(D.scene.view[1], laneWidth())); panX = framedPanX(wx(x), zoom); clampPan(); fitCamera(); }
  function play(id, lvl) { const next = open(id); if (!next) return; D = next; level = +lvl || 0; restart(); }
  function tick(dt) {
    if (step(D, world, S, dt)) { restart(); return; }
    const x = D.scene.follow && D.scene.follow(world); if (x != null && S.t > 0) look(Math.max(D.scene.view[0], x));
  }
  function launch() {
    addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.mfPowerPlay) play(e.data.mfPowerPlay, e.data.level); });
    const q = new URLSearchParams(location.search); play(q.get('pouvoir'), q.get('niveau'));
  }
  return { SCENES: SCENES, open: open, stage: stage, step: step, launch: launch, tick: tick, now: () => D && D.def.id };
})();
