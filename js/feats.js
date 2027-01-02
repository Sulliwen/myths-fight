/* =====================================================================
 * Myths Fight — feats.js
 * The challenges of Zeus (docs/20 « Cinq minutes, pas une de plus »), then of Khemet, Asgard and Svarga (docs/20 « Les défis des trois autres ciels »): in each trial the god asks for one thing of his own,
 * taken from his myth, on top of a real game. One entry of FEAT_RULES per challenge: start, step (every step of the trial, before updateWorld: 'won', 'lost' or ''),
 * act (what the player asks, order `feat`, js/orders.js), and, if needed, hurt (share of a blow that goes through), died (a creature has just fallen).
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
/* A sphinx of the guard of Osiris: a tower like the others, that never grows and is never sold. calm: it let the player's side through ; hears: the one it is listening to, and spares. */
function featSphinx(world, x, y, rank) {
  const b = { id: _uid++, side: 'right', type: 'tower', defId: 'khe_tour', x: x, y: y, hp: 1, maxHp: 1, solid: 1, armor: CFG.buildingArmor, flash: 0, invested: 0, rankNum: rank, rank: tierOfRank(rank), atkTimer: 0, attack: BUILDING_DEFS.khe_tour.attack, statUp: {}, guards: true, calm: false, hears: null };
  for (const k of CFG.tower.stats) b.statUp[k] = 0; applyTowerStats(b); b.hp = b.maxHp; world.buildings.push(b); return b;
}
function featShuffle(world, list) { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(world.rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
/* What just happened, for the screen: `n` counts, so that the same news twice is still seen. */
function featNews(F, k, own) { F.news = Object.assign({ k: k, n: F.news ? F.news.n + 1 : 1 }, own); }

/* Someone towed at full speed, by the hammer of Thor or by a horse (js/lessons-asgard.js). y: where he is across the road, -1 to 1 ; to: where the player leads him ; gusts push him to one side, then to the other, and never by a jolt.
 * K: step: how fast he goes across, ease: how soon ; gust: [least, most] strength, last: s it lasts, every: [least, most] s between two. power: 1, or less for someone who can hardly steer ; sway: 1, or less for someone steady. */
const rideNew = (rng) => ({ y: 0, to: 0, gust: 0, blow: 0, wind: 0.3 + rng() * 0.3 });
function rideLean(R, K, power, sway, dt, rng) {
  const r = (l) => l[0] + rng() * (l[1] - l[0]);
  if (R.gust > 0) R.gust -= dt; else if ((R.wind -= dt) <= 0) { R.gust = K.last; R.blow = r(K.gust) * (R.y > 0.6 ? -1 : R.y < -0.6 ? 1 : rng() < 0.5 ? -1 : 1); R.wind = r(K.every); }
  const push = R.gust > 0 ? R.blow * SimMath.sin(Math.min(1, R.gust / K.last) * Math.PI) : 0, step = K.step * power * dt, d = (R.to - R.y) * Math.min(1, K.ease * power * dt);
  R.y = clamp(R.y + clamp(d, -step, step) + push * sway * dt, -1, 1);
}

/* THE OATH, shared by Thor and Tyr (docs/20): a warrior swears on the horn (F.who, the oath-bearer). When he dies the horn falls, F.horn: where it lies, null in the hand of the player ; the next bear-warrior or shield-maiden who passes picks it up, a little stronger each time (F.falls).
 * Without either lineage in the deck (F.able), a Raider comes from Uppsala and swears by himself. Numbers of the oath: FEATS.serment. */
const FEAT_OATH = {
  sworn(world, F) { Object.assign(F, { who: null, state: '', falls: 0, horn: null, left: 0, able: this.able(world) }); if (!F.able) this.raider(world, F); },
  /* Does the deck of the player hold one of the two lineages that swear? */
  able(world) { const p = world.players.left; return !p.cards || p.cards.deck.some((l) => FEATS.serment.refs.includes(l.ref)); },
  raider(world, F) { const K = FEATS.serment, u = featSpawn(world, 'left', K.refs[0], 1, world.players.left.sanctuaire.x + K.home); this.swear(world, F, u); },
  takes(u) { return !!u && !u.dead && u.side === 'left' && !u.type && !u.spectral && !u.bears && FEATS.serment.refs.some((r) => BUILDING_DEFS[r].creatureId === u.creatureId); },
  swear(world, F, u) {
    const K = FEATS.serment, hp = K.hp[Math.min(F.falls, K.hp.length - 1)]; if (u.maxHp < hp) u.maxHp = hp; u.hp = u.maxHp; F.who = u; F.state = 'free'; F.horn = null; featNews(F, F.falls ? 'relay' : 'sworn', { x: u.x, y: u.y });
  },
  free(F) { const u = F.who; F.state = 'free'; if (u) { u.bears = 0; u.errand = null; if (F.pace) u.speed = F.pace; } F.pace = 0; },
  /* He runs, or walks, without fighting. */
  sent(F, state, dash) { const u = F.who; F.state = state; F.pace = u.speed; u.speed *= dash; u.bears = FEATS.serment.guard; },
  /* Nobody bears the oath: is someone there to pick the horn up? */
  waits(world, F, dt) {
    const K = FEATS.serment, at = F.horn; if (!F.able) { if ((F.left -= dt) <= 0) this.raider(world, F); return; } if (!at) return;
    const q = featUnits(world, 'left').find((v) => this.takes(v) && groundDist(v, at.x, at.y) <= K.reach); if (q) this.swear(world, F, q); else if ((F.left -= dt) <= 0) { F.horn = null; featNews(F, 'hornback'); }
  },
  gone: (world, F) => !!F.who && (F.who.dead || !world.units.includes(F.who)),
  fallen(world, F) {
    const u = F.who; F.who = null; F.state = ''; F.pace = 0; F.falls++; F.left = FEATS.serment.wait; if (F.able) F.horn = { x: clamp(u.x, 40, MAP_W - 40), y: LANE_Y }; featNews(F, F.able ? 'hornfell' : 'raiderfell', { x: u.x });
  },
  /* Where his own fight: he runs back to them, or to his side of the river. */
  front(world, F) { const mine = featUnits(world, 'left').filter((q) => q !== F.who && q.x < F.who.x).map((q) => q.x).sort((a, b) => b - a); return Math.max(world.players.left.sanctuaire.x + FEATS.serment.home, Math.min(MAP_W / 2, mine[Math.min(1, mine.length - 1)] || 0)); },
  oath(world, F, o) { if (F.who) return FEAT_NO('Un serment suffit : il est déjà prêté'); if (F.horn) return FEAT_NO('La corne est tombée sur la route'); const q = world.units.find((v) => v.id === o.u); if (!this.takes(q)) return FEAT_NO('Seuls les guerriers-ours et les vierges au bouclier prêtent ce serment'); this.swear(world, F, q); return FEAT_OK; },
};

/* A hand led into jaws, little by little, by Tyr's oath-bearer or in Uppsala (js/lessons-asgard.js). H: k: how deep, 0 to 1 ; to: where the player leads it ; mood: 'calm' → 'warn' (the ears go back) → 'growl' ; shake: how much the hand moved during this growl.
 * K: deep: how fast it goes in, ahead: how far the player may lead it ; calm, growl: [least, most] s, warn: s ; slack: how much it may move during a growl. Returns 'in' at the bottom, 'bite' for a hand that moved, 'warn' and 'growl' when they begin. */
const jawNew = (K) => ({ k: 0, to: 0, mood: 'calm', left: K.calm[1], shake: 0 });
function jawStep(H, K, dt, rng) {
  const r = (l) => l[0] + rng() * (l[1] - l[0]); let said = '';
  if ((H.left -= dt) <= 0) { if (H.mood === 'calm') { H.mood = said = 'warn'; H.left = K.warn; } else if (H.mood === 'warn') { H.mood = said = 'growl'; H.left = r(K.growl); H.to = H.k; H.shake = 0; } else { H.mood = 'calm'; H.left = r(K.calm); } }
  if (H.mood === 'growl') return H.shake > K.slack ? 'bite' : said; H.k = Math.min(H.to, H.k + K.deep * dt); return H.k >= 0.999 ? 'in' : said;
}
function jawMove(H, K, d) { if (H.mood === 'growl') H.shake += Math.abs(d); else H.to = clamp(H.to + d, H.k, Math.min(1, H.k + K.ahead)); }

/* Day, dusk, night and dawn over the challenge of Brahma. */
function featHour(world) { const H = FEATS.voeu.hours; let t = world.trial.t % (H[0] + H[1] + H[2] + H[3]), i = 0; while (t >= H[i]) t -= H[i++]; return { i: i, left: H[i] - t, k: t / H[i] }; }
const FEAT_PLACE = { riviere: (x) => Math.abs(x - MAP_W / 2) <= FEATS.voeu.river, rive: (x) => { const d = Math.abs(x - MAP_W / 2); return d > FEATS.voeu.river && d <= FEATS.voeu.bank; } };
const FEAT_HOUR = { crepuscule: (i) => i === 1 || i === 3, nuit: (i) => i === 2 };
/* The ground Vishnu asks for: where a step of this radius may fall, and whether there is room left for one. */
function featGround(F) { const K = FEATS.promesse, cuts = F.steps.map((s) => [s.x - s.r, s.x + s.r]).sort((a, b) => a[0] - b[0]), free = []; let x = K.lo; for (const c of cuts) { if (c[0] > x) free.push([x, c[0]]); x = Math.max(x, c[1]); } if (K.hi > x) free.push([x, K.hi]); return free; }
function featFits(F, x, r) { return featGround(F).some((g) => x - r >= g[0] - 0.5 && x + r <= g[1] + 0.5); }

const FEAT_RULES = {
  /* ZEUS (docs/20 « Cinq minutes, pas une de plus »). Without the whole Aegis: last until he has to go to table. His lightning falls on the troops, and at the very end he cheats: he « sneezes », and the Sanctuary of the player is gone. Nobody wins that one.
   * With the Aegis (`help`: every piece of its quest, docs/20): each of his sneezes aims at the Sanctuary, and the player raises the Aegis just before the bolt, `want` times. The light closes on the Sanctuary while the sneeze comes ; sometimes it stops short and goes away, and whoever raised the Aegis too soon cannot raise it again in time.
   * F.sneeze: the one that comes: t, all, stop: how far it goes, 1 for a real one ; F.up: s the Aegis stays raised ; F.rest: s before it can be raised again ; F.fakes: sneezes that come to nothing before the next real one ; F.cheat: he has just sneezed for good. */
  renvoi: {
    start(world, F, again, help) {
      const K = FEATS.renvoi, n = again ? K.pieces : help || 0; Object.assign(F, { help: n, aegis: n >= K.pieces, back: 0, struck: false, next: K.first, sneeze: null, fakes: 0, up: 0, rest: 0, cheat: false, seeks: false }); world.players.left.gold += K.gold * n;
    },
    /* How far the light has closed on the Sanctuary, 0 to 1. */
    near: (F) => (F.sneeze ? Math.min(F.sneeze.stop, F.sneeze.t / F.sneeze.all) : 0),
    step(world, F, dt) { F.up = Math.max(0, F.up - dt); F.rest = Math.max(0, F.rest - dt); return F.aegis ? this.cold(world, F, dt) : this.play(world, F, dt); },
    /* Five minutes under his lightning. The count never reaches its end. */
    play(world, F, dt) {
      const K = FEATS.renvoi; if (world.trial.t >= world.trial.def.hold - K.cheat) { F.cheat = true; featNews(F, 'cheat'); return 'lost'; }
      if ((F.next -= dt) > 0) return ''; const u = godAim(world, 0); F.seeks = !u; if (!u) { F.next = 1; return ''; }
      const god = world.players.right, crit = divinePowerLvl(god, 0) >= 3; queueStrike(world, 'right', u.x, u.y, divineDmgVal(god, 0) * (crit ? 2 : 1), powerDef(god, 0).radius * (crit ? 1.5 : 1), crit, 0, null); world.trial.casts++; F.next = K.every; return '';
    },
    cold(world, F, dt) {
      const K = FEATS.renvoi, B = K.bouts[F.back], r = (l) => l[0] + world.rng() * (l[1] - l[0]);
      if (!F.sneeze) { if ((F.next -= dt) > 0) return ''; if (F.fakes < 0) F.fakes = B.fakes[Math.floor(world.rng() * B.fakes.length)]; F.sneeze = { t: 0, all: B.all, stop: F.fakes > 0 ? r(K.stop) : 1 }; featNews(F, 'ah'); return ''; }
      const S = F.sneeze; S.t += dt; if (S.t / S.all < S.stop) return ''; F.sneeze = null;
      if (S.stop < 1) { F.fakes--; F.next = r(K.gap); featNews(F, 'passed', { early: F.rest > 0 }); return ''; }
      world.trial.casts++; F.fakes = -1; F.next = K.calm;
      if (F.up > 0) { F.back++; featNews(F, 'back', { n: F.back }); return F.back >= K.want ? 'won' : ''; }
      F.struck = true; world.players.left.sanctuaire.hp = 0; featNews(F, 'hit'); return 'lost';   // one bolt on the Sanctuary, and it is over (the designer's choice)
    },
    act(world, F, o) { if (o.a !== 'raise' || !F.aegis || F.rest > 0) return FEAT_NO(); const K = FEATS.renvoi; F.up = K.up; F.rest = K.rest; featNews(F, 'raised'); return FEAT_OK; },
    /* The house of Zeus does not fall to spears. */
    hurt: (world, F, target) => (target === world.players.right.sanctuaire ? 0 : 1),
  },
  /* RA. Offerings on his altar, in front of the pyramid, until he is satisfied (hotep, 0 to 100) before the sun sets: one day, three hours of it, morning, noon and evening.
   * What the player gathers goes into a basket, then into the hands of a creature, who walks to the altar without fighting. A soldier is not pure: Ra hardly looks at what he brings.
   * `help`: lessons learnt in the temple (docs/20), in this order: 1 the garden (what Ra likes grows by the Sanctuary), 2 the pool (a volunteer who washes in the river and puts on white linen),
   * 3 the hours (the incense of each one), 4 the service (a full tray, and the meal that goes back to the troops). F.state, the volunteer: 'home' → 'river' → 'bath' → 'altar' → 'return'. */
  offrandes: {
    start(world, F, again, help) {
      const K = FEATS.offrandes, god = world.players.right, s = world.players.left.sanctuaire;
      Object.assign(F, { help: help || 0, hotep: 0, hour: 0, altar: god.sanctuaire.x - K.altar, finds: [], ids: 0, next: K.wild.first, basket: [], loads: [], grove: [], who: null, state: '', tray: [], scent: '', stay: false, left: 0, clean: 0, served: 0, soiled: 0 });
      world.players.left.gold += K.gold * F.help; god.raAt = { x: F.altar, y: LANE_Y }; if (F.help >= 1) F.grove = K.grove.kinds.map((k, i) => ({ id: ++F.ids, k: k, x: s.x + K.grove.from + i * K.grove.gap, y: LANE_Y + K.side, grow: K.grove.first + i * 2 }));
      if (F.help >= 2) this.come(world, F);
    },
    come(world, F) { const V = FEATS.offrandes.who, s = world.players.left.sanctuaire, u = F.who = featSpawn(world, 'left', V.ref, 1, s.x + V.home, V.hp); u.speed = V.speed; u.bears = V.guard; F.state = 'home'; F.stay = false; F.tray = []; this.walk(F, u.x); },
    walk(F, x) { F.to = x; F.who.errand = { x: x, y: LANE_Y - 10 }; },
    room: (F) => FEATS.offrandes.tray[F.help >= 4 ? 1 : 0], river: () => MAP_W / 2 - FEATS.offrandes.bank,
    /* One more thing to gather: by the river or in the fields of the player's side, beside the road, never two at the same place. */
    find(world, F) {
      const K = FEATS.offrandes, W = K.wild, k = W.kinds[Math.floor(world.rng() * W.kinds.length)], wet = W.wet.includes(k), lo = wet ? MAP_W / 2 - W.bank : W.lo, hi = wet ? MAP_W / 2 - 24 : W.hi;
      for (let n = 0; n < 6; n++) { const x = lo + world.rng() * (hi - lo), y = LANE_Y + (world.rng() < 0.5 ? -K.side : K.side); if (F.finds.concat(F.grove).some((q) => q.y === y && Math.abs(q.x - x) < W.gap)) continue; F.finds.push({ id: ++F.ids, k: k, x: x, y: y, left: W.last }); return; }
    },
    gain(world, F, n) { F.hotep = Math.min(100, F.hotep + n); },
    step(world, F, dt) {
      const K = FEATS.offrandes, W = K.wild, T = world.trial, hour = Math.min(2, Math.floor(T.t / (T.def.hold / 3))); if (hour !== F.hour) { F.hour = hour; featNews(F, 'hour'); }
      F.more = K.sun[hour]; if ((F.next -= dt) <= 0) { F.next = W.every; if (F.finds.length < W.max) this.find(world, F); } F.finds = F.finds.filter((q) => (q.left -= dt) > 0); for (const g of F.grove) g.grow = Math.max(0, g.grow - dt);
      F.loads = F.loads.filter((l) => {
        const u = l.u; if (u.dead || !world.units.includes(u)) { featNews(F, 'dropped', { x: u.x, y: u.y }); return false; } if (u.x < F.altar - K.reach) return true;
        const good = K.good.includes(l.k); u.bears = 0; if (good) this.gain(world, F, K.soldier); featNews(F, good ? 'poor' : 'refused', { of: l.k }); return false;
      });
      if (F.help >= 2) this.serve(world, F, dt); return F.hotep >= 100 ? 'won' : T.t >= T.def.hold ? 'lost' : '';
    },
    serve(world, F, dt) {
      const K = FEATS.offrandes, V = K.who, u = F.who; if (!u) { if ((F.left -= dt) <= 0) { this.come(world, F); featNews(F, 'another'); } return; }
      if (u.dead || !world.units.includes(u)) { F.who = null; F.state = ''; F.left = V.wait; F.tray = []; featNews(F, 'fallen'); return; }
      if (F.state === 'home' || F.stay && F.state !== 'bath') { u.errand = F.state === 'home' ? { x: F.to, y: LANE_Y - 10 } : { x: u.x, y: u.y }; if (F.state !== 'altar') return; } else if (F.state !== 'bath') u.errand = { x: F.to, y: LANE_Y - 10 };
      if (F.state === 'altar') {   // pure, until his own blood is on the linen
        if (F.clean - u.hp > u.maxHp * V.stain) { F.state = 'river'; F.stay = false; F.soiled++; this.walk(F, this.river()); featNews(F, 'soiled'); return; }
        F.clean = Math.max(F.clean, u.hp); if (u.x < F.altar - K.reach) return;
        let n = 0; for (const k of F.tray) if (K.good.includes(k)) n += K.pure; const scent = !!F.scent && F.scent === K.scents[F.hour]; if (n && scent) n += K.incense;
        this.gain(world, F, n); F.served++; F.tray = []; F.scent = ''; F.stay = false; F.state = 'return'; this.walk(F, world.players.left.sanctuaire.x + V.home);
        if (F.help >= 4) for (const q of featUnits(world, 'left')) q.hp = Math.min(q.maxHp, q.hp + Math.round(q.maxHp * K.meal)); featNews(F, 'served', { n: n, scent: scent, meal: F.help >= 4 }); return;
      }
      if (F.state === 'bath') { if ((F.left -= dt) > 0) return; F.state = 'altar'; F.clean = u.hp; this.walk(F, F.altar); featNews(F, 'pure'); return; }
      if (Math.abs(u.x - F.to) >= 4) return; if (F.state === 'river') { F.state = 'bath'; F.left = V.bath; } else if (F.state === 'return') F.state = 'home';
    },
    /* A creature that can take an offering: still on the player's side of the river, hands free. */
    takes(world, F, u) { return !!u && !u.dead && u.side === 'left' && !!u.creatureId && !u.type && !u.spectral && u !== F.who && !u.bears && u.x < this.river(); },
    act(world, F, o) {
      const K = FEATS.offrandes;
      if (o.a === 'pick') {
        const q = F.finds.find((f) => f.id === o.id), g = F.grove.find((f) => f.id === o.id); if (!q && !g) return FEAT_NO(); if (g && g.grow > 0) return FEAT_NO('Ce n\'est pas encore mûr'); if (F.basket.length >= K.basket) return FEAT_NO('Votre panier est plein');
        F.basket.push((q || g).k); if (q) F.finds.splice(F.finds.indexOf(q), 1); else g.grow = K.grove.ripe; return FEAT_OK;
      }
      if (o.a === 'give') {
        const i = o.i, k = F.basket[i]; if (typeof k !== 'string') return FEAT_NO(); const u = world.units.find((q) => q.id === o.u); if (!u) return FEAT_NO();
        if (u === F.who) {
          if (F.state !== 'home') return FEAT_NO('Le volontaire est déjà en chemin'); if (F.tray.length >= this.room(F)) return FEAT_NO('Son plateau est plein'); if (F.tray.includes(k)) return FEAT_NO('Cette offrande est déjà sur le plateau'); F.tray.push(k);
        } else { if (!this.takes(world, F, u)) return FEAT_NO(u.bears ? 'Cette créature porte déjà une offrande' : 'Choisissez une créature encore de votre côté de la rivière'); u.bears = K.guard; F.loads.push({ u: u, k: k }); }
        F.basket.splice(i, 1); return FEAT_OK;
      }
      if (o.a === 'drop') { if (typeof F.basket[o.i] !== 'string') return FEAT_NO(); F.basket.splice(o.i, 1); return FEAT_OK; }
      if (o.a === 'scent') { if (F.help < 3 || !K.scents.includes(o.id) || !F.who || (F.state !== 'home' && F.state !== 'river' && F.state !== 'bath')) return FEAT_NO('Le volontaire a déjà quitté le fleuve'); F.scent = o.id; return FEAT_OK; }
      if (o.a === 'go') { if (!F.who || F.state !== 'home') return FEAT_NO('Le volontaire est déjà en chemin'); if (!F.tray.length) return FEAT_NO('Son plateau est vide'); F.state = 'river'; F.stay = false; this.walk(F, this.river()); return FEAT_OK; }
      if (o.a === 'stay') { if (!F.who || F.state === 'home' || F.state === 'bath') return FEAT_NO(); F.stay = !F.stay; return FEAT_OK; }
      return FEAT_NO();
    },
    /* No god was ever satisfied by razing his house ; and the more he is, the less his creatures strike. */
    hurt(world, F, target, attacker) { return target === world.players.right.sanctuaire ? 0 : attacker && attacker.creatureId && attacker.side === 'right' ? 1 - FEATS.offrandes.calm * F.hotep / 100 : 1; },
  },
  /* OSIRIS. His crook (heqa) lies on an altar in front of the pyramid, at the end of a guard of honour: three pairs of sphinxes along the road (F.gates), then the great one behind the altar.
   * Any creature that reaches the altar takes the crook, and must bring it home alive. `help`: lessons learnt in the House of Life (docs/20): how many of the four inscriptions the volunteer can read, in the order of the road.
   * He reads the stelae of a pair, the two sphinxes know him (sia), and ask a riddle. A gate that is open lets everyone of his side through. The great sphinx asks the last one, and gives the crook.
   * F.state, the volunteer: 'home' → 'walk' → 'read' → 'ask' → 'walk'… ; 'back' after a wrong answer ; 'stuck' before stelae he cannot read ; 'blank', 'joke' before the great sphinx. */
  crosse: {
    start(world, F, again, help) {
      const K = FEATS.crosse, god = world.players.right, gate = (x, r, ys) => ({ x: x, open: false, asked: featShuffle(world, K.riddles), towers: ys.map((dy) => featSphinx(world, x, LANE_Y + dy, r)) });
      Object.assign(F, { help: help || 0, altar: god.sanctuaire.x - K.altar, gates: K.gates.map(([x, r]) => gate(x, r, [-K.side, K.side])), crook: { at: 'altar', u: null, x: 0, y: LANE_Y, left: 0 }, who: null, state: '', at: 0, ask: null, stay: false, left: 0, wrong: 0 });
      F.great = gate(god.sanctuaire.x - K.great, 7, [0]); F.crook.x = F.altar; world.players.left.gold += K.gold * F.help; if (F.help) this.come(world, F);
    },
    come(world, F) { const V = FEATS.crosse.who, s = world.players.left.sanctuaire, u = F.who = featSpawn(world, 'left', V.ref, 1, s.x + V.home, V.hp); u.speed = V.speed; u.bears = V.guard; F.state = 'home'; F.stay = false; F.ask = null; this.walk(F, u.x); },
    walk(F, x) { F.to = x; F.who.errand = { x: x, y: LANE_Y }; },
    all: (F) => F.gates.concat(F.great), open: (g) => g.open || g.towers.every((b) => b.dead),
    /* The next inscription on his way, and where he stands to read it. */
    next(F) { const l = this.all(F); F.at = l.findIndex((g) => g === F.great || !this.open(g)); const g = l[F.at], K = FEATS.crosse; F.state = 'walk'; this.walk(F, g === F.great ? F.altar - 6 : g.x - (F.at < F.help ? K.stela : K.stela + K.far)); },
    hears(F, u) { for (const g of this.all(F)) for (const b of g.towers) b.hears = u && g === this.all(F)[F.at] ? u : null; },
    pose(world, F) { const g = this.all(F)[F.at], q = g.asked.shift(); g.asked.push(q); F.ask = { at: F.at, q: q, order: featShuffle(world, [0, 1, 2]) }; F.state = 'ask'; featNews(F, 'riddle'); },
    step(world, F, dt) {
      const K = FEATS.crosse, C = F.crook, home = world.players.left.sanctuaire.x;
      if (C.u) { C.x = C.u.x; C.y = C.u.y; if (C.u.dead || !world.units.includes(C.u)) { C.u = null; C.at = 'down'; C.left = K.wait; featNews(F, 'crookfell', { x: C.x, y: C.y }); } else if (C.x <= home + K.home) return 'won'; }
      else {
        if (C.at === 'down' && (C.left -= dt) <= 0) { C.at = 'altar'; C.x = F.altar; C.y = LANE_Y; featNews(F, 'returned'); }
        const u = featUnits(world, 'left').find((q) => q !== F.who && !q.type && !q.spectral && !q.bears && groundDist(q, C.x, C.y) <= K.reach); if (u) { u.bears = 1; u.errand = { x: home, y: LANE_Y }; C.u = u; C.at = 'held'; featNews(F, 'taken', { x: C.x, y: C.y }); }
      }
      return F.help ? this.read(world, F, dt) : '';
    },
    read(world, F, dt) {
      const K = FEATS.crosse, V = K.who, u = F.who; if (!u) { if ((F.left -= dt) <= 0) { this.come(world, F); featNews(F, 'another'); } return ''; }
      if (u.dead || !world.units.includes(u)) { this.hears(F, null); F.who = F.ask = null; F.state = ''; F.left = V.wait; featNews(F, 'fallen'); return ''; }
      const moving = F.state === 'walk' || F.state === 'back'; u.errand = F.stay && moving ? { x: u.x, y: u.y } : { x: F.to, y: LANE_Y }; if (F.state === 'home' || F.state === 'ask') return '';
      const g = this.all(F)[F.at]; if (moving || F.state === 'stuck') {
        if (g !== F.great && this.open(g)) { this.next(F); return ''; } if (F.state === 'stuck' || Math.abs(u.x - F.to) >= 3) return '';
        if (F.state === 'back') { if ((F.left -= dt) <= 0) this.next(F); return ''; }
        if (F.at >= F.help) { F.state = 'stuck'; featNews(F, 'unread'); return ''; } F.state = 'read'; F.left = K.read; this.hears(F, u); featNews(F, 'read'); return '';
      }
      if ((F.left -= dt) > 0) return ''; if (F.state === 'read') { if (g === F.great) { F.state = 'blank'; F.left = K.blank; featNews(F, 'blank'); } else this.pose(world, F); return ''; }
      if (F.state === 'blank') { F.state = 'joke'; F.left = K.joke; featNews(F, 'joke'); return ''; } return 'won';
    },
    act(world, F, o) {
      const K = FEATS.crosse; if (!F.help) return FEAT_NO();
      if (o.a === 'go') { if (!F.who || F.state !== 'home') return FEAT_NO('Le volontaire est déjà en chemin'); F.stay = false; this.next(F); return FEAT_OK; }
      if (o.a === 'stay') { if (!F.who || (F.state !== 'walk' && F.state !== 'back')) return FEAT_NO(); F.stay = !F.stay; return FEAT_OK; }
      if (o.a === 'said') { if (F.state !== 'blank') return FEAT_NO(); F.left = 0; return FEAT_OK; }   // what was written is not kept: the great sphinx does not read it
      if (o.a !== 'say' || F.state !== 'ask' || ![0, 1, 2].includes(o.i)) return FEAT_NO();
      const g = this.all(F)[F.at], ok = F.ask.order[o.i] === 0; F.ask = null; this.hears(F, null);
      if (ok) { g.open = true; for (const b of g.towers) b.calm = true; F.who.hp = F.who.maxHp; featNews(F, 'passed', { at: F.at }); this.next(F); } else { F.wrong++; F.state = 'back'; F.left = K.sulk; F.stay = false; this.walk(F, g.x - K.stela - K.back); featNews(F, 'closed', { at: F.at }); } return FEAT_OK;
    },
    /* His house does not fall, nor do sphinxes who have let one through ; the others are of stone, and strike more gently someone who comes with open hands. */
    hurt(world, F, target, attacker) { const K = FEATS.crosse; return target === world.players.right.sanctuaire || target.calm ? 0 : target.guards ? K.stone : target === F.who && attacker && attacker.guards ? K.spare : 1; },
  },
  /* SEKHMET. Her anger grows without end. A jar of beer on the road only looks like blood once creatures have died beside it ; then she drinks it. */
  biere: {
    start(world, F, again, help) { const K = FEATS.biere; Object.assign(F, { rage: 0, jars: [], drunk: 0, wait: 0, dead: K.dead, every: K.every, max: K.max, want: K.want }, ...K.learnt.slice(0, again ? K.learnt.length : help || 0)); },   // dead: creatures it takes to redden a jar ; every, max, want: see FEATS.biere, whose values the lessons change
    step(world, F, dt) {
      const K = FEATS.biere, god = world.players.right; F.wait = Math.max(0, F.wait - dt); F.rage += K.rise * dt;
      for (const j of F.jars.slice()) {
        if (j.fed >= F.dead) { j.drink -= dt; if (j.drink > 0) continue; F.drunk++; F.rage = Math.max(0, F.rage - K.calm); featNews(F, 'drunk', { x: j.x }); } else if ((j.left -= dt) > 0) continue; else featNews(F, 'spilt', { x: j.x });
        F.jars.splice(F.jars.indexOf(j), 1);
      }
      god.fury = F.rage / 4; return F.drunk >= F.want ? 'won' : '';
    },
    act(world, F, o) {
      const K = FEATS.biere, x = +o.x; if (o.a !== 'jar' || !isFinite(x)) return FEAT_NO();
      if (F.wait > 0) return FEAT_NO('La jarre suivante n\'est pas prête'); if (F.jars.length >= F.max) return F.max > 2 ? FEAT_NO('Trois jarres sont déjà sur la route') : FEAT_NO('Deux jarres sont déjà sur la route');
      const at = clamp(x, 60, MAP_W - 60); if (F.jars.some((j) => Math.abs(j.x - at) < K.r * 1.5)) return FEAT_NO('Trop près de l\'autre jarre');
      F.jars.push({ x: at, fed: 0, left: K.last, drink: K.drink }); F.wait = F.every; return FEAT_OK;
    },
    hurt(world, F, target, attacker) { return attacker && attacker.creatureId && attacker.side === 'right' ? 1 + F.rage / 100 : 1; },
    died(world, F, u) { const K = FEATS.biere, j = F.jars.filter((q) => q.fed < F.dead && groundDist(u, q.x, LANE_Y) <= K.r)[0]; if (j) { j.fed++; if (j.fed >= F.dead) featNews(F, 'red', { x: j.x }); } },
  },
  /* ANUBIS. Before the fight the player swears three oaths out of six, words of the Book of the Dead, then has to live by them. */
  /* ERIS. Her golden apple bars the road, and swells with every blow struck near it (Aesop, « Heracles and Athena »); left in peace, it shrinks, but only while Eris has another fight to look at. Small enough, it can be carried to the player's Sanctuary: that wins.
   * The player's soldiers cannot help striking it ; a flag on the road tells them where to stop, so that the battle comes to them, far from it. `help`: lessons learnt in Delphi: 1 the apple (the trainee carries it, unarmed ; else a soldier, who strikes it as he walks), 2 the banquet (shorter quarrels, js/sim.js), 3 the truce, 4 the Judgement (js/judgement.js).
   * F.at: 'road' or 'held' ; F.size ; F.who, F.state: '' → 'home' → 'go' → 'carry' → 'home' ; F.quiet: s since the last blow near it, F.away: s since the last one elsewhere ; F.hits: blows since the last step ; F.roll: dropped, it rolls back to the middle of the road ; F.flag: where the troops stop, or null. */
  pomme: {
    start(world, F, again, help) {
      const K = FEATS.pomme, me = world.players.left, home = me.sanctuaire.x + K.who.home; Object.assign(F, { help: again ? 4 : help || 0, at: 'road', x: K.x, y: LANE_Y + K.y, far: K.x - home, home: home, size: K.size[0], quiet: 0, away: 99, hits: 0, flag: null, who: null, state: '', stay: false, left: 0, truce: 0, wait: 0, down: 0, swing: 0 });
      me.gold += K.gold * F.help; if (F.help >= 1) this.come(world, F);
    },
    come(world, F) { const V = FEATS.pomme.who, u = F.who = featSpawn(world, 'left', V.ref, 1, F.home, V.hp); u.formation = false; u.speed = V.speed; u.bears = V.guard; u.trainee = true; F.state = 'home'; F.stay = false; u.errand = { x: F.home, y: LANE_Y - 10 }; },
    body: (F) => (FEATS.pomme.body[0] + FEATS.pomme.body[1] * F.size) * F.size, small: (F) => F.size <= FEATS.pomme.size[1],
    takes: (u) => !!u && !u.dead && u.side === 'left' && !!u.creatureId && !u.type && !u.spectral && !u.bears,
    grow(F, n) { F.size = clamp(F.size + n, 1, FEATS.pomme.size[2]); },
    step(world, F, dt) {
      const K = FEATS.pomme, V = K.who, held = F.at === 'held'; F.truce = Math.max(0, F.truce - dt); F.wait = Math.max(0, F.wait - dt);
      if (F.who && (F.who.dead || !world.units.includes(F.who))) this.fallen(world, F);
      if (!F.who && F.help >= 1 && (F.left -= dt) <= 0) { this.come(world, F); featNews(F, 'another'); }
      this.line(world, F, dt); if (F.truce > 0 && F.who) for (const u of world.units) if (!u.dead && u !== F.who && groundDist(u, F.who.x, F.who.y) <= K.truce.r) applyStatus(u, { tag: 'treve', kind: 'treve', disarmed: true, dur: 0.2 });
      F.away += dt; if (F.hits) { this.grow(F, Math.min(K.rush * dt, F.hits * (held ? K.jolt : K.hit)) * (world.trial.judged ? world.trial.judged.swell : 1)); F.quiet = 0; F.hits = 0; } else if ((F.quiet += dt) > K.calm && this.bored(F) && F.at === 'road') this.grow(F, -K.melt * dt);
      if (held && F.truce > 0) this.grow(F, -K.truce.melt * dt);
      if (F.roll) { F.x = Math.min(K.x, F.x + K.roll * dt); if (F.x >= K.x) F.roll = false; }
      const small = this.small(F); if (small !== !!F.small) { F.small = small; if (!held) featNews(F, small ? 'small' : 'big'); }
      return F.who ? this.walk(world, F, dt) : '';
    },
    /* Where the player's troops stop: at the flag, or before the apple, which they strike when nobody else is there. Those of Eris go round it. */
    line(world, F, dt) {
      const K = FEATS.pomme, onRoad = F.at === 'road', body = this.body(F), wall = onRoad ? F.x - body - K.stop : Infinity, foes = featUnits(world, 'right'); let idle = 0;
      for (const u of featUnits(world, 'left')) {
        if (u === F.who || u.type) continue; const stop = Math.min(F.flag == null ? Infinity : F.flag, u.x > F.x ? Infinity : wall); if (u.x < stop - 1) { if (u.told) { u.errand = null; u.told = false; } continue; }
        const meet = foes.some((q) => q.x <= stop + K.leash && Math.abs(q.x - u.x) <= u.vision); u.told = !meet; u.errand = meet ? null : { x: stop, y: u.y }; if (!meet && stop === wall && u.x <= stop + 2 && !hasStatus(u, 'disarmed') && !u.grudge) { idle++; if (u.animLock <= 0 || !u.animLock) u.animLock = K.swing * 0.8; }
      }
      if (idle && (F.swing -= dt) <= 0) { F.swing = K.swing; this.grow(F, K.club * Math.min(3, idle)); F.quiet = 0; if (!F.clubbed) { F.clubbed = true; featNews(F, 'club', { x: F.x, y: F.y }); } }
      if (onRoad) for (const q of foes) if (Math.abs(q.x - F.x) < body + 8) q.y = Math.min(q.y, F.y - body * 0.9);
    },
    walk(world, F, dt) {
      const K = FEATS.pomme, u = F.who, V = K.who;
      if (F.down > 0) { u.errand = { x: u.x, y: u.y }; if ((F.down -= dt) <= 0) F.state = 'back'; return ''; }
      if (F.state === 'home') u.hp = Math.min(u.maxHp || V.hp, u.hp + V.heal * dt);
      if (F.stay && F.state !== 'home') u.errand = { x: u.x, y: u.y };
      else if (F.state === 'go') { u.errand = { x: F.x - this.body(F) - 6, y: LANE_Y - 4 }; }
      else if (F.state === 'carry' || F.state === 'back' || F.state === 'home') u.errand = { x: F.home, y: LANE_Y - (F.state === 'carry' ? 0 : 10) };
      if (F.state === 'go') { if (F.at === 'road' && !F.roll && Math.abs(u.x - F.x) <= this.body(F) + 10 && this.small(F)) { F.at = 'held'; F.state = 'carry'; F.stay = false; featNews(F, 'taken', { x: u.x, y: u.y }); } return ''; }
      if (F.state === 'back' && Math.abs(u.x - F.home) < 4) { F.state = F.help >= 1 ? 'home' : ''; if (!F.state) this.free(F); return ''; }
      if (F.state !== 'carry') return ''; if (F.help < 1) { this.grow(F, K.itch * dt); F.quiet = 0; }
      F.x = u.x; F.y = u.y; u.speed = Math.max(5, K.pace[0] - K.pace[1] * F.size); if (u.x <= F.home + 3) { featNews(F, 'home', { x: u.x, y: u.y }); return 'won'; }
      if (F.size >= K.drop) { this.drop(F); F.down = V.stun; featNews(F, 'dropped', { x: F.x, y: F.y }); if (F.help < 1) this.free(F); } return '';
    },
    drop(F) { F.at = 'road'; F.y = LANE_Y + FEATS.pomme.y; F.roll = F.x < FEATS.pomme.x; F.small = false; F.who.speed = F.pace || FEATS.pomme.who.speed; F.stay = false; },
    /* A soldier who no longer carries it is a soldier like the others. */
    free(F) { const u = F.who; u.bears = 0; u.errand = null; if (F.pace) u.speed = F.pace; F.who = null; F.state = ''; F.pace = 0; F.down = 0; },
    fallen(world, F) { const u = F.who; if (F.at === 'held') { this.drop(F); } F.who = null; F.state = ''; F.pace = 0; F.down = 0; F.truce = 0; F.left = FEATS.pomme.who.wait; featNews(F, 'fallen', { x: u.x, y: u.y }); },
    act(world, F, o) {
      const K = FEATS.pomme, u = F.who;
      if (o.a === 'flag') { if (o.x == null) { F.flag = null; return FEAT_OK; } const x = +o.x; if (!isFinite(x)) return FEAT_NO(); F.flag = clamp(x, world.players.left.sanctuaire.x + K.edge, world.players.right.sanctuaire.x - K.edge); featNews(F, 'flag', { x: F.flag }); return FEAT_OK; }
      if (o.a === 'bear') { if (F.help >= 1 || u) return FEAT_NO('Quelqu\'un s\'en charge déjà'); const q = world.units.find((v) => v.id === o.u); if (!this.takes(q)) return FEAT_NO('Choisissez une de vos créatures'); F.who = q; F.pace = q.speed; F.state = 'go'; F.stay = false; q.bears = K.who.guard * 2; return FEAT_OK; }
      if (o.a === 'go') { if (!u || F.state !== 'home') return FEAT_NO('Il est déjà en chemin'); F.state = 'go'; F.stay = false; return FEAT_OK; }
      if (o.a === 'stay') { if (!u || F.state === 'home' || F.down > 0) return FEAT_NO(); F.stay = !F.stay; return FEAT_OK; }
      if (o.a === 'truce') { if (F.help < 3 || !u) return FEAT_NO(); if (F.wait > 0) return FEAT_NO('La trêve n\'est pas encore prête'); F.truce = K.truce.last; F.wait = K.truce.every; featNews(F, 'truce', { x: u.x, y: u.y }); return FEAT_OK; }
      return FEAT_NO();
    },
    /* Does she look elsewhere? */
    bored: (F) => F.away < FEATS.pomme.watch,
    /* Any blow a creature or a tower gives near the apple. */
    hurt(world, F, target, attacker) { const K = FEATS.pomme, r = F.at === 'held' ? K.near : K.r; if (attacker && target !== world.players.right.sanctuaire && Math.min(Math.abs(target.x - F.x), Math.abs((attacker.x == null ? 1e9 : attacker.x) - F.x)) <= r) F.hits++; else if (attacker) F.away = 0; return target === world.players.right.sanctuaire ? 0 : 1; },
  },
  serments: {
    start(world, F, again, help) { Object.assign(F, { oaths: [], broke: '' }); if (again || help >= FEATS.serments.scales) world.trial.last = FEATS.serments.short; },
    step(world, F) {
      const K = FEATS.serments, p = world.players.left; for (const id of K.list) if (F.oaths.length < K.n && !F.oaths.includes(id)) F.oaths.push(id);
      F.broke = F.oaths.find((id) => FEAT_OATHS[id](world, p)) || ''; return F.broke ? 'lost' : world.trial.t >= world.trial.def.hold ? 'won' : '';
    },
    act(world, F, o) {
      const K = FEATS.serments; if (o.a !== 'oath' || world.trial.t > 0 || !K.list.includes(o.id)) return FEAT_NO();
      const i = F.oaths.indexOf(o.id); if (i >= 0) F.oaths.splice(i, 1); else if (F.oaths.length < K.n) F.oaths.push(o.id); else return FEAT_NO('Trois serments, pas un de plus'); return FEAT_OK;
    },
  },
  /* THOR. Three iron pillars on the road to his Sanctuary, that nothing breaks but his own hammer. A warrior who swore on the horn (the oath-bearer, F.who) seizes the planted hammer: Thor calls it back, and it flies home with him.
   * The player leans the flight up or down, to strike a pillar on the way: he falls there, and runs back to his own. Three pillars, three flights. When he dies the horn falls: the next bear-warrior or shield-maiden who passes picks it up.
   * `help`: lessons learnt in Uppsala (docs/20), in this order: 1 the bog (neither the blow nor the lightning of the hammer touches him), 2 the bellows (iron gloves: he does not let go), 3 the anvil (a belt of strength: he leans the flight far better), 4 the meadow (the hammer sways half as much, and its line is seen).
   * F.state, the oath-bearer: 'free' (he fights like the others) → 'run' → 'ride' → 'back'. F.horn: null in the hand of the player, or where it lies. */
  marteau: Object.assign({}, FEAT_OATH, {
    start(world, F, again, help) {
      const K = FEATS.marteau, side = world.rng() < 0.5 ? 1 : -1;
      Object.assign(F, { help: help || 0, posts: K.posts.map(([x, y]) => ({ x: x, y: y * side, down: false })), ride: null, h: null }); world.players.left.gold += K.gold * F.help; this.sworn(world, F);
    },
    hammer: (world) => { const h = featPower(world, 'thorfall'); return h && h.phase === 'stuck' ? h : null; },
    /* On the ground, among the others: the shock keeps those around him still, for a moment. */
    land(world, F) {
      const K = FEATS.marteau, u = F.who, R = F.ride; F.ride = null; F.state = 'back'; u.x = R.x; u.y = LANE_Y + R.y * K.lane; u.bears = FEATS.serment.guard; u.errand = { x: u.x, y: LANE_Y }; F.left = K.down;
      for (const q of featNear(featUnits(world, 'right'), u.x, K.shock)) applyStatus(q, { tag: 'pilier', kind: 'etourdi', rooted: true, disarmed: true, dur: K.stun });
    },
    step(world, F, dt) {
      this.bar(world, F, dt); const K = FEATS.marteau, T = world.trial, h = this.hammer(world); if (h && F.h !== h) { F.h = h; h.left = K.stay; } if (!h) F.h = null;
      if (this.gone(world, F)) { F.ride = null; this.fallen(world, F); } const u = F.who;
      if (!u) { this.waits(world, F, dt); return ''; }
      if (F.help >= 1 && u.statuses) u.statuses = u.statuses.filter((s) => s.tag !== 'thorfall');
      if (F.state === 'run') { if (!h) { this.free(F); featNews(F, 'late'); } else { u.errand = { x: h.x, y: LANE_Y }; if (groundDist(u, h.x, LANE_Y) <= K.hand) this.seize(world, F, h); } return ''; }
      if (F.state === 'back') { if ((F.left -= dt) > 0) return ''; const home = this.front(world, F); u.errand = { x: home, y: LANE_Y }; if (u.x <= home + 4) this.free(F); return ''; }
      if (F.state !== 'ride') return '';
      T.strike = Math.max(T.strike, K.calm); return this.fly(world, F, dt);   // no other hammer while this one flies
    },
    /* The first pillar still standing bars the road: the player's creatures stop before it, so that the hammer always falls on this side of it. */
    bar(world, F, dt) {
      const K = FEATS.marteau, p = F.posts.find((q) => !q.down); if (!p) return; const x = p.x - K.bar;
      for (const u of featUnits(world, 'left')) { if (u === F.who && F.state !== 'free') { u.held = false; continue; } u.held = u.x >= x - 1; if (u.x > x) u.x = Math.max(x, u.x - K.push * dt); if (u.held && !F.told) { F.told = true; featNews(F, 'barred'); } }
    },
    seize(world, F, h) { const K = FEATS.marteau, u = F.who; featDrop(world, h); F.h = null; F.state = 'ride'; F.ride = Object.assign(rideNew(world.rng), { x: h.x, t: 0, struck: {} }); u.bears = 0; u.errand = null; if (F.pace) u.speed = F.pace; F.pace = 0; world.trial.strike = K.calm; featNews(F, 'gone', { x: h.x }); },
    fly(world, F, dt) {
      const K = FEATS.marteau, R = F.ride, u = F.who, end = world.players.right.sanctuaire.x - K.end, was = R.x; R.t += dt;
      rideLean(R, K, F.help >= 3 ? 1 : K.weak, F.help >= 4 ? 0.5 : 1, dt, world.rng); if (R.t > K.lift) R.x += K.speed * Math.min(1, (R.t - K.lift) / 0.5) * dt;
      u.x = R.x; u.y = LANE_Y + R.y * K.lane; applyStatus(u, { tag: 'emporte', kind: 'etourdi', rooted: true, disarmed: true, dur: 0.2 });
      for (const q of featUnits(world, 'right')) if (!R.struck[q.id] && q.x >= was - 8 && q.x <= R.x + 8 && Math.abs(q.y - u.y) < K.lane) { R.struck[q.id] = true; damage(world, q, K.dmg, 'contondant'); if (!q.dead) applyStatus(q, { tag: 'pilier', kind: 'etourdi', rooted: true, disarmed: true, dur: K.stun / 2 }); }
      const p = F.posts.find((q) => !q.down && was < q.x && R.x >= q.x);
      if (p) { if (Math.abs(R.y - p.y) <= K.wide) { p.down = true; this.land(world, F); featNews(F, 'broken', { x: p.x, y: LANE_Y + p.y * K.lane, of: F.posts.filter((q) => q.down).length }); u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * K.heal)); return F.posts.every((q) => q.down) ? 'won' : ''; } R.near = Math.abs(R.y - p.y) - K.wide; }
      if (F.help < 2 && R.t >= K.bare) { this.land(world, F); featNews(F, 'slipped'); } else if (R.x >= end) { this.land(world, F); featNews(F, 'missed'); } return '';
    },
    act(world, F, o) {
      const K = FEATS.marteau, u = F.who;
      if (o.a === 'oath') return this.oath(world, F, o);
      if (o.a === 'grab') {
        const h = this.hammer(world); if (!u) return FEAT_NO('Personne n\'a prêté serment'); if (!h) return FEAT_NO('Le marteau n\'est pas planté'); if (F.state !== 'free') return FEAT_NO(); if (hasStatus(u, 'rooted')) return FEAT_NO('Il est encore étourdi');
        if (groundDist(u, h.x, LANE_Y) > u.speed * K.dash * h.left + K.hand) return FEAT_NO('Il est trop loin du marteau'); this.sent(F, 'run', K.dash); return FEAT_OK;
      }
      if (o.a === 'lean') { const y = +o.y; if (!F.ride || !isFinite(y)) return FEAT_NO(); F.ride.to = clamp(y, -1, 1); return FEAT_OK; }
      return FEAT_NO();
    },
    /* Nothing but Mjollnir breaks what is his. In flight nobody reaches the oath-bearer ; hardened, he feels neither the blow nor the lightning (they come from nobody). */
    hurt(world, F, target, attacker) { const u = F.who; return target === world.players.right.sanctuaire ? 0 : target !== u ? 1 : F.state === 'ride' || (F.help >= 1 && !attacker) ? 0 : u.bears ? 1 : FEATS.serment.guard; },
  }),
  /* ODIN. He asks about the battle under way, harder and harder ; a wrong answer, or none, takes a right one back and sends his dead back to the fight.
   * F.help: lessons learnt in Uppsala (docs/20 « L'hôte aveugle »): 1: the last fallen stay in sight, 2: a wrong answer is barred (q.barred), 3: more time, 4: asked once about Baldr (F.hush), he falls silent and the question is won. */
  joute: {
    start(world, F, again, help) { Object.assign(F, { help: help || 0, right: 0, q: null, next: FEATS.joute.first, fell: [], asked: '', hush: false }); world.players.left.gold += FEATS.joute.gold * F.help; },
    time: (F) => FEATS.joute.time + (F.help >= 3 ? FEATS.joute.calm : 0), recall: (F, side) => F.fell.filter((d) => d.side === side).slice(-FEATS.joute.recall),
    step(world, F, dt) {
      const K = FEATS.joute; if (F.q) { F.q.left -= dt; if (F.q.left <= 0) this.answer(world, F, -1); } else if ((F.next -= dt) <= 0) { F.q = this.ask(world, F); if (F.q) F.asked = F.q.k; else F.next = 3; }
      return F.right >= K.want ? 'won' : '';
    },
    /* A question whose answer can only be known by whoever watched. opts: creature ids, ranks, numbers or sides, in the order shown ; good: the right one. */
    ask(world, F) {
      const his = F.fell.filter((d) => d.side === 'right'), mine = F.fell.filter((d) => d.side === 'left'), names = FACTIONS[world.players.right.faction].lineages.map((l) => l.creatureId), all = [], hard = ['second', 'before', 'yoursBefore', 'kind', 'fell'];
      const among = (k, good, pool, of) => { const list = featShuffle(world, pool.filter((v) => v !== good)).slice(0, 2); if (list.length === 2) all.push({ k: k, good: good, opts: list.concat([good]), of: of }); };
      if (his.length) { among('first', his[0].c, names); among('last', his[his.length - 1].c, names); among('fell', his.length, [his.length + 3 + (his.length >> 1), Math.max(0, his.length - 2 - (his.length >> 2)), his.length + 7 + his.length]); }
      if (mine.length) { among('yours', mine[mine.length - 1].c, names); among('rank', mine[mine.length - 1].r, [1, 2, 3, 4]); }
      if (his.length > 2) { among('second', his[1].c, names); among('before', his[his.length - 2].c, names); const c = his[Math.floor(world.rng() * his.length)].c, n = his.filter((d) => d.c === c).length; among('kind', n, [n + 1, n + 2, Math.max(0, n - 1)], c); } if (mine.length > 2) among('yoursBefore', mine[mine.length - 2].c, names);
      if (his.length !== mine.length) all.push({ k: 'more', good: his.length > mine.length ? 'right' : 'left', opts: ['right', 'left'] });
      const fit = all.filter((q) => q.k !== F.asked && hard.includes(q.k) === (F.right >= FEATS.joute.hard)), list = fit.length ? fit : all.filter((q) => q.k !== F.asked), q = list[Math.floor(world.rng() * list.length)]; if (!q) return null;
      const opts = featShuffle(world, q.opts), good = opts.indexOf(q.good); return { k: q.k, of: q.of, opts: opts, good: good, barred: F.help >= 2 && opts.length > 2 ? opts.findIndex((v, i) => i !== good) : -1, left: this.time(F) };
    },
    answer(world, F, i) {
      const K = FEATS.joute, q = F.q, ok = i === q.good; F.q = null; F.next = K.every; F.right = ok ? F.right + 1 : Math.max(0, F.right - K.loss); featNews(F, ok ? 'right' : 'wrong', { good: q.opts[q.good], q: q.k });
      if (ok) return; const god = world.players.right, dead = F.fell.filter((d) => d.side === 'right').slice(-K.back); if (!dead.length || featPower(world, 'elus')) return;
      addPower(world, god, world.trial.def.power, god.sanctuaire.x - CFG.elus.gate, LANE_Y, 'open', { cap: K.back, souls: dead.length, left: 0.8, roster: dead.map((d) => ({ creatureId: d.c, rankNum: d.r })) });
    },
    act(world, F, o) {
      if (o.a === 'baldr') { if (F.help < 4 || F.hush || !F.q) return FEAT_NO(); F.hush = true; F.right++; F.q = null; F.next = FEATS.joute.every; featNews(F, 'hush'); return FEAT_OK; }
      if (o.a !== 'say' || !F.q || !(o.i >= 0 && o.i < F.q.opts.length) || o.i === F.q.barred) return FEAT_NO(); this.answer(world, F, o.i | 0); return FEAT_OK;
    },
    died(world, F, u) { if (!u.spectral) F.fell.push({ side: u.side, c: u.creatureId, r: u.rankNum || 1 }); },
  },
  /* TYR. Fenrir roams in the middle of the road, and devours both camps ; nothing wounds him. He has to be bound, as the gods did it: Leyding, then Dromi, that he snaps, then Gleipnir, for which he wants a hand between his teeth.
   * The oath-bearer (FEAT_OATH) puts them on: he goes to the wolf (F.state 'run'), stays beside him while the chain is passed ('tie'), and runs back ('back'). For the last one, the player leads his hand, little by little, to the bottom of the jaws ('pledge'), and must not move while the wolf growls.
   * F.stage: chains already snapped, 0 to 2. F.wolf: 'roam' → 'eat' ; after enough of them 'full': he lies down ; 'held': the oath-bearer is beside him ; 'strain': he pulls on a chain ; 'bound': it is over.
   * F.hand: the hand between his teeth (jawStep). F.jaw: what it obeys, by lessons learnt.
   * `help`: lessons learnt in Uppsala (docs/20), in this order: 1 the cat (the wolf does not hear him come), 2 what does not exist (the ribbon of Tyr never takes him), 3 the ribbon (it holds ; without it, a chain holds only if all is done before he wakes, F.sated: s left), 4 the pledge (he growls less often, warns longer, and a bite only pushes the hand back instead of driving the oath-bearer away). */
  liens: Object.assign({}, FEAT_OATH, {
    start(world, F, again, help) { const K = FEATS.liens; Object.assign(F, { help: help || 0, stage: 0, wolf: { x: MAP_W / 2 + K.at, side: 1, state: 'roam', left: 0, fed: 0, prey: 0 }, hand: null, sated: 0 }); world.players.left.gold += K.gold * F.help; this.sworn(world, F); },
    busy: (F) => F.state === 'tie' || F.state === 'pledge',
    /* Whoever is nearest, of either camp. He does not look at the oath-bearer once he walks like a cat. */
    prey(world, F) {
      const K = FEATS.liens, W = F.wolf; let best = null, d = K.sight;
      for (const u of world.units) { if (u.dead || !u.creatureId || u.spectral || (u === F.who && (F.help >= 1 || this.busy(F)))) continue; const e = Math.abs(u.x - W.x); if (e < d) { d = e; best = u; } } return best;
    },
    roam(world, F, dt) {
      const K = FEATS.liens, W = F.wolf, lo = MAP_W / 2 + K.range[0], hi = MAP_W / 2 + K.range[1]; W.left -= dt;
      if (W.state === 'strain') { if (W.left <= 0) this.snap(world, F); return; } if (W.state === 'held' || W.state === 'bound') return;
      if (W.state === 'full') { if (W.left <= 0) { W.state = 'roam'; W.fed = 0; featNews(F, 'hungry'); } return; }
      if (W.state === 'eat') { if (W.left <= 0) { W.state = W.fed >= K.full ? 'full' : 'roam'; if (W.state === 'full') { W.left = K.nap; featNews(F, 'full', { x: W.x }); } } return; }
      const u = this.prey(world, F), to = u ? clamp(u.x, lo, hi) : W.side > 0 ? hi : lo, d = to - W.x, step = (u ? K.speed : K.stroll) * dt; W.prey = u ? u.id : 0; if (Math.abs(d) > 1) W.side = d > 0 ? 1 : -1; if (!u && Math.abs(d) <= step) W.side = -W.side; W.x += clamp(d, -step, step);
      if (u && Math.abs(u.x - W.x) <= (u === F.who && F.state === 'run' ? K.hear : K.bite)) this.eats(world, F, u);   // he leaps at whoever he heard coming
    },
    eats(world, F, u) {
      const K = FEATS.liens, W = F.wolf; W.state = 'eat'; W.left = K.eat[F.stage]; W.fed += u.rankNum || 1; W.prey = 0;
      if (u === F.who) { u.hp = Math.max(0, u.hp - u.maxHp * K.fang); if (u.hp <= 0) damage(world, u, 1e9, 'divine'); else { featNews(F, 'heard', { x: u.x }); this.leave(world, F); } return; }
      featNews(F, 'eaten', { x: u.x, of: u.id, side: u.side }); applyHpLoss(world, u, K.maw);
    },
    /* He has pulled long enough: the chain flies in pieces, and everyone around is stunned. */
    snap(world, F) {
      const K = FEATS.liens, W = F.wolf, was = F.stage; F.stage = Math.min(2, was + 1); W.state = 'roam'; W.left = 0; W.fed = 0; featNews(F, 'snap', { x: W.x, of: was });
      for (const u of featNear(world.units.filter((q) => !q.dead && q.creatureId && q !== F.who), W.x, K.shock)) applyStatus(u, { tag: 'chaine', kind: 'etourdi', rooted: true, disarmed: true, dur: K.stun });
    },
    leave(world, F) { const u = F.who; F.hand = null; F.state = 'back'; u.bears = FEATS.serment.guard; u.errand = { x: this.front(world, F), y: LANE_Y }; },
    /* Side by side with the wolf. */
    reach(world, F) {
      const K = FEATS.liens, W = F.wolf, u = F.who; F.sated = W.state === 'full' ? W.left : 0; W.state = 'held'; W.side = u.x < W.x ? -1 : 1; W.prey = 0;
      if (F.stage < 2) { F.state = 'tie'; F.left = K.tie[F.stage]; featNews(F, 'tie', { of: F.stage }); return; }
      F.state = 'pledge'; F.jaw = K.jaw[F.help >= 4 ? 1 : 0]; F.hand = jawNew(F.jaw); featNews(F, 'pledge');
    },
    mood(world, F, dt) {
      const K = FEATS.liens, H = F.hand, u = F.who, last = F.help >= 4, end = jawStep(H, F.jaw, dt, world.rng); if (end !== 'bite') return end === 'in';
      u.hp = Math.max(0, u.hp - u.maxHp * K.nip); H.k = H.to = Math.max(0, H.k - K.back); H.shake = 0; H.mood = 'calm'; H.left = F.jaw.calm[0]; featNews(F, last ? 'bitten' : 'shut'); if (u.hp <= 0) damage(world, u, 1e9, 'divine'); else if (!last) { F.wolf.state = 'roam'; this.leave(world, F); }
      return false;
    },
    step(world, F, dt) {
      const K = FEATS.liens, W = F.wolf; if (W.state === 'bound') { world.trial.strike = Math.max(world.trial.strike, 1); return (W.left -= dt) <= 0 ? 'won' : ''; }
      if (this.gone(world, F)) { if (this.busy(F)) { W.state = 'roam'; F.hand = null; } this.fallen(world, F); }
      this.roam(world, F, dt); const u = F.who; if (!u) { this.waits(world, F, dt); return ''; }
      if (F.help >= 2) for (const o of world.powers) if (o.kind === 'gleipnir' && o.side === 'right' && o.ids.includes(u.id)) { o.ids = o.ids.filter((i) => i !== u.id); if (u.statuses) u.statuses = u.statuses.filter((s) => s.tag !== 'gleipnir'); }
      if (this.busy(F) && hasStatus(u, 'rooted') && u.statuses.some((s) => s.tag === 'gleipnir')) { W.state = 'roam'; featNews(F, 'caught'); this.leave(world, F); return ''; }
      if (F.state === 'back') { if (Math.abs(u.x - u.errand.x) < 4) this.free(F); return ''; }
      if (F.state === 'run') { if (W.state === 'strain') return ''; const x = W.x + (u.x < W.x ? -K.gap : K.gap); u.errand = { x: x, y: LANE_Y }; if (Math.abs(u.x - x) <= K.near) this.reach(world, F); return ''; }
      if (F.state === 'tie') { if ((F.left -= dt) > 0) return ''; W.state = 'strain'; W.left = K.strain; featNews(F, 'tied', { of: F.stage }); this.leave(world, F); return ''; }
      if (F.state !== 'pledge') return ''; F.sated = Math.max(0, F.sated - dt); if (!this.mood(world, F, dt) || u.dead) return '';
      if (F.help >= 3 || F.sated > 0) { W.state = 'bound'; W.left = K.end; F.state = 'done'; featNews(F, 'bound', { x: W.x }); return ''; }
      W.state = 'strain'; W.left = K.strain; u.hp = Math.max(1, u.hp - u.maxHp * K.nip); featNews(F, 'chain'); this.leave(world, F); return '';
    },
    act(world, F, o) {
      const u = F.who, W = F.wolf; if (o.a === 'oath') return this.oath(world, F, o); if (!u) return FEAT_NO('Personne n\'a prêté serment');
      if (o.a === 'go') { if (F.state !== 'free') return FEAT_NO(); if (hasStatus(u, 'rooted')) return FEAT_NO('Il est encore étourdi'); this.sent(F, 'run', FEATS.liens.dash); u.errand = { x: W.x, y: LANE_Y }; return FEAT_OK; }
      if (o.a === 'home') { if (F.state !== 'run') return FEAT_NO(); this.leave(world, F); return FEAT_OK; }
      if (o.a === 'hand') { const d = +o.d, H = F.hand; if (!H || F.state !== 'pledge' || !isFinite(d)) return FEAT_NO(); jawMove(H, F.jaw, d); return FEAT_OK; }
      return FEAT_NO();
    },
    /* The house of Tyr does not fall. While he keeps his hand still, the oath-bearer hardly feels the blows ; bound, the wolf ends the fight. */
    hurt(world, F, target) { const u = F.who; return target === world.players.right.sanctuaire || F.wolf.state === 'bound' ? 0 : target !== u ? 1 : u.bears ? 1 : FEATS.serment.guard; },
  }),
  /* INDRA. Seven rains: he marks a creature, and his vajra falls on it. The player lifts the hill of Govardhan over it ; it stands on those who shelter beneath.
   * `help`: lessons learnt in the forest of Naimisha (docs/20), in this order: 1 the sky (the cloud is seen earlier), 2 the herd (those who are near come under the hill by themselves), 3 the staff (one creature is enough to carry it). */
  pluies: {
    start(world, F, again, help) { const K = FEATS.pluies; Object.assign(F, { held: 0, hill: null, help: help || 0, need: help >= 3 ? K.alone : K.need, called: [] }); world.players.left.gold += K.gold * F.help; },
    /* Those who ran for shelter go back to their road. */
    free(world, F) { for (const u of world.units) if (F.called.includes(u.id)) u.errand = null; F.called = []; },
    step(world, F) {
      const K = FEATS.pluies, v = featPower(world, 'vajra'), h = F.hill; if (v && F.help && !v.early) { v.early = true; v.left += K.early; } F.mark = v && v.phase === 'coil' && !v.prey.dead ? v.prey.id : 0; F.left = F.mark ? v.left : 0;
      if (h && h.id !== (v && v.id)) { F.hill = null; this.free(world, F); return ''; } if (!h) return '';
      const under = featUnits(world, 'left').filter((u) => groundDist(u, h.x, LANE_Y) <= K.r); h.n = under.length; h.ok = h.n >= F.need && under.includes(v.prey);
      if (v.phase === 'coil') { for (const u of under) applyStatus(u, { tag: 'govardhan', kind: 'abri', rooted: true, dur: 0.15 }); return ''; }
      if (h.done) return ''; h.done = true; this.free(world, F);
      if (h.ok) { featDrop(world, v); F.held++; F.hill = null; featNews(F, 'held', { x: h.x }); return F.held >= K.want ? 'won' : ''; }
      featNews(F, 'fell', { x: h.x }); for (const u of under) applyHpLoss(world, u, Math.round(u.maxHp * K.crush)); F.hill = null; return '';
    },
    act(world, F, o) { const x = +o.x; if (o.a !== 'hill' || !isFinite(x)) return FEAT_NO(); if (!F.mark) return FEAT_NO('Aucun nuage : attendez qu\'Indra désigne une créature'); if (F.hill) return FEAT_NO('La colline est déjà levée'); F.hill = { x: clamp(x, 40, MAP_W - 40), id: featPower(world, 'vajra').id, n: 0, ok: false };
      if (F.help >= 2) featUnits(world, 'left').filter((u) => !u.errand && groundDist(u, F.hill.x, LANE_Y) <= FEATS.pluies.call).forEach((u, i) => { u.errand = { x: F.hill.x + ((i % 5) - 2) * 7, y: LANE_Y + ((i % 3) - 1) * 6 }; F.called.push(u.id); });
      return FEAT_OK; },
  },
  /* AGNI. The three fires of the Vedic rite burn at the same time on the road, each with its own hunger. That of the hearth eats what leaves the player's dwellings, that of the ancestors grows with each of his dead: they go out when they are given nothing.
   * That of the offerings cannot be starved: it has to be gorged with butter, as king Shvetaki did for twelve years until Agni fell ill (Mahabharata, long version, Adi Parva 225). Butter poured on the two others only feeds them.
   * A fire that is out catches again from the others: all three must be out together. `help`: lessons learnt in the forest of Naimisha (docs/20), in this order: 1 to light (a disciple burns a strip of ground around a fire: it has no more grass to live on, so it starves as fast as it should, no longer grows, and once out, stays out),
   * 2 to draw (the screen tells which fire is which ; the rules do not change), 3 to feed (the disciple carries all the butter at once, for free). F.state, the disciple: 'home' → 'walk' → 'work' → 'back'. F.job: { k: 'ring' or 'feast', i }. */
  feux: {
    start(world, F, again, help) {
      const K = FEATS.feux, at = featShuffle(world, K.at);
      Object.assign(F, { help: help || 0, fires: K.fires.map((k, i) => ({ kind: k, x: at[i], o: null, left: 0, full: 0, out: false, ring: false, back: 0 })), lit: false, rest: K.first, wait: 0, last: 0, who: null, state: '', job: null, stay: false, left: 0 });
      world.players.left.gold += K.gold * F.help; if (F.help) this.come(world, F);
    },
    come(world, F) { const V = FEATS.feux.who, s = world.players.left.sanctuaire, u = F.who = featSpawn(world, 'left', V.ref, 1, s.x + V.home, V.hp); u.speed = V.speed; u.bears = V.guard; F.state = 'home'; F.job = null; F.stay = false; this.walk(F, u.x); },
    walk(F, x) { F.to = x; F.who.errand = { x: x, y: LANE_Y - 10 }; },
    hunger: (f) => FEATS.feux.starve[f.kind] || 0,
    light(world, f) {
      const god = world.players.right, i = world.trial.def.power;
      addPower(world, god, i, f.x, LANE_Y, 'burn', { r: powerDef(god, i).radius, left: 1e6, life: 1e6, dps: divineDmgVal(god, i) * FEATS.feux.heat, t: 0, fasts: true }); f.o = world.powers[world.powers.length - 1]; f.left = this.hunger(f); f.full = 0; f.out = false; f.back = 0;
    },
    quench(world, F, f, k) { featDrop(world, f.o); f.o = null; f.out = true; f.full = 0; f.back = FEATS.feux.back; featNews(F, k, { i: F.fires.indexOf(f), ring: f.ring, x: f.x }); },
    feed(F, f, from, how) { const K = FEATS.feux; f.left = this.hunger(f); if (!f.ring) f.o.r = Math.min(CFG.agni.max, f.o.r + K.grow); f.o.log.push({ k: 'feed', x: from.x, y: from.y }); if (how) featNews(F, how, { i: F.fires.indexOf(f) }); },
    /* Butter on a fire: n helpings. Only the one of the offerings can have too much of it. */
    pour(world, F, f, from, n) { const K = FEATS.feux; if (f.kind !== 'offrandes') { this.feed(F, f, from, 'fat'); return; } f.full += n; this.feed(F, f, from, 'butter'); if (f.full >= K.gorge) this.quench(world, F, f, 'sick'); },
    step(world, F, dt) {
      const K = FEATS.feux; F.wait = Math.max(0, F.wait - dt); if (F.help) this.serve(world, F, dt);
      let newest = F.last, wave = null; for (const u of world.units) if (u.side === 'left' && u.creatureId && u !== F.who && u.id > F.last) { newest = Math.max(newest, u.id); if (!u.spectral) wave = u; } F.last = newest;
      if (!F.lit) { if ((F.rest -= dt) > 0) return ''; F.lit = true; for (const f of F.fires) this.light(world, f); featNews(F, 'lit'); return ''; }
      for (const f of F.fires) {
        if (f.out) { if (!f.ring && (f.back -= dt) <= 0) { this.light(world, f); featNews(F, 'relit', { i: F.fires.indexOf(f), x: f.x }); } continue; }
        if (wave && f.kind === 'foyer') this.feed(F, f, wave, 'wave');
        if (f.kind === 'offrandes') f.full = Math.max(0, f.full - K.digest * dt); else if ((f.left -= dt * (f.ring ? 1 : K.wild)) <= 0) this.quench(world, F, f, 'out');
      }
      return F.fires.every((f) => f.out) ? 'won' : '';
    },
    /* The disciple: he goes to the edge of a fire, works there, and comes home. */
    serve(world, F, dt) {
      const K = FEATS.feux, V = K.who, u = F.who; if (!u) { if ((F.left -= dt) <= 0) { this.come(world, F); featNews(F, 'pupil'); } return; }
      if (u.dead || !world.units.includes(u)) { F.who = null; F.state = ''; F.job = null; F.left = V.wait; featNews(F, 'lost'); return; }
      const f = F.job && F.fires[F.job.i]; if (f && F.state === 'walk' && (F.job.k === 'feast' ? f.out : f.ring)) { this.home(world, F); return; }   // no longer needed there
      if (F.state === 'walk') F.to = this.edge(f); u.errand = F.stay && F.state !== 'work' ? { x: u.x, y: u.y } : { x: F.to, y: LANE_Y - 10 };
      if (F.state === 'work') {
        if ((F.left -= dt) > 0) return; if (F.job.k === 'ring') { f.ring = true; if (f.out) f.back = K.back; featNews(F, 'ring', { i: F.job.i, x: f.x }); } else if (!f.out) this.pour(world, F, f, u, K.gorge); this.home(world, F); return;
      }
      if (F.stay || Math.abs(u.x - F.to) >= 4) return; if (F.state === 'walk') { F.state = 'work'; F.left = K.work[F.job.k]; } else if (F.state === 'back') F.state = 'home';
    },
    edge: (f) => f.x - (f.o ? f.o.r : 0) - FEATS.feux.edge,
    home(world, F) { F.job = null; F.state = 'back'; F.stay = false; this.walk(F, world.players.left.sanctuaire.x + FEATS.feux.who.home); },
    act(world, F, o) {
      const K = FEATS.feux, p = world.players.left;
      if (o.a === 'stay') { if (!F.who || (F.state !== 'walk' && F.state !== 'back')) return FEAT_NO(); F.stay = !F.stay; return FEAT_OK; }
      if (!['butter', 'ring', 'feast'].includes(o.a) || !isFinite(+o.x)) return FEAT_NO(); if (!F.lit) return FEAT_NO('Aucun feu ne brûle');
      const i = F.fires.reduce((b, f, n) => (Math.abs(f.x - o.x) < Math.abs(F.fires[b].x - o.x) ? n : b), 0), f = F.fires[i]; if (Math.abs(f.x - o.x) > K.reach) return FEAT_NO('Touchez un des trois feux');
      if (o.a === 'butter') { if (f.out) return FEAT_NO('Ce feu est éteint'); if (F.wait > 0) return FEAT_NO(); if (p.gold < K.price) return FEAT_NO('Pas assez d\'or'); p.gold -= K.price; F.wait = K.pour; this.pour(world, F, f, { x: p.sanctuaire.x + 20, y: LANE_Y }, 1); return FEAT_OK; }
      if (F.help < (o.a === 'ring' ? 1 : 3)) return FEAT_NO(); if (!F.who) return FEAT_NO('Le disciple n\'est pas là'); if (F.state === 'work') return FEAT_NO('Le disciple est déjà à l\'ouvrage');
      if (o.a === 'ring' && f.ring) return FEAT_NO('Ce feu est déjà cerné'); if (o.a === 'feast' && f.out) return FEAT_NO('Ce feu est éteint');
      F.job = { k: o.a, i: i }; F.state = 'walk'; F.stay = false; this.walk(F, this.edge(f)); return FEAT_OK;
    },
    died(world, F, u) { if (u.side !== 'left' || u === F.who || u.spectral) return; const f = F.fires.find((q) => q.kind === 'ancetres'); if (f.o) this.feed(F, f, u, 'dead'); },
  },
  /* SHIVA. Five dances, one for each of his acts. A beat struck in time draws the flames in, a mistake lets them out ; a dance is held if they end up smaller than they began.
   * `help`: 1 to count (a bright ring shows when to strike ; without it, only the drum does), 2 the silence (the ring is seen in the veiled dance too), 3 the ring of lamps (a beat in time heals the creatures caught in the flames). */
  danses: {
    start(world, F, again, help) { F.help = help || 0; world.players.left.gold += FEATS.danses.gold * F.help; Object.assign(F, { held: 0, o: null, rest: FEATS.danses.first, i: 0, good: 0, bad: 0 }); },
    step(world, F, dt) {
      const K = FEATS.danses, T = CFG.tandava, o = F.o;
      if (!o) {
        if ((F.rest -= dt) > 0) return ''; const at = godAim(world, world.trial.def.power); if (!at) { F.rest = 1; return ''; }
        addPower(world, world.players.right, world.trial.def.power, clamp(at.x, 60, MAP_W - 60), LANE_Y, 'dance', { r: K.r, beat: 0, next: K.lead + K.count * K.beats[F.held][0], period: K.beats[F.held][0], rest: 0, left: 0, dmg: 0, t: 0, over: false, rolled: false, held: true, veiled: F.help < 1 || (F.held === K.veil && F.help < 2) });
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
      const K = FEATS.danses, o = F.o; if (ok) { if (F.help >= 3) for (const u of world.units) if (u.side === 'left' && !u.dead && inFire(o, u)) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * K.heal)); F.good++; o.beat++; o.log.push({ k: 'beat', r: o.r }); } else F.bad++;
      o.r = clamp(o.r + (ok ? -K.step : K.step), K.least, K.most); featNews(F, ok ? 'beat' : 'miss'); F.i++; o.rest = CFG.tandava.rest; o.rolled = false; if (F.i < F.beats.length) { o.period = F.beats[F.i]; o.next += o.period; }
    },
    act(world, F, o) { if (o.a !== 'beat' || !F.o) return FEAT_NO(); if (F.o.rest > 0) return FEAT_OK; this.beat(world, F, Math.abs(F.o.next) <= CFG.tandava.tol); return FEAT_OK; },
  },
  /* VISHNU. Bali's promise: three pieces of ground, each wider, that the player chooses to give. With no room left, or no answer, his foot comes down on the Sanctuary. Then the player must last.
   * `help`: 1 the rope (the next step is known before he asks, and there is more time to choose), 2 the ground (each step takes less room), 3 the ship (the first promise missed costs nothing). */
  promesse: {
    wide: (F, i) => Math.round(CFG.vishnou.radii[i] * (F.help >= 2 ? FEATS.promesse.small : 1)),
    start(world, F, again, help) { F.help = help || 0; F.spared = false; world.players.left.gold += FEATS.promesse.gold * F.help; Object.assign(F, { steps: [], asked: 0, foot: 0, ask: null, rest: FEATS.promesse.first, stand: 0, o: null }); },
    step(world, F, dt) {
      const K = FEATS.promesse, V = CFG.vishnou; if (F.o) for (const s of F.o.steps) if (s.fall <= 0 && s.left < 3) s.left = 3;
      if (F.ask) { F.ask.left -= dt; if (F.ask.left <= 0) { F.ask = null; return this.foot(world, F); } return ''; }   // to say nothing is to refuse
      if (F.asked >= V.radii.length) { F.stand += dt; return F.stand >= K.stand ? 'won' : ''; }
      if ((F.rest -= dt) > 0) return ''; const r = this.wide(F, F.asked);
      if (featGround(F).some((g) => g[1] - g[0] >= r * 2)) { F.ask = { r: r, left: K.time + (F.help >= 1 ? K.longer : 0), all: K.time + (F.help >= 1 ? K.longer : 0) }; featNews(F, 'ask'); return ''; }
      return this.foot(world, F);
    },
    foot(world, F) { const s = world.players.left.sanctuaire; F.asked++; if (F.help >= 3 && !F.spared) { F.spared = true; F.rest = FEATS.promesse.every; featNews(F, 'spared', { x: s.x }); return ''; } F.foot++; F.rest = FEATS.promesse.every; featNews(F, 'foot', { x: s.x }); s.hp = Math.max(1, s.hp - Math.round(s.maxHp / 2)); return F.foot >= 2 ? 'lost' : ''; },   // twice: the promise is broken
    give(world, F, x) {
      const s = { x: x, r: F.ask.r }, god = world.players.right; F.steps.push(s); F.ask = null; F.asked++; F.rest = FEATS.promesse.every; featNews(F, 'given', { x: x });
      if (!F.o || !world.powers.includes(F.o)) { addPower(world, god, world.trial.def.power, x, LANE_Y, 'hold', { steps: [], wait: 1e6, gate: null, called: true }); F.o = world.powers[world.powers.length - 1]; }
      F.o.steps.push(newStep(s)); F.o.x = x;
    },
    act(world, F, o) { const x = +o.x; if (o.a !== 'give' || !isFinite(x) || !F.ask) return FEAT_NO(); if (!featFits(F, x, F.ask.r)) return FEAT_NO('Ce pas ne tient pas ici'); this.give(world, F, x); return FEAT_OK; },
  },
  /* DURGA. Eight weapons, one after the other, on the player's champion, who changes shape. Each shape has its armour (TYPE_MULT), and she never lets the same one serve twice in a row. A weapon is only seen shortly before it strikes, and a shape takes a moment to come.
   * `help`: 1 the gifts (this weapon and the next are known), 2 the shapes (they change at once), 3 the moment (a weapon held heals more). */
  formes: {
    seen: (F) => F.help >= 1 || F.left <= FEATS.formes.sight,
    start(world, F, again, help) {
      F.help = help || 0; F.next = ''; F.turn = 0; world.players.left.gold += FEATS.formes.gold * F.help;
      const K = FEATS.formes; Object.assign(F, { held: 0, i: 0, left: K.first, form: 'homme', spent: '', list: this.deal(world) });
      const u = F.who = featSpawn(world, 'left', K.who, K.rank, K.at, K.hp); u.bears = K.guard; u.errand = { x: K.at, y: LANE_Y }; u.armor = K.forms.homme;
    },
    deal(world) { const W = FEATS.formes.weapons; let l; do l = featShuffle(world, W.map((w, i) => i)); while (l.some((w, i) => i && W[w][1] === 'contondant' && W[l[i - 1]][1] === 'perce')); return l; },   // the staff has one answer only: it never comes right after a weapon that could have used it up
    step(world, F, dt) {
      const K = FEATS.formes, u = F.who; if (u.dead || !world.units.includes(u)) return 'lost'; if (F.next && (F.turn -= dt) <= 0) this.take(F, F.next); if ((F.left -= dt) > 0) return '';
      const w = K.weapons[F.list[F.i]], ok = F.form !== F.spent && typeMult(w[1], K.forms[F.form]) < 1; F.left = K.every - K.faster * (ok ? F.held + 1 : 0);
      if (ok) { F.held++; F.i++; F.spent = F.form; u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * K.heal * (F.help >= 3 ? K.care : 1))); } else { F.held = 0; F.i = 0; F.spent = ''; F.list = this.deal(world); applyHpLoss(world, u, Math.round(u.maxHp * K.wound)); if (u.hp <= 0 && !u.dead) handleDeath(world, u); }
      featNews(F, ok ? 'held' : 'hit', { w: w[0], x: u.x, y: u.y }); return F.held >= K.weapons.length ? 'won' : u.dead ? 'lost' : '';
    },
    act(world, F, o) { const K = FEATS.formes; if (o.a !== 'form' || !Object.prototype.hasOwnProperty.call(K.forms, o.id)) return FEAT_NO(); if (o.id === F.spent) return FEAT_NO('Durga connaît déjà cette forme'); if (F.help >= 2) this.take(F, o.id); else if (o.id === F.form) F.next = ''; else if (o.id !== F.next) { F.next = o.id; F.turn = K.turn; } return FEAT_OK; },
    take(F, id) { F.form = id; F.next = ''; F.who.armor = FEATS.formes.forms[id]; },
  },
  /* BRAHMA. His champion was promised that nothing would kill him in some places, nor at some hours. The player draws him where, and when, the promise says nothing. The vow is read out at the start, then it has to be remembered.
   * `help`: 1 to recite (it stays written), 2 the foam (the forgotten place shines on the road), 3 the threshold (a conch sounds before the forgotten hour, and he can be challenged twice as often). */
  voeu: {
    pause: (F) => (F.help >= 3 ? FEATS.voeu.soon : FEATS.voeu.every),
    start(world, F, again, help) {
      F.help = help || 0; F.conch = false; world.players.left.gold += FEATS.voeu.gold * F.help;
      const K = FEATS.voeu, vow = K.vows[again ? Math.floor(world.rng() * K.vows.length) : 0], god = world.players.right;
      const u = F.who = featSpawn(world, 'right', K.who, K.rank, god.sanctuaire.x - 60, K.hp); Object.assign(F, { place: vow[0], hour: vow[1], open: false, wait: 0, boon: null, hp: u.hp }); this.go(world, F, world.players.left.sanctuaire.x + 26);
    },
    go(world, F, x) { F.to = x; F.who.errand = { x: x, y: LANE_Y }; },
    step(world, F, dt) {
      const K = FEATS.voeu, u = F.who, i = world.trial.def.power; if (u.dead || !world.units.includes(u)) return 'won'; F.wait = Math.max(0, F.wait - dt);
      if (F.help >= 3) { const h = featHour(world), near = !FEAT_HOUR[F.hour](h.i) && FEAT_HOUR[F.hour]((h.i + 1) % 4) && h.left <= K.warn; if (near && !F.conch) featNews(F, 'conch'); F.conch = near; }
      const open = FEAT_PLACE[F.place](u.x) && FEAT_HOUR[F.hour](featHour(world).i); if (open !== F.open) { F.open = open; featNews(F, open ? 'open' : 'shut', { x: u.x }); }
      if (!open) u.hp = Math.max(u.hp, F.hp); F.hp = u.hp;
      if (open) { if (F.boon) { featDrop(world, F.boon); F.boon = null; } } else if (!F.boon) { addPower(world, world.players.right, i, u.x, u.y, 'boon', { ward: u.id, body: u, flaw: 'magie', left: 1e6, beat: 0, sealed: true }); F.boon = world.powers[world.powers.length - 1]; }
      if (F.boon) F.boon.left = 1e6; return '';
    },
    act(world, F, o) { const x = +o.x; if (o.a !== 'defy' || !isFinite(x)) return FEAT_NO(); if (F.wait > 0) return FEAT_NO('Il marche déjà vers votre dernier défi'); this.go(world, F, clamp(x, 60, MAP_W - 60)); F.wait = this.pause(F); featNews(F, 'defy', { x: x }); return FEAT_OK; },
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

/* help: how much of the quest against this god is done (QUESTS), if there is one. */
function startFeat(world, def, again, help) { const F = world.feat = { kind: def.feat, news: null }; FEAT_RULES[def.feat].start(world, F, again, help); }
function updateFeat(world, dt) { const F = world.feat; return FEAT_RULES[F.kind].step(world, F, dt); }
function actFeat(world, p, o) { const R = world.feat && p.side === 'left' && FEAT_RULES[world.feat.kind]; return R && R.act ? R.act(world, world.feat, o) : FEAT_NO(); }
/* Called by the simulation: share of a blow that goes through, a creature that has just fallen. */
function featHurt(world, target, attacker) { const R = FEAT_RULES[world.feat.kind]; return R.hurt ? R.hurt(world, world.feat, target, attacker) : 1; }
function featDied(world, u) { const R = FEAT_RULES[world.feat.kind]; if (R.died) R.died(world, world.feat, u); }
