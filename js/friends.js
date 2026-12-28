/* =====================================================================
 * Myths Fight — friends.js
 * The player's friends, as the server keeps them (docs/26, server/friends.mjs): who they are, who is there, who asks, who calls into a game. No drawing: the screens are in js3d/friends-ui.js.
 * Needs an account (js/accounts.js). The server cannot speak first: it is asked again every few seconds, less often when there is little to expect.
 * ===================================================================== */
const MFFriends = (function () {
  const MENU = 8000, GAME = 30000, LONELY = 60000, REST = 30 * 60000;   // ms between two questions: in the menus ; in a game, or behind another tab ; without a friend ; behind another tab for this long, nothing more is asked
  const NOTHING = () => ({ friends: [], asks: [], sent: [], calls: [], called: [] });
  let server = false, whose = '', list = null, text = '', busy = false, last = 0, hidden = 0, playing = () => false, heard = () => {};   // whose: name of the player the list is of ; list: null before the first answer ; text: the same, to see what changed ; hidden: since when the page is
  const faces = new Map();   // pictures of their own: name → { faced, face }
  let failed = false;

  const wait = () => (document.hidden || playing() ? GAME : list && !list.friends.length && !list.sent.length ? LONELY : MENU);
  function clear() { whose = MFAccount.name(); list = null; text = ''; failed = false; faces.clear(); }
  async function look() {
    if (busy || !MFAccount.name()) return; busy = true; last = Date.now();
    const me = whose, r = await MFAccount.ask('friends', {}); busy = false;
    if (me !== MFAccount.name() || me !== whose) return;   // signed out, or someone else, since
    if (r.no) { const was = failed; failed = true; if (!was) heard(); return; }
    const t = JSON.stringify(r), changed = failed || t !== text; failed = false; list = r; text = t; if (changed) heard();
    for (const f of r.friends) if (f.face === 'own' && (faces.get(f.name) || {}).faced !== f.faced) {   // seldom: once per picture
      const p = await MFAccount.ask('portrait', { name: f.name }); if (me !== whose) return; if (p.no === 'line') break; faces.set(f.name, { faced: f.faced, face: p.face || '' }); heard();
    }
  }
  function tick() {
    if (MFAccount.name() !== whose) { clear(); heard(); last = 0; }
    if (!whose) return;
    if (document.hidden && Date.now() - hidden > REST) return;
    if (Date.now() - last >= wait()) look();
  }
  /* Asks for a change, then reads the list again. */
  async function act(action, body) { const r = await MFAccount.ask(action, body); if (!r.no) { while (busy) await new Promise((ok) => setTimeout(ok, 50)); await look(); } return r; }

  return {
    /* opts: server ; playing(): a game is under way ; heard(): something has changed. */
    init: function (opts) {
      server = !!opts.server; if (!server) return; playing = opts.playing; heard = opts.heard; whose = MFAccount.name();
      tick(); setInterval(tick, 1000);
      document.addEventListener('visibilitychange', () => { if (document.hidden) hidden = Date.now(); else { last = 0; tick(); } });
    },
    available: () => server && !!MFAccount.name(), known: () => !!list, failed: () => failed,
    get: () => list || NOTHING(),
    face: (f) => MFFaces.of(f.name, f.face === 'own' ? (faces.get(f.name) || {}).face : f.face),
    look: look, tick: tick,
    add: (name) => act('befriend', { name: name }), remove: (name) => act('unfriend', { name: name }),
    invite: (name, code, kind) => act('invite', { name: name, code: code, kind: kind || '' }), withdraw: () => act('withdraw', {}),
    answer: (name, yes) => { if (list) list.calls = list.calls.filter((c) => c.name !== name); return act('answer', { name: name, yes: !!yes }); },
  };
})();
