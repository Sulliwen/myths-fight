/* =====================================================================
 * Myths Fight 3D — hud-ui.js
 * The HUD of a match, as real HTML laid over the canvas (3D only). Two looks, the player switches
 * with the button at the top right (MFSettings 'hudStyle'):
 *   'cartes'  : dwellings are a fan of cards, the sheet of the selection hangs at the top ;
 *   'bandeau' : one panel at the bottom, dressed for the pantheon being played.
 * What is tied to the world (life bars, reticles, selection rings, cards of docs/18) stays on the canvas.
 *
 * main3d.js calls init() once, then sync() every frame. Each part has a key: its HTML is rebuilt only when
 * the key changes, and live() refreshes the numbers in place, so a button never disappears under a click.
 * Look & sizes: assets/ui/menus/hud.css — spec: docs/07 « HUD ».
 * ===================================================================== */
const HUD3D = (function () {
  const SCREENS = 'assets/ui/', REFRESH_MS = 60, TIP_MS = 250, HOLD_MS = 450;
  const POWER_AT = { thorfall: 62, thorchain: 78, thor: 58, elus: 38, gleipnir: 38, foudre: 45, orage: 24, tempete: 22, poseidon: 30, re: 45, osiris: 26, crue: 24, vajra: 40, agni: 34, tandava: 26, discorde: 46, sekhmet: 34, vishnou: 22, durga: 36, brahma: 26, brahma2: 26, brahma3: 26, re2: 45, re3: 45, pesee2: 58, pesee3: 24 };   // height (%) of the subject in its painting, when the card shows only a part of it
  const GLYPH = {
    pause: 'M8 5V19M16 5V19', close: 'M6 6L18 18M18 6L6 18', back: 'M10 5L4 11L10 17M4 11H15A5 5 0 0 1 15 21H12',
    swap: 'M4 8H19L15 4M20 16H5L9 20', minus: 'M6 12H18', plus: 'M6 12H18M12 6V18', play: 'M8 5L19 12L8 19Z', skip: 'M4 6L11 12L4 18ZM12 6L19 12L12 18Z',
  };
  const COIN = paintIcon('gold', 'mfh-coin');
  const TO_CARDS = paintIcon('toCards');
  const TO_BANNER = paintIcon('toBanner');
  const HUSHED = paintIcon('voice').replace('</svg>', '<path d="M20 20L108 108" stroke="#2A1822" stroke-width="26" stroke-linecap="round"/><path d="M20 20L108 108" stroke="#FF6A55" stroke-width="13" stroke-linecap="round"/></svg>');

  let root = null, dress = '', lastRefresh = 0, lastSel = null, loreOpen = false, unfolded = false, sidedFor = null;
  let tipOwner = null, tipTimer = 0, holdTimer = 0, held = false;
  const ids = new WeakMap(); let nextId = 0;
  const uid = (e) => { if (!ids.has(e)) ids.set(e, ++nextId); return ids.get(e); };

  /* --- Small tools --- */
  const style = () => (MFSettings.get('hudStyle') === 'bandeau' ? 'bandeau' : 'cartes');
  const { esc, fill } = MFMenu, formats = {};   // one number format per language and precision: too slow to build at each refresh
  const num = (v, d = 0) => { const lang = MFI18N.getLang(), k = lang + d; return (formats[k] || (formats[k] = new Intl.NumberFormat(lang, { maximumFractionDigits: d }))).format(+v); };
  const pct = (k) => Math.max(0, Math.ceil(k * 100)) + (MFI18N.getLang() === 'fr' ? '\u00a0%' : '%');
  const svg = (d, cls) => `<svg${cls ? ` class="${cls}"` : ''} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
  const free = (p) => world.sandbox || spellsDebug(p);          // unlimited gold
  const powerImg = (pw) => `<img src="${powerArt(pw)}" alt="" draggable="false" style="--at:${POWER_AT[pw.id] || 50}%">`;
  const keyboard = matchMedia('(hover: hover)');   // a mouse, so a keyboard: shortcuts are worth showing
  const powerKey = (i) => { const n = keyboard.matches ? cellsOf(player()).indexOf(i) : -1; return n >= 0 && n < 6 ? keyLabel(Keybinds.get('power' + (n + 1))) : ''; };   // the keys follow the places of the altar
  const cost = (v) => `<span class="mfh-cost">${COIN}<span>${v}</span></span>`;
  /* A price that changes with the match: the coin stays, `price` writes the number, or MAX without a coin. */
  const priced = (k) => `<span class="mfh-cost" data-b="${k}">${COIN}<span></span></span>`;
  const price = (el, v) => { put(el, '.is-max', v == null); put(el.lastElementChild, 'text', v == null ? tr('MAX') : num(v)); };
  /* A sign and its figures in place of a sentence, which a screen reader still says. */
  const signed = (icon, figures, sentence) => `<span class="mfh-cost" role="img" aria-label="${esc(sentence)}">${icon}<span>${esc(figures)}</span></span>`;
  const flow = (v) => signed(COIN, '+' + num(v) + ' / ' + CFG.incomeTick + ' s', fill(tr('+{0} or / {1} s'), num(v), CFG.incomeTick));
  const raise = (a, b) => signed(paintIcon('income'), '+' + num(a) + ' → +' + num(b), fill(tr('Revenu : +{0} → +{1} or'), num(a), num(b)));
  const capIcon = (id) => paintIcon(CANVAS_ART[id] || CANVAS_ART.ability);   // ability of a creature: the same picture as above it in the battle (js3d/main3d.js)
  // Writes only what changed. '.x' = class, '--x' = CSS variable, 'text', 'html', otherwise an attribute (null removes it).
  const seen = new WeakMap();
  function put(el, prop, v) {
    if (!el) return;
    let c = seen.get(el); if (!c) seen.set(el, c = {});
    if (c[prop] === v) return; c[prop] = v;
    if (prop === 'text') el.textContent = v;
    else if (prop === 'html') el.innerHTML = v;
    else if (prop[0] === '.') el.classList.toggle(prop.slice(1), !!v);
    else if (prop[0] === '-') el.style.setProperty(prop, v);
    else if (v == null || v === false) el.removeAttribute(prop); else el.setAttribute(prop, v === true ? 'true' : v);
  }

  /* --- Duel: both Sanctuaries, and the front line --- */
  function front() {   // 0 = left Sanctuary, 1 = right Sanctuary
    let l = -1, r = MAP_W + 1;
    for (const u of world.units) { if (u.dead || Fog3D.hides(u)) continue; if (u.side === 'left') l = Math.max(l, u.x); else r = Math.min(r, u.x); }
    const a = world.players.left.sanctuaire.x, b = world.players.right.sanctuaire.x;
    const x = l < 0 && r > MAP_W ? (a + b) / 2 : l < 0 ? r : r > MAP_W ? l : (l + r) / 2;
    return Math.max(0, Math.min(1, (x - a) / (b - a)));
  }
  /* The icon of the player who holds this side, '' for the AI and for whoever has no account (js/faces.js): their Sanctuary is shown instead. */
  const faceOf = (s) => (world.sandbox ? '' : world.war ? WarUI.faceOf(s) : MFUI.watch ? Duel.face(s) : s === MFUI.controlledSide ? MFAccount.face() : world.duel ? Duel.face(0) : '');
  const duel = {
    key: () => world.players.left.faction + world.players.right.faction + (world.war ? world.road : '') + ['left', 'right'].map((s) => faceOf(s).length + faceOf(s).slice(-40)).join(),
    html: () => {
      const side = (s) => {
        const f = world.players[s].faction;
        return `<div class="mfh-camp is-${s}${world.war ? ' is-hue' + WarUI.hueOf(world.war.map.roads[world.road][s === 'left' ? 0 : 1]) : ''}" data-b="${s}"${MFUI.watch ? ` data-act="view" data-id="${s}"` : ''}>${MFFaces.img(faceOf(s)) || `<img src="${artFile(`${SCREENS}sanctuaries/${f}.png`)}" alt="" draggable="false">`}<div><p><b>${esc(FACTIONS[f].nom)}</b><strong data-b="${s}Hp"></strong></p><i class="mfh-bar"><i></i></i><p class="mfh-small"><span data-b="${s}Inc"></span><span data-b="${s}Who"></span></p></div></div>`;
      };
      return side('left') + `<div class="mfh-front"><span>${paintIcon('front')}${esc(tr('Ligne de front'))}</span><i data-b="front"><i></i><i></i></i></div>` + side('right');
    },
    live: (b) => {
      for (const s of ['left', 'right']) {
        const p = world.players[s], hp = p.sanctuaire, lvl = !p.isAI ? '' : world.trial ? Trials3D.godOf(world.trial.def.id) : AI_LEVELS[p.aiLevel] ? AI_LEVELS[p.aiLevel].nom : '';
        put(b[s], '--k', Math.max(0, hp.hp / hp.maxHp).toFixed(3));
        put(b[s + 'Hp'], 'text', pct(hp.hp / hp.maxHp));
        put(b[s + 'Inc'], 'html', world.sandbox ? '' : flow(p.income));
        put(b[s], '.is-seen', !!MFUI.watch && s === MFUI.controlledSide); put(b[s + 'Who'], 'text', world.sandbox || (MFUI.watch && !world.war) ? (s === 'left' ? tr('Joueur 1') : tr('Joueur 2')) : world.war ? WarUI.who(s) + (lvl ? ' · ' + lvl : '') : world.duel ? (s === MFUI.controlledSide ? tr('Vous') : tr('Adversaire')) : lvl);
        put(b[s], 'data-tip', FACTIONS[p.faction].sanctuaire + '\n' + tr('PV') + ' ' + Math.max(0, Math.round(hp.hp)) + ' / ' + hp.maxHp + (lvl && !world.trial ? '\n' + tr('Niveau de l’IA') + ' : ' + lvl : ''));
      }
      put(b.front, '--k', front().toFixed(3));
    },
  };

  const EYE = svg('M2 12C5 6.5 8.4 4 12 4s7 2.5 10 8c-3 5.5-6.4 8-10 8s-7-2.5-10-8zM12 8.7a3.3 3.3 0 1 0 0 6.6a3.3 3.3 0 1 0 0-6.6z', 'is-bold');
  /* --- Corner buttons, after the time of the game --- */
  const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  let paceOpen = false;   // the six speeds, under the button: one click picks any of them
  const pace = (v) => '×' + num(v, 1), paceTip = () => tr('Vitesse de jeu');
  function closePace() { const words = Emotes.close(); if (!paceOpen && !words) return false; paceOpen = false; lastRefresh = 0; return true; }
  const timed = () => !world.trial && !world.tutorial;   // a challenge has its own countdown, the introduction its lessons
  const tools = {
    key: () => (TalksUI.tool() ? 'm' : '') + (Emotes.on() ? 'b' : '') + (Duel.eyes() ? 'e' : '') + (world.duel ? (Duel.pace() ? 'dv' : 'd') : 'x') + (timed() ? 'h' : '') + (LineageUI.trees().length ? 't' : ''),
    html: () => {
      const cards = style() === 'cartes', other = cards ? tr('Bandeau') : tr('Cartes'), talk = TalksUI.tool();
      return `<button type="button" class="mfh-compass" data-act="level" data-b="compass" aria-label="${esc(tr('Redresser la vue'))}" hidden>${COMPASS}</button>`   // first, as the next one: the others do not move when it comes
        + (talk ? `<button type="button" class="mfh-talk" data-act="talks" data-b="talk">${talk.icon}<i data-b="unread"></i></button>` : '') + Emotes.tool()
        + (Duel.eyes() ? `<p class="mfh-time mfh-eyes" data-b="eyesBox">${EYE}<span data-b="eyes"></span></p>` : '')
        + (timed() ? `<p class="mfh-time" role="timer" aria-label="${esc(tr('Temps de partie'))}" data-tip="${esc(tr('Temps de partie') + (world.duel ? '' : '\n' + tr('Il suit la vitesse de jeu et s’arrête en pause.')))}">${paintIcon('time')}<span data-b="time"></span></p>` : '')
        + (LineageUI.trees().length ? `<button type="button" class="mfh-leaf" data-act="tree" data-id="" data-b="tree" aria-label="${esc(tr('Arbres de compétences'))}" data-tip="${esc(tr('Arbres de compétences') + '\n' + tr('Voir vos arbres en entier. Le combat continue.'))}">${LineageUI.tree}</button>` : '')
        + `<button type="button" class="mfh-swap" data-act="style" aria-label="${esc(tr('Changer d’interface') + ' : ' + other)}" data-tip="${esc(tr('Changer d’interface') + '\n' + other)}">${cards ? TO_BANNER : TO_CARDS}</button>`
        + (world.duel && !Duel.pace() ? '' : `<div class="mfh-pace"><button type="button" data-act="speed" data-b="speed" aria-haspopup="true">${paintIcon('pace')}<span data-b="paceNow"></span></button><div role="group" aria-label="${esc(paceTip())}" data-b="paces" hidden>${SPEED_STEPS.map((v, i) => `<button type="button" data-act="pace" data-id="${v}" data-b="pace${i}">${esc(pace(v))}${world.duel ? `<em data-b="votes${i}"></em>` : ''}</button>`).join('')}</div></div>`)
        + `<button type="button" data-act="pause" aria-label="${esc(tr('Pause'))}" data-tip="${esc(tr('Pause') + '  ·  ' + tr('Échap'))}">${svg(GLYPH.pause, 'is-bold')}</button>`;
    },
    live: (b) => { if (b.emotes) { put(b.emotes, 'aria-expanded', String(Emotes.opened())); put(b.emotes, 'data-tip', Emotes.opened() ? null : tr('Émotes') + '\n' + tr('Un mot aux autres joueurs, en un clic')); put(b.emoteList, 'hidden', !Emotes.opened()); } const talk = b.talk && TalksUI.tool(); if (talk) { put(b.unread, 'text', talk.count); put(b.talk, 'aria-label', talk.text); put(b.talk, 'data-tip', talk.text); put(b.talk, 'aria-expanded', String(!!TalksUI.shown())); } if (b.eyes) { const n = Duel.eyes(), t = n > 1 ? fill(tr('{0} personnes regardent cette partie'), n) : tr('1 personne regarde cette partie'); put(b.eyes, 'text', String(n)); put(b.eyesBox, 'data-tip', t); put(b.eyesBox, 'aria-label', t); } if (b.time) { const n = knellPhase(world); put(b.time, 'text', clock(world.t)); put(b.time.parentNode, '.is-knell', n > 0); } if (b.speed) livePace(b); if (b.tree) put(b.tree, 'aria-pressed', String(LineageUI.reading())); },
  };
  function livePace(b) {
    const net = world.duel ? Duel.pace() : null, now = net ? net.now : MFSettings.get('gameSpeed') || 1, paceTip = () => tr('Vitesse de jeu') + (net && net.need > 1 ? '\n' + fill(tr('Elle change quand {0} joueurs demandent la même'), net.need) : ''); put(b.paceNow, 'text', pace(now)); put(b.speed, 'aria-label', tr('Vitesse de jeu') + ' : ' + pace(now)); put(b.speed, '.is-asked', !!net && SPEED_STEPS.some((v) => net.count(v))); put(b.speed, 'aria-expanded', String(paceOpen)); put(b.speed, 'data-tip', paceOpen ? null : paceTip());
    put(b.paces, 'hidden', !paceOpen); SPEED_STEPS.forEach((v, i) => { put(b['pace' + i], 'aria-pressed', String(v === now)); if (net) { const c = net.count(v); put(b['votes' + i], 'text', c ? c + '/' + net.need : ''); put(b['pace' + i], '.is-mine', net.mine === v); } });
  }
  /* A compass, only while the view is turned or tilted: its needle points to the far side of the road, and a click straightens the view (docs/07). */
  const COMPASS = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10.6"/><g><path class="is-far" d="M12 3.6L15.4 12H8.6Z"/><path class="is-near" d="M12 20.4L8.6 12H15.4Z"/></g></svg>';
  function liveCompass(el) {
    if (!el) return; const off = War3D.tilted(); put(el, 'hidden', !off); if (!off) { if (tipOwner === el) hideTip(); return; }
    put(el, '--turn', camYaw.toFixed(3) + 'rad'); put(el, 'data-tip', tr('Redresser la vue') + (keyboard.matches && Keybinds.get('levelView') ? '  ·  ' + keyLabel(Keybinds.get('levelView')) + '\n' + tr('Ou un clic de la molette, sans glisser') : ''));
  }
  const canDebug = () => MFAccount.tests() && !world.duel && !player().lesson;   // testers and administrators (docs/21) ; no effect in the introduction nor against a god (spellsDebug, js/sim.js)
  const debugOn = () => canDebug() && !!MFSettings.get('debugTools');   // shows MAX, and « Sortir maintenant » in the sheet of a dwelling
  const viewed = () => fill(tr('Joueur {0}'), (world.war ? War3D.seat() : MFUI.controlledSide === 'left' ? 0 : 1) + 1);   // the player whose hand a watcher sees
  const aside = {   // sandbox side, Debug, MAX ; for a watcher, the player shown
    key: () => (world.tryout ? 't' : '') + (MFUI.watch ? 'w' : '') + (world.sandbox ? 's' : '') + (canDebug() ? 'd' : '') + (debugOn() ? 'm' : ''),
    html: () => (world.tryout ? `<button type="button" class="mfh-bench" data-act="bench" aria-label="${esc(tr('Revenir au Rééquilibrage'))}" data-tip="${esc(tr('Revenir au Rééquilibrage') + '\n' + tr('La partie s’arrête et vous attend.'))}"><img src="assets/ui/cards/pouvoir-pesee.jpg" alt="" draggable="false"><span>${esc(tr('Rééquilibrage'))}</span></button>` : '')
      + (MFUI.watch ? `<button type="button" data-act="view" data-id="" data-b="side" data-tip="${esc(tr('Voir un autre joueur') + '  ·  ' + keyLabel(Keybinds.get('sandboxSide')) + '\n' + tr('Sa main, son or et ses ordres'))}">${EYE}<span data-b="who"></span></button>` : world.sandbox ? `<button type="button" data-act="side" data-b="side" data-tip="${esc(tr('Changer de camp') + '  ·  ' + keyLabel(Keybinds.get('sandboxSide')))}">${svg(GLYPH.swap)}<span data-b="who"></span></button>` : '')
      + (canDebug() ? `<button type="button" data-act="debug" aria-pressed="${debugOn()}" data-tip="${esc(tr('Debug') + '\n' + tr('Montre les outils d’essai : MAX, et sortir une créature tout de suite'))}">${esc(tr('Debug'))}</button>` : '')
      + (debugOn() ? `<button type="button" data-act="max" data-b="max" data-tip="${esc(tr('MAX : or illimité, pouvoirs divins au maximum') + '\n' + tr('La partie ne comptera pas'))}">MAX</button>` : ''),
    live: (b) => { put(b.who, 'text', viewed()); put(b.max, 'aria-pressed', String(!!MFSettings.get('debugSpells'))); },
  };

  /* --- Treasure --- */
  /* The income: two branches of laurel around the coin, turning gold leaf by leaf from the foot to the top. Coin and branches share one centre, whatever the size. */
  const LEAF = 'M0 0C3.4 -5.4 10.5 -5.8 17 -.6C10.8 4.8 3.6 4.6 0 0Z';
  const branch = (draw) => [-1, 1].map((s) => `<g transform="scale(${s} 1)">${draw}</g>`).join(''), STEM = '<path class="is-stem" d="M4 36.8A37 37 0 0 0 14.5 -34"/>';
  const leaves = branch(Array.from({ length: 10 }, (_, i) => { const a = 12 + i * 15, r = a * Math.PI / 180; return `<path style="--i:${i}" d="${LEAF}" transform="translate(${(36.5 * Math.sin(r)).toFixed(1)} ${(36.5 * Math.cos(r)).toFixed(1)}) rotate(${(i % 2 ? -26 : 27) - a})"/>`; }).join(''));
  const WREATH = `<svg class="mfh-wreath" aria-hidden="true" viewBox="-50 -50 100 100"><defs><linearGradient id="mfh-leaf" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFF3BF"/><stop offset=".5" stop-color="#F2BE3E"/><stop offset="1" stop-color="#A86C14"/></linearGradient></defs><g class="is-off">${branch(STEM)}${leaves}</g><g class="is-lit">${leaves}</g><image href="${paintSrc('gold')}" x="-29.1" y="-29.5" width="60" height="60"/></svg>`;
  const gold = {
    key: () => 'x',
    html: () => `<p class="mfh-sum" tabindex="-1" data-b="purse"><i class="mfh-ring" data-b="bar">${WREATH}</i><span><strong data-b="sum"></strong><small data-b="next"></small></span></p>`,
    live: (b) => {
      const p = player(), inf = free(p);
      put(b.sum, 'text', inf ? '∞' : num(Math.floor(p.gold)));
      put(b.bar, '--k', (1 - Math.max(0, p.incomeTimer) / CFG.incomeTick).toFixed(3));
      put(b.next, 'text', inf ? '' : '+' + num(p.income) + '  ·  ' + Math.max(1, Math.ceil(p.incomeTimer)) + ' s');
      put(b.purse, 'data-tip', tr('Or') + (inf ? '' : '\n' + fill(tr('Le laurier se dore feuille par feuille : complet, il verse {0} or.'), num(p.income)) + '\n' + tr('Chaque demeure ajoute à ce revenu.')));
    },
  };

  /* --- Building: dwellings by rank, then one slot (or one card) per building --- */
  const RANKS = [7, 6, 5, 4, 3, 2, 1];
  const homes = {
    key: () => (player().cards ? '' : RANKS.map((r) => demeuresAtRank(world, player(), r)).join()),
    html: () => RANKS.map((r) => {
      const n = demeuresAtRank(world, player(), r);   // as many boxes as the row can hold, the tip gives the number
      return `<p class="is-r${r}">${Array.from({ length: clamp(n, 1, 7) }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</p>`;
    }).join(''),
    live: () => put(parts.homes.box, 'data-tip', tr('Demeures par rang') + '\n' + RANKS.map((r) => rankLabel(r) + ' : ' + demeuresAtRank(world, player(), r)).join('\n')),
  };
  function buildTip(def) {
    const why = buildBlocked(world, player(), def.id), out = [def.nom];
    if (why) out.push(tr(why.why));
    if (def.type === 'recruit') out.push(fill(tr('{0}, toutes les {1} s'), CREATURES[def.creatureId].nom.mortel, num(def.interval, 1)) + '  ·  ' + roleName(def.recruitRole || def.role), fill(tr('Rapporte {0} or par versement'), def.income));
    else out.push(tr('Tour de défense') + '  ·  ' + tr('Peut se poser sur la route'));
    return out.concat('', def.lore || '').join('\n');
  }
  const slots = {
    key: () => (player().cards ? '' : player().faction + '|' + style()),
    html: () => {
      const order = FACTIONS[player().faction].buildOrder;
      return order.map((id, i) => {
        const def = BUILDING_DEFS[id], d = i - (order.length - 1) / 2, look = CardFace.cssOf({ kind: def.type === 'tower' ? 'tour' : 'lignee', ref: id });
        // as a card, the creature it gives ; in the panel, the building
        const pic = style() === 'cartes' ? CardFace.portrait(id, 1) : artFile(`${SCREENS}build-icons/${id}.png`);
        const note = def.type === 'recruit' ? CREATURES[def.creatureId].nom.mortel + ', ' + num(def.interval, 1) + ' s' : tr('Tour de défense');
        return `<button type="button" class="mfh-slot ${look}" data-act="build" data-id="${id}" data-b="${id}" style="--d:${d};--dd:${d * d};--step:${order.length > 7 ? 112 : 126}" aria-label="${esc(def.nom + ', ' + priceOf(id) + ' ' + tr('or') + ', ' + (i + 1))}"><span class="mfh-price">${COIN}<b>${priceOf(id)}</b></span><kbd>${i + 1}</kbd><img src="${pic}" alt="" draggable="false"><b class="mfh-name">${esc(def.nom)}</b><small>${esc(note)}</small></button>`;
      }).join('');
    },
    live: (b) => {
      for (const id of FACTIONS[player().faction].buildOrder) {
        put(b[id], 'aria-disabled', buildBlocked(world, player(), id) ? 'true' : null);
        put(b[id], '.is-on', MFUI.placing === id || (!!Cards3D.state() && !!Cards3D.state().fan && Cards3D.state().fan.ref === id)); put(b[id], 'data-tip', buildTip(BUILDING_DEFS[id]));
      }
    },
  };

  /* --- Favour and divine powers: the altar --- */
  const powersOf = (p) => FACTIONS[p.faction].powers;
  /* What each place holds, a power or -1. With the cards of docs/18: the six slots of the divine draw. Without: every power the player may have. */
  const cellsOf = (p) => (DivineUI.on(p) ? p.cards.divine.slots.map((s) => (s ? s.cards[s.cards.length - 1].ref : -1)) : powersOf(p).map((_, i) => i).filter((i) => !powerBarred(p, i)));
  const heldPowers = (p) => cellsOf(p).filter((i) => i >= 0 && powerUnlocked(p, i));
  function powerDrain(p, i) { return Math.round(toggleDrain(p, i)); }
  /* What a power does at a given level, one line per effect: its tip, and the ladder on the sheet of the Sanctuary. */
  const whole = (k) => Math.round(k * 100);
  function osirisText(lvl) {
    const out = [fill(tr('Bâtiments et Sanctuaire : −{0} % de dégâts'), whole(osirisStoneAt(lvl)))];
    if (osirisAlliesAt(lvl)) out.push(fill(tr('Créatures alliées : −{0} % de dégâts'), whole(osirisAlliesAt(lvl))));
    if (lvl >= CFG.osiris.fire.lvl) out.push(fill(tr('Feu de Rê : {0} dégâts par seconde aux ennemis au contact de vos créatures'), CFG.osiris.fire.dps));
    out.push(fill(tr('Chaque coup reçu sous le bouclier coûte {0} Faveur.'), num(CFG.osiris.toll, 1)));
    return out;
  }
  function waveText(lvl) {
    const r = waveReach(lvl); return [r < 1 ? fill(tr('Elle parcourt {0} % de la route'), whole(r)) : fill(tr('Elle parcourt toute la route et inflige {0} dégâts au Sanctuaire ennemi'), CFG.tsunami.sancDmg)];
  }
  const LEVEL_SAYS = {
    tsunami: waveText, osiris_ward: osirisText,
    foudre: (l) => (l >= 3 ? [tr('Coup critique : dégâts doublés, zone plus large')] : []),
    ra_burn: (l) => [fill(tr('Portée : {0}'), CFG.raProtection.baseRange + (l - 1) * CFG.raProtection.rangePerLvl)].concat(l >= CFG.raProtection.manualReqLvl ? [tr('Visée à la main possible')] : []),
    elus: (l) => [fill(tr('Recueille jusqu’à {0} morts'), atLevel(CFG.elus.cap, l))],
    gleipnir: (l) => [fill(tr('Lie jusqu’à {0} ennemis ; chacun ressent {1} % des coups portés aux autres'), atLevel(CFG.gleipnir.max, l), whole(atLevel(CFG.gleipnir.share, l)))],
    pesee: (l) => [fill(tr('Une pesée toutes les {0} s'), num(atLevel(CFG.pesee.every, l), 1))],
    pesee_each: (l) => [fill(tr('Dévore chaque ennemi qui a infligé {0} fois sa propre vie'), num(atLevel(CFG.pesee_each.lives, l), 2))],
    pesee_line: (l) => [fill(tr('Une proie toutes les {0} s'), atLevel(CFG.pesee_line.every, l))],
    crue: (l) => [fill(tr('Soigne {0} % de la vie par seconde'), whole(atLevel(CFG.crue.heal, l)))],
    discorde: (l) => [fill(tr('La discorde dure {0} s'), num(atLevel(CFG.discorde.last, l), 1))],
    sekhmet: (l) => [fill(tr('Tuer rend {0} % de la vie'), whole(atLevel(CFG.sekhmet.drink, l)))],
    vishnou: (l) => [fill(tr('Les empreintes restent {0} s'), atLevel(CFG.vishnou.last, l))],
    durga: (l) => [fill(tr('Jusqu’à {0} alliées se fondent en elle pendant {1} s'), atLevel(CFG.durga.allies, l), atLevel(CFG.durga.last, l))],
    brahma: (l) => [fill(tr('Son vœu dure {0} s'), atLevel(CFG.brahma.last, l))],
    brahma_field: (l) => [fill(tr('La grâce dure {0} s'), atLevel(CFG.brahma_field.last, l))],
    brahma_rod: (l) => [fill(tr('Renvoie {0} % des dégâts pendant {1} s'), whole(atLevel(CFG.brahma_rod.back, l)), CFG.brahma_rod.last)],
    ra_perch: (l) => [fill(tr('Portée : {0}'), CFG.raProtection.baseRange + (l - 1) * CFG.raProtection.rangePerLvl)],
    ra_zenith: (l) => [fill(tr('Brûle {0} s au plus'), atLevel(CFG.ra_zenith.last, l))],
  };
  const strikeAt = (pw, l) => Math.round(pw.dmg * (1 + ((pw.up && pw.up.dmgStep) || 0) * (l - 1)));
  const strikeText = (pw, l) => (pw.dmg ? [fill(pw.behavior === 'agni' || isRa(pw) || pw.behavior === 'ra_zenith' ? tr('{0} dégâts par seconde') : tr('{0} dégâts'), strikeAt(pw, l))] : []);
  function levelText(pw, l) { return strikeText(pw, l).concat(LEVEL_SAYS[pw.behavior] ? LEVEL_SAYS[pw.behavior](l) : []); }
  function ladderText(pw, now) {   // the three levels, the present one marked (now: 0 = none)
    return Array.from({ length: CFG.powerUp.maxLvl }, (_, k) => (!now ? '' : k + 1 === now ? '● ' : k + 1 < now ? '✓ ' : '○ ') + fill(tr('Niveau {0}'), k + 1) + ' : ' + levelText(pw, k + 1).join('. ')).join('\n');
  }
  function powerTip(p, i, plain) {   // plain: without how to use it, for the 3D gallery and the cards of the divine draw
    const pw = powersOf(p)[i], lvl = divinePowerLvl(p, i), key = powerKey(i), out = [divineName(p, i) + (plain ? '' : ' (' + tr('niv') + ' ' + lvl + '/' + CFG.powerUp.maxLvl + ')')], toggle = pw.mode === 'toggle';
    const dmg = divineDmgVal(p, i), favour = divineCost(p, i), wait = ' ' + divineCooldownVal(p, i).toFixed(0) + ' s';
    const does = LEVEL_SAYS[pw.behavior] ? LEVEL_SAYS[pw.behavior](lvl) : [];
    if (pw.desc) out.push(pw.desc);
    if (pw.behavior === 'mjolnir') {
      const M = CFG.mjolnir;
      out.push(dmg + ' ' + tr('contondant') + ' + ' + Math.round(dmg * M.arcFrac) + ' ' + tr('magique') + '  ·  ' + tr('recharge') + wait,
        tr('Coût') + ' : ' + favour + ' ' + tr('à') + ' ' + (favour + M.farCost) + ' ' + tr('Faveur'),
        tr('Étirez la souris à l’opposé de la cible, puis relâchez'), tr('Un second clic le rappelle. Il frappe à l’aller et au retour.'),
        tr('Planté, il foudroie autour de lui') + ' : ' + Math.max(1, Math.round(dmg * CFG.thorchain.sparkFrac)) + ' ' + tr('magique') + ' ' + tr('toutes les 0,2 à 1 s'),
        fill(tr('Cette foudre saute d’ennemi en ennemi, jusqu’à {0} fois'), CFG.thorchain.jumps));
    } else out.push(...strikeText(pw, lvl), ...does, toggle ? tr('Drain') + ' : ' + powerDrain(p, i) + ' ' + tr('Faveur') + '/s' + (pw.cooldown ? '  ·  ' + tr('Recharge') + wait : '') : tr('Recharge') + wait + '  ·  ' + tr('Coût') + ' : ' + favour + ' ' + tr('Faveur'));
    if (isScales(pw)) out.push(pw.targeted ? tr('Tant qu’aucun ennemi n’est dans la zone, elle ne coûte rien.') : tr('Tant que personne ne se bat, elle ne coûte rien.'), fill(tr('Chaque sortie d’Ammit coûte {0} Faveur de plus.'), num(sortieCost(p, i), 0)));
    if (pw.behavior === 'pesee_line' && !plain) { const L = lineageOf(guiltyLine(world, p.side)); if (L) out.push(tr('Lignée coupable') + ' : ' + tr(L.lignee)); }
    if (pw.behavior === 'ra_zenith') out.push(fill(tr('Dévore {0} Faveur par seconde'), num(sunDrain(p, i), 0)));
    if (pw.rise) out.push(fill(tr('Son coût monte de {0} Faveur chaque seconde.'), num(pw.rise * thrift(p, i), 2)));
    if (plain) return out.join('\n');
    if (!powerUnlocked(p, i)) out.push(tr('Verrouillé') + ' : ' + fill(tr('{0} or'), pw.unlock));
    else {
      if (isRa(pw)) out.push(tr('Draine la Faveur seulement en tirant'));
      if (toggle) out.push(p.toggles[i] ? tr('Actif — cliquer pour éteindre') : tr('Cliquer pour activer'));
      if (key) out.push(tr('Touche') + ' ' + key);
    }
    return out.join('\n');
  }
  const pips = (n, label) => `<small class="mfh-pips" role="img" aria-label="${esc(label + ' : ' + n)}">${[1, 2, 3].map((k) => `<i${k <= n ? ' class="is-on"' : ''}></i>`).join('')}</small>`;
  const manualRa = (p, i) => i >= 0 && isRa(powersOf(p)[i]) && powerUnlocked(p, i) && raManualUnlocked(p);
  const perchable = (p, i) => i >= 0 && powersOf(p)[i].behavior === 'ra_perch' && powerUnlocked(p, i);
  const sunUp = (p, i) => { const o = i >= 0 && powersOf(p)[i].behavior === 'ra_zenith' && activePower(world, p.side, 'ra_zenith', p.seat); return !!o && o.phase !== 'back'; };
  function cellHtml(p, i, n) {
    if (i < 0) return `<div class="mfh-niche"><button type="button" class="mfh-power is-empty" data-act="divine" data-slot="${n}" data-b="e${n}" aria-label="${esc(tr('Emplacement libre'))}"></button></div>`;
    const pw = powersOf(p)[i], open = powerUnlocked(p, i), rank = powerRank(pw), ranked = wonderRanks(p.faction, wonderOf(p.faction, i)).length > 1;
    return `<div class="mfh-niche${DivineUI.on(p) ? ' is-stack' + rank : ''}"><button type="button" class="mfh-power${open ? '' : ' is-locked'}" data-act="power" data-id="${i}" data-slot="${n}" data-b="p${i}" data-art="${powerArt(pw)}" style="--at:${POWER_AT[pw.id] || 50}%">${powerImg(pw)}<i class="mfh-wait"></i><b data-b="n${i}"></b><kbd data-b="k${i}"></kbd>${ranked ? `<u class="mfh-rk">${CardFace.NUMERALS[rank]}</u>` : ''}${open ? pips(divinePowerLvl(p, i), tr('niv')) : ''}<em data-b="w${i}"></em><span class="mfh-name" data-b="m${i}">${esc(divineName(p, i))}</span></button>`
      + (manualRa(p, i) ? `<button type="button" class="mfh-raaim" data-act="raaim" data-b="aim">${paintIcon('aim')}</button>` : '')
      + (perchable(p, i) ? `<button type="button" class="mfh-raaim is-perch" data-act="perch" data-b="perch">${paintIcon('tower')}</button>` : '') + (sunUp(p, i) ? `<button type="button" class="mfh-raaim" data-act="sunset" data-tip="${esc(tr('Rappeler le pyramidion') + '\n' + tr('Il s’éteint et garde la Faveur qui reste'))}" aria-label="${esc(tr('Rappeler le pyramidion'))}">${paintIcon('home')}</button>` : '') + '</div>';
  }
  const faith = {
    key: () => {   // a power not won yet is not shown ; without any, no Favour either
      const p = player(), cells = cellsOf(p); if (DivineUI.on(p) ? !DivineUI.size(p) : !cells.length) return '';
      return p.faction + DivineUI.on(p) + cells.map((i) => i + (i < 0 ? '' : ':' + divinePowerLvl(p, i) + powerUnlocked(p, i) + manualRa(p, i) + sunUp(p, i))).join();
    },
    html: () => {
      const p = player(), cells = cellsOf(p), slots = DivineUI.on(p);
      return `<div class="mfh-altar">${slots ? DivineUI.pileHtml(p) : ''}<div class="mfh-powers${slots && cells.length === 5 ? ' is-five' : ''}" style="--cols:${slots || cells.length > 4 ? 3 : cells.length === 4 ? 2 : cells.length}">${cells.map((i, n) => cellHtml(p, i, n)).join('')}</div></div>`
        + `<div class="mfh-favor"><p><span>${paintIcon('favor')}${esc(tr('Faveur'))} <b data-b="fav"></b></span><span data-b="regen"></span></p><i class="mfh-bar" data-b="bar"><i></i><u></u></i></div>`;
    },
    live: (b) => {
      const p = player(), max = faveurMax(p), cells = cellsOf(p), fits = DivineUI.fits(), costs = heldPowers(p).filter((i) => powersOf(p)[i].mode !== 'toggle').map((i) => divineCost(p, i)), first = costs.length ? Math.min(...costs) : 0;
      put(b.fav, 'text', num(Math.floor(p.faveur)) + ' / ' + num(max));
      put(b.regen, 'text', fill(tr('+{0} par s'), num(faveurRegenVal(p), 1)));
      put(b.bar, '--k', Math.min(1, p.faveur / max).toFixed(3));
      put(b.bar, '--tick', first > 0 && first < max ? (first / max).toFixed(3) : '-99');   // the cheapest power
      if (DivineUI.on(p)) DivineUI.pileLive(b, p);
      cells.forEach((i, n) => {
        const cell = b['p' + i] || b['e' + n]; if (!cell) return;
        put(cell, '.is-target', !!fits && fits.indexOf(n) >= 0); put(cell, '.is-aside', !!fits && fits.indexOf(n) < 0);
        if (i < 0) { put(cell, 'data-tip', tr('Emplacement libre') + '\n' + tr('Une carte de la pioche divine se pose ici')); return; }
        const pw = powersOf(p)[i], el = cell, open = powerUnlocked(p, i), toggle = pw.mode === 'toggle', on = toggle && !!p.toggles[i], armed = MFUI.divineMode === i, cd = p.powerCd[i], key = powerKey(i);
        const next = secondStep(world, p, i);   // running: the button plays its second step
        const ready = next ? !next.busy : open && (on || (p.faveur >= divineCost(p, i) && cd <= 0));
        put(el, '.is-ready', ready && !toggle); put(el, '.is-poor', open && !toggle && !next && cd <= 0 && !ready); put(el, '.is-wait', open && cd > 0 && !next && !armed); put(el, '.is-on', on || armed); put(el, 'aria-disabled', open && !ready && !armed ? 'true' : null);
        if (toggle) put(el, 'aria-pressed', String(on));
        put(el, '--k', open && cd > 0 ? Math.min(1, cd / divineCooldownVal(p, i)).toFixed(3) : '0');
        const free = on && isScales(pw) && scalesIdle(world, p);   // a trap that waits
        const price = free ? '0/s' : toggle ? powerDrain(p, i) + '/s' : '' + divineCost(p, i);
        const mid = !open ? fill(tr('{0} or'), pw.unlock) : next ? (next.busy || sunUp(p, i) ? next.note || '…' : b['m' + i].offsetParent ? tr('gratuit') : tr(next.label)) : armed ? tr('Annuler') : cd > 0 ? '' + Math.ceil(cd) : '';   // across the card
        const what = mid ? mid + (cd > 0 && open && !next && !armed ? ' s' : '') : price + ' ' + tr('Faveur') + (toggle ? ', ' + (on ? tr('Actif') : tr('Inactif')) : '');
        put(b['n' + i], 'text', mid ? '' : (on && !free ? '−' : '') + price); put(b['w' + i], open ? 'text' : 'html', open ? mid : cost(num(pw.unlock))); put(b['k' + i], 'text', open && key ? key : '');
        put(el, 'data-tip', armed ? null : powerTip(p, i));
        const label = next && next.label ? tr(next.label) : divineName(p, i);
        put(b['m' + i], 'text', label); put(el, 'aria-label', label + ', ' + what);
      });
      if (b.perch) { const on = !!MFUI.perching; put(b.perch, 'aria-pressed', String(on)); put(b.perch, '.is-on', on); put(b.perch, 'aria-label', tr('Déplacer le pyramidion')); put(b.perch, 'data-tip', tr('Déplacer le pyramidion') + '\n' + tr('Cliquez ensuite sur une de vos tours, ou sur la pyramide pour qu’il rentre')); }
      if (b.aim) { put(b.aim, 'aria-pressed', String(!!p.raManual)); put(b.aim, '.is-on', !!p.raManual); put(b.aim, 'aria-label', tr('Contrôle manuel')); put(b.aim, 'data-tip', tr('Contrôle manuel') + '  ·  ' + keyLabel(Keybinds.get('raAim')) + '\n' + (p.raManual ? tr('Actif — cliquer pour repasser en auto') : tr('Cliquer pour viser manuellement'))); }
    },
  };

  /* --- Sheet of the selection --- */
  const shown = () => selectionOf(MFUI);
  function kindOf() {
    const list = shown(); if (!list.length) return '';
    if (list.length > 1) return 'group';
    const e = list[0], mine = isMine(e);
    if (e.kind === 'sanctuaire') return mine ? 'temple' : 'look';
    if (e.type === 'recruit') return mine ? 'home' : 'look';
    if (e.type === 'tower') return mine ? 'tower' : 'towerlook';
    return 'unit';
  }
  const hpText = (e) => { const pool = e.creatureId && !e.type && typeof platoonPool === 'function' ? platoonPool(e) : null; return pool ? num(pool.hp) + ' / ' + num(pool.maxHp) + tr(' (peloton)') : num(Math.max(0, Math.round(e.hp))) + ' / ' + num(e.maxHp); };
  const arms = (e) => (e.haste > 0 && armedBy(world, e)) || null;   // the weapons of Durga
  const statsOf = (e) => (e.type === 'recruit' ? recruitStats(world, e) : { hp: e.maxHp, dmg: e.dmg * (arms(e) ? arms(e).might : 1), atkSpeed: arms(e) ? paceOf(e) : e.atkSpeed, range: arms(e) && arms(e).bow ? arms(e).bow.range : e.range, speed: e.speed, vision: e.vision });
  const statKeys = (e) => (e.type === 'tower' ? CFG.tower.stats : CFG.statUpgrade.stats);
  const statValue = (k, v) => (k === 'hp' ? num(Math.round(v)) : num(v, k === 'atkSpeed' ? 2 : v < 10 ? 1 : 0));
  const statName = (k) => ({ hp: tr('Points de vie'), dmg: tr('Dégâts'), atkSpeed: tr('Cadence'), range: tr('Portée'), speed: tr('Vitesse'), vision: tr('Vision') })[k];   // read at each call: the language can change
  // When the next creature comes out (docs/07 « Jauge de naissance »). Own dwellings only: the enemy's timing is not shown.
  /* The boon or the bane on a dwelling, or its rest after a bane: [name and time left, what it does], or null (docs/18). */
  const swayNote = (e) => (e.sway ? [fill(tr('{0} : encore {1} s'), INFLUENCES[e.sway.ref].nom, Math.ceil(e.sway.left)), influenceText(e.sway.ref, e.sway.lv)[1]] : e.ward > 0 ? [fill(tr('Protégée : encore {0} s'), Math.ceil(e.ward)), tr('Elle sort d’un Fléau : aucun autre ne peut la frapper pour l’instant.')] : null);
  const SWAY = '<p class="mfh-note" data-b="sway" hidden></p>';
  const birthBar = () => `<div class="mfh-birth" data-b="birth">${paintIcon('birth')}<p><b data-b="birthIn"></b><span data-b="birthEvery"></span></p><i></i></div>`;
  const ownerOfAlly = (e) => (world.war && e.type && e.side === player().side && !MFUI.watch ? esc(WarUI.campName(e.seat)) : null);   // allies build on the same road: whose is it?
  const picture = (e) => (e.kind === 'sanctuaire' ? artFile(`${SCREENS}sanctuaries/${e.faction}.png`) : '');   // a building shows its card
  function heading(title, lines, pic) {
    return `<header>${pic ? `<img src="${pic}" alt="" draggable="false">` : ''}<div><h2>${esc(title)}</h2>${lines.map((l, i) => (l == null ? '' : `<p${i ? ' class="mfh-small"' : ''}>${l}</p>`)).join('')}</div></header>`;
  }
  const loreText = (e) => { const i = getInfo(e); return (i.competences && i.competences.length && e.kind !== 'sanctuaire' ? i.competences.map((c) => tr(c)).join('  ·  ') + '\n' : '') + (i.lore || ''); };
  const loreBtn = () => `<button type="button" class="mfh-icon" data-act="lore" data-b="book" aria-expanded="${loreOpen}" data-tip="${esc(tr('Son histoire'))}" aria-label="${esc(tr('Son histoire'))}">${paintIcon('book')}</button>`;
  const FOLDS = ['home', 'tower', 'towerlook', 'look', 'unit'];   // on a phone, these sheets open as a thin strip (hud.css, .is-folded)
  const foldBtn = () => `<button type="button" class="mfh-icon mfh-fold" data-act="fold" data-b="fold" aria-expanded="${unfolded}" aria-label="${esc(tr('Voir toute la fiche'))}">${svg('M5 9L12 16L19 9', 'is-bold')}</button>`;
  const corner = (book, folds, hush) => `<div class="mfh-corner">${folds ? foldBtn() : ''}${hush || ''}${Harmony3D.button(MFUI.selected) && shown().length === 1 ? `<button type="button" class="mfh-icon" data-act="fragment" data-b="frag">${paintIcon('harmony')}</button>` : ''}${book ? loreBtn() : ''}<button type="button" class="mfh-icon" data-act="close" aria-label="${esc(tr('Fermer'))}" data-tip="${esc(tr('Fermer') + '  ·  ' + tr('Échap'))}">${svg(GLYPH.close)}</button></div>`;
  const buys = (k) => (k === 'home' || k === 'tower') && !player().statMax;   // with cards, the levels come from the points of the deck (docs/17)
  const forges = (e, k) => isMine(e) && forgeOpen(world) && !!player().statMax && !!forgeOffer(world, player(), e, k);   // the forge of the gods (docs/02)
  const levels = (e, k) => { const p = ownerOf(world, e); return p.statMax ? deckPoints(p, e, k) + (isMine(e) || MFUI.watch ? forgeLevel(e, k) : 0) : e.statUp[k] || 0; };   // with cards: the points of the deck, without the levels everyone has
  const plus = (e, k) => Math.round(CFG.statUpgrade.step * 100 * levels(e, k));
  const statCells = (e, buy) => `<div class="mfh-stats">${statKeys(e).map((k) => (buy || forges(e, k) ? `<button type="button" data-act="stat" data-id="${k}" data-b="s${k}">${statIcon(k)}<b data-b="v${k}"></b>${cost(`<span data-b="c${k}"></span>`)}</button>`
    : `<span tabindex="-1" data-b="s${k}">${statIcon(k)}<b data-b="v${k}"></b>${e.type && e.statUp && levels(e, k) ? `<small class="mfh-plus">+${plus(e, k)}\u00a0%</small>` : ''}</span>`)).join('')}</div>`;
  // Type of attack and of armour: the icon tells which, the word stays beside it.
  const typesOf = (e) => [[ATK_LABELS[e.attack], attackAdj(e.attack)], [ARM_LABELS[e.armor], armorAdj(e.armor)]].map(([name, a]) => (name ? `<span class="mfh-type" tabindex="-1" data-tip="${esc(a.tooltip)}">${statIcon(a.icon)}${esc(name)}</span>` : '')).join('');
  // With cards, a building is raised by the card laid on it (docs/18): the sheet only tells which one.
  const evolveBtn = () => (player().cards ? `<p class="mfh-need" data-b="need"><b>${paintIcon('evolve')}<span data-b="needTitle"></span></b><small data-b="needGold"></small><small data-b="needCard"></small></p>` : `<button type="button" class="mfh-evolve" data-act="evolve" data-b="evolve"><b>${paintIcon('evolve')}<span data-b="evTitle"></span></b><small data-b="evCost"></small></button>`);
  // Artefacts of a lineage, on its dwellings and on the creatures that got them (docs/18). What they do is in the tip.
  const relicsOf = (e) => (e.type === 'recruit' ? artefactsOf(world, e.side, e.creatureId, e.seat) : e.artefacts || []);
  const relicNote = (ids) => `<p class="mfh-note mfh-relic" tabindex="-1" data-tip="${esc(ids.map((id) => ARTEFACTS[id].nom + '\n' + artefactText(id).slice(1).join('\n')).join('\n\n'))}">${esc(ids.map((id) => ARTEFACTS[id].nom).join(MFI18N.comma()))}</p>`;
  const relicTip = (id) => ARTEFACTS[id].nom + '\n' + artefactText(id).slice(1).join('\n') + '\n' + tr('Artefact');
  const relicBtn = (id) => `<button type="button" class="is-info" aria-label="${esc(tr('Artefact') + ' : ' + ARTEFACTS[id].nom)}" data-tip="${esc(relicTip(id))}">${artefactIcon(id)}</button>`;   // on a creature: beside its abilities
  const pauseBtn = () => `<button type="button" data-act="prod" data-b="prod"><span class="mfh-off">${svg(GLYPH.pause, 'is-bold')}</span><span class="mfh-on">${svg(GLYPH.play)}</span></button>`;   // icons, their name in the tip (docs/07 « Icônes d'abord »)
  /* Repairs (docs/04 « Réparer »): the hammer, and the gold still to pay. One click starts, another stops. For a group, all its damaged buildings together. */
  const menders = () => shown().filter((e) => isMine(e) && canRepair(world, player(), e));
  const mendBtn = () => (menders().length && !world.shut ? `<button type="button" class="mfh-mend" data-act="mend" data-b="mend">${paintIcon('skills/hammer')}<b data-b="mendCost"></b></button>` : '');
  function liveMend(b) {
    if (!b.mend) return;
    const hurt = menders().filter((e) => e.hp < e.maxHp), on = repairsOn(world, hurt), price = hurt.reduce((n, e) => n + repairPrice(e), 0), time = Math.max(0, ...hurt.map(repairTime)), waits = hurt.some((e) => repairWaits(world, e));
    const seen = on ? hurt.filter((e) => e.mending) : hurt, held = seen.length ? Math.ceil(Math.min(...seen.map((e) => repairHeld(world, e)))) : 0;   // all were just hit: the seconds to wait, in the place of the price
    const name = on ? tr('Arrêter la réparation') : tr('Réparer');
    put(b.mendCost, 'text', held ? held + ' s' : hurt.length ? num(price) : ''); put(b.mend, '.is-on', on); put(b.mend, '.is-short', on && waits); put(b.mend, 'aria-disabled', hurt.length && (on || !held) ? null : 'true'); put(b.mend, 'aria-pressed', String(on));
    put(b.mend, 'aria-label', name + (hurt.length ? ', ' + fill(tr('{0} or'), num(price)) : ''));
    put(b.mend, 'data-tip', name + '\n' + (!hurt.length ? tr('Rien à réparer') : held && !on ? fill(tr('Attaqué à l’instant : réparation possible dans {0} s'), held) : fill(on ? tr('Encore {0} or et {1} s') : tr('{0} or en tout, payés peu à peu pendant {1} s'), num(price), num(time)) + (on && held ? '\n' + fill(tr('Attaqué à l’instant : la réparation reprendra seule dans {0} s'), held) : on && waits ? '\n' + tr('Il manque de l’or : la réparation reprendra seule') : '')));
  }
  /* Moving a dwelling (docs/04 « Déplacer », js3d/move3d.js). */
  const moveBtn = () => (Move3D.mover() ? `<button type="button" class="mfh-move" data-act="move" data-b="move">${svg('M12 3V21M3 12H21M9 6L12 3L15 6M9 18L12 21L15 18M6 9L3 12L6 15M18 9L21 12L18 15')}</button>` : '');
  const perCard = (e) => num(e.invested * CFG.move.share, 1);
  function liveMove(b, e) {
    if (!b.move) return; const no = moveBlocked(world, player(), e);
    put(b.move, 'aria-disabled', no ? 'true' : null); put(b.move, 'aria-label', tr('Déplacer'));
    put(b.move, 'data-tip', tr('Déplacer') + '\n' + (no ? tr(no.why) : fill(tr('{0} or par largeur de carte parcourue. Immédiat, sur la même route.'), perCard(e)) + (keyboard.matches ? '\n' + tr('On peut aussi la faire glisser à la souris.') : '')));
  }
  const mendRow = () => (mendBtn() || razeBtn() || moveBtn() ? `<div class="mfh-row">${moveBtn()}${mendBtn()}${razeBtn()}</div>` : '');
  const muster = () => `<div class="mfh-step" role="group" aria-label="${esc(tr('Grouper'))}" data-b="band"><button type="button" data-act="muster" data-id="-1" data-b="less" aria-label="${esc(tr('Réduire la taille du bloc'))}">${svg(GLYPH.minus)}</button><span>${paintIcon('band')}<b data-b="muster" aria-live="polite"></b></span><button type="button" data-act="muster" data-id="1" data-b="more" aria-label="${esc(tr('Agrandir le bloc'))}">${svg(GLYPH.plus)}</button></div>`;
  /* Leaving together (docs/04 « Sortir ensemble »): the horn. One dwelling, or all those selected. */
  const syncBtn = () => `<button type="button" data-act="sync" data-b="sync">${paintIcon('skills/horn')}</button>`;
  const synced = (l) => l.length > 0 && l.every((d) => d.sync), partners = (l) => world.buildings.filter((d) => d.sync && !d.dead && d.type === 'recruit' && isMine(d) && l.indexOf(d) < 0).length;
  function liveSync(b) {
    if (!b.sync) return; const l = selectedDemeures(MFUI), on = synced(l), name = tr('Sortir ensemble'), n = partners(l) + (on ? l.length : 0);
    put(b.sync, '.is-on', on); put(b.sync, 'aria-pressed', String(on)); put(b.sync, 'aria-label', name);
    put(b.sync, 'data-tip', name + '\n' + tr('Les demeures ainsi réglées, sur la même route, attendent que chacune soit prête, puis toutes sortent au même instant.') + '\n' + (on && n < 2 ? tr('Aucune autre pour l’instant : réglez-en une deuxième.') : fill(tr('Demeures ainsi réglées ici : {0}'), n)));
  }
  /* Pulling down what stands on a road that is lost (docs/06 « Triangle »). Two presses: the second one within a few seconds. Elsewhere, the key [Suppr] does it. */
  const TRASH = svg('M4 7H20M9 7V4.500H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16'), CHECK = svg('M5 13L10 18L19 7', 'is-bold');
  let razing = null, razeAt = 0;
  const razed = () => selectedBuildings(MFUI), sure = () => razing !== null && razing === MFUI.selected && performance.now() - razeAt < 4000;
  const razeBtn = () => (world.shut && razed().length ? `<button type="button" class="mfh-raze" data-act="raze" data-b="raze"><span class="mfh-off">${TRASH}</span><span class="mfh-on">${CHECK}</span><b data-b="razeGold"></b></button>` : '');
  function liveRaze(b) {
    if (!b.raze) return; const l = razed(), back = l.reduce((n, e) => n + Math.round((e.invested || 0) * CFG.demolishRefund), 0), on = sure(), name = on ? tr('Confirmer la démolition') : tr('Démolir');
    put(b.raze, '.is-on', on); put(b.raze, 'aria-label', name + ', ' + fill(tr('{0} or'), num(back))); put(b.razeGold, 'html', cost('+' + num(back)));
    put(b.raze, 'data-tip', name + '\n' + tr('Cette route est perdue. Démolir rend une partie de l’or.'));
  }
  function raze() {
    if (!sure()) { razing = MFUI.selected; razeAt = performance.now(); Sound.select(); return; }
    razing = null; const l = razed().slice(); for (const e of l) order({ k: 'destroy', id: e.id }, (r) => { if (!r.ok) refuse(tr(r.why || '')); }); setSelection(MFUI, []);
  }
  const hushBtn = (e) => (e.defId === 'oly_gorgone' ? `<button type="button" class="mfh-icon" data-act="hush" data-b="hush"><span class="mfh-off">${paintIcon('voice')}</span><span class="mfh-on">${HUSHED}</span></button>` : '');   // the scream of the Gorgons, sound only (docs/07) ; beside the sheet, with the book: in the row it left no room for the + of the group
  const TRACKS = ['cooldown', 'faveur', 'regen'], TRACK_ICONS = { cooldown: paintIcon('recharge'), faveur: paintIcon('favorMax'), regen: paintIcon('favor') };

  const VIEW = {
    home: (e) => heading(BUILDING_DEFS[e.defId].nom, [`<span data-b="makes"></span>`, `<span data-b="life"></span>`], picture(e)) + birthBar() + SWAY
      + statCells(e, buys('home')) + (relicsOf(e).length ? relicNote(relicsOf(e)) : buys('home') ? `<p class="mfh-note">${esc(tr('Toucher une valeur l’améliore'))}</p>` : forges(e, 'hp') ? `<p class="mfh-note mfh-forge">${esc(tr('Forge des dieux : touchez une valeur pour l’améliorer'))}</p>` : '') + LineageUI.note(e) + evolveBtn()
      + `<div class="mfh-rows"><div class="mfh-row">${pauseBtn()}${WarUI.sendBtns()}${muster()}${syncBtn()}${LineageUI.treeOf(e)}${debugOn() ? `<button type="button" data-act="release" data-tip="${esc(tr('Sortir maintenant') + '\n' + tr('La partie ne comptera pas'))}" aria-label="${esc(tr('Sortir maintenant'))}">${svg(GLYPH.skip)}</button>` : ''}</div>` + mendRow() + '</div>',
    tower: (e) => heading(towerIdentity(e.defId, e.rankNum).nom, [esc(rankLabel(e.rankNum) + ' · ' + tr('Tour de défense')), `<span data-b="life"></span>`], picture(e))
      + statCells(e, buys('home')) + (buys('home') ? `<p class="mfh-note">${esc(tr('Toucher une valeur l’améliore'))}</p>` : '') + evolveBtn() + mendRow(),
    towerlook: (e) => heading(towerIdentity(e.defId, e.rankNum).nom, [esc(rankLabel(e.rankNum) + ' · ' + tr('Tour de défense')), `<span data-b="life"></span>`, ownerOfAlly(e)], picture(e)) + statCells(e, false) + `<p class="mfh-text">${esc(loreText(e))}</p>`,
    look: (e) => heading(getInfo(e).titre, [e.type ? `<span data-b="makes"></span>` : esc(getInfo(e).sousTitre), `<span data-b="life"></span>`, ownerOfAlly(e)], picture(e)) + (e.type === 'recruit' ? SWAY : '') + `<p class="mfh-text">${esc(loreText(e))}</p>`,
    unit: (e) => {
      const caps = creatureCaps(e), info = getInfo(e);
      return '<canvas class="mfh-portrait" data-b="portrait" aria-hidden="true"></canvas>' + heading(info.titre, [esc(rankLabel(e.rankNum || e.rank) + ' · ' + facNom(CREATURES[e.creatureId].faction)) + ' <em data-b="wall"></em>', typesOf(e)])
        + statCells(e, false)
        + (caps.length || relicsOf(e).length || LineageUI.treeOf(e) ? `<div class="mfh-caps">${caps.map((c, i) => `<button type="button" data-act="cap" data-id="${i}" data-b="cap${i}"${c.type === 'activable' && isMine(e) ? '' : ' class="is-info"'}>${capIcon(c.icon)}</button>`).join('')}${relicsOf(e).map(relicBtn).join('')}${LineageUI.treeOf(e)}</div>` : '') + LineageUI.note(e)
        + `<p class="mfh-text">${esc((relicsOf(e).length ? tr('Artefact') + ' : ' + relicsOf(e).map((id) => ARTEFACTS[id].nom).join(MFI18N.comma()) + '\n' : '') + info.lore)}</p>`;
    },
    temple: (e) => {   // what serves every power, then the powers laid, each with its three levels
      const p = player(), list = powersOf(p), mine = heldPowers(p), shut = p.cards ? [] : cellsOf(p).filter((i) => !p.unlocked[i]), none = p.cards ? !DivineUI.size(p) : !cellsOf(p).length;
      return heading(FACTIONS[p.faction].sanctuaire, [esc(FACTIONS[p.faction].nom), `<span data-b="life"></span>`], picture(e))
        + (none ? '' : `<div class="mfh-ups">${TRACKS.map((t) => `<button type="button" data-act="divup" data-id="${t}" data-b="up${t}">${TRACK_ICONS[t]}<b data-b="ut${t}"></b>${priced('uc' + t)}</button>`).join('')}</div>`)
        + `<div class="mfh-unlocks">${mine.map((i) => `<button type="button" data-act="powup" data-id="${i}" data-b="gr${i}">${powerImg(list[i])}<b>${esc(list[i].nom)}${pips(divinePowerLvl(p, i), tr('niv'))}</b>${priced('gc' + i)}</button>`).join('')}${shut.map((i) => `<button type="button" data-act="unlock" data-id="${i}" data-b="un${i}">${powerImg(list[i])}<b>${esc(list[i].nom)}</b><span>${cost(num(list[i].unlock))}</span></button>`).join('')}${mine.length || shut.length ? '' : `<p class="mfh-note">${esc(none ? tr('Aucun dieu ne vous a encore donné son pouvoir. Ils se gagnent dans le Défi des dieux.') : tr('Posez un pouvoir de la pioche divine : vous l’améliorerez ici.'))}</p>`}</div>` + mendRow();
    },
    group: () => {
      const rows = groupInfo(shown()), max = 6, more = rows.length - max;
      return heading(tr('Sélection multiple'), [`×${shown().length}`])
        + `<div class="mfh-chips">${rows.slice(0, max).map((r, i) => `<p><b>${r.count}×</b> <span>${esc(r.nom)}<small data-b="g${i}"></small></span></p>`).join('')}${more > 0 ? `<p>+${more}</p>` : ''}</div>`
        + (selectedBuildings(MFUI).length && !player().cards ? evolveBtn() : '') + (selectedDemeures(MFUI).length ? `<div class="mfh-row">${pauseBtn()}${mendBtn()}${WarUI.sendBtns()}${syncBtn()}${razeBtn()}</div>` : mendRow());
    },
  };
  /* The sheet of a card must fit whole: nothing can be scrolled under a hand that holds the card. Phone on its side: beside the card, on the wider side ; upright: above it. A text that is too long shrinks. */
  const low = window.matchMedia('(max-height: 540px) and (min-aspect-ratio: 4/5)'), tall = window.matchMedia('(max-aspect-ratio: 4/5)');
  let fitted = '';
  function fitCard() {
    const box = parts.sheet.box, r = Cards3D.rect('read'), W = window.innerWidth, H = window.innerHeight; if (!r) return;
    if (low.matches) { const right = W - r.r > r.l; put(root, '--from', Math.round(right ? r.r + 8 : Math.max(8, r.l - 468)) + 'px'); put(root, '--to', Math.round(right ? Math.max(8, W - r.r - 468) : W - r.l + 8) + 'px'); }
    const bottom = tall.matches ? r.t - 28 : H - 6, key = [parts.sheet.sig, W, H, Math.round(bottom / 10), low.matches && Math.round(r.l / 10)].join('|'); if (key === fitted) return;
    fitted = key; let k = 1; box.style.setProperty('--fit', k);
    for (const top = Math.min(box.getBoundingClientRect().top, H * 0.3), el = box.querySelector('.is-card'); k > 0.6 && Math.max(box.offsetHeight, el.getBoundingClientRect().height) > bottom - top;) { k -= 0.04; box.style.setProperty('--fit', k.toFixed(2)); }
  }
  /* --- A card of the hand, read before it is played (docs/18 « Lire une carte »): the sheet of the building it would give, at its rank. Nothing can be pressed on it, the pointer is on the card: what a tip would say is written. --- */
  const cardSheet = {
    key: (c) => { const e = hasRank(c) ? cardPreview(world, player(), c).b : null; return ['card', cardKey(c), c.lv, e && e.creatureId ? relicsOf(e).join() + LineageUI.skillsFor(e).join() : ''].join('|'); },
    does: (list) => `<ul class="mfh-does">${list.map(([icon, name, text]) => `<li>${icon}<p>${name ? `<b>${esc(name)}</b> ` : ''}${esc(text)}</p></li>`).join('')}</ul>`,
    lay: (where) => `<p class="mfh-need" data-b="lay"><b>${esc(where)}</b><small data-b="why"></small></p>`,
    html: (c) => {
      const p = player(), pic = '<div class="mfh-card" data-b="face" aria-hidden="true"></div>', wrap = (html) => pic + `<div class="mfh-in is-card">${html}</div>`;
      if (c.kind === 'influence') { const t = influenceText(c.ref, c.lv); return wrap(heading(INFLUENCES[c.ref].nom, [esc(influenceKind(c.ref))]) + cardSheet.lay(t[0]) + cardSheet.does([[paintIcon(influenceIcon(c.ref)), '', t[1]]])); }
      if (c.kind === 'artefact') {
        const [who, gain, rule] = artefactText(c.ref), kin = FACTIONS[p.faction].lineages.filter((l) => canCarry(c.ref, l.creatureId)).map((l) => BUILDING_DEFS[l.creatureId].nom);
        return wrap(heading(ARTEFACTS[c.ref].nom, [esc(tr('Artefact')), esc(who)]) + cardSheet.lay(fill(tr('À poser sur : {0}'), kin.join(MFI18N.comma()))) + cardSheet.does([[statIcon(ARTEFACTS[c.ref].stat), '', gain], [paintIcon('relics'), '', rule]]));
      }
      const { b: e, stats } = cardPreview(world, p, c), def = BUILDING_DEFS[c.ref], tower = e.type === 'tower', name = tower ? towerIdentity(c.ref, e.rankNum).nom : def.nom;
      const under = tower ? towerIdentity(c.ref, e.rankNum - 1).nom : def.nom, where = e.rankNum > 1 ? fill(tr('À poser sur : {0}, rang {1}'), under, CardFace.NUMERALS[e.rankNum - 1]) : tower ? tr('Peut se poser sur la route') : tr('À poser dans votre camp');
      const made = tower ? tr('Tour de défense') : creatureName(e.creatureId, e.rankNum) + ', ' + fill(tr('toutes les {0} s'), num(e.interval, 1));
      const cells = `<div class="mfh-stats">${statKeys(e).map((k) => `<span>${statIcon(k)}<b>${statValue(k, stats[k])}</b><small>${esc(statName(k))}</small></span>`).join('')}</div>`;
      const can = tower ? [] : stats.capacites.map((a) => [capIcon(abilityIcon(a)), tr(a.nom), capText(a)]).concat(creaturePassives(stats).map((a) => [capIcon(a.icon), a.nom, a.desc])).concat(relicsOf(e).map((id) => [artefactIcon(id), ARTEFACTS[id].nom, artefactText(id).slice(1).join(MFI18N.getLang() === 'zh' ? '。' : '. ')])).concat(LineageUI.written(e)).filter((a) => a[2]);
      return wrap(heading(name, [esc(rankLabel(e.rankNum) + ' · ' + made), esc(tr('PV') + ' ' + num(e.maxHp)) + (tower ? '' : '  ·  ' + flow(e.income))]) + cardSheet.lay(where) + cells + (can.length ? cardSheet.does(can) : ''));
    },
    live: (b, c) => {
      const f = Cards3D.face(c), why = Cards3D.stuck(c); if (b.face.firstChild !== f) b.face.replaceChildren(f);   // drawn again once its picture is loaded
      put(b.why, 'text', why ? tr(why) : ''); put(b.lay, '.is-no', !!why); fitCard();
    },
  };
  function liveEvolve(b) {
    if (b.need) {
      const e = selectedBuildings(MFUI)[0], c = e && nextRankCard(world, player(), e); if (!e) return;
      put(b.needTitle, 'html', c ? esc(rankLabel(c.rank)) + '  ·  ' + cost(num(c.cost)) : esc(tr('Rang maximal atteint')));
      put(b.needGold, 'html', c && e.type === 'recruit' ? raise(e.income, demeureParams(e.defId, c.rank).income) : '');
      put(b.needCard, 'text', !c ? '' : c.card ? tr('Sa carte est dans votre main : posez-la ici') : tr('Posez ici la carte de ce rang'));
      b.need.classList.toggle('is-ready', !!(c && c.card));
    }
    if (!b.evolve) return;
    const list = selectedBuildings(MFUI), key = keyLabel(Keybinds.get('evolve')); if (!list.length) return;
    let title, sub, off;
    if (shown().length > 1) {
      const v = groupEvolveView(world, player(), list); off = !v.count || v.disabled;
      title = (v.rankNum ? fill(tr('Évoluer au rang {0}'), v.rankNum) : tr('Évoluer')) + (v.count ? ' ×' + v.count + (v.count < v.total ? '/' + v.total : '') : '');
      sub = v.count ? cost(num(v.cost)) + (v.why ? ' · ' + esc(tr(v.why)) : '') : esc(v.why ? tr(v.why) : tr('Rang maximal atteint'));
    } else {
      const c = canEvolve(world, player(), list[0]);
      if (c && c.ok) { off = player().gold < c.cost; title = fill(tr('Évoluer au rang {0}'), c.rankNum); sub = cost(num(c.cost)) + (list[0].type === 'recruit' ? ' · ' + raise(list[0].income, demeureParams(list[0].defId, c.rankNum).income) : '') + (keyboard.matches ? ' · ' + esc(tr('touche') + ' ' + key) : ''); }
      else { off = true; title = c ? fill(tr('Évoluer au rang {0}'), list[0].rankNum + 1) : tr('Rang maximal atteint'); sub = c ? esc(tr(c.why)) : ''; }
    }
    put(b.evTitle, 'text', title); put(b.evCost, 'html', sub); put(b.evolve, 'aria-disabled', off ? 'true' : null);
  }
  // The story opens with the book. Only the bottom panel, which has the room, shows at once that of a creature or of an enemy.
  const hasStory = (k) => !!k && k !== 'group' && (root.classList.contains('is-float') || ['home', 'tower', 'temple'].indexOf(k) >= 0);
  const isFolded = (k) => !unfolded && FOLDS.indexOf(k) >= 0 && root.classList.contains('is-float') && MFEnv.compact && !document.body.classList.contains('is-lesson');   // Athena explains the whole sheet
  // The sheet is a column on the right (docs/07). It opens on the left when it would hide what has just been selected; then it stays there.
  function pickSide() {
    if (Cards3D.read()) { sidedFor = null; put(root, '.is-left', false); return; }   // always at its usual place
    const e = MFUI.selected; if (!e) { sidedFor = null; unfolded = false; return; }
    if (sidedFor === e) return; sidedFor = e;
    const u = Math.max(0.78, Math.min(window.innerWidth / 1600, window.innerHeight / 900)), at = project(e.x, e.y, 0);
    put(root, '.is-left', !MFPanels.moved(parts.sheet.box) && !document.body.classList.contains('is-lesson') && at.x > window.innerWidth - 440 * u - Math.max(0, beside));   // 24 of margin, 292 of column, 52 of buttons, and half a building
  }
  const sheet = {
    key: () => {
      const read = Cards3D.read(); if (read) return cardSheet.key(read);
      const k = kindOf(); if (!k) return '';
      const e = MFUI.selected, p = player();
      return [Harmony3D.sign(e), k, k === 'group' ? shown().map(uid).join('.') : uid(e), e.rankNum, k === 'temple' ? p.unlocked.join() + p.powerLvls.join() : '', k === 'home' ? relicsOf(e).join() + forges(e, 'hp') : '', k === 'home' || k === 'unit' ? LineageUI.skillsFor(e).join() : '', k === 'unit' ? creatureCaps(e).map((c) => c.def.id).join() : '', debugOn(), !!world.shut].join('|');
    },
    html: () => { const read = Cards3D.read(); if (read) return cardSheet.html(read); const k = kindOf(), e = MFUI.selected; return (k !== 'group' && e.type ? '<div class="mfh-card" data-b="card" aria-hidden="true"></div>' : '') + `<div class="mfh-in is-${k}" data-b="in">` + VIEW[k](e) + '</div>' + corner(hasStory(k), FOLDS.indexOf(k) >= 0, k === 'home' || k === 'look' ? hushBtn(e) : ''); },
    live: (b) => {
      const read = Cards3D.read(); if (read) { cardSheet.live(b, read); return; }
      const k = kindOf(), e = MFUI.selected, p = player();
      const folded = isFolded(k); put(b.in, 'data-act', folded ? 'fold' : null); if (b.fold) put(b.fold, 'aria-expanded', String(!folded));
      if (b.frag) { const t = Harmony3D.tip(e); put(b.frag, 'data-tip', t); put(b.frag, 'aria-label', t.split('\n')[0]); put(b.frag, '.is-on', Harmony3D.sign(e) === 'f' && !!e.type); }
      if (b.card) { const c = Cards3D.faceOf(e); if (b.card.firstChild !== c) b.card.replaceChildren(c); }   // drawn again once its picture is loaded
      if (b.portrait) Portrait3D.show(b.portrait, e);
      if (b.makes) { const name = creatureName(e.creatureId, e.rankNum || e.rank); put(b.makes, 'text', rankLabel(e.rankNum) + ' · ' + (b.birth ? name : fill(tr('{0}, toutes les {1} s'), name, num(e.interval, 1)))); }
      if (b.birth) {
        const wait = Math.max(1, Math.ceil(birthIn(e))), n = e.musterSize | 0;
        put(b.birth, '--k', Math.max(0, Math.min(1, 1 - e.spawnTimer / e.interval)).toFixed(3)); put(b.birth, '.is-off', !!e.paused || swayPace(e) === 0);
        put(b.birthIn, 'text', e.paused ? tr('Production en pause') : e.sync && e.reserve >= Math.max(1, n) ? tr('Prête : attend les autres demeures') : n ? fill(tr('Groupe : {0} sur {1}'), Math.min(n, e.reserve | 0), n) : fill(tr('Naissance dans {0} s'), wait));
        put(b.birthEvery, 'text', e.paused ? '' : n ? fill(tr('+1 dans {0} s'), wait) : fill(tr('toutes les {0} s'), num(e.interval, 1)));
      }
      if (b.sway) { const s = swayNote(e); put(b.sway, 'hidden', !s); if (s) put(b.sway, 'text', s[0] + '. ' + s[1]); }
      if (b.life) put(b.life, 'html', esc(tr('PV') + ' ' + hpText(e)) + (k !== 'temple' && e.type === 'recruit' ? '  ·  ' + flow(e.income) : ''));
      if (b.shp || b.sdmg) {
        const st = statsOf(e), buy = buys(k), own = k === 'home' || k === 'tower';
        for (const key of statKeys(e)) {
          const u = buy || (k === 'home' && forges(e, key)) ? canUpgradeStat(world, p, e, key) : null;
          put(b['v' + key], 'text', key === 'hp' && !own ? hpText(e) : statValue(key, st[key]));
          const name = statName(key);
          if (u) {
            put(b['c' + key], 'text', u.full ? tr('max') : num(u.cost)); put(b['s' + key], 'aria-disabled', u.full || p.gold < u.cost ? 'true' : null);
            const deck = p.statMax ? deckPoints(p, e, key) : 0;
            put(b['s' + key], 'data-tip', name + '\n' + (p.statMax ? tr('Forge des dieux') + ', ' : '') + tr('niv') + ' ' + u.level + (u.full ? '  ·  ' + tr('max') : ' → ' + (u.level + 1) + '  ·  ' + fill(tr('{0} or'), num(u.cost)) + statHotkeyHint(key)) + (deck ? '\n' + fill(tr('Points de votre deck : {0}, soit +{1} %'), deck, Math.round(CFG.statUpgrade.step * 100 * deck)) : '') + (p.statMax ? '\n' + tr('Pour les créatures à naître de cette demeure.') : ''));
            put(b['s' + key], 'aria-label', name + ' ' + statValue(key, st[key]) + ', ' + fill(tr('{0} or'), num(u.cost)));
          } else if (own) put(b['s' + key], 'data-tip', name + (levels(e, key) ? '\n' + fill(tr('Points de votre deck : {0}, soit +{1} %'), levels(e, key), plus(e, key)) : ''));
          else put(b['s' + key], 'data-tip', name + (key === 'range' && k === 'unit' ? (e.projectile ? tr(' (dist.)') : tr(' (mêlée)')) : ''));
        }
      }
      liveMend(b); liveMove(b, e); liveEvolve(b); if (world.war) WarUI.liveSend(b, put);
      if (b.prod) { const ds = selectedDemeures(MFUI), off = ds.length && ds.every((d) => d.paused); put(b.prod, 'aria-label', off ? tr('Reprendre la production') : tr('Mettre en pause')); put(b.prod, '.is-on', off); put(b.prod, 'data-tip', (off ? tr('Reprendre la production') : tr('Mettre en pause')) + '  ·  ' + keyLabel(Keybinds.get('pauseProd'))); }
      liveSync(b); liveRaze(b);
      if (b.hush) { const on = MFSettings.get('gorgonHush'), name = on ? tr('Rendre leur voix aux Gorgones') : tr('Couper le cri des Gorgones'); put(b.hush, '.is-on', on); put(b.hush, 'aria-label', name);
        put(b.hush, 'data-tip', name + '\n' + (on ? tr("Pour l'instant, elles miment. Elles sont très vexées, mais leur cri fait toujours autant d'effet.") : tr("Elles crieront toujours aussi fort, mais dans leur tête : l'effet reste le même."))); }
      if (b.muster) { const n = e.musterSize | 0; put(b.muster, 'text', n ? String(n) : ''); put(b.band, 'data-tip', tr('Grouper') + (n ? '  ·  ' + fill(tr('Par {0}'), n) : '') + '\n' + tr('retient les unités produites puis libère le bloc')); put(b.less, 'aria-disabled', n <= 0 ? 'true' : null); put(b.more, 'aria-disabled', n >= CFG.muster.maxSize ? 'true' : null); }
      if (k === 'group') groupInfo(shown()).slice(0, 6).forEach((r, i) => put(b['g' + i], 'text', (r.rang || '') + '  ·  ' + tr('PV') + ' ' + num(r.hp) + '/' + num(r.maxHp)));
      if (k === 'temple') {
        const label = { cooldown: tr('Recharge') + ' −' + Math.round(CFG.divineUp.cdStep * 100) + '\u00a0%', faveur: tr('Faveur max') + ' +' + CFG.faveurUp.step, regen: tr('Régénération') + ' +' + Math.round(CFG.regenUp.step * 100) + '\u00a0%' }, regen = faveurRegenVal(p, CFG.faveurUp.step), now = Math.round(CFG.divineUp.cdStep * 100 * p.divineCdLvl);
        const tip = { cooldown: tr('Recharge de tous vos pouvoirs') + '\n−' + now + ' %' + (divineUpMaxed(p, 'cooldown') ? '' : ' → −' + (now + Math.round(CFG.divineUp.cdStep * 100)) + ' %'), faveur: tr('Faveur max') + ' ' + faveurMax(p) + (divineUpMaxed(p, 'faveur') ? '' : ' → ' + (faveurMax(p) + CFG.faveurUp.step) + '\n' + tr('régén') + ' ' + num(faveurRegenVal(p), 1) + '/s → ' + num(regen, 1) + '/s'),
          regen: tr('Régénération de la Faveur') + '\n' + num(faveurRegenVal(p), 1) + '/s' + (divineUpMaxed(p, 'regen') ? '' : ' → ' + num(faveurRegenVal(p, 0, 1), 1) + '/s') };
        for (const t of TRACKS) {
          if (!b['up' + t]) continue;
          const max = divineUpMaxed(p, t), c = divineUpCost(p, t);
          put(b['ut' + t], 'text', label[t]); price(b['uc' + t], max ? null : c);
          put(b['up' + t], 'aria-disabled', max || p.gold < c ? 'true' : null); put(b['up' + t], 'data-tip', tip[t] + '\n' + fill(tr('Achats : {0} sur {1}'), divineUpLvl(p, t), divineUpMost(t)));
        }
        for (const i of heldPowers(p)) {
          const el = b['gr' + i]; if (!el) continue; const max = powerUpMaxed(p, i), c = powerUpCost(p, i);
          price(b['gc' + i], max ? null : c);
          put(el, 'aria-disabled', max || p.gold < c ? 'true' : null); put(el, 'data-tip', powersOf(p)[i].nom + '\n' + ladderText(powersOf(p)[i], divinePowerLvl(p, i)));
        }
        powersOf(p).forEach((pw, i) => { const el = b['un' + i]; if (el) { put(el, 'aria-disabled', p.gold < pw.unlock ? 'true' : null); put(el, 'data-tip', powerTip(p, i)); } });
      }
      if (k === 'unit') {
        const fb = formationBadge(e);
        put(b.wall, 'text', fb ? tr('Synaspismos') + ' ' + fb.face : ''); put(b.wall, 'data-tip', fb ? fb.tooltip : null);
        creatureCaps(e).forEach((c, i) => {
          const el = b['cap' + i], act = c.type === 'activable', self = act && c.def.cible === 'self', armed = MFUI.abilityMode && MFUI.abilityMode.unit === e && MFUI.abilityMode.abilityId === c.def.id;
          const state = c.reason || (c.isToggle ? (c.toggled ? tr('Actif') : tr('Inactif')) : c.ready ? tr('Prêt') : tr('En charge') + (c.cost ? ' ' + Math.floor(c.cur || 0) + '/' + c.cost : ''));
          put(el, '--k', (c.ready || !c.cost ? 1 : Math.max(0, Math.min(1, (c.cur || 0) / c.cost))).toFixed(2));
          put(el, '.is-on', !!(armed || c.toggled)); put(el, 'aria-disabled', act && !c.ready ? 'true' : null); put(el, 'aria-label', tr(c.nom) + ', ' + state);
          put(el, 'data-tip', tr(c.nom) + (c.desc ? '\n' + c.desc : '') + '\n' + (act ? tr('activable') : c.type === 'passive' ? tr('passive') : tr('auto')) + (c.isToggle ? '  ·  ' + tr('Cliquer pour basculer') : self ? '  ·  ' + tr('Activation directe') : '')
            + (c.portee != null ? '  ·  ' + tr('Portée') + ' ' + num(c.portee) : '') + (c.aoeRadius != null ? '  ·  ' + tr('Zone') + ' ' + num(c.aoeRadius) : '') + (c.type === 'passive' ? '' : '\n' + state));
        });
      }
    },
  };
  const lore = {   // the story, on demand: the sheet itself is for commands and values
    key: () => (loreOpen && !Cards3D.read() && hasStory(kindOf()) ? uid(MFUI.selected) + '|' + MFUI.selected.rankNum : ''),
    html: () => `<p>${esc(loreText(MFUI.selected))}</p>`, live: () => {},
  };

  /* --- Parts and frame loop --- */
  const parts = { duel, words: Emotes.part, roads: WarUI.map, tools, aside, gold, homes, slots, faith, choice: DivineUI.fan, sheet, lore, tree: LineageUI.hud, book: LineageUI.book, lab: WorkshopUI.panel, labsheet: WorkshopUI.sheet, labtime: WorkshopUI.time, labgame: WorkshopUI.game };
  const LAB = ['lab', 'labsheet', 'labtime', 'labgame'], NOT_LAB = ['roads', 'aside', 'gold', 'homes', 'slots', 'faith', 'choice', 'sheet', 'lore', 'tree', 'book'];   // the mode « Rééquilibrage » (js3d/workshop-ui.js) has its own panels
  function refresh() {
    const lab = WorkshopUI.on(); Cards3D.preload(); if (!lab) pickSide(); put(root, '.is-folded', !lab && !Cards3D.read() && isFolded(kindOf()));
    for (const n in parts) {
      const p = parts[n], k = (lab ? NOT_LAB : LAB).indexOf(n) >= 0 ? '' : p.key();
      if (k !== p.sig) {
        if (tipOwner && p.box.contains(tipOwner)) hideTip();
        p.sig = k; p.box.hidden = k === ''; p.box.innerHTML = k === '' ? '' : p.html(); p.b = {};
        p.box.querySelectorAll('[data-b]').forEach((el) => { p.b[el.dataset.b] = el; });
        if (k !== '' && p.placed) p.placed(p.box);
      }
      if (k !== '') p.live(p.b, p.box);
    }
  }
  const canCancel = () => !!(WorkshopUI.armed() || DivineUI.holding() || MFUI.placing || MFUI.perching || MFUI.divineMode !== null || MFUI.abilityMode || (Cards3D.busy() && !Cards3D.read()));
  function sync() {
    const on = MFUI.mode === 'play';
    if (root.hidden === on) { root.hidden = !on; if (on) lastRefresh = 0; else { hideTip(); MFUI.overHud = false; } }
    if (!on) return;
    const p = player(), now = performance.now(), lab = WorkshopUI.on(), look = [style(), lab, !!MFUI.watch, lab ? '' : p.faction, MFI18N.getLang(), !!p.cards, MFUI.touch, MFEnv.compact].join('|');
    if (look !== dress) {
      dress = look; lastRefresh = 0;
      root.className = `mfh is-${style()} fac-${lab ? world.players.left.faction : p.faction}${lab ? ' is-float is-lab' : p.cards || style() === 'cartes' ? ' is-float' : ' is-docked'}${p.cards ? ' has-cards' : ''}${MFUI.touch ? ' is-touch' : ''}${MFUI.watch ? ' is-watching' : ''}`; root.lang = MFI18N.getLang(); seen.delete(root); sidedFor = null; requestAnimationFrame(MFPanels.all);   // className has just dropped the states written by put()
      for (const n in parts) parts[n].sig = null;
    }
    // While something is dragged (building being turned, selection box, card, camera), the panels let the pointer through.
    if (parts.tools.b) liveCompass(parts.tools.b.compass);   // every image: the needle turns with the view
    const g = Cards3D.state(), card = !!g && (g.mode === 'drag' || g.mode === 'press');
    put(root, '.is-through', !!(MFUI.aim || Move3D.dragging() || MFUI.pull || Marquee3D.pending || orbiting || card || WorkshopUI.busy()));
    put(root, '.is-carrying', (card && g.mode === 'drag') || Cards3D.holds());   // the wheel of the stars takes the place of the powers
    DivineUI.sync(p); put(root, '.is-aiming', canCancel()); put(root, '.is-choosing', DivineUI.isOpen());
    const read = Cards3D.read(); put(root, '.is-picked', !!(MFUI.selected || read)); put(root, '.has-picks', !!parts.tree.box.querySelector('.mfh-picks')); put(root, '.has-book', !parts.book.box.hidden); put(root, '.is-up', MFUI.buildMenu);
    if (now - lastRefresh >= REFRESH_MS || lastSel !== (read || MFUI.selected)) { lastRefresh = now; lastSel = read || MFUI.selected; refresh(); layout(p); }
    const paid = Move3D.held() && !keyboard.matches ? fill(tr('{0} or par carte d’écart'), perCard(Move3D.held())) + '  ·  ' : '';   // what moving it will cost: a finger has nothing in hand before it touches the ground, so no tag (js3d/move3d.js)
    const hint = Move3D.dragging() ? paid + tr('Relâcher = poser') + '  ·  ' + tr('molette = orienter') + '  ·  ' + tr('clic droit / Échap = annuler') : MFUI.placing && !card && !(g && g.over) ? paid + (!keyboard.matches ? tr('Toucher = placer') + '  ·  ' + tr('maintenir et glisser = orienter') : tr('Clic = placer') + '  ·  ' + tr('maintenir et glisser = orienter') + '  ·  ' + tr('clic droit / Échap = annuler')) : WorkshopUI.hint();
    const msg = MFUI.toastT > 0 ? MFUI.toastMsg : '';
    put(els.toast, 'text', msg || hint); put(els.toast, '.is-alert', !!msg); put(els.toast, 'hidden', msg || hint ? null : '');
    put(els.back, 'hidden', MFUI.touch && canCancel() && !DivineUI.holding() ? null : '');   // a selection has its own close button
    if (tipOwner && !els.tip.hidden) { if (tipOwner.isConnected) fillTip(); else hideTip(); }
  }
  // Tells the camera which edges are covered, and the panels how much room the hand of cards takes (docs/18).
  let measured = '', beside = -1;
  function layout(p) {
    const W = window.innerWidth, H = window.innerHeight, us = hudScale(), lw = W / us;
    const hand = !p.cards ? 0 : (lw < 700 ? 108 : Math.max(151, Math.max(82, Math.min(112, lw * 0.075)) * 1.5 + 6)) * us;
    put(root, '--hand', Math.round(hand) + 'px'); put(root, '--piles', Math.round((lw < 700 ? 88 : 160) * us) + 'px'); put(root, '--rest', Math.round((lw < 700 ? 86 : 138) * us) + 'px');
    const m = parts.roads.box, aside = m.hidden || MFPanels.moved(m) ? 0 : m.offsetWidth + Math.round(8 * us);   // the sheets open beside the small map, not on it
    if (aside !== beside) { beside = aside; put(root, '--map', aside + 'px'); MFPanels.all(); }
    const key = [W, H, dress].join('|'); if (key === measured) return;
    const top = parts.duel.box.getBoundingClientRect().bottom, dock = WorkshopUI.on() ? H : p.cards ? H - 150 * us : style() === 'cartes' ? parts.slots.box.getBoundingClientRect().top + 20 : els.dock.getBoundingClientRect().top;
    if (MFUI.selected || MFUI.placing) return;   // measured at rest, so that selecting never moves the view
    measured = key; setViewInsets(Math.max(0, top), Math.max(0, Math.min(H * 0.45, H - dock)));
  }

  /* --- Tooltips: hover, or a long press on a touch screen --- */
  function fillTip() {
    const t = tipOwner.dataset.tip || ''; if (!t) { hideTip(); return; }
    const cut = t.indexOf('\n'), art = tipOwner.dataset.art || '';   // a power shows its painting
    put(els.tip, '.is-art', !!art); if (art) { put(els.tipImg, 'src', art); put(els.tipImg, '--at', tipOwner.style.getPropertyValue('--at')); }
    put(els.tipTitle, 'text', cut < 0 ? t : t.slice(0, cut)); put(els.tipText, 'text', cut < 0 ? '' : t.slice(cut + 1));
  }
  function showTip(el) {
    tipOwner = el; if (!el.isConnected) { hideTip(); return; }
    fillTip(); if (!tipOwner) return;
    const t = els.tip; t.hidden = false; t.style.left = t.style.top = '0px';
    const a = el.getBoundingClientRect(), b = t.getBoundingClientRect(), m = 8;
    let y = a.top - b.height - m; if (y < m) y = Math.min(window.innerHeight - b.height - m, a.bottom + m);
    let x = a.left + a.width / 2 - b.width / 2;
    if (el.dataset.art) {   // beside the powers, or above them: never over the other cards
      const f = parts.faith.box.getBoundingClientRect(), beside = style() === 'cartes' && f.left - b.width - 2 * m > window.innerWidth / 2;
      x = beside ? f.left - b.width - 2 * m : f.right - b.width; y = beside ? f.bottom - b.height : f.top - b.height - 2 * m;
    }
    t.style.left = Math.max(m, Math.min(window.innerWidth - b.width - m, x)) + 'px'; t.style.top = Math.max(m, y) + 'px';
  }
  function hideTip() { clearTimeout(tipTimer); tipOwner = null; if (els.tip) els.tip.hidden = true; }

  /* --- Commands --- */
  const said = (o, ok) => order(o, (r) => { if (r.ok) ok(r); else refuse(tr(r.why)); });
  function castCap(i) {
    const e = MFUI.selected, c = creatureCaps(e)[i];
    if (!c || c.type !== 'activable' || !isMine(e) || MFUI.watch) return;
    if (!c.ready) { refuse(c.reason || tr('En charge')); return; }
    if (c.def.cible === 'self') said({ k: 'ability', u: e.id, id: c.def.id, x: e.x, y: e.y }, () => { Sound.cast(c.def.behavior); MFUI.abilityMode = null; });
    else enterAbilityMode(e, c.def.id);
  }
  const LESSON_LATER = ['stat', 'prod', 'muster', 'release', 'divup', 'powup', 'unlock'];   // orders the introduction leaves for its last lesson
  function act(name, id) {
    const p = player(), e = MFUI.selected;
    if (LESSON_LATER.indexOf(name) >= 0 && Tutorial.refuses(name, id)) return;
    if (name !== 'speed' && name !== 'emotes') closePace();
    if (name === 'style') { MFSettings.set('hudStyle', style() === 'cartes' ? 'bandeau' : 'cartes'); MFUI.buildMenu = false; }
    else if (name === 'hush') { if (!MFSettings.toggle('gorgonHush')) Sound.power('cri'); else Sound.select(); }   // given back: they say so at once
    else if (name === 'talks') { hideTip(); TalksUI.toggle(); }
    else if (name === 'emotes') { Emotes.toggle(); hideTip(); }
    else if (name === 'emote') Emotes.send(+id);
    else if (name === 'speed') { paceOpen = !paceOpen; hideTip(); }
    else if (name === 'pace') { if (world.duel) Duel.send({ k: 'pace', v: +id }, (r) => { if (!r.ok) refuse(tr(r.why)); }); else MFSettings.set('gameSpeed', +id); }
    else if (name === 'level') { hideTip(); levelView(); }
    else if (name === 'pause') MFUI.mode = 'pause';
    else if (name === 'back') backOrCancel();
    else if (name === 'bench') { hideTip(); backToWorkshop(); }
    else if (name === 'side') toggleControlledSide();
    else if (name === 'view') { if (!id) watchNext(); else if (world.war) watchPlayer({ seat: world.war.map.roads[world.road][id === 'left' ? 0 : 1] }); else watchPlayer({ side: id }); }
    else if (name === 'debug') { if (!MFSettings.toggle('debugTools')) MFSettings.set('debugSpells', false); Sound.select(); }   // closed: MAX goes off with it
    else if (name === 'max') toast(MFSettings.toggle('debugSpells') ? tr('MAX activé : cette partie ne compte pas') : tr('MAX désactivé'));
    else if (name === 'build') { if (MFUI.placing === id) cancelPlacing(); else startPlacing(id); }
    else if (name === 'power') {   // locked: the Sanctuary's sheet says how to open it
      if (powerUnlocked(p, +id)) tryDivineMode(+id); else { cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; setSelection(MFUI, [p.sanctuaire]); Sound.select(); }
    }
    else if (name === 'divine') DivineUI.toggle();
    else if (name === 'road') WarUI.go(+id); else if (name === 'camp') WarUI.goCamp(+id); else if (name === 'map-size') WarUI.grow(+id); else if (name === 'map-fold') WarUI.fold();
    else if (name === 'send') WarUI.send(+id);
    else if (name === 'skill') LineageUI.pick(id);
    else if (name === 'skills') LineageUI.fold(id);
    else if (name === 'tree') LineageUI.consult(id);
    else if (name === 'tree-of') LineageUI.turn(id);
    else if (name === 'tree-look') LineageUI.look(id);
    else if (name === 'tree-close') LineageUI.close();
    else if (name === 'perch') choosePerch();
    else if (name === 'sunset') said({ k: 'sunset' }, () => Sound.select());
    else if (name === 'raaim') said({ k: 'manual' }, (r) => Sound.divineToggle('ra_aim', r.manual));
    else if (name === 'lore') { loreOpen = !loreOpen; put(parts.sheet.b.book, 'aria-expanded', String(loreOpen)); }
    else if (name === 'fold') unfolded = !unfolded;
    else if (name === 'close') { MFUI.abilityMode = null; MFUI.selected = null; }
    else if (!e) return;
    else if (name === 'fragment') Harmony3D.press(e);
    else if (name === 'evolve') evolveSelection();
    else if (name === 'stat') said({ k: 'stat', b: e.id, stat: id }, () => Sound.upgrade());
    else if (name === 'prod') toggleWork(selectedDemeures(MFUI));
    else if (name === 'mend') toggleRepair(menders());
    else if (name === 'raze') raze();
    else if (name === 'move') { hideTip(); if (Move3D.mover()) Move3D.start(Move3D.mover()); }
    else if (name === 'sync') { const l = selectedDemeures(MFUI), on = !synced(l); said({ k: 'sync', ids: idsOf(l), on: on }, () => { Sound.select(); toast(!on ? tr('Chacune sort dès qu’elle est prête') : partners([]) < 2 ? tr('Réglez aussi une autre demeure : elles sortiront ensemble') : tr('Elles sortiront ensemble')); }); }
    else if (name === 'muster') order({ k: 'muster', b: e.id, n: musterStep(e.musterSize | 0, +id) });
    else if (name === 'release') order({ k: 'release', b: e.id }, (r) => { if (r.ok) { world.debugged = true; Sound.spawn(e.side); toast(tr('Créature sortie immédiatement')); } });
    else if (name === 'divup') said({ k: 'divine', track: id }, () => Sound.upgrade());
    else if (name === 'powup') said({ k: 'deepen', i: +id }, () => Sound.upgrade());
    else if (name === 'unlock') said({ k: 'unlock', i: +id }, () => Sound.upgrade());
    else if (name === 'cap') castCap(+id);
    lastRefresh = 0;
  }

  const els = {};
  function init() {
    root = document.createElement('div'); root.hidden = true;
    root.innerHTML = '<i id="mf-knell" data-n="0" aria-hidden="true"></i><section class="mfh-duel" data-part="duel"></section><section class="mfh-words" data-part="words" role="status"></section><div class="mfh-tools" data-part="tools"></div><section class="mfh-roads" data-part="roads"></section><div class="mfh-aside" data-part="aside"></div>'
      + '<div class="mfh-dock"><i class="mfh-frieze" aria-hidden="true"></i><section class="mfh-gold" data-part="gold"></section><section class="mfh-build"><div class="mfh-homes" data-part="homes"></div><div class="mfh-slots" data-part="slots"></div></section><section class="mfh-sheet" data-part="sheet"></section><section class="mfh-faith" data-part="faith"></section></div><section class="mfh-choice" data-part="choice"></section>'
      + `<aside class="mfh-lore" data-part="lore"></aside><section class="mfh-tree" data-part="tree"></section><section class="mfw" data-part="lab" aria-label="${esc(tr('Rééquilibrage'))}"></section><section class="mfw is-sheet" data-part="labsheet" aria-label="${esc(tr('Fiche de la sélection'))}"></section><section class="mfw is-time" data-part="labtime" aria-label="${esc(tr('Temps'))}"></section><section class="mfw is-game" data-part="labgame" aria-label="${esc(tr('Partie d’essai'))}"></section><section class="mfh-book" data-part="book" aria-label="${esc(tr('Arbres de compétences'))}"></section><button type="button" class="mfh-back" data-act="back" aria-label="${esc(tr('Retour / Annuler'))}" hidden>${svg(GLYPH.back)}</button><p class="mfh-toast" role="status" hidden></p><div class="mfh-tip" role="tooltip" hidden><img alt=""><b></b><p></p></div>`;
    root.querySelectorAll('[data-part]').forEach((box) => { parts[box.dataset.part].box = box; });
    const one = (s) => root.querySelector(s);
    Object.assign(els, { dock: one('.mfh-dock'), back: one('.mfh-back'), toast: one('.mfh-toast'), tip: one('.mfh-tip'), tipImg: one('.mfh-tip img'), tipTitle: one('.mfh-tip b'), tipText: one('.mfh-tip p') });
    // The pointer is on a panel: the canvas must not believe that it is still where it left it.
    root.addEventListener('pointerover', (e) => {
      MFUI.overHud = true; MFUI.mx = MFUI.my = -9999;
      const el = e.target.closest('[data-tip]');
      if (e.pointerType === 'touch' || el === tipOwner) return;
      hideTip(); if (el) { tipOwner = el; tipTimer = setTimeout(() => showTip(el), TIP_MS); }
    });
    root.addEventListener('pointermove', (e) => { MFUI.hudAt = e.pointerType === 'mouse' ? { mx: e.clientX, my: e.clientY } : null; });   // against the edge of the screen, the view still scrolls (cameraScroll, main3d.js)
    root.addEventListener('pointerout', (e) => {
      if (e.relatedTarget && root.contains(e.relatedTarget)) return;
      MFUI.overHud = false; MFUI.hudAt = null; if (e.pointerType === 'touch') return; hideTip();
      if (!e.relatedTarget && (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth - 1 || e.clientY >= window.innerHeight - 1)) setMouse(e);   // out of the window through a panel: as through the scene
    });
    root.addEventListener('pointerdown', (e) => {
      Sound.resume(); held = false; clearTimeout(holdTimer);
      if (e.pointerType !== 'touch') { hideTip(); return; }
      const el = e.target.closest('[data-tip]'); hideTip();
      if (el) holdTimer = setTimeout(() => { held = true; showTip(el); }, HOLD_MS);
    });
    for (const t of ['pointerup', 'pointercancel']) root.addEventListener(t, (e) => { clearTimeout(holdTimer); if (e.pointerType === 'touch') { MFUI.overHud = false; if (held) setTimeout(hideTip, 1200); } });
    const cardOf = (e) => (style() === 'cartes' && !player().cards ? e.target.closest('.mfh-slot') : null);
    root.addEventListener('mousedown', (e) => {
      if (e.target.closest('.mfw input, .mfw select, .mfw summary')) return;   // fields to type in (js3d/workshop-ui.js)
      if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.mfw')) document.activeElement.blur();   // the number typed is taken
      e.preventDefault();   // a click does not take the keyboard focus: Space stays a game key
      const c = e.button === 0 && !held && cardOf(e); if (c) { hideTip(); setMouse(e); Cards3D.take(c.dataset.id); }   // then main3d.js: move, release
    });
    // Finger: sliding a card upwards drags it, a tap or a long press keep their meaning.
    let finger = null;
    root.addEventListener('touchstart', (e) => { const c = e.touches.length === 1 && cardOf(e); finger = c ? { id: c.dataset.id, x: e.touches[0].clientX, y: e.touches[0].clientY, drag: false } : null; }, { passive: true });
    root.addEventListener('touchmove', (e) => {
      if (!finger) return;
      const t = e.touches[0]; e.preventDefault();
      if (!finger.drag && finger.y - t.clientY > 12) { finger.drag = true; held = false; clearTimeout(holdTimer); hideTip(); touchPt({ clientX: finger.x, clientY: finger.y }); Cards3D.take(finger.id); }
      if (finger.drag) { MFUI.overHud = false; touchPt(t); Cards3D.move(); }
    }, { passive: false });
    // A second finger moves the view (main3d.js): the first one no longer holds a card, nor waits for a tooltip.
    window.addEventListener('touchstart', (e) => { if (e.touches.length < 2) return; clearTimeout(holdTimer); held = false; hideTip(); if (finger && finger.drag) { Cards3D.cancel(); MFUI.mx = MFUI.my = -9999; } finger = null; }, { capture: true, passive: true });
    const lift = (e) => { if (!finger) return; const drag = finger.drag; finger = null; if (!drag) return; e.preventDefault(); if (e.type === 'touchend') Cards3D.up(); else Cards3D.cancel(); MFUI.mx = MFUI.my = -9999; };
    root.addEventListener('touchend', lift, { passive: false }); root.addEventListener('touchcancel', lift, { passive: false });
    root.addEventListener('contextmenu', (e) => { e.preventDefault(); if (canCancel()) backOrCancel(); });
    root.addEventListener('wheel', (e) => { if (e.target.closest('.mfw, .mfh-text, .mfh-lore, .mfh-book, .mfh-slots.is-scroll')) return; e.preventDefault(); setZoom(zoom * (e.deltaY > 0 ? 1.08 : 0.92)); }, { passive: false });
    root.addEventListener('click', (e) => {
      if (held) { held = false; return; }   // that was a long press: it showed the tooltip
      if (DivineUI.click(e)) { lastRefresh = 0; return; }
      if (e.detail && cardOf(e)) return;   // pointer: already handled on press and release (keyboard clicks have no detail)
      const b = e.target.closest('[data-act]'); if (b) { if (b.dataset.act === 'take') { DivineUI.take(+b.dataset.id, e.detail && e.pointerType !== 'touch' ? e : null); lastRefresh = 0; } else act(b.dataset.act, b.dataset.id); }
    });
    WorkshopUI.init(root, put);
    document.body.appendChild(root);
    window.addEventListener('pointerdown', (e) => { if ((paceOpen || Emotes.opened()) && !(e.target.closest && e.target.closest('.mfh-pace, .mfh-emotes'))) closePace(); }, true);
    DivineUI.init({ root: () => root, put, esc, fill, pips, close: svg(GLYPH.close), tip: (p, i) => powerTip(p, i, true), dirty: () => { lastRefresh = 0; }, laid: flash });
  }
  /* A power has just been laid: its place shines once. */
  function flash(slot) { lastRefresh = 0; setTimeout(() => { const el = root.querySelector(`.mfh-altar [data-slot="${slot}"]`); if (el) { el.classList.add('is-new'); setTimeout(() => el.classList.remove('is-new'), 900); } }, REFRESH_MS * 2); }
  return {
    init, sync, style, closePace,
    powerAt: (n) => { const i = cellsOf(player())[n]; return i >= 0 ? i : -1; },   // the power of a place of the altar, for its key
    /* Where something `w` wide fits under the buttons at the top right: left of the sheet, the story or the map that are there, or under them when the screen is too narrow. */
    under: (w) => {
      const W = window.innerWidth, tools = parts.tools.box.getBoundingClientRect(), top = tools.bottom + 8, m = W - tools.right;
      const there = [parts.sheet.box, parts.sheet.box.querySelector('.mfh-corner'), parts.lore.box, parts.roads.box, parts.tools.b.talk].filter(Boolean).map((e) => e.getBoundingClientRect())
        .filter((r) => r.width && r.height && r.top < top + 120 && r.bottom > top).sort((p, q) => q.right - p.right);
      let end = W - m, low = top; for (const r of there) if (r.right > end - w && r.left < end) { end = r.left - 8; low = Math.max(low, r.bottom + 8); }   // one after the other: moved away from the sheet, it would come over its buttons
      return end - w >= 8 ? { top, right: W - end } : { top: low, right: m };
    },
    altarWidth: () => (parts.faith.box && !parts.faith.box.hidden ? parts.faith.box.offsetWidth : 0),
    ladderOf: (sky, i) => ladderText(FACTIONS[sky].powers[i], 0),
    powerText: (i) => powerTip(player(), i, true),
    powerOf: (sky, i) => powerTip(makePlayer('left', false, sky), i, true),   // outside a match: the deck screen
    cardSize: () => { const c = root && root.querySelector('.mfh-slot'); return { w: c ? c.offsetWidth : 158, h: c ? c.offsetHeight : 236 }; },
    // A HUD button has the keyboard focus (reached with Tab): Enter and Space belong to it.
    focused: () => !!root && !root.hidden && root.contains(document.activeElement),
  };
})();
