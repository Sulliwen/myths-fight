/* =====================================================================
 * Myths Fight — report.js
 * Problems met by the players, sent to the server and read in the page « Administration » (docs/23): errors, page that no longer answers, graphics card lost, game too slow, model missing.
 * What leaves: the problem, the state of the game (pantheons, time, creatures…) and the machine (browser, graphics card, screen). Never the name of the player, nor the address of the page.
 * Loaded first, so that an error while loading is caught too. A frozen page cannot send anything: a worker, which runs apart, notices its silence and speaks for it.
 * ===================================================================== */
const MFReport = (function () {
  const MOST = 8, SILENT = 8, SLOW = { fps: 20, over: 20 }, FALLS = 60;   // reports per visit ; seconds without a sign before the page is said frozen ; images per second, over so many seconds ; images missed in a row before the game gives up
  const STAGES = ['menu', 'regles', 'scene', 'rendu', 'surimpression', 'interface'];   // what an image goes through (js3d/main3d.js): tells where a frozen page stands
  const sent = new Set(), steps = [];
  let server = '', dog = null, state = () => ({}), early = [], missed = 0, fallen = false, count = { n: 0, t: 0 }, fps = 0;

  const agent = () => { const u = navigator.userAgent, m = /(Edg|OPR|Firefox|Chrome|Version)\/(\d+)/.exec(u.replace(/Chrome\/\d+(?=.*(Edg|OPR)\/)/, '')) || [], os = /Windows|Android|iPhone|iPad|Mac OS|CrOS|Linux/.exec(u); return ((m[1] || '?') + ' ' + (m[2] || '') + ', ' + (os ? os[0] : '?')); };
  /* Where the player was: plain values only. */
  function context() {
    let o = {}; try { o = state(); } catch (e) {}
    const mem = performance.memory;
    return Object.assign(o, { ips: Math.round(fps), etapes: steps.slice(-12).join(' '), navigateur: agent(), ecran: innerWidth + '×' + innerHeight + ' ×' + (window.devicePixelRatio || 1), coeurs: navigator.hardwareConcurrency || 0, memoire: mem ? Math.round(mem.usedJSHeapSize / 1048576) : 0, depuis: Math.round(performance.now() / 1000) });
  }
  const bare = (s) => String(s || '').split(location.origin).join('').replace(/[?#][^\s:)]*/g, '');   // no address, no parameter
  function send(kind, what, where) {
    what = bare(what).slice(0, 300); where = bare(where).slice(0, 1500);
    const id = kind + what + where.split('\n').slice(0, 2).join(); if (sent.has(id) || sent.size >= MOST) return; sent.add(id);
    const body = { kind: kind, what: what, where: where, build: window.MF_BUILD || 'dev', ctx: context() };
    if (server) post(body); else early.push(body);
  }
  function post(body) { try { fetch(server + '/rapport', { method: 'POST', body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch (e) {} }

  /* The worker. Every second the page gives it a sign, with what to say if it were the last ; `n`: the stage of the image under way. */
  function watchdog() {
    const code = `let quiet = 0, stage = 0, last = null, done = false;
      onmessage = (e) => { if (typeof e.data === 'number') stage = e.data; else { quiet = 0; last = e.data; } };
      setInterval(() => { if (!last || last.hidden || done || ++quiet < ${SILENT}) return; done = true;
        const b = last.body; b.where = last.stages[stage]; fetch(last.to, { method: 'POST', body: JSON.stringify(b) }).catch(() => {}); }, 1000);`;
    try { dog = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); } catch (e) { return; }
    const sign = () => dog.postMessage({ hidden: document.hidden, to: server + '/rapport', stages: STAGES, body: { kind: 'blocage', what: 'La page ne répond plus', where: '', build: window.MF_BUILD || 'dev', ctx: context() } });
    setInterval(sign, 1000); document.addEventListener('visibilitychange', sign); sign();
  }

  const foreign = (s) => /(chrome|moz|safari-web)-extension:/.test(s || '');   // the extensions of the browser have their own errors
  window.addEventListener('error', (e) => { if (e.message && e.message !== 'Script error.' && !/ResizeObserver/.test(e.message) && !foreign(e.filename) && !foreign(e.error && e.error.stack)) send('erreur', e.message, (e.error && e.error.stack) || e.filename + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', (e) => { const r = e.reason; if (r && r.name !== 'AbortError' && r.name !== 'NotAllowedError' && !foreign(r.stack)) send('erreur', r.message || String(r), r.stack); });

  /* The game cannot go on: says so, over everything, and offers to go back to the game kept in this browser (js/resume.js). */
  function fall() {
    fallen = true; const kept = MFResume.waiting(), el = document.createElement('div');
    el.className = 'mfr'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'mfr-title');
    el.innerHTML = '<div><h1 id="mfr-title"></h1><p></p><button type="button"></button></div>';
    el.querySelector('h1').textContent = tr('Le jeu s\'est arrêté');
    el.querySelector('p').textContent = kept ? tr('Le problème nous a été signalé. Votre partie est gardée : vous reprenez quelques secondes plus tôt.') : tr('Le problème nous a été signalé.');
    const b = el.querySelector('button'); b.textContent = kept ? tr('Reprendre la partie') : tr('Recharger le jeu');
    b.addEventListener('click', () => { if (kept) MFResume.askNow(); location.reload(); });
    document.body.appendChild(el); b.focus();
  }

  return {
    send: send, context: context,   // also goes with what a tester writes (js3d/tester-ui.js)
    /* opts: server ('' : nothing leaves) ; state(): plain values that describe the game under way. */
    init: function (opts) { server = opts.server; state = opts.state; if (!server) return; early.forEach(post); early = []; watchdog(); },
    /* A step of the player or of the game, a few letters: the last ones go with each report. */
    note: (s) => { if (steps[steps.length - 1] === s) return; steps.push(s); if (steps.length > 24) steps.shift(); },
    stage: (n) => { if (dog) dog.postMessage(n); },
    /* An image that failed. True: too many in a row, the game stops there. */
    miss: function (e) { send('erreur', e && e.message, e && e.stack); if (++missed < FALLS) return false; fall(); return true; },
    /* An image that went well, dt in real seconds. busy: a game is being played, its speed counts. */
    good: function (dt, busy) {
      missed = 0; if (!busy || dt > 1) { count = { n: 0, t: 0 }; return; }   // dt > 1: the page was hidden, or the computer asleep
      count.n++; count.t += dt; if (count.t < SLOW.over) return;
      fps = count.n / count.t; count = { n: 0, t: 0 }; if (fps < SLOW.fps) send('lenteur', 'Moins de ' + SLOW.fps + ' images par seconde', '');
    },
    fallen: () => fallen, missing: () => missed > 0,   // the last image failed: this game may be damaged, it is not kept
  };
})();
