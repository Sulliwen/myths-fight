/* =====================================================================
 * Myths Fight — stages.js
 * How far a player is (docs/21 « Changer l'avancement »): a ladder from the introduction to the last mode, on which an administrator can place any account (js3d/admin-ui.js).
 * A step says what is open in the menu, which quests are, and which powers are won ; cards, decks, embers and experience are not its business.
 * The Codex comes with any account: it is no step. The first one closes it, so that it is given again.
 * The trials and their quests come from TRIALS and QUESTS (js/data.js): a new god gets its steps without a line here.
 * ===================================================================== */
const MFStages = (function () {
  const copy = (o) => JSON.parse(JSON.stringify(o)), HELD = 60;   // HELD: seconds the player is said to have lasted in the lost fight that opened a quest
  function build() {
    const list = [], progress = { intro: false, arena: false, multi: false, wins: 0, opened: [], decks: 0, codex: 0, trials: 0, mortelle: false, mythique: false }, quests = {}, won = {};
    /* `opened`: the modes whose card has yet to turn over in the menu. `aside`: a player may go further without it. */
    const step = (id, name, opened, met, aside) => { list.push({ id: id, name: name, progress: Object.assign(copy(progress), { opened: opened }), quests: copy(quests), won: copy(won), met: met, aside: !!aside }); };
    step('nouveau', () => tr('Nouveau joueur'), [], () => true);
    progress.codex = 3; progress.intro = true; step('decks', () => tr('Introduction terminée'), [], (p) => p.intro);
    progress.decks = 2; progress.arena = true; step('arene', () => tr('Leçon des decks terminée'), ['ia'], (p) => p.arena);
    progress.multi = true; progress.trials = 1; step('defi', () => tr("Première partie d'Arène jouée"), ['defi', 'multi'], (p) => p.trials);
    for (const level of ['mortelle', 'mythique']) { progress[level] = true; step('ia-' + level, () => MFMenu.fill(tr('Niveau {0} ouvert'), AI_LEVELS[level].nom), [], (p) => p[level], true); }
    for (const sky in TRIALS) for (const D of TRIALS[sky]) {
      const god = () => Trials3D.godOf(D.id), quest = Object.keys(QUESTS).find((q) => QUESTS[q].trial === D.id);
      if (quest) {
        quests[quest] = { open: true, told: !!QUESTS[quest].silent, held: HELD };
        step(D.id + '-perdu', () => MFMenu.fill(tr('{0} : première défaite'), god()), [], (p) => p.quests.indexOf(quest) >= 0, true); quests[quest].told = true;
      }
      won[sky] = (won[sky] || []).concat(D.power);
      step(D.id, () => MFMenu.fill(tr('{0} : épreuve gagnée'), god()), [], (p) => (p.won[sky] || []).indexOf(D.power) >= 0);
    }
    progress.wins = MFProgress.HARD_WINS; step('sable', () => tr('Bac à sable ouvert'), ['sandbox'], (p) => p.wins >= MFProgress.HARD_WINS);
    progress.wins = MFProgress.EDITOR_WINS; step('editeur', () => tr('Éditeur de cartes ouvert'), [], (p) => p.wins >= MFProgress.EDITOR_WINS);
    return list;
  }
  const LIST = build();
  return {
    list: LIST, get: (id) => LIST.find((s) => s.id === id),
    /* A save (an object, as js/accounts.js collects it) moved to a step, as the server does it (server/accounts.mjs, `stage`): cards, decks, embers and experience stay. */
    place: function (save, id) {
      const s = this.get(id), c = Object.assign({}, save.collection || JSON.parse(JSON.stringify(MFCollection.fresh())), { won: copy(s.won) }); if (Array.isArray(c.rewards)) c.rewards = c.rewards.filter((r) => r && r.why !== 'defi');
      return Object.assign({}, save, { progress: copy(s.progress), quests: copy(s.quests), collection: c });
    },
    /* What a save says of it, for of(). */
    read: (save) => { const p = save.progress || {}, q = save.quests || {}, arena = !!(p.arena === undefined ? p.intro : p.arena), level = (v) => (v === undefined ? arena : !!v);
      return { intro: !!p.intro, arena: arena, mortelle: level(p.mortelle), mythique: level(p.mythique), trials: p.trials > 0, wins: p.wins || 0, quests: Object.keys(q).filter((k) => q[k] && q[k].open === true), won: (save.collection || {}).won || {} }; },
    /* The step a player has reached. steps: what the server tells of a save (server/accounts.mjs). */
    of: function (steps) { let at = LIST[0]; for (const s of LIST) if (s.met(steps)) at = s; else if (!s.aside) break; return at.id; },
  };
})();
