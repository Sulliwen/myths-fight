/* =====================================================================
 * Myths Fight 3D — accounts-ui.js
 * « Rejoindre les Dieux » (docs/21): the button of the main menu and the pages of the account. What they do is in js/accounts.js ; they are shown by js/menu-ui.js (screen 'compte').
 * ===================================================================== */
const AccountUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), number = (n) => n.toLocaleString(MFI18N.getLang());
  let page = 'creer', from = 'creer', code = '', shut = false, sure = false, typed = '', direct = false;   // direct: « Se connecter » was chosen in the menu of the portrait or on the page « Profil », going back leaves the page ; from: where « Vos données » was opened ; code: shown once ; shut: a request is under way, and the page stays (its answer may hold the recovery code) ; sure: signing out without saving, already warned ; typed: name, from one page to the next
  const LAUREL = (function () {
    const leaf = (x, y, rx, ry, a) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})"/>`, stem = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`;
    return '<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor">' + stem('M24 43C12 41 5 32 7 18') + stem('M24 43C36 41 43 32 41 18')
      + [[7, 15, -8], [6, 24, -32], [9, 32, -52], [15, 39, -72]].map(([x, y, a]) => leaf(x, y, 3, 6.4, a) + leaf(x + 6, y - 1, 2.6, 5.6, a + 62) + leaf(48 - x, y, 3, 6.4, -a) + leaf(42 - x, y - 1, 2.6, 5.6, -a - 62)).join('')
      + '<path d="M24 11l2.7 6.2 6.7.6-5.1 4.4 1.5 6.6-5.8-3.5-5.8 3.5 1.5-6.6-5.1-4.4 6.7-.6z"/></svg>';
  })();
  const state = () => ({ saved: tr('Progression enregistrée'), soon: tr('Enregistrement en cours…'), offline: tr('Hors ligne : gardée ici'), out: tr('À reconnecter') })[MFAccount.status()] || tr('Créer un compte');
  const why = (r) => ({ name: tr('Le nom doit avoir 3 à 16 lettres ou chiffres.'), taken: tr('Ce nom est déjà pris.'), bad: page === 'oubli' ? tr('Ce nom et ce code ne vont pas ensemble.') : page === 'creer' || page === 'connexion' ? tr('Ce nom et ce mot de passe ne vont pas ensemble.') : tr("Ce n'est pas le bon mot de passe."),
    locked: fill(tr("Trop d'essais. Réessayez dans {0} min."), r.wait), busy: tr("Trop d'essais. Réessayez dans {0} min.").replace('{0}', 1), auth: tr('Reconnectez-vous à votre compte.') })[r.no] || tr('Impossible de joindre le serveur. Réessayez dans un instant.');

  const INVITE = 'compte', GAP = 18, EDGE = 8;   // INVITE: kept in `told` (js/progress.js) ; px between the button and the invitation, and to the edges of the screen
  const invited = () => MFAccount.available() && !MFAccount.last() && MFProgress.unlocked('decks') && !MFProgress.told(INVITE);   // someone signed out has an account already

  /* --- The notes of the main menu. Athena explains each mode that opens (docs/06 « Déblocage des modes ») ; the maker of the game speaks of the account and of the Codex, in words only (docs/21 « L'invitation »). A note on something new points at it and never leads there. --- */
  const MODES = {
    decks: () => tr('Recevez votre premier deck et choisissez les cartes avec lesquelles vous combattrez.'),
    ia: () => tr("Affrontez l'IA avec votre deck et gagnez de nouvelles cartes."),
    defi: () => tr('Obtenez des pouvoirs divins en affrontant les dieux.'),
    multi: () => tr('Affrontez un ami en ligne, ou formez des équipes à plusieurs.'),
    sandbox: () => tr("Essayez tout : vous jouez les deux camps, avec de l'or sans limite."),
  };
  const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18"/></svg>';
  const gifted = () => !!MFAccount.name() && MFProgress.gift();
  const bound = (t) => esc(t).replace(/ (?=[!:😏])/gu, '\u00a0');   // a sign never starts a line
  /* o: { cls, at, title, lines, close: act of the cross, id: the mode explained, face ; act, call: the whole note is a button, with these words } */
  const note = (o) => { const words = `${o.face ? `<img src="${o.face}" alt="${esc(tr('Athéna'))}" draggable="false">` : ''}<span><b>${bound(o.title)}</b>${o.lines.map((t) => `<span>${bound(t)}</span>`).join('')}${o.call ? `<em>${esc(o.call)}</em>` : ''}</span>`;
    return `<aside class="mfm-invite${o.cls || ''}" role="note" data-mode="${o.id || ''}" style="--at:${o.at}s">${o.act ? `<button type="button" class="mfm-invite-go" data-act="${o.act}">${words}</button>` : `<div class="mfm-invite-go">${words}</div>`}`
    + `<button type="button" class="mfm-invite-close" data-act="${o.close}" data-id="${o.id || ''}" aria-label="${esc(tr('Fermer'))}" title="${esc(tr('Fermer'))}">${CROSS}</button><i aria-hidden="true"></i></aside>`; };
  const hideNote = () => { document.querySelectorAll('.mfm-invite').forEach((e) => e.remove()); document.querySelectorAll('.is-shown').forEach((e) => e.classList.remove('is-shown')); };

  /* --- The player's own picture (docs/21 « L'icône du joueur »): moved and resized under a circle, then cut to MFFaces.SIZE. Nothing leaves the browser but that small square. --- */
  const VIEW = 480, SIDE = 1024, NEAR = 4, GROUND = '#2A1822';   // px of the canvas ; longest side kept of a large picture ; closest zoom ; behind a picture smaller than the circle
  let shot = null;   // { pic, w, h, far, z, x, y } z: 1 fills the circle, `far` shows the whole picture inside it ; x, y: from the centre, in parts of the side
  function settle() { const s = shot, m = Math.min(s.w, s.h), room = (v) => Math.abs(v / m * s.z - 1) / 2, keep = (v, r) => Math.max(-r, Math.min(r, v)); s.z = keep(s.z - (NEAR + s.far) / 2, (NEAR - s.far) / 2) + (NEAR + s.far) / 2; s.x = keep(s.x, room(s.w)); s.y = keep(s.y, room(s.h)); }
  function draw(canvas) {
    const g = canvas.getContext('2d'), S = canvas.width, k = S / Math.min(shot.w, shot.h) * shot.z; g.fillStyle = GROUND; g.fillRect(0, 0, S, S); g.imageSmoothingQuality = 'high';
    g.drawImage(shot.pic, S / 2 + shot.x * S - shot.w * k / 2, S / 2 + shot.y * S - shot.h * k / 2, shot.w * k, shot.h * k);
  }
  const toSlider = () => Math.round(Math.log(shot.z / shot.far) / Math.log(NEAR / shot.far) * 100), fromSlider = (v) => shot.far * Math.pow(NEAR / shot.far, v / 100);
  function zoom(z) { const was = shot.z; shot.z = z; shot.x *= z / was; shot.y *= z / was; settle(); repaint(); }
  function repaint() { const c = document.querySelector('.mfa-crop canvas'), r = document.getElementById('mfa-zoom'); if (c && shot) draw(c); if (r && shot) r.value = toSlider(); }
  async function load(file) {
    if (!file) return; const url = URL.createObjectURL(file), im = new Image();
    try {
      im.src = url; await im.decode(); const k = Math.min(1, SIDE / Math.max(im.naturalWidth, im.naturalHeight)), pic = document.createElement('canvas');
      pic.width = Math.max(1, Math.round(im.naturalWidth * k)); pic.height = Math.max(1, Math.round(im.naturalHeight * k)); if (!im.naturalWidth) throw Error('size');
      const g = pic.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, pic.width, pic.height);
      shot = { pic: pic, w: pic.width, h: pic.height, far: Math.min(pic.width, pic.height) / Math.hypot(pic.width, pic.height), z: 1, x: 0, y: 0 }; if (page === 'icone') show('cadrer');
    } catch (e) { wrong(tr('Cette image ne peut pas être lue. Essayez un fichier JPEG ou PNG.')); }
    URL.revokeObjectURL(url);
  }
  function cut() { const c = document.createElement('canvas'); c.width = c.height = MFFaces.SIZE; draw(c); for (let q = 0.9; q > 0.2; q -= 0.1) { const u = c.toDataURL('image/jpeg', q); if (MFFaces.own(u)) return u; } return ''; }
  /* One finger or the mouse moves the picture, two fingers or the wheel resize it, the arrows move it too. */
  function handle(box) {
    const at = new Map(), part = (px) => px / box.clientWidth, gap = () => { const [a, b] = [...at.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }; let wide = 0;
    box.addEventListener('pointerdown', (e) => { box.setPointerCapture(e.pointerId); at.set(e.pointerId, { x: e.clientX, y: e.clientY }); wide = at.size === 2 ? gap() : 0; });
    box.addEventListener('pointermove', (e) => {
      const was = at.get(e.pointerId); if (!was || !shot) return; at.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (at.size === 2) { const now = gap(); if (wide && now) zoom(shot.z * now / wide); wide = now; return; }
      shot.x += part(e.clientX - was.x); shot.y += part(e.clientY - was.y); settle(); repaint();
    });
    for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, (e) => { at.delete(e.pointerId); wide = 0; });
    box.addEventListener('wheel', (e) => { e.preventDefault(); if (shot) zoom(shot.z * Math.exp(-Math.sign(e.deltaY) * 0.1)); }, { passive: false });
    box.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !shot) return; e.preventDefault(); shot.x += d[0] * 0.03; shot.y += d[1] * 0.03; settle(); repaint(); });
  }
  const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>', FRAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7 9l5-5 5 5M4 15v5h16v-5"/></svg>';
  /* The icon as a button to change it. */
  const faceKey = (act) => `<button type="button" class="mfa-face" data-act="${act}" data-id="icone" title="${esc(tr("Changer d'icône"))}" aria-label="${esc(tr("Changer d'icône"))}">${MFFaces.img(MFAccount.face())}<i aria-hidden="true">${PEN}</i></button>`;
  const faceName = (id) => ({ hoplite: tr('Hoplite'), gorgone: tr('Gorgone'), cyclope: tr('Cyclope'), chacal: tr('Chacal'), lionne: tr('Lionne'), crocodile: tr('Crocodile'), berserker: tr('Berserker'), loup: tr('Loup'), valkyrie: tr('Valkyrie'), corbeau: tr('Corbeau'), garuda: tr('Garuda'), elephant: tr('Éléphant'), abeille: tr('Abeille'), ours: tr('Ours'), coquillette: tr('Coquillette divine') })[id] || id;

  /* --- Pages --- */
  const secret = (id, label, hint, fresh) => `<label for="${id}">${esc(label)}${hint ? ` <small>${esc(hint)}</small>` : ''}<span class="field"><input id="${id}" type="password" autocomplete="${fresh ? 'new' : 'current'}-password" maxlength="200"><button type="button" class="see" data-act="acc-see" data-id="${id}">${esc(tr('Voir'))}</button></span></label>`;
  const who = (hint) => `<label for="mfa-name">${esc(tr('Nom de joueur'))}${hint ? ` <small>${esc(hint)}</small>` : ''}<span class="field"><input id="mfa-name" autocomplete="username" autocapitalize="off" maxlength="16" spellcheck="false" value="${esc(typed)}"></span></label>`;
  const go = (id, label, cls) => `<button type="button" class="${cls || 'mfm-link'}" data-act="acc-go" data-id="${id}">${esc(label)}</button>`;
  const send = (label, cls) => `<p class="bad" role="alert"></p><button class="mfm-play${cls ? ' ' + cls : ''}">${esc(label)}</button>`;
  const h2 = (t) => `<h2>${esc(t)}</h2>`, p = (t, cls) => `<p${cls ? ` class="${cls}"` : ''}>${esc(t)}</p>`;
  const strongHint = () => tr('8 caractères au moins');
  const side = (title, w, when, id, cls) => `<div><h3>${esc(title)}</h3><ul>${[w.level ? fill(tr('Niveau {0}'), w.level) : '', fill(tr('{0} cartes, {1} decks'), number(w.cards), w.decks), w.powers ? fill(tr('{0} pouvoirs divins'), w.powers) : tr('Aucun pouvoir divin'), fill(tr('{0} Braises'), number(w.embers)), when].filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('')}</ul><button type="button" class="mfm-play ${cls}" data-act="acc-keep" data-id="${id}">${esc(tr('Garder celle-ci'))}</button></div>`;
  const PAGES = {   // [title, body, wide]
    creer: () => [tr('Rejoindre les Dieux'), h2(tr('Créer un compte')) + p(tr("Vos cartes, vos decks et vos victoires vous suivront d'un ordinateur à l'autre.")) + who(tr('3 à 16 lettres ou chiffres')) + p(tr("N'y mettez pas votre vrai nom."), 'is-hint') + secret('mfa-pass', tr('Mot de passe'), strongHint(), true)
      + send(tr('Créer mon compte')) + `<div class="row">${go('connexion', tr("J'ai déjà un compte"))}${go('donnees', tr('Vos données'))}</div>`],
    code: () => [tr('Votre code de secours'), h2(fill(tr('Gardez-le précieusement, {0}'), MFAccount.name() || typed)) + p(tr('Si vous oubliez votre mot de passe, ce code est le seul moyen de retrouver votre compte. Il ne sera plus jamais affiché.'))
      + `<div class="code"><strong>${esc(code)}</strong><button type="button" class="mfm-link" data-act="acc-copy">${esc(tr('Copier'))}</button></div><label class="check"><input type="checkbox" id="mfa-noted">${esc(tr("Je l'ai noté"))}</label><button type="button" class="mfm-play" data-act="acc-noted">${esc(tr('Continuer'))}</button>`],
    connexion: () => [tr('Rejoindre les Dieux'), h2(tr('Se connecter')) + who() + secret('mfa-pass', tr('Mot de passe')) + send(tr('Me connecter')) + `<div class="row">${go('creer', tr('Créer un compte'))}${go('oubli', tr('Mot de passe oublié'))}</div>`],
    oubli: () => [tr('Mot de passe oublié'), h2(tr('Retrouver mon compte')) + who() + `<label for="mfa-code">${esc(tr('Code de secours'))}<span class="field"><input id="mfa-code" autocomplete="off" spellcheck="false" maxlength="24" placeholder="ABCD-EFGH-JKLM-NPQR"></span></label>` + secret('mfa-pass', tr('Nouveau mot de passe'), strongHint(), true)
      + send(tr('Changer le mot de passe')) + p(tr('Vous recevrez ensuite un nouveau code de secours.'), 'is-hint')],
    choix: () => { const t = MFAccount.two(); if (!t) return PAGES.compte();
      const at = new Date(t.at), day = at.toLocaleDateString(MFI18N.getLang(), { day: 'numeric', month: 'long' }), hour = at.toLocaleTimeString(MFI18N.getLang(), { hour: '2-digit', minute: '2-digit' });
      return [tr('Deux progressions'), h2(tr('Laquelle garder ?')) + p(t.entering ? tr("Vous avez déjà joué dans ce navigateur. Les deux progressions ne s'additionnent pas : l'autre sera effacée.") : tr("Vous avez joué ailleurs en même temps qu'ici. Les deux progressions ne s'additionnent pas : l'autre sera effacée."))
        + `<div class="two">${side(tr('Celle de votre compte'), t.there, fill(tr('Enregistrée le {0} à {1}'), day, hour), 'compte', '')}${side(tr('Celle de ce navigateur'), t.here, tr('Pas encore enregistrée'), 'ici', 'quiet')}</div>`, true]; },
    compte: () => { const w = MFAccount.mine(), n = (v, t) => `<div><dt>${esc(t)}</dt><dd>${number(v)}</dd></div>`;
      return [tr('Mon compte'), `<div class="mfa-me">${faceKey('acc-go')}<div>${h2(MFAccount.name())}<p data-acc-state>${esc(state())}</p></div></div><dl>${n(w.cards, tr('cartes'))}${n(w.decks, tr('decks'))}${n(w.powers, tr('pouvoirs'))}${n(w.embers, tr('Braises'))}</dl>`
        + `<div class="row">${go('nouveau', tr('Changer le mot de passe'))}${go('nouveaucode', tr('Nouveau code de secours'))}</div><hr><p class="bad" role="alert"></p><button type="button" class="mfm-play quiet" data-act="acc-out">${esc(tr('Me déconnecter'))}</button>`
        + `<div class="row">${go('donnees', tr('Vos données'))}${go('supprimer', tr('Supprimer mon compte'), 'mfm-link is-bad')}</div>`]; },
    icone: () => { const mine = MFAccount.face(), own = MFFaces.own(mine);
      return [tr('Votre icône'), h2(tr('Choisissez votre icône')) + `<div class="mfa-faces" role="group" aria-label="${esc(tr('Votre icône'))}">${MFAccount.faces().map((id) => `<button type="button" data-act="acc-face" data-id="${id}" aria-pressed="${id === mine}" aria-label="${esc(faceName(id))}" title="${esc(faceName(id))}">${MFFaces.img(id)}</button>`).join('')}</div>`
        + `<label class="mfa-own${own ? ' is-mine' : ''}">${own ? MFFaces.img(mine) : FRAME}<span>${esc(own ? tr('Importer une autre image') : tr('Importer une image'))}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" data-act="acc-file"></label><p class="bad" role="alert"></p>` + p(tr('Vos amis et les joueurs de vos parties en ligne la verront.'), 'is-hint')]; },
    cadrer: () => (!shot ? PAGES.icone() : [tr('Votre icône'), h2(tr('Placez votre image')) + p(tr('Faites-la glisser et changez sa taille : seul le cercle sera gardé.'))
      + `<div class="mfa-crop" tabindex="0" role="img" aria-label="${esc(tr('Votre image, sous le cercle'))}"><canvas width="${VIEW}" height="${VIEW}"></canvas></div><label class="mfa-zoom" for="mfa-zoom">${esc(tr('Taille'))}<input type="range" id="mfa-zoom" min="0" max="100" value="${toSlider()}" data-act="acc-zoom"></label><p class="bad" role="alert"></p>`
      + `<button type="button" class="mfm-play" data-act="acc-cut">${esc(tr('Garder cette icône'))}</button><div class="row">${go('icone', tr('Choisir une autre image'))}</div>`]),
    nouveau: () => [tr('Mon compte'), h2(tr('Changer le mot de passe')) + p(tr('Vos autres appareils devront se reconnecter.')) + secret('mfa-old', tr('Mot de passe actuel')) + secret('mfa-pass', tr('Nouveau mot de passe'), strongHint(), true) + send(tr('Changer le mot de passe'))],
    nouveaucode: () => [tr('Mon compte'), h2(tr('Nouveau code de secours')) + p(tr("L'ancien code ne marchera plus.")) + secret('mfa-pass', tr('Mot de passe')) + send(tr('Recevoir un nouveau code'))],
    supprimer: () => [tr('Mon compte'), h2(tr('Supprimer mon compte ?')) + p(tr('Votre nom et votre progression en ligne seront effacés tout de suite, sans retour possible. Vous pourrez continuer à jouer dans ce navigateur.')) + secret('mfa-pass', tr('Mot de passe'))
      + '<p class="bad" role="alert"></p>' + go('compte', tr('Garder mon compte'), 'mfm-play') + `<button class="mfm-play quiet">${esc(tr('Supprimer pour toujours'))}</button>`],
    donnees: () => [tr('Vos données'), h2(tr('Ce que nous gardons')) + p(tr('Votre nom de joueur, votre progression, la date de création du compte, et vos visites pendant un an : début, fin et temps de jeu.')) + p(tr('Pendant 30 jours, nous gardons aussi la suite des écrans affichés à chaque visite, pour savoir où le jeu perd ses joueurs.')) + p(tr("Si vous choisissez de siéger à l'Empyrée, le classement, les autres joueurs y voient votre nom, votre gloire, vos victoires et votre peuple favori. Vous pouvez en redescendre quand vous voulez.")) + p(tr('Sans compte, les visites sont comptées aussi, sans rien qui dise qui vous êtes.')) + p(tr('Votre mot de passe et votre code de secours ne sont jamais gardés tels quels : personne ne peut les lire, nous non plus.'))
      + p(tr("Vos messages restent 90 jours sur notre serveur, puis ils sont effacés. Dans le jeu, seuls ceux à qui vous écrivez les voient. Ils ne sont pas chiffrés de bout en bout : qui tient le serveur pourrait techniquement les lire.")) + p(tr('Les messages de la partie ne sont pas gardés.')) + p(tr('Vos contributions (fiches, modèles 3D, échanges avec le conseil) restent sur notre serveur. Un brouillon oublié depuis un an et une contribution refusée depuis 90 jours sont effacés. Une contribution acceptée reste, sans votre nom si vous supprimez votre compte.')) + p(tr('Si vous demandez à être contributeur, nous gardons votre demande, votre progression d\'essai, et les messages que vous envoyez au créateur du jeu, avec l\'état de la partie et le type de votre appareil : un an au plus, ou jusqu\'à ce qu\'ils soient réglés. Un contributeur porte un signe, que voient ses amis et, s\'il y siège, les joueurs de l\'Empyrée.')) + p(tr("Les appels ne sont jamais enregistrés : la voix est chiffrée et va directement d'un joueur à l'autre. Pour se joindre, les appareils des participants se donnent leur adresse internet (IP)."))
      + p(tr("Vos amis, que vous avez acceptés un par un, voient votre nom, votre icône, et si vous êtes en ligne ou en partie. Ils peuvent regarder vos parties en ligne si l'hôte le permet. Une demande ne montre que votre nom et une icône du jeu.")) + p(tr("Votre icône est vue de vos amis et des joueurs de vos parties en ligne. À l'Empyrée, seules les icônes du jeu sont montrées : une image importée n'y paraît pas.")) + p(tr("Pas d'e-mail, pas de publicité, rien n'est vendu, et rien d'autre n'est montré. Le jeu est hébergé par GitHub et les comptes par Cloudflare.")) + p(tr('« Supprimer mon compte » efface tout. Un compte sans visite depuis 3 ans est effacé aussi.'))],
  };
  const BACK = { connexion: 'creer', oubli: 'connexion', nouveau: 'compte', nouveaucode: 'compte', supprimer: 'compte', icone: 'compte', cadrer: 'icone' };
  const alone = () => page === 'code' || (page === 'choix' && !(MFAccount.two() || {}).entering);   // no way back: the code must be noted, the progress chosen
  function show(id) { page = id; sure = false; MFMenu.refresh(); }
  const start = () => (MFAccount.name() ? 'compte' : MFAccount.last() ? 'connexion' : 'creer');

  /* --- Forms --- */
  const val = (id) => { const e = document.getElementById(id); return e ? e.value : ''; };
  function wrong(text, id) { const e = document.querySelector('.mfa .bad'); if (e) e.textContent = text; const i = id && document.getElementById(id); if (i) i.focus(); }
  async function run(ask) {
    const off = (v) => document.querySelectorAll('.mfa .mfm-play').forEach((e) => { e.disabled = v; });
    shut = true; wrong(''); off(true);
    let r; try { r = await ask(); } catch (e) { r = { no: 'line' }; }   // no crypto.subtle: page opened without https
    shut = false; off(false); return r;
  }
  const refused = (r, id) => { if (r.no === 'auth') { typed = MFAccount.last(); show('connexion'); toast(why(r)); return true; } if (r.no) wrong(why(r), id); return !!r.no; };
  const FORMS = {
    creer: async () => { const r = await run(() => MFAccount.create(typed, val('mfa-pass'))); if (!refused(r, r.no === 'taken' ? 'mfa-name' : '')) { code = r.code; show('code'); } },
    connexion: async () => { const r = await run(() => MFAccount.login(typed, val('mfa-pass'))); if (!refused(r, 'mfa-pass')) { if (MFAccount.two()) show('choix'); else home(tr('Progression retrouvée')); } },
    oubli: async () => { const r = await run(() => MFAccount.recover(typed, val('mfa-code'), val('mfa-pass'))); if (!refused(r, 'mfa-code')) { code = r.code; show('code'); } },
    nouveau: async () => { const r = await run(() => MFAccount.password(val('mfa-old'), val('mfa-pass'))); if (!refused(r, 'mfa-old')) { show('compte'); toast(tr('Mot de passe changé')); } },
    nouveaucode: async () => { const r = await run(() => MFAccount.code(val('mfa-pass'))); if (!refused(r, 'mfa-pass')) { code = r.code; show('code'); } },
    supprimer: async () => { const r = await run(() => MFAccount.remove(val('mfa-pass'))); if (!refused(r, 'mfa-pass')) home(tr('Compte supprimé')); },
  };
  function home(text) { typed = ''; code = ''; page = 'creer'; MFUI.mode = MFUI.mode === 'compte' && ['profil', 'empyree', 'multi', 'amis'].indexOf(MFUI.accountFrom) >= 0 ? MFUI.accountFrom : 'menu'; MFMenu.refresh(); if (text) toast(text); }

  return {
    init: function () {
      MFAccount.init({ server: Duel.http(), idle: () => ['menu', 'faction', 'compte', 'options', 'codex', 'profil', 'empyree', 'amis', 'admin', 'testeur', 'forge', 'conseil'].indexOf(MFUI.mode) >= 0, heard: function (what) {
        if (what === 'reset') toast(tr('Votre compte a été remis à zéro par un administrateur.')); else if (what === 'given') toast(tr('Un administrateur a changé votre avancement.')); else if (what === 'gift') toast(tr('Un administrateur a débloqué du contenu pour vous.')); else if (what === 'tester') { if (MFUI.mode !== 'play') MFMenu.refresh(); } else if (what === 'real') toast(tr('Vous n\'êtes plus contributeur : votre vraie progression est revenue.')); else if (what === 'auth') toast(tr('Reconnectez-vous à votre compte.')); else if (what === 'new' && MFUI.mode !== 'play') MFMenu.refresh();
        document.querySelectorAll('[data-acc-state]').forEach((e) => { e.textContent = state(); }); MeUI.update();   // the page is not drawn again: the player may be typing
      } });
    },
    /* Main menu, without an account: a plate beside the cards, or a link among those of the fresco. With one, the portrait leads to it (js3d/me-ui.js). */
    button: function (link) {
      if (!MFAccount.available() || MFAccount.name()) return '';
      if (link) return `<button type="button" class="mfm-tojoin" data-act="account">${esc(tr('Rejoindre les Dieux'))}</button>`;
      return `<button type="button" class="mfm-join" data-act="account">${LAUREL}<span><b>${esc(tr('Rejoindre les Dieux'))}</b><small data-acc-state>${esc(state())}</small></span></button>`;
    },
    /* Points at that button once the introduction is over (docs/21): without an account, the progress is only kept here. Until it is closed, or the account opened. Then, with the account, points at the Codex: the present. The modes just opened come first. One note at a time. `at`: s before it shows. */
    invite: (at) => { const mode = MFProgress.note(); return MODES[mode] ? note({ at: at, id: mode, face: 'assets/ui/menus/athena.jpg', title: tr(GAME_MODES.find((m) => m.id === mode).nom), lines: [MODES[mode]()], close: 'acc-told' })
      : gifted() ? note({ cls: ' is-gift', at: at, title: tr('Votre petit cadeau comme promis ! :D'), lines: [tr('Le Codex raconte les mythes, montre vos créatures en 3D et explique les règles du jeu.')], close: 'acc-thanks' })
      : !invited() ? '' : note({ at: at, act: 'account', title: tr('Gardez votre progression'), lines: [tr("Elle n'est enregistrée que dans ce navigateur. Avec un compte, elle est sauvegardée et vous suit sur tous vos appareils."),
        MFProgress.codexOpen() ? tr('(En plus vous ferez plaisir au créateur du jeu !)') : tr('(En plus vous ferez plaisir au créateur du jeu ! Et accessoirement vous aurez droit à un petit cadeau 😏)')], call: tr('Créer un compte'), close: 'acc-later' }); },   // whoever has the Codex already is not promised it
    /* The player closes the note on a mode, or goes there: the next one, if any, takes its place. */
    explained: function (mode) { const box = document.querySelector('.mfm-invite'); if (!MFProgress.noteSeen(mode) || !box) return; const stage = box.parentNode; hideNote(); stage.insertAdjacentHTML('beforeend', this.invite(0.3)); this.point(stage); },
    /* Above the card of a mode, if there is room: the other cards stay in sight. Otherwise beside the button (on its left, or on its right when there is no room), under it when it is at the top of the screen, above it when it is at the bottom. The fresco of a small screen leaves the button out: the portrait then leads to the account. */
    point: function (stage) {
      const box = stage.querySelector('.mfm-invite'); if (!box) return;
      const mode = box.dataset.mode, to = (mode ? [`[data-act="mode"][data-id="${mode}"]`] : box.classList.contains('is-gift') ? ['.mfm-codex'] : ['.mfm-join[data-act="account"]', '.mfm-tojoin', '.mfm-me > button']).map((q) => stage.querySelector(q)).find((e) => e && e.offsetWidth); box.hidden = !to; if (!to) return;   // the menu is built before it is shown: called again then
      const W = stage.clientWidth, H = stage.clientHeight, o = stage.getBoundingClientRect(), r = to.getBoundingClientRect(), x = r.left - o.left, y = r.top - o.top, w = box.offsetWidth, h = box.offsetHeight, fit = (v, size, room) => Math.max(EDGE, Math.min(room - size - EDGE, v));
      const low = y > H * 0.2, over = !!mode && low && y - GAP - h >= EDGE, before = low && !over && x - w - GAP >= EDGE, after = low && !over && !before && x + r.width + GAP + w + EDGE <= W, beside = before || after, above = over || !beside && y + r.height + GAP + h + EDGE > H, left = before ? x - w - GAP : after ? x + r.width + GAP : fit(x + r.width / 2 - w / 2, w, W), tip = y + r.height * 0.3, top = beside ? fit(tip + 34 - h, h, H) : above ? y - GAP - h : y + r.height + GAP;   // beside: upwards, over the painting rather than the cards
      box.classList.toggle('is-under', !beside && !above); box.classList.toggle('is-above', above); box.classList.toggle('is-after', after); box.style.left = left + 'px'; box.style.top = top + 'px';
      box.style.setProperty('--tip', (beside ? tip - top : x + r.width / 2 - left) + 'px'); to.classList.add('is-shown');
    },
    laurel: LAUREL, state: state, faceKey: faceKey,   // for the profile (js3d/profile-ui.js)
    open: function (id) { if (invited()) MFProgress.tell(INVITE); const asked = id === 'connexion' || id === 'creer'; page = id && (asked ? !MFAccount.name() : MFAccount.name()) ? id : start(); direct = page === 'connexion' && asked; typed = page === 'creer' ? '' : MFAccount.last(); sure = false; },
    /* The two progresses come before any page of the menu. */
    urgent: () => { const t = MFAccount.two(); return !!t && !t.entering; },
    page: function () {
      if (this.urgent()) page = 'choix'; else if (page === 'choix' && !MFAccount.two()) page = start();
      if (!MFAccount.name() && ['compte', 'nouveau', 'nouveaucode', 'supprimer', 'icone', 'cadrer'].indexOf(page) >= 0) page = start();
      const v = PAGES[page]();
      return `<div class="mfm-bg"><img src="assets/ui/menus/bg-compte.jpg" alt="" draggable="false"></div><div class="mfm-page"><header class="mfm-head">${alone() ? '' : MFMenu.nav()}<h1>${esc(v[0])}</h1></header><main><form class="mfm-panel mfa${v[2] ? ' is-wide' : ''}" novalidate>${v[1]}</form></main></div>`;
    },
    painted: function (stage) { const box = stage.querySelector('.mfa-crop'); if (box) { handle(box); repaint(); } },
    input: function (el) { if (el.dataset.act === 'acc-zoom') { if (shot) zoom(fromSlider(+el.value)); } else if (!shut) { load(el.files[0]); el.value = ''; } },
    /* What has the keyboard when a page opens: its first field, unless that would raise the keyboard of a phone. Nothing when two progresses are compared: that choice is final. */
    first: (el) => (page === 'choix' ? null : (matchMedia('(hover: hover)').matches && el.querySelector('.mfa .field input')) || el.querySelector('button')),
    /* Straight to the main menu: false when the account keeps the screen. */
    leave: function () { if (shut || alone()) return false; if (page === 'choix') MFAccount.giveUp(); page = 'creer'; return true; },
    /* True when the account keeps the screen. */
    back: function () {
      if (shut || alone()) return true;
      if (page === 'choix') { MFAccount.giveUp(); show('connexion'); return true; }
      const to = page === 'donnees' ? from : page === 'connexion' && (direct || MFAccount.last()) ? '' : BACK[page]; if (!to) { page = 'creer'; return false; }
      show(to); return true;
    },
    act: function (name, id, el) {
      if (shut && name !== 'acc-see') return;
      if (name === 'acc-later') { MFProgress.tell(INVITE); hideNote(); }
      else if (name === 'acc-told') this.explained(id);
      else if (name === 'acc-thanks') { MFProgress.giftSeen(); hideNote(); }
      else if (name === 'acc-face' || name === 'acc-cut') { const face = name === 'acc-cut' ? cut() : id; run(() => MFAccount.setFace(face)).then((r) => { if (refused(r)) return; shot = null; show(name === 'acc-cut' ? 'compte' : 'icone'); toast(tr('Icône changée')); }); }
      else if (name === 'acc-go') { const n = document.getElementById('mfa-name'); if (n) typed = n.value.trim(); if (id === 'donnees') from = page; show(id); }
      else if (name === 'acc-see') { const i = document.getElementById(id), on = i.type === 'password'; i.type = on ? 'text' : 'password'; el.textContent = on ? tr('Cacher') : tr('Voir'); }
      else if (name === 'acc-copy') { const no = () => { el.textContent = tr('À noter à la main'); }; if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => { el.textContent = tr('Copié'); }, no); else no(); }
      else if (name === 'acc-noted') { if (!document.getElementById('mfa-noted').checked) { document.querySelector('.mfa .check').classList.add('is-asked'); return; } code = ''; if (MFAccount.two()) show('choix'); else home(tr('Progression enregistrée')); }
      else if (name === 'acc-keep') { MFAccount.choose(id === 'compte'); home(id === 'compte' ? tr('Progression retrouvée') : tr('Progression gardée')); }
      else if (name === 'acc-out') run(() => MFAccount.logout(sure || id === 'sure')).then((r) => {
        if (r.no === 'line' && MFUI.mode !== 'compte') MFMenu.ask(tr('Le serveur ne répond pas : ce que vous venez de jouer serait perdu.'), tr('Me déconnecter'), () => this.act('acc-out', 'sure'));   // js3d/profile-ui.js, js3d/me-ui.js
        else if (r.no === 'line') { sure = true; wrong(tr('Le serveur ne répond pas : ce que vous venez de jouer serait perdu. Appuyez encore une fois pour vous déconnecter quand même.')); }
        else if (r.no === 'two') { if (MFUI.mode !== 'compte') { MFUI.accountFrom = MFUI.mode; MFUI.mode = 'compte'; } show('choix'); } else if (!r.no) home(tr('Vous êtes déconnecté')); });
    },
    submit: function () {
      const n = document.getElementById('mfa-name'), f = FORMS[page]; if (!f || shut) return;
      if (n) { typed = n.value.trim(); if (!MFAccount.goodName(typed)) { wrong(why({ no: 'name' }), 'mfa-name'); return; } }
      if (['creer', 'oubli', 'nouveau'].indexOf(page) >= 0 && !MFAccount.strong(val('mfa-pass'))) { wrong(tr('Le mot de passe doit avoir au moins 8 caractères.'), 'mfa-pass'); return; }
      f();
    },
  };
})();
