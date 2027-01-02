/* =====================================================================
 * Myths Fight 3D — emotes.js
 * A few ready-made words to the other players of an online match (docs/26 « Émotes »), said in one tap: on a phone, nobody has the time to type.
 * An emote travels with the orders ({ k: 'emote', i }), so the server has nothing to know of it ; js3d/duel.js hands it over here instead of giving it to the rules.
 * Everyone reads it in their own language. Nothing is kept: it shows for a few seconds under the names of the players.
 * ===================================================================== */
const Emotes = (function () {
  const GAP = 1500, SHOWN = 4500, KEPT = 3;   // ms between two emotes of the same player ; ms on the screen ; at most, at once
  const LIST = [
    { icon: 'skills/hand', say: () => tr('Bonjour !') }, { icon: 'skills/heart', say: () => tr('Merci !') }, { icon: 'victory', say: () => tr('Bien joué !') }, { icon: 'stun', say: () => tr('Oups…') },
    { icon: 'skills/sword', say: () => tr('J’attaque !') }, { icon: 'skills/shield', say: () => tr('Je défends !') }, { icon: 'voice', say: () => tr('À l’aide !') }, { icon: 'skills/eyes', say: () => tr('Attention !') },
  ];
  const { esc } = MFMenu, BUBBLE = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2"/><path d="M8 14.200c1 1.600 2.400 2.400 4 2.400s3-.8 4-2.400M8.800 9.200v.6M15.200 9.200v.6"/></svg>';
  let list = [], open = false, sentAt = -GAP, n = 0; const heardAt = new Map();
  const on = () => !!world.duel && Duel.on() && !MFUI.watch;
  const mine = (who) => who === (world.war ? War3D.seat() : MFUI.controlledSide), seatOf = (who) => (world.war ? who : ['left', 'right'].indexOf(who));
  function send(i) {
    open = false; const t = performance.now(); if (!on() || !LIST[i]) return false; if (t - sentAt < GAP) { refuse(tr('Un instant avant la prochaine émote')); return false; }
    sentAt = t; Duel.send({ k: 'emote', i: i }, (r) => { if (!r.ok) refuse(tr(r.why)); }); return true;
  }
  /* From the line. `late`: the match is being caught up, these words are old. */
  function heard(who, i, late) {
    const t = performance.now(); if (late || !Number.isInteger(i) || !LIST[i] || t - (heardAt.get(who) || -GAP) < GAP * 0.6) return; heardAt.set(who, t);
    const s = seatOf(who); if (s == null || s < 0) return;
    list = list.filter((e) => e.who !== who).concat({ id: ++n, who: who, seat: s, i: i, until: t + SHOWN }).slice(-KEPT); if (!mine(who)) Sound.quest('open', false, 0.5);
  }
  /* A player asks for another speed: said like a word, with a tick to agree in one click, until it is settled or forgotten. chose: everyone agreed. */
  function asked(who, v, ms) {
    const s = seatOf(who); if (s == null || s < 0) return; const own = mine(who);
    list = list.filter((e) => e.who !== who && !(e.pace && e.pace === v)).concat({ id: ++n, who: who, seat: s, pace: v, until: performance.now() + (own ? SHOWN : ms) }).slice(-KEPT); if (!own) Sound.quest('open', false, 0.5);
  }
  const hush = () => { list = list.filter((e) => !e.pace); };
  const chose = (v) => { toast(MFMenu.fill(tr('Vitesse de jeu : ×{0}'), v.toLocaleString(MFI18N.getLang()))); Sound.select(); };
  const alive = () => { const t = performance.now(); if (list.some((e) => e.until <= t)) list = list.filter((e) => e.until > t); return list; };
  /* The words on the screen: who (face, name, colour), and what. A part of the HUD (js3d/hud-ui.js). */
  const part = {
    key: () => (world.duel ? alive().map((e) => e.id).join() : ''),
    html: () => alive().map((e) => {
      const own = mine(e.who), yes = e.pace && !own && !MFUI.watch, face = own ? MFAccount.face() : Duel.face(world.war ? e.seat : 0), f = world.war ? world.war.seats[e.seat].base.faction : world.players[e.who].faction, L = e.pace ? { icon: 'pace', say: () => MFMenu.fill(tr('Passer à ×{0} ?'), e.pace.toLocaleString(MFI18N.getLang())) } : LIST[e.i];
      return `<p${yes ? ' class="is-asking"' : ''} style="--c:${WarUI.colorOf(e.seat)}">${MFFaces.img(face) || `<img src="assets/ui/sanctuaries/${f}.png" alt="" draggable="false">`}<span><small>${esc(WarUI.campName(e.seat))}</small><b>${esc(L.say())}</b></span>${paintIcon(L.icon)}${yes ? `<button type="button" data-act="pace" data-id="${e.pace}" aria-label="${esc(tr('Accepter'))}" data-tip="${esc(tr('Accepter'))}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></button>` : ''}</p>`;
    }).join(''),
    live: () => {},
  };
  /* The button of the HUD and the eight words under it. */
  const tool = () => (!on() ? '' : `<div class="mfh-emotes"><button type="button" data-act="emotes" data-b="emotes" aria-haspopup="true" aria-label="${esc(tr('Émotes'))}">${BUBBLE}</button><div role="group" aria-label="${esc(tr('Émotes'))}" data-b="emoteList" hidden>${LIST.map((e, i) => `<button type="button" data-act="emote" data-id="${i}">${paintIcon(e.icon)}<span>${esc(e.say())}</span></button>`).join('')}</div></div>`);
  return { LIST, on, send, heard, asked, hush, chose, part, tool, opened: () => open, toggle: () => { open = !open; }, close: () => { const was = open; open = false; return was; }, reset: () => { list = []; open = false; heardAt.clear(); } };
})();
