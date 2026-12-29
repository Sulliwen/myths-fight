/* =====================================================================
 * Myths Fight 3D — me-ui.js
 * The player's portrait on both main menus, and the short menu under it: profile, friends, account (docs/22 « Le portrait »). Shown by js/menu-ui.js, which sends here the action 'me'.
 * It opens and closes without drawing the page again: a card may be turning over.
 * ===================================================================== */
const MeUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);
  let open = false;

  const level = () => MFProfile.level().level;
  /* What deserves a dot: a message, someone who asks to be a friend, or the progress is not saved online. */
  const alert = () => { const f = FriendsUI.state(), t = TalksUI.state(), s = MFAccount.status(); return t.unread ? t.text : f.asks ? f.text : s === 'out' || s === 'offline' ? AccountUI.state() : ''; };
  const label = () => { const a = alert(); return tr('Profil, amis et compte') + (a ? ' · ' + a : ''); };
  function box() {
    const name = MFAccount.name(), on = MFAccount.available(), f = FriendsUI.state(), t = TalksUI.state(), item = (act, text, more) => `<button type="button" data-act="${act}"><span>${esc(text)}</span>${more || ''}</button>`;
    const note = !on ? '' : name || MFAccount.last() ? AccountUI.state() : tr('Sans compte, votre progression reste dans ce navigateur.');
    return `<p><b>${esc(name || fill(tr('Niveau {0}'), level()))}</b>${name ? `<span>${esc(fill(tr('Niveau {0}'), level()))}</span>` : ''}${note ? `<small>${esc(note)}</small>` : ''}</p>`
      + item('profile', tr('Profil')) + (on ? item('fr-open', tr('Amis'), name ? `<small${f.asks ? ' class="has-dot"' : ''}>${esc(f.text)}</small>` : '') + (name ? item('tk-list', tr('Messages'), t.unread ? `<small class="has-dot">${esc(t.text)}</small>` : '') : '') + item('account', name ? tr('Mon compte') : tr('Rejoindre les Dieux')) : '')
      + (WorkshopUI.allowed() ? item('workshop', tr('Rééquilibrage')) : '') + (MFAccount.admin() ? item('adm-open', tr('Administration')) : '');
  }
  function update() {
    document.querySelectorAll('.mfm-me').forEach((e) => {
      const b = e.firstElementChild, list = e.lastElementChild, html = open ? box() : '', had = list.contains(document.activeElement) ? document.activeElement.dataset.act : '';
      b.setAttribute('aria-expanded', open); b.setAttribute('aria-label', label()); b.lastElementChild.hidden = !alert(); list.hidden = !open;
      if (list.meWas === html) return; list.innerHTML = list.meWas = html; if (had && open) { const k = list.querySelector(`[data-act="${had}"]`); if (k) k.focus(); }
    });
  }
  return {
    button: function () {
      const name = MFAccount.name(), n = level();
      return `<div class="mfm-me"><button type="button" data-act="me" aria-expanded="${open}" title="${esc(tr('Profil, amis et compte'))}" aria-label="${esc(label())}">${name ? MFFaces.img(MFAccount.face()) : AccountUI.laurel}<b aria-hidden="true">${n}</b><i class="mfm-me-dot"${alert() ? '' : ' hidden'}></i></button><div class="mfm-me-box"${open ? '' : ' hidden'}>${open ? box() : ''}</div></div>`;
    },
    update: update,
    toggle: function () { open = !open; update(); },
    /* True when it was open. `back`: the keyboard returns to the portrait. */
    close: function (back) { if (!open) return false; open = false; update(); if (back) { const b = document.querySelector('.mfm-me > button'); if (b) b.focus(); } return true; },
  };
})();
