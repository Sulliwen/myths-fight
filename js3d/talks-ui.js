/* =====================================================================
 * Myths Fight 3D — talks-ui.js
 * Messages and calls (docs/26): a panel on the left edge, over the menus and over a game, and beside it what comes in: a call, a message, the call under way. What is said is in js/talks.js, the voices in js/voice.js.
 * It lives outside the pages of js/menu-ui.js, so that changing page never loses what is being written. Only the pieces marked data-tk that have changed are drawn again. Actions: 'tk-…'.
 * ===================================================================== */
const TalksUI = (function () {
  const { esc, fill } = MFMenu, RING = 40000, EVERY = 4000, SHOWN = 6000, ALONE = [45000, 12000];   // ms: a call rings ; between two rings ; a message stays on screen ; alone in a call between two, before an answer and after
  let view = '', id = '', back = 'list', said = '', bad = false, busy = false, sure = '', title = '', picked = [], older = false, among = false, smile = false;   // smile: the emoji are open ; view: '' closed, 'list', 'thread', 'people' or 'new' ; id: of the conversation ; sure: member about to be removed, '*' to leave ; among: during a match, write only to one's friends
  let panel = null, page = null, dock = null, news = null, rung = 0, chimed = 0, alone = 0, answered = false, focusWas = null;   // news: { id, line, until }
  const drafts = new Map();   // id → what is being written

  const line = (d, w) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${w || 2.2}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const TALK = line('<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9.2h8M8 12.4h5"/>'), PHONE = line('<path d="M6.5 3.5l3 .8 1 4-2.2 1.8c1.1 2.4 3 4.4 5.5 5.5l1.9-2.2 4 1 .8 3c-.3 1.9-1.7 3.1-3.5 3.1C9.8 20.5 3.5 14.2 3.5 7c0-1.8 1.2-3.2 3-3.5z"/>'),
    DOWN = line('<path d="M3.5 14.5c4.7-4.8 12.3-4.8 17 0l-2.3 2.6-3.7-1.4v-2.5a10 10 0 0 0-5 0v2.5l-3.7 1.4z"/>'), MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', MUTED = line(MIC + '<path d="M4 4L20 20"/>'), OPENMIC = line(MIC),
    CROSS = line('<path d="M6 6L18 18M18 6L6 18"/>', 2.6), CHECK = line('<path d="M4.5 12.5L10 18L20 6.5"/>', 3), PLUS = line('<path d="M12 4V20M4 12H20"/>', 3), BACK = line('<path d="M19 12H5M11 5.5L4.5 12L11 18.5"/>', 2.6), SEND = line('<path d="M3.5 11.5L20.5 4L14.5 20.5L11 13.5Z"/><path d="M11 13.5L20.5 4"/>'),
    ALL = line('<circle cx="12" cy="12" r="8.7"/><path d="M3.5 12h17M12 3.3c5 5 5 12.4 0 17.4M12 3.3c-5 5-5 12.4 0 17.4"/>', 1.9), HEART = line('<path d="M12 20C5.5 15.5 3.5 12.300 3.5 9.100 3.500 4.300 9.500 3 12 7.500 14.500 3 20.500 4.300 20.500 9.100c0 3.200-2 6.400-8.500 10.900z"/>'),
    GROUP = line('<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c0-4 2.7-6.3 6.5-6.3s6.5 2.3 6.5 6.3M16 5.3a3.4 3.4 0 0 1 0 6.4M18 13.7c2.2.9 3.5 2.9 3.5 5.8"/>'), OUT = line('<path d="M10 4H4.5v16H10M9.5 12H20M15.5 7.5L20 12L15.5 16.5"/>');
  const key = (act, i, label, icon, cls) => `<button type="button" class="mfy-key${cls ? ' ' + cls : ''}" data-act="${act}" data-id="${esc(i)}" title="${esc(label)}" aria-label="${esc(label)}">${icon}</button>`;
  const why = (r) => ({ fast: tr('Vous écrivez trop vite. Attendez un instant.'), bad: tr("Cette conversation n'est plus ouverte."), many: tr('Vous êtes déjà dans trop de groupes.'), full: tr('Ce groupe est complet.'), data: tr('Ce message est vide ou trop long.'), busy: tr('Trop de demandes. Réessayez dans une minute.'), auth: tr('Reconnectez-vous à votre compte.') })[r.no] || tr('Impossible de joindre le serveur.');

  /* --- Who and what --- */
  const me = () => MFAccount.name(), pals = () => MFFriends.get().friends, pal = (n) => pals().find((f) => f.name === n), isGroup = (i) => i[0] === '#', isMatch = (i) => i === MFTalks.MATCH, many = (i) => isGroup(i) || isMatch(i);
  function face(name, t) { if (name === me()) return MFAccount.face(); const f = pal(name); if (f) return MFFriends.face(f); const m = t && t.members && t.members.find((o) => o.name === name); return MFFaces.of(name, m ? m.face : ''); }
  const others = (t) => (t.members || []).filter((m) => m.name !== me());
  const nameOf = (i) => { if (isMatch(i)) return tr('La partie'); if (!isGroup(i)) return i.slice(1); const t = MFTalks.find(i); return !t ? tr('Groupe') : t.title || others(t).map((m) => m.name).join(', ') || tr('Groupe'); };
  const there = (n) => { const f = pal(n), s = f ? { menu: tr('En ligne'), game: tr('En partie') }[f.on] || tr('Hors ligne') : ''; return MFTalks.muted(n) ? (s ? s + ' · ' : '') + tr('muet') : s; };
  const faces = (i) => { const t = MFTalks.find(i); return many(i) ? `<span class="mfy-many">${others(t || {}).slice(0, 2).map((m) => MFFaces.img(face(m.name, t))).join('') || GROUP}</span>` : MFFaces.img(face(i.slice(1))); };
  const words = (l) => (l.call ? (l.by === me() ? tr('Vous avez appelé') : fill(tr('{0} a appelé'), l.by)) : l.text);
  const lang = () => MFI18N.getLang(), hour = (at) => new Date(at).toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }), day = (at) => new Date(at).toDateString();
  const when = (at) => (day(at) === day(Date.now()) ? hour(at) : new Date(at).toLocaleDateString(lang(), { day: 'numeric', month: 'short' }));
  const inIt = (c) => c.who.some((w) => w.name === me()), rings = (i, c) => !c.hush && !inIt(c) && !MFTalks.muted((c.who[0] || {}).name) && Date.now() - c.at < RING;
  const ringing = () => [...MFTalks.calls()].filter(([i, c]) => rings(i, c)).map(([i]) => i);
  /* The conversations, the last used first, then the friends one has not written to yet, those who are here first. */
  function everyone() { const l = MFTalks.list().filter((t) => !t.name || pal(t.name)).map((t) => MFTalks.idOf(t)); if (MFTalks.find(MFTalks.MATCH)) l.unshift(MFTalks.MATCH); return l.concat(pals().filter((f) => l.indexOf('@' + f.name) < 0).sort((a, b) => !!b.on - !!a.on || a.name.localeCompare(b.name)).map((f) => '@' + f.name)); }

  /* Who else can be spoken to in the match. */
  const company = (t) => others(t || {}).map((m) => m.name + (MFTalks.muted(m.name) ? ' (' + tr('muet') + ')' : '')).join(', ') || tr("Aucun autre joueur connecté à un compte");

  /* --- Pieces of the panel --- */
  function row(i) {
    const t = MFTalks.find(i), c = MFTalks.call(i), n = t && !(!many(i) && MFTalks.muted(i.slice(1))) ? t.unread : 0, l = t && t.last && !MFTalks.muted(t.last.by) && t.last, small = c ? tr('Appel en cours') : l ? (many(i) && !l.call && l.by !== me() ? l.by + ' : ' : '') + words(l) : isMatch(i) ? company(t) : isGroup(i) ? fill(tr('{0} membres'), (t.members || []).length) : there(i.slice(1));
    return `<li class="${n ? 'is-new' : ''}${c ? ' is-call' : ''}"><button type="button" class="mfy-row" data-act="tk-open" data-id="${esc(i)}">${faces(i)}<span><b>${esc(nameOf(i))}</b><small>${esc(small)}</small></span>${l ? `<time>${esc(when(l.at))}</time>` : ''}${n ? `<i>${n > 99 ? '99+' : n}</i>` : ''}</button>${phone(i)}</li>`;
  }
  const phone = (i) => (isMatch(i) || MFVoice.on() === i ? '' : MFTalks.call(i) ? key('tk-call', i, tr("Rejoindre l'appel"), PHONE, 'is-live') : key('tk-call', i, fill(tr('Appeler {0}'), nameOf(i)), PHONE));
  const aim = (to, label, icon) => key('tk-aim', to, label, icon, among === (to === 'friends') ? 'is-go' : '').replace('<button ', `<button aria-pressed="${among === (to === 'friends')}" `);
  const PARTS = {
    /* What a command may be about, offered as soon as « / » is typed: on a phone, a touch is enough. */
    hint: () => { const t = (drafts.get(id) || '').trimStart(); if (view !== 'thread' || t[0] !== '/') return ''; const l = around(), chip = (c, n) => `<button type="button" data-act="tk-cmd" data-id="${esc(c + ' ' + n)}">/${c} ${esc(n)}</button>`, all = l.filter((n) => !MFTalks.muted(n)).map((n) => ['mute', n]).concat(MFTalks.mutes().map((n) => ['unmute', n])).filter(([c, n]) => ('/' + c + ' ' + n).toLowerCase().startsWith(t.toLowerCase())).slice(0, 8); return all.length ? all.map(([c, n]) => chip(c, n)).join('') : `<p>${esc(HELP())}</p>`; },
    said: () => (said ? `<p class="${bad ? 'is-bad' : ''}" role="status">${esc(said)}</p>` : ''),
    list: () => { const l = everyone(); if (!MFTalks.known() || !MFFriends.known()) return `<p>${esc(tr('Chargement…'))}</p>`; return l.length ? `<ul>${l.map(row).join('')}</ul>` : `<p>${esc(tr('Ajoutez des amis pour leur écrire et les appeler.'))}</p>`; },
    head: () => { const n = isMatch(id) ? company(MFTalks.find(id)) : isGroup(id) ? '' : there(id.slice(1)); return `${faces(id)}<h2>${esc(nameOf(id))}${n ? `<small>${esc(n)}</small>` : ''}</h2>${phone(id)}${isMatch(id) ? aim('all', tr('Écrire à toute la partie'), ALL) + aim('friends', tr('Écrire à vos amis seulement'), HEART) : ''}${isGroup(id) ? key('tk-people', id, tr('Membres du groupe'), GROUP) : ''}`; },
    lines: () => {
      const t = MFTalks.thread(id); if (!t || !t.known) return `<p>${esc(t && t.failed ? tr('Impossible de joindre le serveur.') : tr('Chargement…'))}</p>`;
      if (!t.lines.length) return `<p>${esc(tr('Rien encore. Écrivez le premier message.'))}</p>${isMatch(id) ? `<p>${esc(tr('Les messages de la partie ne sont pas gardés.'))}</p>` : ''}`; let html = t.more ? `<button type="button" class="mfy-more" data-act="tk-older">${esc(tr('Messages plus anciens'))}</button>` : '', was = null; const talk = MFTalks.find(id);
      for (const l of t.lines) {
        if (many(id) && MFTalks.muted(l.by)) continue;
        if (!was || day(was.at) !== day(l.at)) { html += `<h3>${esc(new Date(l.at).toLocaleDateString(lang(), { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>`; was = null; }
        const mine = l.by === me(), next = was && was.by === l.by && !was.friends === !l.friends && !was.call && !l.call && l.at - was.at < 300000;
        html += l.call ? `<p class="mfy-rang">${PHONE}${esc(words(l))} <time>${esc(hour(l.at))}</time></p>` : `<div class="mfy-line${mine ? ' is-mine' : ''}${next ? ' is-next' : ''}">${mine || next ? '' : MFFaces.img(face(l.by, talk))}<div>${next || !many(id) || (mine && !l.friends) ? '' : `<b>${esc([mine ? '' : l.by, l.friends ? tr('amis seulement') : ''].filter(Boolean).join(' · '))}</b>`}<p${BIG.test(l.text) ? ' class="is-big"' : ''}>${esc(l.text)}</p><time>${esc(hour(l.at))}</time></div></div>`; was = l;
      } return html;
    },
    people: () => {
      const t = MFTalks.find(id); if (!t) return ''; const free = pals().filter((f) => !t.members.some((m) => m.name === f.name)), li = (n, acts, note) => `<li>${MFFaces.img(face(n, t))}<span><b>${esc(n)}</b>${note ? `<small>${esc(note)}</small>` : ''}</span>${acts}</li>`;
      return `<h3>${esc(fill(tr('{0} membres'), t.members.length))}</h3><ul>${t.members.map((m) => (sure === m.name ? li(m.name, key('tk-remove', m.name, tr('Retirer'), CHECK, 'is-bad') + key('tk-keep', '', tr('Garder'), CROSS), tr('Retirer du groupe ?')) : li(m.name, t.mine && m.name !== me() ? key('tk-ask', m.name, fill(tr('Retirer {0}'), m.name), CROSS) : '', m.name === me() ? tr('Vous') : ''))).join('')}</ul>`
        + (free.length ? `<h3>${esc(tr('Ajouter un ami'))}</h3><ul>${free.map((f) => li(f.name, key('tk-add', f.name, fill(tr('Ajouter {0}'), f.name), PLUS, 'is-go'), there(f.name))).join('')}</ul>` : '')
        + (sure === '*' ? `<div class="mfy-leave"><span>${esc(tr('Quitter ce groupe ?'))}</span>${key('tk-leave', '', tr('Quitter le groupe'), CHECK, 'is-bad') + key('tk-keep', '', tr('Rester'), CROSS)}</div>` : `<div class="mfy-leave">${key('tk-ask', '*', tr('Quitter le groupe'), OUT)}</div>`);
    },
    pick: () => (pals().length ? `<ul>${pals().map((f) => `<li><label>${MFFaces.img(face(f.name))}<span><b>${esc(f.name)}</b><small>${esc(there(f.name))}</small></span><input type="checkbox" data-pick="${esc(f.name)}"${picked.indexOf(f.name) >= 0 ? ' checked' : ''}></label></li>`).join('')}</ul>` : `<p>${esc(tr('Ajoutez des amis pour leur écrire et les appeler.'))}</p>`),
  };
  /* Emoji to put in a message: the ones of the system, in its own drawing. */
  const EMOJI = '😀 😂 🤣 😅 😊 😉 😍 🥰 😘 😎 🤩 🥳 🤔 🤨 😏 😴 😬 🙄 😮 😱 😢 😭 😤 😡 🤯 🥶 🤡 💀 👻 😈 👍 👎 👏 🙌 🙏 💪 👋 🤝 🤞 👀 ❤️ 💔 🔥 ⚡ ⭐ ✨ 🎉 🏆 👑 ⚔️ 🛡️ 🏹 🔨 🌊 ☀️ 🌙 🐍 🦁 🐘 🐺 🍺 🍷 ⏳ ✅'.split(' ');
  const BIG = /^(?:\p{Extended_Pictographic}\ufe0f?\s*){1,3}$/u;   // one to three emoji and nothing else: drawn large
  const SMILE = line('<circle cx="12" cy="12" r="8.700"/><path d="M8.200 14.200c1.900 2.700 5.700 2.700 7.600 0"/><path d="M9 9.400v.7M15 9.400v.7" stroke-width="2.600"/>', 1.9);
  PARTS.emoji = () => (smile ? EMOJI.map((e) => `<button type="button" data-act="tk-put" data-id="${e}">${e}</button>`).join('') : '');
  function putIn(e) {
    const t = panel.querySelector('textarea'); if (!t || t.value.length + e.length > t.maxLength) return; const touch = matchMedia('(pointer: coarse)').matches;
    t.setRangeText(e, t.selectionStart, t.selectionEnd, 'end'); drafts.set(id, t.value); grow(t); if (!touch) t.focus();   // under a finger, the keyboard would cover them
  }
  const prompt = () => (!isMatch(id) ? tr('Votre message') : among ? tr('Message à vos amis') : tr('Message à tous'));
  const part = (n, cls) => `<div class="mfy-${n}${cls || ''}" data-tk="${n}"></div>`, field = (label, act, save) => `<form class="mfy-title" data-form="${act}"><input type="text" maxlength="24" autocomplete="off" value="${esc(title)}" placeholder="${esc(label)}" aria-label="${esc(label)}">${save}</form>`;
  const SHELL = {
    list: () => `<header><h2>${esc(tr('Messages'))}</h2>${key('tk-new', '', tr('Créer un groupe'), GROUP)}${key('tk-close', '', tr('Fermer'), CROSS)}</header>${part('said') + part('list', ' mfy-scroll')}`,
    thread: () => `<header>${key('tk-back', '', tr('Toutes les conversations'), BACK)}${part('head')}${key('tk-close', '', tr('Fermer'), CROSS)}</header><div class="mfy-lines mfy-scroll" data-tk="lines" role="log" tabindex="0"></div>${part('said') + part('hint') + part('emoji')}<form class="mfy-write" data-form="say"><button type="button" class="mfy-key mfy-smile" data-act="tk-emoji" aria-expanded="false" title="${esc(tr('Emoji'))}" aria-label="${esc(tr('Emoji'))}">${SMILE}</button><textarea rows="1" maxlength="500" placeholder="${esc(prompt())}" aria-label="${esc(prompt())}">${esc(drafts.get(id) || '')}</textarea><button class="mfy-key is-go" title="${esc(tr('Envoyer'))}" aria-label="${esc(tr('Envoyer'))}">${SEND}</button></form>`,
    people: () => `<header>${key('tk-open', id, tr('Retour'), BACK)}<h2>${esc(tr('Membres du groupe'))}</h2>${key('tk-close', '', tr('Fermer'), CROSS)}</header>${field(tr('Nom du groupe'), 'title', `<button class="mfy-key is-go" title="${esc(tr('Renommer'))}" aria-label="${esc(tr('Renommer'))}">${CHECK}</button>`) + part('said') + part('people', ' mfy-scroll')}`,
    new: () => `<header>${key('tk-back', '', tr('Toutes les conversations'), BACK)}<h2>${esc(tr('Nouveau groupe'))}</h2>${key('tk-close', '', tr('Fermer'), CROSS)}</header>${field(tr('Nom du groupe (facultatif)'), 'new', '')}${part('pick', ' mfy-scroll') + part('said')}<button type="button" class="mfy-make" data-act="tk-make">${esc(tr('Créer le groupe'))}</button>`,
  };

  /* --- Beside the game: the call under way, calls and messages that come in --- */
  const LIVE = {
    live: () => {
      const i = MFVoice.on(); if (!i) return ''; const c = MFTalks.call(i), who = c ? c.who : [], t = MFTalks.find(i), deaf = MFVoice.deaf(), wait = who.length < 2;
      return `<div class="mfy-live"><button type="button" class="mfy-who" data-act="tk-open" data-id="${esc(i)}" title="${esc(tr('Ouvrir la conversation'))}" aria-label="${esc(fill(tr('Appel : {0}'), nameOf(i)))}">${who.filter((w) => w.name !== me()).map((w) => { const s = MFVoice.state(w.key); return `<span class="mfy-face${s === 'on' ? '' : s === 'lost' ? ' is-lost' : ' is-wait'}" data-key="${esc(w.key)}" title="${esc(w.name + (s === 'lost' ? ' : ' + tr('connexion impossible') : w.mute ? ' : ' + tr('micro coupé') : ''))}">${MFFaces.img(face(w.name, t))}${w.mute ? MUTED : ''}</span>`; }).join('') || faces(i)}${wait ? `<small>${esc(answered ? tr('En attente…') : fill(tr('Appel de {0}…'), nameOf(i)))}</small>` : ''}</button>`
        + `${deaf ? '' : key('tk-mute', '', MFVoice.muted() ? tr('Remettre le micro') : tr('Couper le micro'), MFVoice.muted() ? MUTED : OPENMIC, MFVoice.muted() ? 'is-off' : '')}${key('tk-hang', '', tr('Raccrocher'), DOWN, 'is-bad')}${deaf ? `<p>${esc(deaf === 'refused' ? tr('Micro refusé par le navigateur : vous entendez, mais on ne vous entend pas.') : tr('Aucun micro trouvé : vous entendez, mais on ne vous entend pas.'))}</p>` : ''}</div>`;
    },
    rings: () => ringing().map((i) => { const c = MFTalks.call(i); return `<div class="mfy-ring" role="alert">${faces(i)}<p><b>${esc(isGroup(i) ? nameOf(i) : i.slice(1))}</b><small>${esc(isGroup(i) ? fill(tr('{0} appelle le groupe'), c.who[0].name) : tr('vous appelle'))}</small></p>${key('tk-call', i, tr('Répondre'), PHONE, 'is-live')}${key('tk-no', i, tr('Pas maintenant'), DOWN, 'is-bad')}</div>`; }).join(''),
    news: () => (news ? `<button type="button" class="mfy-news" data-act="tk-open" data-id="${esc(news.id)}">${MFFaces.img(face(news.line.by, MFTalks.find(news.id)))}<span><b>${esc(news.line.by + (isMatch(news.id) ? ' · ' + (news.line.friends ? tr('amis seulement') : tr('à tous')) : isGroup(news.id) ? ' · ' + nameOf(news.id) : ''))}</b><small>${esc(news.line.text)}</small></span></button>` : ''),
    tab: () => { const n = MFTalks.unread(); return view || MFUI.mode === 'play' || !(n || MFVoice.on() || MFTalks.find(MFTalks.MATCH)) ? '' : `<button type="button" class="mfy-tab" data-act="tk-tab" title="${esc(tr('Messages'))}" aria-label="${esc(tr('Messages') + (n ? ' · ' + unreadText(n) : ''))}">${TALK}${n ? `<i>${n > 99 ? '99+' : n}</i>` : ''}</button>`; },
  };
  const unreadText = (n) => (n > 1 ? fill(tr('{0} non lus'), n) : tr('1 non lu'));

  /* --- Drawing --- */
  function put(e, html) {
    if (e.tkWas === html) return false; const a = e.contains(document.activeElement) ? document.activeElement.dataset : null; e.innerHTML = e.tkWas = html;
    if (a) { const all = [...e.querySelectorAll('button, input')], b = all.find((o) => o.dataset.act === a.act && o.dataset.id === a.id && o.dataset.pick === a.pick) || all[0]; if (b) b.focus({ preventScroll: true }); } return true;
  }
  /* Not over the opening film, nor over a lesson. A call under way always shows. */
  const free = () => !MFIntro.playing() && (!!MFVoice.on() || (!bestiaireOpen() && !DeckLesson.active() && !(MFUI.mode === 'play' && world.tutorial)));
  function draw() {
    if (!panel) return; if (!MFTalks.available()) view = ''; if (view === 'people' && !MFTalks.find(id) && MFTalks.known()) view = 'list'; if (view === 'thread' && (isMatch(id) || (isGroup(id) && MFTalks.known())) && !MFTalks.find(id)) view = 'list'; if (view === 'thread' && !many(id) && MFFriends.known() && !pal(id.slice(1))) view = 'list';
    const now = view ? view + id + lang() : ''; if (panel.tkView !== now) { panel.tkView = now; panel.hidden = !view; page.innerHTML = view ? SHELL[view]() : ''; if (view) panel.prepend(dock); else document.body.append(dock); older = false; }
    for (const e of panel.querySelectorAll('[data-tk]')) {
      const n = e.dataset.tk, log = n === 'lines', low = log && (e.tkWas === undefined || e.scrollHeight - e.scrollTop - e.clientHeight < 60), high = e.scrollHeight - e.scrollTop;
      if (put(e, PARTS[n]()) && log) e.scrollTop = older || !low ? e.scrollHeight - (older ? high : high + (e.scrollHeight - high - e.scrollTop)) : e.scrollHeight;
    }
    const w = view === 'thread' && panel.querySelector('textarea'); if (w && w.placeholder !== prompt()) { w.placeholder = prompt(); w.setAttribute('aria-label', prompt()); }
    const k = panel.querySelector('.mfy-smile'); if (k) k.setAttribute('aria-expanded', smile);
    if (seen()) MFTalks.read(id);
    dock.hidden = !free(); for (const e of dock.children) put(e, LIVE[e.dataset.dock]()); place(); MeUI.update(); FriendsUI.retitle();
  }
  /* During a game the button is one of the HUD's, at the top right: calls and new messages come under it, beside the sheet or the map when they are there. */
  function place() {
    const under = MFUI.mode === 'play' && !view; dock.classList.toggle('is-under', under); if (!under) { dock.style.top = dock.style.right = ''; return; }
    if (!dock.querySelector('.mfy-live, .mfy-ring, .mfy-news')) return; const at = HUD3D.under(dock.offsetWidth); dock.style.top = at.top + 'px'; dock.style.right = at.right + 'px';
  }
  const seen = () => view === 'thread' && !document.hidden;
  function open(v, i) { if (!view) focusWas = document.activeElement; smile = false; view = v; if (i !== undefined) id = i; said = ''; bad = false; sure = ''; if (v === 'thread') { MFTalks.load(id); if (news && news.id === id) news = null; } draw(); const f = panel.querySelector(v === 'thread' ? 'textarea' : 'header button'); if (f && !matchMedia('(pointer: coarse)').matches) f.focus(); grow(panel.querySelector('textarea')); }
  const waiting = (name) => (MFTalks.find('@' + name) || {}).unread || 0;
  function close() { view = ''; smile = false; draw(); if (focusWas && focusWas.isConnected) focusWas.focus({ preventScroll: true }); focusWas = null; }
  function tell(text, no) { said = text; bad = !!no; draw(); }
  function shout(text) { if (view) tell(text, true); else { toast(text); MFUI.toastT = 4; } }
  function grow(t) { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight + 4) + 'px'; }

  /* --- What the player does --- */
  async function run(ask, done) { if (busy) return; busy = true; const r = await ask(); busy = false; if (r.no) tell(why(r), true); else { said = ''; if (done) done(r); draw(); } }
  async function say() {
    const at = id, t = panel.querySelector('textarea'), text = t.value.trim(); if (!text || busy) return; if (text[0] === '/') { command(text.slice(1)); return; }
    if (isMatch(at) && among && !others(MFTalks.find(at)).some((m) => pal(m.name))) { tell(tr("Aucun de vos amis n'est dans cette partie."), true); return; } busy = true; const r = await MFTalks.say(at, text, among); busy = false;
    if (r.no) { if (id === at) tell(why(r), true); return; } if ((drafts.get(at) || '').trim() === text) drafts.delete(at); const f = view === 'thread' && id === at && panel.querySelector('textarea'); if (f && f.value.trim() === text) { f.value = ''; grow(f); }
    said = ''; draw(); const e = panel.querySelector('.mfy-lines'); if (e) e.scrollTop = e.scrollHeight;
  }
  /* « /mute name » and « /unmute name », in any conversation: that player is no longer read, counted, nor heard in a call. They are not told. */
  const HELP = () => tr('Commandes : /mute nom, /unmute nom'), around = () => (many(id) ? others(MFTalks.find(id) || {}).map((m) => m.name) : [id.slice(1)]);
  function command(text) {
    const m = /^(mute|unmute)(?:\s+(.+))?$/i.exec(text.trim()); if (!m) { tell(HELP(), true); return; } const on = m[1].toLowerCase() === 'mute', low = (s) => s.normalize('NFC').toLowerCase();
    const known = on ? around().concat(pals().map((f) => f.name)) : MFTalks.mutes(), one = on ? (many(id) ? [] : around()) : known, n = m[2] ? known.find((k) => low(k) === low(m[2].trim())) : one.length === 1 ? one[0] : '';
    if (!n) { tell(m[2] ? fill(on ? tr("Personne ne s'appelle {0} ici.") : tr("{0} n'est pas muet."), m[2].trim()) : HELP(), true); return; }
    drafts.delete(id); const t = panel.querySelector('textarea'); if (t) { t.value = ''; grow(t); if (!matchMedia('(pointer: coarse)').matches) t.focus(); } if (news && on && news.line.by === n) news = null;
    MFTalks.mute(n, on); tell(fill(on ? tr("{0} est muet : vous ne lisez plus ses messages et ne l'entendez plus en appel.") : tr("{0} n'est plus muet."), n));
  }
  function call(i) { Sound.resume(); if (!MFTalks.open()) { shout(tr('Impossible de joindre le serveur.')); return; } answered = !!MFTalks.call(i); alone = Date.now(); MFVoice.join(i); MFTalks.read(i); }
  function submit(form) {
    if (form === 'say') say();
    else if (form === 'title') run(() => MFTalks.entitle(id, title), () => { said = tr('Nom enregistré.'); });
    else make();
  }
  function make() { if (!picked.length) { tell(tr('Choisissez au moins un ami.'), true); return; } run(() => MFTalks.group(picked, title), (r) => { picked = []; title = ''; open('thread', '#' + r.talk); }); }
  function act(name, i) {
    if (!MFTalks.available()) return;
    if (name === 'tk-list' || name === 'tk-back') { MeUI.close(); open('list'); }
    else if (name === 'tk-tab') { const m = MFTalks.find(MFTalks.MATCH); if (m && (m.unread || !MFTalks.unread())) open('thread', MFTalks.MATCH); else open('list'); }
    else if (name === 'tk-aim') { among = i === 'friends'; said = ''; draw(); const t = panel.querySelector('textarea'); if (t && !matchMedia('(pointer: coarse)').matches) t.focus(); }
    else if (name === 'tk-emoji') { smile = !smile; draw(); const b = panel.querySelector('.mfy-emoji button'), e = panel.querySelector('.mfy-lines'); if (b && !matchMedia('(pointer: coarse)').matches) b.focus({ preventScroll: true }); if (e) e.scrollTop = e.scrollHeight; }
    else if (name === 'tk-put') putIn(i);
    else if (name === 'tk-cmd') command(i);
    else if (name === 'tk-open') { MeUI.close(); open('thread', i); }
    else if (name === 'tk-new') { title = ''; picked = []; open('new'); }
    else if (name === 'tk-people') { title = (MFTalks.find(id) || {}).title || ''; open('people'); }
    else if (name === 'tk-close') close();
    else if (name === 'tk-older') { older = true; MFTalks.load(id, true); }
    else if (name === 'tk-make') make();
    else if (name === 'tk-call') call(i);
    else if (name === 'tk-no') { MFTalks.tell(Object.assign({ t: 'no' }, MFTalks.where(i))); MFTalks.hush(i); }
    else if (name === 'tk-hang') MFVoice.hang();
    else if (name === 'tk-mute') MFVoice.mute(!MFVoice.muted());
    else if (name === 'tk-ask' || name === 'tk-keep') { sure = name === 'tk-ask' ? i : ''; draw(); }
    else if (name === 'tk-remove') { sure = ''; run(() => MFTalks.part(id, i)); }
    else if (name === 'tk-leave') { sure = ''; run(() => MFTalks.part(id), () => open('list')); }
    else if (name === 'tk-add') run(() => MFTalks.enlist(id, i));
  }

  /* --- What happens --- */
  function chime(gain) { const t = Date.now(); if (t - chimed < 2500) return; chimed = t; Sound.quest('open', false, gain); }
  function heard(what, m, l) {
    if (what === 'seen') { FriendsUI.redraw(); return; }
    if (what === 'said') { if (l.by !== me() && !l.call && !MFTalks.muted(l.by) && !(seen() && id === m)) { news = { id: m, line: l, until: Date.now() + SHOWN }; if (free()) chime(0.5); } }
    else if (what === 'slow') tell(why({ no: 'fast' }), true);
    else if (what === 'no') { const i = MFVoice.on(); if (i) { shout(fill(tr("{0} n'est pas disponible."), m.name)); if (!isGroup(i)) MFVoice.hang(); } }
    MFVoice.heard(what, m); if (what === 'thread') { draw(); older = false; } else tick();
  }
  function ended(i, no) { Sound.talk(false); const t = { line: tr('Impossible de joindre le serveur.'), elsewhere: tr("L'appel continue dans une autre fenêtre."), fast: tr('Trop de demandes. Réessayez dans une minute.'), silent: tr('Pas de réponse.') }[no]; if (no) shout(t || tr("L'appel est terminé.")); }
  /* A few times a second, behind another tab too: the page is not drawn there. */
  function tick() {
    const r = Duel.view().room, own = r && !r.watch ? r : null; MFTalks.meet(own ? own.code : '', !!own && own.open !== false && Duel.on() && !Duel.view().ended);   // whoever watches is not in the conversation of the match
    const now = Date.now(), on = MFVoice.on(), c = on && MFTalks.call(on), l = ringing(); if (news && now > news.until) news = null;
    if (l.length && free()) { if (now - rung > EVERY) { rung = now; Sound.quest('open'); } } else rung = 0;
    if (on) { Sound.talk(true); if (c && c.who.length > 1) { answered = true; alone = now; } else if (!isGroup(on) && now - alone > ALONE[answered ? 1 : 0]) { const none = !answered; MFVoice.hang(); shout(none ? tr('Pas de réponse.') : tr("L'appel est terminé.")); } }
    draw();
  }
  /* Who speaks: more often, a short word would be missed. */
  function listen() { if (!MFVoice.on() || document.hidden) return; const s = MFVoice.speaking(Date.now()); for (const e of dock.querySelectorAll('[data-key]')) e.classList.toggle('is-loud', s.indexOf(e.dataset.key) >= 0); }

  return {
    init: function () {
      dock = document.createElement('aside'); dock.className = 'mfy-dock'; dock.hidden = true; dock.innerHTML = Object.keys(LIVE).map((n) => `<div data-dock="${n}"></div>`).join('');
      panel = document.createElement('section'); panel.className = 'mfy'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', tr('Messages')); page = document.createElement('div'); page.className = 'mfy-page'; panel.append(page); document.body.append(panel, dock);
      for (const e of [panel, dock]) {
        e.addEventListener('click', (ev) => { const b = ev.target.closest('[data-act]'); if (!b) return; ev.stopPropagation(); Sound.resume(); act(b.dataset.act, b.dataset.id); });   // once: the dock may be inside the panel
        for (const k of ['wheel', 'pointerdown', 'mousedown', 'touchstart']) e.addEventListener(k, (ev) => ev.stopPropagation(), { passive: true });   // the game under it stays still
        e.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && view) { ev.preventDefault(); if (smile) { act('tk-emoji'); const t = panel.querySelector('textarea'); if (t) t.focus(); } else if (view === 'list' || isMatch(id)) close(); else open('list'); } else if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && ev.target.tagName === 'TEXTAREA') { ev.preventDefault(); say(); } ev.stopPropagation(); });   // isComposing: Enter chooses a Chinese character
      }
      panel.addEventListener('mousedown', (e) => { if (e.target.closest('header') && !e.target.closest('button')) e.preventDefault(); });   // moved by its head (js3d/panels.js): the message under way keeps the keyboard
      panel.addEventListener('submit', (e) => { e.preventDefault(); submit(e.target.dataset.form); });
      panel.addEventListener('input', (e) => { const t = e.target; if (t.tagName === 'TEXTAREA') { drafts.set(id, t.value); grow(t); if (said) tell(''); else draw(); } else if (t.dataset.pick) { picked = picked.filter((n) => n !== t.dataset.pick); if (t.checked) picked.push(t.dataset.pick); } else title = t.value; });
      document.addEventListener('visibilitychange', tick);
      MFVoice.init({ changed: draw, ended: ended }); MFTalks.init({ server: Duel.http(), heard: heard }); setInterval(tick, 250); setInterval(listen, 80);
    },
    act: act, draw: draw, shown: () => view,
    /* The button of the HUD (js3d/hud-ui.js): null when there is nobody to write to. */
    tool: () => { const n = MFTalks.available() && free() ? MFTalks.unread() : -1; return n < 0 || !(n || MFVoice.on() || MFTalks.find(MFTalks.MATCH) || pals().length) ? null : { count: n ? (n > 99 ? '99+' : String(n)) : '', text: tr('Messages') + (n ? ' · ' + unreadText(n) : ''), icon: TALK }; },
    toggle: () => { if (view) close(); else act('tk-tab'); },
    /* Enter, during an online match: writes to its players. */
    chat: () => { if (!MFTalks.available() || !MFTalks.find(MFTalks.MATCH) || !free()) return false; open('thread', MFTalks.MATCH); return true; },
    /* In a few words, for the portrait of the main menu. */
    state: () => { const n = MFTalks.available() ? MFTalks.unread() : 0; const l = MFTalks.available() ? ringing() : []; return { unread: n, calls: l.length, text: [l.length ? fill(tr('Appel : {0}'), nameOf(l[0])) : '', n ? unreadText(n) : ''].filter(Boolean).join('\n') }; },
    /* For the title of the page, seen from another tab. */
    title: () => { if (!MFTalks.available()) return ''; const l = ringing(), n = MFTalks.unread(); return l.length ? fill(tr('Appel : {0}'), nameOf(l[0])) : n ? unreadText(n) : ''; },
    keys: (f) => key('tk-open', '@' + f.name, fill(tr('Écrire à {0}'), f.name) + (waiting(f.name) ? ' · ' + unreadText(waiting(f.name)) : ''), TALK + (waiting(f.name) ? `<em aria-hidden="true">${waiting(f.name) > 99 ? '99+' : waiting(f.name)}</em>` : ''), 'mfo-key') + key('tk-call', '@' + f.name, fill(tr('Appeler {0}'), f.name), PHONE, 'mfo-key'),
    head: () => `<span class="mfo-tools">${key('tk-list', '', tr('Messages'), TALK, 'mfo-key')}${key('tk-new', '', tr('Créer un groupe'), GROUP, 'mfo-key')}</span>`,
  };
})();
