/* =====================================================================
 * Myths Fight 3D — judgement3d.js
 * « Le Jugement » (docs/20): the page where three goddesses plead for the golden apple, last lesson of Delphi against Eris (js3d/discorde3d.js, which leads here and tells the rest).
 * What the choice brings: js/judgement.js, QUESTS.jugement (js/data.js).
 * ===================================================================== */
const Judgement3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);
  /* --- The Judgement: three pleas, one apple --- */
  const helped = () => MFQuests.count('egide') > 0;
  const G = () => JUDGE.goddesses, pct = (v) => Math.round(Math.abs(v - 1) * 100);
  /* id → name, medallion, plea, what she gives, what she does when another is chosen. */
  const WHO = {
    hera: { name: () => tr('Héra'), plea: () => tr('« Je suis la reine des dieux. Je fais les rois, et je leur donne de quoi régner. »'),
      gives: () => fill(tr("Elle détourne vers vous {0} or par seconde de l'or d'Éris."), G().hera.gold), spite: () => fill(tr('Héra verse à Éris {0} or de plus par seconde.'), G().hera.tribute) },
    athena: { name: () => tr('Athéna'), plea: () => (helped() ? tr('« Vous avez déjà eu mon aide contre mon père. Vous en souvenez-vous ? »') : tr('« Les cités que je protège ne tombent pas. La vôtre peut en être. »')),
      gives: () => fill(tr("Vos créatures frappent {0} % plus fort. Elles et votre Sanctuaire subissent {1} % de dégâts en moins. Chaque coup fait grossir la pomme d'or {2} % de moins."), pct(G().athena.might), pct(G().athena.guard), pct(G().athena.swell)), spite: () => fill(tr("Athéna rend les créatures d'Éris {0} % plus fortes."), pct(G().athena.wrath)) },
    aphrodite: { name: () => tr('Aphrodite'), plea: () => tr("« On ne se bat pas quand on aime. Laissez-moi m'occuper de ses pommes. »"),
      gives: () => fill(tr("Les pommes d'Éris ne sèment plus la dispute : ses créatures alentour baissent les armes {0} s, et la pomme d'or rétrécit."), G().aphrodite.charm), spite: () => fill(tr("Aphrodite fait durer {0} s de plus les disputes de vos troupes."), G().aphrodite.longer) },
  };
  for (const id in WHO) WHO[id].face = `<img src="assets/ui/menus/${id}.jpg" alt="" draggable="false">`;
  const IDS = Object.keys(WHO), others = (id) => IDS.filter((k) => k !== id);
  let pick = '';
  function page() {
    const had = MFQuests.pick('jugement'); return '<div class="mfm-bg"><img src="assets/ui/menus/bg-olympe.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page">'
      + `<main class="mfj"><header>${MFMenu.nav()}<h1>${esc(tr('Le Jugement'))}</h1><p>${esc(tr("« À la plus belle », dit la pomme d'or. Trois déesses la réclament. À qui la donnez-vous ?"))}</p></header>`
      + `<div class="mfj-three">${IDS.map((id) => `<button type="button" data-act="judge" data-id="${id}" aria-pressed="${id === pick}"><span class="mfj-face">${WHO[id].face}</span><b>${esc(WHO[id].name())}</b><q>${esc(WHO[id].plea().replace(/^«\s*|\s*»$/g, ''))}</q><span class="mfj-gives">${esc(WHO[id].gives())}</span></button>`).join('')}</div>`
      + `<footer><p aria-live="polite">${pick ? `<b>${esc(tr('Les deux autres se vengeront :'))}</b> ${esc(others(pick).map((k) => WHO[k].spite()).join(' '))}` : esc(had ? fill(tr('{0} a la pomme pour l\'instant. Vous pouvez la donner à une autre, ou la lui laisser.'), WHO[had].name()) : tr('Celle que vous choisirez vous aidera contre Éris. Les deux autres ne vous le pardonneront pas.'))}</p><button type="button" class="mfm-play" data-act="judge-give"${pick ? '' : ' disabled'}>${esc(pick ? fill(tr('Donner la pomme à {0}'), WHO[pick].name()) : tr('Choisissez une déesse'))}</button></footer></main></div>`;
  }
  /* True: the page is to be drawn again. */
  function act(name, id) {
    if (name === 'judge') { if (!WHO[id] || id === pick) return false; pick = id; Sound.select(); return true; }
    if (!pick) return false;
    if (MFQuests.choose('jugement', pick)) Delphes3D.judged(); pick = ''; MFUI.mode = 'delphes'; return false;
  }
  return { page: page, act: act, back: () => { pick = ''; MFUI.mode = 'delphes'; }, who: (id) => WHO[id], others: others };
})();
