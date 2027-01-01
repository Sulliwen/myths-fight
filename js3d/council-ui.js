/* =====================================================================
 * Myths Fight 3D — council-ui.js
 * The council (docs/28): the administrators, and the contributors let in once enough of their work was accepted. They read the sheet of a proposal, try it in the real game, give an opinion ; an administrator decides.
 * The rights are checked by the server at each request (server/contribs.mjs). Shown by js/menu-ui.js (screen 'conseil'), which sends here the actions 'cnl-…'. The sheet, the states and the trial are those of js3d/forge-ui.js.
 * ===================================================================== */
const CouncilUI = (function () {
  const C = MFContrib, S = C.STATE, esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), day = (t) => new Date(t).toLocaleDateString(MFI18N.getLang(), { dateStyle: 'medium' });
  let list = null, cur = null, tab = 'works', busy = false, error = '', from = 'testeur', typed = '';   // list: as the server gives it { works, members, chief } ; cur: the proposal read ; typed: what goes with an opinion or a decision
  const redraw = () => MFMenu.redraw('conseil'), btn = (act, id, label, cls, off) => `<button type="button" class="${cls || 'mfm-link'}" data-act="cnl-${act}" data-id="${esc(id || '')}"${off || busy ? ' disabled' : ''}>${esc(label)}</button>`;
  const why = (r) => ({ right: tr('Votre place au conseil a changé. Revenez au menu.'), own: tr('C\'est votre contribution : un autre membre doit la juger.'), text: tr('Dites pourquoi : l\'auteur doit savoir quoi changer.'), state: tr('Cette contribution n\'attend plus d\'avis. Rouvrez la liste.') })[r.no] || ForgeUI.why(r);
  async function run(ask, done) { if (busy) return; busy = true; error = ''; redraw(); let r; try { r = await ask(); } catch (e) { r = { no: 'line' }; MFReport.note('conseil ' + e.message); } busy = false; if (r.no) error = why(r); else if (done) toast(done); redraw(); }
  const call = (a, m) => MFAccount.rule(a, m), look = async () => { const r = await call('council', {}); if (!r.no) { list = r; MFAccount.look(); } return r; };
  const read = async (id) => { const r = await call('work', { id: id }); if (!r.no) { cur = r; typed = ''; } return r; };
  const says = () => (error || busy ? `<p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || tr('Connexion…'))}</p>` : '');

  function works() {
    const l = list.works, row = (c) => `<li><button type="button" data-act="cnl-open" data-id="${c.id}"${busy ? ' disabled' : ''}><b>${esc(ForgeUI.nameOf(c))}</b><small>${esc([c.kind === 'peuple' ? tr('Peuple') : tr('Lignée'), c.mine ? tr('de vous') : fill(tr('de {0}'), c.by), day(c.sent)].join(' · '))}</small>${c.yes || c.nay ? `<em class="mfk-votes">${esc(fill(tr('{0} pour, {1} contre'), c.yes, c.nay))}</em>` : ''}${ForgeUI.chip(c.state)}</button></li>`;
    const part = (title, states) => { const some = l.filter((c) => states.indexOf(c.state) >= 0); return some.length ? `<h2>${esc(title)}</h2><ul class="mfk-list">${some.map(row).join('')}</ul>` : ''; };
    return (l.some((c) => c.state === S.sent) ? '' : `<p>${esc(tr('Aucune contribution n\'attend le conseil.'))}</p>`) + part(tr('À juger'), [S.sent]) + part(tr('Acceptées, à ajouter au jeu'), [S.yes]) + part(tr('Déjà jugées'), [S.redo, S.no, S.done]);
  }
  function members() {
    const ask = list.members.filter((p) => !p.admin && p.council === 2), sit = list.members.filter((p) => p.admin || p.council === 1);
    return (ask.length ? `<h2>${esc(tr('Demandent une place'))}</h2><ul class="mfk-people">${ask.map((p) => `<li><b>${esc(p.name)}</b><small>${esc(day(p.at))}</small>${p.text ? `<p>${esc(p.text)}</p>` : ''}<span>${btn('seat', '1.' + p.id, tr('Accepter'), 'mfd-yes')}${btn('seat', '3.' + p.id, tr('Refuser'))}</span></li>`).join('')}</ul>` : '')
      + `<h2>${esc(tr('Au conseil'))}</h2><ul class="mfk-people">${sit.map((p) => `<li><b>${esc(p.name)}</b><small>${esc(p.admin ? tr('Administrateur : juge et décide') : tr('Contributeur : essaie et donne son avis'))}</small>${list.chief && !p.admin ? `<span>${btn('seat', '0.' + p.id, tr('Retirer sa place'))}</span>` : ''}</li>`).join('')}</ul>`;
  }
  function home() {
    const asks = list ? list.members.filter((p) => !p.admin && p.council === 2).length : 0, key = (id, name, n) => `<button type="button" data-act="cnl-tab" data-id="${id}" aria-pressed="${tab === id}">${esc(name)}${n ? ` (${n})` : ''}</button>`;
    return `<main class="mfk" tabindex="0"><section class="mfm-panel mfd-admin mfk-body"><div class="mfm-seg" role="group" aria-label="${esc(tr('Le conseil'))}">${key('works', tr('Contributions'), list ? list.works.filter((c) => c.state === S.sent).length : 0)}${key('members', tr('Membres'), asks)}</div>${says()}${list ? (tab === 'works' ? works() : members()) : ''}</section></main>`;
  }
  const command = (c) => `node tools/contribution.js ${Duel.http()}/depot/${c.id}`;
  function one() {
    const c = cur, chief = !!(list && list.chief), own = list && (list.works.find((w) => w.id === c.id) || {}).mine, open = c.state === S.sent;
    const views = (c.opinions || []).length ? `<ul class="mfk-log">${c.opinions.map((o) => `<li class="${o.yes ? 'is-for' : 'is-against'}"><b>${esc(o.yes ? tr('Favorable') : tr('Défavorable'))}</b><small>${esc((o.me ? tr('vous') : o.by) + ' · ' + day(o.at))}</small>${o.text ? `<p>${esc(o.text)}</p>` : ''}</li>`).join('')}</ul>` : `<p>${esc(tr('Aucun avis pour l\'instant.'))}</p>`;
    const words = (open && (!own || chief)) || (chief && c.state === S.yes) ? `<label class="mfz-note">${esc(tr('Votre commentaire'))}<textarea data-act="cnl-text" maxlength="${C.LIMITS.note}" rows="4">${esc(typed)}</textarea></label>` : '';
    const view = open && !own ? `<div class="mfk-row"><b>${esc(tr('Votre avis'))}</b>${btn('vote', 'yes', tr('Favorable'))}${btn('vote', 'no', tr('Défavorable'))}</div>` : '';
    const rule = !chief ? '' : open ? `<div class="mfk-row is-rule"><b>${esc(tr('Décision'))}</b>${btn('rule', S.yes, tr('Accepter'), 'mfd-yes')}${btn('rule', S.redo, tr('Demander un ajustement'), 'mfd-yes is-some')}${btn('rule', S.no, tr('Refuser'))}</div>`
      : c.state === S.yes ? `<div class="mfk-next"><p>${esc(tr('Pour l\'ajouter au jeu, sur l\'ordinateur où il se développe :'))}</p><p class="mfk-cmd"><code>${esc(command(c))}</code>${btn('copy', '', tr('Copier'))}</p><p>${esc(tr('La commande prépare une branche à part. Il reste à rééquilibrer, puis à publier comme d\'habitude.'))}</p><div class="mfk-row is-rule">${btn('rule', S.done, tr('Elle est dans le jeu'), 'mfd-yes')}${btn('rule', S.redo, tr('Demander un ajustement'))}</div></div>` : '';
    return `<main class="mfk" tabindex="0"><section class="mfm-panel mfd-admin mfk-body"><p class="mfk-state">${ForgeUI.chip(c.state)} ${esc([c.kind === 'peuple' ? tr('Peuple') : tr('Lignée'), fill(tr('de {0}'), c.by), day(c.sent || c.saved)].join(' · '))}</p>${ForgeUI.tries('cnl-try', busy)}${says()}<div class="mfk-judge"><section><h2>${esc(tr('Avis du conseil'))}</h2>${views}</section><section>${words}${view}${rule}</section></div>${c.log.length ? `<details><summary>${esc(tr('Historique'))}</summary>${ForgeUI.history(c)}</details>` : ''}</section><section class="mfm-panel mfd-admin mfk-body">${ForgeUI.sheet(c)}</section></main>`;
  }
  return {
    page: () => `<div class="mfm-bg is-council"><img src="assets/ui/menus/bg-administration.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(cur ? ForgeUI.nameOf(cur) : tr('Le conseil'))}</h1></header>${cur ? one() : home()}</div>`,
    open: (mode, id) => { if (mode && mode !== 'conseil') from = mode; error = ''; cur = null; run(async () => { const r = await look(); return r.no || !id ? r : read(id); }); },
    from: () => from, back: () => { if (!cur) return false; cur = null; error = ''; run(look); return true; },
    act: function (name, id) {
      if (busy) return false; const a = name.slice(4);
      if (a === 'tab') { tab = id; return true; } else if (a === 'open') run(() => read(id)); else if (a === 'copy') navigator.clipboard.writeText(command(cur)).then(() => toast(tr('Copié')), () => toast(tr('Votre navigateur a refusé la copie.')));
      else if (a === 'try') MFEssai.start({ id: cur.id, pack: cur.pack, files: cur.files, server: Duel.http(), from: 'conseil' }, id);
      else if (a === 'vote') run(async () => { const r = await call('opinion', { id: cur.id, yes: id === 'yes', text: typed }); if (!r.no) { cur = r; typed = ''; } return r; }, tr('Avis enregistré'));
      else if (a === 'rule') { const to = +id, go = () => run(async () => { const r = await call('verdict', { id: cur.id, state: to, text: typed }); if (r.no) return r; cur = r; typed = ''; return look(); }, tr('L\'auteur est prévenu')); if ((to === S.redo || to === S.no) && !typed.trim()) { error = why({ no: 'text' }); return true; } if (to === S.no) MFMenu.ask(tr('Refuser cette contribution ?'), tr('Refuser'), go); else go(); }
      else if (a === 'seat') { const [n, ...who] = id.split('.'), go = () => run(async () => { const r = await call('enthrone', { id: who.join('.'), council: +n }); return r.no ? r : look(); }); if (+n === 0) MFMenu.ask(tr('Retirer sa place au conseil ?'), tr('Retirer'), go); else go(); }
      return false;
    },
    input: (el) => { if (el.dataset.act === 'cnl-text') typed = el.value; },
  };
})();
