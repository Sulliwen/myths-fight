/* =====================================================================
 * Myths Fight — decks.js
 * What the player prepares before a match: the cards they own (docs/17 « Contre l'IA »), and their decks (docs/18 « L'éditeur de
 * deck »). Rules and storage only, no drawing: the screens live in js3d/decks-ui.js.
 * There is no account yet: both are kept in the browser (localStorage), as js/progress.js does.
 * A card is known everywhere by its key: 'oly_hoplite.3' (lineage or tower, and rank), 'pouvoir.3'.
 * ===================================================================== */
const cardKey = (c) => (c.kind === 'pouvoir' ? 'pouvoir.' + c.ref : c.ref + '.' + (c.rank || 1));
/* Until 2026-12-24 towers had no rank and their key ended in .0: what the browser kept is read as rank 1. */
const OLD_TOWER = /_tour\.0$/;
function currentKeys(n) { const out = {}; for (const k in n) out[k.replace(OLD_TOWER, '_tour.1')] = n[k]; return out; }
const towersOf = (faction) => Object.keys(BUILDING_DEFS).filter((id) => BUILDING_DEFS[id].faction === faction && BUILDING_DEFS[id].type === 'tower');
/* Every card a deck of this pantheon may hold: { key, kind, ref, rank, pile, max }. */
const cardsOf = (function () {
  const known = {}, R = DECK_RULES;
  return function (faction) {
    if (known[faction]) return known[faction];
    const F = FACTIONS[faction], out = [];
    const add = (kind, ref, rank, max) => { const c = { kind: kind, ref: ref, rank: rank, max: max }; c.key = cardKey(c); c.pile = cardPile(c); out.push(c); };
    const ranks = (first, ref) => { for (let r = 1; r <= 7; r++) add(r === 1 ? first : 'rang', ref, r === 1 ? undefined : r, r === 7 ? R.divine : R.copies); };
    for (const L of F.lineages) ranks('lignee', L.creatureId);
    for (const id of towersOf(faction)) ranks('tour', id);
    F.powers.forEach((pw, i) => { if (pw.unlock > 0) add('pouvoir', i, undefined, R.power); });   // the others are open from the start, or come with a level
    return (known[faction] = out);
  };
})();

/* The cards the player owns, copy by copy, and what buys more of them. Only Olympe has cards for now.
 * Real accounts will draw on the server (docs/17), so plain chance is enough here ; `rnd` is only for the tests. */
