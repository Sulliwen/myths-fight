/* =====================================================================
 * Myths Fight 3D — friends-ui.js
 * « Vos amis » (docs/26): the page, the friends to invite in the online lobby and in a room, and the invitation that shows over the menus. What is known of them is in js/friends.js.
 * Shown by js/menu-ui.js (screen 'amis'), which sends here the actions 'fr-…'. News arrives every few seconds: only the pieces marked data-fr-part are drawn again, so that nobody loses what they are typing.
 * ===================================================================== */
const FriendsUI = (function () {
  const { esc, fill } = MFMenu, number = (n) => n.toLocaleString(MFI18N.getLang());
  let from = 'menu', typed = '', said = '', bad = false, busy = false, sure = '';   // from: the page to go back to ; said: answer under the form, bad when it is a refusal ; sure: the friend about to be removed
  let code = '', kind = '', queue = [], out = false, open = false;   // code, kind: of the room waiting for players, '' without one ; queue: friends to invite once it exists ; out: someone was invited there ; open: the list of friends in the room
  const SEEN = 4000; let asked = -SEEN;   // ms between two questions about the matches one can watch, while the friends are on screen
  let box = null, shown = '', rung = '', told = '';   // the invitation on screen ; the last one that was heard ; the message shown in the middle of a game

  const line = (d, w) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${w || 2.6}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const EYE = line('<path d="M2 12C5 6.5 8.4 4 12 4s7 2.5 10 8c-3 5.5-6.4 8-10 8s-7-2.5-10-8z"/><circle cx="12" cy="12" r="3.3"/>');
  const PEOPLE = '<circle cx="17" cy="15" r="7.5"/><path d="M3 40c0-10 6-15.5 14-15.5S31 30 31 40z"/><path d="M29.5 21.3A7 7 0 1 0 28 8.6a11 11 0 0 1 1.5 12.7zM34 40h11c0-9-5-14-12-14.2A17 17 0 0 1 34 40z"/>';
  const SIGN = `<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor">${PEOPLE}</svg>`, CROSS = line('<path d="M6 6L18 18M18 6L6 18"/>'), CHECK = line('<path d="M4.5 12.5L10 18L20 6.5"/>', 3), SEND = line('<path d="M3.5 11.5L20.5 4L14.5 20.5L11 13.5Z"/><path d="M11 13.5L20.5 4"/>', 2.2), PLUS = line('<path d="M12 4V20M4 12H20"/>', 3);
  const key = (act, id, label, icon, cls) => `<button type="button" class="mfo-key${cls ? ' ' + cls : ''}" data-act="${act}" data-id="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}">${icon}</button>`;
  const kindName = (k) => (WarUI.KINDS.find((o) => o[0] === k) || [])[1] || '';
  const invites = (c) => (kindName(c.kind) ? fill(tr('{0} vous invite à une partie {1}'), c.name, kindName(c.kind)) : fill(tr('{0} vous invite à un duel'), c.name));
  const why = (r) => ({ bad: tr('Aucun joueur ne porte ce nom.'), self: tr("C'est votre propre nom."), full: tr("Vous avez atteint le nombre maximum d'amis."), many: tr('Trop de vos demandes attendent encore une réponse.'), busy: tr('Trop de demandes. Réessayez dans une minute.'), auth: tr('Reconnectez-vous à votre compte.') })[r.no] || tr('Impossible de joindre le serveur.');

  /* --- One player on a line --- */
  const row = (p, state, acts, cls) => `<li${cls ? ` class="${cls}"` : ''}>${MFFaces.img(MFFriends.face(p))}<div><b>${esc(p.name)}${p.tester ? TesterUI.sign() : ''}</b><small>${esc(state)}</small></div>${acts}</li>`;
  const sorted = () => MFFriends.get().friends.slice().sort((a, b) => ['menu', 'game', ''].indexOf(a.on) - ['menu', 'game', ''].indexOf(b.on) || a.name.localeCompare(b.name));
  const there = (f) => ({ menu: tr('En ligne'), game: tr('En partie') })[f.on] || tr('Hors ligne');
  function friend(f, keep) {
    const c = code && MFFriends.get().called.find((o) => o.name === f.name && o.code === code), going = queue.indexOf(f.name) >= 0;
    if (keep && sure === f.name) return row(f, fill(tr('Retirer {0} de vos amis ?'), f.name), key('fr-remove', f.name, tr('Retirer'), CHECK, 'is-bad') + key('fr-keep', f.name, tr('Garder'), CROSS), 'is-sure');
    const seen = code ? '' : MFTalks.playing(f.name), look = seen ? key('fr-watch', f.name, fill(tr('Regarder la partie de {0}'), f.name), EYE, 'is-go') : '';
    const can = code || MFProgress.unlocked('multi'), call = seen ? look : !can ? '' : c || going ? '' : key('fr-invite', f.name, fill(tr('Inviter {0}'), f.name), SEND, 'is-go');
    return row(f, c && c.no ? tr('Pas disponible') : c || going ? tr('Invitation envoyée') : there(f), (keep ? TalksUI.keys(f) : '') + call + (keep ? key('fr-ask', f.name, fill(tr('Retirer {0}'), f.name), CROSS) : ''), f.on ? 'is-' + f.on : '');
  }
  const list = (html) => `<ul class="mfo-list" tabindex="0">${html}</ul>`;
  const waits = () => `<p role="status">${esc(MFFriends.failed() ? tr('Impossible de joindre le serveur.') : tr('Chargement…'))}</p>`;
  const go = (text) => `<button type="button" class="mfm-second" data-act="fr-open">${SIGN}${esc(text)}</button>`;

  /* In a few words, for the portrait of the main menu. `asks`: how many wait for an answer. */
  function state() {
    const o = MFFriends.get(), n = o.asks.length, c = Duel.view().room ? [] : o.calls, on = o.friends.filter((f) => f.on).length;
    return { asks: n + c.length, text: !MFFriends.known() ? '' : c.length ? invites(c[0]) : n ? (n > 1 ? fill(tr('{0} demandes'), n) : tr('1 demande')) : on ? fill(tr('{0} en ligne'), on) : o.friends.length ? tr('Personne en ligne') : '' };
  }

  /* --- Pieces drawn again when something changes --- */
  const PARTS = {
    said: () => `<p class="${bad ? 'is-bad' : ''}" role="status">${esc(said)}</p>`,
    asks: () => { const o = MFFriends.get();
      return (o.asks.length ? `<h2>${esc(tr('Demandes reçues'))}</h2>${list(o.asks.map((p) => row(p, tr('Veut être votre ami'), key('fr-yes', p.name, fill(tr('Accepter {0}'), p.name), CHECK, 'is-go') + key('fr-no', p.name, fill(tr('Refuser {0}'), p.name), CROSS))).join(''))}` : '')
        + (o.sent.length ? `<h2>${esc(tr('Demandes envoyées'))}</h2>${list(o.sent.map((p) => row(p, tr('En attente de sa réponse'), key('fr-no', p.name, tr('Annuler la demande'), CROSS))).join(''))}` : ''); },
    pals: () => { if (!MFFriends.known()) return waits(); const l = sorted();
      return l.length ? list(l.map((f) => friend(f, true)).join('')) : `<p>${esc(tr("Personne pour l'instant. Demandez son nom de joueur à un ami, et ajoutez-le ici."))}</p>`; },
    /* In the online lobby, before there is a room. */
    lobby: () => {
      if (!MFFriends.available()) return `<p>${esc(tr('Avec un compte, ajoutez vos amis et invitez-les sans code ni lien.'))}</p><button type="button" class="mfm-second" data-act="account">${esc(tr('Rejoindre les Dieux'))}</button>`;
      if (!MFFriends.known()) return waits(); const l = sorted(), n = MFFriends.get().asks.length, more = n ? (n > 1 ? fill(tr("{0} demandes d'ami"), n) : tr("1 demande d'ami")) : tr('Ajouter un ami');
      return (l.length ? list(l.map((f) => friend(f)).join('')) : `<p>${esc(tr('Ajoutez vos amis par leur nom de joueur, puis invitez-les sans code ni lien.'))}</p>`) + go(more);
    },
    /* In a room that still has a place. */
    pick: () => { const l = sorted(); if (!code || !l.length) return '';
      return `<button type="button" class="mfm-second mfo-open" data-act="fr-pick" aria-expanded="${open}" data-tip="${esc(tr('Inviter un ami'))}" aria-label="${esc(tr('Inviter un ami'))}">${SIGN}</button>${open ? list(l.map((f) => friend(f)).join('')) : ''}`; },
  };
  const part = (id) => `<div class="mfo-${id}" data-fr-part="${id}">${PARTS[id]()}</div>`;
  function draw() {
    MeUI.update();
    document.querySelectorAll('[data-fr-part]').forEach((e) => {
      const html = PARTS[e.dataset.frPart](); if (e.frWas === html || (e.frWas === undefined && e.innerHTML === html)) return;
      const a = e.contains(document.activeElement) ? document.activeElement.dataset : null, top = (e.querySelector('.mfo-list') || {}).scrollTop || 0; e.innerHTML = e.frWas = html;
      const l = e.querySelector('.mfo-list'); if (l) l.scrollTop = top;
      if (a) { const all = [...e.querySelectorAll('button')], b = all.find((o) => o.dataset.act === a.act && o.dataset.id === a.id) || all.find((o) => o.dataset.id === a.id) || all[0]; if (b) b.focus({ preventScroll: true }); }   // keyboard users keep their place
    });
  }

  /* --- What the player does --- */
  function tell(text, no) { said = text; bad = !!no; draw(); }
  async function run(ask, done) { if (busy) return; busy = true; const r = await ask(); busy = false; if (r.no) { tell(why(r), true); if (MFUI.mode !== 'amis') toast(why(r)); } else if (done) done(r); draw(); }
  function submit() {
    const name = typed.trim(); if (!MFAccount.goodName(name)) { tell(tr('Le nom doit avoir 3 à 16 lettres ou chiffres.'), true); return; }
    run(() => MFFriends.add(name), (r) => { typed = ''; const i = document.getElementById('mfo-name'); if (i) i.value = ''; tell(fill(r.state === 'friends' ? tr('{0} et vous êtes amis.') : tr('Demande envoyée à {0}.'), r.name)); });
  }
  async function send(name) { out = true; const r = await MFFriends.invite(name, code, kind); if (r.no) toast(why(r)); draw(); }
  /* Without a room, opens one first: the mode is the one chosen in the lobby. */
  function invite(name, mode) {
    if (code) { send(name); return; }
    if (queue.indexOf(name) < 0) queue.push(name); if (Duel.view().room) return;
    MFUI.mode = 'multi'; Duel.host(mode);
  }

  /* --- The invitation, over the menus --- */
  const OPEN = ['accueil', 'fresque', 'choix', 'multi', 'amis', 'profil', 'empyree', 'options', 'codex', 'histoire', 'guide', 'decks', 'collection', 'lignee', 'defis', 'journal', 'sable', 'pause', 'fin'];   // screens it may cover: nothing there can be lost by leaving
  function join(c) {
    if (Duel.watching()) Duel.leave(); else if (inGame()) { MFResume.save(world); MFMenu.recheck(); }   // offered again at the menu, unless the online game begins
    MFFriends.answer(c.name, true); MFUI.mode = 'multi'; Duel.join(c.code);
  }
  function call() {
    const watch = Duel.watching(), c = Duel.view().room && !watch ? null : MFFriends.get().calls[0], id = c ? c.name + c.code : '', free = !!c && !MFIntro.playing() && !bestiaireOpen() && !DeckLesson.active() && OPEN.indexOf(MFMenu.screen()) >= 0;
    if (c && rung !== id) { rung = id; Sound.quest('open'); if (!free) { MFUI.toastMsg = told = fill(tr('{0} vous invite à jouer. Répondez depuis la pause ou le menu.'), c.name); MFUI.toastT = 6; } }
    const now = free ? id + inGame() + MFI18N.getLang() : ''; if (now === shown) return; shown = now;
    if (!box) {
      box = document.createElement('aside'); box.className = 'mfo-call'; box.setAttribute('role', 'alert'); document.body.appendChild(box);
      box.addEventListener('click', (e) => { const b = e.target.closest('button'), o = MFFriends.get().calls[0]; if (!b || !o) return; Sound.resume(); if (b.dataset.yes) join(o); else MFFriends.answer(o.name, false); });
    }
    box.hidden = !free; if (!free) return; if (told && MFUI.toastMsg === told) MFUI.toastT = 0;   // said better here
    const f = MFFriends.get().friends.find((o) => o.name === c.name) || c;
    box.innerHTML = `${MFFaces.img(MFFriends.face(f))}<p><b>${esc(invites(c))}</b>${inGame() && !watch ? `<small>${esc(tr('Votre partie en cours s’arrêtera si vous jouez avec cet ami.'))}</small>` : ''}</p><button type="button" class="mfo-join" data-yes="1">${esc(tr('Rejoindre'))}</button><button type="button" class="mfo-key" title="${esc(tr('Pas maintenant'))}" aria-label="${esc(tr('Pas maintenant'))}">${CROSS}</button>`;
  }
  const NAME = document.title;
  const title = () => { const c = document.hidden && MFFriends.get().calls[0], t = c ? invites(c) : document.hidden ? TalksUI.title() : '', now = t ? t + ' · ' + NAME : NAME; if (document.title !== now) document.title = now; };   // seen on the tab, from another one

  return {
    init: function () {
      MFFriends.init({ server: Duel.http(), playing: () => MFUI.mode === 'play' || Duel.on(), heard: () => { title(); draw(); } });
      document.addEventListener('visibilitychange', title);
    },
    /* At each image. */
    sync: function () {
      if ((MFUI.mode === 'amis' || MFUI.mode === 'multi') && performance.now() - asked > SEEN && MFFriends.get().friends.length && MFTalks.seen()) asked = performance.now();
      const r = Duel.view().room, now = r && r.side && !r.watch && !Duel.on() ? r.code : '';
      if (now !== code) {   // a room opens, closes, or its game begins
        if (code && out) { out = false; MFFriends.withdraw(); }
        code = now; kind = code ? r.war || '' : ''; open = false; if (code) { const l = queue; queue = []; l.forEach(send); } draw();
      }
      if (!r && queue.length) { queue = []; draw(); }
      call();
    },
    redraw: draw,
    open: function (mode) { from = mode === 'multi' ? mode : 'menu'; said = ''; sure = ''; MFFriends.look(); }, from: () => from,
    state: state, retitle: title,
    lobby: () => (MFAccount.available() ? `<section class="mfm-panel mfo-panel"><h2>${esc(tr('Inviter un ami'))}</h2>${part('lobby')}</section>` : ''),
    /* `full`: every place is taken. */
    pick: (full) => (full || !MFFriends.available() ? '' : part('pick')),
    input: function (el) { typed = el.value; if (said) tell(''); }, submit: submit,
    act: function (name, id, mode) {
      if (name === 'fr-pick') { open = !open; draw(); }
      else if (name === 'fr-invite') invite(id, mode);
      else if (name === 'fr-watch') { const c = MFTalks.playing(id); if (c) { MFUI.mode = 'multi'; Duel.spectate(c); } }
      else if (name === 'fr-yes') run(() => MFFriends.add(id), (r) => tell(fill(tr('{0} et vous êtes amis.'), r.name)));
      else if (name === 'fr-no') run(() => MFFriends.remove(id), () => tell(''));
      else if (name === 'fr-ask' || name === 'fr-keep') { sure = name === 'fr-ask' ? id : ''; draw(); }
      else if (name === 'fr-remove') { sure = ''; run(() => MFFriends.remove(id)); }
    },
    page: function () {
      const name = MFAccount.name(), head = `<div class="mfm-bg"><img src="assets/ui/menus/bg-compte.jpg" alt="" draggable="false"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Vos amis'))}</h1></header><main class="mff">`;
      if (!name) return head.replace('class="mff"', 'class="mff is-alone"') + `<section class="mfm-panel">${PARTS.lobby()}</section></main></div>`;
      return head + `<section class="mfm-panel mfo-ask"><h2>${esc(tr('Ajouter un ami'))}</h2><form class="mfo-add" novalidate><label for="mfo-name">${esc(tr('Son nom de joueur'))}</label><div><input type="text" id="mfo-name" data-act="fr-name" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(typed)}"><button class="mfm-play" title="${esc(tr('Envoyer la demande'))}" aria-label="${esc(tr('Envoyer la demande'))}">${PLUS}</button></div></form>${part('said')}`
        + `<p>${fill(esc(tr('Votre nom à lui donner : {0}')), `<b class="mfo-me">${esc(name)}</b>`)}</p>${part('asks')}<p class="is-hint">${esc(tr("Vos amis voient votre nom, votre icône, si vous êtes en ligne ou en partie, et peuvent regarder vos parties en ligne si l'hôte le permet."))}</p></section>`
        + `<section class="mfm-panel mfo-pals-box"><h2>${esc(tr('Vos amis'))}${TalksUI.head()}</h2>${part('pals')}</section></main></div>`;
    },
  };
})();
