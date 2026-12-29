/* =====================================================================
 * Myths Fight — talks.js
 * The conversations of the player, as the server keeps them (docs/26 « Messages », server/talks.mjs), and the open line that tells what happens at once (server/line.mjs). No drawing: the screens are in js3d/talks-ui.js ; the voices are in js/voice.js.
 * A conversation is known by its `id`: '@' and the name of a friend, or '#' and the number of a group ; '!' is the online match under way, which nobody writes down. Without a line, the server is asked again from time to time.
 * ===================================================================== */
const MFTalks = (function () {
  const PING = 40000, DEAF = 150000, SLOW = 20000, KEPT = 400, MATCH = '!', MUTES = 'mythfight_mutes';   // ms between two signs of life ; without an answer, the line is dead ; between two looks without a line ; messages of one conversation kept here
  let server = '', whose = '', ws = null, key = '', tries = 0, retryAt = 0, pinged = 0, alive = 0, list = null, looked = 0, looking = null, again = false, heard = () => {};   // key: of this page on the line, '' while it is not open ; list: null before the first answer
  const threads = new Map(), calls = new Map();   // id → { lines, more, busy, failed } ; id → { who: [{ key, name, mute }], at: when it began, by the clock of this page, hush: this page no longer rings }

  let pals = [];   // the friends whose match can be watched: { name, code }
  let match = { code: '', play: false, key: '', who: [], lines: [], unread: 0, n: 0 };   // the match under way ; key: of the line that knows it

  /* The players this one no longer wants to hear. Kept with the account (js/accounts.js), so read again each time. */
  function mutes() { try { const l = JSON.parse(localStorage.getItem(MUTES)).names; return Array.isArray(l) ? l.filter((n) => typeof n === 'string') : []; } catch (e) { return []; } }
  const muted = (name) => mutes().indexOf(name) >= 0;
  function mute(name, on) { const l = mutes().filter((n) => n !== name); if (on) l.push(name); try { localStorage.setItem(MUTES, JSON.stringify({ names: l.slice(-200) })); } catch (e) {} heard('mutes'); }

  const idOf = (m) => (m.talk ? '#' + m.talk : '@' + m.name), where = (id) => (id[0] === '#' ? { talk: id.slice(1) } : { name: id.slice(1) });
  const find = (id) => (id === MATCH ? (match.code ? { members: match.who.map((n) => ({ name: n })), unread: match.unread, last: match.lines[match.lines.length - 1] } : undefined) : (list || []).find((t) => idOf(t) === id));
  const tell = (m) => { if (!key || !ws || ws.readyState !== 1) return false; ws.send(JSON.stringify(m)); return true; };
  function clear() { threads.clear(); calls.clear(); list = null; whose = MFAccount.name(); tries = 0; retryAt = 0; looked = 0; const s = ws; ws = null; key = ''; if (s) s.close(); }

  /* --- What the server keeps --- */
  /* Ends once the list is at least as new as this request: one already on its way may have left too early. */
  function look() {
    if (looking) { again = true; return looking; }
    return (looking = (async () => { do { again = false; await fetchList(); } while (again); looking = null; })());
  }
  async function fetchList() {
    if (!whose) return; looked = Date.now(); const me = whose, r = await MFAccount.ask('talks', {});
    if (me !== whose || me !== MFAccount.name()) return; if (!r.no) { list = r.talks; for (const id of threads.keys()) if (id[0] === '#' && !find(id)) threads.delete(id); heard('list'); }
  }
  /* The last messages, or older ones. Those that came by the line meanwhile are kept. */
  async function load(id, older) {
    if (id === MATCH) return;
    let t = threads.get(id); if (!t) threads.set(id, t = { lines: [], more: false, busy: false, failed: false, known: false }); if (t.busy || (older && !t.more)) return; t.busy = true; const me = whose;
    const r = await MFAccount.ask('lines', Object.assign(older && t.lines.length ? { before: t.lines[0].id } : {}, where(id))); if (me !== whose || threads.get(id) !== t) return; t.busy = false; t.failed = !!r.no;
    if (!r.no) { const far = !older && t.lines.length && r.lines.length && r.lines[0].id > t.lines[t.lines.length - 1].id; if (far) t.lines = []; join(t, r.lines); if (older || !t.known || far) t.more = r.more; t.known = true; }   // far: away for so long that something is missing between the two
    heard('thread', id);
  }
  function join(t, l) { const had = new Set(t.lines.map((o) => o.id)); t.lines = t.lines.concat(l.filter((o) => !had.has(o.id))).sort((a, b) => a.id - b.id); }
  function said(m) {
    const id = idOf(m), t = threads.get(id), mine = m.line.by === whose; if (t) { join(t, [m.line]); if (t.lines.length > KEPT) { t.lines = t.lines.slice(-KEPT); t.more = true; } }
    let o = find(id); if (!o) { if (list && id[0] === '@') list.unshift(o = { name: m.name, unread: 0, last: null }); else { look(); return; } }
    if (o) { if (!o.last || o.last.id < m.line.id) { o.last = m.line; if (!mine && (o.unread || m.line.call || !muted(m.line.by))) o.unread++; else if (!mine) MFAccount.ask('read', Object.assign({ id: m.line.id }, where(id))); } list = [o].concat(list.filter((x) => x !== o)); }
    heard('said', id, m.line);
  }
  /* The player has it in front of them. */
  function read(id) { if (id === MATCH) { if (match.unread) { match.unread = 0; heard('list'); } return; } const o = find(id); if (!o || !o.unread || !o.last) return; o.unread = 0; MFAccount.ask('read', Object.assign({ id: o.last.id }, where(id))); heard('list'); }
  async function say(id, text, friends) { if (id === MATCH) return tell({ t: 'cry', text: text, friends: !!friends }) ? {} : { no: 'line' }; const r = await MFAccount.ask('say', Object.assign({ text: text }, where(id))); if (r.no === 'line') load(id); else if (!r.no && !key) { load(id); look(); } return r; }   // the answer was lost: perhaps it was said all the same
  /* The online match this page is in, by its code, or ''. Told again to each new line. */
  function meet(code, play) { play = !!code && !!play; if (code !== match.code) match = { code: code, play: play, key: '', who: [], lines: [], unread: 0, n: 0 }; else if (!code || (match.key === key && match.play === play)) return; match.play = play; if (key && tell({ t: 'match', code: code, play: play })) match.key = key; heard('list'); }
  function cry(m) { if (!match.code || muted(m.by)) return; const l = { id: ++match.n, by: m.by, text: m.text, friends: m.friends, at: Date.now() }; match.lines = match.lines.concat(l).slice(-KEPT); if (m.by !== whose) match.unread++; heard('said', MATCH, l); }
  /* Changes a group, then reads the list again. */
  async function act(action, body) { const r = await MFAccount.ask(action, body); if (!r.no) await look(); return r; }

  /* --- The line --- */
  function connect() {
    const s = ws = new WebSocket(server.replace(/^http/, 'ws') + '/ligne'); alive = Date.now();
    s.onopen = () => s.send(JSON.stringify({ t: 'hello', token: MFAccount.token() }));   // not in the address, which servers write down
    s.onmessage = (e) => { if (ws !== s) return; alive = Date.now(); if (e.data !== 'pong') receive(JSON.parse(e.data)); };
    s.onclose = () => { if (ws !== s) return; ws = null; const had = key; key = ''; retryAt = Date.now() + Math.min(60000, 1000 * Math.pow(2, Math.min(6, tries++))) * (0.75 + Math.random() / 2); if (had) heard('line'); };   // not all at once, after a stop of the server
  }
  function receive(m) {
    if (m.t === 'hi') { key = m.key; tries = 0; calls.clear(); look(); for (const id of threads.keys()) load(id); heard('line'); }
    else if (m.t === 'said') said(m);
    else if (m.t === 'match') { if (m.code === match.code) { match.who = m.who; heard('list'); } }
    else if (m.t === 'cry') cry(m);
    else if (m.t === 'seen') { const was = JSON.stringify(pals); pals = m.at; if (JSON.stringify(pals) !== was) heard('seen'); }
    else if (m.t === 'read') { const o = find(idOf(m)); if (o && o.last && o.last.id <= m.id && o.unread) { o.unread = 0; heard('list'); } }
    else if (m.t === 'talks') look();
    else if (m.t === 'friends') { MFFriends.look(); look(); }
    else if (m.t === 'call') { const id = idOf(m), was = calls.get(id); if (m.who.length) calls.set(id, { who: m.who, at: was ? was.at : Date.now() - m.ago, hush: !!(was && was.hush) }); else calls.delete(id); heard('call', id); }
    else if (m.t === 'hush') hush(idOf(m));
    else if (m.t === 'auth') tries = 6;   // js/accounts.js will find out by itself
    else heard(m.t, m);   // 'from', 'no', 'bye': js/voice.js
  }
  function hush(id) { const c = calls.get(id); if (c && !c.hush) { c.hush = true; heard('call', id); } }
  function tick() {
    if (MFAccount.name() !== whose) { clear(); heard('list'); heard('line'); } if (!whose) return; const now = Date.now();
    if (!ws && now >= retryAt) connect(); else if (ws && now - alive > DEAF) { const s = ws; s.onclose(); s.close(); }
    if (key && now - pinged >= PING) { pinged = now; if (ws.readyState === 1) ws.send('ping'); }
    if (!key && !document.hidden && now - looked >= SLOW) look();
  }

  return {
    /* opts: server ; heard(what, id or message, line): 'list', 'thread', 'said', 'call', 'line', 'from', 'no', 'bye', 'slow', 'mutes' or 'seen'. */
    init: function (opts) {
      server = opts.server || ''; if (!server) return; heard = opts.heard; tick(); setInterval(tick, 1000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!key) retryAt = 0; tick(); } }); window.addEventListener('online', () => { retryAt = 0; });
    },
    available: () => !!server && !!MFAccount.name(), known: () => !!list, open: () => !!key, key: () => key,
    list: () => list || [], find: find, unread: () => (list || []).reduce((n, t) => n + (t.name && muted(t.name) ? 0 : t.unread), match.unread), idOf: idOf, where: where,
    seen: () => tell({ t: 'seen' }), playing: (name) => { const p = key && pals.find((o) => o.name === name); return p ? p.code : ''; },   // asks which friends can be watched ; the code of the match of one of them, or ''
    MATCH: MATCH, meet: meet, muted: muted, mutes: mutes, mute: mute,
    thread: (id) => (id === MATCH ? { lines: match.lines, more: false, known: true } : threads.get(id)), load: load, read: read, say: say, look: look, tick: tick, tell: tell,
    calls: () => calls, call: (id) => calls.get(id), hush: hush,
    group: (names, title) => act('group', { names: names, title: title }), enlist: (id, name) => act('enlist', Object.assign({ name: name }, { talk: id.slice(1) })), entitle: (id, title) => act('entitle', { talk: id.slice(1), title: title }), part: (id, name) => act('part', Object.assign({ talk: id.slice(1) }, name ? { name: name } : {})),
  };
})();