const MFCollection = (function () {
  const KEY = 'mythfight_collection', L = LOTS, FACTION = 'olympe';
  let s = null, isNew = false;   // own: { key → copies } ; lots: [{ id, keys }], still veiled ; wins: duels won
  const lineages = () => FACTIONS[FACTION].lineages.map((l) => l.creatureId).concat(towersOf(FACTION));   // the tower is collected as a lineage is
  /* Powers are not won yet (docs/17): every player owns each of them, those added since the last visit included. */
  function addPowers(own) { for (const c of cardsOf(FACTION)) if (c.kind === 'pouvoir') own[c.key] = Math.max(own[c.key] || 0, c.max); }
  function fresh() {
    const own = {};
    for (const line of CARD_DECKS[FACTION]) own[cardKey(line)] = line.kind === 'tour' ? L.towers : line.n;
    addPowers(own); return { own: own, lots: [], embers: L.embers, omens: L.omens, wins: 0, seq: 0 };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function load() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    s = fresh(); isNew = !raw || !raw.own;
    if (isNew) { save(); return; }
    const known = cardsOf(FACTION).map((c) => c.key), old = Object.keys(raw.own).some((k) => OLD_TOWER.test(k)), own0 = s.own;
    raw.own = currentKeys(raw.own); s.own = {}; for (const k of known) if (raw.own[k] > 0) s.own[k] = raw.own[k] | 0;
    addPowers(s.own);
    for (const k of ['embers', 'omens', 'wins', 'seq']) s[k] = Math.max(0, raw[k] | 0);
    if (Array.isArray(raw.lots)) s.lots = raw.lots.filter((l) => l && Array.isArray(l.keys)).map((l) => ({ id: l.id | 0, keys: l.keys.filter((k) => known.indexOf(k) >= 0) }));
    // A collection from before the tower ranks gets those of the starter deck, once.
    if (old) { for (const line of CARD_DECKS[FACTION]) if (line.kind === 'rang' && BUILDING_DEFS[line.ref].type === 'tower') s.own[cardKey(line)] = own0[cardKey(line)]; save(); }
  }
  load();
  const all = () => MFSettings.get('allCards');
  const real = (key) => s.own[key] || 0;
  const discovered = (ref) => [1, 2, 3, 4, 5, 6, 7].some((r) => real(ref + '.' + r));
  function pick(weights, rnd) { let x = rnd() * weights.reduce((a, b) => a + b, 0), i = 0; while (i < weights.length - 1 && (x -= weights[i]) >= 0) i++; return i; }
  function unveil(lot) { s.lots.splice(s.lots.indexOf(lot), 1); for (const k of lot.keys) s.own[k] = real(k) + 1; return lot.keys; }

  return {
    load: load, lineages: lineages, isNew: () => isNew,
    /* Copies a deck may use. Everything is owned with the test option. */
    owned: (key) => (all() ? DECK_RULES.copies : real(key)),
    copies: real, discovered: (ref) => all() || discovered(ref),
    named: () => lineages().filter(discovered),   // lineages a chosen lot may name
    embers: () => s.embers, omens: () => s.omens, lots: () => s.lots,
    /* Buys a veiled lot: of one lineage already discovered (`ref`), or of any. Returns it, or null. */
    draw: function (ref, rnd) {
      const cost = ref ? L.chosen : L.any; rnd = rnd || Math.random;
      if (s.embers < cost || (ref && !discovered(ref))) return null;
      const refs = ref ? [ref] : lineages(), keys = [], veiled = s.lots.reduce((a, l) => a.concat(l.keys), []);
      // The first card of a lineage is always its rank 1: without it, no other card of that lineage can be played.
      const has = (r) => real(r + '.1') || veiled.indexOf(r + '.1') >= 0 || keys.indexOf(r + '.1') >= 0;
      for (let i = 0; i < L.cards; i++) { const r = refs[pick(refs.map((k) => (has(k) ? 1 : L.discover)), rnd)]; keys.push(r + '.' + (has(r) ? pick(L.odds, rnd) + 1 : 1)); }
      s.embers -= cost;
      const lot = { id: ++s.seq, keys: keys }; s.lots.push(lot); save(); return lot;
    },
    /* Lifts the veil of a lot for one omen. Returns its cards, or null. */
    reveal: function (id) { const lot = s.lots.find((l) => l.id === +id); if (!lot || s.omens < 1) return null; s.omens--; const keys = unveil(lot); save(); return keys; },
    /* Embers for one copy, 0 when this card cannot be burnt (powers and rank 7 cannot be won back). */
    burnValue: function (key) { const c = cardsOf(FACTION).find((k) => k.key === key); return c && c.kind !== 'pouvoir' ? L.burn[(c.rank || 1) - 1] || 0 : 0; },
    /* Copies that no deck needs: the only ones that can be burnt or united. */
    spare: (key) => Math.max(0, real(key) - MFDecks.needed(key)),
    /* The card obtained by uniting copies of this one, or '' (powers, and rank 7, which takes a trial). */
    fusion: (key) => { const m = /^(oly_\w+)\.([1-5])$/.exec(key); return m ? m[1] + '.' + (+m[2] + 1) : ''; },
    fuse: function (key) {
      const to = this.fusion(key); if (!to || this.spare(key) < L.fuse) return '';
      s.own[key] -= L.fuse; if (!s.own[key]) delete s.own[key];
      s.own[to] = real(to) + 1; save(); return to;
    },
    burn: function (key) {
      const v = this.burnValue(key); if (!v || !this.spare(key)) return false;
      s.embers += v; if (!--s.own[key]) delete s.own[key]; save(); return true;
    },
    /* A finished duel against the AI: embers, sometimes an omen, and every veiled lot opens. */
    duelOver: function (won, level, seconds) {
      const gain = Math.round((won ? L.win : seconds >= L.lossAfter ? L.loss : 0) * (L.ai[level] || 0)), keys = s.lots.slice().reduce((a, l) => a.concat(unveil(l)), []);
      const omen = won && ++s.wins % L.omenEvery === 0; if (omen) s.omens++;
      s.embers += gain; save(); return { embers: gain, omen: omen, keys: keys };
    },
    reset: function () { s = fresh(); save(); },
  };
})();

