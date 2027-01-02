/* =====================================================================
 * Myths Fight 3D — me-ui.js
 * The player's portrait on both main menus, and the short menu under it: profile, signing in or out, creating an account (docs/22 « Le portrait »). Also the two icons at the bottom right, friends and messages. Shown by js/menu-ui.js, which sends here the action 'me'.
 * It opens and closes without drawing the page again: a card may be turning over.
 * ===================================================================== */
const MeUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);
  let open = false;

  const level = () => MFProfile.level().level;
  /* What deserves a dot on the portrait: news for an administrator, or the progress is not saved online. */
  const alert = () => { const s = MFAccount.status(); return asks() ? tr('Du nouveau dans Administration') : news() ? tr('Du nouveau dans l\'atelier') : s === 'out' || s === 'offline' ? AccountUI.state() : ''; };
  /* A request, or a message of a tester not seen yet on this browser (js3d/admin-ui.js). */
  const todo = () => news() || asks(), news = () => { const t = MFAccount.waits() || {}; return !!(t.news || t.works || t.seats); };   // news: the contributions (docs/28)
  const asks = () => { const t = MFAccount.todo(); return !!t && (t.asks > 0 || t.last > AdminUI.seen()); };
  const label = () => { const a = alert(); return tr('Profil et compte') + (a ? ' · ' + a : ''); };
  function box() {
    const name = MFAccount.name(), on = MFAccount.available(), item = (act, text, more, id) => `<button type="button" data-act="${act}"${id ? ` data-id="${id}"` : ''}><span>${esc(text)}</span>${more || ''}</button>`;
    const note = !on ? '' : name || MFAccount.last() ? AccountUI.state() : tr('Sans compte, votre progression reste dans ce navigateur.');
    return `<p><b>${esc(name || fill(tr('Niveau {0}'), level()))}</b>${name ? `<span>${esc(fill(tr('Niveau {0}'), level()))}</span>` : ''}${note ? `<small>${esc(note)}</small>` : ''}${TesterUI.mine(true)}</p>`
      + item('profile', tr('Profil'), todo() ? `<small class="has-dot">${esc(tr('Du nouveau'))}</small>` : '') + (on && !name ? item('account', tr('Se connecter'), '', 'connexion') + item('account', tr('Créer un compte'), '', 'creer') : '')
      + (name ? item('account', tr('Mon compte')) + item('acc-out', tr('Se déconnecter')) : '');
  }
  /* Friends and messages, for a player who has an account: an icon each, its name and its news in the bubble, a number when something waits. */
  function pals() {
    const f = FriendsUI.state(), t = TalksUI.state(), key = (act, sign, name, text, n) => `<button type="button" data-act="${act}" data-tip="${esc(name + (text ? '\n' + text : ''))}" aria-label="${esc(name + (text ? ' · ' + text : ''))}">${sign}${n ? `<em aria-hidden="true">${n > 99 ? '99+' : n}</em>` : ''}</button>`;
    return !MFAccount.available() || !MFAccount.name() ? '' : key('fr-open', paintIcon('band'), tr('Amis'), f.text, f.asks) + key('tk-list', paintIcon('quest'), tr('Messages'), t.text, t.unread + t.calls);
  }
  /* Their emblems, two painted icons one over the other: the hammer in the fire of Hephaestus, the marble head of Zeus and his lightning. */
  const FORGE = () => `<i class="mfm-emblem is-fire" aria-hidden="true">${paintIcon('skills/flame', 'is-behind')}${paintIcon('skills/hammer', 'is-before')}</i>`;
  const THRONE = () => `<i class="mfm-emblem is-thunder" aria-hidden="true">${paintIcon('skills/bolt', 'is-behind')}${paintIcon('trial', 'is-before')}</i>`;
  /* The workshop of the testers and the administration, on the page « Profil » (js3d/profile-ui.js). */
  function doors() {
    if (!MFAccount.name()) return ''; const tests = MFAccount.tests(), door = (act, cls, sign, name, text, dot) => `<button type="button" class="mfp-door${cls}" data-act="${act}">${sign}<span><b>${esc(name)}</b>${text ? `<small${dot ? ' class="has-dot"' : ''}>${esc(text)}</small>` : ''}</span></button>`;
    return `<div class="mfp-doors">${tests ? door('tst-open', ' is-forge', FORGE(), tr('Atelier du contributeur'), MFAccount.draft() ? tr('Progression d\'essai en cours') : tr('Créer, essayer et rééquilibrer le jeu'), news()) : door('tst-open', '', FORGE(), tr('Devenir contributeur'), MFAccount.tester() === 2 ? tr('Demande envoyée') : '')}${MFAccount.admin() ? door('adm-open', ' is-throne', THRONE(), tr('Administration'), asks() ? tr('Du nouveau') : tr('Comptes, contributeurs et messages'), asks()) : ''}</div>`;
  }
  /* The same two at the top of the list of the main menu, above the Codex: a small plate each. */
  function tools() {
    if (!MFAccount.name()) return ''; const plate = (act, cls, sign, name, dot) => `<button type="button" class="mfm-tool ${cls}${dot ? ' has-dot' : ''}" data-act="${act}"${dot ? ` aria-label="${esc(name + ' · ' + tr('Du nouveau'))}"` : ''}>${sign}<b>${esc(name)}</b></button>`;
    return (MFAccount.tests() ? plate('tst-open', 'is-forge', FORGE(), tr('Atelier du contributeur'), news()) : '') + (MFAccount.admin() ? plate('adm-open', 'is-throne', THRONE(), tr('Administration'), asks()) : '');
  }
  function update() {
    document.querySelectorAll('.mfm-tools').forEach((e) => { const html = tools(); if (e.toolsWas === html) return; const had = e.contains(document.activeElement) ? document.activeElement.dataset.act : ''; e.innerHTML = e.toolsWas = html; if (had) { const k = e.querySelector(`[data-act="${had}"]`); if (k) k.focus(); } });
    document.querySelectorAll('.mfm-pals').forEach((e) => { const html = pals(); if (e.palsWas === html) return; const had = e.contains(document.activeElement) ? document.activeElement.dataset.act : ''; e.innerHTML = e.palsWas = html; if (had) { const k = e.querySelector(`[data-act="${had}"]`); if (k) k.focus(); } });
    document.querySelectorAll('.mfm-me').forEach((e) => {
      const b = e.firstElementChild, list = e.lastElementChild, html = open ? box() : '', had = list.contains(document.activeElement) ? document.activeElement.dataset : null;
      b.setAttribute('aria-expanded', open); b.setAttribute('aria-label', label()); b.lastElementChild.hidden = !alert(); list.hidden = !open;
      if (list.meWas === html) return; list.innerHTML = list.meWas = html; if (had && open) { const k = list.querySelector(`[data-act="${had.act}"]${had.id ? `[data-id="${had.id}"]` : ''}`); if (k) k.focus(); }
    });
  }
  return {
    button: function () {
      const name = MFAccount.name(), n = level();
      return `<div class="mfm-me"><button type="button" data-act="me" aria-expanded="${open}" title="${esc(tr('Profil et compte'))}" aria-label="${esc(label())}">${name ? MFFaces.img(MFAccount.face()) : AccountUI.laurel}<b aria-hidden="true">${n}</b>${TesterUI.mine()}${MFAccount.draft() ? `<em class="mfz-draft">${esc(tr('Essai'))}</em>` : ''}<i class="mfm-me-dot"${alert() ? '' : ' hidden'}></i></button><div class="mfm-me-box"${open ? '' : ' hidden'}>${open ? box() : ''}</div></div>`;
    },
    doors: doors, tools: () => `<div class="mfm-tools">${tools()}</div>`,
    corner: () => `<nav class="mfm-pals" aria-label="${esc(tr('Amis'))}">${pals()}</nav>`,
    update: update,
    toggle: function () { open = !open; update(); },
    /* True when it was open. `back`: the keyboard returns to the portrait. */
    close: function (back) { if (!open) return false; open = false; update(); if (back) { const b = document.querySelector('.mfm-me > button'); if (b) b.focus(); } return true; },
  };
})();
