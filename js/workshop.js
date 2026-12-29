/* =====================================================================
 * Myths Fight — workshop.js
 * The mode « Rééquilibrage » (docs/06 §1quater), for the administrators: everything of the game can be placed, moved and changed in one arena, for both sides.
 * Two halves:
 *   - the world: `world.workshop` marks it. Every change asked by the interface (js3d/workshop-ui.js) is an order { k: 'lab', do: name, ... } carried out by run() ;
 *   - the numbers under trial: laid over those of js/data.js while the mode is open, taken away by close(). Nothing of them ever reaches another game.
 *       exact values of a creature, a dwelling or a tower: `rank` (at one rank) and `line` (a factor, at all of them), read by tuned() in js/data.js ;
 *     A real game started from the mode is played with them too (world.tryout, js3d/main3d.js): the mode stays open meanwhile.
 *       everything else (powers, abilities, artefacts, rules): `paths`, written in the tables themselves, whose first values are kept in `first`.
 * ===================================================================== */
const Workshop = (function () {
  const KEY = 'mythfight_reequilibrage', NO = { ok: false }, SIDES = ['left', 'right'];
  const blank = () => ({ rank: {}, line: {}, paths: {}, scene: null });
  let S = blank(), first = {}, open = false;

  /* --- The numbers under trial --- */
  const ROOTS = { pouvoir: () => POWERS, regle: () => CFG, type: () => TYPE_MULT, rang: () => RANK_MULT, artefact: () => ARTEFACTS, influence: () => INFLUENCES, crea: () => CREATURES, skill: () => LINEAGE_SKILLS };
  const POWERS = {}; for (const f of FACTION_MENU_IDS) for (const pw of FACTIONS[f].powers) POWERS[pw.id] = pw;
  const gods = () => Object.values(POWERS);
  /* Where a path leads: { o, k }, the table and its key. null if nothing is there. */
  function at(path) {
    const l = String(path).split('/'), k = l.pop(); let o = Object.prototype.hasOwnProperty.call(ROOTS, l[0]) ? ROOTS[l[0]]() : null;
    for (const s of l.slice(1)) o = o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, s) ? o[s] : null;
    return o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? { o: o, k: k } : null;
  }
  const value = (path) => { const a = at(path); return a ? a.o[a.k] : undefined; }, origin = (path) => (path in first ? first[path] : value(path));
  const fits = (v, like) => (typeof like === 'number' ? typeof v === 'number' && isFinite(v) && v >= 0 : typeof v === typeof like && typeof like !== 'object');
  function put(path, v) {
    const a = at(path); if (!a || !fits(v, a.o[a.k])) return false;
    if (!(path in first)) first[path] = a.o[a.k];
    a.o[a.k] = v;
    if (v === first[path]) { delete first[path]; delete S.paths[path]; } else S.paths[path] = v;
    return true;
  }
  const STATS = { crea: ['hp', 'dmg', 'range', 'speed', 'atkSpeed', 'vision', 'attack', 'armor'], home: ['hp', 'interval', 'income', 'cost'], tower: ['hp', 'dmg', 'range', 'atkSpeed', 'attack', 'cost'] };
  function lay(kind, id, n, st) {   // called through tuned(), js/data.js
    const L = S.line[kind + '|' + id], R = S.rank[kind + '|' + id + '|' + n];
    if (L) for (const k in L) if (k in st) { st[k] = typeof st[k] === 'number' ? st[k] * L[k] : L[k]; if (kind !== 'tower' && (k === 'hp' || k === 'dmg')) st[k] = Math.round(st[k]); }
    if (R) for (const k in R) if (k in st) st[k] = R[k];
    return st;
  }
  const solidOf = (id) => 1 + (FACTIONS[BUILDING_DEFS[id].faction].specialty.solid || 0);
  /* Values of the data at this rank, before what a building or a creature adds to them. `plain`: without the changes under trial. */
  function base(kind, id, n, plain) {
    const keep = TUNING, d = BUILDING_DEFS[id], T = CFG.tower; let st; TUNING = null;
    try {
      const e = demeureParams(id, n);
      st = kind === 'crea' ? computeStats(id, n) : kind === 'home' ? { hp: CFG.dwelling.hp + CFG.dwelling.perRank * (n - 1), interval: e.interval, income: e.income, cost: e.cost }
        : { hp: d.hp * RANK_MULT[n], dmg: d.dmg * RANK_MULT[n], range: d.range + T.rangeStep * (n - 1), atkSpeed: d.atkSpeed + T.atkSpeedStep * (n - 1), attack: d.attack, cost: e.cost };
    } finally { TUNING = keep; }
    return plain ? st : tuned(kind, id, n, st);
  }
  const near = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)) : a === b);
  const write = (map, key, k, v) => { if (v === undefined) { if (map[key]) { delete map[key][k]; if (!Object.keys(map[key]).length) delete map[key]; } } else (map[key] = map[key] || {})[k] = v; };
  /* A value for a creature, a dwelling or a tower. scope 'rank': at this rank ; 'line': at every rank, in the same proportion. v undefined: the value of the data again. */
  function tune(kind, id, n, k, v, scope) {
    if (!STATS[kind] || STATS[kind].indexOf(k) < 0 || !(kind === 'crea' ? CREATURES : BUILDING_DEFS)[id]) return false;
    const line = kind + '|' + id, key = line + '|' + n, was = base(kind, id, n, true)[k];
    if (v !== undefined && !fits(v, was)) return false;
    if (scope === 'line') {
      for (let r = 1; r <= RANK_MAX; r++) write(S.rank, line + '|' + r, k, undefined);
      write(S.line, line, k, v === undefined || near(v, was) || !(typeof was !== 'number' || was > 0) ? undefined : typeof was === 'number' ? v / was : v);
    } else { write(S.rank, key, k, undefined); if (v !== undefined && !near(v, base(kind, id, n)[k])) write(S.rank, key, k, v); }
    return true;
  }
  /* Everything changed, oldest tables first: { id, kind, ref, n (0: all ranks), k, was, now } or { id, path, was, now }. */
  function changes() {
    const out = [];
    for (const map of ['line', 'rank']) for (const key in S[map]) {
      const [kind, ref, n] = key.split('|');
      for (const k in S[map][key]) out.push({ id: map + '|' + key + '|' + k, kind: kind, ref: ref, n: +n || 0, k: k, was: base(kind, ref, +n || 1, true)[k], now: n ? S.rank[key][k] : base(kind, ref, 1, true)[k] * S.line[key][k] || S.line[key][k] });
    }
    for (const p in S.paths) out.push({ id: 'path|' + p, path: p, was: first[p], now: S.paths[p] });
    return out;
  }
  function undo(id) {
    const [map, ...l] = String(id).split('|');
    if (map === 'path') { const p = l.join('|'); if (p in first) put(p, first[p]); return; }
    const k = l.pop(); if (S[map]) write(S[map], l.join('|'), k, undefined);
  }
  function reset() { for (const p in first) put(p, first[p]); S.rank = {}; S.line = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window: kept until the page closes */ } }
  function load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* unreadable: goes on with those of the page */ }
    if (!d || typeof d !== 'object') d = S; S = blank();
    for (const key in d.line || {}) { const [kind, id] = key.split('|'); for (const k in d.line[key]) if (STATS[kind] && STATS[kind].indexOf(k) >= 0 && base(kind, id, 1, true)) { const v = d.line[key][k], was = base(kind, id, 1, true)[k]; if (typeof was === 'number' ? typeof v === 'number' && isFinite(v) && v >= 0 : typeof v === 'string') write(S.line, key, k, v); } }
    for (const key in d.rank || {}) { const [kind, id, n] = key.split('|'); for (const k in d.rank[key]) tune(kind, id, clamp(n | 0, 1, RANK_MAX), k, d.rank[key][k], 'rank'); }
    for (const p in d.paths || {}) put(p, d.paths[p]);
    if (d.scene && Array.isArray(d.scene.units) && Array.isArray(d.scene.buildings)) S.scene = d.scene;
  }
  function start(world) {
    close(); open = true; TUNING = lay; try { load(); } catch (e) { reset(); S = blank(); }
    world.workshop = { land: { left: world.players.left.faction, right: world.players.right.faction }, last: null, fell: {}, spots: {}, temple: {}, go: false };
    for (const s of SIDES) {
      const p = world.players[s], n = gods().length; p.gods = gods(); p.free = true;
      p.unlocked = Array(n).fill(true); p.powerCd = Array(n).fill(0); p.toggles = Array(n).fill(false); p.powerLvls = Array(n).fill(0); p.powerCards = [];
      p.sanctuaire.hp = p.sanctuaire.maxHp = CFG.sanctuaire.hp;
    }
    return world;
  }
  function close() { if (!open) return; open = false; const keep = S.paths; for (const p in first) { const a = at(p); if (a) a.o[a.k] = first[p]; } first = {}; S.paths = keep; TUNING = null; }

  /* --- The arena --- */
  const uid = () => { const b = newBuilding('left', FACTIONS.olympe.buildOrder[0], 0, 0, 1, 1); return b.id; };   // the next number of the game
  const find = (w, id) => w.units.find((u) => u.id === id && !u.dead) || w.buildings.find((b) => b.id === id && !b.dead) || null;
  const all = (w, ids) => (Array.isArray(ids) ? ids : []).map((id) => find(w, id)).filter(Boolean);
  const rankIn = (n) => clamp(n | 0, 1, RANK_MAX), inX = (x) => clamp(+x || 0, 4, MAP_W - 4), inY = (y) => clamp(+y || 0, LANE_Y - 170, LANE_Y + 170), num = (v) => typeof v === 'number' && isFinite(v);
  const kindOf = (e) => (e.type === 'recruit' ? 'home' : e.type === 'tower' ? 'tower' : 'crea'), refOf = (e) => (e.type ? e.defId : e.creatureId);
  const relics = (l, id) => { const ok = (Array.isArray(l) ? l : []).filter((a, i) => ARTEFACTS[a] && canCarry(a, id) && l.indexOf(a) === i); return ok.length ? ok : null; };
  const arts = (l, id) => { const T = LINEAGE_SKILLS[id], ok = T && Array.isArray(l) ? l.filter((s, i) => T.skills[s] && l.indexOf(s) === i) : []; return ok.length ? ok : null; };
  function addUnit(w, o) {
    if (!CREATURES[o.ref] || SIDES.indexOf(o.side) < 0 || !num(o.x) || !num(o.y)) return null;
    const n = rankIn(o.rank);
    if (!spawnUnit(w, { side: o.side, creatureId: o.ref, rankNum: n, rank: tierOfRank(n), x: inX(o.x), skills: arts(o.skills, o.ref) || [] }, { dx: 0, dy: 0 })) return null;
    const u = w.units[w.units.length - 1]; u.x = inX(o.x); u.y = inY(o.y); u.artefacts = relics(o.artefacts, o.ref);
    if (o.own) u.own = Object.assign({}, o.own); if (o.still) u.still = true; if (o.eternal) u.eternal = true;
    if (u.skills) w.skilled = true; u.dealt = u.taken = 0; u.since = w.t; settle(w, u); u.hp = num(o.hp) ? clamp(o.hp, 1, u.maxHp) : u.maxHp; return u;
  }
  function addBuilding(w, o) {
    if (!BUILDING_DEFS[o.ref] || SIDES.indexOf(o.side) < 0 || !num(o.x) || !num(o.y)) return null;
    const b = newBuilding(o.side, o.ref, inX(o.x), inY(o.y), solidOf(o.ref), 1), n = rankIn(o.rank);
    b.rankNum = n; b.rank = tierOfRank(n); if (num(o.facing)) b.facing = o.facing;
    if (o.statUp) for (const k in b.statUp) b.statUp[k] = clamp(o.statUp[k] | 0, 0, 99);
    if (b.type === 'recruit') { b.skills = arts(o.skills, o.ref) || []; if (o.artefact && relics([o.artefact], o.ref)) b.artefact = { ref: o.artefact, uid: 0 }; b.musterSize = clamp(o.muster | 0, 0, CFG.muster.maxSize); b.paused = !!o.paused; }
    if (o.own) b.own = Object.assign({}, o.own); if (o.eternal) b.eternal = true;
    b.dealt = b.taken = 0; b.since = w.t; w.buildings.push(b); settle(w, b); b.hp = num(o.hp) ? clamp(o.hp, 1, b.maxHp) : b.maxHp; if (b.type === 'recruit') b.spawnTimer = b.interval; return b;
  }
  /* What this building or creature is worth now: the data, the changes under trial, what it carries, then the values of its own. Its share of life stays. */
  function settle(w, e) {
    const share = e.maxHp > 0 ? e.hp / e.maxHp : 1, n = e.rankNum;
    if (!e.type) {
      const units = w.units; w.units = [e]; try { recomputeLiveUnits(w); } finally { w.units = units; }
    } else {
      const v = base(kindOf(e), e.defId, n);
      if (e.type === 'tower') { applyTowerStats(e); e.attack = v.attack; } else { e.maxHp = Math.round(v.hp * e.solid); e.interval = v.interval; e.income = v.income; }
    }
    if (e.own) for (const k in e.own) e[k === 'hp' ? 'maxHp' : k] = e.own[k];
    e.maxHp = Math.max(1, Math.round(e.maxHp)); e.hp = Math.max(1, Math.min(e.maxHp, Math.round(e.maxHp * share)));
    if (e.type === 'recruit') e.spawnTimer = Math.min(e.spawnTimer, e.interval);
  }
  function settleAll(w) {
    for (const e of w.units.concat(w.buildings)) if (!e.dead && e.hp > 0) settle(w, e);
    for (const s of SIDES) { const p = w.players[s], h = p.sanctuaire, k = h.hp / h.maxHp; h.maxHp = Math.max(1, CFG.sanctuaire.hp); h.hp = Math.max(1, Math.round(h.maxHp * k)); recomputeIncome(w, p); }
  }
  function drop(w, e) {
    if (e.squad) for (const m of e.squad) if (m) { m.squadLeader = m.squadLeaderRef = m.squadSlot = null; }
    e.dead = true; e.gone = true;   // no death, no gold
    w.units = w.units.filter((u) => u !== e); w.buildings = w.buildings.filter((b) => b !== e);
  }
  const FLYING = ['projectiles', 'pendingProjectiles', 'pendingStrikes', 'pendingHits', 'pendingCatapults', 'pendingBeams', 'pendingTraits', 'pendingGazes', 'pendingRallies', 'beams', 'cries', 'gazes', 'walls', 'waves', 'powers', 'regrows'];
  function wipe(w, what) {
    if (what !== 'buildings') { for (const u of w.units.slice()) drop(w, u); for (const k of FLYING) w[k] = []; w.skillFx = []; }
    if (what !== 'units') for (const b of w.buildings.slice()) drop(w, b);
    if (what === 'all') for (const s of SIDES) { const p = w.players[s]; p.toggles.fill(false); p.powerCd.fill(0); p.raPhase = 'idle'; p.fury = 0; p.worn = []; p.sanctuaire.hp = p.sanctuaire.maxHp; p.fragments = newFragments(); p.rung = []; }
    for (const s of SIDES) recomputeIncome(w, w.players[s]);
  }
  /* The same one, somewhere: enough to put it back later. */
  const photo = (e) => (e.type
    ? { side: e.side, ref: e.defId, rank: e.rankNum, x: e.x, y: e.y, facing: e.facing, statUp: Object.assign({}, e.statUp), skills: e.skills || [], artefact: e.artefact ? e.artefact.ref : '', muster: e.musterSize || 0, paused: !!e.paused, own: e.own, eternal: !!e.eternal }
    : { side: e.side, ref: e.creatureId, rank: e.rankNum, x: e.x, y: e.y, artefacts: e.artefacts || [], skills: e.skills || [], own: e.own, still: !!e.still, eternal: !!e.eternal });
  const copy = (o) => JSON.parse(JSON.stringify(o));
  function people(w, side, id) {
    if (FACTION_MENU_IDS.indexOf(id) < 0) return false;
    const p = w.players[side], s = FACTIONS[id].specialty; p.faction = p.sanctuaire.faction = id; p.evolveCut = s.evolve || 0; p.zeal = s.zeal || 0; return true;
  }
  /* A new number: the interface then draws it anew, with its colours and its model. */
  const renumber = (e) => { const was = e.id; e.id = uid(); return was; };
  const DO = {
    unit(w, o) {   // several: in rows of five around the point
      const n = clamp(o.n | 0, 1, 40), got = [];
      for (let i = 0; i < n; i++) {
        const c = i % 5, r = (i / 5) | 0, cols = Math.min(5, n - r * 5), dir = o.side === 'left' ? -1 : 1, u = addUnit(w, Object.assign({}, o, { x: o.x + dir * r * 12, y: o.y + (c - (cols - 1) / 2) * 9 }));
        if (!u) return got.length || w.units.length < CFG.unitCap ? { ok: !!got.length, ids: got } : { ok: false, why: 'L’arène est pleine de créatures' };
        got.push(u.id);
      }
      return { ok: true, ids: got };
    },
    building(w, o) { const b = addBuilding(w, o); if (!b) return NO; recomputeIncome(w, w.players[b.side]); return { ok: true, ids: [b.id] }; },
    move(w, o) { for (const m of Array.isArray(o.to) ? o.to : []) { const e = find(w, m.id); if (e && num(m.x) && num(m.y)) { e.x = inX(m.x); e.y = inY(m.y); } } return { ok: true }; },
    turn(w, o) { for (const e of all(w, o.ids)) if (e.type && num(o.facing)) e.facing = o.facing; return { ok: true }; },
    remove(w, o) { const l = all(w, o.ids); for (const e of l) drop(w, e); for (const s of SIDES) recomputeIncome(w, w.players[s]); return { ok: l.length > 0 }; },
    double(w, o) {
      const got = all(w, o.ids).map((e) => { const p = copy(photo(e)), far = e.type ? 34 : 10; p.y = p.y + far > LANE_Y + 170 ? p.y - far : p.y + far; return (e.type ? addBuilding : addUnit)(w, p); }).filter(Boolean);
      for (const s of SIDES) recomputeIncome(w, w.players[s]); return { ok: got.length > 0, ids: got.map((e) => e.id) };
    },
    heal(w, o) {   // life, gauges and recharges ; nothing weighs on it any more
      for (const e of all(w, o.ids)) { e.hp = e.maxHp; if (e.type) { if (e.sway) e.sway = null; continue; } e.statuses = null; e.abilityCds = null; for (const k in GAUGE_DEFS) { const g = GAUGE_DEFS[k]; if (e[g.max]) e[g.cur] = e[g.max]; } if (e.pool != null) e.pool = e.poolMax; }
      return { ok: true };
    },
    set(w, o) {   // still, eternal, paused, muster, statUp: { stat: level }, hp
      for (const e of all(w, o.ids)) {
        if ('still' in o && !e.type) e.still = !!o.still;
        if ('eternal' in o) e.eternal = !!o.eternal;
        if (e.type === 'recruit') { if ('paused' in o) e.paused = !!o.paused; if ('muster' in o) { const n = o.muster | 0; e.musterSize = n < CFG.muster.minSize ? 0 : Math.min(n, CFG.muster.maxSize); } }
        if (o.statUp && e.type) for (const k in o.statUp) if (k in e.statUp) e.statUp[k] = clamp(o.statUp[k] | 0, 0, 99);
        if (o.statUp) settle(w, e);
        if (num(o.hp)) e.hp = clamp(Math.round(o.hp), 1, e.maxHp);
      }
      return { ok: true };
    },
    side(w, o) {
      const was = [], ids = [];
      for (const e of all(w, o.ids)) {
        if (e.squad || e.squadLeader) { const p = copy(photo(e)); p.side = opposite(e.side); drop(w, e); const u = addUnit(w, p); if (u) { u.spot = e.spot; ids.push(u.id); } continue; }
        e.side = opposite(e.side); if (!e.type) { e.faceX = e.side === 'left' ? 1 : -1; e.faceY = 0; } was.push(renumber(e)); ids.push(e.id);
      }
      for (const s of SIDES) recomputeIncome(w, w.players[s]); return { ok: true, was: was, ids: ids };
    },
    rank(w, o) {
      const was = [], ids = [], n = rankIn(o.rank);
      for (const e of all(w, o.ids)) { if (e.rankNum === n) { ids.push(e.id); continue; } e.rankNum = n; e.rank = tierOfRank(n); if (!e.type) { for (const k in GAUGE_DEFS) for (const f of ['cur', 'max', 'regen']) delete e[GAUGE_DEFS[k][f]]; e.hydraHeads = 0; } settle(w, e); if (!e.type) e.hp = e.maxHp; was.push(renumber(e)); ids.push(e.id); }
      for (const s of SIDES) recomputeIncome(w, w.players[s]); return { ok: true, was: was, ids: ids };
    },
    relic(w, o) {   // laid if it is not there, taken away otherwise
      let n = 0; if (!ARTEFACTS[o.ref]) return NO;
      for (const e of all(w, o.ids)) {
        if (e.type === 'tower' || !canCarry(o.ref, e.creatureId)) continue; n++;
        if (e.type) e.artefact = e.artefact && e.artefact.ref === o.ref ? null : { ref: o.ref, uid: 0 };
        else { const l = e.artefacts || []; e.artefacts = relics(l.indexOf(o.ref) >= 0 ? l.filter((a) => a !== o.ref) : l.concat(o.ref), e.creatureId); settle(w, e); }
      }
      return n ? { ok: true } : { ok: false, why: 'Cet artefact ne va pas à cette lignée' };
    },
    sway(w, o) { const l = all(w, o.ids).filter((e) => e.type === 'recruit'); if (!l.length || !INFLUENCES[o.ref]) return { ok: false, why: 'Il faut une demeure' }; for (const e of l) { const I = INFLUENCES[o.ref]; e.ward = 0; layInfluence({ side: I.bane ? opposite(e.side) : e.side }, { ref: o.ref, lv: clamp(o.lv | 0, 1, I.levels.length) }, e); } return { ok: true }; },
    skill(w, o) {
      for (const e of all(w, o.ids)) { if (e.type === 'tower') continue; const l = e.skills || [], id = String(o.id); e.skills = arts(l.indexOf(id) >= 0 ? l.filter((s) => s !== id) : l.concat(id), e.creatureId) || (e.type ? [] : null); if (!e.type) { if (e.skills) w.skilled = true; else e.maw = 0; settle(w, e); } }
      return { ok: true };
    },
    /* A number of this one alone ('one'), of its lineage at this rank ('rank') or at every rank ('line'). v null: the value of the data again. */
    stat(w, o) {
      const e = find(w, o.id); if (!e) return NO; const kind = kindOf(e), k = String(o.stat); if (STATS[kind].indexOf(k) < 0) return NO;
      const v = o.v === null ? undefined : o.v;
      if (o.scope === 'one') { if (k === 'cost' || (v !== undefined && !fits(v, k === 'hp' ? e.maxHp : e[k]))) return NO; const own = Object.assign({}, e.own); if (v === undefined) delete own[k]; else own[k] = v; e.own = Object.keys(own).length ? own : null; settle(w, e); return { ok: true }; }
      if (e.own && k in e.own) { delete e.own[k]; settle(w, e); }
      const b = base(kind, refOf(e), e.rankNum)[k], shown = k === 'cost' ? b : k === 'hp' ? e.maxHp : e[k], more = typeof b === 'number' && b > 0 && shown > 0 && Math.abs(shown / b - 1) > 0.02 ? shown / b : 1;   // what it carries is not part of the number that is kept
      if (!tune(kind, refOf(e), e.rankNum, k, typeof v === 'number' ? v / more : v, o.scope)) return NO;
      settleAll(w); save(); return { ok: true };
    },
    param(w, o) { if (!put(String(o.path), o.v === null ? origin(String(o.path)) : o.v)) return NO; settleAll(w); save(); return { ok: true }; },
    undo(w, o) { undo(o.id); settleAll(w); save(); return { ok: true }; },
    reset(w) { reset(); settleAll(w); save(); return { ok: true }; },
    level(w, o) { const p = w.players[o.side]; if (!p || !p.gods[o.i]) return NO; p.powerLvls[o.i] = clamp(o.lv | 0, 1, CFG.powerUp.maxLvl) - 1; return { ok: true }; },
    free(w, o) { for (const s of SIDES) { w.players[s].free = !!o.on; w.players[s].faveur = faveurMax(w.players[s]); } return { ok: true }; },
    ready(w) { for (const s of SIDES) { w.players[s].powerCd.fill(0); w.players[s].faveur = faveurMax(w.players[s]); } return { ok: true }; },
    harmony(w, o) { const p = w.players[o.side]; if (!p || !num(o.x) || !num(o.y)) return NO; if (w.powers.some((q) => q.kind === 'harmonie' && q.side === o.side)) return { ok: false, why: 'Pouvoir déjà en cours' }; if (!p.fragments.length || p.fragments.every((f) => f.spent)) p.fragments = newFragments(); const f = p.fragments.find((q) => !q.spent); breakFragment(w, p, f, inX(o.x), inY(o.y)); f.spent = false; w.workshop.go = true; return { ok: true }; },
    people: (w, o) => ({ ok: SIDES.indexOf(o.side) >= 0 && people(w, o.side, o.id) }),
    land(w, o) { if (FACTION_MENU_IDS.indexOf(o.id) < 0) return NO; for (const s of SIDES) if (o.side === s || o.side === 'both') w.workshop.land[s] = o.id; return { ok: true }; },
    temple(w, o) { const p = w.players[o.side]; if (!p) return NO; if (num(o.hp)) { p.sanctuaire.hp = clamp(Math.round(o.hp), 1, p.sanctuaire.maxHp); w.workshop.temple[o.side] = p.sanctuaire.hp < p.sanctuaire.maxHp ? p.sanctuaire.hp : 0; } if (o.fragments) { p.fragments = newFragments(); p.rung = []; } return { ok: true }; },
    wipe(w, o) { wipe(w, o.what); return { ok: true }; },
    keep(w) { S.scene = copy({ units: w.units.filter((u) => !u.dead && !u.spectral).map(photo), buildings: w.buildings.filter((b) => !b.dead).map(photo), people: { left: w.players.left.faction, right: w.players.right.faction }, land: w.workshop.land }); save(); return { ok: true }; },
    again(w) {
      const s = S.scene; if (!s) return { ok: false, why: 'Aucun placement retenu' };
      wipe(w, 'all'); w.workshop.last = null; w.workshop.fell = {};
      for (const k of SIDES) { if (s.people) people(w, k, s.people[k]); if (s.land && FACTION_MENU_IDS.indexOf(s.land[k]) >= 0) w.workshop.land[k] = s.land[k]; }
      for (const b of s.buildings) addBuilding(w, copy(b)); for (const u of s.units) addUnit(w, copy(u));
      for (const k of SIDES) recomputeIncome(w, w.players[k]); return { ok: true };
    },
    count(w) { for (const e of w.units.concat(w.buildings)) { e.dealt = e.taken = 0; e.since = w.t; } w.workshop.last = null; return { ok: true }; },
  };
  /* --- Back to the start --- */
  /* Every creature and building placed by hand has a spot: how it was last placed or changed by hand. What the fight does to it is not written there. */
  const PLACES = ['unit', 'building', 'double'], CHANGES = ['turn', 'set', 'heal', 'side', 'rank', 'relic', 'sway', 'skill', 'stat'];
  function note(w, e, put, o) {
    const T = w.workshop, was = T.spots[e.spot]; if (!was && !put) return;   // born from a dwelling: nobody placed it
    if (!was) e.spot = 's' + e.id;   // a building is told by its statUp: a creature may bear the same ref
    const p = T.spots[e.spot] = copy(photo(e));
    if (was) { if (!put) { p.x = was.x; p.y = was.y; } p.hp = was.hp; p.sway = was.sway; }
    if (o.do === 'set' && num(o.hp)) p.hp = e.hp < e.maxHp ? e.hp : undefined; if (o.do === 'heal') p.hp = p.sway = undefined; if (o.do === 'sway') p.sway = { ref: o.ref, lv: o.lv };
  }
  function remember(w, o, r) {
    const T = w.workshop, live = () => w.units.concat(w.buildings);
    if (PLACES.indexOf(o.do) >= 0) for (const e of all(w, r.ids)) note(w, e, true, o);
    else if (o.do === 'move') for (const m of Array.isArray(o.to) ? o.to : []) { const e = find(w, m.id); if (e && T.spots[e.spot]) note(w, e, true, o); }
    else if (CHANGES.indexOf(o.do) >= 0) for (const e of all(w, r.ids || o.ids || [o.id])) note(w, e, false, o);
    else if (o.do === 'again') { T.spots = {}; T.temple = {}; for (const e of live()) note(w, e, true, o); }
    else if (o.do === 'wipe') { for (const k in T.spots) if (o.what === 'all' || !!T.spots[k].statUp === (o.what === 'buildings')) delete T.spots[k]; if (o.what === 'all') T.temple = {}; }
  }
  /* The clock at zero, everything placed by hand back on its spot, alive ; what was born, cast or thrown since is gone. The numbers under trial stay. */
  DO.rewind = (w) => {
    const T = w.workshop, spots = T.spots, was = w.units.concat(w.buildings).map((e) => e.id), pairs = {}, old = {};
    for (const e of w.units.concat(w.buildings)) if (e.spot) old[e.spot] = e.id;
    wipe(w, 'all'); w.t = 0; delete w.sight; T.last = null; T.fell = {}; T.go = false;
    for (const s of SIDES) { const p = w.players[s]; delete p.hymnT; p.osirisT = p.raPhaseT = p.raDmgT = 0; p.incomeTimer = CFG.incomeTick; p.faveur = faveurMax(p); if (T.temple[s]) p.sanctuaire.hp = Math.min(p.sanctuaire.maxHp, T.temple[s]); }
    for (const k in spots) { const o = spots[k], e = (o.statUp ? addBuilding : addUnit)(w, copy(o)); if (!e) continue; e.spot = k; if (old[k]) pairs[old[k]] = e.id; if (o.sway) DO.sway(w, { ids: [e.id], ref: o.sway.ref, lv: o.sway.lv }); }
    for (const s of SIDES) recomputeIncome(w, w.players[s]); return { ok: true, was: was, pairs: pairs };
  };
  function run(w, o) {
    if (!Object.prototype.hasOwnProperty.call(DO, o.do)) return NO;
    const gone = o.do === 'remove' ? all(w, o.ids).map((e) => e.spot) : [], r = DO[o.do](w, o) || NO;
    if (r.ok) { for (const k of gone) delete w.workshop.spots[k]; remember(w, o, r); } return r;
  }

  /* --- What is measured --- */
  /* A blow has landed (damage(), js/sim.js). Without anyone behind it, it comes from a power: added to the last one cast by the other side. */
  function struck(w, by, to, dealt) {
    to.taken = (to.taken || 0) + dealt; if (by) { by.dealt = (by.dealt || 0) + dealt; if (to.dead) by.slain = (by.slain || 0) + 1; return; }
    const L = w.workshop.last; if (!L || to.side === L.side) return;
    L.dealt += dealt; if (!to.kind || to.kind !== 'sanctuaire') { if (L.hit.indexOf(to.id) < 0) L.hit.push(to.id); if (to.dead) L.slain++; }
  }
  /* A power is cast or lit: the count starts again, unless this is its second step, or it is refused. */
  function cast(w, p, i, act) {
    const was = w.workshop.last, second = activePower(w, p.side, p.gods[i].behavior, p.seat) || p.toggles[i];
    if (!second) w.workshop.last = { side: p.side, id: p.gods[i].id, lv: divinePowerLvl(p, i), dealt: 0, hit: [], slain: 0, t: w.t };
    const r = act(); if (r.ok) w.workshop.go = true; else w.workshop.last = was; return r;   // go: seen only if the time runs (js3d/workshop-ui.js)
  }
  /* End of each step: a Sanctuary brought down stands again, whole ; the moment is kept. */
  function step(w) { for (const s of SIDES) { const h = w.players[s].sanctuaire; if (h.hp <= 0) { h.hp = h.maxHp; w.players[s].rung = []; w.workshop.fell[s] = w.t; } } }

  return { start: start, close: close, on: () => open, run: run, settle: settleAll, step: step, struck: struck, cast: cast, base: base, value: value, origin: origin, changes: changes, solidOf: solidOf, kindOf: kindOf, STATS: STATS,
    changed: (kind, ref, n, k) => !!((S.rank[kind + '|' + ref + '|' + n] || {})[k] !== undefined || (S.line[kind + '|' + ref] || {})[k] !== undefined), touched: (path) => path in first, hasScene: () => !!S.scene, export: () => ({ line: S.line, rank: S.rank, paths: S.paths }) };
})();
/* The land of a side: that of its people, unless the workshop has chosen another. */
function landOf(world, side) { return world.workshop ? world.workshop.land[side] : world.players[side].faction; }
