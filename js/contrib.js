/* =====================================================================
 * Myths Fight — contrib.js
 * Contributions (docs/28): a lineage or a whole people proposed by a contributor. A contribution is data, never code: this file says what it may hold (`shape`, the only way in, on the server as in the browser),
 * what is still missing (`judge`), and writes the instructions the contributor gives to the AI of their choice (`ask…`). Models are checked by js/contrib-glb.js ; a contribution is played by js/essai.js.
 * Shared by the game, the server (server/contribs.mjs) and the merge (tools/contribution.js). It draws nothing.
 * ===================================================================== */
const MFContrib = (function () {
  const TIERS = ['mortel', 'mythique', 'mythologique', 'legendaire'], SKIES = ['olympe', 'khemet', 'asgard', 'svarga'], KINDS = ['lignee', 'peuple'];
  const STATE = { draft: 0, sent: 1, redo: 2, yes: 3, no: 4, done: 5 };   // being made, before the council, to be adjusted, accepted, refused, in the game
  const KNOTS = ['A1', 'L1', 'L2', 'L3', 'L4', 'L5', 'C1', 'C2', 'C3', 'B1', 'R1', 'R2', 'R3', 'R4', 'R5'], STATS = ['hp', 'dmg', 'range', 'speed', 'atkSpeed', 'vision'], CLIPS = ['idle', 'walk', 'attack', 'death'];
  const ROLES = ['tank', 'melee', 'ranged', 'fast', 'aoe', 'flyer', 'heavy'], ATTACKS = ['tranchant', 'perce', 'contondant', 'magie', 'siege'], ARMORS = ['sansArmure', 'rembourre', 'maille', 'plaque', 'ecaille'];
  /* « à équilibrer ». pack: letters of a whole proposal ; open: proposals of one contributor not settled yet ; points, seat: what an accepted one is worth, and what it takes to ask for a place on the council. */
  const LIMITS = { pack: 200000, open: 5, model: 3 * 1048576, pic: 400 * 1024, lineages: [6, 10], powers: 5, points: { lignee: 1, peuple: 3 }, seat: 3, note: 1000, size: [0.8, 7], contact: [0.15, 0.85], walk: [0.4, 2.5] };
  const TEXT = { nom: 40, lignee: 40, b: 40, lore: 800, rankLore: 600, thread: 200, look: 600, second: 240, source: 300, idea: 400, gap: 400, note: 400, branch: 30, path: 40, why: 70, skill: 40, myth: 260, desc: 320, about: 1200, lieu: 40, sanctuaire: 40 };
  /* Skills that only mean something for one lineage of Olympus (js/skill-trees.js): not offered. */
  const OWN = ['claws', 'fierce', 'skystar', 'coil', 'choke', 'rampart', 'mason', 'hurl', 'crater', 'wideeye', 'shriek', 'marble', 'shelter', 'maw', 'teeth'];

  /* --- What comes in --- */
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v), at = (o, k) => (plain(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined), list = (v) => (Array.isArray(v) ? v : []);
  /* No sign that means something to a page or to the game: these words are shown to everyone. */
  const words = (v, max) => (typeof v === 'string' ? v : '').slice(0, max * 2).normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]+/g, ' ').replace(/"([^"]*)"/g, '« $1 »').replace(/&/g, 'et').replace(/["<>`{}\\]/g, '').replace(/ {2,}/g, ' ').trim().slice(0, max);
  const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 10000) / 10000)) : d), pick = (v, of, d) => (of.indexOf(v) >= 0 ? v : d), slug = (v, max) => (typeof v === 'string' && /^[a-z][a-z0-9]*$/.test(v) && v.length >= 3 && v.length <= (max || 14) ? v : ''), word = (v) => (typeof v === 'string' && /^[a-z][a-zA-Z0-9]{0,15}$/.test(v) ? v : ''), hex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '');
  const each = (keys, f) => { const o = {}; for (const k of keys) { const v = f(k); if (v !== undefined) o[k] = v; } return o; }, ref = (v) => (typeof v === 'string' && /^[a-z]{3}_[a-z0-9]{2,20}$/.test(v) ? v : '');
  function shapeLineage(l) {
    l = plain(l) ? l : {}; const T = TEXT;
    return { id: slug(l.id), lignee: words(l.lignee, T.lignee), b: words(l.b, T.b), role: pick(l.role, ROLES, ''), like: ref(l.like), attack: pick(l.attack, ATTACKS, ''), armor: pick(l.armor, ARMORS, ''),
      base: each(STATS, (k) => num(at(l.base, k), 0, 9999)), noms: each(TIERS, (k) => words(at(l.noms, k), T.nom)), rankLore: each(TIERS, (k) => words(at(l.rankLore, k), T.rankLore)), lore: words(l.lore, T.lore), thread: words(l.thread, T.thread),
      tiers: TIERS.map((_, i) => { const t = list(l.tiers)[i]; return each(['look', 'second', 'source', 'idea', 'gap', 'note'], (k) => words(at(t, k), T[k]) || undefined); }),
      branches: [0, 1, 2].map((i) => words(list(l.branches)[i], T.branch)), paths: [0, 1, 2].map((i) => { const p = list(l.paths)[i]; return { nom: words(at(p, 'nom'), T.path), why: words(at(p, 'why'), T.why), side: pick(at(p, 'side'), ['L', 'R'], 'L') }; }),
      skills: each(KNOTS, (k) => { const s = at(l.skills, k); if (!plain(s)) return undefined; const n = {}; for (const p of Object.keys(plain(s.n) ? s.n : {}).slice(0, 8)) if (word(p) && num(s.n[p], -9999, 9999) !== undefined) n[p] = num(s.n[p], -9999, 9999); return { fx: word(s.fx), icon: word(s.icon), n: n, nom: words(s.nom, T.skill), myth: words(s.myth, T.myth) }; }) };
  }
  function shapePeople(p) {
    p = plain(p) ? p : {}; const T = TEXT, s = plain(p.specialty) ? p.specialty : {}, t = plain(p.tower) ? p.tower : {};
    return { id: slug(p.id), nom: words(p.nom, 24), lieu: words(p.lieu, T.lieu), like: pick(p.like, SKIES, ''), accent: hex(p.accent), banner: hex(p.banner), sanctuaire: words(p.sanctuaire, T.sanctuaire), about: words(p.about, T.about), specialty: { like: pick(s.like, SKIES.slice(0, 3), ''), nom: words(s.nom, T.nom) }, tower: { nom: words(t.nom, T.nom), lore: words(t.lore, T.lore) },
      powers: list(p.powers).slice(0, LIMITS.powers).map((w) => { w = plain(w) ? w : {}; return { like: typeof w.like === 'string' && /^[a-z_]{2,20}$/.test(w.like) ? w.like : '', nom: words(w.nom, T.nom), desc: words(w.desc, T.desc), idea: words(w.idea, T.about), cost: num(w.cost, 20, 400), cooldown: num(w.cooldown, 5, 300) }; }) };
  }
  /* How each model is shown: height, in units of the game ; turn: quarter turns ; contact: share of the attack at which the blow lands or the shot leaves ; walk: pace of the steps ; clips: names in the file ; dur: seconds of the attack ; bone: where a shot leaves from. */
  const shapeModel = (m) => (plain(m) ? { height: num(m.height, LIMITS.size[0], LIMITS.size[1], 2.6), turn: num(Math.round(m.turn), 0, 3, 0), contact: num(m.contact, LIMITS.contact[0], LIMITS.contact[1], 0.5), walk: num(m.walk, LIMITS.walk[0], LIMITS.walk[1], 1), dur: num(m.dur, 0.2, 10, 1), bone: words(m.bone, 60),
    clips: each(CLIPS, (k) => words(at(m.clips, k), 60) || undefined) } : undefined);
  /* The proposal as it will be kept: what is not in the format is not there any more. null: nothing of it can be read. */
  function shape(o) {
    if (!plain(o) || KINDS.indexOf(o.kind) < 0) return null;
    const P = { v: 1, kind: o.kind, idea: words(o.idea, 2000), sky: o.kind === 'lignee' ? pick(o.sky, SKIES, 'olympe') : '', lineages: list(o.lineages).slice(0, o.kind === 'lignee' ? 1 : LIMITS.lineages[1]).map(shapeLineage) };
    if (o.kind === 'peuple') P.people = shapePeople(o.people);
    P.models = each(slots(P).map((s) => s.id), (k) => shapeModel(at(o.models, k)));
    return JSON.stringify(P).length <= LIMITS.pack ? P : null;
  }

  /* --- The files: one model for each tier, one for the dwelling ; for a people, its Sanctuary and its tower too. Two or three pictures of each, taken by the workshop, for the cards and the sheets. --- */
  function slots(P) {
    const l = [];
    if (P.kind === 'peuple') l.push({ id: 'sanctuaire', place: true }, { id: 'tour', place: true });
    for (const L of P.lineages) if (L.id) { for (const t of TIERS) l.push({ id: L.id + '.' + t, line: L.id, tier: t }); l.push({ id: L.id + '.demeure', line: L.id, place: true }); }
    return l;
  }
  const pics = (slot) => (slot.place ? ['idle'] : ['idle', 'attack']).map((p) => slot.id + '.' + p);
  const fileNames = (P) => slots(P).reduce((l, s) => l.concat(s.id, pics(s)), []);
  /* Powers whose workings a people may take: not the second and third ranks of a wonder. A `toggle` is paid as long as it lasts: it has neither cost nor wait. */
  const lent = (G) => { const o = {}; for (const f in G.FACTIONS) for (const w of G.FACTIONS[f].powers) if (w.wonder == null) o[w.id] = w; return o; }, FOLK = ['olympe', 'khemet', 'asgard'];   // FOLK: whose specialty can be taken ; that of Svarga comes with a sixth power
  const sky = (P) => (P.kind === 'peuple' ? P.people.like || 'olympe' : P.sky), refOf = (P, L) => sky(P).slice(0, 3) + '_' + L.id;
  const title = (P) => (P.kind === 'peuple' ? P.people.nom : (P.lineages[0] || {}).lignee) || '';

  /* --- What the rules of the game allow. G: { FACTIONS, CREATURES, LINEAGE_SKILLS, ARCH, SKILL_SAYS }, the game itself. --- */
  /* Every skill of the game that another lineage may take: its numbers, between the least and the most any lineage has, with some room. */
  function effects(G) {
    const E = {}; for (const id in G.LINEAGE_SKILLS) { const S = G.LINEAGE_SKILLS[id].skills; for (const k in S) { const s = S[k]; if (OWN.indexOf(s.fx) >= 0 || !G.SKILL_SAYS[s.fx]) continue; const e = E[s.fx] = E[s.fx] || { n: {}, seen: 0 }; e.seen++; for (const p in s.n) { if (typeof s.n[p] !== 'number') continue; const r = e.n[p] = e.n[p] || { lo: Infinity, hi: -Infinity, of: 0 }; r.of++; r.lo = Math.min(r.lo, s.n[p]); r.hi = Math.max(r.hi, s.n[p]); } } }
    for (const f in E) for (const p in E[f].n) { const r = E[f].n[p]; r.need = r.of === E[f].seen; r.min = Math.round((r.lo > 0 ? r.lo * 0.6 : r.lo) * 1000) / 1000; r.max = Math.round((r.hi > 0 ? r.hi * 1.4 : r.hi) * 1000) / 1000; if (p === 'times') r.min = Math.max(1.05, r.min); if (Number.isInteger(r.lo) && Number.isInteger(r.hi)) { r.whole = true; r.min = Math.max(1, Math.floor(r.min)); r.max = Math.ceil(r.max); } }
    return E;
  }
  const icons = (G) => { const o = {}; for (const id in G.LINEAGE_SKILLS) for (const k in G.LINEAGE_SKILLS[id].skills) o[G.LINEAGE_SKILLS[id].skills[k].icon] = 1; return Object.keys(o).sort(); };
  const shoots = (role) => role === 'ranged' || role === 'flyer';
  const room = (G, role) => { const b = G.ARCH[role].base, o = {}; for (const k of STATS) { const wide = k === 'hp' ? [0.5, 2.1] : k === 'range' ? [0.8, 1.3] : [0.6, 1.6]; o[k] = [b[k] * wide[0], b[k] * wide[1]].map((v) => Math.round(v * 100) / 100); } return o; };
  const T = (s, ...v) => v.reduce((t, x, i) => t.split('{' + i + '}').join(x), typeof tr === 'function' ? tr(s) : s);
  /* What is missing or wrong in the sheet, one sentence each ; an empty list: the sheet is complete. */
  function judge(P, G) {
    const bad = [], say = (who, s, ...v) => bad.push((who ? who + ' : ' : '') + T(s, ...v)), E = effects(G), I = icons(G), ids = {}, names = {};
    for (const f in G.FACTIONS) if (!(P.kind === 'peuple' && f === sky(P))) for (const L of G.FACTIONS[f].lineages) if (P.kind === 'peuple' || f === P.sky) ids[L.id] = 1;
    if (!P.lineages.length) say('', 'La fiche est vide.');
    if (P.kind === 'peuple') {
      const p = P.people, n = P.lineages.length, used = {};
      for (const [k, s] of [['id', 'Il manque un identifiant : 3 à 14 lettres minuscules, sans accent.'], ['nom', 'Il manque le nom du peuple.'], ['lieu', 'Il manque le lieu où vit ce peuple.'], ['like', 'Il manque le peuple du jeu dont il emprunte le décor et les sons.'], ['accent', 'Il manque la couleur vive, comme #c9a227.'], ['banner', 'Il manque la couleur de la bannière, comme #1f4e79.'], ['sanctuaire', 'Il manque le nom du Sanctuaire.'], ['about', 'Il manque la présentation du peuple.']]) if (!p[k]) say('', s);
      if (G.FACTIONS[p.id]) say('', 'Ce peuple existe déjà dans le jeu.'); if (!p.specialty.nom || !p.specialty.like) say('', 'Il manque la spécialité du peuple.'); if (!p.tower.nom || !p.tower.lore) say('', 'Il manque le nom ou l\'histoire de la tour.');
      if (n < LIMITS.lineages[0]) say('', 'Un peuple a au moins {0} lignées. Il y en a {1}.', LIMITS.lineages[0], n);
      if (p.powers.length !== LIMITS.powers) say('', 'Un peuple a {0} pouvoirs divins. Il y en a {1}.', LIMITS.powers, p.powers.length);
      const known = lent(G); if (Object.keys(G.FACTIONS).some((f) => f !== p.id && f.slice(0, 3) === p.id.slice(0, 3))) say('', 'Les trois premières lettres de l\'identifiant sont déjà celles d\'un autre peuple.');
      p.powers.forEach((w, i) => { const who = w.nom || T('Pouvoir {0}', i + 1); if (!w.nom || !w.desc) say(who, 'Il manque le nom ou la description.'); if (!known[w.like]) say(who, 'Choisissez un pouvoir du jeu dont il reprend la mécanique.'); else if (used[w.like]) say(who, 'Deux pouvoirs ne peuvent pas reprendre la même mécanique.'); used[w.like] = 1; if (known[w.like] && known[w.like].mode !== 'toggle' && (w.cost === undefined || w.cooldown === undefined)) say(who, 'Il manque son coût ou son attente.'); });
    }
    P.lineages.forEach((L, i) => {
      const who = L.lignee || T('Lignée {0}', i + 1);
      if (!L.id) say(who, 'Il manque un identifiant : 3 à 14 lettres minuscules, sans accent.'); else if (ids[L.id] || L.id === 'tour') say(who, 'L\'identifiant « {0} » est déjà pris.', L.id); ids[L.id] = 1;
      if (!L.lignee) say(who, 'Il manque le nom de la lignée.'); if (!L.b) say(who, 'Il manque le nom de la demeure.'); if (!L.lore) say(who, 'Il manque l\'histoire de la lignée.'); if (!L.thread) say(who, 'Il manque le fil rouge.');
      if (!L.role) say(who, 'Il manque le rôle.'); if (!L.attack || !L.armor) say(who, 'Il manque le type d\'attaque ou d\'armure.');
      const M = G.CREATURES[L.like]; if (!M) say(who, 'Choisissez une lignée du jeu qui lui prête ses sons, et son corps en attendant le sien.'); else if (L.role && !!M.base.projectile !== shoots(L.role)) say(who, 'La lignée qui lui prête son corps doit se battre comme elle : au contact, ou à distance.');
      if (L.role) { const R = room(G, L.role); for (const k of STATS) { const v = L.base[k]; if (v !== undefined && (v < R[k][0] || v > R[k][1])) say(who, '« {0} » vaut {1} : il faut entre {2} et {3}.', k, v, R[k][0], R[k][1]); } }
      TIERS.forEach((t, j) => { const n = L.noms[t], N = T('palier {0}', j + 1); if (!n) say(who, 'Il manque le nom ({0}).', N); else { if (names[n]) say(who, 'Le nom « {0} » sert deux fois.', n); names[n] = 1; } if (!L.rankLore[t]) say(who, 'Il manque le récit ({0}).', N); if (!L.tiers[j].look) say(who, 'Il manque l\'apparence ({0}).', N); if (j && !L.tiers[j].source) say(who, 'Il manque la source ({0}).', N); });
      if (L.branches.some((b) => !b)) say(who, 'Il manque le nom d\'une branche de l\'arbre.'); if (L.paths.some((p) => !p.nom || !p.why)) say(who, 'Il manque une voie toute faite.');
      const seen = {};
      for (const k of KNOTS) {
        const s = L.skills[k]; if (!s) { say(who, 'Il manque la compétence {0}.', k); continue; }
        if (!s.nom || !s.myth) say(who, 'Il manque le nom ou l\'anecdote ({0}).', k); if (I.indexOf(s.icon) < 0) say(who, 'L\'icône « {0} » n\'existe pas ({1}).', s.icon, k);
        const e = E[s.fx]; if (!e) { say(who, 'L\'effet « {0} » n\'existe pas ({1}).', s.fx, k); continue; } if (seen[s.fx]) say(who, 'L\'effet « {0} » sert deux fois ({1}).', s.fx, k); seen[s.fx] = 1;
        for (const p in e.n) { const r = e.n[p], v = s.n[p]; if (v === undefined) { if (r.need) say(who, 'Il manque le nombre « {0} » ({1}).', p, k); } else if (v < r.min || v > r.max || (r.whole && !Number.isInteger(v))) say(who, '« {0} » vaut {1} : il faut entre {2} et {3}.', k + ' ' + p, v, r.min, r.max); }
        for (const p in s.n) if (!e.n[p]) say(who, 'Le nombre « {0} » ne sert à rien ici ({1}).', p, k);
      }
    });
    return bad;
  }

  /* --- A lineage of the game in this same format: the example given to the AI, and a check that the format fits the game. notes: SHEET_NOTES, when it is there. --- */
  function read(G, id, notes) {
    let L = null; for (const f in G.FACTIONS) L = L || G.FACTIONS[f].lineages.find((l) => l.creatureId === id); const C = G.CREATURES[id], S = G.LINEAGE_SKILLS[id], N = (notes || {})[id] || { tiers: [] }, side = (p) => (p.own.indexOf('L1') >= 0 ? 'L' : 'R');
    return shapeLineage({ id: L.id, lignee: L.lignee, b: L.b, role: L.role, like: id, attack: C.attack, armor: C.armor, base: each(STATS, (k) => C.base[k]), noms: L.noms, rankLore: L.rankLore, lore: L.lore, thread: N.thread, tiers: N.tiers,
      branches: ['L', 'C', 'R'].map((b) => S.branches[b]()), paths: S.paths.slice(0, 3).map((p) => ({ nom: p.nom(), why: p.why(), side: side(p) })), skills: each(KNOTS, (k) => { const s = S.skills[k]; return s && { fx: s.fx, icon: s.icon, n: s.n, nom: s.nom(), myth: s.myth ? s.myth() : '' }; }) });
  }

  /* ============================ The instructions for the AI. In French, like the sources of the game ; the images in English, as the validated ones were. ============================ */
  const RULES = `RÈGLES DE MYTHS FIGHT
