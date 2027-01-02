/* =====================================================================
 * Myths Fight 3D — journal-ui.js
 * « Journal des quêtes » (docs/20): every quest told to the player, in one place. On the left, all of them, whatever their people: those under way, the hints, the
 * trials already met. On the right, the one chosen: which god it helps against, its steps one after the other, and a single thing to do next.
 * The page of the trials (js3d/trials-ui.js) only shows, under the card of each god, the line that leads here. Rules: js/quests.js ; look: assets/ui/menus/journal.css.
 * ===================================================================== */
const JournalUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), img = (src) => `<img src="${src}" alt="" draggable="false">`;
  /* In the three other skies nobody opens a quest: after a first defeat, someone else than the god leaves a riddle in the journal (docs/20). */
  const ADVISER = { khemet: () => tr('Thot'), asgard: () => tr('Loki'), svarga: () => tr('Narada') };
  const RIDDLE = {
    anubis: () => tr('« Regardez votre main avant de jurer. On ne promet bien que ce qui ne coûte pas. »'),
    sekhmet: () => tr('« Sept mille jarres de bière sur la plaine, et Rê les avait fait teindre. J\'ai tenu le compte. Elle n\'aurait pas touché à de la bière blonde. »'),
    osiris: () => tr('« Un sphinx ne cède pas à la force. Il écoute celui qui sait lire ce qui est écrit à ses pieds. »'),
    re: () => tr('« Ce qui pousse au hasard, porté par des mains sales : il l\'a vu mille fois. Regardez ce que vous offrez, et qui l\'apporte. »'),
    thor: () => tr('« Rien n\'entame le fer de Thor, sauf ce qu\'il lance lui-même. Il suffit de ne pas lâcher. »'),
    tyr: () => tr('« Le fer casse, le loup aussi l\'a remarqué. Il ne craint que ce qui n\'existe pas. »'),
    odin: () => tr('« Le vieux ne demande jamais rien que vous n\'ayez vu. Mais avez-vous regardé qui tombait ? »'),
    agni: () => tr('« Le premier mange ce qui sort de vos demeures, le dernier vos morts. L\'autre, on ne l\'affame pas : un roi l\'a gavé de beurre douze ans, il en est tombé malade. »'),
    indra: () => tr('« Krishna a levé une colline pour tout un village. Personne n\'y était seul dessous. »'),
    shiva: () => tr('« Fermez les yeux à la quatrième. Le tambour, lui, ne se voile pas. »'),
    durga: () => tr('« Le buffle rit des lames, l\'éléphant du bâton. Devant la foudre, soyez lion, ou simplement homme. »'),
    vishnou: () => tr('« Il demandera toujours plus grand. Donnez loin de votre porte, et ne laissez pas de miettes entre deux dons. »'),
    brahma: () => tr('« Un vœu tient parole, mot pour mot. Cherchez ce qu\'il ne dit pas : un endroit, et une heure. »'),
  };
  const ADVISER_FACE = { khemet: 'assets/ui/cards/artefact-thot.jpg', asgard: 'assets/ui/menus/loki.jpg', svarga: 'assets/ui/menus/narada.jpg' };
  const oarGift = () => fill(tr("Votre rame est prête. Plantée, elle brise les vagues, qui emportent les troupes de Poséidon tout autour. Entre deux vagues, faites-la porter plus loin. Vous avez aussi {0} or de plus au départ."), QUESTS.rame.gold);
  /* The quests with lessons: their name, what is said while lessons remain, and once all are learnt. Then the places where they are taught: who speaks there, and the way in. */
  const TAUGHT = {
      rame: [() => tr("La Rame d'Ulysse"), () => tr("« Portez-la là où nul ne sait ce que c'est. »"), () => oarGift()],
      uppsala: [() => tr('L\'école d\'Uppsala'), () => tr('Une völva apprend à votre porte-serment à tenir parole. Chaque leçon l\'aide face à Thor.'), () => tr('Votre porte-serment ne lâchera plus le marteau. Allez voir Thor.')],
      gleipnir: [() => tr('Un second serment'), () => tr('Votre porte-serment a juré de lier Fenrir. Chaque leçon de la völva l\'aide face à Týr.'), () => tr('Votre porte-serment sait nouer Gleipnir. Allez voir Týr.')],
      hote: [() => tr('L\'hôte aveugle'), () => tr('Odin a pris les habits de Gestumblindi, qui se cache à Uppsala. Chaque leçon vous aide face à Odin.'), () => tr('Vous en savez autant que Gestumblindi. Allez voir Odin.')],
      jugement: [() => tr('La pomme d\'or'), () => tr('Une pomme d\'Éris est tombée à Delphes. Athéna y apprend au stagiaire à ne pas la frapper. Chaque leçon vous aide face à Éris.'), () => tr('Le stagiaire sait porter la pomme, et une déesse combat avec vous. Allez voir Éris.')],
      egide: [() => tr("L'Égide d'Athéna"), () => tr('L\'Égide est cachée à Delphes, en trois morceaux. Retrouvez-les dans le dos de Zeus, puis rejoignez Athéna dans son temple.'), () => tr('L\'Égide est complète, et vous savez la tenir. Allez voir Zeus.')],
      porteur: [() => tr('Le porteur d\'eau'), () => tr('Un prêtre y forme votre volontaire à porter l\'eau. Chaque leçon vous aide face à Hâpy.'), () => tr('Votre volontaire ne renverse plus rien, et il sait mesurer. Allez voir Hâpy.')],
      verites: [() => tr('La salle des Deux Vérités'), () => tr('Thot vous attend, assis sur la balance. Ce que vous y apprendrez vous aide face à Anubis.'), () => tr('Vous savez peser juste. Allez voir Anubis.')],
      brasserie: [() => tr('La bière rouge'), () => tr('Une doyenne y prépare la bière que Sekhmet prend pour du sang. Chaque leçon vous aide face à elle.'), () => tr('Vous savez tout de la bière rouge. Allez voir Sekhmet.')],
      ecriture: [() => tr('La Maison de Vie'), () => tr('Un prêtre y enseigne les hiéroglyphes. À chaque leçon, votre volontaire lit une stèle de plus face à Osiris.'), () => tr('Vous lisez les hiéroglyphes. Votre volontaire comprend toutes les stèles d\'Osiris.')],
      feux: [() => tr('Les trois feux'), () => tr('Un conteur vous attend dans la forêt de Naimisha. Chaque leçon vous aide face à Agni.'), () => tr('Vous savez allumer, tracer et nourrir un feu. Allez voir Agni.')],
      colline: [() => tr('La colline de Govardhan'), () => tr('Le conteur de Naimisha a peint l\'orage d\'Indra sur sa toile. Chaque leçon vous aide face à lui.'), () => tr('Vous savez lire le ciel et tenir la colline. Allez voir Indra.')],
      tambour: [() => tr('Le tambour de Shiva'), () => tr('Le conteur de Naimisha vous apprend à compter, à vous taire et à danser. Chaque leçon vous aide face à Shiva.'), () => tr('Vous savez suivre un tambour, même quand il se tait. Allez voir Shiva.')],
      buffle: [() => tr('L\'asura-buffle'), () => tr('Le conteur de Naimisha a peint le combat de la Déesse. Chaque leçon aide votre champion face à Durga.'), () => tr('Votre champion connaît les huit armes. Allez voir Durga.')],
      bali: [() => tr('Les trois pas'), () => tr('Le conteur de Naimisha vous apprend à mesurer la terre. Chaque leçon vous aide face à Vishnou.'), () => tr('Vous savez ce que valent trois pas. Allez voir Vishnou.')],
      voeux: [() => tr('Les mots du vœu'), () => tr('Le conteur de Naimisha connaît les vœux, et ce qu\'ils oublient. Chaque leçon vous aide face à Brahma.'), () => tr('Vous savez entendre ce qu\'un vœu ne dit pas. Allez voir Brahma.')],
      temple: [() => tr("Le temple d'Héliopolis"), () => tr('Un prêtre y enseigne comment on sert Rê. Chaque leçon vous aide contre lui.'), () => tr('Vous savez servir Rê. Vos quatre leçons vous aident contre lui.')] };
  const SCHOOL = { pronaia: ['athena', () => tr('Rejoindre Athéna')], temple: ['pretre', () => tr('Entrer au temple')], delphes: ['athena', () => tr('Aller à Delphes')], naimisha: ['conteur', () => tr('Aller dans la forêt')], verites: ['../verites/portrait.webp', () => tr('Entrer dans la salle')], brasserie: ['../brasserie/portrait.webp', () => tr('Entrer dans la brasserie')], uppsala: ['volva', () => tr('Aller à Uppsala')] };
  /* What is done in the two parts of « L'Égide d'Athéna »: their own sheets are the words of Athena, and only make sense once over. */
  const AEGIS = { ronde: () => tr('Retrouvez les trois morceaux du bouclier, dans le dos de Zeus.'), tisser: () => tr('Tressez les franges du bouclier.'), reflet: () => tr('Clouez la peau du bouclier, en rythme.'), meduse: () => tr('Rapportez la tête de Méduse, sans croiser son regard.') };
  const placeOf = (id) => (id === 'egide' && Athena3D.risen() ? 'pronaia' : QUESTS[id].place);   // the Aegis: at Delphi, then in the temple of Athena
  const faceOf = (id) => { if (id === 'rame') return 'assets/ui/menus/tiresias.jpg'; const s = SCHOOL[QUESTS[id].place][0]; return `assets/ui/menus/${s}${/\./.test(s) ? '' : '.jpg'}`; };
  const trialAt = (trial) => { const sky = Trials3D.skyOf(trial), i = trialsOf(sky).findIndex((D) => D.id === trial); return { sky: sky, i: i, D: trialsOf(sky)[i] }; };
  /* Every lesson learnt ; the Aegis must also be made one again. */
  const learnt = (id) => QUESTS[id].pieces.every((g) => MFQuests.got(id, g)) && (id !== 'egide' || MFQuests.marked(id, 'fused'));

  /* --- What the journal holds: { id, quest or hint, trial, sky, i, group } --- */
  const GROUPS = [['now', () => tr('En cours')], ['hint', () => tr('Indices')], ['won', () => tr('Défis relevés')]];
  function entries() {
    const l = []; for (const sky of Object.keys(CARD_DECKS)) trialsOf(sky).forEach((D, i) => {
      const id = Object.keys(QUESTS).find((q) => QUESTS[q].trial === D.id && MFQuests.isOpen(q)), at = { trial: D.id, sky: sky, i: i, D: D };
      if (id) l.push(Object.assign(at, { id: id, group: MFQuests.needed(id) ? 'now' : 'won' }));
      else if (RIDDLE[D.id] && !MFCollection.hasPower(sky, D.power) && MFCollection.trialOpen(sky, i) && MFQuests.isLost(D.id)) l.push(Object.assign(at, { id: 'indice-' + D.id, hint: true, group: 'hint' }));
    });
    return GROUPS.flatMap(([g]) => l.filter((e) => e.group === g));
  }
  const nameOf = (e) => (e.hint ? fill(tr('Indice de {0}'), ADVISER[e.sky]()) : TAUGHT[e.id][0]()), god = (e) => Trials3D.godOf(e.trial), power = (e) => FACTIONS[e.sky].powers[e.D.power];
  let chosen = '', fresh = false;
  /* id: the quest to read ; none: the first one under way. isNew: someone has just told about it, its page comes in with a light. */
  function open(id, isNew) { chosen = id || ''; fresh = !!isNew; }

  /* --- On the page of the trials --- */
  function pill(D) {
    const e = entries().find((x) => x.trial === D.id); if (!e) return '';
    const l = e.hint ? [] : stepsOf(e), n = l.filter((s) => s.ok).length;
    return `<button type="button" class="mjq-pill is-${e.group}" data-act="journal" data-id="${e.id}">${img(e.hint ? ADVISER_FACE[e.sky] : faceOf(e.id))}<span><b>${esc(nameOf(e))}</b><small>${esc(e.hint ? tr('À lire') : n === l.length ? tr('Quête finie') : fill(tr('Quête : {0} / {1}'), n, l.length))}</small></span></button>`;
  }
  function door() {
    const l = entries(), n = l.filter((e) => e.group !== 'won').length; if (!l.length) return '';
    return `<button type="button" class="mfm-second mjq-door" data-act="journal" data-id="">${paintIcon('quest')}${esc(tr('Journal des quêtes'))}${n ? `<i title="${esc(tr('En cours'))}">${n}</i>` : ''}</button>`;
  }

  /* --- The journal --- */
  const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function row(e, on) {
    const l = e.hint ? [] : stepsOf(e), n = l.filter((s) => s.ok).length, sub = e.group === 'now' && learnt(e.id) ? tr('Il reste à affronter {0}') : tr('Contre {0}');
    return `<button type="button" class="is-${e.group}" data-act="journal" data-id="${e.id}" aria-pressed="${on}">${img(powerArt(power(e)))}<span><b>${esc(nameOf(e))}</b><small>${esc(fill(sub, god(e)))}</small></span>${e.hint ? '' : n === l.length ? `<i class="is-done">${TICK}</i>` : `<i>${n} / ${l.length}</i>`}</button>`;
  }
  /* The steps, in order, the last one being the god himself. What a lesson brings is told once learnt, or when it comes next: the others keep their surprise. */
  function stepsOf(e) {
    const l = QUESTS[e.id].pieces.map((g) => {
      const ok = MFQuests.got(e.id, g); if (e.id === 'rame') return { ok: ok, redo: 'rame', name: tr("Porter la rame dans L'Arène"), text: tr("Elle est près de votre Sanctuaire. Confiez-la à une créature : elle marche sans se battre, et Hermès, qui protège les voyageurs, réduit de moitié les coups reçus. Si elle meurt, la rame revient au Sanctuaire. Plantez-la avant : une autre qui passe pourra la saisir.") };
      const where = e.id === 'egide' && g.id !== 'ronde' ? 'pronaia' : QUESTS[e.id].place, P = LessonPlaces.of(where); return { ok: ok, redo: where + '.' + e.id + '.' + g.id, name: P.NAME[g.id](), text: e.id === 'egide' ? AEGIS[g.id]() : P.BRINGS[g.id]() };
    });
    if (e.id === 'egide') l.push({ ok: learnt(e.id), redo: 'pronaia.egide.fuse', name: tr('Réunir les trois morceaux'), text: tr("L'Égide entière détourne la foudre de Zeus.") });
    const won = e.group === 'won'; l.push({ ok: won, fight: true, redo: e.sky + '.' + e.i, name: fill(tr('Affronter {0}'), god(e)), text: fill(won ? tr('Pouvoir gagné : {0}') : tr('À gagner : {0}'), power(e).nom) }); return l;
  }
  /* Any step done can be done again, straight from here. */
  const AGAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M17.800 2.500v4.600h-4.600" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function again(s) { const label = esc(fill(tr('Refaire : {0}'), s.name)); return `<button type="button" class="mjq-again" data-act="${s.fight ? 'trial' : 'redo'}" data-id="${s.redo}" title="${label}" aria-label="${label}">${AGAIN}</button>`; }
  function steps(e) {
    const l = stepsOf(e), next = l.findIndex((s) => !s.ok);
    return `<ol class="mjq-steps">${l.map((s, i) => `<li class="${s.ok ? 'is-done' : i === next ? 'is-next' : 'is-later'}"${i === next ? ' aria-current="step"' : ''}><i>${s.ok ? TICK : i + 1}</i><div><b>${esc(s.name)}</b>${s.ok || i === next || s.fight ? `<span>${esc(s.text)}</span>` : ''}${e.id === 'rame' && i === 0 && !s.ok ? QuickQuests.quest('rame') : ''}</div>${s.ok ? again(s) : ''}</li>`).join('')}</ol>`;
  }
  /* One thing to do next, in the large button: the lesson that comes, or the god once everything is learnt. The other way stays open beside it. */
  function ways(e) {
    const go = (main, act, id, text) => `<button type="button" class="${main ? 'mfm-play' : 'mfm-second'}" data-act="${act}" data-id="${id}">${esc(text)}</button>`, won = e.group === 'won', over = !e.hint && learnt(e.id);
    const fight = (main) => go(main, 'trial', e.sky + '.' + e.i, fill(tr('Affronter {0}'), god(e))); if (e.hint) return fight(true);
    const teach = e.id === 'rame' ? (main) => (over ? '' : go(main, 'mode', 'ia', tr("Aller dans L'Arène"))) : (main) => go(main, 'place', placeOf(e.id) + '.' + e.id, SCHOOL[placeOf(e.id)][1]());
    const can = MFCollection.hasPower(e.sky, e.D.power) || MFCollection.trialOpen(e.sky, e.i);   // a god whose turn has not come, though his quest is known (a gift of the administration)
    return won ? teach(false) + fight(false) : over && can ? fight(true) + teach(false) : teach(true) + (can ? fight(false) : '');
  }
  function words(e) {
    if (e.group !== 'won') return TAUGHT[e.id][learnt(e.id) ? 2 : 1]();
    return learnt(e.id) ? tr('Vous avez relevé ce défi. Chaque étape peut se refaire.') : tr('Vous avez relevé ce défi sans tout apprendre. Les autres leçons restent ouvertes.');
  }
  function leaf(e) {
    const again = !e.hint && MFQuests.reliving(e.id);
    return `<article class="mjq-leaf"><header>${img(e.hint ? ADVISER_FACE[e.sky] : faceOf(e.id))}<div><h2>${esc(nameOf(e))}</h2><p>${esc(fill(tr('Contre {0}'), god(e)))} · ${esc(FACTIONS[e.sky].nom)}${again ? ` · <em>${esc(tr('Vous revivez ce défi'))}</em>` : ''}</p></div></header>`
      + `<div class="mjq-body">${e.hint ? `<blockquote>${esc(RIDDLE[e.trial]())}</blockquote><p>${esc(fill(tr('Aucune quête n\'aide encore face à {0} : cet indice est tout ce que vous avez.'), god(e)))}</p>` : `<p>${esc(words(e))}</p>${steps(e)}`}</div><footer>${ways(e)}</footer></article>`;
  }
  function page() {
    const l = entries(), sky0 = Trials3D.skyNow(), e = l.find((x) => x.id === chosen) || l.find((x) => x.group !== 'won' && x.sky === sky0) || l[0], isNew = fresh; fresh = false; if (e) chosen = e.id;
    const list = GROUPS.map(([g, title]) => { const m = l.filter((x) => x.group === g); return m.length ? `<section><h2>${esc(title())}</h2><div>${m.map((x) => row(x, x === e)).join('')}</div></section>` : ''; }).join('');
    return `<div class="mfm-bg">${img(`assets/ui/menus/bg-${e ? e.sky : sky0}.jpg`)}</div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page mjq-page${isNew ? ' is-new' : ''}"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Journal des quêtes'))}</h1></header>`
      + (e ? `<main class="mjq"><nav class="mjq-list" aria-label="${esc(tr('Vos quêtes'))}">${list}</nav>${leaf(e)}</main>` : `<main class="mjq"><p class="mjq-none">${esc(tr("Aucune quête pour l'instant. Affrontez un dieu : s'il vous bat, quelqu'un viendra vous aider."))}</p></main>`) + '</div>';
  }
  return { page: page, open: open, pill: pill, door: door, entries: entries };
})();
