/* =====================================================================
 * Myths Fight — faces.js
 * The icon of a player who has an account (docs/21 « L'icône du joueur »): one of LIST, or a picture of their own, cut to a small square JPEG by the browser (js3d/accounts-ui.js).
 * Same rules in the browser and on the server (server/accounts.mjs, server/room.mjs). Kept with the account, not with the progress: starting afresh does not lose it.
 * A value is '' (none chosen: an icon drawn from the name), a name of LIST, or the picture itself as a data address.
 * ===================================================================== */
const MFFaces = (function () {
  const LIST = ['hoplite', 'gorgone', 'cyclope', 'chacal', 'lionne', 'crocodile', 'berserker', 'loup', 'valkyrie', 'corbeau', 'garuda', 'elephant', 'abeille'];   // assets/ui/faces/
  const DRAWN = 12;   // the first ones only are given from the name: a longer LIST must not change the icon of those who never chose
  const RARE = ['coquillette'], DAY = [Date.UTC(2026, 11, 28, 23), Date.UTC(2026, 11, 29, 23)];   // RARE: only for the accounts created on that DAY (from, to: 29 December 2026 in Paris), who get it at once (server/accounts.mjs)
  const KEPT = { ours: 'sullivanos' };   // kept for one account: the icon, and the account (its name in small letters, as server/accounts.mjs idOf). To open one to everybody: move it to LIST
  const SIZE = 192, MOST = 24 * 1024, OWN = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;   // side of a player's own picture, in pixels ; longest value, in letters ; a JPEG and nothing else: it is shown to other players
  const base = (v) => LIST.indexOf(v) >= 0 || RARE.indexOf(v) >= 0 || Object.keys(KEPT).indexOf(v) >= 0, own = (v) => typeof v === 'string' && v.length <= MOST && OWN.test(v);
  const drawn = (name) => { let h = 7; for (const c of String(name).toLowerCase()) h = (h * 31 + c.codePointAt(0)) >>> 0; return LIST[h % DRAWN]; };
  const keptFor = (name) => Object.keys(KEPT).filter((v) => KEPT[v] === String(name).normalize('NFKC').toLowerCase());
  return {
    LIST: LIST, RARE: RARE, KEPT: KEPT, keptFor: keptFor, DAY: DAY, earned: (created) => created >= DAY[0] && created < DAY[1], SIZE: SIZE, MOST: MOST, base: base, own: own, valid: (v) => base(v) || own(v),
    of: (name, v) => (base(v) || own(v) ? v : drawn(name)),
    src: (v) => (base(v) ? 'assets/ui/faces/' + v + '.webp' : own(v) ? v : ''),
    /* '' for anything that is not an icon: a value may come from another player. */
    img: function (v, cls) { const s = this.src(v); return s ? `<img class="mf-face${cls ? ' ' + cls : ''}" src="${s}" alt="" draggable="false">` : ''; },
  };
})();
if (typeof module !== 'undefined') module.exports = MFFaces;
