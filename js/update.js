/* =====================================================================
 * Myths Fight — update.js
 * Which version this page runs, which one is published, and how to go from one to the other (docs/08 « Publication »).
 * The published version is read in the published index.html itself, where tools/deploy-pages.sh writes it: nothing else to keep up to date.
 * Shown in the Options and when an online game refuses another version (js/menu-ui.js).
 * ===================================================================== */
const MFUpdate = (function () {
  const FRESH = 30000, WAIT = 6000;   // ms before the published version is asked again ; before giving up on the answer
  const mine = { build: window.MF_BUILD || 'dev', date: window.MF_DATE || '' };
  let live = null, state = '', at = 0, waiting = [], going = false;   // state: '' never asked, 'asking', 'same', 'newer', 'unknown' (no answer)

  const page = () => location.pathname;
  const get = (cache) => { const c = new AbortController(), t = setTimeout(() => c.abort(), WAIT); return fetch(page(), { cache: cache, signal: c.signal }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).finally(() => clearTimeout(t)); };
  function read(html) {
    const of = (name) => { const m = new RegExp('window\\.' + name + " = '([^']*)'").exec(html); return m ? m[1] : ''; };
    const build = of('MF_BUILD'); return build ? { build: build, date: of('MF_DATE') } : null;
  }
  /* Published dates are ISO, in UTC: they compare as text. An older page kept somewhere on the way is not an update. */
  const newer = (v) => v.build !== mine.build && !(v.date && mine.date && v.date < mine.date);

  /* Asks which version is published, then calls `then`. `now`: even if it was asked a moment ago. */
  function check(then, now) {
    if (state !== 'asking' && state && !now && Date.now() - at < FRESH) return;
    if (then) waiting.push(then); if (state === 'asking') return;
    state = 'asking';
    get('no-store').then((html) => { live = read(html); state = !live ? 'unknown' : newer(live) ? 'newer' : 'same'; }, () => { live = null; state = 'unknown'; })
      .then(() => { at = Date.now(); const l = waiting; waiting = []; for (const f of l) f(); });
  }
  /* Loads the published version. `query`: what the new page opens on, '?duel=ABCDE' for instance. The page the browser kept is replaced first: a plain reload could bring it back. */
  function go(query) {
    if (going) return; going = true; const to = page() + (query || '');
    get('reload').catch(() => {}).then(() => { if (to === location.pathname + location.search) location.reload(); else location.replace(to); });
  }
  /* « 30/12/2026 19:28 · e289f14 »: the date speaks to the player, the code tells two versions apart. */
  function name(v) {
    const d = v.date ? new Date(v.date) : null, when = d && !isNaN(d) ? d.toLocaleString(MFI18N.getLang(), { dateStyle: 'short', timeStyle: 'short' }) : '';
    return (when ? when + ' · ' : '') + v.build;
  }
  return { check: check, go: go, going: () => going, state: () => state, mine: () => name(mine), live: () => (live ? name(live) : '') };
})();