/* deck = { name, faction, n: { card key → copies } }. */
const MFDecks = (function () {
  const KEY = 'mythfight_decks', R = DECK_RULES;
  let s = null;   // { decks, cur }
  const factions = () => Object.keys(CARD_DECKS);
  function starter(faction) {
    const n = {};
    for (const line of CARD_DECKS[faction]) n[cardKey(line)] = line.n;
    return { name: R.starterName, faction: faction, n: n };
  }
  // Whatever the browser gives back, a deck only holds cards of its pantheon, within the limits. Cards not owned stay: see `lacking`.
  function clean(d) {
    if (!d || !CARD_DECKS[d.faction]) return null;
    const n = {}, from = currentKeys(d.n), cards = cardsOf(d.faction);
    for (const c of cards) { const v = Math.max(0, Math.min(c.max, from[c.key] | 0)); if (v) n[c.key] = v; }
    let divine = 0;   // a single rank 7 card in the whole deck
    for (const c of cards) if (c.rank === 7 && n[c.key]) { if (divine >= R.divine) delete n[c.key]; else divine += n[c.key]; }
    return { name: String(d.name || '').slice(0, R.nameMax), faction: d.faction, n: n };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function load() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    const decks = (raw && Array.isArray(raw.decks) ? raw.decks : []).map(clean).filter(Boolean).slice(0, R.maxDecks);
    // Decks made before there was a collection may lack cards: the starter, which can be played, comes first.
    const first = !decks.length || (MFCollection.isNew() && decks.length < R.maxDecks);
    if (first) decks.unshift(starter(factions()[0]));
    s = { decks: decks, cur: first ? 0 : Math.max(0, Math.min(decks.length - 1, raw.cur | 0)) };
    if (first) save();
  }
  load();

  const cur = () => s.decks[s.cur];
  const copies = (d, key) => d.n[key] || 0;
  const divineIn = (d) => cardsOf(d.faction).reduce((t, c) => t + (c.rank === 7 ? copies(d, c.key) : 0), 0);
  function count(d) {
    const t = { terre: 0, ciel: 0 };
    for (const c of cardsOf(d.faction)) t[c.pile] += copies(d, c.key);
    return t;
  }
  /* Copies the deck counts on but the player does not own. */
  const lacking = (d) => cardsOf(d.faction).reduce((t, c) => t + Math.max(0, copies(d, c.key) - MFCollection.owned(c.key)), 0);
  const ready = (d) => { const t = count(d); return t.terre === R.pile && t.ciel === R.pile && !lacking(d); };
  /* Copies of each rank (1 to 7) of a lineage, or of the tower. */
  const ranks = (d, ref) => [1, 2, 3, 4, 5, 6, 7].map((r) => copies(d, ref + '.' + r));
  /* A building climbs one card at a time. top: highest rank it can reach ; gap: missing rank that makes higher cards useless, or 0. */
  function chain(d, ref) {
    const n = ranks(d, ref); let top = 0;
    while (top < 7 && n[top]) top++;
    return { top: top, gap: n.slice(top).some((v) => v) ? top + 1 : 0 };
  }
  function push(d) { if (s.decks.length >= R.maxDecks) return false; s.decks.push(d); s.cur = s.decks.length - 1; save(); return true; }
  function freshName(base) { let i = s.decks.length + 1; while (s.decks.some((d) => d.name === base + ' ' + i)) i++; return base + ' ' + i; }

  return {
    count: count, ready: ready, ranks: ranks, chain: chain, copies: copies, divineIn: divineIn, lacking: lacking, load: load,
    list: () => s.decks, cur: cur, index: () => s.cur, full: () => s.decks.length >= R.maxDecks,
    needed: (key) => Math.max(...s.decks.map((d) => copies(d, key))),   // the same copies serve in every deck
    pick: function (i) { if (s.decks[i]) { s.cur = +i; save(); } },
    add: (base) => push({ name: freshName(base), faction: cur().faction, n: {} }),
    copy: (base) => push({ name: freshName(base), faction: cur().faction, n: Object.assign({}, cur().n) }),
    drop: function () { if (s.decks.length < 2) return false; s.decks.splice(s.cur, 1); s.cur = Math.max(0, s.cur - 1); save(); return true; },
    rename: function (name) { cur().name = String(name).slice(0, R.nameMax); save(); },
    /* Why one more copy is refused, or ''. A pile may go over 20 while the player swaps cards: `ready` decides. */
    refusal: function (key) {
      const d = cur(), c = cardsOf(d.faction).find((k) => k.key === key);
      return !c || copies(d, key) >= c.max ? 'max' : c.rank === 7 && divineIn(d) >= R.divine ? 'divine' : copies(d, key) >= MFCollection.owned(key) ? 'owned' : '';
    },
    change: function (key, by) {
      const d = cur(), v = copies(d, key) + by;
      if (v < 0 || (by > 0 && this.refusal(key))) return false;
      if (v) d.n[key] = v; else delete d.n[key];
      save(); return true;
    },
    /* Takes out of the current deck what the player does not own. */
    trim: function () {
      const d = cur();
      for (const k in d.n) { d.n[k] = Math.min(d.n[k], MFCollection.owned(k)); if (!d.n[k]) delete d.n[k]; }
      save();
    },
    /* The current deck, as makeWorld wants it (opts.cards) ; null when it cannot be played with this pantheon. */
    lines: function (faction) {
      const d = cur(); if (d.faction !== faction || !ready(d)) return null;
      return cardsOf(faction).filter((c) => copies(d, c.key)).map((c) => ({ kind: c.kind, ref: c.ref, rank: c.rank, n: copies(d, c.key) }));
    },
  };
})();
