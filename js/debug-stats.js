/* =====================================================================
 * debug-stats.js — Éditeur d'ÉQUILIBRAGE live des créatures (mode debug).
 *
 * Panneau Tweakpane (vendorisé : js/vendor/tweakpane.min.js) qui édite À CHAUD les chiffres de
 * CREATURES (base / rankBase) et les multiplicateurs globaux (RANK_MULT /
 * CFG.statUpgrade), via le module Balance de js/data.js. Chaque modification :
 *   1) mute la structure de données vivante (→ tout futur spawn applique la nouvelle valeur),
 *   2) ré-applique aux unités DÉJÀ sur le terrain (recomputeLiveUnits de js/sim.js),
 *   3) persiste le diff en localStorage (session de travail).
 *
 * Export → télécharge le DIFF (data/balance.json) committable ; Import → recharge un diff ;
 * Reset → revient aux défauts source + baseline committée. Cf. docs/03 (format) et CLAUDE.md.
 *
 * Visibilité pilotée par le réglage `debugStats` (Options). Hors-ligne : aucune dépendance réseau.
 * ===================================================================== */
(function () {
  'use strict';
  const T = (typeof tr === 'function') ? tr : function (s) { return s; };

  // Pas d'incrément par stat (glisser/clavier) ; AUCUN min/max → champ numérique LIBRE, sans plafond
  // (un éditeur d'équilibrage ne doit pas brider les valeurs ; ex. portée jusqu'à 100000+).
  const RANGES = {
    hp:       { step: 1 },
    dmg:      { step: 1 },
    range:    { step: 1 },
    speed:    { step: 1 },
    atkSpeed: { step: 0.01 },
    vision:   { step: 1 },
  };
  const STAT_LABEL = { hp: 'PV', dmg: 'Dégâts', range: 'Portée', speed: 'Vitesse', atkSpeed: 'Cadence', vision: 'Vision' };
  const RANK_LABEL = { mortel: 'Mortel', mythique: 'Mythique', legendaire: 'Légendaire' };
  const RANKS = ['mortel', 'mythique', 'legendaire'];   // paliers de contenu
  // Paramètres de la demeure (BUILDING_DEFS[cid]) : production (intervalle de spawn, s), coût, revenu.
  // Pas d'incrément seulement → champs libres sans plafond (cf. RANGES).
  const BUILD_RANGES = { interval: { step: 0.1 }, cost: { step: 5 }, income: { step: 1 } };
  const BUILD_LABEL = { interval: 'Production (s)', cost: 'Coût', income: 'Revenu' };

  let pane = null;     // instance Tweakpane
  let wrap = null;     // conteneur DOM
  let fileInput = null;
  let setCollapsed = null;   // (c:bool) → réduit/agrandit ; défini dans buildPane (a besoin de `pane` + du bouton)
  let statusEl = null;       // ligne de statut sous les boutons (retour du bouton « Pérenniser »)
  let _fileHandle = null;    // handle File System Access mémorisé pour la session (repli sans serveur)

  function available() {
    return typeof Tweakpane !== 'undefined' && Tweakpane && Tweakpane.Pane && typeof Balance !== 'undefined';
  }

  // Ré-applique les chiffres édités au monde courant : unités vivantes + demeures construites.
  function reapplyLive() {
    try {
      const w = (typeof window.MF_getWorld === 'function') ? window.MF_getWorld() : null;
      if (!w) return;
      if (typeof recomputeLiveUnits === 'function') recomputeLiveUnits(w);
      if (typeof recomputeLiveBuildings === 'function') recomputeLiveBuildings(w);
    } catch (e) {}
  }

  // Une édition : ré-applique au monde vivant + persiste le diff de session.
  function onEdit() {
    reapplyLive();
    Balance.saveLocal();
  }

  // Registre des proxys « stats FINALES par rang » (un objet d'affichage par (créature, rang)) — voir buildPane.
  let effList = [];
  // Registre des proxys « types de combat par rang » (attack/armor), resynchronisés comme effList.
  let typeList = [];
  // Registre des proxys « économie de demeure par rang » (interval/cost/income), resynchronisés comme effList.
  let buildList = [];

  // Stats FINALES d'un (créature, rang) telles que vues en jeu (computeStats, hors statUp de demeure).
  function finalStats(cid, rank) {
    const s = computeStats(cid, rank);
    return { hp: s.hp, dmg: s.dmg, range: s.range, speed: s.speed, atkSpeed: s.atkSpeed, vision: s.vision };
  }

  // Réécrit UNE stat finale éditée dans rankBase[rang] → chaque rang devient INDÉPENDANT (custom par créature).
  // hp/dmg : on retire le multiplicateur rang×niveau (computeStats le réappliquera) ; les autres ne sont pas multipliées.
  function writeBackStat(cid, rank, k, finalVal) {
    const c = CREATURES[cid];
    if (!c.rankBase) c.rankBase = {};
    if (!c.rankBase[rank]) c.rankBase[rank] = {};
    if (k === 'hp' || k === 'dmg') {
      const m = RANK_MULT[rankNum(rank)];
      c.rankBase[rank][k] = m ? finalVal / m : finalVal;
    } else {
      c.rankBase[rank][k] = finalVal;
    }
  }

  // Écrit le type de combat (attack/armor) édité d'un rang dans rankBase[rang] → ce rang surcharge la lignée
  // (computeStats lit eb.attack/armor). Les autres rangs gardent leur propre valeur (ou la valeur de lignée).
  function writeBackType(cid, rank, key, val) {
    const c = CREATURES[cid];
    if (!c.rankBase) c.rankBase = {};
    if (!c.rankBase[rank]) c.rankBase[rank] = {};
    c.rankBase[rank][key] = val;
  }

  // Écrit un paramètre d'économie de demeure (interval/cost/income) édité pour UN rang. Le Mortel écrit la base
  // de BUILDING_DEFS[cid] ; Mythique/Légendaire écrivent rankBuild[rang] (override appliqué par demeureParams).
  function writeBackBuild(cid, rank, key, val) {
    const bd = BUILDING_DEFS[cid]; if (!bd) return;
    if (rank === 'mortel') { bd[key] = val; return; }
    if (!bd.rankBuild) bd.rankBuild = {};
    if (!bd.rankBuild[rank]) bd.rankBuild[rank] = {};
    bd.rankBuild[rank][key] = val;
  }

  // Resynchronise les proxys depuis les données (après niveau caché / multiplicateur global / import / reset)
  // puis rafraîchit l'affichage. pane.refresh() ne ré-émet PAS d'événement 'change' → pas de boucle.
  function refreshAllEff() {
    for (const e of effList) {
      const fs = finalStats(e.cid, e.rank);
      e.eff.hp = fs.hp; e.eff.dmg = fs.dmg; e.eff.range = fs.range;
      e.eff.speed = fs.speed; e.eff.atkSpeed = fs.atkSpeed; e.eff.vision = fs.vision;
    }
    for (const t of typeList) {
      const cs = computeStats(t.cid, t.rank);
      t.tp.attack = cs.attack; t.tp.armor = cs.armor;
    }
    for (const b of buildList) {
      const ep = (typeof demeureParams === 'function') ? demeureParams(b.cid, b.rank) : null;
      if (ep) { b.bp.interval = ep.interval; b.bp.cost = ep.cost; b.bp.income = ep.income; }
    }
    if (pane) pane.refresh();
  }

  // --- Déplacement du panneau (Tweakpane n'a pas de drag intégré) : poignée collante + position mémorisée. ---
  const POS_KEY = 'mythfight_balance_pos';
  const COLLAPSE_KEY = 'mythfight_balance_collapsed';
  const SIZE_KEY = 'mythfight_balance_size';
  const MIN_W = 220, MIN_H = 140;          // dimensions minimales du panneau
  let relayoutGrips = null;                // (re)positionne les poignées sur les bords ; défini dans makeResizable
  let setGripsShown = null;                // affiche/masque les poignées (masquées quand le panneau est réduit)
  function savePos() {
    if (!wrap) return;
    try { localStorage.setItem(POS_KEY, JSON.stringify({ left: wrap.style.left, top: wrap.style.top })); } catch (e) {}
  }
  function applySavedPos() {
    let p = null;
    try { const raw = localStorage.getItem(POS_KEY); if (raw) p = JSON.parse(raw); } catch (e) {}
    if (p && p.left && p.top) {
      wrap.style.left = p.left; wrap.style.top = p.top; wrap.style.right = 'auto'; wrap.style.bottom = 'auto';
    }
  }
  function makeDraggable(el, handle) {
    let sx = 0, sy = 0, ox = 0, oy = 0, dragging = false;
    handle.addEventListener('pointerdown', function (e) {
      dragging = true;
      const r = el.getBoundingClientRect();
      // bascule d'un ancrage à droite vers un positionnement absolu left/top
      el.style.left = r.left + 'px'; el.style.top = r.top + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto';
      sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
      try { handle.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });
    handle.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      const hh = handle.offsetHeight || 20;
      let nx = ox + (e.clientX - sx), ny = oy + (e.clientY - sy);
      nx = Math.max(0, Math.min(window.innerWidth - 40, nx));    // garde la poignée attrapable
      ny = Math.max(0, Math.min(window.innerHeight - hh, ny));
      el.style.left = nx + 'px'; el.style.top = ny + 'px';
      if (relayoutGrips) relayoutGrips();   // les poignées de redimensionnement suivent le panneau
    });
    function end(e) {
      if (!dragging) return; dragging = false;
      try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
      savePos();
      if (relayoutGrips) relayoutGrips();
    }
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  // --- Redimensionnement du panneau (Tweakpane n'a pas de resize intégré) : 4 bords + 4 coins, taille mémorisée. ---
  function saveSize() {
    if (!wrap) return;
    try { localStorage.setItem(SIZE_KEY, JSON.stringify({ w: wrap.style.width, h: wrap.style.height })); } catch (e) {}
  }
  function applySavedSize() {
    let s = null;
    try { const raw = localStorage.getItem(SIZE_KEY); if (raw) s = JSON.parse(raw); } catch (e) {}
    if (s && s.w) wrap.style.width = s.w;
    if (s && s.h) { wrap.style.height = s.h; wrap.style.maxHeight = 'none'; }   // taille libre (au-delà du 94vh par défaut)
  }
  // Poignées de redimensionnement posées sur les bords/coins du panneau. Position:fixed, re-calées sur le
  // rectangle du panneau (drag, resize, collapse, resize fenêtre) — pas perturbées par le scroll interne.
  function makeResizable(el) {
    const EDGE = 7, CORNER = 16;
    const DEFS = [
      { dir: 'n', cursor: 'ns-resize' }, { dir: 's', cursor: 'ns-resize' },
      { dir: 'e', cursor: 'ew-resize' }, { dir: 'w', cursor: 'ew-resize' },
      { dir: 'ne', cursor: 'nesw-resize' }, { dir: 'sw', cursor: 'nesw-resize' },
      { dir: 'nw', cursor: 'nwse-resize' }, { dir: 'se', cursor: 'nwse-resize' },
    ];
    const grips = [];
    function layout() {
      if (!el) return;
      const r = el.getBoundingClientRect();
      for (const g of grips) {
        const dir = g._dir; let left, top, w, h;
        const IN = 2;                         // chevauchement intérieur (le reste déborde à l'extérieur du panneau)
        if (dir.length === 2) {               // coin (centré sur le coin)
          w = h = CORNER;
          left = (dir.indexOf('w') >= 0 ? r.left : r.right) - CORNER / 2;
          top  = (dir.indexOf('n') >= 0 ? r.top  : r.bottom) - CORNER / 2;
        } else if (dir === 'n' || dir === 's') {
          left = r.left; w = r.width; h = EDGE;
          top = (dir === 'n' ? r.top - (EDGE - IN) : r.bottom - IN);
        } else {                              // e / w — biaisé vers l'extérieur (ne couvre pas la scrollbar de droite)
          top = r.top; h = r.height; w = EDGE;
          left = (dir === 'w' ? r.left - (EDGE - IN) : r.right - IN);
        }
        g.style.left = left + 'px'; g.style.top = top + 'px';
        g.style.width = w + 'px'; g.style.height = h + 'px';
      }
    }
    function setShown(v) { for (const g of grips) g.style.display = v ? '' : 'none'; }
    function wire(g, dir) {
      let sx = 0, sy = 0, sw = 0, sh = 0, sl = 0, st = 0, active = false;
      g.addEventListener('pointerdown', function (e) {
        const r = el.getBoundingClientRect();
        // ancre en left/top absolu (comme le drag) pour pouvoir tirer les bords Nord/Ouest
        el.style.left = r.left + 'px'; el.style.top = r.top + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto';
        el.style.maxHeight = 'none';
        sx = e.clientX; sy = e.clientY; sw = r.width; sh = r.height; sl = r.left; st = r.top;
        active = true;
        try { g.setPointerCapture(e.pointerId); } catch (_) {}
        e.preventDefault(); e.stopPropagation();
      });
      g.addEventListener('pointermove', function (e) {
        if (!active) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        let w = sw, h = sh, l = sl, t = st;
        if (dir.indexOf('e') >= 0) w = sw + dx;
        if (dir.indexOf('s') >= 0) h = sh + dy;
        if (dir.indexOf('w') >= 0) { w = sw - dx; l = sl + dx; }
        if (dir.indexOf('n') >= 0) { h = sh - dy; t = st + dy; }
        if (w < MIN_W) { if (dir.indexOf('w') >= 0) l = sl + sw - MIN_W; w = MIN_W; }   // bord Ouest : garde le bord Est fixe
        if (h < MIN_H) { if (dir.indexOf('n') >= 0) t = st + sh - MIN_H; h = MIN_H; }   // bord Nord : garde le bord Sud fixe
        l = Math.max(0, Math.min(window.innerWidth - 40, l));
        t = Math.max(0, Math.min(window.innerHeight - 24, t));
        el.style.width = w + 'px'; el.style.height = h + 'px';
        el.style.left = l + 'px'; el.style.top = t + 'px';
        layout();
        e.preventDefault();
      });
      function end(e) {
        if (!active) return; active = false;
        try { g.releasePointerCapture(e.pointerId); } catch (_) {}
        savePos(); saveSize();
      }
      g.addEventListener('pointerup', end);
      g.addEventListener('pointercancel', end);
    }
    for (const d of DEFS) {
      const g = document.createElement('div');
      g._dir = d.dir;
      g.style.cssText = 'position:fixed;z-index:100000;touch-action:none;cursor:' + d.cursor + ';';
      document.body.appendChild(g);
      grips.push(g);
      wire(g, d.dir);
    }
    relayoutGrips = layout;
    setGripsShown = setShown;
    layout();
    window.addEventListener('resize', layout);
  }

  function buildPane() {
    wrap = document.createElement('div');
    wrap.id = 'mf-balance-panel';
    wrap.style.cssText = 'position:fixed;top:84px;right:8px;width:304px;max-height:86vh;overflow-y:auto;z-index:99999;font-size:11px;';
    document.body.appendChild(wrap);

    // Poignée de déplacement (collante en haut → reste visible même quand le panneau défile) + bouton Réduire.
    const handle = document.createElement('div');
    handle.style.cssText = 'position:sticky;top:0;z-index:2;cursor:move;user-select:none;background:#1a2238;color:#aab6d6;' +
      'display:flex;align-items:center;justify-content:space-between;padding:3px 4px 3px 8px;border:1px solid #56688f;border-bottom:none;letter-spacing:0.5px;touch-action:none;';
    const grip = document.createElement('span');
    grip.textContent = '⠿';   // poignée de déplacement (sans libellé)
    grip.style.flex = '1';
    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.title = T('Réduire / agrandir');
    minBtn.style.cssText = 'cursor:pointer;background:#28324f;color:#cdd6ee;border:1px solid #56688f;border-radius:3px;' +
      'width:22px;height:16px;line-height:1;font-size:13px;padding:0;margin-left:6px;flex:0 0 auto;';
    minBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // ne déclenche pas un drag
    // bascule selon l'état courant : visible → réduire ; déjà réduit → agrandir
    minBtn.addEventListener('click', function (e) { e.stopPropagation(); setCollapsed(!(pane && pane.element && pane.element.style.display === 'none')); });
    handle.appendChild(grip); handle.appendChild(minBtn);
    wrap.appendChild(handle);
    makeDraggable(wrap, handle);
    applySavedPos();
    applySavedSize();
    makeResizable(wrap);

    pane = new Tweakpane.Pane({ container: wrap, title: T('⚖️ Équilibrage (debug)') });
    pane.on('change', onEdit);
    if (pane.element) pane.element.style.width = '100%';   // le contenu suit la largeur (redimensionnable) du panneau

    // Réduit/agrandit le panneau : masque TOUT l'élément Tweakpane (titre + toutes les sections, présentes
    // et futures) ; seule la poignée reste visible et déplaçable.
    setCollapsed = function (c) {
      if (pane && pane.element) pane.element.style.display = c ? 'none' : '';
      minBtn.textContent = c ? '+' : '–';
      // réduit : la boîte revient à la hauteur de la seule poignée (sinon grand cadre vide) ; agrandi : restaure la taille.
      if (c) { wrap.style.height = ''; wrap.style.maxHeight = ''; } else { applySavedSize(); }
      if (setGripsShown) setGripsShown(!c);            // pas de redimensionnement quand c'est réduit
      if (relayoutGrips) relayoutGrips();
      try { localStorage.setItem(COLLAPSE_KEY, c ? '1' : '0'); } catch (e) {}
    };
    let startCollapsed = false;
    try { startCollapsed = localStorage.getItem(COLLAPSE_KEY) === '1'; } catch (e) {}
    setCollapsed(startCollapsed);   // restaure l'état réduit mémorisé

    effList = [];   // (re)construit la liste des proxys de stats finales
    typeList = [];  // idem pour les types de combat par rang
    buildList = []; // idem pour l'économie de demeure par rang

    // --- Multiplicateurs globaux (scalers avancés ; modifier rang/niveau rescale toutes les stats finales) ---
    const g = pane.addFolder({ title: T('Globaux'), expanded: false });
    const rm = g.addFolder({ title: T('Multiplicateur de rang'), expanded: false });
    for (let r = 2; r <= RANK_MAX; r++) rm.addBinding(RANK_MULT, String(r), { label: T('Rang') + ' ' + r, step: 0.05 }).on('change', refreshAllEff);
    const su = g.addFolder({ title: T('Améliorations de demeure'), expanded: false });
    su.addBinding(CFG.statUpgrade, 'baseCost', { label: T('coût base'), step: 5 });
    su.addBinding(CFG.statUpgrade, 'growth', { label: T('croissance'), step: 0.05 });
    su.addBinding(CFG.statUpgrade, 'step', { label: T('pas (+%/niv)'), step: 0.005 });

    // --- Créatures, regroupées par faction ---
    const byFaction = {};
    for (const cid in CREATURES) {
      const fid = CREATURES[cid].faction;
      (byFaction[fid] = byFaction[fid] || []).push(cid);
    }
    const fids = (typeof FACTION_IDS !== 'undefined') ? FACTION_IDS : Object.keys(byFaction);
    for (const fid of fids) {
      const cids = byFaction[fid]; if (!cids) continue;
      const fname = (FACTIONS[fid] && FACTIONS[fid].nom) || fid;
      const ff = pane.addFolder({ title: fname, expanded: false });
      for (const cid of cids) {
        const c = CREATURES[cid];
        // VOLET LIGNÉE : nom de la lignée (≠ noms par rang). On le déroule pour accéder aux 3 rangs.
        const lineageName = c.lignee || (c.nom && c.nom.mortel) || cid;
        const lf = ff.addFolder({ title: lineageName, expanded: false });

        // Demeure (bâtiment de recrutement) : économie PAR RANG — la demeure évolue (Mortel→Mythique→Légendaire)
        // et chaque rang a sa production (interval), son coût (construction au Mortel / évolution aux rangs sup.)
        // et son revenu. On édite la valeur EFFECTIVE du rang (demeureParams) ; l'écriture va dans la base (Mortel)
        // ou rankBuild[rang] (Mythique/Légendaire). Repli sur l'ancien volet plat si demeureParams indisponible.
        const bd = (typeof BUILDING_DEFS !== 'undefined') ? BUILDING_DEFS[cid] : null;
        if (bd && typeof demeureParams === 'function') {
          const df = lf.addFolder({ title: T('Demeure (production)'), expanded: false });
          for (let bi = 0; bi < RANKS.length; bi++) {
            const br = RANKS[bi];
            const brf = df.addFolder({ title: RANK_LABEL[br], expanded: false });
            const ep = demeureParams(cid, br) || {};
            const bp = { interval: ep.interval, cost: ep.cost, income: ep.income };
            buildList.push({ cid: cid, rank: br, bp: bp });
            for (const bk of ['interval', 'cost', 'income']) {
              if (typeof bp[bk] !== 'number') continue;
              brf.addBinding(bp, bk, Object.assign({ label: T(BUILD_LABEL[bk] || bk) }, BUILD_RANGES[bk] || {}))
                .on('change', (function (key) { return function () { writeBackBuild(cid, br, key, bp[key]); }; })(bk));
            }
          }
        } else if (bd) {
          const df = lf.addFolder({ title: T('Demeure (production)'), expanded: false });
          for (const bk of ['interval', 'cost', 'income']) {
            if (typeof bd[bk] !== 'number') continue;
            df.addBinding(bd, bk, Object.assign({ label: T(BUILD_LABEL[bk] || bk) }, BUILD_RANGES[bk] || {}));
          }
        }

        // Les 3 RANGS : chacun a ses PROPRES stats finales, éditables et INDÉPENDANTES (custom par créature/rang).
        // L'édition est réécrite dans rankBase[rang] (writeBackStat) → aucune stat n'est partagée entre rangs.
        for (let i = 0; i < RANKS.length; i++) {
          const r = RANKS[i];
          const cname = (c.nom && creatureName(cid, r)) || r;
          const rf = lf.addFolder({ title: RANK_LABEL[r] + ' · ' + cname, expanded: false });
          const eff = finalStats(cid, r);
          effList.push({ cid: cid, rank: r, eff: eff });
          for (const k of Balance.STAT_KEYS) {
            if (typeof eff[k] !== 'number') continue;
            rf.addBinding(eff, k, Object.assign({ label: STAT_LABEL[k] || k }, RANGES[k] || {}))
              .on('change', (function (key) { return function () { writeBackStat(cid, r, key, eff[key]); }; })(k));
          }
          // Types de combat PAR RANG (table 5×5 attaque×armure, TYPE_MULT/docs/01). Valeur EFFECTIVE du rang
          // (override rankBase[rang] sinon valeur de lignée) ; l'édition écrit dans rankBase[rang] (writeBackType).
          const cs = computeStats(cid, r);
          const tp = { attack: cs.attack, armor: cs.armor };
          typeList.push({ cid: cid, rank: r, tp: tp });
          if (typeof ATK_LABELS !== 'undefined' && typeof cs.attack === 'string') {
            const atkOpts = {}; for (const k in ATK_LABELS) atkOpts[ATK_LABELS[k]] = k;
            rf.addBinding(tp, 'attack', { label: T('Type d\'attaque'), options: atkOpts })
              .on('change', function () { writeBackType(cid, r, 'attack', tp.attack); });
          }
          if (typeof ARM_LABELS !== 'undefined' && typeof cs.armor === 'string') {
            const armOpts = {}; for (const k in ARM_LABELS) armOpts[ARM_LABELS[k]] = k;
            rf.addBinding(tp, 'armor', { label: T('Type d\'armure'), options: armOpts })
              .on('change', function () { writeBackType(cid, r, 'armor', tp.armor); });
          }
        }
      }
    }

    // --- Actions ---
    const act = pane.addFolder({ title: T('Fichier'), expanded: true });
    act.addButton({ title: '💾 ' + T('Pérenniser (data/balance.json)') }).on('click', persistBalance);
    act.addButton({ title: '🔗 ' + T('Merger dans la référence (js/data.js)') }).on('click', mergeIntoReference);
    act.addButton({ title: T('Exporter (balance.json)') }).on('click', exportFile);
    act.addButton({ title: T('Copier le diff') }).on('click', copyDiff);
    act.addButton({ title: T('Importer…') }).on('click', importFile);
    act.addButton({ title: T('Réinitialiser') }).on('click', resetAll);

    // ligne de statut (retour du bouton « Pérenniser »)
    statusEl = document.createElement('div');
    statusEl.style.cssText = 'padding:3px 8px;font-size:10px;color:#9aa6c4;background:#11182b;border:1px solid #56688f;border-top:none;min-height:16px;';
    wrap.appendChild(statusEl);

    // input fichier caché pour l'import
    fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = '.json,application/json'; fileInput.style.display = 'none';
    fileInput.addEventListener('change', onFilePicked);
    document.body.appendChild(fileInput);

    // Le contenu est construit : recale les poignées sur la taille réelle du panneau.
    if (relayoutGrips) relayoutGrips();
  }

  // Poignées visibles seulement si le panneau est affiché ET non réduit.
  function gripsForState() {
    const visible = wrap && wrap.style.display !== 'none';
    const collapsed = pane && pane.element && pane.element.style.display === 'none';
    if (setGripsShown) setGripsShown(visible && !collapsed);
    if (visible && relayoutGrips) relayoutGrips();
  }

  function feedback(msg, ok) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.style.color = ok === false ? '#ff9a8a' : (ok === true ? '#7dff9b' : '#ffd24a');
  }

  // Pérennise le diff : (1) POST au serveur de dev → écrit data/balance.json ; (2) repli File System
  // Access API (Chrome/Edge) → réécrit un fichier choisi ; (3) repli téléchargement.
  function persistBalance() {
    const data = JSON.stringify(Balance.diff(), null, 2);
    Balance.saveLocal();
    feedback(T('Enregistrement…'), null);
    // 1) serveur de dev (tools/dev-server.js)
    fetch('/api/balance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: data })
      .then(function (r) { return r && r.ok ? r.json().catch(function () { return { ok: true }; }) : Promise.reject(r); })
      .then(function () { feedback('✓ ' + T('Écrit dans data/balance.json (serveur)'), true); })
      .catch(function () { persistViaFilePicker(data); });
  }

  // Bake les valeurs équilibrées DANS js/data.js (référence) via le serveur de dev, puis recharge.
  // Le serveur auto-vérifie et remet data/balance.json à neutre. Nécessite `npm run dev`.
  function mergeIntoReference() {
    if (typeof window.confirm === 'function' &&
        !window.confirm(T('Baker les valeurs équilibrées dans js/data.js (réécrit le source) et remettre data/balance.json à neutre ? La page se rechargera.'))) return;
    feedback(T('Bake en cours…'), null);
    fetch('/api/bake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Balance.capture()) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }, function () { return { ok: false, status: r.status, j: null }; }); })
      .then(function (res) {
        if (res.ok && res.j && res.j.ok) {
          Balance.clearLocal();   // l'override de session est désormais dans js/data.js
          feedback('✓ ' + T('Baké dans js/data.js — rechargement…'), true);
          setTimeout(function () { location.reload(); }, 800);
        } else {
          var err = (res.j && (res.j.error || (res.j.mismatches && res.j.mismatches[0]))) || ('HTTP ' + res.status);
          feedback('✗ ' + T('Échec du bake') + ' : ' + err, false);
        }
      })
      .catch(function () { feedback('✗ ' + T('Serveur de dev requis (npm run dev) pour merger'), false); });
  }

  function persistViaFilePicker(data) {
    if (typeof window.showSaveFilePicker !== 'function') {   // pas de FS Access → téléchargement
      exportFile();
      feedback(T('Serveur absent → téléchargé (à placer dans data/)'), null);
      return;
    }
    getBalanceFileHandle()
      .then(function (h) { return h.createWritable(); })
      .then(function (w) { return w.write(data).then(function () { return w.close(); }); })
      .then(function () { feedback('✓ ' + T('Écrit dans le fichier choisi'), true); })
      .catch(function (e) {
        if (e && e.name === 'AbortError') { feedback(T('Annulé'), false); return; }
        exportFile();
        feedback(T('Échec écriture → téléchargé'), null);
      });
  }

  // Réutilise le handle de la session (re-vérifie la permission) ou ouvre le sélecteur de fichier.
  function getBalanceFileHandle() {
    var opt = { mode: 'readwrite' };
    if (_fileHandle && _fileHandle.queryPermission) {
      return _fileHandle.queryPermission(opt).then(function (p) {
        if (p === 'granted') return _fileHandle;
        return _fileHandle.requestPermission(opt).then(function (p2) {
          if (p2 === 'granted') return _fileHandle;
          return pickBalanceFile();
        });
      });
    }
    return pickBalanceFile();
  }
  function pickBalanceFile() {
    return window.showSaveFilePicker({
      suggestedName: 'balance.json',
      types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }],
    }).then(function (h) { _fileHandle = h; return h; });
  }

  function exportFile() {
    const data = JSON.stringify(Balance.diff(), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'balance.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function copyDiff() {
    const data = JSON.stringify(Balance.diff(), null, 2);
    try { if (navigator.clipboard) navigator.clipboard.writeText(data); } catch (e) {}
  }

  function importFile() { if (fileInput) fileInput.click(); }

  function onFilePicked(ev) {
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const ov = JSON.parse(reader.result);
        Balance.apply(ov);
        Balance.saveLocal();
        refreshAllEff();   // recalcule les stats finales affichées + re-synchronise tous les inputs (sans ré-émettre 'change')
        onEdit();
      } catch (e) { try { alert(T('Fichier balance.json invalide')); } catch (_) {} }
    };
    reader.readAsText(f);
    ev.target.value = '';   // permet de ré-importer le même fichier
  }

  function resetAll() {
    Balance.reset();
    refreshAllEff();   // recalcule les stats finales affichées depuis les défauts restaurés
    reapplyLive();
  }

  function show() { if (wrap) { wrap.style.display = ''; gripsForState(); } }
  function hide() { if (wrap) { wrap.style.display = 'none'; if (setGripsShown) setGripsShown(false); } }

  let _shown = false, _warned = false;
  const API = {
    // Affiche/masque le panneau. IDEMPOTENT → sûr à appeler chaque frame depuis la boucle de rendu
    // (les renderers le pilotent sur l'état « partie en Bac à sable »). Construit le panneau à la 1re demande.
    setEnabled: function (on) {
      on = !!on;
      if (on === _shown) return;            // pas de churn DOM si l'état ne change pas
      if (on) {
        if (!available()) {                 // Tweakpane pas encore chargé : on réessaiera au prochain appel
          if (!_warned) { _warned = true; try { console.warn('[debug-stats] Tweakpane/Balance indisponible'); } catch (e) {} }
          return;                           // _shown reste false → nouvelle tentative au frame suivant
        }
        if (!pane) buildPane(); else show();
      } else {
        hide();
      }
      _shown = on;
    },
    toggle: function () { API.setEnabled(!_shown); },
    isBuilt: function () { return !!pane; },
    isShown: function () { return _shown; },
  };
  window.MFDebugStats = API;
})();
