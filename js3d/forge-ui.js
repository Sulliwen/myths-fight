/* =====================================================================
 * Myths Fight 3D — forge-ui.js
 * The workshop of the contributions (docs/28): a contributor makes a lineage or a whole people with the AI of their choice. Four steps: the sheet (an instruction to copy, an answer to paste), the 3D models, a trial in the real game, the sending to the council.
 * What a proposal may hold and the instructions themselves: js/contrib.js ; the files: js/contrib-glb.js ; the trial: js/essai.js ; what is kept: server/contribs.mjs. Shown by js/menu-ui.js (screen 'forge'), which sends here the actions 'frg-…'.
 * `sheet` also serves the council (js3d/council-ui.js).
 * ===================================================================== */
const ForgeUI = (function () {
  const C = MFContrib, S = C.STATE, GLB = MFContribGlb, esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), copyOf = (o) => JSON.parse(JSON.stringify(o)), MENUS = 'assets/ui/menus/';
  const game = () => ({ FACTIONS: FACTIONS, CREATURES: CREATURES, LINEAGE_SKILLS: LINEAGE_SKILLS, ARCH: ARCH, SKILL_SAYS: SKILL_SAYS });
  let list = null, cur = null, step = 'fiche', slot = '', busy = '', error = '', from = 'testeur', answer = '', bad = [], note = '', plea = '', agree = false, made = null, open = '', saving = Promise.resolve(), late = 0;
  /* cur: the proposal shown, as the server gives it { id, rev, pack, files, state, log } ; made: the model on the stage { slot, bytes, settings, check, kept } ; bad: what the last answer of the AI lacks ; open: the part of the sheet unfolded. */
  const redraw = () => MFMenu.redraw('forge'), img = (src, cls) => `<img src="${esc(src)}" alt=""${cls ? ` class="${cls}"` : ''} draggable="false">`, server = () => Duel.http(), mine = () => !!cur && (cur.state === S.draft || cur.state === S.redo);
  const btn = (act, id, label, cls, off) => `<button type="button" class="${cls || 'mfm-link'}" data-act="frg-${act}" data-id="${esc(id || '')}"${off || busy ? ' disabled' : ''}>${esc(label)}</button>`;
  const why = (r) => ({ line: tr('Impossible de joindre le serveur. Réessayez dans un instant.'), auth: tr('Reconnectez-vous à votre compte.'), tester: tr('Ce compte n\'est pas contributeur.'), many: fill(tr('Vous avez déjà {0} contributions en cours. Terminez-en une, ou supprimez-en une.'), C.LIMITS.open), old: tr('Cette contribution a été changée dans une autre fenêtre. Rouvrez-la.'),
    state: tr('Le conseil a cette contribution entre les mains. Reprenez-la pour la changer.'), files: tr('Il manque des modèles.'), agree: tr('Cochez d\'abord la case sur les droits.'), soon: fill(tr('Votre demande n\'a pas été retenue. Vous pourrez en refaire une dans {0} jours.'), r.wait), points: tr('Il vous faut d\'abord d\'autres contributions acceptées.') })[r.no] || tr('Cela n\'a pas marché. Réessayez dans un instant.');
  const STATE = () => ({ [S.draft]: tr('Brouillon'), [S.sent]: tr('Devant le conseil'), [S.redo]: tr('À ajuster'), [S.yes]: tr('Acceptée'), [S.no]: tr('Refusée'), [S.done]: tr('Dans le jeu') });
  const chip = (state) => `<i class="mfk-chip is-s${state}">${esc(STATE()[state])}</i>`, nameOf = (c) => c.name || (c.kind === 'peuple' ? tr('Peuple sans nom') : tr('Lignée sans nom'));
  const url = (c, name) => (c.files[name] ? `${server()}/depot/${c.id}/${name}/${c.files[name][0]}` : '');
  const call = (a, m) => MFAccount.rule(a, m);
  async function run(what, ask, then) { if (busy) return; busy = what; error = ''; redraw(); let r; try { r = await ask(); } catch (e) { r = { no: 'line' }; MFReport.note('forge ' + e.message); } busy = ''; if (r && r.no) error = why(r); else if (then) then(r); redraw(); }
  /* The data of the game in French, the language of reference, whatever that of the player. */
  const french = (f) => MFI18N.inFrench(() => { localizeData(); return f(); }, localizeData);
  let notes = null; const wantNotes = () => (notes = notes || new Promise((ok) => { if (typeof SHEET_NOTES !== 'undefined') return ok(); const s = document.createElement('script'); s.src = 'js3d/sheets-notes.js' + (typeof MF_V === 'string' ? MF_V : ''); s.onload = s.onerror = ok; document.head.appendChild(s); }));
  const notesNow = () => (typeof SHEET_NOTES !== 'undefined' ? SHEET_NOTES : {});

  /* --- Kept as it is made --- */
  function keep(change) {
    if (change) { const P = copyOf(cur.pack); change(P); const Q = C.shape(P); if (!Q) { error = tr('Cette fiche est trop longue.'); return saving; } cur.pack = Q; }
    const c = cur; saving = saving.then(async () => { const r = await call('keep', { id: c.id, rev: c.rev, pack: c.pack }); if (r.no) { error = why(r); redraw(); return; } c.rev = r.rev; c.name = C.title(c.pack); if (error) { error = ''; redraw(); } }, () => {}); return saving;
  }
  const later = () => { clearTimeout(late); late = setTimeout(() => { late = 0; keep(); }, 1200); }, flush = () => { if (late) { clearTimeout(late); late = 0; keep(); } return saving; };
  async function look() { await wantNotes(); const r = await call('works', {}); if (!r.no) list = r; return r; }
  async function enter(id) { const r = await call('work', { id: id }); if (r.no) return r; cur = r; step = r.state === S.draft ? (C.judge(r.pack, game()).length ? 'fiche' : step) : 'envoi'; slot = ''; made = null; answer = ''; bad = []; open = ''; agree = false; if (r.told) MFAccount.look(); return r; }
  async function start(kind) { const r = await call('keep', { pack: C.blank(kind, 'olympe') }); return r.no ? r : enter(r.id); }

  /* --- First page: what I am making, and the council --- */
  function home() {
    const L = list || { works: [], points: 0, need: C.LIMITS.seat, council: 0 }, tile = (kind, src, name, text) => `<button type="button" class="mfk-new" data-act="frg-new" data-id="${kind}"${busy ? ' disabled' : ''}>${img(src)}<span><b>${esc(name)}</b><small>${esc(text)}</small></span></button>`;
    const row = (c) => `<li><button type="button" data-act="frg-open" data-id="${c.id}"${busy ? ' disabled' : ''}><b>${esc(nameOf(c))}</b><small>${esc(c.kind === 'peuple' ? tr('Peuple') : tr('Lignée'))} · ${esc(new Date(c.saved).toLocaleDateString(MFI18N.getLang(), { dateStyle: 'medium' }))}</small>${c.told ? `<em>${esc(tr('Réponse du conseil'))}</em>` : ''}${chip(c.state)}</button></li>`;
    const marks = Array.from({ length: L.need }, (_, i) => `<i${i < L.points ? ' class="is-on"' : ''}></i>`).join(''), seat = L.council === 1 ? `<p>${esc(tr('Vous siégez au conseil. Vous y lisez, essayez et jugez les contributions des autres.'))}</p>${btnOut('cnl-enter', tr('Ouvrir le conseil'))}`
      : L.council === 2 ? `<p>${esc(tr('Votre demande est envoyée. Un administrateur va la lire.'))}</p>${btn('unplead', '', tr('Annuler ma demande'))}`
      : `<p>${esc(fill(tr('Une lignée acceptée vaut {0} sceau, un peuple {1}. Avec {2} sceaux, vous pouvez demander à siéger au conseil et juger à votre tour.'), C.LIMITS.points.lignee, C.LIMITS.points.peuple, L.need))}</p>` + (L.points >= L.need ? (L.again ? `<p>${esc(fill(tr('Votre demande n\'a pas été retenue. Vous pourrez en refaire une dans {0} jours.'), L.again))}</p>` : `<label class="mfz-note">${esc(tr('Un mot pour les administrateurs (facultatif)'))}<textarea data-act="frg-plea" maxlength="${C.LIMITS.note}" rows="2">${esc(plea)}</textarea></label>${btn('plead', '', tr('Demander une place au conseil'), 'mfd-yes')}`) : '');
    return `<main class="mfk mfk-home" tabindex="0"><div class="mfk-news">${tile('lignee', MENUS + 'card-galerie.jpg', tr('Nouvelle lignée'), tr('Quatre êtres, du mortel au dieu, et leur demeure.'))}${tile('peuple', MENUS + 'card-histoire.jpg', tr('Nouveau peuple'), fill(tr('{0} lignées ou plus, {1} pouvoirs divins, une tour et un Sanctuaire.'), C.LIMITS.lineages[0], C.LIMITS.powers))}</div>`
      + `<section class="mfm-panel mfd-admin"><h2>${esc(tr('Mes contributions'))}</h2>${says()}${!list ? '' : L.works.length ? `<ul class="mfk-list">${L.works.map(row).join('')}</ul>` : `<p>${esc(tr('Rien pour l\'instant. Choisissez une lignée pour commencer : c\'est le plus court.'))}</p>`}<div class="mfk-seat"><h2>${esc(tr('Le conseil'))}<span class="mfk-seals" role="img" aria-label="${esc(fill(tr('{0} sceaux sur {1}'), Math.min(L.points, L.need), L.need))}">${marks}</span></h2>${seat}</div></section></main>`;
  }
  const btnOut = (act, label) => `<button type="button" class="mfd-yes" data-act="${act}">${esc(label)}</button>`;
  const says = (text) => (error || busy || text ? `<p class="mfd-word${error ? ' is-bad' : ''}" role="status">${esc(error || (busy ? busyText() : text))}</p>` : ''), busyText = () => ({ file: tr('Lecture du modèle…'), keep: tr('Envoi du modèle…') })[busy] || tr('Connexion…');

  /* --- Step 1: the sheet --- */
  function sheetStep() {
    const P = cur.pack, off = mine() ? '' : ' disabled', full = P.lineages.length > 0, left = full ? C.judge(P, game()) : [], faults = bad.length ? bad : left;
    const skies = P.kind === 'lignee' ? `<div class="mfk-skies" role="group" aria-label="${esc(tr('Son peuple'))}"><b>${esc(tr('Son peuple'))}</b>${FACTION_MENU_IDS.map((f) => `<button type="button" data-act="frg-sky" data-id="${f}" aria-pressed="${P.sky === f}"${off}>${img(`assets/ui/sanctuaries/${f}.png`)}${esc(FACTIONS[f].nom)}</button>`).join('')}</div>` : '';
    const ask = `<section class="mfk-part"><h2><i>1</i>${esc(tr('Votre idée'))}</h2>${skies}<label class="mfz-note">${esc(P.kind === 'peuple' ? tr('Quel peuple, et quels êtres ? Quelques mots suffisent.') : tr('Quels êtres ? Quelques mots suffisent, ou rien : l\'IA vous proposera trois idées.'))}<textarea data-act="frg-idea" maxlength="2000" rows="4"${off}>${esc(P.idea)}</textarea></label>`
      + `<p>${btn('ask', 'sheet', tr('Copier la consigne'), 'mfd-yes mfk-copy')}</p><p class="mfk-help">${esc(tr('Collez-la dans l\'IA de votre choix. Elle contient les règles du jeu, le style, les bornes et un exemple. Discutez avec l\'IA jusqu\'à ce que le résultat vous plaise.'))}</p><p>${btn('ask', 'all', tr('Votre IA travaille seule sur votre ordinateur ? Copier la consigne complète, modèles compris'))}</p></section>`;
    const back = `<section class="mfk-part"><h2><i>2</i>${esc(tr('Sa réponse'))}</h2><label class="mfz-note">${esc(P.kind === 'peuple' ? tr('Collez toute la réponse de l\'IA. Si elle arrive en plusieurs fois, collez chaque morceau : ils s\'ajoutent.') : tr('Collez toute la réponse de l\'IA.'))}<textarea class="mfk-code" data-act="frg-answer" rows="5" spellcheck="false"${off}>${esc(answer)}</textarea></label><p>${btn('take', '', tr('Vérifier'), 'mfd-yes', !answer.trim() || !mine())}${full ? btn('edit', '', tr('Corriger la fiche à la main'), '', !mine()) : ''}</p>${says()}`
      + (faults.length ? `<div class="mfk-faults" role="alert"><b>${esc(fill(tr('À corriger : {0}'), faults.length))}</b><ul>${faults.slice(0, 40).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>${btn('ask', 'fix', tr('Copier ces corrections pour l\'IA'), 'mfd-yes')}</div>` : full ? `<p class="mfk-good">${esc(tr('La fiche est complète et respecte les règles.'))}</p>` : '') + '</section>';
    return `<div class="mfk-two">${ask}${back}</div>${full ? sheet(cur) : ''}`;
  }

  /* --- The sheet itself, in the order of those of the game: the lineage, its four beings, its skills. c: { id, pack, files }. --- */
  function sheet(c) {
    const P = c.pack, G = game(), p = (t) => (t ? `<p>${esc(t)}</p>` : ''), dl = (rows) => `<dl>${rows.filter((r) => r[1]).map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`, pic = (n) => { const u = url(c, n); return u ? img(u, 'mfk-pic') : '<i class="mfk-pic is-none" aria-hidden="true"></i>'; };
    const TIER = [tr('Mortel'), tr('Surnaturel'), tr('Mythologique'), tr('Divin')], RANKS = ['I, II', 'III, IV', 'V, VI', 'VII'];
    const one = (L) => {
      const tiers = C.TIERS.map((t, i) => `<figure>${pic(L.id + '.' + t + '.idle')}<figcaption><small>${esc(TIER[i])} · ${RANKS[i]}</small><b>${esc(L.noms[t] || '?')}</b>${p(L.rankLore[t])}${dl([[tr('Apparence'), L.tiers[i].look], [tr('Au second rang'), L.tiers[i].second], [tr('Dans les textes'), L.tiers[i].source], [tr('À savoir'), [L.tiers[i].idea, L.tiers[i].gap, L.tiers[i].note].filter(Boolean).join(' ')]])}</figcaption></figure>`).join('');
      const skills = C.KNOTS.filter((k) => L.skills[k]).map((k) => { const s = L.skills[k]; let does = ''; try { does = SKILL_SAYS[s.fx](s.n); } catch (e) {} return `<li><b>${esc(s.nom)}</b><small>${esc(L.branches['ABLRC'.indexOf(k[0]) < 2 ? 'AB'.indexOf(k[0]) * 2 : { L: 0, C: 1, R: 2 }[k[0]]] || '')}</small><span>${esc(does)}</span><em>${esc(s.myth)}</em></li>`; }).join('');
      const role = { tank: tr('Tank'), melee: tr('Mêlée'), ranged: tr('Distance'), fast: tr('Rapide'), aoe: tr('Zone'), flyer: tr('Volant'), heavy: tr('Siège') }[L.role] || '', lent = G.CREATURES[L.like];
      const stats = L.role ? Object.entries(Object.assign({}, ARCH[L.role].base, L.base)).filter(([k]) => ['hp', 'dmg', 'atkSpeed', 'range', 'speed', 'vision'].indexOf(k) >= 0).map(([k, v]) => `${({ hp: tr('PV'), dmg: tr('Dégâts'), atkSpeed: tr('Cadence'), range: tr('Portée'), speed: tr('Vitesse'), vision: tr('Vision') })[k]} ${v}`).join(' · ') : '';
      return `<article><header>${pic(L.id + '.demeure.idle')}<div><h3>${esc(L.lignee || '?')}</h3>${p(L.lore)}${dl([[tr('Demeure'), L.b], [tr('Fil rouge'), L.thread], [tr('Rôle'), role], [tr('Au rang I'), stats], [tr('Sons et corps prêtés par'), lent ? lent.lignee : '']])}</div></header><div class="mfk-tiers">${tiers}</div><details${open === L.id ? ' open' : ''}><summary data-act="frg-skills" data-id="${esc(L.id)}">${esc(tr('Compétences'))}</summary><ul class="mfk-skills">${skills}</ul></details></article>`;
    };
    const q = P.people, folk = P.kind !== 'peuple' || !q.nom ? '' : `<article><header>${pic('sanctuaire.idle')}<div><h3>${esc(q.nom)}</h3>${p(q.about)}${dl([[tr('Lieu'), q.lieu], [tr('Sanctuaire'), q.sanctuaire], [tr('Spécialité'), q.specialty.nom + (G.FACTIONS[q.specialty.like] ? ' (' + G.FACTIONS[q.specialty.like].specialty.nom + ')' : '')], [tr('Tour'), q.tower.nom + '. ' + q.tower.lore], [tr('Décor et sons prêtés par'), G.FACTIONS[q.like] ? G.FACTIONS[q.like].nom : '']])}</div><span class="mfk-colors"><i style="background:${q.accent || '#888'}"></i><i style="background:${q.banner || '#444'}"></i></span></header><ul class="mfk-skills">${q.powers.map((w) => { let as = ''; for (const f in G.FACTIONS) for (const k of G.FACTIONS[f].powers) if (k.id === w.like) as = k.nom; return `<li><b>${esc(w.nom)}</b><small>${esc(as ? fill(tr('comme : {0}'), as) : '')}</small><span>${esc(w.desc)}</span><em>${esc(w.idea)}</em></li>`; }).join('')}</ul></article>`;
    return `<div class="mfk-sheet">${folk}${P.lineages.map(one).join('')}</div>`;
  }

  /* --- Step 2: the models --- */
  const TIER_NAME = () => ({ mortel: tr('Mortel'), mythique: tr('Surnaturel'), mythologique: tr('Mythologique'), legendaire: tr('Divin'), demeure: tr('Demeure') });
  function slotName(s) { const P = cur.pack; if (s.id === 'sanctuaire') return P.people.sanctuaire; if (s.id === 'tour') return P.people.tower.nom; const L = P.lineages.find((l) => l.id === s.line); return s.tier ? L.noms[s.tier] : L.b; }
  /* The model in hand: the one chosen, or the first that is still missing. */
  const pick = (all) => { if (!all.some((s) => s.id === slot)) slot = (all.find((s) => !cur.files[s.id]) || all[0] || { id: '' }).id; return all.find((s) => s.id === slot); };
  function modelStep() {
    const P = cur.pack, all = C.slots(P), faults = C.judge(P, game()); if (!all.length || faults.length) return `<p class="mfk-empty">${esc(tr('Terminez d\'abord la fiche : elle dit à l\'IA ce qu\'il faut dessiner.'))}</p><p>${btn('step', 'fiche', tr('Aller à la fiche'), 'mfd-yes')}</p>`;
    const now = pick(all), here = made && made.slot === slot ? made : null;
    const tab = (s) => `<button type="button" role="tab" data-act="frg-slot" data-id="${s.id}" aria-selected="${s.id === slot}"${busy ? ' disabled' : ''}>${cur.files[s.id + '.idle'] ? img(url(cur, s.id + '.idle')) : '<i aria-hidden="true"></i>'}<span><small>${esc(s.line ? TIER_NAME()[s.tier || 'demeure'] : s.id === 'tour' ? tr('Tour') : tr('Sanctuaire'))}</small>${esc(slotName(s))}</span></button>`;
    const groups = [...new Set(all.map((s) => s.line || ''))].map((g) => `${P.kind === 'peuple' ? `<h3>${esc(g ? P.lineages.find((l) => l.id === g).lignee : P.people.nom)}</h3>` : ''}${all.filter((s) => (s.line || '') === g).map(tab).join('')}`).join('');
    const ask = mine() ? `<ol class="mfk-ways"><li><b>${esc(tr('Une image'))}</b><span>${esc(tr('Dans une IA qui dessine. Recommencez jusqu\'à ce qu\'elle vous plaise.'))}</span>${btn('ask', 'image', tr('Copier la consigne'), 'mfd-yes mfk-copy')}</li><li><b>${esc(now.place ? tr('Un modèle 3D') : tr('Un modèle 3D animé'))}</b><span>${esc(tr('Dans une IA « image vers 3D », ou dans Blender piloté par une IA.'))}</span>${btn('ask', 'model', tr('Copier la consigne'), 'mfd-yes mfk-copy')}</li>`
      + `<li><b>${esc(tr('Le fichier .glb'))}</b><span>${esc(now.place ? tr('Déposez-le ici.') : tr('Déposez-le ici. Un fichier par animation ? Déposez-les tous ensemble.'))}</span><label class="mfd-yes mfk-file">${esc(tr('Choisir'))}<input type="file" accept=".glb" multiple data-act="frg-files"${busy ? ' disabled' : ''}></label></li></ol>` : '';
    return `<div class="mfk-models"><div class="mfk-slots" role="tablist" aria-label="${esc(tr('Modèles'))}">${groups}</div><div class="mfk-bench">${ask}${says()}${here ? tune(now, here) : cur.files[slot] ? '' : `<div class="mfk-drop">${esc(tr('Déposez ici votre fichier .glb'))}</div>`}</div></div>`;
  }
  function tune(s, m) {
    const M = m.settings, L = cur.pack.lineages.find((l) => l.id === s.line), far = L && C.shoots(L.role), F = m.check.facts, off = mine() ? '' : ' disabled';
    const range = (key, name, lo, hi, by, text) => `<label>${esc(name)}<output>${esc(text)}</output><input type="range" min="${lo}" max="${hi}" step="${by}" value="${M[key]}" data-act="frg-set" data-id="${key}"${off}></label>`, pct = (v) => Math.round(v * 100) + ' %', names = F.clips.map((c) => c.name);
    const WHAT = { idle: tr('Repos'), walk: tr('Marche'), attack: tr('Attaque'), death: tr('Mort') }, clip = (k) => `<label>${esc(WHAT[k])}<select data-act="frg-clip" data-id="${k}"${off}><option value="">?</option>${names.map((n) => `<option${M.clips[k] === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
    const plays = s.place ? '' : `<div class="mfk-plays" role="group" aria-label="${esc(tr('Animations'))}">${Object.keys(WHAT).map((k) => `<button type="button" data-act="frg-play" data-id="${k}" aria-pressed="${ForgeStage.mode() === k}">${esc(WHAT[k])}</button>`).join('')}</div>`;
    return `<div class="mfk-made"><div class="mfk-stage"><div data-stage></div>${plays}</div><div class="mfk-tune">${m.check.bad.length ? `<div class="mfk-faults" role="alert"><b>${esc(tr('Ce modèle ne convient pas encore'))}</b><ul>${m.check.bad.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>${btn('ask', 'redo', tr('Copier ces corrections pour l\'IA'), 'mfd-yes')}</div>` : `<p class="mfk-good">${esc(fill(tr('Convient au jeu : {0} triangles, {1} Mo.'), F.tris.toLocaleString(MFI18N.getLang()), (F.bytes / 1048576).toFixed(1)))}</p>`}`
      + (mine() && !m.check.bad.length ? `<p>${btn('hold', '', m.kept ? tr('Garder ces réglages') : tr('Garder ce modèle'), 'mfd-yes', m.kept && !m.changed)}</p>` : '')
      + range('height', tr('Taille'), C.LIMITS.size[0], C.LIMITS.size[1], 0.1, M.height.toFixed(1)) + `<p>${btn('turn', '', tr('Tourner d\'un quart de tour'), '', !mine())}</p>`
      + (s.place ? `<p class="mfk-help">${esc(tr('La façade regarde vers vous quand vous ouvrez cette page.'))}</p>` : range('contact', far ? tr('Le tir part') : tr('Le coup porte'), C.LIMITS.contact[0], C.LIMITS.contact[1], 0.01, pct(M.contact)) + range('walk', tr('Rythme des pas'), C.LIMITS.walk[0], C.LIMITS.walk[1], 0.02, pct(M.walk)) + `<p>${btn('stride', '', tr('Accorder les pas au sol'), '', !mine())}</p>`
        + `<details${names.length !== 4 || Object.values(M.clips).filter(Boolean).length < 4 ? ' open' : ''}><summary>${esc(tr('Animations du fichier'))}</summary>${Object.keys(WHAT).map(clip).join('')}${far ? `<label>${esc(tr('Os d\'où part le tir'))}<select data-act="frg-bone"${off}><option value="">${esc(tr('La poitrine'))}</option>${m.bones.slice(0, 60).map((b) => `<option${M.bone === b ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label>` : ''}</details>`)
      + '</div></div>';
  }
  const HEIGHT = { mortel: 2.6, mythique: 2.9, mythologique: 3.3, legendaire: 3.7 }, slotOf = () => C.slots(cur.pack).find((s) => s.id === slot), lineOf = (s) => cur.pack.lineages.find((l) => l.id === s.line);
  const pace = (s) => { const L = lineOf(s); return L ? (L.base.speed !== undefined ? L.base.speed : ARCH[L.role].base.speed) : 18; };
  async function onStage(s, bytes, settings) {
    await ForgeStage.show(bytes, settings, { place: !!s.place, speed: pace(s) }); const L = lineOf(s), D = L && !s.place && UNIT_MODELS[L.like]; if (!D) { ForgeStage.beside(null); return; }
    const i = C.TIERS.indexOf(s.tier), tier = i === 2 ? 'mythique' : s.tier, d = unitModelDef(D, tier, [1, 3, 5, 7][i]); ForgeStage.beside(d, d.rankScale != null ? d.rankScale : RANK_SCALE[tier]);
  }
  /* One file, or a body and its movements each in its own. */
  async function read(files) {
    const s = slotOf(), got = []; for (const f of files) { if (f.size > 60 * 1048576) throw new GLB.Bad(fill(tr('« {0} » est trop lourd.'), f.name)); got.push({ name: f.name.replace(/\.glb$/i, ''), g: GLB.parse(new Uint8Array(await f.arrayBuffer())) }); }
    const tris = (x) => GLB.check(x.g, true, null, 0).facts.tris, clips = (x) => (x.g.j.animations || []).length; got.sort((a, b) => tris(b) - tris(a) || clips(b) - clips(a)); const base = got[0].g; if (got.length > 1 && clips(got[0]) === 1) base.j.animations[0].name = got[0].name; for (const o of got.slice(1)) GLB.join(base, o.g, o.name);
    const g = await GLB.tidy(base, ForgeStage.recode), names = (g.j.animations || []).map((a) => a.name || ''), was = (cur.pack.models || {})[s.id], c = s.place ? {} : GLB.guess(names); if (!s.place && c.walk) GLB.stay(g, c.walk);
    const bytes = GLB.build(g), h = GLB.parse(bytes), check = GLB.check(h, !!s.place, c, bytes.length), hit = check.facts.clips.find((x) => x.name === c.attack), bones = s.place ? [] : GLB.bones(h), L = lineOf(s);
    const settings = { height: was ? was.height : s.place ? 3.4 : HEIGHT[s.tier], turn: was ? was.turn : 0, contact: was ? was.contact : 0.5, walk: 1, dur: hit ? hit.dur : 1, bone: L && C.shoots(L.role) && !s.place ? bones[0] || '' : '', clips: c };
    made = { slot: s.id, bytes: bytes, settings: settings, check: check, bones: bones, kept: false, changed: true }; await onStage(s, bytes, settings); if (!s.place && c.walk && lineOf(s).role !== 'flyer') { settings.walk = ForgeStage.stride(); ForgeStage.set(copyOf(settings)); }
  }
  /* What was kept, back on the stage. */
  async function bring() {
    const s = cur && pick(C.slots(cur.pack)); if (!s || !cur.files[s.id] || (made && made.slot === s.id)) return; const id = cur.id, r = await fetch(url(cur, s.id)); if (!r.ok) return; const bytes = new Uint8Array(await r.arrayBuffer()), M = copyOf(cur.pack.models[s.id]); if (!cur || cur.id !== id || slot !== s.id) return;
    const g = GLB.parse(bytes); made = { slot: s.id, bytes: bytes, settings: M, check: GLB.check(g, !!s.place, M.clips, bytes.length), bones: s.place ? [] : GLB.bones(g), kept: true, changed: false }; await onStage(s, bytes, M);
  }
  async function send(name, bytes) { const r = await (await fetch(`${server()}/depot/${cur.id}/${name}`, { method: 'PUT', headers: { Authorization: 'Bearer ' + MFAccount.token() }, body: bytes })).json(); if (r.no) return r; cur.files[name] = r.file; return r; }
  async function hold() {
    const m = made, s = slotOf(), pics = await ForgeStage.snap(); if (!pics) return { no: 'data' }; keep((P) => { P.models[s.id] = m.settings; }); await saving; if (error) return { no: 'old' };
    for (const k in pics) { const r = await send(s.id + '.' + k, pics[k]); if (r.no) return r; } if (!m.kept) { const r = await send(s.id, m.bytes); if (r.no) return r; } m.kept = true; m.changed = false; return {};
  }
  function change(f) { const M = copyOf(made.settings); f(M); made.settings = M; made.changed = true; ForgeStage.set(M); }

  /* --- Steps 3 and 4 --- */
  const filed = () => C.slots(cur.pack).filter((s) => cur.files[s.id] && C.pics(s).every((n) => cur.files[n])).length, LOOK = () => [['index.html', tr('Jouer'), tr('Une vraie partie, le Bac à sable ou le Rééquilibrage.'), MENUS + 'card-duel.jpg'], ['viewer.html', tr('Galerie 3D'), tr('Chaque être sous tous les angles, avec ses quatre gestes.'), MENUS + 'card-galerie.jpg'], ['sheets.html', tr('Fiche complète'), tr('La fiche, telle qu\'elle sera dans le jeu.'), MENUS + 'card-guide.jpg']];
  /* The three pages in which a proposal can be tried. Also for the council. */
  const tries = (act, off) => `<div class="mfk-tries">${LOOK().map(([page, name, text, src]) => `<button type="button" data-act="${act}" data-id="${page}"${off ? ' disabled' : ''}>${img(src)}<span><b>${esc(name)}</b><small>${esc(text)}</small></span></button>`).join('')}</div>`;
  function tryStep() {
    const faults = C.judge(cur.pack, game()).length, n = filed(), of = C.slots(cur.pack).length; if (faults) return `<p class="mfk-empty">${esc(tr('Terminez d\'abord la fiche : le jeu a besoin de toutes ses règles.'))}</p><p>${btn('step', 'fiche', tr('Aller à la fiche'), 'mfd-yes')}</p>`;
    return `<p>${esc(tr('Le jeu s\'ouvre avec votre contribution dedans, pour vous seul. Rien n\'y est gagné ni perdu.'))}${n < of ? ' ' + esc(fill(tr('Modèles prêts : {0} sur {1}. Les autres sont empruntés au jeu en attendant.'), n, of)) : ''}</p>${tries('frg-try')}`;
  }
  const WHAT = () => ({ sent: tr('Envoyée au conseil'), adjust: tr('Ajustement demandé'), accepted: tr('Acceptée'), refused: tr('Refusée'), done: tr('Ajoutée au jeu') });
  const history = (c) => (c.log.length ? `<ul class="mfk-log">${c.log.slice().reverse().map((l) => `<li><b>${esc(WHAT()[l.what] || l.what)}</b><small>${esc([l.by, new Date(l.at).toLocaleDateString(MFI18N.getLang(), { dateStyle: 'medium' })].filter(Boolean).join(' · '))}</small>${l.text ? `<p>${esc(l.text)}</p>` : ''}</li>`).join('')}</ul>` : '');
  function sendStep() {
    const faults = C.judge(cur.pack, game()).length, n = filed(), of = C.slots(cur.pack).length, line = (ok, text, to) => `<li class="${ok ? 'is-ok' : ''}">${esc(text)}${ok ? '' : btn('step', to, tr('Compléter'))}</li>`;
    const SAID = { [S.sent]: tr('Le conseil la lit et l\'essaie. Sa réponse arrivera ici.'), [S.yes]: tr('Merci ! Elle sera ajoutée au jeu, puis rééquilibrée avec le reste.'), [S.no]: tr('Le conseil ne l\'a pas retenue. Ses raisons sont ci-dessous.'), [S.done]: tr('Elle est dans le jeu. Votre nom figure à côté.') };
    if (!mine()) return `<p class="mfk-state">${chip(cur.state)} ${esc(SAID[cur.state])}</p>${says()}${cur.state === S.sent ? `<p>${btn('recall', '', tr('La reprendre pour la changer'))}</p>` : ''}${history(cur)}`;
    return `${cur.state === S.redo ? `<p class="mfk-state">${chip(cur.state)} ${esc(tr('Le conseil demande un ajustement. Changez ce qu\'il faut, puis renvoyez-la.'))}</p>${history(cur)}` : ''}<ul class="mfk-check">${line(!faults, tr('La fiche descriptive, au format du jeu'), 'fiche')}${line(n === of && of > 0, fill(tr('Les modèles 3D : {0} sur {1}'), n, of || '?'), 'modeles')}</ul>`
      + `<label class="mfz-note">${esc(tr('Un mot pour le conseil (facultatif)'))}<textarea data-act="frg-note" maxlength="${C.LIMITS.note}" rows="3">${esc(note)}</textarea></label><label class="mfk-agree"><input type="checkbox" data-act="frg-agree"${agree ? ' checked' : ''}><span>${esc(tr('J\'ai le droit de proposer ces textes et ces modèles. J\'autorise Myths Fight à les utiliser, les modifier et les distribuer gratuitement, y compris dans une version payante du jeu, avec mon nom de joueur au générique.'))}</span></label>${says()}<p>${btn('submit', '', tr('Soumettre au conseil'), 'mfd-yes', faults > 0 || n < of || !of || !agree)}</p>`;
  }
  function project() {
    const STEPS = [['fiche', tr('La fiche'), !C.judge(cur.pack, game()).length], ['modeles', tr('Les modèles'), C.slots(cur.pack).length > 0 && filed() === C.slots(cur.pack).length], ['essai', tr('Essayer'), false], ['envoi', tr('Soumettre'), !mine()]];
    return `<main class="mfk" tabindex="0"><nav class="mfk-steps">${STEPS.map(([id, name, ok], i) => `<button type="button" data-act="frg-step" data-id="${id}" aria-current="${step === id ? 'step' : 'false'}"${ok ? ' class="is-ok"' : ''}><i>${ok ? '✓' : i + 1}</i>${esc(name)}</button>`).join('')}</nav><section class="mfm-panel mfd-admin mfk-body">${{ fiche: sheetStep, modeles: modelStep, essai: tryStep, envoi: sendStep }[step]()}${cur.state === S.draft || cur.state === S.redo || cur.state === S.no ? `<p class="mfk-bin">${btn('scrap', '', tr('Supprimer cette contribution'))}</p>` : ''}</section></main>`;
  }

  async function copy(text) { try { await navigator.clipboard.writeText(text); } catch (e) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) { toast(tr('Votre navigateur a refusé la copie.')); return; } } Sound.select(); toast(tr('Consigne copiée. Collez-la dans votre IA.')); }
  function instruction(what) {
    const P = cur.pack, lang = MFI18N.getLang(), like = P.kind === 'lignee' ? FACTIONS[P.sky].lineages[FACTIONS[P.sky].lineages.length - 1].creatureId : 'sva_vanara';
    if (what === 'fix') return C.askFix(bad.length ? bad : C.judge(P, game())); if (what === 'redo') return C.askFix(made.check.bad).replace('ta fiche', 'ton modèle').replace('le bloc JSON complet', 'le fichier .glb'); if (what === 'image') return C.askImage(P, slot); if (what === 'model') return C.askModel(P, slot, GLB.LIMITS);
    return french(() => { const ex = C.read(game(), like, notesNow()); return what === 'all' ? C.askAll(P, game(), lang, ex, GLB.LIMITS) : C.askSheet(P, game(), lang, ex); });
  }
  const again = async () => { await look(); return {}; };
  function leave() { flush(); cur = null; made = null; error = ''; ForgeStage.clear(); run('load', look); }
  for (const k of ['dragover', 'drop']) document.addEventListener(k, (e) => { if (MFMenu.screen() !== 'forge' || !cur || step !== 'modeles' || !mine() || !e.dataTransfer) return; e.preventDefault(); if (k === 'drop' && e.dataTransfer.files.length) take(e.dataTransfer.files); });
  const take = (files) => { const l = [...files].filter((f) => /\.glb$/i.test(f.name)); if (!l.length) { error = tr('Il faut un fichier .glb.'); redraw(); return; } run('file', async () => { try { await read(l); return {}; } catch (e) { made = null; if (e instanceof GLB.Bad) { error = e.message; return null; } throw e; } }); };
  return {
    page: () => `<div class="mfm-bg">${img(MENUS + 'bg-options.jpg')}</div><div class="mfm-fade"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(cur ? nameOf({ name: C.title(cur.pack), kind: cur.pack.kind }) : tr('Créer pour le jeu'))}</h1></header>${cur ? project() : home()}</div>`,
    sheet: sheet, chip: chip, history: history, tries: tries, nameOf: nameOf, why: why, url: url,
    /* mode: the screen before ; id: straight to this one (back from a trial). */
    open: (mode, id) => { if (mode && mode !== 'forge' && mode !== 'conseil') from = mode; error = ''; if (cur && !id) { bring().then(redraw, () => {}); return; } cur = null; run('load', async () => { const r = await look(); if (r.no || !id) return r; const e = await enter(id); if (!e.no && mine()) step = 'essai'; return e; }); },
    from: () => from, back: () => { if (!cur) return false; leave(); return true; }, news: () => { const t = MFAccount.waits(); return (t && t.news) || 0; },
    sync: (now) => { if (MFMenu.screen() !== 'forge' || !cur || step !== 'modeles') return; ForgeStage.sit(document.querySelector('[data-stage]')); ForgeStage.draw(now); },
    /* Actions of the page. True: to be drawn again. */
    act: function (name, id) {
      if (busy) return false; const a = name.slice(4);
      if (a === 'new') run('load', () => start(id)); else if (a === 'open') run('load', () => enter(id)); else if (a === 'step') { step = id; error = ''; if (id === 'modeles') bring().then(redraw, () => {}); flush(); return true; }
      else if (a === 'sky') { keep((P) => { P.sky = id; }); return true; } else if (a === 'ask') { if (id === 'sheet' || id === 'all') flush(); copy(instruction(id)); }
      else if (a === 'take') { const P = C.take(cur.pack, answer); if (!P) { bad = []; error = tr('Aucune fiche dans ce texte. Collez toute la réponse de l\'IA, avec son bloc de code.'); return true; } bad = []; error = ''; answer = ''; keep((Q) => { Object.assign(Q, P); }); return true; }
      else if (a === 'edit') { const P = cur.pack; answer = JSON.stringify(P.kind === 'peuple' ? { people: P.people, lineages: P.lineages } : { lineages: P.lineages }, null, 1); return true; }
      else if (a === 'skills') { open = open === id ? '' : id; } else if (a === 'slot') { slot = id; error = ''; made = null; ForgeStage.clear(); bring().then(redraw, () => {}); return true; }
      else if (a === 'play') { ForgeStage.play(id); return true; } else if (a === 'turn') { change((M) => { M.turn = (M.turn + 1) % 4; }); return true; } else if (a === 'stride') { change((M) => { M.walk = ForgeStage.stride(); }); ForgeStage.play('walk'); return true; }
      else if (a === 'hold') run('keep', hold, () => { const next = C.slots(cur.pack).find((s) => !cur.files[s.id]); toast(next ? tr('Modèle gardé') : tr('Tous les modèles sont là !')); });
      else if (a === 'try') flush().then(() => { if (!error) MFEssai.start({ id: cur.id, pack: cur.pack, files: cur.files, server: server(), from: 'forge' }, id); });
      else if (a === 'submit') run('load', async () => { await flush(); const r = await call('submit', { id: cur.id, text: note, agree: agree }); if (r.no) return r; note = ''; return enter(cur.id); }, () => { step = 'envoi'; toast(tr('Votre contribution est devant le conseil !')); });
      else if (a === 'recall') run('load', async () => { const r = await call('recall', { id: cur.id }); return r.no ? r : enter(cur.id); });
      else if (a === 'scrap') MFMenu.ask(tr('Supprimer cette contribution, avec sa fiche et ses modèles ?'), tr('Supprimer'), () => run('load', async () => { const r = await call('scrap', { id: cur.id }); if (r.no) return r; cur = null; return look(); }));
      else if (a === 'plead') run('load', async () => { const r = await call('petition', { text: plea }); return r.no ? r : again(); }, () => toast(tr('Demande envoyée'))); else if (a === 'unplead') run('load', async () => { const r = await call('petition', { off: true }); return r.no ? r : again(); });
      return false;
    },
    input: function (el) {
      const a = el.dataset.act.slice(4), id = el.dataset.id;
      if (a === 'idea') { cur.pack.idea = C.words(el.value, 2000); later(); } else if (a === 'note') note = el.value; else if (a === 'plea') plea = el.value; else if (a === 'agree') { agree = el.checked; redraw(); } else if (a === 'files') take(el.files);
      else if (a === 'answer') { const was = !!answer.trim(); answer = el.value; if (!was && C.take(cur.pack, answer)) { this.act('frg-take'); redraw(); } else if (was !== !!answer.trim()) { const b = document.querySelector('[data-act="frg-take"]'); if (b) b.disabled = !answer.trim(); } }
      else if (a === 'set') { change((M) => { M[id] = +el.value; }); const o = el.parentNode.querySelector('output'); o.textContent = id === 'height' ? (+el.value).toFixed(1) : Math.round(el.value * 100) + ' %'; if (id === 'contact') ForgeStage.at(); else if (id === 'walk' && ForgeStage.mode() !== 'walk') ForgeStage.play('walk'); const b = document.querySelector('[data-act="frg-hold"]'); if (b && !made.check.bad.length) b.disabled = false; }
      else if (a === 'clip') { change((M) => { M.clips[id] = el.value; if (id === 'attack') { const c = made.check.facts.clips.find((x) => x.name === el.value); M.dur = c ? c.dur : 1; } }); made.check = GLB.check(GLB.parse(made.bytes), false, made.settings.clips, made.bytes.length); ForgeStage.play(id); redraw(); } else if (a === 'bone') { change((M) => { M.bone = el.value; }); redraw(); }
    },
  };
})();