- Une lignée, ce sont QUATRE êtres, un par palier, reliés par un fil rouge visible (un objet, une marque, un trait qui se transforme) :
  1. mortel (rangs 1-2) : un humain ou un animal bien réel. Ce qu'un sceptique aurait vu, d'où la légende a pu naître. Aucune magie.
  2. mythique (rangs 3-4) : un peuple ou un prodige, sans grande légende à lui.
  3. mythologique (rangs 5-6) : un héros ou un monstre des grands récits, avec son nom.
  4. legendaire (rang 7) : un dieu ou un immortel.
- Tout vient de sources réelles de cette culture. Cite l'œuvre, et le passage si tu le connais. Si tu n'es pas sûr qu'un être ou un texte existe, ne l'utilise pas et dis-le-moi. N'invente jamais une source.
- Ne mélange pas deux cultures. Garde les noms que ce peuple donne à ses êtres, jamais un nom occidental.
- Un être encore prié aujourd'hui n'est jamais ridicule ni bestial ; vaincu, il se retire au lieu de mourir.
- Style des récits : français simple, phrases courtes, au présent ou au passé, une image forte, une pointe d'humour pince-sans-rire quand le sujet le permet. Pas de superlatifs, pas de grandes phrases vides. Ne dis jamais ce qui s'écarte des sources.
- Pas de guillemets droits dans les textes : écris « ainsi ».`;
  const json = (o) => '```json\n' + JSON.stringify(o, null, 1) + '\n```';
  const bounds = (r) => r.min + ' à ' + r.max + (r.whole ? ' (entier)' : '');
  const menu = (G) => { const E = effects(G); return Object.keys(E).sort().map((f) => { const n = {}; for (const p in E[f].n) n[p] = E[f].n[p].hi; let does = ''; try { does = G.SKILL_SAYS[f](n); } catch (e) {} return '- ' + f + ' { ' + (Object.keys(E[f].n).map((p) => p + (E[f].n[p].need ? '' : '?') + ': ' + bounds(E[f].n[p])).join(', ') || 'aucun nombre') + ' } : ' + does.replace(/\u00a0/g, ' '); }).join('\n'); };
  const roles = (G) => ROLES.map((r) => { const R = room(G, r); return '- ' + r + (shoots(r) ? ' (à distance)' : ' (au contact)') + ' : ' + STATS.map((k) => k + ' ' + R[k][0] + ' à ' + R[k][1]).join(', '); }).join('\n');
  const lenders = (G, sky) => Object.keys(G.FACTIONS).filter((f) => !sky || f === sky).map((f) => G.FACTIONS[f].lineages.map((l) => l.creatureId + ' (' + l.lignee + ', ' + l.role + ')').join(', ')).join(', ');
  const FORM = `CHAMPS D'UNE LIGNÉE
