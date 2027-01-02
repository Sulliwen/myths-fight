/* =====================================================================
 * Myths Fight 3D — duel.js
 * Online duel between two players (docs/06 §2, docs/08 « Multijoueur »). Both computers play the whole match ; the server (server/room.mjs)
 * only says which orders belong to which turn. Same start, same orders at the same step, same calculations: same match on both sides.
 *   - send() ships an order of this player (js/orders.js) ; it is carried out here too only when its turn comes back.
 *   - advance() replaces the usual clock of main3d.js: it plays the turns received, at an even pace, and catches up after a cut.
 *   - A watcher (docs/06 « Regarder une partie ») receives the same turns and plays the same match, but sends nothing: match.watch, room.watch.
 * The screens are in js/menu-ui.js: view() tells them what to show.
 * ===================================================================== */
const Duel = (function () {
  const SERVER = 'wss://myths-fight-duel.myths-fight.workers.dev';   // server/worker.mjs. Empty: no online play on the published site
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const URL_ = local ? 'ws://' + location.host : SERVER;
  const STEP = 1 / 60, STEPS = 6;          // a turn of the server (TURN_MS) = 6 steps, times the speed the players voted for (match.pace)
  const SUM_EVERY = 50;                    // turns between two checks that both matches are the same
  const LATE = 20, BUDGET = 24;            // beyond LATE turns in hand, plays as fast as it can, BUDGET ms per image
  const SPARE = 0.03, MOST = 0.45, MEMORY = 6;   // seconds of match that must always be left in hand ; that are never worth keeping ; how long, in seconds, the line is judged on
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', KEY = 'mythfight_duel';
  const text = (w) => ({ begun: tr('Cette partie a déjà commencé.'), unknown: tr('Aucune partie avec ce code.'), full: tr('Cette partie est déjà complète.'), version: tr("Vos deux jeux n'ont pas la même version."), closed: tr("L'adversaire a fermé la partie."),
    late: tr("Personne n'a rejoint la partie. Créez-en une autre."), gone: tr('Cette partie est terminée.'), line: tr('Impossible de joindre le serveur de jeu.'), deck: tr("Le deck de l'adversaire n'est pas valide."), desync: tr('Les deux parties ne correspondent plus : le duel est annulé.'), long: tr('Le duel a duré trop longtemps : il est annulé.'),
    shut: tr("Cette partie n'accepte pas de spectateurs."), crowd: tr('Trop de spectateurs regardent déjà cette partie.'), left: tr('Les joueurs ont quitté la partie.') })[w] || '';

  let ws = null, room = null;      // room: { code, side, token, watch: only looks on, open: watchers are let in, eyes: how many there are, peer, faces: { who → icon }, faction, ok, fog, busy }
  let match = null;                // a war (js/war.js): { war, seat } too ; { turns, next, left, acc, clock, ahead, lows, live, ready, seq, waits, away, down, ended, watch, caught: a watcher has reached the present }
  let error = '', refused = '', rejoin = '', typed = '', rules = '', tries = 0, retryAt = 0;
  const changed = () => MFMenu.refresh();
  /* The same two questions for a duel and for a match with several roads (js/war.js). */
  const sumNow = () => (world.war ? warSum(world.war) : worldSum(world)), carry = (e) => (world.war ? runWarOrder(world.war, e[0], e[1]) : runOrder(world, e[0], e[1])), isMe = (who) => who === (world.war ? War3D.seat() : MFUI.controlledSide);
  const on = () => !!match, watching = () => !!(match ? match.watch : room && room.watch);

  /* What both computers must share: the rules themselves and every number they use. Words are left out, they follow the language. */
  async function fingerprint() {
    if (rules) return rules;
    const numbers = JSON.stringify([CFG, BUILDING_DEFS, CREATURES, CARD_DECKS, DECK_RULES, STAT_POINTS, LOTS.loot], (k, v) => (typeof v === 'string' ? undefined : v));
    const code = await Promise.all(['js/sim.js', 'js/cards.js', 'js/orders.js', 'js/decks.js', 'js/ai.js', 'js/war.js', 'js/skills.js'].map((f) => fetch(f + (window.MF_V || '')).then((r) => r.text())));
    let h = 2166136261; const all = numbers + code.join('').replace(/\r/g, ''); for (let i = 0; i < all.length; i++) h = Math.imul(h ^ all.charCodeAt(i), 16777619);
    return (rules = (h >>> 0).toString(36) + '.' + all.length);
  }
  function keep() { try { if (room && (room.token || (room.watch && room.side))) sessionStorage.setItem(KEY, JSON.stringify({ code: room.code, token: room.token, watch: !!room.watch })); else sessionStorage.removeItem(KEY); } catch (e) {} }
  const tell = (m) => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };

  /* --- Line --- */
  async function connect(hello) {
    const v = await fingerprint().catch(() => ''); if (!room) return;
    const s = ws = new WebSocket(URL_ + '/duel/' + room.code);
    s.onopen = () => s.send(JSON.stringify(Object.assign({ t: 'hello', v: v }, hello)));
    s.onmessage = (e) => { if (ws === s) receive(JSON.parse(e.data)); };
    s.onclose = () => { if (ws === s) { ws = null; lost(); } };
  }
  function lost() {
    if (!room) return;
    if (!room.token && !(room.watch && room.side)) { leave('line'); return; }
    if (match) { match.down = true; refuseWaits(); }
    if (++tries > 20) { leave('line'); return; }
    retryAt = performance.now() + Math.min(4000, 400 * tries);   // sync() tries again
  }
  /* Orders on their way when the line was cut: whoever waits for the answer is told no. If one did arrive, it comes back in the log and is carried out all the same. */
  function refuseWaits() { const l = [...match.waits.values()]; match.waits.clear(); for (const done of l) done({ ok: false, why: 'Connexion perdue' }); }

  function receive(m) {
    if (m.t === 'war') { room.table = m; room.fog = m.fog; room.open = m.open; room.eyes = m.eyes; changed(); }
    else if (m.t === 'room' && m.watch) { tries = 0; room.war = m.war || ''; room.side = 'left'; room.busy = false; if (match) match.down = false; keep();
      if (match && !match.ended && !m.game) { match = null; MFUI.mode = 'multi'; }   // the match ended during a cut: back to waiting for the next one
      changed();
    }
    else if (m.t === 'room') { tries = 0; room.war = m.war || ''; room.side = m.war ? 'left' : m.side; room.token = m.token; room.busy = false; if (match) match.down = false; else if (m.pick) { room.faction = m.pick.faction; room.stake = !!m.pick.stake; } keep(); if (MFAccount.face()) tell({ t: 'face', face: MFAccount.face() }); if (!match) pick(room.ok); changed(); }
    else if (m.t === 'eyes') { room.eyes = m.eyes; changed(); }
    else if (m.t === 'face') { room.faces[m.who] = MFFaces.valid(m.face) ? m.face : ''; changed(); }   // the icon of another player (js/faces.js)
    else if (m.t === 'peer') { room.peer = m.peer; room.open = m.open; room.eyes = m.eyes; if (!m.peer) room.faces = {}; if (room.side === 'right') room.fog = m.fog; if (match && m.peer && m.peer.on) match.away = 0; if (room.stake && (!match || match.ended) && !canStake(room.faction)) pick(false); else changed(); }   // the other player has just chosen a pantheon closed to this one
    else if (m.t === 'start') begin(m);
    else if (m.t === 'log' && match) { let at = match.next; for (const [n, c] of m.c) if (n >= at) { while (at < n) { match.turns.push(null); at++; } match.turns.push(c); at++; } while (at < m.n) { match.turns.push(null); at++; } match.next = at; }
    else if (m.t === 'go' && match) { match.live = true; match.away = 0; }
    else if (m.t === 'n' && match) { if (m.n === match.next) { match.turns.push(m.c || null); match.next++; } }
    else if (m.t === 'away' && match) { match.live = false; match.away = performance.now() + m.s * 1000; }
    else if (m.t === 'end' && match) finish(m);
    else if (m.t === 'show' && match && m.id === match.id) seen(m);
    else if (m.t === 'no') {
      if (m.why === 'taken' && room && !room.token) { ws = null; host(room.asked); return; }   // this code is in use: another one
      const quiet = m.why === 'gone' && room && room.back; leave(quiet ? '' : m.why === 'closed' && room && room.watch ? 'left' : m.why);
    }
  }

  /* --- Stake (docs/17 « Mise ») ---
   * Written down when the match starts and struck out when it is settled, once: whoever closes the page finds out at the next visit how it ended. */
  const STAKES = 'mythfight_stakes';
  function stakes(change) {
    let l = []; try { l = JSON.parse(localStorage.getItem(STAKES)) || []; } catch (e) {}
    if (!Array.isArray(l)) l = [];
    if (change) { l = change(l); try { if (l.length) localStorage.setItem(STAKES, JSON.stringify(l)); else localStorage.removeItem(STAKES); } catch (e) {} }
    return l;
  }
  /* Why this deck cannot be staked, or ''. Not only must it be whole: the loser gives up as many as three cards, and must still have enough of them for a deck. */
  function stakeBar(sky) {
    if (room && room.war) return ' ';   // no stake with more than two players (docs/06 §2bis)
    if (MFAccount.draft()) return tr("Progression d'essai : ses cartes ne peuvent pas être mises en jeu.");   // unlocked, not won (docs/21 « Contributeurs »)
    if (MFCollection.firstDue()) return tr('Deck prêté : il ne peut pas être mis en jeu.');
    const foe = room && room.peer && room.peer.faction; if (FACTIONS[foe] && !MFCollection.open(foe)) return MFMenu.fill(tr("Pour miser, il faut avoir débloqué le peuple de l'adversaire : {0}."), FACTIONS[foe].nom);   // its cards could not be taken
    const l = MFDecks.lines(sky); if (!l || !MFCollection.holds(l)) return tr('Deck incomplet : il ne peut pas être mis en jeu.');
    const s = MFCollection.stakeable(sky); if (!s.short) return '';
    return MFMenu.fill(s.short > 1 ? tr('Pour miser, il faut {0} cartes de ce peuple : il vous en manque {1}.') : tr('Pour miser, il faut {0} cartes de ce peuple : il vous en manque une.'), STAKE_MIN, s.short)
      + (s.over ? ' ' + MFMenu.fill(tr("Au-delà de {0} exemplaires, une même carte ne compte plus."), DECK_RULES.copies) : '');
  }
  const canStake = (sky) => !stakeBar(sky);
  /* The cards change hands. Returns { won: how many to draw } or { lost: keys }, or null when there is nothing to settle. */
  function settle(id, token, m) {
    const p = stakes().find((e) => e.id === id && e.token === token); if (!p) return null;
    stakes((l) => l.filter((e) => e.id !== id || e.token !== token));
    if (m.winner !== 'left' && m.winner !== 'right') return null;   // cancelled: everyone keeps their cards
    const loser = p[opposite(m.winner)], deck = lines(loser); if (!deck) return null;
    const keys = stakeDraw(deck, LOTS.loot[m.tier] || LOTS.loot[0], id, roomIn(loser.deck)); if (!keys.length) return null;
    if (m.winner === p.side) { MFCollection.addLoot(loser.faction, deck, keys.length, stakeRnd(id), keys, id); return { won: keys.length }; }
    return { lost: MFCollection.lose(keys), sky: loser.faction, id: id, due: keys, spread: stakeSpread(deck, id) };
  }
  /* The player is no longer on the end screen: the cards taken are shown at the menu, until seen. */
  function tellLost(r) { if (r && r.lost && r.lost.length) MFCollection.mourn(r.sky, r.lost, r.id); changed(); }
  /* Duels for cards left before their end: asks the server. */
  function settleOld() {
    const l = stakes(); if (!l.length || !URL_) return;
    if (DeckLesson.active()) { setTimeout(settleOld, 5000); return; }   // the player's own cards are put aside
    for (const p of l) {
      const s = new WebSocket(URL_ + '/duel/' + p.code); s.onopen = () => s.send(JSON.stringify({ t: 'claim', token: p.token, id: p.id }));
      s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'result' && !m.wait) tellLost(settle(p.id, p.token, m)); };
    }
    setTimeout(settleOld, 70000);   // one still running, or the server out of reach
  }

  /* --- The draw, seen by both players (docs/17 « Mise ») ---
   * The winner's computer tells what they do: screen open, pointer over a card, card drawn. The loser's lays out the same deck and does the same.
   * The pointer is told as a card and a place on it, so that it means the same on two screens of different shapes. */
  const PATIENCE = 30000, LOOK_MS = 70;   // ms without a card drawn before the loser is simply shown the cards ; ms between two places of the pointer
  let watch = null, early = [], look = null, lookAt = 0;   // watch: the loser's side, { id, sky, keys, n, due, got, open, eye, until } ; early: what came before this computer had finished the match
  function seen(m) {
    if (!watch) { if (!match.ended) { early = early.filter((e) => e.i === undefined).slice(-9); early.push(m); } return; }
    if (m.i !== undefined && m.i >= 0 && m.i < watch.keys.length) watch.eye = { i: m.i, u: m.u, v: m.v, touch: !!m.p };
    if (m.o && !watch.open) { watch.open = true; watch.until = performance.now() + PATIENCE; }
    if (m.d !== undefined && watch.keys[m.d] && watch.got.length < watch.n && watch.got.indexOf(m.d) < 0) { turnDue(watch, m.d); watch.got.push(m.d); watch.open = true; watch.until = performance.now() + PATIENCE; if (MFUI.mode === 'over') MFDeckUI.turns(m.d); }
  }
  /* The loser has seen enough, or there is nothing more to see: the end screen shows the cards taken. */
  function reveal() { if (!watch) return; MFCollection.lossSeen(watch.id); watch = null; changed(); }
  /* The deck the winner has in front of them is the one the other player is looking at. */
  const live = () => { const l = MFCollection.loot(); return !!(l && l.duel && match && match.ended && match.id === l.duel && room && room.peer && room.peer.on); };
  const show = (o) => { if (live()) tell(Object.assign({ t: 'show', id: match.id }, o)); };
  function follow(now) {
    if (look && now - lookAt >= LOOK_MS) { show(look); look = null; lookAt = now; }
    if (!watch) return;
    if (watch.got.length < watch.n && (now > watch.until || !ws || !room || !room.peer || !room.peer.on)) reveal(); else if (watch.open && MFUI.mode === 'over') MFDeckUI.follow(watch.eye);
  }

  /* --- Room --- */
  function open(code, hello) {
    if (ws) { const s = ws; ws = null; s.close(); }
    error = refused = ''; tries = 0; const sky = MFDecks.cur().faction;
    room = { code: code, side: '', token: '', peer: null, faces: {}, faction: sky, ok: false, fog: MFSettings.get('fogOfWar'), stake: false, busy: true, asked: hello.war || '', watch: hello.as === 'watch', open: true, eyes: 0 };
    connect(hello); changed();
  }
  function host(war) { let c = ''; for (const v of crypto.getRandomValues(new Uint32Array(5))) c += LETTERS[v % LETTERS.length]; open(c, Object.assign({ as: 'host' }, war ? { war: war } : {})); }
  /* To look on, by the code of the match. */
  function spectate(code) { join(code, 'watch'); }
  function join(code, as) {
    code = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 5) { error = tr('Le code compte 5 lettres.'); changed(); return; }
    typed = code; open(code, { as: as || 'guest' });
  }
  /* The page was loaded again during a duel: back to it. */
  function resume() {
    let k = null; try { k = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
    if (!URL_ || !k || !(k.token || k.watch)) return false;
    if (k.watch) { MFUI.mode = 'multi'; open(String(k.code), { as: 'watch' }); return true; }
    open(String(k.code), { token: k.token, from: 0 }); room.token = k.token; room.back = true; MFUI.mode = 'multi'; return true;
  }
  function invited() {
    const m = /[?&](duel|regarder)=([A-Za-z]{5})\b/.exec(location.search); if (!m || !URL_) return false;
    history.replaceState(null, '', location.pathname); MFUI.mode = 'multi'; join(m[2], m[1] === 'duel' ? '' : 'watch'); return true;
  }
  function pick(ok) {
    const mine = MFDecks.lines(room.faction), lines = mine ? withPoints(mine, MFDecks.limits(room.faction), MFCollection.lineLevels(room.faction), MFCollection.reserve(room.faction)) : MFDecks.starterLines(room.faction); room.ok = !!ok;
    room.stake = room.stake && canStake(room.faction);
    tell({ t: 'pick', faction: room.faction, deck: packLines(lines), ok: room.ok, fog: room.fog, stake: room.stake }); changed();
  }
  /* `why`: the server or the line put an end to it, not the player. The result of a finished match stays on screen. */
  function leave(why) {
    if (why && match && (match.ended || match.verdict)) { const s = ws; ws = null; room = null; if (s) s.close(); keep(); changed(); return; }
    watch = null;   // the menu will show the cards taken, if they were not seen
    if (why === 'version') { rejoin = (room && room.watch ? '?regarder=' : '?duel=') + (room ? room.code : typed); MFUpdate.check(changed, true); }   // which of the two games is late (js/update.js)
    const was = match, id = was && was.stake && !was.ended ? was.id : 0, token = room && room.token; tell({ t: 'quit' }); const s = ws; ws = null; room = null; match = null; keep();
    if (s && id) {   // the server still has to say what this costs
      s.onclose = null; s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'end') { tellLost(settle(id, token, m)); s.close(); } }; setTimeout(settleOld, 8000);
    } else if (s) s.close();
    error = why ? text(why) : ''; refused = why || ''; if (was && error) MFUI.mode = 'multi';
    changed();
  }

  /* --- Match --- */
  /* A deck received from the other computer: only cards of its pantheon, two full piles, and its divine pile. Everyone is lent the first wonder of their pantheon. */
  const levelIn = (deck, key) => Math.max(1, Math.min(PLAYED_CARD.levels.length, ...deck.filter((l) => cardKey(l) === key).map((l) => l.lv | 0)));   // of a boon or a bane, within what exists
  function lines(p) {
    if (!p || !Object.prototype.hasOwnProperty.call(CARD_DECKS, p.faction) || !Array.isArray(p.deck)) return null;
    const N = deckCount(p.deck), decks = []; if (N > DECK_RULES.set) return null;
    for (let k = 0; k < N; k++) {   // each deck of a set follows the rules of a deck
      const out = cardsOf(p.faction).map((c) => { const l = c.kind !== 'pouvoir' && p.deck.find((o) => cardKey(o) === c.key), n = l ? copiesIn(l, k) : 0; return n > 0 && Object.assign({ kind: c.kind, ref: c.ref, rank: c.rank, n: n }, c.kind === 'influence' ? { lv: levelIn(p.deck, c.key) } : {}); }).filter(Boolean);
      const many = (test) => out.reduce((t, l) => t + (test(l) ? l.n : 0), 0); if (many((l) => l.kind === 'artefact') > DECK_RULES.artefacts || many((l) => l.kind === 'influence') > DECK_RULES.influences) return null;
      if (CARD_PILES.some((pile) => many((l) => cardPile(l) === pile) !== DECK_RULES.pile)) return null; decks.push(out);
    }
    return joinDecks(decks).concat(divineLines(p.faction, p.deck, divineRoom(p.faction)));
  }
  /* What came through the server, as lines again (packLines, js/decks.js). */
  const opened = (p) => { if (p && !p.ai) p.deck = sentLines(p.faction, p.deck) || []; return p; };
  function begin(m) {
    if (match && m.again && !match.ended && match.id === m.seed) { match.ready = match.watch; match.live = false; return; }   // back after a cut: the match goes on from where it is
    watch = null; early = [];
    if (m.war) { beginWar(m); return; }
    opened(m.left); opened(m.right); const left = lines(m.left), right = lines(m.right); if (!left || !right) { leave('deck'); return; }
    match = { turns: [], next: 0, turn: 0, left: 0, acc: 0, clock: 0, ahead: 0, lows: [], live: false, ready: false, seq: 0, waits: new Map(), away: 0, down: false, ended: null, id: m.seed, stake: !!m.stake && !room.watch, watch: !!room.watch, caught: false };
    if (match.stake) stakes((l) => (l.some((e) => e.id === m.seed && e.token === room.token) ? l : l.concat({ id: m.seed, code: room.code, token: room.token, side: room.side, left: m.left, right: m.right })));
    startDuel({ watch: match.watch, side: room.side, seed: m.seed, fog: !!m.fog, left: m.left.faction, right: m.right.faction, cards: left, rightCards: right, points: pointsIn(m.left.deck), rightPoints: pointsIn(m.right.deck), trees: treesIn(m.left.deck), rightTrees: treesIn(m.right.deck) });
  }
  function beginWar(m) {
    const players = m.players.map(opened).map((p, i) => { if (p.ai) return { ai: isAiLevel(p.ai) ? p.ai : 'mortelle', faction: CARD_DECKS[p.faction] ? p.faction : FACTION_IDS[(m.seed + i * 7) % FACTION_IDS.length] }; const l = lines(p); return l && { faction: p.faction, cards: l, points: pointsIn(p.deck), trees: treesIn(p.deck) }; });
    if (!WAR_MAPS[m.war] || players.length !== WAR_MAPS[m.war].seats || players.some((p) => !p)) { leave('deck'); return; }
    match = { turns: [], next: 0, turn: 0, left: 0, acc: 0, clock: 0, ahead: 0, lows: [], live: false, ready: false, seq: 0, waits: new Map(), away: 0, down: false, ended: null, id: m.seed, stake: false, watch: !!room.watch, caught: false };
    startWarGame({ watch: match.watch, kind: m.war, seed: m.seed, fog: !!m.fog, players: players, you: m.you });
  }
  function send(o, done) {
    if (!match || match.ended || match.down || world.state !== 'playing') { if (done) done({ ok: false, why: 'Connexion perdue' }); return; }
    const s = ++match.seq; if (done) match.waits.set(s, done);
    tell({ t: 'o', o: Object.assign({}, o, { s: s, at: world.tick }) });
  }
  const tiers = () => [lootTier(world, 'left'), lootTier(world, 'right')];   // what each victory would be worth
  function openTurn() {
    const orders = match.turns.shift(), n = match.turn++; match.left = STEPS;
    if (n % SUM_EVERY === 0 && !match.watch) tell({ t: 'h', n: n, h: sumNow(), k: world.war ? undefined : tiers() });
    for (const e of orders || []) {
      if (e[1] && e[1].k === 'pace') { votePace(e[0], e[1].v, n); const d = !match.watch && isMe(e[0]) && match.waits.get(e[1].s); if (d) { match.waits.delete(e[1].s); d({ ok: true }); } continue; }   // not an order of the rules: how many steps a turn has
      const word = !!e[1] && e[1].k === 'emote'; if (word) Emotes.heard(e[0], e[1].i, match.turns.length > LATE);   // said to the others, not an order: the rules never see it
      const r = word ? { ok: true } : carry(e), done = !match.watch && isMe(e[0]) && match.waits.get(e[1].s);
      if (done) { match.waits.delete(e[1].s); done(r); }
      if (e[1] && e[1].k === 'bot' && match.pace) votePace(null, 0, n);   // one voter less, or one more
    }
    if (match.pace) match.left = Math.round(STEPS * match.pace.now);
  }
  /* The speed of the game, by vote (docs/06 « Voter la vitesse »): every computer counts the same votes at the same turn (paceVote, js/orders.js). */
  const voters = () => (world.war ? world.war.seats.filter((s) => !s.base.isAI && !s.out).map((s) => s.i) : ['left', 'right']);
  function votePace(who, v, n) {
    const behind = match.turns.length, late = behind > PACE_VOTE / 2, was = match.pace || { now: 1, votes: [] }, r = match.pace = paceVote(was, who, v, voters(), n);
    if (late) return; if (r.now !== was.now) { Emotes.hush('pace'); Emotes.chose(r.now); }
    else if (who != null && r.votes.some((o) => o.who === who && o.v === v)) Emotes.asked(who, v, (PACE_VOTE - behind) * 100); else if (!r.votes.length) Emotes.hush('pace');
  }
  const speed = () => (match && match.pace ? match.pace.now : 1), stepTime = () => STEP / speed();   // real seconds one step lasts
  /* Every turn kept in hand is time the player waits after a click: only what the line needs is kept (docs/08 « Réserve »). `lows`: the least left in hand
   * lately, as { t, v }, rising. v counts what has been caught up since (`ahead`), so that the same delay is never made up for twice. */
  const inHand = () => match.turns.length * STEPS * STEP + match.left * stepTime() - match.acc;   // in real seconds: a turn lasts as long at any speed
  function pace() {
    const l = match.lows; while (l.length && l[0].t < match.clock - MEMORY) l.shift();
    return l.length ? 1 + Math.max(-0.05, Math.min(0.25, Math.max(l[0].v - match.ahead - SPARE, inHand() - MOST) * 0.6)) : 1;
  }
  function judge(dt, played) {
    match.clock += dt; match.ahead += played - dt; const v = inHand() + match.ahead, l = match.lows;
    while (l.length && l[l.length - 1].v >= v) l.pop();
    l.push({ t: match.clock, v: v });
  }
  /* A watcher who arrives in the middle of a match first plays all that was missed, behind the loading screen: the share already played, or null. */
  const behind = () => (match && match.watch && !match.caught && match.next ? match.turn / match.next : null);
  /* Plays what is due for `dt` seconds of real time, however long the image took. Returns the seconds of match played. */
  function advance(dt) {
    if (!match || match.ended) return 0;
    if (!match.ready && modelsReady()) match.ready = match.watch || tell({ t: 'ready' });
    if (match.watch && !match.caught && (match.live || match.verdict || match.next) && match.turns.length <= LATE) match.caught = true;
    const late = match.turns.length > LATE, budget = behind() === null ? BUDGET : BUDGET * 3, t0 = performance.now(); let n = 0, spent = 0;
    const was = match.acc; match.acc = late ? Infinity : Math.min(was, 0.1) + Math.min(dt, 0.25) * pace();
    simQuiet = late;
    while (match.acc >= stepTime() && world.state === 'playing') {
      if (!match.left) { if (!match.turns.length) { match.acc = 0; break; } openTurn(); if (!match) break; continue; }   // the turn may have changed the speed
      if (world.war) War3D.step(STEP, late); else { updateWorld(world, STEP); world.tick++; } match.left--; match.acc -= stepTime(); spent += stepTime(); n++;
      if (late && performance.now() - t0 > budget) break;
    }
    simQuiet = false;
    if (!match) return 0;
    if (!isFinite(match.acc)) match.acc = 0;
    if (match.live) judge(dt, spent + match.acc - was);
    if (match.verdict && (world.state === 'over' || !match.turns.length)) close(match.verdict);   // the server had already spoken: this computer was behind
    else if (world.state === 'over' && !match.told && !match.watch) { match.told = true; tell(world.war ? { t: 'over', w: world.war.winner } : { t: 'over', w: world.winner, k: tiers() }); }
    return Math.min(n * STEP, 0.1 * Math.max(1, speed()));
  }
  function finish(m) {
    if (m.why === 'over' && world.state === 'playing') { match.verdict = m; return; }   // the last turns are still to be played here
    close(m);
  }
  function close(m) {
    if (m.why === 'desync' || m.why === 'long' || m.why === 'line') { if (match.stake) settle(match.id, room.token, m); match = null; error = text(m.why); MFUI.mode = 'multi'; changed(); return; }
    if (world.war) { if (world.war.state === 'playing') endWar(world.war, m.team); }
    else if (world.state === 'playing') { world.state = 'over'; world.winner = m.winner; world.forfeit = m.why === 'forfeit'; }
    if (match.stake && room) { const r = settle(match.id, room.token, m); if (r && r.won) world.spoils = { embers: 0, tier: m.tier }; else if (r && r.lost.length) {
      world.lost = r.lost; MFCollection.mourn(r.sky, r.lost, r.id, true);
      watch = { id: r.id, sky: r.sky, keys: r.spread, n: r.due.length, due: r.due, got: [], open: false, eye: null, until: performance.now() + PATIENCE }; early.forEach(seen);
    } }
    match.ended = m; if (room && !match.watch) pick(false); changed();   // the deck may have lost cards: the other player sees whether it can still be staked
  }
  /* After the match: the same pantheons and decks again, once both have asked. */
  function again() { if (room && !room.ok) pick(true); }
  function toRoom() { watch = null; match = null; MFUI.mode = 'multi'; changed(); }

  /* --- What the screens show --- */
  let banner = null;
  function sync() {
    if (room && !ws && (room.token || (room.watch && room.side)) && performance.now() > retryAt) { retryAt = Infinity; connect(Object.assign(room.watch ? { as: 'watch', id: match && !match.ended ? match.id : 0 } : { token: room.token }, { from: match ? match.next : 0 })); }
    const now = performance.now(); follow(now); const secs = match && match.away ? Math.max(0, Math.ceil((match.away - now) / 1000)) : 0;
    const text = !match || match.ended || MFUI.mode === 'over' ? '' : match.down ? tr('Connexion perdue, nouvel essai…') : secs ? match.watch ? MFMenu.fill(tr("Un joueur s'est déconnecté. Il a {0} s pour revenir."), secs) : MFMenu.fill(world.war ? tr("Un joueur s'est déconnecté. Sans retour dans {0} s, l'IA joue à sa place.") : tr("L'adversaire s'est déconnecté. Il a {0} s pour revenir."), secs) : match.turns.length > LATE * 2 && behind() === null ? tr('Reprise du duel…') : '';
    if (!banner) { banner = document.createElement('p'); banner.className = 'mfm-line-state'; banner.setAttribute('role', 'status'); document.body.appendChild(banner); }
    banner.hidden = !text; if (text && banner.textContent !== text) banner.textContent = text;
  }
  if (URL_) setTimeout(settleOld, 2000);
  if (URL_) GAME_MODES.find((m) => m.id === 'multi').available = true;

  return {
    http: () => (MFEssai.on() ? '' : local ? location.origin : SERVER.replace(/^ws/, 'http')),   // the same server keeps the accounts (js/accounts.js)
    on, send, advance, sync, host, join, resume, invited, leave, again, toRoom,
    /* The other computer has not finished loading, or has not started the clock: the match is not shown yet. */
    /* Voting for the speed: null when there is nobody to ask, or for a watcher. mine: what this player asks for ; count(v), need: votes for a speed, and how many it takes. */
    pace: () => { if (!match || match.ended || match.watch) return null; const l = voters(), me = l.find(isMe), P = match.pace || { now: 1, votes: [] }, own = P.votes.find((o) => o.who === me); return me == null ? null : { now: P.now, mine: own ? own.v : 0, count: (v) => P.votes.filter((o) => o.v === v).length, need: paceNeed(l.length) }; },
    waiting: () => !!match && !match.live && !match.turn && !match.turns.length, behind: behind,
    watching: watching, spectate: spectate, eyes: () => (room && room.eyes) || 0,
    /* The host lets watchers in, or not, at any time. */
    isHost: () => !!room && !room.watch && (room.war ? !!room.table && room.table.host : room.side === 'left'), letsIn: () => !!room && room.open !== false,
    toggleOpen: () => { if (room && !room.watch) tell({ t: 'open', on: room.open === false }); },
    face: (seat) => (!room ? '' : room.watch && !room.war ? room.faces[seat] || '' : room.faces[room.war ? (room.table && room.table.seats[seat] || {}).who : 0] || ''),   // of another player ; seat: in a match with several roads, or the side in a duel one watches
    side: () => room && room.side, ready: () => pick(!room.ok),
    choose: (faction) => { if (room && !room.ok && (MFCollection.open(faction) || (MFCollection.firstDue() && CARD_DECKS[faction]))) { room.faction = faction; pick(false); } },
    setWar: (o) => { if (room && room.table && room.table.host && !room.ok) tell(Object.assign({ t: 'set' }, o)); }, sit: (i) => { if (room && room.war && !room.ok) tell({ t: 'sit', seat: i }); },
    toggleFog: () => { if (room && room.war) { if (!room.ok) tell({ t: 'set', fog: !room.table.fog }); } else if (room && room.side === 'left' && !room.ok) { room.fog = !room.fog; pick(false); } },
    toggleStake: () => { if (room && !room.ok && canStake(room.faction)) { room.stake = !room.stake; pick(false); } }, stakeBar: stakeBar, staked: () => !!match && match.stake,
    /* The match is over here, but the server has not yet said so: the other computer still has its last seconds to play. The cards at stake wait for it. */
    settling: () => !!match && match.stake && !match.ended && !!room,
    watch: () => watch, reveal: reveal, live: live, opened: () => show({ o: 1 }), drew: (i) => { look = null; show({ d: i }); }, looks: (o) => { look = o; },
    typed: (v) => { typed = v; },
    link: () => location.origin + location.pathname + '?duel=' + room.code,
    view: () => ({ room: room, error: error, refused: refused, rejoin: rejoin, typed: typed, ended: match && match.ended }),
    debug: () => match, cutForTest: () => { if (ws) ws.close(); },
  };
})();
