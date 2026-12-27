/* =====================================================================
 * Myths Fight — feats.js
 * The challenges of Khemet, Asgard and Svarga (docs/20 « Les défis des trois autres ciels »): in each trial the god asks for one thing of his own,
 * taken from his myth, on top of a real game. One entry of FEAT_RULES per challenge: start, step (every step of the trial, before updateWorld: 'won', 'lost' or ''),
 * act (what the player asks, order `feat`, js/orders.js), and, if needed, hurt (share of a blow that goes through), died (a creature has just fallen), given (sacrificed by its owner).
 * State: world.feat. Deterministic simulation only: no drawing, no input. Numbers: FEATS (js/data.js). Screens: js3d/feats3d.js, js3d/trials-ui.js.
 * ===================================================================== */
const FEAT_NO = (why) => ({ ok: false, why: why }), FEAT_OK = { ok: true };
const featUnits = (world, side) => world.units.filter((u) => !u.dead && u.side === side && u.creatureId);
const featNear = (list, x, r) => list.filter((u) => Math.abs(u.x - x) <= r);
const featRanks = (list) => list.reduce((s, u) => s + (u.rankNum || 1), 0);
const featPower = (world, kind) => world.powers.find((o) => o.side === 'right' && o.kind === kind) || null;
function featDrop(world, o) { const i = world.powers.indexOf(o); if (i >= 0) world.powers.splice(i, 1); }
/* A creature that belongs to the challenge itself, not to a dwelling. */
function featSpawn(world, side, ref, rank, x, hp) {
  spawnUnit(world, { side: side, defId: ref, creatureId: BUILDING_DEFS[ref].creatureId, rankNum: rank, x: x, y: LANE_Y }, { dx: 0, dy: 0 });
  const u = world.units[world.units.length - 1]; u.x = x; if (hp) u.maxHp = u.hp = hp; return u;
}
function featShuffle(world, list) { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(world.rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
/* What just happened, for the screen: `n` counts, so that the same news twice is still seen. */
function featNews(F, k, own) { F.news = Object.assign({ k: k, n: F.news ? F.news.n + 1 : 1 }, own); }

/* Day, dusk, night and dawn over the challenge of Brahma. */
function featHour(world) { const H = FEATS.voeu.hours; let t = world.trial.t % (H[0] + H[1] + H[2] + H[3]), i = 0; while (t >= H[i]) t -= H[i++]; return { i: i, left: H[i] - t, k: t / H[i] }; }
const FEAT_PLACE = { riviere: (x) => Math.abs(x - MAP_W / 2) <= FEATS.voeu.river, rive: (x) => { const d = Math.abs(x - MAP_W / 2); return d > FEATS.voeu.river && d <= FEATS.voeu.bank; } };
const FEAT_HOUR = { crepuscule: (i) => i === 1 || i === 3, nuit: (i) => i === 2 };
/* The ground Vishnu asks for: where a step of this radius may fall, and whether there is room left for one. */
function featGround(F) { const K = FEATS.promesse, cuts = F.steps.map((s) => [s.x - s.r, s.x + s.r]).sort((a, b) => a[0] - b[0]), free = []; let x = K.lo; for (const c of cuts) { if (c[0] > x) free.push([x, c[0]]); x = Math.max(x, c[1]); } if (K.hi > x) free.push([x, K.hi]); return free; }
function featFits(F, x, r) { return featGround(F).some((g) => x - r >= g[0] - 0.5 && x + r <= g[1] + 0.5); }

const FEAT_RULES = {
  /* RA. His boat crosses the twelve gates of the night towards the player's Sanctuary. It only moves while creatures of his haul it, and drifts back when the player's stand around it.
   * The player does what Apophis does in the seventh hour of the Amduat: swallows the river in front of it. The boat runs aground there, and its haulers must drag it over: the fewer they are, the longer it lasts. */
  barque: {
    start(world, F) { const god = world.players.right, K = FEATS.barque; Object.assign(F, { x: god.sanctuaire.x - K.off, x0: god.sanctuaire.x - K.off, x1: world.players.left.sanctuaire.x + K.off, y: LANE_Y, gate: 0, crew: [], move: 0, bank: null, wait: K.first }); god.raAt = { x: F.x, y: LANE_Y }; },
    step(world, F, dt) {
      const K = FEATS.barque, god = world.players.right, B = F.bank;
      F.crew = F.crew.filter((u) => !u.dead && world.units.includes(u));
      if (F.crew.length < K.crew) { const free = featNear(featUnits(world, 'right'), F.x - 10, K.near).filter((u) => !F.crew.includes(u) && !u.spectral && canMove(u)).sort((a, b) => Math.abs(a.x - F.x) - Math.abs(b.x - F.x) || a.id - b.id)[0]; if (free) { F.crew.push(free); free.bears = 1; } }
      F.crew.forEach((u, i) => { u.errand = { x: F.x - K.rope - 11 * (i >> 1), y: LANE_Y + (i % 2 ? 9 : -9) }; });
      const pull = featNear(F.crew, F.x, K.rope + 30).length, stop = featNear(featUnits(world, 'left'), F.x, K.near).length; F.pull = pull; if (!B) F.wait = Math.max(0, F.wait - dt);
      F.move = pull ? -K.speed * pull / K.crew : stop ? K.back : 0;
      if (B && F.move < 0 && F.x + F.move * dt <= B.x) {
        F.move = 0; F.x = B.x; if (!B.held) { B.held = true; featNews(F, 'aground'); }
        B.left -= pull * dt; if (B.left <= 0) { F.bank = null; F.wait = K.every; featNews(F, 'afloat'); }
      } else F.x = clamp(F.x + F.move * dt, F.x1, F.x0);
      god.raAt.x = F.x;
      F.way = (F.x0 - F.x) / (F.x0 - F.x1); const gate = Math.min(K.gates, Math.floor(F.way * K.gates)); if (gate > F.gate) { F.gate = gate; featNews(F, 'gate'); } F.more = Math.floor(F.gate / K.stronger);
      return F.x <= F.x1 ? 'lost' : world.trial.t >= world.trial.def.hold ? 'won' : '';
    },
    act(world, F, o) {
      const K = FEATS.barque, x = +o.x; if (o.a !== 'dry' || !isFinite(x)) return FEAT_NO(); if (F.bank) return FEAT_NO('Le fleuve est déjà à sec devant elle'); if (F.wait > 0) return FEAT_NO('Le fleuve n\'est pas encore remonté');
      if (x > F.x + 6) return FEAT_NO('Asséchez le fleuve devant sa barque, pas derrière'); F.bank = { x: clamp(x, Math.max(F.x1 + 4, F.x - K.reach), F.x), left: K.drag, held: false }; featNews(F, 'dry', { x: F.bank.x }); return FEAT_OK;
    },
  },
  /* OSIRIS. Fourteen pieces: some of his creatures carry one, and hide it. Kill the bearer, then walk over the piece before Isis takes it back. Each piece kept thins the skin of his army.
   * The player hunts as Set did, by the light of the moon (Plutarch, De Iside 18): it shows who bears a piece, and nothing protects those it falls on. */
  morceaux: {
    start(world, F) { Object.assign(F, { got: 0, next: FEATS.morceaux.first, bearers: [], drops: [], moon: null, wait: 0, known: [] }); },
    step(world, F, dt) {
      const K = FEATS.morceaux; F.next -= dt; F.wait = Math.max(0, F.wait - dt);
      if (F.next <= 0 && F.bearers.length + F.drops.length < K.out && F.got + F.bearers.length + F.drops.length < K.want) {
        const u = featUnits(world, 'right').filter((q) => !F.bearers.includes(q) && q.x > K.from).sort((a, b) => b.id - a.id)[0]; if (u) { F.bearers.push(u); F.next = K.every; }
      }
      F.bearers = F.bearers.filter((u) => { if (!u.dead && world.units.includes(u)) return true; F.drops.push({ x: clamp(u.x, 40, MAP_W - 40), y: u.y, left: K.wait }); return false; });
      F.known = F.known.filter((u) => F.bearers.includes(u));
      if (F.moon) { if ((F.moon.left -= dt) <= 0) F.moon = null; else for (const u of F.bearers) if (!F.known.includes(u) && this.lit(F, u)) { F.known.push(u); featNews(F, 'seen', { x: u.x, y: u.y }); } }
      const mine = featUnits(world, 'left');
      F.drops = F.drops.filter((d) => { d.left -= dt; if (mine.some((u) => groundDist(u, d.x, d.y) <= K.reach)) { F.got++; featNews(F, 'got', { x: d.x, y: d.y }); return false; } if (d.left <= 0) { featNews(F, 'isis', { x: d.x, y: d.y }); return false; } return true; });
      return F.got >= K.want ? 'won' : '';
    },
    lit: (F, u) => !!F.moon && Math.abs(u.x - F.moon.x) <= FEATS.morceaux.light,
    act(world, F, o) { const K = FEATS.morceaux, x = +o.x; if (o.a !== 'moon' || !isFinite(x)) return FEAT_NO(); if (F.wait > 0) return FEAT_NO('La lune est encore voilée'); F.moon = { x: clamp(x, 40, MAP_W - 40), left: K.last }; F.wait = K.moon; return FEAT_OK; },
    hurt(world, F, target) { const K = FEATS.morceaux; if (target.side !== 'right' || !target.creatureId) return 1; return this.lit(F, target) ? (F.bearers.includes(target) ? K.prey : K.bare) : 1 - K.skin * (1 - F.got / K.want); },
  },
  /* SEKHMET. Her anger grows without end. A jar of beer on the road only looks like blood once creatures have died beside it ; then she drinks it. */
  biere: {
    start(world, F) { Object.assign(F, { rage: 0, jars: [], drunk: 0, wait: 0 }); },
    step(world, F, dt) {
      const K = FEATS.biere, god = world.players.right; F.wait = Math.max(0, F.wait - dt); F.rage += K.rise * dt;
      for (const j of F.jars.slice()) {
        if (j.fed >= K.dead) { j.drink -= dt; if (j.drink > 0) continue; F.drunk++; F.rage = Math.max(0, F.rage - K.calm); featNews(F, 'drunk', { x: j.x }); } else if ((j.left -= dt) > 0) continue; else featNews(F, 'spilt', { x: j.x });
        F.jars.splice(F.jars.indexOf(j), 1);
      }
      god.fury = F.rage / 4; return F.drunk >= K.want ? 'won' : '';
    },
    act(world, F, o) {
      const K = FEATS.biere, x = +o.x; if (o.a !== 'jar' || !isFinite(x)) return FEAT_NO();
      if (F.wait > 0) return FEAT_NO('La jarre suivante n\'est pas prête'); if (F.jars.length >= K.max) return FEAT_NO('Deux jarres sont déjà sur la route');
      const at = clamp(x, 60, MAP_W - 60); if (F.jars.some((j) => Math.abs(j.x - at) < K.r * 1.5)) return FEAT_NO('Trop près de l\'autre jarre');
      F.jars.push({ x: at, fed: 0, left: K.last, drink: K.drink }); F.wait = K.every; return FEAT_OK;
    },
    hurt(world, F, target, attacker) { return attacker && attacker.creatureId && attacker.side === 'right' ? 1 + F.rage / 100 : 1; },
    died(world, F, u) { const K = FEATS.biere, j = F.jars.filter((q) => q.fed < K.dead && groundDist(u, q.x, LANE_Y) <= K.r)[0]; if (j) { j.fed++; if (j.fed >= K.dead) featNews(F, 'red', { x: j.x }); } },
  },
  /* ANUBIS. Before the fight the player swears three oaths out of six, words of the Book of the Dead, then has to live by them. */
  serments: {
    start(world, F) { Object.assign(F, { oaths: [], broke: '' }); },
    step(world, F) {
      const K = FEATS.serments, p = world.players.left; for (const id of K.list) if (F.oaths.length < K.n && !F.oaths.includes(id)) F.oaths.push(id);
      F.broke = F.oaths.find((id) => FEAT_OATHS[id](world, p)) || ''; return F.broke ? 'lost' : world.trial.t >= world.trial.def.hold ? 'won' : '';
    },
    act(world, F, o) {
      const K = FEATS.serments; if (o.a !== 'oath' || world.trial.t > 0 || !K.list.includes(o.id)) return FEAT_NO();
      const i = F.oaths.indexOf(o.id); if (i >= 0) F.oaths.splice(i, 1); else if (F.oaths.length < K.n) F.oaths.push(o.id); else return FEAT_NO('Trois serments, pas un de plus'); return FEAT_OK;
    },
  },
  /* THOR. Once the hammer is planted, the player's creatures may seize its handle: if enough of them hold on under the lightning, it cannot leave. */
  retenir: {
    start(world, F) { Object.assign(F, { held: 0, grip: 0, weight: 0, on: false }); },
    step(world, F, dt) {
      const K = FEATS.retenir, h = featPower(world, 'thorfall'), stuck = h && h.phase === 'stuck'; F.need = K.need[F.held]; F.goal = K.goal[F.held]; F.stuck = !!stuck;
      if (!stuck) { if (F.on) this.free(world, F); if (F.grip) featNews(F, 'left'); F.grip = 0; F.weight = 0; return ''; }
      const all = featNear(featUnits(world, 'left'), h.x, K.reach); if (F.on) this.seize(F, h, all);
      F.weight = featRanks(F.on ? all.filter((u) => u.grips && groundDist(u, h.x, h.y) <= K.hand) : []); if (F.on && featRanks(all) >= F.need) h.left = Math.max(h.left, 0.6);   // enough of them hold on, or are about to
      if (F.weight < F.need) return '';
      F.grip += dt; if (F.grip < F.goal) return '';
      F.held++; F.grip = 0; h.left = 0; this.free(world, F); featNews(F, 'held'); return F.held >= K.goal.length ? 'won' : '';
    },
    seize(F, h, list) { list.forEach((u, i) => { if (!u.grips) { u.grips = true; u.bears = FEATS.retenir.guard; } const a = u.id * 2.4; u.errand = { x: h.x + SimMath.cos(a) * 12, y: LANE_Y + SimMath.sin(a) * 9 }; }); },
    free(world, F) { F.on = false; for (const u of world.units) if (u.grips) { u.grips = false; u.bears = 0; u.errand = null; } },
    act(world, F, o) { if (o.a !== 'grab') return FEAT_NO(); if (!F.stuck) return FEAT_NO('Le marteau n\'est pas planté'); if (F.on) this.free(world, F); else F.on = true; return FEAT_OK; },
  },
  /* ODIN. He asks about the battle under way ; a wrong answer, or none, sends his dead back to the fight. */
  joute: {
    start(world, F) { Object.assign(F, { right: 0, q: null, next: FEATS.joute.first, fell: [], asked: '' }); },
    step(world, F, dt) {
      const K = FEATS.joute; if (F.q) { F.q.left -= dt; if (F.q.left <= 0) this.answer(world, F, -1); } else if ((F.next -= dt) <= 0) { F.q = this.ask(world, F); if (F.q) F.asked = F.q.k; else F.next = 3; }
      return F.right >= K.want ? 'won' : '';
    },
    /* A question whose answer can only be known by whoever watched. opts: creature ids, ranks, numbers or sides, in the order shown ; good: the right one. */
    ask(world, F) {
      const his = F.fell.filter((d) => d.side === 'right'), mine = F.fell.filter((d) => d.side === 'left'), names = FACTIONS[world.players.right.faction].lineages.map((l) => l.creatureId), all = [];
      const among = (k, good, pool) => { const list = featShuffle(world, pool.filter((v) => v !== good)).slice(0, 2); if (list.length === 2) all.push({ k: k, good: good, opts: list.concat([good]) }); };
      if (his.length) { among('first', his[0].c, names); among('last', his[his.length - 1].c, names); among('fell', his.length, [his.length + 3 + (his.length >> 1), Math.max(0, his.length - 2 - (his.length >> 2)), his.length + 7 + his.length]); }
      if (mine.length) { among('yours', mine[mine.length - 1].c, names); among('rank', mine[mine.length - 1].r, [1, 2, 3, 4]); }
      if (his.length !== mine.length) all.push({ k: 'more', good: his.length > mine.length ? 'right' : 'left', opts: ['right', 'left'] });
      const list = all.filter((q) => q.k !== F.asked), q = list[Math.floor(world.rng() * list.length)]; if (!q) return null;
      const opts = featShuffle(world, q.opts); return { k: q.k, opts: opts, good: opts.indexOf(q.good), left: FEATS.joute.time };
    },
    answer(world, F, i) {
      const K = FEATS.joute, q = F.q, ok = i === q.good; F.q = null; F.next = K.every; if (ok) F.right++; featNews(F, ok ? 'right' : 'wrong', { good: q.opts[q.good], q: q.k });
      if (ok) return; const god = world.players.right, dead = F.fell.filter((d) => d.side === 'right').slice(-K.back); if (!dead.length || featPower(world, 'elus')) return;
      addPower(world, god, world.trial.def.power, god.sanctuaire.x - CFG.elus.gate, LANE_Y, 'open', { cap: K.back, souls: dead.length, left: 0.8, roster: dead.map((d) => ({ creatureId: d.c, rankNum: d.r })) });
    },
    act(world, F, o) { if (o.a !== 'say' || !F.q || !(o.i >= 0 && o.i < F.q.opts.length)) return FEAT_NO(); this.answer(world, F, o.i | 0); return FEAT_OK; },
    died(world, F, u) { if (!u.spectral) F.fell.push({ side: u.side, c: u.creatureId, r: u.rankNum || 1 }); },
  },
  /* TYR. Three bonds, one after the other. The first two snap if the creatures bound are strong enough together ; the last one gives way only to what its captive gives up. */
  liens: {
    start(world, F) { Object.assign(F, { stage: 0, strain: 0, sum: 0 }); },
    step(world, F, dt) {
      const K = FEATS.liens, o = featPower(world, 'gleipnir'), last = F.stage >= K.need.length; F.bound = !!o; if (!o) { F.strain = 0; F.sum = 0; F.seen = 0; return ''; }
      const list = boundFoes(world, o); F.sum = featRanks(list); F.top = Math.max(0, ...list.map((u) => u.rankNum || 1)); F.need = K.need[F.stage] || 0;
      if (F.seen !== o.id) { F.seen = o.id; if (last) o.left = K.long; }
      if (last) { F.strain = Math.min(1, F.strain + dt / K.long); return ''; }
      if (o.phase === 'bound') { F.strain = F.sum >= F.need ? F.strain + dt / K.snap : 0; if (F.strain >= 1) { featDrop(world, o); F.stage++; F.strain = 0; featNews(F, 'snap', { x: o.x }); } else if (o.left <= dt) featNews(F, 'tight'); }
      return '';
    },
    given(world, F, u) {
      const o = featPower(world, 'gleipnir'); if (!o || F.stage < FEATS.liens.need.length || !o.ids.includes(u.id)) return;
      if ((u.rankNum || 1) < Math.max(...boundFoes(world, o).map((q) => q.rankNum || 1))) { featNews(F, 'less'); return; }
      featDrop(world, o); F.stage++; F.free = true; featNews(F, 'free', { x: u.x });
    },
    over: (F) => (F.free ? 'won' : ''),
  },
  /* INDRA. Seven rains: he marks a creature, and his vajra falls on it. The player lifts the hill of Govardhan over it ; it stands on those who shelter beneath. */
  pluies: {
    start(world, F) { Object.assign(F, { held: 0, hill: null }); },
    step(world, F) {
      const K = FEATS.pluies, v = featPower(world, 'vajra'), h = F.hill; F.mark = v && v.phase === 'coil' && !v.prey.dead ? v.prey.id : 0; F.left = F.mark ? v.left : 0;
      if (h && h.id !== (v && v.id)) { F.hill = null; return ''; } if (!h) return '';
      const under = featUnits(world, 'left').filter((u) => groundDist(u, h.x, LANE_Y) <= K.r); h.n = under.length; h.ok = h.n >= K.need && under.includes(v.prey);
      if (v.phase === 'coil') { for (const u of under) applyStatus(u, { tag: 'govardhan', kind: 'abri', rooted: true, dur: 0.15 }); return ''; }
      if (h.done) return ''; h.done = true;
      if (h.ok) { featDrop(world, v); F.held++; F.hill = null; featNews(F, 'held', { x: h.x }); return F.held >= K.want ? 'won' : ''; }
      featNews(F, 'fell', { x: h.x }); for (const u of under) applyHpLoss(world, u, Math.round(u.maxHp * K.crush)); F.hill = null; return '';
    },
    act(world, F, o) { const x = +o.x; if (o.a !== 'hill' || !isFinite(x)) return FEAT_NO(); if (!F.mark) return FEAT_NO('Aucun nuage : attendez qu\'Indra désigne une créature'); if (F.hill) return FEAT_NO('La colline est déjà levée'); F.hill = { x: clamp(x, 40, MAP_W - 40), id: featPower(world, 'vajra').id, n: 0, ok: false }; return FEAT_OK; },
  },
  /* AGNI. The three fires of the Vedic rite, one after the other, each with its own hunger. That of the hearth eats what leaves the player's dwellings, that of the ancestors his dead: they go out when they are given nothing.
   * That of the offerings cannot be starved: it has to be gorged with butter, as king Shvetaki did for twelve years until Agni fell ill (Mahabharata, Adi Parva). Butter poured on the two others only feeds them. */
  feux: {
    start(world, F) { Object.assign(F, { out: 0, fire: null, left: 0, full: 0, wait: 0, rest: FEATS.feux.first, last: 0 }); },
    name: (F) => FEATS.feux.fires[F.out],
    step(world, F, dt) {
      const K = FEATS.feux, god = world.players.right, i = world.trial.def.power, kind = this.name(F); F.wait = Math.max(0, F.wait - dt);
      let newest = F.last; for (const u of world.units) if (u.side === 'left' && u.creatureId && u.id > F.last) { newest = Math.max(newest, u.id); if (F.fire && kind === 'foyer') this.feed(F, u, 'wave'); } F.last = newest;
      if (F.fire) {
        if (kind === 'offrandes') { F.full = Math.max(0, F.full - K.digest * dt); F.left = K.starve[F.out]; if (F.full >= K.gorge) F.left = 0; } else F.left -= dt;
        F.fire.left = 1e6; if (F.left > 0) return '';
        featDrop(world, F.fire); F.fire = null; F.full = 0; F.out++; F.rest = K.every; featNews(F, kind === 'offrandes' ? 'sick' : 'out'); return F.out >= K.fires.length ? 'won' : '';
      }
      if ((F.rest -= dt) > 0) return '';
      const mine = featUnits(world, 'left').sort((a, b) => b.x - a.x)[0], his = featUnits(world, 'right').sort((a, b) => a.x - b.x)[0], home = world.players.left.sanctuaire.x; let x = home + K.hearth;
      if (kind !== 'foyer') { if (!mine || !his) { F.rest = 1; return ''; } x = clamp((mine.x + his.x) / 2, home + K.hearth, MAP_W / 2 + 60); }
      addPower(world, god, i, x, LANE_Y, 'burn', { r: powerDef(god, i).radius, left: 1e6, life: 1e6, dps: divineDmgVal(god, i), t: 0, fasts: true }); F.fire = world.powers[world.powers.length - 1]; F.left = K.starve[F.out]; F.full = 0; featNews(F, 'lit'); return '';
    },
    feed(F, from, how) { const K = FEATS.feux; F.left = K.starve[F.out]; F.fire.r = Math.min(CFG.agni.max, F.fire.r + K.grow); F.fire.log.push({ k: 'feed', x: from.x, y: from.y }); featNews(F, how); },
    act(world, F, o) {
      const K = FEATS.feux, p = world.players.left; if (o.a !== 'butter') return FEAT_NO(); if (!F.fire) return FEAT_NO('Aucun feu ne brûle'); if (F.wait > 0) return FEAT_NO(); if (p.gold < K.price) return FEAT_NO('Pas assez d\'or');
      p.gold -= K.price; F.wait = K.pour; const from = { x: p.sanctuaire.x + 20, y: LANE_Y }; if (this.name(F) === 'offrandes') { F.full++; this.feed(F, from, 'butter'); } else this.feed(F, from, 'fat'); return FEAT_OK;
    },
    died(world, F, u) { if (F.fire && this.name(F) === 'ancetres' && u.side === 'left') this.feed(F, u, 'dead'); },
  },
  /* SHIVA. Five dances, one for each of his acts. A beat struck in time draws the flames in, a mistake lets them out ; a dance is held if they end up smaller than they began. */
  danses: {
    start(world, F) { Object.assign(F, { held: 0, o: null, rest: FEATS.danses.first, i: 0, good: 0, bad: 0 }); },
    step(world, F, dt) {
      const K = FEATS.danses, T = CFG.tandava, o = F.o;
      if (!o) {
        if ((F.rest -= dt) > 0) return ''; const at = godAim(world, world.trial.def.power); if (!at) { F.rest = 1; return ''; }
        addPower(world, world.players.right, world.trial.def.power, clamp(at.x, 60, MAP_W - 60), LANE_Y, 'dance', { r: K.r, beat: 0, next: K.lead + K.count * K.beats[F.held][0], period: K.beats[F.held][0], rest: 0, left: 0, dmg: 0, t: 0, over: false, rolled: false, held: true, veiled: F.held === K.veil });
        F.o = world.powers[world.powers.length - 1]; F.i = 0; F.good = F.bad = 0; F.beats = K.beats[F.held]; featNews(F, 'dance'); return '';
      }
      const pace = K.beats[F.held][0], before = o.next; o.rest = Math.max(0, o.rest - dt); o.next -= dt;   // the drum is heard on the count, then on every beat not struck yet
      if ((before > 0 && o.next <= 0) || (!F.i && o.next > 0.1 && Math.floor(before / pace) !== Math.floor(o.next / pace))) o.log.push({ k: 'tick' });
      o.t += dt; while (o.t >= T.tick) { o.t -= T.tick; for (const u of world.units.slice()) if (inFire(o, u)) damage(world, u, K.dps * T.tick, 'magie'); }
      if (o.next < -T.tol) this.beat(world, F, false);
      if (F.i < F.beats.length) return '';
      featDrop(world, o); F.o = null; F.rest = K.every; const won = o.r < K.r; if (won) F.held++; featNews(F, won ? 'held' : 'again'); return F.held >= K.beats.length ? 'won' : '';
    },
    beat(world, F, ok) {
      const K = FEATS.danses, o = F.o; if (ok) { F.good++; o.beat++; o.log.push({ k: 'beat', r: o.r }); } else F.bad++;
      o.r = clamp(o.r + (ok ? -K.step : K.step), K.least, K.most); featNews(F, ok ? 'beat' : 'miss'); F.i++; o.rest = CFG.tandava.rest; o.rolled = false; if (F.i < F.beats.length) { o.period = F.beats[F.i]; o.next += o.period; }
    },
    act(world, F, o) { if (o.a !== 'beat' || !F.o) return FEAT_NO(); if (F.o.rest > 0) return FEAT_OK; this.beat(world, F, Math.abs(F.o.next) <= CFG.tandava.tol); return FEAT_OK; },
  },
  /* VISHNU. Bali's promise: three pieces of ground, each wider, that the player chooses to give. With no room left, or no answer, his foot comes down on the Sanctuary. Then the player must last. */
  promesse: {
    start(world, F) { Object.assign(F, { steps: [], asked: 0, foot: 0, ask: null, rest: FEATS.promesse.first, stand: 0, o: null }); },
    step(world, F, dt) {
      const K = FEATS.promesse, V = CFG.vishnou; if (F.o) for (const s of F.o.steps) if (s.fall <= 0 && s.left < 3) s.left = 3;
      if (F.ask) { F.ask.left -= dt; if (F.ask.left <= 0) { F.ask = null; return this.foot(world, F); } return ''; }   // to say nothing is to refuse
      if (F.asked >= V.radii.length) { F.stand += dt; return F.stand >= K.stand ? 'won' : ''; }
      if ((F.rest -= dt) > 0) return ''; const r = V.radii[F.asked];
      if (featGround(F).some((g) => g[1] - g[0] >= r * 2)) { F.ask = { r: r, left: K.time }; featNews(F, 'ask'); return ''; }
      return this.foot(world, F);
    },
    foot(world, F) { const s = world.players.left.sanctuaire; F.asked++; F.foot++; F.rest = FEATS.promesse.every; featNews(F, 'foot', { x: s.x }); s.hp = Math.max(1, s.hp - Math.round(s.maxHp / 2)); return F.foot >= 2 ? 'lost' : ''; },   // twice: the promise is broken
    give(world, F, x) {
      const s = { x: x, r: F.ask.r }, god = world.players.right; F.steps.push(s); F.ask = null; F.asked++; F.rest = FEATS.promesse.every; featNews(F, 'given', { x: x });
      if (!F.o || !world.powers.includes(F.o)) { addPower(world, god, world.trial.def.power, x, LANE_Y, 'hold', { steps: [], wait: 1e6, gate: null, called: true }); F.o = world.powers[world.powers.length - 1]; }
      F.o.steps.push(newStep(s)); F.o.x = x;
    },
    act(world, F, o) { const x = +o.x; if (o.a !== 'give' || !isFinite(x) || !F.ask) return FEAT_NO(); if (!featFits(F, x, F.ask.r)) return FEAT_NO('Ce pas ne tient pas ici'); this.give(world, F, x); return FEAT_OK; },
  },
  /* DURGA. Eight weapons, one after the other, on the player's champion, who changes shape. Each shape has its armour (TYPE_MULT), and she never lets the same one serve twice in a row. */
  formes: {
    start(world, F) {
      const K = FEATS.formes; Object.assign(F, { held: 0, i: 0, left: K.first, form: 'homme', spent: '', list: this.deal(world) });
      const u = F.who = featSpawn(world, 'left', K.who, K.rank, K.at, K.hp); u.bears = K.guard; u.errand = { x: K.at, y: LANE_Y }; u.armor = K.forms.homme;
    },
    deal(world) { const W = FEATS.formes.weapons; let l; do l = featShuffle(world, W.map((w, i) => i)); while (l.some((w, i) => i && W[w][1] === 'contondant' && W[l[i - 1]][1] === 'perce')); return l; },   // the staff has one answer only: it never comes right after a weapon that could have used it up
    step(world, F, dt) {
      const K = FEATS.formes, u = F.who; if (u.dead || !world.units.includes(u)) return 'lost'; if ((F.left -= dt) > 0) return '';
      const w = K.weapons[F.list[F.i]], ok = F.form !== F.spent && typeMult(w[1], K.forms[F.form]) < 1; F.left = K.every - K.faster * (ok ? F.held + 1 : 0);
      if (ok) { F.held++; F.i++; F.spent = F.form; u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * K.heal)); } else { F.held = 0; F.i = 0; F.spent = ''; F.list = this.deal(world); applyHpLoss(world, u, Math.round(u.maxHp * K.wound)); if (u.hp <= 0 && !u.dead) handleDeath(world, u); }
      featNews(F, ok ? 'held' : 'hit', { w: w[0], x: u.x, y: u.y }); return F.held >= K.weapons.length ? 'won' : u.dead ? 'lost' : '';
    },
    act(world, F, o) { const K = FEATS.formes; if (o.a !== 'form' || !Object.prototype.hasOwnProperty.call(K.forms, o.id)) return FEAT_NO(); if (o.id === F.spent) return FEAT_NO('Durga connaît déjà cette forme'); F.form = o.id; F.who.armor = K.forms[o.id]; return FEAT_OK; },
  },
  /* BRAHMA. His champion was promised that nothing would kill him in some places, nor at some hours. The player draws him where, and when, the promise says nothing. */
  voeu: {
    start(world, F, again) {
      const K = FEATS.voeu, vow = K.vows[again ? Math.floor(world.rng() * K.vows.length) : 0], god = world.players.right;
      const u = F.who = featSpawn(world, 'right', K.who, K.rank, god.sanctuaire.x - 60, K.hp); Object.assign(F, { place: vow[0], hour: vow[1], open: false, wait: 0, boon: null, hp: u.hp }); this.go(world, F, world.players.left.sanctuaire.x + 26);
    },
    go(world, F, x) { F.to = x; F.who.errand = { x: x, y: LANE_Y }; },
    step(world, F, dt) {
      const K = FEATS.voeu, u = F.who, i = world.trial.def.power; if (u.dead || !world.units.includes(u)) return 'won'; F.wait = Math.max(0, F.wait - dt);
      const open = FEAT_PLACE[F.place](u.x) && FEAT_HOUR[F.hour](featHour(world).i); if (open !== F.open) { F.open = open; featNews(F, open ? 'open' : 'shut', { x: u.x }); }
      if (!open) u.hp = Math.max(u.hp, F.hp); F.hp = u.hp;
      if (open) { if (F.boon) { featDrop(world, F.boon); F.boon = null; } } else if (!F.boon) { addPower(world, world.players.right, i, u.x, u.y, 'boon', { ward: u.id, body: u, flaw: 'magie', left: 1e6, beat: 0, sealed: true }); F.boon = world.powers[world.powers.length - 1]; }
      if (F.boon) F.boon.left = 1e6; return '';
    },
    act(world, F, o) { const x = +o.x; if (o.a !== 'defy' || !isFinite(x)) return FEAT_NO(); if (F.wait > 0) return FEAT_NO('Il marche déjà vers votre dernier défi'); this.go(world, F, clamp(x, 60, MAP_W - 60)); F.wait = FEATS.voeu.every; featNews(F, 'defy', { x: x }); return FEAT_OK; },
    hurt(world, F, target) { return target === F.who && !F.open ? 0 : 1; },
  },
};
/* What would betray each oath. */
const FEAT_OATHS = {
  tour: (world, p) => p.tally.towers > 0,
  rang: (world, p) => p.tally.rank > FEATS.serments.rank,
  lignees: (world, p) => new Set(world.buildings.filter((b) => !b.dead && b.side === p.side && b.type === 'recruit').map((b) => b.creatureId)).size > FEATS.serments.lines,
  demeures: (world, p) => world.buildings.filter((b) => !b.dead && b.side === p.side && b.type === 'recruit').length > FEATS.serments.homes,
  or: (world, p) => p.gold > FEATS.serments.gold,
  achat: (world, p) => !!p.cards && p.cards.bought > 0,
};

function startFeat(world, def, again) { const F = world.feat = { kind: def.feat, news: null }; FEAT_RULES[def.feat].start(world, F, again); }
function updateFeat(world, dt) { const F = world.feat, R = FEAT_RULES[F.kind], end = R.step(world, F, dt); return end || (R.over ? R.over(F) : ''); }
function actFeat(world, p, o) { const R = world.feat && p.side === 'left' && FEAT_RULES[world.feat.kind]; return R && R.act ? R.act(world, world.feat, o) : FEAT_NO(); }
/* Called by the simulation: share of a blow that goes through, a creature that has just fallen, one that its owner gives up. */
function featHurt(world, target, attacker) { const R = FEAT_RULES[world.feat.kind]; return R.hurt ? R.hurt(world, world.feat, target, attacker) : 1; }
function featDied(world, u) { const R = FEAT_RULES[world.feat.kind]; if (R.died) R.died(world, world.feat, u); }
function featGiven(world, u) { const R = FEAT_RULES[world.feat.kind]; if (R.given && u.creatureId) R.given(world, world.feat, u); }