- id : 3 à 14 lettres minuscules sans accent. lignee : nom de la lignée. b : nom de la demeure où elle naît, un vrai lieu de ses mythes.
- role, attack (${ATTACKS.join(', ')}), armor (${ARMORS.join(', ')}), base : les statistiques du rang 1.
- like : la lignée du jeu dont le corps, les gestes et les sons sont les plus proches. Elle doit se battre comme la tienne : au contact ou à distance.
- noms, rankLore : un nom (40 lettres) et un récit (200 à 450 lettres) par palier. lore : toute la lignée en un paragraphe.
- thread : le fil rouge, en une ou deux phrases. tiers : quatre fiches d'apparence. look : ce qu'on voit (silhouette, couleurs, matières, objets). second : ce que le deuxième rang du palier ajoute. source : ce que disent les textes, obligatoire dès le deuxième palier. idea, gap, note : facultatifs, ce qui mérite d'être su.
- branches : les noms des trois branches de l'arbre (gauche, centre, droite). paths : trois voies toutes faites, pour la gauche, le centre et la droite ; side dit de quel côté commence celle du centre.
- skills : quinze compétences. A1, L1 à L5 : à gauche, l'attaque. B1, R1 à R5 : à droite, la survie. C1 à C3 : au centre. Plus le chiffre est grand, plus elle est rare et forte. Chacune prend un effet DIFFÉRENT de la liste, un nom, et une anecdote vraie et sourcée (myth).`;
  const lang = (code) => ({ en: 'anglais', zh: 'chinois', ja: 'japonais', ko: 'coréen' })[code];
  const talk = (code) => (lang(code) ? `\nParle-moi en ${lang(code)}, mais écris tous les textes de la fiche en français : c'est la langue de référence du jeu.` : '');
  /* The sheet. example: read() of a lineage ; people: the whole people at once is long, so its lineages may be asked for one by one (`only`). */
  function askSheet(P, G, code, example) {
    const whole = P.kind === 'peuple', F = whole ? null : G.FACTIONS[P.sky];
    return `Tu m'aides à créer ${whole ? 'un nouveau peuple' : 'une nouvelle lignée de créatures'} pour Myths Fight, un jeu de stratégie où s'affrontent les panthéons de l'Antiquité.${talk(code)}

MON IDÉE
${P.idea || (whole ? '(Propose-moi trois peuples, et attends mon choix.)' : '(Propose-moi trois idées, et attends mon choix.)')}

${whole ? '' : `SON PEUPLE : ${F.nom}. Lignées qui existent déjà, à ne pas refaire : ${F.lineages.map((l) => l.lignee + ' (' + TIERS.map((t) => l.noms[t]).filter(Boolean).join(', ') + ')').join(' ; ')}.\n\n`}${RULES}

${FORM}
${whole ? `
CHAMPS DU PEUPLE
- id, nom (le nom de leur monde, dans leur langue), lieu (en français, quelques mots), about (présentation, 300 à 900 lettres), sanctuaire (le lieu sacré qu'il défend).
- like : le peuple du jeu dont il emprunte le décor, la musique et les sons en attendant les siens (${SKIES.join(', ')}).
- accent, banner : deux couleurs, comme #c9a227. tower : nom et histoire de sa tour de défense.
- specialty : nom, et like = le peuple dont il reprend la règle : ${FOLK.map((s) => s + ' (' + G.FACTIONS[s].specialty.nom + ')').join(', ')}.
- powers : ${LIMITS.powers} pouvoirs divins, chacun d'un dieu différent. like = le pouvoir du jeu dont il reprend la mécanique, un différent à chaque fois : ${Object.values(lent(G)).map((w) => w.id + ' (' + w.nom + (w.desc ? ' : ' + w.desc : '') + (w.mode === 'toggle' ? ' Se paie tant qu\'il dure : ni cost ni cooldown.' : '') + ')').join(' ; ')}. desc : ce qu'il fait, en deux phrases. idea : facultatif, la mécanique que tu aimerais s'il fallait la programmer. cost : 60 à 150. cooldown : 20 à 90 secondes.
- lineages : ${LIMITS.lineages[0]} à ${LIMITS.lineages[1]} lignées, aux rôles variés : au moins deux à distance, un tank, une rapide, une lourde.
` : ''}
RÔLES ET STATISTIQUES PERMISES
${roles(G)}

LIGNÉES QUI PEUVENT PRÊTER LEUR CORPS (like)
${lenders(G)}

EFFETS DES COMPÉTENCES (nom { nombres permis } : ce que lit le joueur)
${menu(G)}

ICÔNES DES COMPÉTENCES : ${icons(G).join(', ')}

UNE LIGNÉE DU JEU, POUR LE FORMAT ET LE TON (ne copie ni ses textes ni ses nombres) :
${json(example)}

CE QUE JE VEUX
Un seul bloc de code JSON, complet, sans commentaire ni texte coupé, de la forme :
${whole ? '{ "people": { … }, "lineages": [ { … }, … ] }\nSi c\'est trop long pour une réponse, donne d\'abord "people" avec "lineages" vide, puis une lignée par réponse, chacune dans son bloc { "lineages": [ { … } ] }. Je les ajouterai une à une.' : '{ "lineages": [ { … } ] }'}`;
  }
  const askFix = (bad) => `Le jeu a vérifié ta fiche. Corrige ces points, sans toucher au reste, puis redonne le bloc JSON complet :\n${bad.map((b) => '- ' + b).join('\n')}`;

  /* --- The art direction: the very words the images of the game were made with (docs/07). Only the subject changes. --- */
  const LOOK = 'Low-poly faceted game model style: large flat polygon planes, simple flat colours, no painted fur strands, no tiny scales.', CAST = 'Single full body character for a stylized low-poly strategy game, bold faceted shapes, clean readable flat colours, hand painted details, even neutral studio light, no cast shadows, plain light grey background, centered with margin on all sides. No props, no pedestal, no text, no border.';
  const SCENE = 'Single stylized low-poly object for a strategy game, three-quarter view from slightly above, bold faceted shapes, clean readable flat colours, hand painted details, crisp silhouette, even neutral studio light, plain light grey background, whole object visible, centered with margin on all sides. No people, no text, no writing.';
  const POSE = { bipede: 'Strict symmetrical A pose, standing facing camera, front view, straight arms 40 degrees away from torso, open empty hands, separated legs, entire body visible from head to toe. No weapons, no shield.', quadrupede: 'Three-quarter front view from the left. Standing still, mouth closed, head forward, exactly four legs slightly bent and clearly separated, tail held clear of the legs, entire body visible.', oiseau: 'Three-quarter front view from slightly above, in flight in a neutral rigging pose: exactly two wings fully spread flat and horizontal, symmetrical, body horizontal, tail straight behind, two legs tucked under the body and visible, entire body visible.', serpent: 'Three-quarter side view from the left, long body in one shallow S curve, neck raised, mouth closed, tail held clear of the body, entire body visible.' };
  function subject(P, id) {
    const [line, tier] = id.split('.'), L = P.lineages.find((l) => l.id === line); if (id === 'sanctuaire' || id === 'tour') return { name: id === 'tour' ? P.people.tower.nom : P.people.sanctuaire, look: id === 'tour' ? P.people.tower.lore : P.people.about, place: true };
    return tier === 'demeure' ? { name: L.b, look: L.lore, place: true } : { name: L.noms[tier], look: L.tiers[TIERS.indexOf(tier)].look, thread: L.thread, n: TIERS.indexOf(tier) + 1 };
  }
  function askImage(P, id) {
    const s = subject(P, id);
    return s.place ? `Crée une image. Recopie ce cadre mot pour mot, il fixe le style du jeu, et remplace seulement ce qui est entre crochets, en anglais.

[En une ou deux phrases : ${s.name}, comme un petit décor posé sur un socle. Contexte : ${s.look}] ${SCENE}

Un seul bâtiment ou lieu, reconnaissable de loin, aussi haut que large. Façade tournée vers nous.`
      : `Crée une image. Recopie ce cadre mot pour mot, il fixe le style du jeu, et remplace seulement ce qui est entre crochets, en anglais.

${LOOK} [L'être, en deux phrases : ${s.name}. ${s.look}] [La pose, choisie ci-dessous] ${CAST}

LA POSE, selon son corps :
- deux jambes : ${POSE.bipede}
- quatre pattes : ${POSE.quadrupede}
- ailes : ${POSE.oiseau}
- corps de serpent : ${POSE.serpent}

À RESPECTER
- Le fil rouge de sa lignée se voit : ${s.thread}
- Palier ${s.n} sur 4${s.n > 1 ? ' : plus imposant que le précédent, avec le même air de famille. Donne aussi à l\'IA l\'image du palier d\'avant comme référence de style.' : ' : un être bien réel, sans magie.'}
- Armes et objets à part, jamais dans les mains : ils s'ajoutent après. Aucun anachronisme.
- Trois à cinq couleurs franches en grands aplats. Ni brillance, ni métal miroir, ni brume, ni lumière colorée.`;
  }
  /* The model itself: B, the limits of js/contrib-glb.js. */
  function askModel(P, id, B) {
    const s = subject(P, id), L = P.lineages.find((l) => l.id === id.split('.')[0]), far = L && shoots(L.role);
    return s.place ? `Transforme l'image jointe en modèle 3D pour un jeu : ${s.name}.

- Fichier .glb (glTF 2.0 binaire), ${B.place.tris} triangles au plus, ${B.place.materials} matières au plus, ${Math.round(LIMITS.model / 1048576)} Mo au plus.
- Style low poly : grands aplats, facettes visibles, couleurs mates et franches. Pas de relief simulé (ni normal map, ni metallic, ni roughness en image).
- Posé au sol (y = 0), centré, façade vers +Z. Fidèle à l'image, lisible de très loin et vu d'en haut. Aucun socle épais, aucun texte.`
      : `Transforme l'image jointe en modèle 3D animé pour un jeu de stratégie : ${s.name}.

LE CORPS
- Style low poly : facettes visibles, couleurs mates en aplats, une seule image de couleurs de 1024 pixels. Pas de relief simulé (ni normal map, ni metallic, ni roughness en image).
- ${B.creature.tris} triangles au plus, 3 000 à 4 500 de préférence. ${B.creature.materials} matières au plus. Dans un outil « image vers 3D », choisis le mode low poly.
- Fidèle à l'image. Ajoute ses armes et ses objets comme pièces séparées, tenues par les mains : ${s.look}

LE SQUELETTE ET LES GESTES
- Un squelette adapté à son corps, ${B.creature.joints} os au plus. Vérifie que rien ne s'étire ni ne se traverse : épaules, hanches, tissus, queue.
- Quatre animations, nommées exactement Idle, Walk, Attack et Death :
  Idle, 2 à 4 s, en boucle : il respire, il vit, à sa façon.
  Walk, en boucle et SUR PLACE : le corps n'avance pas, ce sont les pieds qui glissent vers l'arrière.
  Attack, 1,2 à 1,4 s : ${far ? 'il arme, tire ou lance, puis revient à la garde. Le départ du tir vers le milieu.' : 'il arme, frappe, puis revient à la garde. L\'impact vers le milieu.'}
  Death : il tombe et reste à terre. Un dieu s'agenouille ou s'efface, sans violence.
- Des gestes souples, d'une seule courbe continue, à des instants différents pour les hanches, le buste, la tête et les bras : jamais robotiques. Des gestes à lui, pas une marche de bibliothèque.

LE FICHIER
- .glb (glTF 2.0 binaire), images comprises dedans, ${Math.round(LIMITS.model / 1048576)} Mo au plus, sans compression Draco ni Meshopt. Pieds au sol (y = 0), face vers +Z.
- Si ton outil sort une animation par fichier, garde-les toutes : l'atelier du jeu les réunit.`;
  }
  /* Everything at once, for an AI that works alone on a computer. */
  const askAll = (P, G, code, example, B) => `${askSheet(P, G, code, example)}

================ ENSUITE, LES MODÈLES ================
Une fois la fiche validée par moi, fais une image puis un modèle 3D pour chacun de ces fichiers, et attends mon accord après chaque image :
${slots(P).map((s) => '- ' + s.id + '.glb').join('\n') || '- <id>.mortel.glb, <id>.mythique.glb, <id>.mythologique.glb, <id>.legendaire.glb, <id>.demeure.glb'}

IMAGE D'UN ÊTRE, mot pour mot : ${LOOK} [l'être] [la pose] ${CAST}
${Object.keys(POSE).map((k) => '- pose, ' + k + ' : ' + POSE[k]).join('\n')}
IMAGE D'UN LIEU, mot pour mot : [le lieu] ${SCENE}

MODÈLE D'UN ÊTRE : .glb, ${B.creature.tris} triangles, ${B.creature.materials} matières, ${B.creature.joints} os et ${Math.round(LIMITS.model / 1048576)} Mo au plus ; animations Idle, Walk (sur place), Attack (1,2 à 1,4 s, impact vers le milieu) et Death ; gestes souples et à lui ; pieds au sol, face vers +Z ; couleurs mates, sans normal map.
MODÈLE D'UN LIEU : .glb, ${B.place.tris} triangles et ${B.place.materials} matières au plus, posé au sol, façade vers +Z.`;

  /* The answer of the AI, wherever the block is in it. Adds to what is already there: a people may come in several times. null: nothing readable. */
  function take(P, text) {
    const all = [], src = String(text), fences = /```(?:json)?\s*([\s\S]*?)```/g; let m; while ((m = fences.exec(src))) all.push(m[1]); if (!all.length) { const a = src.indexOf('{'), b = src.lastIndexOf('}'); if (a >= 0 && b > a) all.push(src.slice(a, b + 1)); }
    let o = JSON.parse(JSON.stringify(P)), n = 0;
    for (const t of all) {
      let d; try { d = JSON.parse(t.replace(/,(\s*[}\]])/g, '$1')); } catch (e) { continue; } if (!plain(d)) continue;
      if (d.noms && !d.lineages) d = { lineages: [d] }; if (!Array.isArray(d.lineages) && !plain(d.people)) continue; n++;
      if (P.kind === 'peuple' && plain(d.people)) o.people = d.people;
      for (const l of list(d.lineages)) if (plain(l)) { const i = P.kind === 'lignee' ? (o.lineages.length ? 0 : -1) : o.lineages.findIndex((x) => x.id === l.id); if (i < 0) o.lineages.push(l); else o.lineages[i] = l; }
    }
    return n ? shape(o) : null;
  }

  return { TIERS: TIERS, SKIES: SKIES, KINDS: KINDS, STATE: STATE, LIMITS: LIMITS, KNOTS: KNOTS, CLIPS: CLIPS, ROLES: ROLES, words: words, shape: shape, slots: slots, pics: pics, fileNames: fileNames, sky: sky, refOf: refOf, title: title, shoots: shoots, effects: effects, icons: icons, judge: judge, read: read, take: take,
    blank: (kind, sky) => shape({ kind: kind, sky: sky, lineages: [], people: {} }), askSheet: askSheet, askFix: askFix, askImage: askImage, askModel: askModel, askAll: askAll };
})();
if (typeof module !== 'undefined') module.exports = MFContrib;
