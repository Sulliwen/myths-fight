/* =====================================================================
 * Myths Fight — unlocks.js
 * What an administrator can unlock for a player (docs/21 « Débloquer »): the choices of the page « Administration » (js3d/admin-ui.js), and the gift they make together (js/gifts.js).
 * Pantheons, gods, cards and quests come from js/data.js: new ones get their line by themselves. A new mode needs its own here, as in js/stages.js.
 * ===================================================================== */
const MFUnlocks = (function () {
  const FIRST = MFCollection.fresh().skies, GROUPS = [], ITEMS = {}, last = (l) => l[l.length - 1], all = (keys, v) => { const o = {}; for (const k of keys) o[k] = typeof v === 'function' ? v(k) : v; return o; };
  /* needs: other choices that come with this one. */
  const group = (id, name) => { GROUPS.push({ id: id, name: name, items: [] }); };
  const item = (id, name, raise, needs) => { last(GROUPS).items.push(id); ITEMS[id] = { id: id, name: name, raise: raise, needs: needs || [] }; };
  const mode = (id) => () => tr(GAME_MODES.find((m) => m.id === id).nom);

  group('modes', () => tr('Modes'));
  item('intro', () => tr('Introduction terminée'), { progress: { intro: true } });
  item('ia', mode('ia'), { progress: { arena: true } }, ['intro']);
  item('ia-mortelle', () => MFMenu.fill(tr('Niveau {0} ouvert'), AI_LEVELS.mortelle.nom), { progress: { mortelle: true } }, ['ia']);
  item('ia-mythique', () => MFMenu.fill(tr('Niveau {0} ouvert'), AI_LEVELS.mythique.nom), { progress: { mythique: true } }, ['ia-mortelle']);
  item('lecon', () => tr('Leçon des decks terminée'), { progress: { decks: 2 } }, ['ia']);
  item('defi', mode('defi'), { progress: { trials: 1 } }, ['intro']);
  item('multi', mode('multi'), { progress: { multi: true } }, ['intro']);
  item('sandbox', mode('sandbox'), { progress: { wins: MFProgress.HARD_WINS } }, ['intro']);
  item('editeur', mode('editeur'), { progress: { wins: MFProgress.EDITOR_WINS } }, ['sandbox']);
  const REVEAL = { ia: ['arena', 1], defi: ['trials', 1], multi: ['multi', 1], sandbox: ['wins', MFProgress.HARD_WINS] };

  for (const sky in CARD_DECKS) {
    const cards = cardsOf(sky), ranked = cards.filter(hasRank), id = (what) => what + '-' + sky, own = (o) => ({ collection: o }); group(sky, () => tr(FACTIONS[sky].nom));
    if (FIRST.indexOf(sky) < 0) item(id('ciel'), () => tr('Peuple débloqué'), own({ skies: [sky] }));
    item(id('cartes'), () => tr('Toutes les cartes'), own({ own: all(cards.filter(isOwned).map((c) => c.key), (k) => cards.find((c) => c.key === k).max) }), FIRST.indexOf(sky) < 0 ? [id('ciel')] : []);
    item(id('niveaux'), () => tr('Tout au niveau maximum'), own({
      levels: all(ranked.map((c) => c.key), STAT_POINTS.levelMax - 1), lines: all(FACTIONS[sky].lineages.map((l) => l.creatureId), () => ({ xp: last(LINEAGE_CARD.levels) })),
      played: all(cards.filter((c) => !hasRank(c)).map((c) => MFCollection.playedKey(c.key, sky)), last(PLAYED_CARD.levels)),
    }), [id('cartes')]);
    for (const D of trialsOf(sky)) item('dieu-' + D.id, () => tr(FACTIONS[sky].powers[D.power].nom), own({ won: { [sky]: [D.power] } }));
  }

  const QUEST = { egide: () => tr("L'Égide d'Athéna"), rame: () => tr("La Rame d'Ulysse"), jugement: () => tr('La pomme d\'or'), temple: () => tr("Le temple d'Héliopolis"), ecriture: () => tr('La Maison de Vie'), porteur: () => tr('Le porteur d\'eau'), verites: () => tr('La salle des Deux Vérités'), brasserie: () => tr('La bière rouge'), uppsala: () => tr('Uppsala'), hote: () => tr('L\'hôte aveugle'), feux: () => tr('Les trois feux'), colline: () => tr('La colline de Govardhan'), tambour: () => tr('Le tambour de Shiva'), buffle: () => tr('L\'asura-buffle'), bali: () => tr('Les trois pas'), voeux: () => tr('Les mots du vœu'), gleipnir: () => tr('Un second serment') };
  group('quetes', () => tr('Quêtes terminées'));
  for (const id in QUESTS) item('quete-' + id, QUEST[id] || (() => id), { quests: { [id]: Object.assign({ open: true, told: true }, all(QUESTS[id].pieces.filter((g) => !QUESTS[id].goddesses || g.id !== 'jugement').map((g) => g.stat), (k) => QUESTS[id].pieces.find((g) => g.stat === k).n)) } });   // the Judgement: the player still chooses who has the apple
  group('profil', () => tr('Profil'));
  item('niveau', () => MFMenu.fill(tr('Niveau {0}'), UNLOCK.level), { profile: { xp: MFProfile.cost(UNLOCK.level), paid: { level: UNLOCK.level } } });   // paid: these levels bring no embers
  item('braises', () => MFMenu.fill(tr('{0} Braises'), UNLOCK.embers.toLocaleString(MFI18N.getLang())), { collection: { embers: UNLOCK.embers } });

  /* These choices and those that come with them. */
  function whole(ids) { const out = []; const add = (id) => { if (!ITEMS[id] || out.indexOf(id) >= 0) return; out.push(id); ITEMS[id].needs.forEach(add); }; ids.forEach(add); return out; }
  function gift(ids) {
    const g = { raise: whole(ids).reduce((a, id) => MFGifts.top(a, ITEMS[id].raise), {}), base: {}, reveal: {}, skies: {} };
    if (g.raise.progress) { g.base.progress = MFProgress.fresh(); g.reveal = REVEAL; }
    if (g.raise.collection) { g.base.collection = MFCollection.fresh(); for (const sky of g.raise.collection.skies || []) g.skies[sky] = MFCollection.starter(sky); }
    return g;
  }
  return {
    groups: GROUPS, items: ITEMS, whole: whole, gift: gift, every: () => Object.keys(ITEMS),
    /* What a player already has, of all that can be given. save: as the server keeps it. */
    held: function (save) { let o = {}; try { o = JSON.parse(save); } catch (e) {} return Object.keys(ITEMS).filter((id) => !MFGifts.adds(o, gift([id]))); },
  };
})();
