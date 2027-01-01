/* =====================================================================
 * Myths Fight — accounts.js
 * The player's account (docs/21): optional, it keeps the progress on the server (server/accounts.mjs). No drawing: the screens are in js3d/accounts-ui.js.
 * The browser always has its own copy, in localStorage, which stays what the game reads and writes: here it is only compared with what was last sent, every few seconds.
 * So nothing else in the game has to know about accounts, and playing without a line works.
 * Loaded after js/gifts.js, and before js/progress.js and the others, which may rewrite an old save as they read it: `untouched` remembers that nothing was played since.
 * ===================================================================== */
const MFAccount = (function () {
  const KEY = 'mythfight_account', PARTS = { progress: 'mythfight_progress', collection: 'mythfight_collection', decks: 'mythfight_decks', quests: 'mythfight_quests', stakes: 'mythfight_stakes', profile: 'mythfight_profile', mutes: 'mythfight_mutes' };
  const ASKED = 2;   // acc.tester, as in server/testers.mjs: 0 no, 1 tester, 2 asked, 3 refused
  const EVERY = 10000, PATIENCE = 12000, ROUNDS = 600000;   // ms between two looks at the progress ; ms before giving up on an answer ; rounds of PBKDF2
  let server = '', acc = read();   // { name, token ('' : signed out by the server), face, faced: the icon of the player and when it changed (js/faces.js), admin, tester (0 no, 1 yes, 2 has asked, 3 was refused), draft: the progress of this browser is the one a tester tries things on (docs/21 « Contributeurs »), rev, sum: what the server has, tries: sums sent without an answer, stamp: changes when the progress is replaced }
  let two = null, busy = false, ask = true, offline = false, idle = () => true, heard = () => {}, todo = null;   // todo: { asks: requests, words: messages, last: number of the last one } waiting for the administrators ; two: the other progress, while the player chooses ; ask: see if another device has saved

  function read() { try { const a = JSON.parse(localStorage.getItem(KEY)); return a && a.name ? a : null; } catch (e) { return null; } }
  function keep() { try { if (acc) localStorage.setItem(KEY, JSON.stringify(acc)); else localStorage.removeItem(KEY); } catch (e) {} }
  function collect() { const o = {}; for (const k in PARTS) try { const v = JSON.parse(localStorage.getItem(PARTS[k])); if (v && typeof v === 'object') o[k] = v; } catch (e) {} return JSON.stringify(o); }
  function sum(text) { let a = 2166136261, b = 5381; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + '.' + text.length; }
  const untouched = !!acc && sum(collect()) === acc.sum; let base = '';   // base: the same progress, once every file has read it
  const dirty = (now) => sum(now) !== acc.sum && !(untouched && now === base);

  async function call(action, body, last) {
    try {
      const r = await fetch(server + '/compte/' + action, { method: 'POST', body: JSON.stringify(body), keepalive: !!last, signal: last ? undefined : AbortSignal.timeout(PATIENCE) });   // plain text: the browser asks no permission first
      return await r.json();
    } catch (e) { return { no: 'line' }; }
  }
  /* The password stays here: what leaves is slow to compute from it, so that a stolen database is of little use (docs/21 « Sécurité »). */
  async function derive(name, password) {
    const text = (s) => new TextEncoder().encode(s), key = await crypto.subtle.importKey('raw', text(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text('myths-fight:' + name.normalize('NFKC').toLowerCase()), iterations: ROUNDS }, key, 256);
    return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function reload() { MFProgress.load(); MFCollection.load(); MFDecks.load(); MFQuests.load(); MFProfile.load(); }   // the collection before the decks, which count on it ; the profile last, it counts on all of them
  function put(save) {
    let o = {}; try { o = JSON.parse(save); } catch (e) {}
    for (const k in PARTS) try { if (o[k]) localStorage.setItem(PARTS[k], JSON.stringify(o[k])); else localStorage.removeItem(PARTS[k]); } catch (e) {}
    if (!o.progress) MFProgress.reset();
    reload(); base = '';
  }
  const enter = (r, had) => { acc = { name: r.name, token: r.token, face: r.face || '', faced: r.faced || 0, rev: r.rev, sum: sum(had), tries: [], stamp: Date.now(), admin: !!r.admin, tester: r.tester || 0, rare: !!r.rare }; base = ''; ask = !!r.admin; offline = false; keep(); };
  /* The player has nothing to lose here: not even the introduction is done. */
  const blank = () => !MFProgress.unlocked('decks') && !MFProgress.unlocked('ia');
  /* Signed in. Same progress on both sides, or none here: the account's. Else the player chooses. */
  function arrive(r) {
    const here = collect(), before = acc; acc = null;
    if (before && before.draft) { put(r.save); enter(r, r.save); }   // what is here was only a draft: it never takes the place of a real progress
    else if (before && before.name === r.name && before.rev === r.rev) { enter(r, r.save); sync(); }   // the server had only forgotten this browser: what was played since goes on
    else if (here === r.save || blank()) { put(r.save); enter(r, r.save); }
    else { two = Object.assign({ entering: true, before: before }, r); }
  }
  const what = (save) => { let o = {}; try { o = JSON.parse(save); } catch (e) {} const c = o.collection || {}, add = (l) => l.reduce((a, b) => a + b, 0);
    return { cards: add(Object.values(c.own || {})), decks: ((o.decks || {}).decks || []).length, powers: add(Object.values(c.won || {}).map((l) => l.length)), embers: c.embers || 0, level: o.profile ? MFProfile.at(o.profile.xp || 0).level : 0 }; };

  /* The progress of the account replaces the one of this browser. */
  function take(r) { put(r.save); acc.rev = r.rev; acc.sum = sum(r.save); acc.tries = []; acc.stamp = Date.now(); ask = false; keep(); heard('new'); }
  /* An administrator has moved the player along the ladder of js/stages.js, or unlocked things (js/unlocks.js), since the save of this browser: { rev: the last version that came from the player, all: the account had been started afresh before, stage: moved, gift: unlocked, see js/gifts.js }. */
  const moved = (r) => { try { return JSON.parse(r.save).given || null; } catch (e) { return null; } };
  const word = (r) => (moved(r).gift && !moved(r).stage ? 'gift' : 'given');
  /* Only the step comes from the server, and what was unlocked is added here again: the cards, decks and embers earned here since are kept. */
  function merge(r) {
    let a = JSON.parse(collect()); const b = JSON.parse(r.save), c = b.collection || {}, g = b.given;
    if (g.stage || !g.gift) {
      a.progress = b.progress; a.quests = b.quests;
      if (a.collection) { a.collection.won = c.won || {}; a.collection.rewards = (a.collection.rewards || []).filter((w) => w.why !== 'defi'); } else a.collection = c;
    }
    if (g.gift) a = MFGifts.raise(a, g.gift);
    take({ rev: r.rev, save: JSON.stringify(a) }); acc.sum = ''; keep();   // still to be sent
  }
  /* From the real progress to the draft, or back. The one that is left is saved first. `again`: the draft becomes a new copy of the real one. */
  async function change(draft, again) {
    while (busy) await new Promise((ok) => setTimeout(ok, 100));
    if (!acc || !acc.token) return { no: 'auth' }; if (!!acc.draft === draft && !again) return {};
    if (!(acc.draft && again)) { await sync(); if (two) return { no: 'two' }; if (!acc || !acc.token) return { no: 'auth' }; if (dirty(collect())) return { no: 'line' }; }
    busy = true; const token = acc.token, r = draft ? await call('draft', { token: token, again: !!again }) : await call('load', { token: token, rev: -1 }); busy = false;
    if (r.no || !acc || acc.token !== token) return r.no ? r : { no: 'auth' };
    const mutes = localStorage.getItem(PARTS.mutes); acc.draft = draft; take(r);   // who is muted is no matter of progress: it stays as it is
    try { if (mutes) localStorage.setItem(PARTS.mutes, mutes); else localStorage.removeItem(PARTS.mutes); } catch (e) {}
    sync(); return {};
  }
  /* Sends what was played, or looks for what was played elsewhere. */
  async function sync() {
    if (busy || two || !acc || !acc.token || !server) return;
    busy = true; const was = status(); let again = false;
    const token = acc.token, now = collect(), mine = dirty(now);
    if (mine) { acc.tries = (acc.tries || []).concat(sum(now)).slice(-4); keep(); }
    const r = mine ? await call('save', { token: token, rev: acc.rev, save: now, draft: !!acc.draft }) : ask ? await call('load', { token: token, rev: acc.rev, faced: acc.faced || 0, draft: !!acc.draft }) : null;
    if (r && acc && acc.token === token) {
      offline = r.no === 'line' || r.no === 'data';
      if (!r.no && !!r.admin !== !!acc.admin) { acc.admin = !!r.admin; keep(); heard('new'); }
      if (!r.no && (r.tester || 0) !== (acc.tester || 0)) { acc.tester = r.tester || 0; keep(); heard(mayTest() ? 'tester' : 'new'); }
      if (r.todo) { const more = JSON.stringify(todo) !== JSON.stringify(r.todo); todo = r.todo; if (more) heard('todo'); }
      if (!r.no && !!r.council !== !!acc.council) { acc.council = !!r.council; keep(); heard('new'); }
      if (!r.no && !!r.rare !== !!acc.rare) { acc.rare = !!r.rare; keep(); }
      if (!r.no && Number.isInteger(r.faced)) { acc.face = r.face || ''; acc.faced = r.faced; keep(); heard('new'); }   // chosen on another device
      if (r.no === 'auth') { acc.token = ''; keep(); heard('auth'); }
      else if (r.no === 'tester') { if (idle()) { const back = await call('load', { token: token, rev: -1 }); if (!back.no && acc && acc.token === token) { acc.draft = false; acc.tester = back.tester || 0; take(back); heard('real'); } } }   // no longer a tester: the real progress is back
      else if (r.no === 'old') {
        if (r.save === collect() || acc.tries.indexOf(sum(r.save)) >= 0) { acc.rev = r.rev; acc.sum = sum(r.save); acc.tries = []; keep(); again = dirty(collect()); }   // our own save, whose answer was lost
        else if (r.save === '{}') { if (idle()) { take(r); heard('reset'); } }   // started afresh by an administrator: nothing to choose, once the game under way is over
        else if (moved(r) && (moved(r).all || moved(r).rev <= acc.rev)) { if (idle()) { if (moved(r).all) take(r); else merge(r); heard(word(r)); again = true; } }
        else { two = r; heard('two'); }
      }
      else if (!r.no && mine) { acc.rev = r.rev; acc.sum = sum(now); acc.tries = []; ask = ask && mayTest(); keep(); }   // administrators and contributors still want to know what waits for them (`todo`)
      else if (!r.no && !r.save) ask = false;
      else if (!r.no && idle() && !dirty(collect())) { take(r); if (r.save === '{}') heard('reset'); else if (moved(r)) { heard(word(r)); again = true; } }   // played elsewhere since: here it is
    }
    busy = false; if (status() !== was) heard('status');
    if (again) return sync();
  }
  const status = () => (!acc ? '' : !acc.token ? 'out' : offline ? 'offline' : dirty(collect()) ? 'soon' : 'saved');

  const mayTest = () => !!(acc && acc.token && (acc.admin || acc.tester === 1));
  const strong = (p) => p.length >= 8;
  return {
    /* opts: server ; idle(): no game is under way, the progress can be replaced ; heard(what): 'auth', 'two', 'new', 'reset', 'given', 'gift', 'tester', 'real', 'todo' or 'status'. */
    init: function (opts) {
      server = opts.server; idle = opts.idle; heard = opts.heard; if (!server) return;
      base = collect(); sync(); let n = 0; setInterval(() => { if (++n % 6 === 0 && !document.hidden && acc && (mayTest() || acc.tester === ASKED)) ask = true; sync(); }, EVERY);   // once a minute, those who wait for something: an answer to their request, or the requests themselves
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) { ask = true; sync(); return; }
        const now = acc && acc.token && !two && !busy ? collect() : ''; if (!now || !dirty(now)) return;   // the page may be closing: sent without waiting. The next sync() finds out how it ended
        acc.tries = (acc.tries || []).concat(sum(now)).slice(-4); keep(); call('save', { token: acc.token, rev: acc.rev, save: now, draft: !!acc.draft }, true);
      });
      window.addEventListener('storage', (e) => {   // another window of this browser signed in or out, or received another progress
        if (e.key !== KEY) return; const was = acc; acc = read();
        if ((was && was.stamp) !== (acc && acc.stamp)) { reload(); two = null; heard('new'); } else if ((was && was.faced) !== (acc && acc.faced)) heard('new');
      });
    },
    available: () => !!server, name: () => (acc && acc.token ? acc.name : ''), last: () => (acc ? acc.name : ''), status: status, sync: sync, token: () => (acc && acc.token) || '',   // token: for js/visits.js
    goodName: (n) => /^[\p{L}\p{N}]{3,16}$/u.test(n.normalize('NFC')), strong: strong,
    face: () => (acc && acc.token ? MFFaces.of(acc.name, acc.face) : ''),   // '' without an account
    faces: () => (acc && acc.token ? MFFaces.LIST.concat(acc.rare ? MFFaces.RARE : [], MFFaces.keptFor(acc.name)) : MFFaces.LIST),   // those the player may choose
    setFace: async function (face) { const a = acc, r = await call('face', { token: a.token, face: face }); if (!r.no && acc === a) { acc.face = face; acc.faced = r.faced; keep(); } return r; },
    /* All of these answer { no: why } when they fail. */
    create: async function (name, password) {
      const draft = !!(acc && acc.draft), save = draft ? '{}' : collect(), r = await call('create', { name: name, pass: await derive(name, password), save: save });   // signed out while playing with a draft: it is not the start of a new account
      if (!r.no) { if (draft) put(save); enter(r, save); } return r;
    },
    login: async function (name, password) { const r = await call('login', { name: name, pass: await derive(name, password) }); if (!r.no) arrive(r); return r; },
    recover: async function (name, code, password) { const r = await call('recover', { name: name, code: code, pass: await derive(name, password) }); if (!r.no) arrive(r); return r; },
    password: async function (old, next) { return call('password', { token: acc.token, old: await derive(acc.name, old), pass: await derive(acc.name, next) }); },
    code: async function (password) { return call('code', { token: acc.token, pass: await derive(acc.name, password) }); },
    remove: async function (password) { if (acc.draft) { const b = await change(false); if (b.no) return b; } const r = await call('remove', { token: acc.token, pass: await derive(acc.name, password) }); if (!r.no) { acc = null; keep(); } return r; },   // the progress stays in this browser
    /* The progress is sent first, then this browser starts anew. `anyway`: even if it could not be sent. */
    logout: async function (anyway) {
      while (busy) await new Promise((ok) => setTimeout(ok, 100));
      await sync(); if (two) return { no: 'two' };
      if (acc && acc.token && dirty(collect()) && !anyway) return { no: 'line' };
      if (acc && acc.token) call('logout', { token: acc.token }, true);
      acc = null; put('{}'); keep(); return {};
    },
    /* Administration (docs/21): the server checks the right again at each request. */
    admin: () => !!(acc && acc.token && acc.admin),
    /* What waits for a contributor or the council (docs/28): { news: answers not read, works: to be judged, seats: requests }. */
    waits: () => (mayTest() ? todo : null), council: () => !!(acc && acc.token && (acc.admin || (acc.council && acc.tester === 1))),
    todo: () => (acc && acc.token && acc.admin ? todo : null), done: (n) => { todo = Object.assign({ asks: 0, words: 0, last: 0 }, todo, n); heard('todo'); },   // the page of the administrators knows better: done(what is left)
    /* Testers (docs/21): the tools of the game for whoever tries it, and the draft, a second progress to try them on. */
    tests: mayTest, tester: () => (acc && acc.token ? acc.tester || 0 : 0), draft: () => !!(acc && acc.draft), useDraft: change,
    apply: async function (note, off) { const a = acc, r = await call('apply', { token: a.token, note: note, off: !!off }); if (!r.no && acc === a) { acc.tester = r.tester; keep(); } return r; },
    /* Changes the draft, never the real progress: fn(save) → the new save. False when the player is not on it. */
    shape: async function (fn) { while (busy) await new Promise((ok) => setTimeout(ok, 50)); if (!mayTest() || !acc.draft) return false; put(JSON.stringify(fn(JSON.parse(collect())))); acc.stamp = Date.now(); keep(); heard('new'); sync(); return true; },
    saved: collect,
    rule: (action, body) => (acc && acc.token ? call(action, Object.assign({ token: acc.token }, body)) : Promise.resolve({ no: 'auth' })),
    ask: (action, body) => call(action, Object.assign(acc && acc.token ? { token: acc.token } : {}, body)),   // what a player without an account may ask too
    look: async function () { while (busy) await new Promise((ok) => setTimeout(ok, 100)); ask = true; await sync(); },   // sends what is new here, or fetches what changed there
    mine: () => what(collect()),
    /* Two progresses: { here, there } to compare, or null. */
    two: () => (two ? { here: what(collect()), there: what(two.save), at: two.at, entering: !!two.entering } : null),
    choose: function (there) {
      const t = two; two = null; if (!t) return;
      if (t.entering) enter(t, t.save);
      acc.rev = t.rev; acc.sum = sum(t.save); acc.tries = []; base = ''; ask = false;
      if (there) { put(t.save); acc.stamp = Date.now(); keep(); } else { keep(); sync(); }
    },
    giveUp: function () { if (!two || !two.entering) return; call('logout', { token: two.token }, true); acc = two.before; two = null; },   // stays signed out
  };
})();
