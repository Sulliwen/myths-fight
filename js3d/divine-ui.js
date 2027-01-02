/* =====================================================================
 * Myths Fight 3D — divine-ui.js
 * The divine draw on screen (docs/18 « La pioche divine »): the pile at the right of the altar, the cards it offers face up,
 * and the card in hand on its way to one of the places. The rules are in js/cards.js (divineDraws, layPower).
 * Part of the HUD: js3d/hud-ui.js draws the altar and hands its tools over with init(). Look: assets/ui/menus/divine.css.
 *
 * A card is taken with a click (then a click on a place) or dragged onto it. Clicked twice, it goes to the first place that fits.
 * ===================================================================== */
const DivineUI = (function () {
  const DRAG = 8;   // px before a press becomes a drag
  let T = null, open = false, held = 0, ghost = null, press = null, skip = false, known = null, had = 0;

  const on = (p) => !!p.cards && !spellsDebug(p);                 // with everything open (debug), the altar shows every power
  const size = (p) => p.cards.piles.divin.length + p.cards.divine.slots.reduce((n, s) => n + (s ? s.cards.length : 0), 0);
  const cardOf = (uid) => player().cards.piles.divin.find((k) => k.uid === uid);
  const clock = (t) => { const s = Math.max(0, Math.ceil(t)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const phases = (p) => Math.min(divineRoom(p.faction), size(p));

  /* --- The pile --- */
  const pileHtml = (p) => `<button type="button" class="mfh-draw" data-act="divine" data-b="draw"><span class="mfh-back-card"><canvas data-b="pile"></canvas><em data-b="wait"></em></span><b data-b="drawn"></b><span class="mfh-beads" aria-hidden="true">${'<i></i>'.repeat(phases(p))}</span></button>`;
  function pileLive(b, p) {
    if (!b.draw) return;
    const n = divineDraws(p), wait = divineWait(p), at = divineTimes(p.faction), c = p.cards.divine, next = at.findIndex((t) => c.t < t), left = p.cards.piles.divin.length;
    T.put(b.draw, '.is-ready', n > 0); T.put(b.draw, '.is-spent', !left); T.put(b.draw, 'aria-expanded', String(open));
    Cards3D.paintDivine(b.pile, n > 0 || wait === null ? 1 : next < 0 ? 0 : Math.max(0, 1 - wait / (at[next] - (at[next - 1] || 0))), left);   // its rim turns gold all around, like the two piles of the left
    T.put(b.drawn, 'text', n > 1 ? '×' + n : ''); T.put(b.wait, 'text', n > 0 || wait === null ? '' : clock(wait));
    [...b.draw.lastElementChild.children].forEach((el, i) => { T.put(el, '.is-done', i < c.drawn); T.put(el, '.is-open', i >= c.drawn && i < c.drawn + n); });
    const say = !left ? tr('Tous vos pouvoirs sont posés') : n > 0 ? tr('Choisir un pouvoir') : T.fill(tr('Prochaine pioche dans {0}'), clock(wait));
    T.put(b.draw, 'aria-label', tr('Pioche divine') + ', ' + say);
    T.put(b.draw, 'data-tip', tr('Pioche divine') + '\n' + say + (left ? '\n' + T.fill(tr('Pouvoirs restants : {0}'), left) : ''));
  }

  /* --- The cards it offers --- */
  const fan = {
    key: () => { const p = player(); if (!open || !on(p)) return ''; return divineCards(p).map((k) => k.uid).join() + '|' + (divineDraws(p) > 0); },
    html: () => {
      const p = player(), list = divineCards(p).slice().sort((a, b) => a.ref - b.ref);
      return `<p><b>${T.esc(tr('Pioche divine'))}</b><span data-b="note"></span><small data-b="later"></small></p><button type="button" class="mfh-icon" data-act="divine" aria-label="${T.esc(tr('Fermer'))}" data-tip="${T.esc(tr('Fermer'))}">${T.close}</button><div class="mfh-offer" style="--n:${list.length}">`
        + list.map((k) => { const pw = powerDef(p, k.ref), of = wonderRanks(p.faction, wonderOf(p.faction, k.ref)).length; return CardFace.html({ act: 'take', id: k.uid, css: CardFace.KINDS.pouvoir.css, art: powerArt(pw), name: pw.nom, rank: of > 1 ? powerRank(pw) : 0, more: T.pips(k.lv || 1, tr('Niveau de la carte')) }); }).join('') + '</div>';
    },
    placed: (box) => {   // what each card says, and why it stays closed for now
      const p = player();
      box.querySelectorAll('.mfd-card').forEach((el) => {
        const k = cardOf(+el.dataset.id), why = divineBlocked(p, k), as = Object.create(p); as.powerCards = Object.assign([], p.powerCards, { [k.ref]: k.lv || 1 });   // its price once laid
        el.dataset.uid = k.uid; el.classList.toggle('is-shut', !!why); if (why) el.setAttribute('aria-disabled', 'true');
        el.dataset.tip = T.tip(as, k.ref) + (why ? '\n' + tr(why) : '');
      });
    },
    live: (b) => {
      const p = player(), wait = divineWait(p), D = CFG.cards.divine, later = [2, 3].filter((r) => p.cards.piles.divin.some((k) => powerRank(powerDef(p, k.ref)) === r) && p.cards.divine.t < D.ranks[r - 1]);   // ranks of the deck that are still to come
      T.put(b.note, 'text', held ? tr('Choisissez un emplacement') : divineDraws(p) > 0 ? tr('Choisissez un pouvoir') : wait === null ? '' : T.fill(tr('Prochaine pioche dans {0}'), clock(wait)));
      T.put(b.later, 'text', held ? '' : later.map((r) => T.fill(tr('Rang {0} à {1} min'), CardFace.NUMERALS[r], D.ranks[r - 1] / 60)).join('  ·  '));
    },
  };

  /* --- The card in hand --- */
  function drop() { held = 0; if (ghost) { ghost.remove(); ghost = null; } T.dirty(); }
  function shut() { drop(); open = false; }
  function hold(uid, e) {
    if (MFUI.watch) { refuse(tr('Vous regardez cette partie')); return; }
    drop(); held = uid; if (!e) return;
    const el = T.root().querySelector(`.mfh-choice [data-uid="${uid}"]`); if (!el) return;
    ghost = el.cloneNode(true); ghost.className += ' mfh-ghost'; ghost.removeAttribute('data-act'); ghost.removeAttribute('data-tip'); ghost.setAttribute('aria-hidden', 'true'); ghost.tabIndex = -1;
    ghost.style.width = el.offsetWidth + 'px'; ghost.style.height = el.offsetHeight + 'px'; T.root().appendChild(ghost); follow(e);
  }
  function follow(e) { if (ghost) ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%) scale(.72)`; }
  function lay(uid, slot) {
    const card = cardOf(uid); drop(); if (!card || Tutorial.refuses('lay', card.ref)) return;
    order({ k: 'lay', uid: uid, slot: slot }, (r) => {
      if (!r.ok) { refuse(r.why ? tr(r.why) : ''); return; }
      if (r.rank > 1) Sound.evolve(r.rank * 2); else Sound.quest('give');
      if (divineDraws(player()) <= 0) shut();
      T.laid(r.slot);
    });
  }
  function take(uid, e) {   // e: the pointer, when there is one to follow
    const card = cardOf(uid); if (!card) return;
    if (held === uid) { lay(uid, divineSlots(player(), card)[0]); return; }
    const why = divineBlocked(player(), card); if (why) { refuse(tr(why)); return; }
    if (Tutorial.refuses('lay', card.ref)) return;
    Sound.select(); hold(uid, e);
  }
  function toggle() {
    if (open) { shut(); Sound.select(); return; }
    if (!player().cards.piles.divin.length || Tutorial.refuses('divine', true)) return;
    if (Cards3D.busy()) Cards3D.cancel(); cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null; MFUI.group = null; MFUI.buildMenu = false;
    open = true; Sound.select(); T.dirty();
  }

  /* Pointer on the cards of the pile: a drag lays the card where it is let go, a press alone leaves it to the click. */
  function init(tools) {
    T = tools; const root = T.root();
    root.addEventListener('pointerdown', (e) => { skip = false; const el = e.button === 0 && e.target.closest('.mfh-choice .mfd-card'); press = el ? { uid: +el.dataset.uid, x: e.clientX, y: e.clientY, drag: false } : null; });
    window.addEventListener('pointermove', (e) => {
      if (press && !press.drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG) {
        const card = cardOf(press.uid); if (!card || divineBlocked(player(), card) || Tutorial.refuses('lay', card.ref)) { press = null; return; }
        press.drag = true; hold(press.uid, e);
      }
      follow(e);
    });
    window.addEventListener('pointerup', (e) => {
      const was = press; press = null; if (!was || !was.drag) return;
      skip = true; const at = document.elementFromPoint(e.clientX, e.clientY), slot = at && at.closest('[data-slot]');
      if (slot) lay(was.uid, +slot.dataset.slot); else drop();
    });
    window.addEventListener('pointercancel', () => { if (press && press.drag) drop(); press = null; });
  }
  /* A click of the HUD: true when the divine draw used it. */
  function click(e) {
    if (skip) { skip = false; return true; }   // the end of a drag
    const slot = held && e.target.closest('[data-slot]'); if (!slot) return false;
    lay(held, +slot.dataset.slot); return true;
  }
  /* Every frame of a match. */
  function sync(p) {
    if (known !== world) { known = world; had = 0; if (open || held) shut(); }
    if (!on(p)) { if (open) shut(); return; }
    const n = divineDraws(p);
    if (n > had && !Tutorial.active() && !MFUI.watch) { toast(tr('La pioche divine s’ouvre : choisissez un pouvoir')); Sound.quest('open'); }
    had = n;
    if (open && (MFUI.selected || MFUI.placing || MFUI.divineMode !== null || MFUI.abilityMode || Cards3D.busy() || !p.cards.piles.divin.length)) shut();
    if (held && (!cardOf(held) || divineBlocked(p, cardOf(held)))) drop();
  }
  return {
    init, sync, click, toggle, take, fan, on, size, pileHtml, pileLive,
    isOpen: () => open, holding: () => held,
    fits: () => (held ? divineSlots(player(), cardOf(held)) : null),
    back: () => { if (held) { drop(); return true; } if (open) { shut(); return true; } return false; },
  };
})();
