/* =====================================================================
 * Myths Fight 3D — gift-ui.js
 * The gift of the first victory against the strongest AI with a people (docs/17 « La première victoire contre la Divine »): one lot for each lineage of that people, the player takes one, and receives cards of it, drawn at random.
 * Shown by js/menu-ui.js right after the end screen, staged as a people just won (reward(), same classes): the large card turns over in its rays, the text comes, then the lots one by one. Rules: firstWin, giftSky and openGift in js/decks.js. Look: assets/ui/menus/gift.css.
 * ===================================================================== */
const GiftUI = (function () {
  const { esc, fill } = MFMenu, img = (src, cls) => `<img src="${src}" alt="" draggable="false"${cls ? ` class="${cls}"` : ''}>`, ART = 'assets/ui/menus/', NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  let want = '', got = null;   // lineage of the lot chosen ; { sky, ref, keys } once received, until the player goes on
  const sky = () => (got ? got.sky : MFCollection.giftSky()), clear = () => { want = ''; got = null; };
  const lots = () => `<div class="mfg-lots" role="group" aria-label="${esc(tr('Choisissez un lot'))}">${MFCollection.lineages(sky()).map((ref, i) => `<button type="button" style="--i:${i}" data-act="gift-lot" data-id="${ref}" aria-pressed="${ref === want}"><span>${img(CardFace.portrait(ref, 1))}</span>${MFCollection.discovered(ref) ? '' : paintIcon('padlock')}<b>${esc(MFDeckUI.lineage(ref))}</b></button>`).join('')}</div>`;
  /* What the lot held: one card of each rank, with its number of copies. */
  const cards = () => `<div class="mfg-cards">${NUMERALS.map((rank, i) => {
    const key = got.ref + '.' + (i + 1), name = MFDeckUI.playedName(key, got.sky), n = got.keys.filter((k) => k === key).length;
    return `<article class="${CardFace.cssOf({ kind: 'lignee', ref: got.ref, rank: i + 1 })}" style="--i:${i}" aria-label="${esc(`${name} ${rank} × ${n}`)}"><span>${img(CardFace.portrait(got.ref, i + 1))}</span><b>${esc(name)}</b><i>${rank}</i><em>×${n}</em></article>`;
  }).join('')}</div>`;
  function page() {
    const S = sky(), n = MFCollection.giftSize(), still = want && !got, tight = (s) => esc(s).replace(/(\d) /, '$1\u00a0');   // still: only the choice has changed, nothing is staged again
    const prize = `<div class="mfm-prize${still ? '' : ' is-new'}">${still ? '' : MFMenu.burst()}<div class="mfm-card mfg-lot"><span class="mfm-pic${want ? ' is-line' : ''}">${img(want ? CardFace.portrait(want, 1) : ART + 'card-' + S + '.jpg')}</span><b>${esc(want ? MFDeckUI.lineage(want) : FACTIONS[S].nom)}</b><small>${esc(fill(tr('{0} cartes'), n))}</small>${still ? '' : img(ART + 'card-dos.jpg', 'mfm-veil')}</div></div>`;
    const button = (cls, act, id, label, off) => `<button type="button" class="${cls}" data-act="${act}" data-id="${id}"${off ? ' aria-disabled="true"' : ''}>${esc(label)}</button>`;
    return `<div class="mfm-bg">${img(ART + 'bg-' + S + '.jpg')}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page"><main class="mfm-reward mfg of-${S}${still ? ' is-still' : ''}">${prize}<section><p class="mfm-gain">${esc(fill(tr("Première victoire contre l'IA {0} : {1}"), AI_LEVELS[LOTS.first.level].nom, FACTIONS[S].nom))}</p>`
      + (got ? `<h1>${tight(fill(tr('{0} : {1} cartes reçues'), MFDeckUI.lineage(got.ref), n))}</h1><p>${esc(tr('Elles ont rejoint votre collection.'))}</p>${cards()}<div class="mfm-next">${button('mfm-play', 'gift-done', '', tr('Continuer'))}${button('mfm-second', 'gift-done', 'collection', tr('Voir dans la Collection'))}</div>`
        : `<h1>${esc(tr('Choisissez un lot'))}</h1><p>${esc(fill(tr("Chaque lot contient {0} cartes au hasard d'une lignée, avec plus de bas rangs que de hauts. Une lignée verrouillée se débloque aussi."), n))}</p>${lots()}<div class="mfm-next">${button('mfm-play', 'gift-take', '', tr('Recevoir ce lot'), !want)}</div>`) + '</section></main></div>';
  }
  /* True: the page must be drawn again. Once the lot is taken, key() has changed: the menu draws the page itself. */
  function act(name, id, ui) {
    if (name === 'gift-lot') { if (got || id === want || MFCollection.lineages(sky()).indexOf(id) < 0) return false; want = id; Sound.deal(1, 0); return true; }
    if (name === 'gift-take') { const S = sky(), keys = !got && want && MFCollection.openGift(want); if (keys) got = { sky: S, ref: want, keys: keys }; }
    else if (name === 'gift-done' && got) { const was = got; clear(); if (id) { MFDecks.sky(was.sky); MFDeckUI.won(was.keys); ui.mode = 'collection'; } Sound.select(); }
    return false;
  }
  return { due: () => !!sky(), key: () => sky() + (got ? '.' + got.ref : ''), page: page, act: act };
})();
