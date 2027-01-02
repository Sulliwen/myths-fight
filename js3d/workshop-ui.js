/* =====================================================================
 * Myths Fight 3D — workshop-ui.js
 * The mode « Rééquilibrage » on the screen (docs/06 §1quater): the palette on the left, the sheet of what is selected on the right, and the mouse that places and moves.
 * Two parts of the HUD (js3d/hud-ui.js), shown in its place: panel and sheet. What they ask is carried out by js/workshop.js, through the orders { k: 'lab', do, ... }.
 * Buttons and fields here carry `data-lab` (and data-id), never `data-act`. Look: assets/ui/menus/workshop.css.
 * ===================================================================== */
const WorkshopUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);
  const NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], SIDES = ['left', 'right'];
  const on = () => !!world.workshop && MFUI.mode !== 'menu', side = () => MFUI.controlledSide;
  const GLYPH = {
    start: 'M19 5V19L8 12ZM5 5V19', play: 'M7 4L20 12L7 20Z', pause: 'M8 5V19M16 5V19', step: 'M5 5L14 12L5 19ZM18 5V19', close: 'M6 6L18 18M18 6L6 18', undo: 'M10 5L4 11L10 17M4 11H15A5 5 0 0 1 15 21H12', move: 'M12 3V21M3 12H21M12 3L9 6M12 3L15 6M12 21L9 18M12 21L15 18M3 12L6 9M3 12L6 15M21 12L18 9M21 12L18 15',
    send: 'M3 11L21 3L14 21L11 13ZM11 13L21 3', copy: 'M8 8H20V20H8ZM16 8V4H4V16H8', trash: 'M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16', heal: 'M12 5V19M5 12H19', still: 'M12 3V21M4.2 7.5L19.8 16.5M19.8 7.5L4.2 16.5M9.5 4.5L12 7L14.5 4.5M9.5 19.5L12 17L14.5 19.5', shield: 'M12 3L20 6V11C20 16 17 19 12 21C7 19 4 16 4 11V6Z', swap: 'M4 8H19L15 4M20 16H5L9 20', turn: 'M19 8A8 8 0 1 0 20 13M20 4V9H15', minus: 'M6 12H18', plus: 'M6 12H18M12 6V18',
    keep: 'M6 4H18V20L12 15L6 20Z', again: 'M4 12A8 8 0 1 0 7 6M4 4V9H9', zero: 'M12 8V13L15 15M12 4A9 9 0 1 0 12 22A9 9 0 1 0 12 4M9 2H15',
  };
  const svg = (k) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${GLYPH[k]}"/></svg>`;
  const L = { tab: 'crea', rank: 1, n: 1, lv: 1, tool: null, pow: '', scope: 'rank', stop: true, until: 0, drag: null, asked: false, game: '', me: '', foe: '', level: '' };   // game: the sheet open over the time, 'real' or 'free' (sandbox)

  /* --- Words --- */
  const STAT = { hp: () => tr('PV'), dmg: () => tr('Dégâts'), range: () => tr('Portée'), speed: () => tr('Vitesse'), atkSpeed: () => tr('Cadence'), vision: () => tr('Vision'), attack: () => tr('Type d’attaque'), armor: () => tr('Armure'), interval: () => tr('Une créature toutes les (s)'), income: () => tr('Revenu'), cost: () => tr('Prix en or') };
  const TIER = { mortel: () => tr('Contre les rangs I et II'), mythique: () => tr('Contre les rangs III à VI'), legendaire: () => tr('Contre le rang VII') };
  const sec = () => tr('Durée (s)'), beat = () => tr('Entre deux effets (s)'), stun = () => tr('Étourdissement (s)'), reach = () => tr('Portée'), radius = () => tr('Rayon de la zone'), speed = () => tr('Vitesse'), width = () => tr('Largeur'), fall = () => tr('Chute (s)'), planted = () => tr('Planté (s)'), click = () => tr('Portée du clic'), refused = () => tr('Part des dégâts refusée'), times = () => tr('Dégâts (multiple)');
  /* What each number is. The key: its last names in the tables, the longest that is known first. A number without a word here is not shown (HIDDEN says which, test/reequilibrage.test.js). */
  const WORDS = {
    cost: () => tr('Faveur demandée'), cooldown: () => tr('Recharge (s)'), dmg: () => tr('Dégâts au niveau 1'), radius: radius, drain: () => tr('Faveur par seconde'), rise: () => tr('Faveur de plus à chaque seconde'), critChance: () => tr('Chance de coup critique'),
    'baseCap/sanctuary': () => tr('Perte maximale d’un Sanctuaire (part)'), 'baseCap/building': () => tr('Perte maximale d’un bâtiment (part)'), 'up/dmgStep': () => tr('Dégâts de plus par niveau (part)'), 'up/cost': () => tr('Or pour monter de niveau'), 'up/drainStep': () => tr('Faveur de plus par niveau'), 're/drain': () => tr('Faveur pour l’allumer'),
    strikeCrowd: () => tr('Créatures frappées à pleins dégâts'), 'godsSpare/sanctuary': () => tr('Vie laissée à un Sanctuaire par les dieux (part)'), 'godsSpare/building': () => tr('Vie laissée à un bâtiment par les dieux (part)'),
    'tsunami/reach': () => tr('Part de la route parcourue'), 'tsunami/speed': speed, 'tsunami/thickness': () => tr('Demi-épaisseur'), 'tsunami/hit': () => tr('Dégâts du choc'), 'tsunami/hurt': () => tr('Part de vie perdue à l’arrivée'), 'tsunami/stun': stun, 'tsunami/gate': () => tr('Arrêt devant le Sanctuaire'), 'tsunami/sancDmg': () => tr('Dégâts au Sanctuaire'),
    'mjolnir/farCost': () => tr('Faveur de plus au plus loin'), 'mjolnir/minDist': () => tr('Distance la plus courte'), 'mjolnir/maxDist': () => tr('Distance la plus longue'), 'mjolnir/halfW': () => tr('Demi-largeur du marteau'), 'mjolnir/laneReach': () => tr('Largeur de route touchée'), 'mjolnir/arcFrac': () => tr('Dégâts des éclairs (part)'), 'mjolnir/flyMin': () => tr('Vol le plus court (s)'), 'mjolnir/flyMax': () => tr('Vol le plus long (s)'), 'mjolnir/stay': planted, 'mjolnir/sparkMin': () => tr('Entre deux décharges, au moins (s)'), 'mjolnir/sparkMax': () => tr('Entre deux décharges, au plus (s)'), 'mjolnir/sparkR': () => tr('Rayon des décharges'),
    'thorfall/fall': fall, 'thorfall/stun': stun, 'thorfall/stay': planted, 'thorfall/rise': () => tr('Remontée (s)'), 'thorfall/sparkFrac': () => tr('Dégâts d’une décharge (part)'), 'thorchain/sparkFrac': () => tr('Dégâts d’un éclair en chaîne (part)'), 'thorchain/jumps': () => tr('Rebonds'), 'thorchain/reach': () => tr('Portée d’un rebond'),
    'elus/open': () => tr('Valhalla ouvert (s)'), 'elus/cap': () => tr('Places'), 'elus/rankOut': () => tr('Premier rang refusé'), 'elus/fight': () => tr('Combat (s)'), 'elus/life': () => tr('Vie la plus longue (s)'), 'elus/dash': () => tr('Vitesse à la sortie (multiple)'), 'elus/gate': () => tr('Arrêt devant le Sanctuaire'),
    'vajra/coil': () => tr('Attente enroulé (s)'), 'vajra/fall': fall, 'vajra/share': () => tr('Part des blessures rendue'), 'vajra/heal': () => tr('Vie rendue aux alliés (part)'), 'vajra/push': () => tr('Recul'), 'vajra/pick': click, 'vajra/half': () => tr('Blessures pour remplir les eaux à moitié'),
    'tandava/radii': () => tr('Rayon du feu, par temps dansé'), 'tandava/lead': () => tr('Avant le premier temps (s)'), 'tandava/period': () => tr('Entre deux temps (s)'), 'tandava/tol': () => tr('Tolérance autour d’un temps (s)'), 'tandava/swell': () => tr('Montée des dégâts, par temps dansé'), 'tandava/blow': () => tr('Dégâts d’un pas'), 'tandava/reach': () => tr('Portée d’un pas'), 'tandava/shove': () => tr('Recul à chaque poussée'), 'tandava/burn/dps': () => tr('Brûlure par seconde'), 'tandava/burn/dur': () => tr('Durée de la brûlure (s)'), 'tandava/steps': () => tr('Pas de danse par temps'), 'tandava/push': () => tr('Force qui repousse'), 'tandava/tail': () => tr('Feu après le dernier temps (s)'), 'tandava/pin': () => tr('Ennemi cloué au dernier temps (s)'),
    'agni/left': () => tr('Sans offrande, s’éteint en (s)'), 'agni/grow': () => tr('Croissance par offrande'), 'agni/max': () => tr('Rayon le plus large'), 'agni/tick': beat, 'agni/life': () => tr('Vie la plus longue (s)'),
    'pesee/sortie': () => tr('Faveur prise par chaque sortie d’Ammit'), 'pesee/every': () => tr('Durée d’une pesée (s)'), 'pesee/rankBite': () => tr('Premier rang seulement mordu'), 'pesee/bite': () => tr('Part de vie de la morsure'), 'pesee/shake': () => tr('Secousse d’un survivant (s)'), 'pesee_each/lives': () => tr('Dégâts avant d’être dévoré (fois sa vie)'), 'pesee_each/rest': () => tr('Entre deux proies, au moins (s)'), 'pesee_line/every': () => tr('Entre deux proies (s)'),
    'crue/speed': speed, 'crue/back': () => tr('Vitesse du reflux'), 'crue/reach': () => tr('Distance la plus longue'), 'crue/heal': () => tr('Vie rendue par seconde (part)'), 'crue/siltHeal': () => tr('Terre noire : vie par seconde (part)'), 'crue/silt': () => tr('Terre noire (s)'), 'crue/tick': beat, 'crue/slow': () => tr('Vitesse laissée aux ennemis (part)'),
    'discorde/fly': () => tr('Vol (s)'), 'discorde/last': sec, 'discorde/pick': click,
    'sekhmet/rise': () => tr('Faveur de plus à chaque seconde'), 'sekhmet/might': () => tr('Dégâts de plus au départ (part)'), 'sekhmet/mightStep': () => tr('Dégâts de plus par seconde (part)'), 'sekhmet/mightMax': () => tr('Dégâts de plus au maximum (part)'), 'sekhmet/drink': () => tr('Vie bue par mise à mort (part)'), 'sekhmet/wrath': () => tr('Colère (s)'), 'sekhmet/tick': beat, 'sekhmet/bite': () => tr('Part de vie de la morsure'),
    'vishnou/radii': () => tr('Rayon des trois pas'), 'vishnou/fall': fall, 'vishnou/wait': () => tr('Délai pour poser le pas suivant (s)'), 'vishnou/last': sec, 'vishnou/call': () => tr('Attente avant l’appel des créatures (s)'), 'vishnou/stride': () => tr('Plus longue enjambée'), 'vishnou/gate': () => tr('Arrêt devant le Sanctuaire'), 'vishnou/push': () => tr('Force qui repousse'),
    'durga/last': sec, 'durga/allies': () => tr('Alliées fondues en elle, au plus'), 'durga/pick': click, 'durga/haste': () => tr('Cadence de plus par alliée (part)'), 'durga/share': () => tr('Dégâts aux autres ennemis (part)'), 'durga/reach': () => tr('Portée de plus pour frapper autour'), 'durga/spare': () => tr('Vie des alliées si elle meurt (part)'), 'brahma/last': sec, 'brahma/pick': click, 'brahma_field/last': sec, 'brahma_rod/last': sec, 'brahma_rod/back': () => tr('Part des dégâts renvoyée'),
    'ra_perch/speed': speed, 'ra_zenith/last': sec, 'ra_zenith/speed': speed, 'ra_zenith/drain': () => tr('Faveur par seconde'), 'ra_zenith/rise': () => tr('Montée (s)'), 'ra_zenith/stone': () => tr('Dégâts aux bâtiments (part)'), 'ra_zenith/wide': () => tr('Écart au milieu de la route'),
    'gleipnir/bound': () => tr('Lien (s)'), 'gleipnir/max': () => tr('Créatures liées'), 'gleipnir/share': () => tr('Part d’une blessure partagée'), 'gleipnir/pull': () => tr('Traction (s)'), 'gleipnir/hold': () => tr('Maintien (s)'), 'gleipnir/spread': () => tr('Écart après la traction'), 'gleipnir/giant': () => tr('Part du trajet pour un géant'),
    'raProtection/drainBase': () => tr('Faveur par seconde'), 'raProtection/drainPerLvl': () => tr('Faveur de plus par niveau'), 'raProtection/chargeDur': () => tr('Charge (s)'), 'raProtection/dmgTick': beat, 'raProtection/aoeRadius': radius, 'raProtection/baseRange': reach, 'raProtection/rangePerLvl': () => tr('Portée de plus par niveau'), 'raProtection/manualReqLvl': () => tr('Niveau de la visée manuelle'), 'raProtection/aimRateBase': () => tr('Vitesse de visée au départ'), 'raProtection/aimRateTop': () => tr('Vitesse de visée au plus haut'),
    'osiris/toll': () => tr('Faveur par coup reçu'), 'osiris/every': beat, 'osiris/resist': () => tr('Part refusée par les bâtiments'), 'osiris/resistStep': () => tr('Part de plus par niveau'), 'osiris/allies': () => tr('Part refusée par les créatures'), 'osiris/fire/lvl': () => tr('Feu : dès le niveau'), 'osiris/fire/radius': () => tr('Feu : rayon'), 'osiris/fire/dps': () => tr('Feu : dégâts par seconde'), 'osiris/fire/tick': beat,
    'cap/cost': () => tr('Jauge dépensée'), 'cap/duration': () => tr('Durée du geste (s)'), 'cap/portee': reach, 'cap/cooldown': () => tr('Recharge (s)'), 'cap/aoeRadius': radius, 'cap/spreadMax': () => tr('Dispersion'), 'cap/dmgMult': times, 'cap/beamWidth': width, 'cap/squadCount': () => tr('Escortes'), 'cap/escortRank': () => tr('Rang des escortes'),
    'gauge/max': () => tr('Jauge pleine à'), 'gauge/regen': () => tr('Jauge gagnée par seconde'), 'gauge/start': () => tr('Jauge au départ (part)'), 'gauge/onDealt': () => tr('Jauge par dégât infligé'), 'gauge/onTaken': () => tr('Jauge par dégât subi'),
    'phalange/formRadius': () => tr('Rayon de la formation'), 'phalange/formCap': () => tr('Alliés comptés'), 'phalange/drPerAlly': () => tr('Part refusée par allié'), 'phalange/drCap': () => tr('Part refusée au maximum'), 'phalange/spearRangeBonus': () => tr('Portée de plus au second rang'), 'charge/dmgMult': times, 'charge/width': width, 'charge/knockback': () => tr('Recul'), 'charge/stunDur': stun, 'charge/dur': sec,
    'defenseUltime/blockMortal': () => tr('Parade contre les rangs I et II'), 'defenseUltime/blockMythic': () => tr('Parade contre les rangs III à VI'), 'defenseUltime/slowMul': () => tr('Vitesse gardée (part)'), 'fury/trigger': () => tr('Déclenchée à moins de'), 'fury/dur': sec, 'fury/range': reach, 'fury/dmgMult': times, 'fury/rateMult': () => tr('Cadence (multiple)'), 'fury/attack': () => tr('Type d’attaque'), traitDmgMult: () => tr('Contre le rang VII : dégâts (multiple)'), traitProjSpeed: () => tr('Vitesse de la flèche'),
    'lerne/reach': () => tr('Portée de l’étreinte'), 'lerne/slowFloor': () => tr('Cadence laissée au plus bas (part)'), 'choke/n': () => tr('ralentit pendant (s)'), 'choke/m': () => tr('étouffe ensuite en (s)'), 'lerne/headStart': () => tr('Têtes au départ'), 'lerne/headMax': () => tr('Têtes au plus'), 'lerne/maxConstrict': () => tr('Proies au plus'), 'lerne/headLossChance': () => tr('Chance de perdre une tête'), 'lerne/regrowDelay': () => tr('Repousse (s)'), 'lerne/regrowCount': () => tr('Têtes qui repoussent'), 'lerne/healFrac': () => tr('Vie rendue (part)'), 'venom/dps': () => tr('Venin : dégâts par seconde'), 'venom/dur': () => tr('Venin (s)'),
    'cri/coneAngle': () => tr('Ouverture (demi-angle)'), 'cri/portee': reach, 'cri/slowStep': () => tr('Ralenti par cri (part)'), 'cri/slowFloor': () => tr('Vitesse laissée au plus bas (part)'), 'cri/stackDecay': () => tr('Un cri s’oublie en (s)'), 'cri/hardCap': () => tr('Cris comptés au plus'), 'rank/maxStacks': () => tr('cris pour enraciner'), 'rank/canRoot': () => tr('peut être enraciné'),
    'petrify/coneAngle': () => tr('Ouverture (demi-angle)'), 'petrify/portee': reach, durMortel: () => tr('Rangs I et II : statue (s)'), durMythique: () => tr('Rangs III à VI : statue (s)'), durLegendaire: () => tr('Rang VII : ralenti (s)'), slowLegendaire: () => tr('Rang VII : vitesse laissée (part)'), 'aegis/trigger': () => tr('Déclenchée à moins de'), 'aegis/radius': radius, 'aegis/dur': sec, 'aegis/dr': refused,
    'wall/minDist': () => tr('Ennemi au moins à'), 'wall/ahead': () => tr('Place entre lui et l’ennemi (part)'), 'wall/aheadMin': () => tr('Distance la plus courte'), 'wall/aheadMax': () => tr('Distance la plus longue'), 'wall/half': () => tr('Demi-épaisseur'), 'wall/rise': () => tr('Montée (s)'), 'wall/dur': sec, 'wall/hpMult': () => tr('Vie du mur (part de celle du Cyclope)'), 'wall/gap': () => tr('Écart entre deux murs'),
    'echidna/reach': () => tr('Portée de plus pour mordre'), rankDodge: () => tr('Chance d’esquiver un tir'), rankBite: () => tr('Gueules'), 'rankConstrict/slots': () => tr('Proies à la fois'), 'rankConstrict/chokeDiv': () => tr('Étouffe plus vite (diviseur)'), 'rankConstrict/venom': () => tr('Venin'), 'rankConstrict/regrow': () => tr('Ses têtes repoussent'),
    'lion/gain': () => tr('PV de plus (part)'), 'hydre/gain': () => tr('Dégâts de plus (part)'), 'freyja/gain': () => tr('Vitesse de plus (part)'), 'thot/gain': () => tr('Cadence de plus (part)'), shotGuard: () => tr('Part refusée des tirs'), 'hydre/venom/share': () => tr('Venin : part des dégâts'), 'hydre/venom/dur': () => tr('Venin (s)'), dodge: () => tr('Chance d’esquiver un tir'), 'splash/share': () => tr('Dégâts autour (part)'), 'splash/radius': radius, 'levels/pace': () => tr('Rythme de naissance (multiple)'), 'levels/dur': sec,
    'sanctuaire/hp': () => tr('PV du Sanctuaire'), 'dwelling/hp': () => tr('PV d’une demeure'), 'dwelling/perRank': () => tr('PV d’une demeure, de plus par rang'), 'tower/rangeStep': () => tr('Portée d’une tour, de plus par rang'), 'tower/atkSpeedStep': () => tr('Cadence d’une tour, de plus par rang'), 'statUpgrade/step': () => tr('Un point de caractéristique (part)'), unitCap: () => tr('Créatures dans l’arène, au plus'), 'harmony/radius': () => tr('Harmonie des sphères : rayon'), 'harmony/spread': () => tr('Harmonie des sphères : durée (s)'),
    startGold: () => tr('Or au départ'), incomeBase: () => tr('Revenu de base'), incomeGrow: () => tr('Revenu de plus chaque minute'), incomeTick: () => tr('Un versement toutes les (s)'), incomeRank: () => tr('Revenu de plus par rang'), faveurMax: () => tr('Faveur au plus'), 'regenUp/step': () => tr('Régénération de plus par niveau (part)'), riposte: () => tr('Riposte au pied du Sanctuaire : se souvient d’un coup pendant (s)'), faveurRegenPct: () => tr('Faveur rendue par seconde (part)'), demolishRefund: () => tr('Or rendu au sacrifice (part)'), 'repair/speed': () => tr('Réparation : vie rendue par seconde (part)'), 'repair/calm': () => tr('Pas de réparation après un coup (s)'), 'repair/share': () => tr('Réparation complète (part du prix)'), 'temple/hp': () => tr('Réparation du Sanctuaire : PV par seconde'), 'temple/gold': () => tr('Réparation du Sanctuaire : or par PV'), 'divineUp/cdStep': () => tr('Recharge en moins par niveau (part)'), 'divineUp/minCd': () => tr('Recharge la plus courte (s)'), 'cards/powerLevel': () => tr('Niveau d’une carte de pouvoir (part)'),
  };
  /* Numbers of these tables that have no word: they serve the drawing, or nothing the player could tell. */
  const HIDDEN = ['unlock', 'wonder', 'rank', 'needs', 'tsunami/row', 'vajra/slide', 'tandava/rest', 'tandava/tick', 'tandava/slide', 'pesee/rise', 'pesee/beat', 'pesee/stand', 'durga/join', 'crue/gate', 'vishnou/slide', 'brahma/beat', 'ra_zenith/tick', 'ra_zenith/beat', 'ra_zenith/back', 'osiris/drain', 'releaseFrac', 'headPitchDeg', 'impactFrac', 'defenseUltime', 'align', 'lerne/leash', 'echidna/tetanyLeash'];
  const LISTS = { reach: 1, cap: 1, every: 1, heal: 1, last: 1, drink: 1, max: 1, share: 1, allies: 1, levels: 1, back: 1, lives: 1 };   // three values: one per level
  /* { label } of a path, '' if it is not to be shown. */
  function wordOf(path) {
    const l = path.split('/'), root = l[0]; let tail = '', head = '';
    if (root === 'type') return tr(ATK_LABELS[l[1]]) + ' → ' + tr(ARM_LABELS[l[2]]);
    if (root === 'rang') return fill(tr('Rang {0} : vie et dégâts (multiple)'), NUMERALS[l[1]]);
    if (root === 'skill') return fill(tr('Compétence, valeur {0}'), Object.keys(LINEAGE_SKILLS[l[1]].skills[l[3]].n).indexOf(l[5]) + 1);
    let k = l.slice(1).filter((s) => { if (TIER[s] && root === 'regle') { head = TIER[s]() + ', '; return false; } return true; });
    const last = k[k.length - 1];
    if (/^\d+$/.test(last)) { const list = k[k.length - 2]; k = k.slice(0, -1); if (k[0] === 'levels') return ''; if (BY_RANK[list]) return fill(BY_RANK[list](), NUMERALS[last]); tail = ' · ' + (LISTS[list] ? fill(tr('niveau {0}'), +last + 1) : +last + 1); }
    if (root === 'influence') { tail = ' · ' + fill(tr('niveau {0}'), +k[2] + 1); k = ['levels', k[3]]; }
    if (root === 'crea') { const at = k.indexOf('rankCapacites'), g = k.indexOf('rankGauges'); k = at >= 0 || k[1] === 'capacites' ? ['cap', last] : g >= 0 || k[1] === 'gauges' ? ['gauge', last] : k[1] === 'rankConstrict' ? ['rankConstrict', last] : [k[1]]; }
    for (let i = 0; i < k.length; i++) { const w = WORDS[k.slice(i).join('/')]; if (w) { const s = w(); return (head ? head + s : s) + tail; } }
    return '';
  }
  const BY_RANK = { stone: () => tr('Pierre : diviseur des coups d’un rang {0}'), evolve: () => tr('Monter une demeure au rang {0} (or)'), bounty: () => tr('Or pour une créature de rang {0}') };
  /* All the numbers under a path, in their order. */
  function numbers(path, out) {
    const v = Workshop.value(path); out = out || [];
    if (v && typeof v === 'object') { for (const k in v) numbers(path + '/' + k, out); return out; }
    if ((typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && ATK_LABELS[v] && /\/attack$/.test(path))) && wordOf(path)) out.push(path);
    return out;
  }
  const BLOCKS = { foudre: [], orage: ['strikeCrowd'], tempete: ['strikeCrowd'], ra_burn: ['raProtection'], osiris_ward: ['osiris'], mjolnir: ['mjolnir', 'thorchain'] };
  const powerNumbers = (pw) => numbers('pouvoir/' + pw.id).concat(...(BLOCKS[pw.behavior] || [pw.behavior]).filter((b) => b in CFG).map((b) => numbers('regle/' + b)));
  const ABILITY = { charge: ['phalange/charge'], 'defense-ultime': ['phalange/defenseUltime'], fury: ['chasseresse/fury'], trait: ['chasseresse/traitDmgMult', 'chasseresse/traitProjSpeed'], constrict: ['lerne'], wall: ['cyclope/wall'], cri: ['gorgone/cri'], petrify: ['gorgone/petrify'], aegis: ['gorgone/aegis'] };
  const near = (map, n) => (!map ? '' : [n, n === 5 || n === 6 ? 'mythologique' : '', tierOfRank(n)].find((k) => map[k] !== undefined) || '');   // key of the content of a rank (rankContent, js/data.js)
  /* Abilities and gifts of a lineage at this rank: [{ title, cap, paths }]. */
  function gifts(id, n) {
    const C = CREATURES[id], root = 'crea/' + id, out = [], key = near(C.rankCapacites, n);
    (C.capacites || []).forEach((c, i) => out.push({ title: tr(c.nom), cap: c, paths: numbers(`${root}/capacites/${i}`) }));
    if (key) C.rankCapacites[key].forEach((c, i) => out.push({ title: tr(c.nom), cap: c, paths: numbers(`${root}/rankCapacites/${key}/${i}`) }));
    for (const g of out) for (const b of ABILITY[g.cap.behavior] || []) g.paths = g.paths.concat(numbers('regle/' + b));
    const more = []; for (const t of ['rankGauges', 'rankDodge', 'rankBite', 'rankConstrict']) { const k = near(C[t], n); if (k && C[t][k] != null) more.push(...numbers(`${root}/${t}/${k}`)); }
    if (rankContent(C.rankBite, n)) more.push(...numbers('regle/echidna')); if (rankContent(C.rankConstrict, n) && !out.some((g) => g.cap.behavior === 'constrict')) more.push(...numbers('regle/lerne'));
    if (rankContent(C.rankFormation, n)) more.push(...['formRadius', 'formCap', 'drPerAlly', 'drCap', 'spearRangeBonus'].map((k) => 'regle/phalange/' + k));
    if (more.length) out.push({ title: tr('Dons de la lignée'), cap: null, paths: more });
    return out;
  }
  const RULES = () => [
    [tr('Rangs'), Object.keys(RANK_MULT).map((n) => 'rang/' + n)],
    [tr('Types d’attaque et d’armure'), null],
    [tr('Bâtiments et arène'), ['sanctuaire/hp', 'dwelling/hp', 'dwelling/perRank', 'tower/rangeStep', 'tower/atkSpeedStep', 'statUpgrade/step', 'unitCap', 'harmony/radius', 'harmony/spread', 'stone', 'godsSpare'].flatMap((k) => numbers('regle/' + k))],
    [tr('Or et Faveur'), ['startGold', 'incomeBase', 'incomeGrow', 'incomeTick', 'incomeRank', 'evolve', 'bounty', 'demolishRefund', 'repair', 'faveurMax', 'faveurRegenPct', 'divineUp/cdStep', 'divineUp/minCd', 'regenUp/step', 'cards/powerLevel'].flatMap((k) => numbers('regle/' + k))],
  ];

  /* --- Small pieces of HTML --- */
  const show = (v) => (typeof v === 'number' ? String(+v.toFixed(Math.abs(v) >= 100 ? 1 : 4)) : v), said = (v) => (typeof v === 'number' ? new Intl.NumberFormat(MFI18N.getLang(), { maximumFractionDigits: 3 }).format(v) : typeof v === 'boolean' ? (v ? tr('oui') : tr('non')) : tr(ATK_LABELS[v] || ARM_LABELS[v] || v));
  const stepOf = (v) => (Math.abs(v) >= 20 ? 1 : Math.abs(v) >= 2 ? 0.5 : 0.05), pressed = (b) => ` aria-pressed="${b ? 'true' : 'false'}"`;
  const key = (lab, id, inner, name, cls, more) => `<button type="button" class="${cls || 'mfw-key'}" data-lab="${lab}" data-id="${esc(String(id))}" aria-label="${esc(name)}" data-tip="${esc(name)}"${more || ''}>${inner}</button>`;
  const choice = (lab, list, now, name) => `<div class="mfw-seg" role="group" aria-label="${esc(name)}">${list.map(([id, text, tip]) => `<button type="button" data-lab="${lab}" data-id="${esc(String(id))}"${pressed(String(id) === String(now))}${tip ? ` data-tip="${esc(tip)}"` : ''}>${text}</button>`).join('')}</div>`;
  const select = (lab, id, labels, now, name) => `<select data-lab="${lab}" data-id="${id}" aria-label="${esc(name)}">${Object.keys(labels).map((k) => `<option value="${k}"${k === now ? ' selected' : ''}>${esc(tr(labels[k]))}</option>`).join('')}</select>`;
  /* A number of the tables, by its path. */
  function field(path, word) {
    const v = Workshop.value(path), w = word || wordOf(path), at = `data-lab="param" data-id="${esc(path)}" data-path="${esc(path)}" aria-label="${esc(w)}"`;
    return `<label class="mfw-num"><span>${esc(w)}</span>${typeof v === 'boolean' ? `<input type="checkbox" ${at}${v ? ' checked' : ''}>` : typeof v === 'string' ? select('param', path, ATK_LABELS, v, w).replace('<select', `<select data-path="${esc(path)}"`) : `<input type="number" min="0" step="${stepOf(Workshop.origin(path))}" value="${show(v)}" ${at}>`}</label>`;
  }
  const fields = (l) => `<div class="mfw-nums">${l.map((p) => field(p)).join('')}</div>`;
  const fold = (title, body, open) => `<details${open ? ' open' : ''}><summary>${esc(title)}</summary>${body}</details>`;
  const ranks = (lab, now) => choice(lab, NUMERALS.slice(1).map((s, i) => [i + 1, s]), now, tr('Rang'));
  const picture = (id, n) => (BUILDING_DEFS[id].type === 'tower' ? artFile(`assets/ui/build-icons/${id}.png`) : CardFace.portrait(id, n));
  const nameOf = (id, n) => (BUILDING_DEFS[id].type === 'tower' ? towerIdentity(id, n).nom : creatureName(id, n));
  const tile = (lab, id, src, name, armed, more) => key(lab, id, `<img src="${src}" alt="" draggable="false" loading="lazy">`, name, 'mfw-tile', pressed(armed) + (more || ''));
  const skies = (body) => FACTION_MENU_IDS.map((f) => `<h3>${esc(FACTIONS[f].nom)}</h3><div class="mfw-tiles">${body(f)}</div>`).join('');
  const armed = (t, ref) => !!L.tool && L.tool.t === t && L.tool.ref === ref;
  const godAt = (id) => player().gods.findIndex((p) => p.id === id);

  /* --- The palette --- */
  const TABS = { crea: ['creatures', () => tr('Créatures')], home: ['home', () => tr('Bâtiments')], pow: ['powers', () => tr('Pouvoirs')], relic: ['relics', () => tr('Artefacts, Bienfaits et Fléaux')], arena: ['arena', () => tr('Arène et règles')], list: ['mastery', () => tr('Changements')] };
  const TAB = {
    crea: () => `<p class="mfw-line">${ranks('rank', L.rank)}</p><p class="mfw-line"><span>${esc(tr('Par clic'))}</span>${choice('n', [1, 3, 5, 10, 20].map((n) => [n, n]), L.n, tr('Créatures posées à chaque clic'))}</p>`
      + skies((f) => FACTIONS[f].lineages.map((l) => l.creatureId).map((id) => tile('unit', id, picture(id, L.rank), creatureName(id, L.rank), armed('unit', id))).join('')),
    home: () => `<p class="mfw-line">${ranks('rank', L.rank)}</p>` + skies((f) => FACTIONS[f].buildOrder.map((id) => tile('building', id, artFile(`assets/ui/build-icons/${id}.png`), BUILDING_DEFS[id].type === 'tower' ? nameOf(id, L.rank) : BUILDING_DEFS[id].nom + '\n' + creatureName(id, L.rank), armed('building', id))).join('')),
    pow: () => {
      const p = player(), i = godAt(L.pow), pw = p.gods[i];
      return `<p class="mfw-line"><label class="mfw-check"><input type="checkbox" data-lab="free" data-id=""${p.free ? ' checked' : ''}><span>${esc(tr('Sans coût ni recharge'))}</span></label>${p.free ? '' : key('ready', '', svg('again'), tr('Recharger tout de suite'))}</p>${p.free ? '' : '<p class="mfw-note" data-b="faith"></p>'}`
        + (pw ? `<section class="mfw-card"><header><img src="${powerArt(pw)}" alt="" draggable="false"><div><b>${esc(pw.nom)}</b>${choice('level', [1, 2, 3].map((n) => [n, NUMERALS[n]]), (p.powerLvls[i] || 0) + 1, tr('Niveau du pouvoir'))}</div></header>${pw.dmg ? '<p class="mfw-note" data-b="ladder"></p>' : ''}${fields(powerNumbers(pw))}</section>` : `<p class="mfw-note">${esc(tr('Cliquez sur un pouvoir : il se lance pour le camp choisi, et ses réglages s’ouvrent ici.'))}</p>`)
        + skies((f) => FACTIONS[f].powers.map((d) => tile('power', d.id, powerArt(d), d.nom, L.pow === d.id, ` data-pow="${d.id}"`)).join(''))
        + `<h3>${esc(tr('Harmonie des sphères'))}</h3><div class="mfw-tiles">${key('harmony', 'x', paintIcon('harmony'), tr('Briser un fragment où vous cliquez'), 'mfw-tile is-sign', pressed(armed('harmony', 'x')))}</div>`;
    },
    relic: () => {
      const t = L.tool && (L.tool.t === 'relic' || L.tool.t === 'sway') ? L.tool : null, I = t && t.t === 'sway';
      return `<p class="mfw-note">${esc(tr('Choisissez une carte, puis cliquez sur une demeure ou une créature. Un second clic reprend l’artefact.'))}</p><p class="mfw-line"><span>${esc(tr('Niveau du Bienfait ou du Fléau'))}</span>${choice('lv', [1, 2, 3].map((n) => [n, NUMERALS[n]]), L.lv, tr('Niveau du Bienfait ou du Fléau'))}</p>`
        + `<h3>${esc(tr('Artefacts'))}</h3><div class="mfw-tiles">${Object.keys(ARTEFACTS).map((id) => tile('relic', id, artefactArt(id), ARTEFACTS[id].nom, armed('relic', id))).join('')}</div><h3>${esc(tr('Bienfaits et Fléaux'))}</h3><div class="mfw-tiles">${Object.keys(INFLUENCES).map((id) => tile('sway', id, influenceArt(id), INFLUENCES[id].nom, armed('sway', id))).join('')}</div>`
        + (t ? `<section class="mfw-card"><b>${esc((I ? INFLUENCES : ARTEFACTS)[t.ref].nom)}</b><p class="mfw-note">${esc((I ? influenceText(t.ref, L.lv) : artefactText(t.ref)).join('. ').replace(/\.\. /g, '. '))}</p>${fields(numbers((I ? 'influence/' : 'artefact/') + t.ref))}</section>` : '');
    },
    arena: () => SIDES.map((s) => `<section class="mfw-card is-${s}"><b>${esc(sideName(s))}</b><p class="mfw-line"><span>${esc(tr('Peuple'))}</span>${emblems('people', s, world.players[s].faction)}</p><p class="mfw-line"><span>${esc(tr('Terrain'))}</span>${emblems('land', s, world.workshop.land[s])}</p></section>`).join('')
      + `<div class="mfw-row">${key('keep', '', svg('keep'), tr('Retenir ce placement') + '\n' + tr('Créatures, bâtiments, peuples et terrains.'))}${key('again', '', svg('again'), tr('Remettre le placement retenu'), '', Workshop.hasScene() ? '' : ' disabled')}${key('count', '', svg('zero'), tr('Remettre les compteurs de dégâts à zéro'))}</div>`
      + `<div class="mfw-row">${[['units', tr('Retirer les créatures'), 'creatures'], ['buildings', tr('Retirer les bâtiments'), 'home'], ['all', tr('Vider l’arène'), 'arena']].map(([id, n, i]) => key('wipe', id, paintIcon(i) + svg('trash'), n)).join('')}</div>`
      + `<p class="mfw-note">${esc(tr('Les règles valent pour les deux camps. L’or est illimité ici : les réglages d’or et de prix se voient dans une vraie partie.'))}</p>` + RULES().map(([t, l]) => fold(t, l ? fields(l) : typeTable())).join(''),
    list: () => {
      const l = Workshop.changes();
      return `<div class="mfw-row">${key('export', '', svg('copy'), tr('Copier la liste'), '', l.length ? '' : ' disabled')}${L.asked ? `<button type="button" class="mfw-yes" data-lab="reset" data-id="">${esc(tr('Tout annuler ?'))}</button>` : key('ask', '', svg('undo'), tr('Tout annuler'), '', l.length ? '' : ' disabled')}</div>`
        + (l.length ? `<ul class="mfw-list">${l.map((c) => `<li><div><b>${esc(titleOf(c))}</b><span>${esc(c.path ? wordOf(c.path) : STAT[c.k]())}</span><em>${esc(said(c.was))} → ${esc(said(c.now))}</em></div>${key('undo', c.id, svg('undo'), tr('Annuler ce changement'))}</li>`).join('')}</ul>` : `<p class="mfw-note">${esc(tr('Rien n’est changé. Vos réglages apparaîtront ici, avec leur valeur d’origine. Ils ne changent pas le jeu : proposez-les à son créateur.'))}</p>`);
    },
  };
  const sideName = (s) => (s === 'left' ? tr('Camp de gauche') : tr('Camp de droite'));
  const emblems = (lab, s, now) => `<span class="mfw-seg" role="group">${FACTION_MENU_IDS.map((f) => key(lab, s + '|' + f, `<img src="${artFile(`assets/ui/sanctuaries/${f}.png`)}" alt="" draggable="false">`, FACTIONS[f].nom, 'mfw-sky', pressed(f === now))).join('')}</span>`;
  const typeTable = () => { const arms = Object.keys(ARM_LABELS); return `<table class="mfw-types"><thead><tr><td></td>${arms.map((a) => `<th scope="col" data-tip="${esc(tr(ARM_LABELS[a]))}">${statIcon(armorIcon(a))}</th>`).join('')}</tr></thead><tbody>${Object.keys(TYPE_MULT).map((t) => `<tr><th scope="row" data-tip="${esc(tr(ATK_LABELS[t]))}">${statIcon(attackIcon(t))}</th>${arms.map((a) => { const p = `type/${t}/${a}`; return `<td><input type="number" min="0" step="0.05" value="${show(Workshop.value(p))}" data-lab="param" data-id="${p}" data-path="${p}" aria-label="${esc(wordOf(p))}" data-tip="${esc(wordOf(p))}"></td>`; }).join('')}</tr>`).join('')}</tbody></table>`; };
  function titleOf(c) {
    if (!c.path) return (c.kind === 'home' ? BUILDING_DEFS[c.ref].nom : nameOf(c.ref, c.n || 1)) + ' · ' + (c.n ? fill(tr('rang {0}'), NUMERALS[c.n]) : tr('tous les rangs, à la même mesure'));
    const [root, id, , sk] = c.path.split('/'), pw = root === 'pouvoir' && player().gods.find((p) => p.id === id);
    if (pw) return pw.nom; if (root === 'artefact') return ARTEFACTS[id].nom; if (root === 'influence') return INFLUENCES[id].nom; if (root === 'crea') return CREATURES[id].lignee || creatureName(id, 1); if (root === 'skill') return LINEAGE_SKILLS[id].skills[sk].nom();
    const own = root === 'regle' && player().gods.find((p) => p.behavior !== 'mjolnir' && (BLOCKS[p.behavior] || [p.behavior]).indexOf(id) >= 0 && id !== 'strikeCrowd'); return own ? own.nom : id === 'mjolnir' ? player().gods.find((p) => p.behavior === 'mjolnir').nom : tr('Règle du jeu');
  }
  const panel = {
    key: () => [side(), L.tab, L.rank, L.n, L.lv, L.pow, L.asked, L.tool ? L.tool.t + L.tool.ref : '', player().free, L.tab === 'pow' ? (player().powerLvls || []).join('') : '', L.tab === 'arena' ? SIDES.map((s) => world.players[s].faction + world.workshop.land[s]).join() + Workshop.hasScene() : '', L.tab === 'list' ? Workshop.changes().map((c) => c.id + c.now).join() : ''].join('|'),
    html: () => {
      const n = Workshop.changes().length;
      return `<header><div class="mfw-seg is-sides" role="group" aria-label="${esc(tr('Camp'))}">${SIDES.map((s) => key('side', s, `<i></i><span>${esc(s === 'left' ? tr('À gauche') : tr('À droite'))}</span>`, sideName(s), 'is-' + s, pressed(s === side()))).join('')}</div></header>`
        + `<nav role="tablist">${Object.keys(TABS).map((t) => key('tab', t, paintIcon(TABS[t][0]) + (t === 'list' ? `<b data-b="many">${n || ''}</b>` : ''), TABS[t][1](), 'mfw-tab', ` role="tab" aria-selected="${t === L.tab}"`)).join('')}</nav>`
        + `<div class="mfw-body" data-tab="${L.tab}">${TAB[L.tab]()}</div><button type="button" class="mfw-propose${n ? '' : ' is-none'}" data-lab="send" data-id="" data-b="send" data-tip="${esc(tr('Le créateur du jeu les recevra.'))}">${svg('send')}<span>${esc(tr('Proposer mes réglages'))}</span></button><footer data-b="last"></footer>`;
    },
    live: (b, box) => {
      const last = world.workshop.last, p = player(), n = Workshop.changes().length;
      put(b.many, 'text', n ? String(n) : ''); put(b.send, '.is-none', !n);
      put(b.last, 'text', last ? fill(tr('{0} (niveau {1}) : {2} dégâts, {3} touchées, {4} tuées'), p.gods.find((d) => d.id === last.id).nom, NUMERALS[last.lv], said(Math.round(last.dealt)), last.hit.length, last.slain) : '');
      if (b.faith) put(b.faith, 'text', fill(tr('Faveur : {0} sur {1}'), Math.floor(p.faveur), Math.round(faveurMax(p))));
      if (b.ladder) { const pw = p.gods[godAt(L.pow)], was = p.powerLvls[godAt(L.pow)]; put(b.ladder, 'text', fill(tr('Dégâts aux niveaux I, II et III : {0}'), [0, 1, 2].map((l) => { p.powerLvls[godAt(L.pow)] = l; return divineDmgVal(p, godAt(L.pow)); }).map((v) => said(v)).join(' · '))); p.powerLvls[godAt(L.pow)] = was; if (!pw) return; }
      if (L.tab === 'pow') box.querySelectorAll('[data-pow]').forEach((el) => { const i = godAt(el.dataset.pow), run = secondStep(world, p, i); put(el, '.is-lit', !!p.toggles[i] || !!run); put(el, '.is-armed', MFUI.divineMode === i); put(el, '--cd', p.free || !p.powerCd[i] ? '0' : (p.powerCd[i] / Math.max(1, divineCooldownVal(p, i))).toFixed(3)); });
      refill(box);
    },
  };
  /* Under the arena, as on a video player: back to 0:00, play, pause, one second more, and the clock. */
  const time = {
    key: () => 'time', html: () => `${key('rewind', '', svg('start'), tr('Retour au début') + '\n' + tr('Le chrono revient à 0:00, et tout ce que vous avez posé revient à sa place, en vie.'))}${key('play', '', svg('play'), tr('Lecture') + '  ·  ' + tr('Espace'), '', ' data-b="play"')}${key('pause', '', svg('pause'), tr('Pause') + '  ·  ' + tr('Espace'), '', ' data-b="pause"')}${key('step', '', svg('step'), tr('Avancer d’une seconde'))}<output data-b="clock"></output>${key('game', 'real', paintIcon('duel') + `<span>${esc(tr('Vraie partie'))}</span>`, tr('Vraie partie') + '\n' + tr('Affrontez l’IA avec vos réglages. L’arène vous attend telle quelle.'), 'mfw-key is-try is-real', ' data-b="real" aria-expanded="false"')}${key('game', 'free', SAND + `<span>${esc(tr('Bac à sable'))}</span>`, tr('Bac à sable') + '\n' + tr('Or illimité, sans IA : vous jouez les deux camps avec vos réglages. L’arène vous attend telle quelle.'), 'mfw-key is-try is-free', ' data-b="free" aria-expanded="false"')}`,
    live: (b) => { const stop = frozen(), t = world.t; put(b.play, 'aria-pressed', String(!stop)); put(b.pause, 'aria-pressed', String(stop)); put(b.clock, 'text', clock(t)); for (const k of ['real', 'free']) put(b[k], 'aria-expanded', String(L.game === k)); },
  };
  const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  /* What a game is made of, over the time: both peoples, and the level of the AI unless it is a sandbox ; or the one that waits, to take up (js3d/main3d.js, startTryout). */
  const SAND = '<img src="assets/ui/menus/card-sable.jpg" alt="" draggable="false">';
  const game = {
    key: () => (!L.game ? '' : [L.game, L.me, L.foe, L.level, tryoutWaiting(L.game) ? tryoutWaiting(L.game).t : '', Workshop.changes().length].join('|')),
    html: () => {
      const free = L.game === 'free', name = free ? tr('Bac à sable') : tr('Vraie partie'), m = tryoutWaiting(L.game), n = Workshop.changes().length, sky = (lab, now) => `<span class="mfw-seg" role="group">${FACTION_MENU_IDS.map((f) => key(lab, f, `<img src="${artFile(`assets/ui/sanctuaries/${f}.png`)}" alt="" draggable="false">`, FACTIONS[f].nom, 'mfw-sky', pressed(f === now))).join('')}</span>`;
      const go = (lab, text, cls) => `<button type="button" class="${cls}" data-lab="${lab}" data-id="">${text}</button>`, vs = m && fill(tr('{0} contre {1}'), FACTIONS[m.players.left.faction].nom, FACTIONS[m.players.right.faction].nom);
      return `<header><div><h2>${esc(name)}</h2></div>${key('game', L.game, svg('close'), tr('Fermer'))}</header>`
        + (m ? `<section class="mfw-card"><b>${esc(vs)}${free ? '' : ' · ' + esc(AI_LEVELS[m.players.right.aiLevel].nom)}</b>${go('goon', svg('play') + `<span>${esc(fill(tr('Reprendre à {0}'), clock(m.t)))}</span>`, 'mfw-go')}</section><h3>${esc(tr('Nouvelle partie'))}</h3>` : '')
        + `<p class="mfw-line"><span>${esc(free ? tr('Joueur 1') : tr('Vous'))}</span>${sky('me', L.me)}</p><p class="mfw-line"><span>${esc(free ? tr('Joueur 2') : tr('Adversaire'))}</span>${sky('foe', L.foe)}</p>${free ? '' : `<p class="mfw-line"><span>${esc(tr('Niveau de l’IA'))}</span>${choice('ai', AI_LEVEL_IDS.map((id) => [id, esc(AI_LEVELS[id].nom)]), L.level, tr('Niveau de l’IA'))}</p>`}`
        + `<p class="mfw-note">${esc(n ? fill(tr('Réglages appliqués aux deux camps : {0}.'), n) : tr('Aucun réglage changé : la partie se joue avec les valeurs du jeu.'))} ${free ? fill(esc(tr("Or illimité, aucune IA. Vous jouez les deux camps : {0} passe de l'un à l'autre.")), `<kbd>${esc(keyLabel(Keybinds.get('sandboxSide')))}</kbd>`) : esc(tr('Vous jouez avec votre deck. Rien n’est gagné ni perdu.'))}</p>`
        + go('fight', (free ? SAND : paintIcon('duel')) + `<span>${esc(tr('Lancer la partie'))}</span>`, m ? 'mfw-key' : 'mfw-go');
    },
    live: () => {},
  };
  /* The fields follow the tables, except the one being typed in. */
  function refill(box) {
    box.querySelectorAll('[data-path]').forEach((el) => {
      const path = el.dataset.path, v = Workshop.value(path), new_ = Workshop.touched(path); put(el, '.is-new', new_); put(el.closest('label') || el, 'data-tip', new_ ? wordOf(path) + '\n' + fill(tr('Valeur du jeu : {0}'), said(Workshop.origin(path))) : wordOf(path));
      if (el === document.activeElement) return; if (el.type === 'checkbox') { if (el.checked !== v) el.checked = v; } else if (el.value !== String(show(v))) el.value = show(v);
    });
  }

  /* --- The sheet of the selection --- */
  const chosen = () => selectionOf(MFUI).filter((e) => !e.dead), only = () => { const l = chosen(); return l.length === 1 ? l[0] : null; }, isTemple = (e) => !!e && e.kind === 'sanctuaire';
  const acts = (l) => `<div class="mfw-row">${key('turnover', '', svg('swap'), tr('Changer de camp'))}${key('double', '', svg('copy'), tr('Dupliquer'))}${key('heal', '', svg('heal'), tr('Rendre toute la vie et remplir les jauges'))}${l.some((e) => !e.type) ? key('still', '', svg('still'), tr('Figer') + '\n' + tr('La créature ne fait plus rien, mais peut être frappée.'), '', pressed(l.every((e) => e.type || e.still))) : ''}${l.some((e) => e.type) ? key('turn', '', svg('turn'), tr('Tourner le bâtiment')) : ''}${key('eternal', '', svg('shield'), tr('Invulnérable') + '\n' + tr('Les dégâts reçus se comptent, sans rien retirer.'), '', pressed(l.every((e) => e.eternal)))}${key('remove', '', svg('trash'), tr('Retirer') + '  ·  ' + tr('Suppr'))}</div>`;
  const head = (src, name, note) => `<header><img src="${src}" alt="" draggable="false"><div><h2>${esc(name)}</h2><p>${esc(note)}</p></div>${key('close', '', svg('close'), tr('Fermer'))}</header>`;
  const statField = (k) => `<label class="mfw-stat" data-stat="${k}">${{ hp: 1, dmg: 1, range: 1, speed: 1, atkSpeed: 1, vision: 1 }[k] ? statIcon(k) : k === 'interval' ? paintIcon('birth') : paintIcon(k === 'income' ? 'income' : 'gold')}<span>${esc(STAT[k]())}</span><input type="number" min="0" data-lab="stat" data-id="${k}" aria-label="${esc(STAT[k]())}"></label>`;
  const typeField = (k, now) => `<label class="mfw-stat" data-stat="${k}">${`<i data-b="${k}Art"></i>`}<span>${esc(STAT[k]())}</span>${select('stat', k, k === 'attack' ? ATK_LABELS : ARM_LABELS, now, STAT[k]())}</label>`;
  const skillsOf = (id, held) => { const T = LINEAGE_SKILLS[id]; if (!T) return ''; return fold(tr('Compétences'), `<div class="mfw-skills">${Object.keys(T.skills).map((s) => { const K = T.skills[s], has = held.indexOf(s) >= 0; return `<div><button type="button" data-lab="skill" data-id="${s}"${pressed(has)}><b>${esc(K.nom())}</b><small data-skill="${s}">${esc(K.does(K.n))}</small></button>${has ? `<p>${numbers(`skill/${id}/skills/${s}/n`).map((p) => field(p, wordOf(p))).join('')}</p>` : ''}</div>`; }).join('')}</div>`, held.length > 0); };
  const relicsOf = (id, held) => { const l = Object.keys(ARTEFACTS).filter((a) => canCarry(a, id)); return l.length ? `<h3>${esc(tr('Artefacts'))}</h3><div class="mfw-tiles">${l.map((a) => tile('wear', a, artefactArt(a), ARTEFACTS[a].nom + '\n' + artefactText(a).join('. ').replace(/\.\. /g, '. '), held.indexOf(a) >= 0)).join('')}</div>` : ''; };
  const SCOPES = () => [['rank', tr('Ce rang'), tr('Toute la lignée à ce rang, dans les deux camps.')], ['line', tr('Tous les rangs'), tr('Toute la lignée, chaque rang dans la même mesure.')], ['one', tr('Elle seule'), tr('Seulement celle-ci. Ce changement n’entre pas dans la liste.')]];
  const sheet = {
    key: () => { const l = chosen(), e = l[0]; return !e ? '' : l.length > 1 ? 'g' + l.map((u) => u.id).join() + l.map((u) => +!!u.still + +!!u.eternal).join('') : isTemple(e) ? 't' + e.side + e.faction : [e.id, e.side, e.rankNum, L.scope, (e.skills || []).join(), (e.artefacts || []).join(), e.artefact ? e.artefact.ref : '', !!e.still, !!e.eternal, !!e.paused, e.musterSize | 0, e.squad ? 1 : 0].join('|'); },
    html: () => {
      const l = chosen(), e = l[0];
      if (l.length > 1) { const by = {}; for (const u of l) { const n = (u.type === 'recruit' ? BUILDING_DEFS[u.defId].nom : nameOf(u.type ? u.defId : u.creatureId, u.rankNum)) + ' ' + NUMERALS[u.rankNum]; by[n] = (by[n] || 0) + 1; } return `<header><div><h2>${esc(fill(tr('{0} sélectionnés'), l.length))}</h2></div>${key('close', '', svg('close'), tr('Fermer'))}</header><p class="mfw-note">${esc(Object.keys(by).map((n) => by[n] + ' × ' + n).join(', '))}</p>${acts(l)}<p class="mfw-line"><span>${esc(tr('Rang'))}</span>${ranks('setrank', l.every((u) => u.rankNum === e.rankNum) ? e.rankNum : 0)}</p><p class="mfw-note">${esc(tr('Glissez l’un d’eux pour déplacer tout le groupe.'))}</p>`; }
      if (isTemple(e)) return head(artFile(`assets/ui/sanctuaries/${e.faction}.png`), FACTIONS[e.faction].sanctuaire, sideName(e.side)) + `<label class="mfw-num"><span>${esc(tr('PV'))}</span><input type="number" min="1" data-lab="temple" data-id="hp" data-b="life" aria-label="${esc(tr('PV'))}"></label>${field('regle/sanctuaire/hp', tr('PV au complet, pour les deux camps'))}<p class="mfw-note" data-b="fell"></p><div class="mfw-row">${key('templeheal', '', svg('heal'), tr('Rendre toute la vie'))}${key('fragments', '', paintIcon('harmony'), tr('Rendre les fragments de l’Harmonie des sphères'))}</div><p class="mfw-note">${esc(tr('Un Sanctuaire ne se déplace pas. S’il tombe, il se relève aussitôt et la partie continue.'))}</p>`;
      const kind = Workshop.kindOf(e), id = e.type ? e.defId : e.creatureId, n = e.rankNum, crea = kind === 'crea', home = kind === 'home';
      const top = head(home ? artFile(`assets/ui/build-icons/${id}.png`) : picture(id, n), home ? BUILDING_DEFS[id].nom : nameOf(id, n), sideName(e.side) + (home ? ' · ' + creatureName(id, n) : ''));
      const stats = (crea ? ['hp', 'dmg', 'atkSpeed', 'range', 'speed', 'vision'] : home ? ['hp', 'interval', 'income', 'cost'] : ['hp', 'dmg', 'atkSpeed', 'range', 'cost']).map(statField).join('') + (home ? '' : typeField('attack', e.attack)) + (crea ? typeField('armor', e.armor) : '');
      const caps = !crea ? '' : gifts(id, n).map((g) => fold(g.title, (g.cap && g.cap.type === 'activable' ? `<button type="button" class="mfw-go" data-lab="cap" data-id="${esc(g.cap.id)}">${paintIcon(CANVAS_ART[g.cap.id] || CANVAS_ART[g.cap.behavior] || CANVAS_ART.ability)}<span>${esc(tr('Lancer'))}</span></button>` : '') + fields(g.paths))).join('');
      const points = crea ? '' : fold(tr('Points de caractéristique'), `<div class="mfw-nums">${Object.keys(e.statUp).map((k) => `<label class="mfw-num"><span>${esc(STAT[k]())}</span><input type="number" min="0" max="99" step="1" data-lab="point" data-id="${k}" aria-label="${esc(STAT[k]())}" value="${e.statUp[k]}"></label>`).join('')}</div>`, Object.values(e.statUp).some(Boolean));
      const work = !home ? '' : `<div class="mfw-row">${key('now', '', paintIcon('birth'), tr('Faire sortir une créature tout de suite'))}${key('work', '', svg(e.paused ? 'play' : 'pause'), e.paused ? tr('Reprendre le recrutement') : tr('Arrêter le recrutement'), '', pressed(e.paused))}<span class="mfw-line"><span>${esc(tr('Groupe'))}</span>${choice('muster', [0, 3, 5, 7].map((q) => [q, q || tr('non')]), e.musterSize | 0, tr('Créatures retenues puis envoyées ensemble'))}</span></div>`;
      return top + `<p class="mfw-line"><span>${esc(tr('Rang'))}</span>${ranks('setrank', n)}</p>` + acts([e]) + `<p class="mfw-note" data-b="tally"></p><h3>${esc(tr('Statistiques'))}</h3>${choice('scope', SCOPES(), L.scope, tr('Pour qui changer les statistiques'))}<div class="mfw-stats">${stats}</div>` + `<label class="mfw-num"><span>${esc(tr('PV restants'))}</span><input type="number" min="1" data-lab="hp" data-id="" data-b="life" aria-label="${esc(tr('PV restants'))}"></label>` + work + caps + points + (kind === 'tower' ? '' : relicsOf(id, crea ? e.artefacts || [] : e.artefact ? [e.artefact.ref] : []) + skillsOf(id, e.skills || []));
    },
    live: (b, box) => {
      const e = only(); if (!e) return; const set = (el, v) => { if (el && el !== document.activeElement && el.value !== String(v)) el.value = v; };
      set(b.life, Math.max(1, Math.round(e.hp)));
      if (isTemple(e)) { const f = world.workshop.fell[e.side]; put(b.fell, 'text', f ? fill(tr('Tombé à {0} s, puis relevé.'), Math.round(f)) : ''); put(b.fell, 'hidden', !f); refill(box); return; }
      const kind = Workshop.kindOf(e), id = e.type ? e.defId : e.creatureId, plain = Workshop.base(kind, id, e.rankNum, true), t = Math.max(1e-9, world.t - (e.since || 0));
      put(b.tally, 'text', kind === 'home' ? fill(tr('Dégâts reçus : {0}. Prochaine créature dans {1} s.'), said(Math.round(e.taken || 0)), Math.ceil(e.paused ? e.spawnTimer : birthIn(e))) : fill(tr('Infligés : {0} ({1} par seconde). Reçus : {2}. Tués : {3}.'), said(Math.round(e.dealt || 0)), said(Math.round((e.dealt || 0) / Math.max(1, t) * 10) / 10), said(Math.round(e.taken || 0)), e.slain || 0));
      box.querySelectorAll('[data-stat]').forEach((el) => {
        const k = el.dataset.stat, f = el.lastElementChild, own = !!(e.own && k in e.own), v = k === 'hp' ? e.maxHp : k === 'cost' ? Workshop.base(kind, id, e.rankNum).cost : e[k];
        put(el, '.is-new', own || Workshop.changed(kind, id, e.rankNum, k)); put(el, 'data-tip', STAT[k]() + '\n' + fill(tr('Valeur du jeu : {0}'), said(plain[k])));
        if (f.tagName === 'SELECT') { set(f, v); put(b[k + 'Art'], 'html', statIcon((k === 'attack' ? attackIcon : armorIcon)(v))); } else { put(f, 'step', String(stepOf(plain[k]))); put(f, 'disabled', k === 'cost' && L.scope === 'one' ? 'true' : null); set(f, show(v)); }
      });
      box.querySelectorAll('[data-skill]').forEach((el) => { const K = LINEAGE_SKILLS[id].skills[el.dataset.skill]; put(el, 'text', K.does(K.n)); });
      refill(box);
    },
  };

  /* --- Orders --- */
  const lab = (what, o, done) => { let ok = false; order(Object.assign({ k: 'lab', do: what }, o), (r) => { ok = r.ok; if (r.ok) { if (r.was) redraw(r.was); if (done) done(r); } else refuse(r.why ? tr(r.why) : ''); }); return ok; };
  /* Their picture is made again at the next image: another side, another rank, another front. */
  function redraw(ids) { for (const id of ids) for (const m of [U3, B3]) { const o = m.get(id); if (o) { scene.remove(o.group); m.delete(id); } } }
  const pick = (ids) => setSelection(MFUI, ids.map((id) => world.units.concat(world.buildings).find((e) => e.id === id)).filter(Boolean));
  const ids = () => chosen().filter((e) => !isTemple(e)).map((e) => e.id);
  /* Something is cast: the time runs, or nothing of it would be seen. */
  const frozen = () => { if (!on() || MFUI.mode !== 'play') return false; if (world.workshop.go) { world.workshop.go = false; L.stop = false; } return L.stop && world.t >= L.until; };
  function rewind() {
    const held = chosen(), temples = held.filter(isTemple); L.drag = null; MFUI.divineMode = MFUI.abilityMode = null; L.stop = true; L.until = 0;
    lab('rewind', {}, (r) => { Powers3D.clear(); FX.parts.length = FX.floaters.length = FX.rings.length = 0; FX.shake = 0; const l = held.map((e) => r.pairs[e.id]).filter(Boolean); if (l.length) pick(l); else setSelection(MFUI, temples); }); Sound.select();
  }
  function arm(t, ref) { const same = armed(t, ref); cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; L.tool = same ? null : { t: t, ref: ref }; Sound.select(); }
  function place() {
    const T = L.tool, g = pickGround(MFUI.nx, MFUI.ny); if (!T) return;
    if (T.t === 'relic' || T.t === 'sway') { const e = pickEntity(MFUI.nx, MFUI.ny); if (!e || isTemple(e)) { refuse(tr('Cliquez sur une demeure ou une créature')); return; } lab(T.t, { ids: [e.id], ref: T.ref, lv: L.lv }, () => { setSelection(MFUI, [e]); Sound.upgrade(); }); return; }
    if (!g) return;
    if (T.t === 'harmony') { lab('harmony', { side: side(), x: g.x, y: g.y }); return; }
    lab(T.t, { side: side(), ref: T.ref, rank: L.rank, n: L.n, x: g.x, y: g.y }, (r) => { if (T.t === 'building') Sound.build(); if (r.ids.length === 1) pick(r.ids); });
  }
  /* Leaves the arena as it stands for a game. */
  const away = (f) => { const kind = L.game; L.tool = L.drag = null; L.game = ''; f(kind); Sound.select(); };
  const DO = {
    game: (id) => { L.game = L.game === id ? '' : id; if (L.game && !(L.me && tryoutWaiting(L.game))) { L.me = world.players.left.faction; L.foe = world.players.right.faction; } L.level = L.level || MFUI.difficulty; Sound.select(); },
    me: (id) => { L.me = id; }, foe: (id) => { L.foe = id; }, ai: (id) => { L.level = id; }, fight: () => away((kind) => startTryout({ left: L.me, right: L.foe, level: L.level, free: kind === 'free' })), goon: () => away(resumeTryout),
    side: (id) => { MFUI.controlledSide = id; MFUI.divineMode = MFUI.abilityMode = null; Sound.select(); },
    stop: () => { L.stop = !frozen(); L.until = 0; Sound.select(); }, play: () => { L.stop = false; L.until = 0; Sound.select(); }, pause: () => { L.stop = true; L.until = 0; Sound.select(); }, rewind: rewind, step: () => { L.stop = true; L.until = world.t + 1; },
    tab: (id) => { L.tab = id; L.asked = false; L.tool = null; Sound.select(); }, rank: (id) => { L.rank = +id; }, n: (id) => { L.n = +id; }, lv: (id) => { L.lv = +id; },
    unit: (id) => arm('unit', id), building: (id) => arm('building', id), relic: (id) => arm('relic', id), sway: (id) => arm('sway', id), harmony: () => arm('harmony', 'x'),
    power: (id) => { L.tool = null; const i = godAt(id); L.pow = id; if (powerDef(player(), i).mode === 'toggle' && !powerDef(player(), i).targeted) MFUI.divineMode = null; const was = world.workshop.last; tryDivineMode(i); if (MFUI.divineMode === null && world.workshop.last !== was) look(side()); },   // cast without aiming: it starts from the Sanctuary
    level: (id) => lab('level', { side: side(), i: godAt(L.pow), lv: +id }), free: (id, el) => lab('free', { on: el.checked }), ready: () => lab('ready'),
    people: (id) => { const [s, f] = id.split('|'); lab('people', { side: s, id: f }, () => { invalidateSanctuaires(); if (MFUI.selected && isTemple(MFUI.selected)) setSelection(MFUI, []); }); }, land: (id) => { const [s, f] = id.split('|'); lab('land', { side: s, id: f }); },
    keep: () => lab('keep', {}, () => toast(tr('Placement retenu'))), again: () => lab('again', {}, () => { setSelection(MFUI, []); invalidateSanctuaires(); }), count: () => lab('count', {}, () => toast(tr('Compteurs à zéro'))), wipe: (id) => { hush(world.units); lab('wipe', { what: id }, () => setSelection(MFUI, [])); },
    ask: () => { L.asked = true; }, reset: () => { L.asked = false; lab('reset'); }, undo: (id) => lab('undo', { id: id }), export: () => copyList(), send: () => TesterUI.write(listText()),
    param: (id, el) => { const like = Workshop.value(id), v = typeof like === 'boolean' ? el.checked : typeof like === 'number' ? numberIn(el, Workshop.origin(id)) : el.value; if (v !== undefined) lab('param', { path: id, v: v }); },
    close: () => { setSelection(MFUI, []); MFUI.abilityMode = null; }, scope: (id) => { L.scope = id; },
    stat: (id, el) => { const e = only(); if (!e) return; const like = Workshop.base(Workshop.kindOf(e), e.type ? e.defId : e.creatureId, e.rankNum, true)[id], v = typeof like === 'number' ? numberIn(el, null) : el.value; if (v !== undefined) lab('stat', { id: e.id, stat: id, v: v, scope: L.scope }); },
    hp: (id, el) => { const v = numberIn(el, null); if (v) lab('set', { ids: ids(), hp: v }); }, point: (id, el) => { const v = numberIn(el, 0); if (v != null) lab('set', { ids: ids(), statUp: { [id]: v } }); },
    setrank: (id) => again(lab, 'rank', { ids: ids(), rank: +id }), turnover: () => again(lab, 'side', { ids: ids() }), double: () => lab('double', { ids: ids() }, (r) => pick(r.ids)), heal: () => lab('heal', { ids: ids() }),
    still: () => { const l = chosen().filter((e) => !e.type); lab('set', { ids: ids(), still: !l.every((e) => e.still) }); }, eternal: () => lab('set', { ids: ids(), eternal: !chosen().every((e) => e.eternal) }), remove: () => remove(),
    turn: () => { for (const e of chosen()) if (e.type) { const now = e.facing != null ? e.facing : defaultFacing(e.defId, e.side, e.y); lab('turn', { ids: [e.id], facing: (now + Math.PI / 4) % (Math.PI * 2) }); redraw([e.id]); } },
    wear: (id) => lab('relic', { ids: ids(), ref: id }), skill: (id) => lab('skill', { ids: ids(), id: id }),
    now: () => { const e = only(); if (e) { forceRecruit(world, e); Sound.spawn(e.side); } }, work: () => lab('set', { ids: ids(), paused: !only().paused }), muster: (id) => lab('set', { ids: ids(), muster: +id }),
    temple: (id, el) => { const v = numberIn(el, null); if (v) lab('temple', { side: only().side, hp: v }); }, templeheal: () => lab('temple', { side: only().side, hp: 1e9 }), fragments: () => lab('temple', { side: only().side, fragments: true }),
    cap: (id) => { const e = only(), c = creatureCaps(e).find((q) => q.def && q.def.id === id); if (!c) return; MFUI.controlledSide = e.side; if (!c.ready) lab('heal', { ids: [e.id] }); if (c.def.cible === 'self') order({ k: 'ability', u: e.id, id: id, x: e.x, y: e.y }, (r) => { if (r.ok) Sound.cast(c.def.behavior); else refuse(tr(r.why)); }); else { L.tool = null; enterAbilityMode(e, id); } },
  };
  const again = (f, what, o) => f(what, o, (r) => pick(r.ids));
  /* The number typed ; an empty field gives back `none`. A comma counts as a point. undefined: not a number. */
  function numberIn(el, none) { const s = String(el.value).trim().replace(',', '.'); if (s === '') return el.validity && el.validity.badInput ? undefined : none; const v = +s; return isFinite(v) && v >= 0 ? v : undefined; }
  function hush(l) { redraw(l.map((e) => e.id)); }   // taken away, not killed: nobody plays their death
  function remove() { const l = ids(); if (!l.length) return; redraw(l); lab('remove', { ids: l }, () => setSelection(MFUI, [])); Sound.select(); }
  const listText = () => [tr('Réglages essayés')].concat(Workshop.changes().map((c) => `- ${titleOf(c)}, ${c.path ? wordOf(c.path) : STAT[c.k]()} : ${said(c.was)} → ${said(c.now)}${c.path ? '  [' + c.path + ']' : ''}`)).join('\n') + '\n\n' + JSON.stringify(Workshop.export());
  function copyList() {
    const text = listText(), done = () => toast(tr('Liste copiée')), by = () => { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (ok) done(); else refuse(tr('La copie a échoué')); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, by); else by();
  }

  /* The view slides to a Sanctuary, clear of the panels ; the player's own move stops it. */
  let fly = null;
  function look(s) { const x = s === 'left' ? wx(20) + 0.13 * visibleWorldW() : wx(MAP_W - 20) - 0.2 * visibleWorldW(); fly = { x: x, at: panX, end: performance.now() + 1500 }; }
  function slide() { if (!fly) return; if (!on() || Math.abs(panX - fly.at) > 1e-6 || performance.now() > fly.end) { fly = null; return; } panX += (fly.x - panX) * 0.12; clampPan(); fitCamera(); fly.at = panX; }

  /* --- The mouse on the arena --- */
  const free = () => on() && MFUI.mode === 'play' && MFUI.divineMode === null && MFUI.abilityMode === null;
  function grab() {   // a creature or a building under the pointer: a click selects it, sliding moves it, with its whole group
    if (!free() || L.tool) return false;
    const e = pickEntity(MFUI.nx, MFUI.ny), g = pickGround(MFUI.nx, MFUI.ny); if (!e || !g || isTemple(e) || e.dead) return false;
    const l = chosen().indexOf(e) >= 0 ? chosen().filter((u) => !isTemple(u)) : [e];
    L.drag = { e: e, x: MFUI.mx, y: MFUI.my, from: g, at: l.map((u) => ({ u: u, x: u.x, y: u.y })), moved: false, dbl: doubleTapNow3D(), d: null }; return true;
  }
  function drag() {
    const D = L.drag; if (!D) return; if (!D.moved && Math.hypot(MFUI.mx - D.x, MFUI.my - D.y) < 6) return;
    const g = pickGround(MFUI.nx, MFUI.ny); if (!g) return;
    if (!D.moved) { D.moved = true; if (chosen().indexOf(D.e) < 0) setSelection(MFUI, [D.e]); }
    D.d = { x: g.x - D.from.x, y: g.y - D.from.y }; hold();
  }
  function hold() { const D = L.drag; if (D && D.d) lab('move', { to: D.at.map((a) => ({ id: a.u.id, x: a.x + D.d.x, y: a.y + D.d.y })) }); }
  function drop() { const D = L.drag; L.drag = null; if (!D) return; if (!D.moved) { handlePrimaryTap(D.dbl); return; } redraw(D.at.filter((a) => a.u.type).map((a) => a.u.id)); }
  /* Creatures and buildings of both sides inside a rectangle of the screen. */
  const within = (r) => world.units.concat(world.buildings).filter((e) => { const p = !e.dead && project(e.x, e.y, 0); return p && p.vis && p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1; });
  /* What is about to be placed, under the pointer. True: nothing else has to be shown there. */
  function ghost() {
    if (!on()) return false; if (MFUI.placing) MFUI.placing = null; const T = L.tool, g = T && MFUI.mode === 'play' && !MFUI.overHud && pickGround(MFUI.nx, MFUI.ny);
    if (T && T.t === 'building' && g) { setGhost(T.ref); showGhost(g.x, g.y, true, side(), null); if (zonePlanes) for (const m of zonePlanes) m.visible = false; } else hideGhost();
    placementCursor(); return true;
  }
  function marks(c) {
    if (!on() || !L.tool || MFUI.overHud || MFUI.mode !== 'play' || MFUI.mx < 0) return; const g = pickGround(MFUI.nx, MFUI.ny); if (!g || L.tool.t === 'building') return;
    const R = L.tool.t === 'unit' ? 8 : L.tool.t === 'harmony' ? CFG.harmony.radius : 6; c.save(); c.strokeStyle = side() === 'left' ? '#5FB0F2' : '#F2784B'; c.lineWidth = 2.5; c.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, p = project(g.x + Math.cos(a) * R, g.y + Math.sin(a) * R * MAP.sx / MAP.sz, 0); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); } c.stroke(); c.restore();
  }

  /* A part made again keeps its place and what was unfolded. */
  const place0 = {}, unfolded = new Set();
  function placed(box) {
    const body = box.querySelector('.mfw-body') || box, id = body.dataset.tab || 'sheet'; body.scrollTop = place0[id] || 0; body.onscroll = () => { place0[id] = body.scrollTop; };
    box.querySelectorAll('details').forEach((d) => { const k = id + d.firstElementChild.textContent; if (unfolded.has(k)) d.open = true; else if (unfolded.has('-' + k)) d.open = false; d.ontoggle = () => { unfolded.delete(d.open ? '-' + k : k); unfolded.add(d.open ? k : '-' + k); }; });
  }
  panel.placed = placed; sheet.placed = placed;
  function listen(root) {
    const go = (e, kinds) => { const el = e.target.closest('[data-lab]'); if (!el || el.disabled || kinds.indexOf(el.tagName) < 0) return; const f = DO[el.dataset.lab]; if (f) { f(el.dataset.id, el); if (el.tagName === 'SELECT' || el.type === 'checkbox') el.blur(); } };
    root.addEventListener('click', (e) => go(e, ['BUTTON']));
    root.addEventListener('change', (e) => go(e, ['INPUT', 'SELECT']));
    root.addEventListener('focusin', (e) => { if (e.target.tagName === 'INPUT' && e.target.type === 'number') e.target.select(); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.closest('.mfw')) { e.target.blur(); e.stopPropagation(); } });
  }
  let put = () => {};
  return {
    on: on, allowed: () => MFAccount.tests(),   // the account of a tester or of an administrator, everywhere: no exception for a local server (docs/06 §1quater)
    panel: panel, sheet: sheet, time: time, game: game, frozen: frozen, redraw: redraw,
    init: (root, write) => { put = write; listen(root); },
    open: () => { L.tool = null; L.drag = null; L.stop = true; L.until = 0; L.asked = false; L.game = ''; requestModels(FACTION_MENU_IDS); },
    grab: grab, busy: () => !!L.drag, move: drag, up: drop, hold: () => { hold(); slide(); }, within: within, ghost: ghost, marks: marks, armed: () => on() && !!L.tool,
    keepsAim: () => on() && MFUI.divineMode !== null && !secondStep(world, player(), MFUI.divineMode) && !player().toggles[MFUI.divineMode] && player().free,   // the same power again, click after click
    tap: () => { if (!on() || !L.tool || MFUI.mode !== 'play') return false; place(); return true; },
    cancel: () => { if (!on()) return false; if (L.drag) { const D = L.drag; L.drag = null; lab('move', { to: D.at.map((a) => ({ id: a.u.id, x: a.x, y: a.y })) }); return true; } if (L.tool) { L.tool = null; return true; } if (L.game) { L.game = ''; return true; } return false; },
    hint: () => { const T = L.tool; if (!on() || !T) return ''; const end = '  ·  ' + tr('clic droit / Échap = annuler'); return (T.t === 'relic' || T.t === 'sway' ? tr('Cliquez sur une demeure ou une créature') : T.t === 'harmony' ? tr('Clic = briser le fragment ici') : tr('Clic = placer')) + end; },
    /* Keys of the mode. True: the game has nothing more to do with this one. */
    key: (e) => {
      if (!on() || MFUI.mode !== 'play') return false; const c = e.code;
      if (c === 'Space') { if (!e.repeat && !HUD3D.focused()) DO.stop(); return !HUD3D.focused(); }
      if (c === 'Delete' || c === 'Backspace') { remove(); return true; }
      if (c === Keybinds.get('sandboxSide')) { DO.side(opposite(side())); return true; }
      return !/^(Arrow|Escape|Tab|Enter)/.test(c) && !e.ctrlKey && !e.metaKey && c !== Keybinds.get('mute') && c !== Keybinds.get('levelView');   // no key builds, casts nor raises a rank here
    },
    words: { of: wordOf, WORDS: WORDS, HIDDEN: HIDDEN, BLOCKS: BLOCKS, ABILITY: ABILITY, numbers: numbers, gifts: gifts, rules: RULES },
  };
})();
