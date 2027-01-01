/* =====================================================================
 * Myths Fight — essai.js
 * Plays a contribution (docs/28 « Essayer ») in the real game: the page opens as usual, and the proposal is laid over the data before anything is derived from them. A lineage joins its people ; a people takes the place
 * of the one it borrows its scenery and sounds from, so that nothing else has to know of it. Nothing is written in the browser, sent to the server nor earned in such a page: see `shield`.
 * The proposal comes from js3d/forge-ui.js through sessionStorage: it stays for this tab alone, until « Quitter l'essai ». Loaded before js/i18n.js and js/data.js, which call it at the right moments (join, rest, trees, models, notes).
 * The same functions write the files of the game when a proposal is accepted (tools/contribution.js): lineageOf, treeOf, modelsOf, noteOf, powersOf.
 * ===================================================================== */
const MFEssai = (function () {
  const KEY = 'mythfight_essai', C = typeof MFContrib !== 'undefined' ? MFContrib : require('./contrib.js'), TIERS = C.TIERS, FIRST = [1, 3, 5, 7];
  let now = null;   // { id, name, pack, files: { name → [version, size] }, server, from: the screen to go back to }

  /* --- From the sheet to the tables of the game --- */
  const SYNC = ['meleeImpactFrac', 'projReleaseFrac', 'projKind', 'projColor', 'projWindup'], copy = (o) => JSON.parse(JSON.stringify(o)), some = (o, keys) => { const r = {}; for (const k of keys) if (o && o[k] != null) r[k] = o[k]; return r; };
  const slotOf = (L, i) => L.id + '.' + TIERS[i], has = (files, slot) => !!(files && files[slot]);
  /* Entry of FACTIONS[…].lineages. lender: the one it borrows its sounds from, and its body until it has its own. */
  function lineageOf(P, L, lender, files) {
    const far = C.shoots(L.role), frac = far ? 'projReleaseFrac' : 'meleeImpactFrac', root = Object.assign({}, some(lender.base, SYNC), some(lender, SYNC)), rank = {};
    TIERS.forEach((t, i) => { const own = has(files, slotOf(L, i)), M = P.models[slotOf(L, i)], r = some((lender.rankBase || {})[t], SYNC); if (own && M) { for (const k of ['meleeImpactFrac', 'projReleaseFrac', 'projWindup']) delete r[k]; r[frac] = M.contact; } if (Object.keys(r).length) rank[t] = r; });
    return Object.assign({ id: L.id, role: L.role, base: copy(L.base), b: L.b, lignee: L.lignee, attack: L.attack, armor: L.armor }, far ? some(root, ['projReleaseFrac', 'projKind', 'projColor', 'projWindup']) : some(root, ['meleeImpactFrac']), Object.keys(rank).length ? { rankBase: rank } : {}, { noms: copy(L.noms), rankLore: copy(L.rankLore), lore: L.lore });
  }
  /* Arguments of SKILL_FORGE (js/skill-trees.js), after the name of the lineage. */
  function treeOf(L) { const s = {}; for (const k of C.KNOTS) if (L.skills[k]) { const x = L.skills[k]; s[k] = [x.fx, x.icon, copy(x.n), x.nom, x.myth]; } return [L.branches.slice(), L.paths.map((p, i) => (i === 1 ? [p.nom, p.why, p.side] : [p.nom, p.why])), s]; }
  const noteOf = (L) => ({ thread: L.thread, tiers: copy(L.tiers) });
  const turned = (M) => (M.turn || 0) * Math.PI / 2;
  /* One model. url(slot) → its address. */
  function unitOf(M, url) { return Object.assign({ url: url, height: M.height, rankScale: 1, faceOffset: turned(M), yOffset: 0, walkRate: M.walk, clips: copy(M.clips), clipDuration: M.dur }, M.far ? { launchBone: M.bone || null, releaseFrac: M.contact } : { impactSocket: M.bone || null, impactFrac: M.contact }); }
  /* Entry of UNIT_MODELS: a body for each tier, its own or that of the lender. G: { UNIT_MODELS, RANK_SCALE, unitModelDef }. */
  function modelsOf(P, L, files, url, G) {
    const far = C.shoots(L.role), one = TIERS.map((t, i) => {
      const s = slotOf(L, i), M = P.models[s]; if (has(files, s) && M) return unitOf(Object.assign({ far: far }, M), url(s));
      const base = G.UNIT_MODELS[L.like], tier = i === 2 ? 'mythique' : t, d = G.unitModelDef(base, tier, FIRST[i]); return Object.assign({ launchBone: null, releaseFrac: null, impactSocket: null, impactFrac: null, brace: null }, d, { rankScale: d.rankScale != null ? d.rankScale : G.RANK_SCALE[tier] });
    });
    return Object.assign({}, one[0], { ranks: { mythique: one[1], mythologique: one[2], legendaire: one[3] } });
  }
  const placeOf = (M, url) => Object.assign({ url: url, height: M.height }, M.turn ? { yaw: turned(M) } : {});
  /* The powers of a people: each takes the workings of one of the game, under its own name. */
  const UNLOCK = [0, 700, 900, 900, 900];
  function powersOf(P, known) { return P.people.powers.map((w, i) => { const d = copy(known[w.like]); return Object.assign(d, { nom: w.nom, desc: w.desc, unlock: UNLOCK[i] }, d.mode === 'toggle' ? {} : { cost: w.cost, cooldown: w.cooldown }); }); }

  /* --- In this page --- */
  const url = (slot) => now.server + '/depot/' + now.id + '/' + slot + '/' + now.files[slot][0], lines = () => now.pack.lineages.filter((l) => l.id);
  const mine = (ref) => (now ? lines().find((l) => C.refOf(now.pack, l) === ref) : null), sky = () => C.sky(now.pack);
  function join(F) {   // FACTIONS, before anything is derived from them
    if (!now) return; const P = now.pack, all = {}, known = {}; for (const f in F) { for (const l of F[f].lineages) all[f.slice(0, 3) + '_' + l.id] = l; for (const w of F[f].powers) known[w.id] = w; }
    const fresh = lines().filter((l) => all[l.like]).map((l) => lineageOf(P, l, all[l.like], now.files)), to = F[sky()];
    if (P.kind === 'lignee') { to.lineages.push(...fresh); return; }
    const p = P.people, S = F[p.specialty.like]; Object.assign(to, { nom: p.nom, accent: p.accent || to.accent, banner: p.banner || to.banner, sanctuaire: p.sanctuaire, lineages: fresh, tower: { nom: p.tower.nom, lore: p.tower.lore, shot: to.tower.shot } });
    if (S) to.specialty = Object.assign(copy(S.specialty), { nom: p.specialty.nom }); if (p.powers.length && p.powers.every((w) => known[w.like])) to.powers = powersOf(P, known); delete to.altar;
  }
  function rest(G) {   // the other tables of js/data.js
    if (!now) return; const s = sky(), tower = s.slice(0, 3) + '_tour', refs = lines().map((l) => C.refOf(now.pack, l)).filter((r) => G.CREATURES[r]);
    for (const l of lines()) { const r = C.refOf(now.pack, l); G.COMBAT_SFX[r] = G.COMBAT_SFX[l.like]; G.STRIKE_SFX[r] = G.STRIKE_SFX[l.like] || 'sky_star'; G.CARD_PORTRAITS[r] = [1, 1, 3, 3, 5, 5, 7]; }
    /* The deck of this people, on both sides of a trial: what is proposed first, then lineages it already has. */
    const deck = refs.slice(0, 3); for (const c of G.CARD_DECKS[s]) if (deck.length < 3 && c.kind === 'lignee' && G.CREATURES[c.ref] && deck.indexOf(c.ref) < 0) deck.push(c.ref);
    const N = [[4, 3, 3, 3, 2, 1, 0], [3, 2, 2, 2, 0, 0, 0], [2, 2, 2, 2, 0, 0, 0]]; G.CARD_DECKS[s] = [].concat(...deck.map((r, i) => G.rankCards(r, N[i])), G.rankCards(tower, [3, 1, 1, 0, 0, 0, 0], 'tour'), G.CARD_DECKS[s].filter((c) => c.kind === 'artefact'));
    if (now.pack.kind === 'peuple' && G.TRIALS[s]) G.TRIALS[s] = G.TRIALS[s].filter((t) => t.power < G.FACTIONS[s].powers.length);
  }
  function trees(forge) { if (now) for (const l of lines()) if (C.KNOTS.every((k) => l.skills[k])) forge(C.refOf(now.pack, l), ...treeOf(l)); }
  function models(G) {
    if (!now) return; const P = now.pack, F = now.files;
    for (const l of lines()) { const r = C.refOf(P, l), d = l.id + '.demeure'; if (!G.UNIT_MODELS[l.like]) continue; G.UNIT_MODELS[r] = modelsOf(P, l, F, url, G); G.BUILDING_MODELS[r] = has(F, d) && P.models[d] ? placeOf(P.models[d], url(d)) : G.BUILDING_MODELS[l.like]; }
    if (P.kind !== 'peuple') return; const s = sky(); if (has(F, 'sanctuaire') && P.models.sanctuaire) G.SANCTUARY_MODELS[s] = Object.assign(placeOf(P.models.sanctuaire, url('sanctuaire')), { yaw: Math.PI / 2 + turned(P.models.sanctuaire) });
    if (has(F, 'tour') && P.models.tour) G.BUILDING_MODELS[s.slice(0, 3) + '_tour'] = Object.assign(placeOf(P.models.tour, url('tour')), { muzzle: [0, P.models.tour.height * 0.9, 0] });
  }
  function notes(N) { if (now) for (const l of lines()) N[C.refOf(now.pack, l)] = noteOf(l); }
  /* The pictures of the game are files named after what they show: those of the proposal are on the server, or borrowed until its models are there. */
  function art(path) {
    if (!now) return path; const F = now.files, pic = (slot, how) => (has(F, slot + '.' + how) ? url(slot + '.' + how) : ''), tower = sky().slice(0, 3) + '_tour';
    let m = /\/(?:cards|sheets)\/([a-z]+_[a-z0-9]+)-(\d)(?:-(idle|attack))?\.webp$/.exec(path); const l = m && mine(m[1]);
    if (l) { const i = FIRST.reduce((a, r, k) => (+m[2] >= r ? k : a), 0), low = (typeof CARD_PORTRAITS !== 'undefined' && CREATURES[l.like] && cardPortraits(l.like)[FIRST[i] - 1]) || FIRST[i]; return pic(slotOf(l, i), m[3] || 'idle') || path.replace(m[1] + '-' + m[2], l.like + '-' + low); }
    if (now.pack.kind === 'peuple' && ((m && m[1] === tower) || path.endsWith('build-icons/' + tower + '.png'))) return pic('tour', 'idle') || path; if (now.pack.kind === 'peuple' && path.endsWith('sanctuaries/' + sky() + '.png')) return pic('sanctuaire', 'idle') || path;
    m = /\/build-icons\/([a-z]+_[a-z0-9]+)\.png$/.exec(path); const h = m && mine(m[1]); return h ? pic(h.id + '.demeure', 'idle') || path.replace(m[1], h.like) : path;
  }

  /* --- A page apart: what the browser keeps is read once, and changed only here. --- */
  function shield(all) {
    const kept = {}, seen = {}; try { const s = JSON.parse(localStorage.getItem('mythfight_settings')) || {}; kept.mythfight_settings = JSON.stringify(Object.assign(s, { allCards: true, debugMode: true })); kept.mythfight_lang = localStorage.getItem('mythfight_lang'); } catch (e) {}
    const skies = C.SKIES; Object.assign(kept, { mythfight_account: JSON.stringify({ name: 'Essai', token: 'essai', tester: 1, draft: true }), mythfight_collection: JSON.stringify({ own: {}, skies: skies, first: sky(), won: {}, beaten: {}, free: {} }),
      mythfight_progress: JSON.stringify({ intro: true, arena: true, multi: true, wins: 99, opened: [], decks: 9, codex: 9, trials: 0, mortelle: true, mythique: true, gift: 1, end: 1, notes: ['ia', 'decks', 'defi', 'multi', 'sandbox', 'editeur', 'testeur'], told: ['testeur'].concat(all || []), dare: '' }) });
    for (const k in kept) if (kept[k] != null) seen[k] = kept[k]; const keys = () => Object.keys(seen);
    const store = { getItem: (k) => (Object.prototype.hasOwnProperty.call(seen, k) ? seen[k] : null), setItem: (k, v) => { seen[k] = String(v); }, removeItem: (k) => { delete seen[k]; }, clear: () => { for (const k of keys()) delete seen[k]; }, key: (i) => keys()[i] || null, get length() { return keys().length; } };
    Object.defineProperty(window, 'localStorage', { configurable: true, value: store });
    return window.localStorage === store;
  }
  /* o.pack goes through the same sieve as everywhere: what is in sessionStorage is not trusted more than the rest. */
  function use(o) { const pack = o && C.shape(o.pack); if (!pack || !/^[0-9a-f]{32}$/.test(o.id)) return false; const files = {}; for (const n of C.fileNames(pack)) { const f = (o.files || {})[n]; if (Array.isArray(f) && /^[0-9a-f]{10}$/.test(f[0])) files[n] = f; } now = { id: o.id, name: C.title(pack), pack: pack, files: files, server: o.server || '', from: o.from === 'conseil' ? 'conseil' : 'forge' }; return true; }
  function start(o, page) { sessionStorage.setItem(KEY, JSON.stringify(o)); if (use(o)) location.href = where(page || 'index.html'); }   // from js3d/forge-ui.js and js3d/council-ui.js
  const where = (page) => page + (page === 'index.html' ? '' : '?atelier=1' + (typeof MF_V === 'string' && MF_V ? '&' + MF_V.slice(1) : '')) + (page !== 'index.html' && lines().length ? '#' + C.refOf(now.pack, lines()[0]) + (page === 'viewer.html' ? '@1' : '') : '');   // everything face up
  function stop() { const back = now ? '?' + now.from + '=' + now.id : ''; sessionStorage.removeItem(KEY); location.href = 'index.html' + back; }
  if (typeof sessionStorage !== 'undefined' && typeof window !== 'undefined') {
    let o = null; try { o = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
    if (o && !(use(o) && shield())) { now = null; try { sessionStorage.removeItem(KEY); } catch (e) {} }   // a browser where nothing can be set aside does not try anything
  }
  return { on: () => !!now, of: () => now, sky: () => (now ? sky() : ''), refs: () => (now ? lines().map((l) => C.refOf(now.pack, l)) : []), mine: mine, use: use, start: start, where: where, stop: stop, join: join, rest: rest, trees: trees, models: models, notes: notes, art: art,
    lineageOf: lineageOf, treeOf: treeOf, noteOf: noteOf, modelsOf: modelsOf, unitOf: unitOf, placeOf: placeOf, powersOf: powersOf };
})();
if (typeof module !== 'undefined') module.exports = MFEssai;
