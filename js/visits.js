/* =====================================================================
 * Myths Fight — visits.js
 * Tells the server that somebody is there, so that the administrators see who is connected and for how long (docs/21 « Connexions », server/visits.mjs).
 * One sign a minute, and one when the page is shown, hidden or closed, when a game starts or ends, when the player signs in or out, when another screen is shown.
 * A visit has a number drawn at random, never written in the browser: without an account, nothing links two visits.
 * ===================================================================== */
const MFVisits = (function () {
  const EVERY = 60000, STAY = 2, REST = 10;   // ms between two signs ; seconds a screen has to stay before it is told ; seconds between two signs given for a screen: the server takes 15 a minute from one address
  let server = '', id = '', n = 0, play = 0, game = false, gone = false, who = '', place = '', told = '', stay = 0, rest = REST;   // n: signs given ; play: seconds spent in a game ; who: name of the account, '' without one ; place: screen shown ; told: the last one the server knows ; stay, rest: seconds since it is shown, since the last sign given for a screen

  function begin() { id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); n = 0; play = 0; }
  async function sign() {
    const mine = id, body = { id: id, n: ++n, play: Math.floor(play), game: game, gone: gone, place: place, token: MFAccount.token() }; told = place;
    try { const r = await fetch(server + '/visite', { method: 'POST', body: JSON.stringify(body), keepalive: true }); if (r.status === 409 && id === mine && !gone) { begin(); sign(); } } catch (e) {}   // 409: away for too long, this is another visit. No line: the next sign will do
  }
  function seen() { if (document.hidden === gone) return; gone = document.hidden; sign(); }

  return {
    /* server '' : nothing leaves. */
    init: function (opts) {
      server = opts.server; if (!server) return;
      gone = document.hidden; who = MFAccount.name(); begin(); if (!gone) sign();
      setInterval(() => { if (!gone) sign(); }, EVERY);
      document.addEventListener('visibilitychange', seen);
      window.addEventListener('pagehide', () => { if (!gone) { gone = true; sign(); } }); window.addEventListener('pageshow', seen);
    },
    /* At each image. dt: real seconds since the last one ; inside: a game is under way, even paused ; playing: it is being played ; at: screen shown (place(), js3d/main3d.js). */
    tick: function (dt, inside, playing, at) {
      if (!server) return;
      if (playing) play += Math.min(dt, 1);   // more: the computer was asleep
      stay = at === place ? stay + dt : 0; place = at || ''; rest += dt;
      const name = MFAccount.name(); if (name === who && inside === game) { if (place !== told && stay >= STAY && rest >= REST && !gone) { rest = 0; sign(); } return; }
      if (who && name !== who) { gone = true; sign(); gone = false; begin(); }   // signed out: what follows is another visit. Signed in: the same goes on
      who = name; game = inside; sign();
    },
  };
})();
