/* =====================================================================
 * Myths Fight — render.js
 * Rendu pixel art procédural : décor, sprites, particules, FX.
 * Tout est dessiné dans le backbuffer 480×270 puis scalé en entier.
 * ===================================================================== */

/* dt de RENDU (≠ dt de simulation) : sert au lissage de la barre de vie (hpShownRatio).
 * Recalculé une fois par frame dans drawWorld et lu par drawUnit/drawBuilding/drawSanctuaire. */
let _rndLast = (typeof performance !== 'undefined') ? performance.now() : 0;
let _rndDt = 0;

/* --- Helpers de dessin --- */
function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0)); }
function txt(g, s, x, y, c, align, size) {
  size = size || 8; align = align || 'left';
  g.font = 'bold ' + size + 'px monospace'; g.textAlign = align; g.textBaseline = 'top';
  g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillText(s, (x | 0) + 1, (y | 0) + 1);
  g.fillStyle = c; g.fillText(s, x | 0, y | 0);
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* --- État des effets visuels (particules, textes flottants, éclairs, shake) --- */
const FX = { parts: [], floaters: [], bolts: [], rings: [], shake: 0, _seed: 1234 };
const fxr = makeRNG(7);
const _venMem2D = {};   // id → dernier dotAcc de venin (détection du tick de DoT, docs/14 §7)

function addShake(a) { FX.shake = Math.min(6, FX.shake + a); }
function fxBurst(x, y, color, n, spread) {
  n = n || 8; spread = spread || 40;
  for (let i = 0; i < n; i++) {
    const a = fxr() * Math.PI * 2, sp = rr(fxr, spread * 0.2, spread);
    FX.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 8, life: rr(fxr, 0.3, 0.7), max: 0.7, c: color, s: ri(fxr, 1, 2) });
  }
}
function fxHit(x, y, color) {
  for (let i = 0; i < 4; i++) {
    const a = fxr() * Math.PI * 2, sp = rr(fxr, 10, 40);
    FX.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 12, life: rr(fxr, 0.15, 0.35), max: 0.35, c: color || '#fff', s: 1 });
  }
}
function fxFloat(x, y, s, color) { FX.floaters.push({ x: x, y: y, s: s, c: color || '#fff', life: 0.8 }); }
function fxRing(x, y, color, r) { FX.rings.push({ x: x, y: y, c: color, r: 2, max: r || 24, life: 0.4 }); }
function fxBolt(x, y, crit) {
  const s = crit ? 1.7 : 1;
  FX.bolts.push({ x: x, y: y, life: crit ? 0.5 : 0.35, crit: !!crit });
  // crit = éclair ROUGE (sang/colère) ; sinon blanc/or
  fxRing(x, y, '#ffffff', 30 * s); fxRing(x, y, crit ? '#ff8a6a' : '#fff6c0', 22 * s); if (crit) fxRing(x, y, '#ff2a18', 40);
  fxBurst(x, y - 4, crit ? '#ff6a4a' : '#fff2b0', crit ? 32 : 18, crit ? 110 : 70);
}

function updateFX(dt) {
  FX.shake = Math.max(0, FX.shake - dt * 18);
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i]; p.life -= dt;
    if (p.life <= 0) { FX.parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt;
  }
  for (let i = FX.floaters.length - 1; i >= 0; i--) {
    const f = FX.floaters[i]; f.life -= dt; f.y -= 14 * dt;
    if (f.life <= 0) FX.floaters.splice(i, 1);
  }
  for (let i = FX.bolts.length - 1; i >= 0; i--) { FX.bolts[i].life -= dt; if (FX.bolts[i].life <= 0) FX.bolts.splice(i, 1); }
  for (let i = FX.rings.length - 1; i >= 0; i--) {
    const r = FX.rings[i]; r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 10);
    if (r.life <= 0) FX.rings.splice(i, 1);
  }
}

/* --- Décor (ciel, soleil, collines, nuages, sol, route) --- */
let _clouds = null;
function ensureClouds() {
  if (_clouds) return;
  const rng = makeRNG(99); _clouds = [];
  for (let i = 0; i < 7; i++) _clouds.push({ x: rr(rng, 0, VIEW.w), y: rr(rng, 18, 70), s: rr(rng, 0.7, 1.6), sp: rr(rng, 2, 6) });
}
const HORIZON = 112;        // ligne de sol relevée (zones de construction au-dessus ET en dessous)
const ROAD_TOP = 164, ROAD_BOT = 196;   // chemin central (lane = 180)
function drawBackground(g, t) {
  ensureClouds();
  // ciel dégradé
  const sky = g.createLinearGradient(0, 0, 0, HORIZON + 8);
  sky.addColorStop(0, '#243a6b'); sky.addColorStop(0.55, '#5e7cae'); sky.addColorStop(1, '#cdd8ea');
  g.fillStyle = sky; g.fillRect(0, 0, VIEW.w, HORIZON + 6);
  // soleil
  const sx = 240, sy = 44;
  g.fillStyle = 'rgba(255,240,200,0.25)'; g.beginPath(); g.arc(sx, sy, 34, 0, 7); g.fill();
  px(g, sx - 13, sy - 13, 26, 26, '#fff3c8');
  px(g, sx - 11, sy - 15, 22, 30, '#fff3c8'); px(g, sx - 15, sy - 11, 30, 22, '#fff3c8');
  // collines lointaines (2 couches), pieds sur l'horizon
  g.fillStyle = '#7d92b8';
  for (let x = -10; x < VIEW.w + 10; x += 60) { const h = 30 + ((x * 13) % 22); const b = HORIZON + 2; g.beginPath(); g.moveTo(x, b); g.lineTo(x + 30, b - h); g.lineTo(x + 60, b); g.fill(); }
  g.fillStyle = '#6a82ab';
  for (let x = -40; x < VIEW.w + 10; x += 80) { const h = 44 + ((x * 7) % 26); const b = HORIZON + 6; g.beginPath(); g.moveTo(x, b); g.lineTo(x + 40, b - h); g.lineTo(x + 80, b); g.fill(); }
  // nuages
  for (const c of _clouds) {
    const cx = ((c.x + t * c.sp) % (VIEW.w + 60)) - 30, cy = c.y, s = c.s;
    px(g, cx, cy, 18 * s, 5 * s, 'rgba(255,255,255,0.85)');
    px(g, cx + 4 * s, cy - 3 * s, 11 * s, 6 * s, 'rgba(255,255,255,0.9)');
    px(g, cx + 9 * s, cy - 1 * s, 9 * s, 4 * s, 'rgba(255,255,255,0.8)');
  }
  // sol
  px(g, 0, HORIZON, VIEW.w, VIEW.h - HORIZON, '#5f8538');
  px(g, 0, HORIZON, VIEW.w, 3, '#74a047');
  // bandes d'herbe (profondeur)
  px(g, 0, HORIZON + 22, VIEW.w, 1, '#56792f');
  // route centrale (lane)
  g.fillStyle = '#9c8156';
  g.beginPath(); g.moveTo(0, ROAD_TOP); g.lineTo(VIEW.w, ROAD_TOP); g.lineTo(VIEW.w, ROAD_BOT); g.lineTo(0, ROAD_BOT); g.fill();
  px(g, 0, ROAD_TOP - 1, VIEW.w, 1, '#b89a68'); px(g, 0, ROAD_BOT, VIEW.w, 1, '#4f6b2e');
  // pierres de la route
  const rrng = makeRNG(11);
  for (let i = 0; i < 26; i++) { const rx = ri(rrng, 0, VIEW.w), ry = ri(rrng, ROAD_TOP + 3, ROAD_BOT - 3); px(g, rx, ry, 2, 1, '#8a7049'); }
  // touffes d'herbe
  const grng = makeRNG(5);
  for (let i = 0; i < 60; i++) { const gx = ri(grng, 0, VIEW.w), gy = ri(grng, HORIZON + 3, VIEW.h - 4); if (gy > ROAD_TOP && gy < ROAD_BOT) continue; px(g, gx, gy, 1, 2, '#4f6b2e'); }
}

/* --- Barre de vie générique --- */
function hpbar(g, x, y, w, ratio, fg) {
  px(g, x - 1, y - 1, w + 2, 4, 'rgba(0,0,0,0.6)');
  px(g, x, y, w, 2, '#3a1414');
  px(g, x, y, Math.max(0, Math.round(w * ratio)), 2, fg || '#54d66a');
}

/* --- Aura de rang (anneau derrière l'unité) --- */
function drawAura(g, x, y, color, t, scale) {
  const r = 7 * scale, pulse = 0.5 + 0.5 * Math.sin(t * 4);
  g.globalAlpha = 0.25 + 0.2 * pulse;
  g.fillStyle = color; g.beginPath(); g.ellipse(x, y - 4 * scale, r, r * 0.6, 0, 0, 7); g.fill();
  g.globalAlpha = 1;
}

/* --- Sprite d'une créature (procédural, par type + rang) --- */
function drawUnit(g, u, t) {
  const col = SIDE_COL[u.side];
  const s = u.rank === 'legendaire' ? 1.7 : u.rank === 'mythique' ? 1.3 : 1.0;
  // Orientation du sprite = signe du vecteur de regard sim (contrat de regard, docs/01) : une unité qui poursuit une
  //   cible DERRIÈRE elle se retourne. Repli sur le camp si u.faceX absent. Rendu de secours sobre (pas de facing radial).
  const dir = ((u.faceX != null ? u.faceX : (u.side === 'left' ? 1 : -1)) >= 0) ? 1 : -1;
  // FX de statut (docs/14 §7) — descripteur partagé, LECTURE SEULE (sim). null pour la quasi-totalité des unités.
  const fx = (typeof statusFX === 'function') ? statusFX(u) : null;
  const statue = !!(fx && fx.statue);   // PÉTRIFIÉ : teinte pierre + figé (ni bob ni lunge)
  const bob = statue ? 0 : Math.sin(t * 7 + u.phase) * 1;
  const lunge = statue ? 0 : (u.lunge > 0 ? dir * 2 : 0);
  const bx = Math.round(u.x + lunge), by = Math.round(u.y + bob);
  const aura = RANK_AURA[u.rank];

  if (aura) drawAura(g, bx, by, aura, t, s);
  // ombre
  g.globalAlpha = 0.25; px(g, bx - 4 * s, by, 8 * s, 2, '#000'); g.globalAlpha = 1;

  const flash = u.flash > 0;
  const C = (base) => flash ? '#ffffff' : (statue ? '#8f8f97' : base);   // statue → silhouette de pierre uniforme

  if (u.kind === 'soldat') {
    const H = 13 * s, W = 6 * s;
    px(g, bx - W / 2, by - 3 * s, W * 0.4, 3 * s, C('#3a3a44'));            // jambe arrière
    px(g, bx, by - 3 * s, W * 0.4, 3 * s, C('#2a2a33'));                     // jambe avant
    px(g, bx - W / 2, by - H + 4 * s, W, H - 6 * s, C(col.cloak));           // torse/cape
    px(g, bx - 1 * s, by - H + 1 * s, 4 * s, 4 * s, C(col.skin));           // tête
    px(g, bx - 1 * s, by - H, 5 * s, 2 * s, C(col.metal));                   // casque
    px(g, bx - 1 * s + 1.5 * s, by - H - 2 * s, 1.5 * s, 2 * s, C(col.banner)); // cimier
    px(g, bx + dir * 2 * s, by - H + 5 * s, 2 * s, 5 * s, C(col.accent));    // bouclier
    px(g, bx + dir * 3 * s, by - H - 1 * s, 1, 11 * s, C('#cfd6de'));        // lance
  } else if (u.kind === 'archer') {
    const H = 12 * s, W = 5 * s;
    px(g, bx - W / 2, by - 3 * s, W, 3 * s, C('#2c2c36'));
    px(g, bx - W / 2, by - H + 3 * s, W, H - 5 * s, C('#cfae6a'));           // tunique claire
    px(g, bx - 0.5 * s, by - H, 4 * s, 4 * s, C(col.skin));                  // tête
    px(g, bx - 0.5 * s, by - H, 4 * s, 1.5 * s, C(col.cloak));               // capuche
    // arc
    g.strokeStyle = C('#8a5a2a'); g.lineWidth = 1; g.beginPath();
    g.arc(bx + dir * 3 * s, by - H + 5 * s, 4 * s, -1, 1); g.stroke();
    px(g, bx + dir * 3 * s, by - H + 1 * s, 1, 8 * s, C('#5a3a1a'));         // corde/carquois
  } else { // bete / centaure
    const W = 11 * s;
    px(g, bx - W / 2, by - 5 * s, W, 4 * s, C('#7a5230'));                   // corps cheval
    px(g, bx - W / 2 + 1, by - 2 * s, 2, 2 * s, C('#5a3c22'));              // pattes
    px(g, bx + W / 2 - 3, by - 2 * s, 2, 2 * s, C('#5a3c22'));
    px(g, bx + dir * (W / 2 - 1), by - 9 * s, 4 * s, 5 * s, C(col.cloak));   // torse humanoïde
    px(g, bx + dir * (W / 2), by - 11 * s, 3 * s, 3 * s, C(col.skin));       // tête
    px(g, bx + dir * (W / 2 + 2 * s), by - 10 * s, 1, 7 * s, C('#cfd6de'));  // lance
    if (u.lunge > 0) { g.globalAlpha = 0.4; px(g, bx - dir * 6 * s, by - 4 * s, 5 * s, 1, col.accent); g.globalAlpha = 1; } // lignes de vitesse
  }

  // gemme mythique / halo légendaire
  if (u.rank === 'mythique') px(g, bx, by - 8 * s, 1.5 * s, 1.5 * s, '#eaf6ff');
  if (u.rank === 'legendaire') {
    g.strokeStyle = 'rgba(255,225,120,0.9)'; g.lineWidth = 1;
    g.beginPath(); g.arc(bx + 0.5 * s, by - 15 * s, 3 * s, 3.6, 6); g.stroke();
    if (Math.sin(t * 8 + u.phase) > 0.6) px(g, bx + ri(fxr, -3, 3) * s, by - ri(fxr, 8, 16) * s, 1, 1, '#fff6c8');
  }

  const hbY = by - (u.kind === 'bete' ? 13 : 16) * s;
  // DÉFENSE ULTIME (docs/14 §9.1) : le peloton FORMÉ = UNE créature à UN pool → barre UNIQUE portée par le chef (au
  //   trou central = haut du carré), barres individuelles MASQUÉES (hp gelés → les afficher mentirait). Parité 3D.
  const pool2d = (typeof platoonPool === 'function') ? platoonPool(u) : null;
  if (MFSettings.get('showHealthBars')) {
    if (pool2d) {
      if (u.squad && u.squareOn && pool2d.hp < pool2d.maxHp)
        hpbar(g, bx - 7, hbY, 14, platoonBarRatio(u, _rndDt), u.side === 'left' ? '#5bd1ff' : '#ff7a6a');
    } else if (u.hp < u.maxHp) {
      hpbar(g, bx - 5, hbY, 10, hpShownRatio(u, _rndDt), u.side === 'left' ? '#5bd1ff' : '#ff7a6a');
    }
  }
  // mini-jauges de ressource (Mana/Faveur de créature) sous la barre de vie — docs/14 §7
  if (MFSettings.get('showHealthBars')) {
    const gs = creatureGauges(u); let gy = (u.hp < u.maxHp ? hbY + 3 : hbY);
    for (const ga of gs) { gaugebar(g, bx - 5, gy, 10, ga.max > 0 ? ga.cur / ga.max : 0, ga.color); gy += 3; }
  }
  // DÉFENSE ULTIME (docs/14 §9.1) — posture défensive du CARRÉ (LECTURE SEULE de u.squareOn / u.squadLeaderRef) : parité 3D.
  drawSquarePosture2D(g, u, bx, by, s, t, hbY);
  if (fx) drawStatusFX2D(g, u, fx, bx, by, s, t, hbY);
}
/* DÉFENSE ULTIME (docs/14 §9.1) — marqueur de posture du CARRÉ en 2D (parité 3D), LECTURE SEULE.
 *   Sur chaque membre du peloton FORMÉ (Champion chef `u.squareOn`, ou escorte dont le leader vivant a `squareOn`) :
 *   liseré bleu acier au sol. Sur le Champion : badge **bouclier seul** (les chances de parade ne sont plus affichées
 *   au-dessus du peloton — icône > texte, cf. docs/07 ; le détail chiffré reste au dashboard).
 *   ∝ état booléen (aucune valeur continue) ; coût ~nul (quasi tous les u.squad/u.squadLeader === null). */
function drawSquarePosture2D(g, u, bx, by, s, t, hbY) {
  const chief = !!(u.squad && u.squareOn);
  const escort = !!(u.squadLeaderRef && !u.squadLeaderRef.dead && u.squadLeaderRef.squareOn);
  if (!chief && !escort) return;
  const puls = 0.5 + 0.5 * Math.sin(t * 3 + u.phase);
  g.strokeStyle = 'rgba(143,192,240,' + (0.4 + 0.3 * puls).toFixed(2) + ')'; g.lineWidth = 1;   // liseré de garde au sol
  g.beginPath(); g.ellipse(bx, by, 6 * s, 2.4 * s, 0, 0, 7); g.stroke();
  if (!chief) return;
  const yy = hbY - 8;
  // badge dé-compressé (le rendu 2D compresse l'axe X par WORLD_SX) : pastille sombre + BOUCLIER SEUL (posture de garde).
  //   Les chances de parade ne sont PLUS affichées au-dessus du peloton (icône > texte, cf. docs/07) — le détail
  //   chiffré reste au dashboard/tooltip. Pastille 10 px pour une icône 8 px (1 px de marge), comme les autres badges.
  g.save(); g.translate(bx, 0); g.scale(1 / WORLD_SX, 1);
  px(g, -5, yy - 3, 10, 8, 'rgba(10,14,26,0.82)');
  if (typeof drawIcon2D === 'function') drawIcon2D(g, 'defense-ultime', -4, yy - 3, '#cfe4ff');
  g.restore();
}
/* Marqueurs de statut 2D (docs/14 §7) : teinte venin + glyphe d'affliction au-dessus + pips de ralenti +
 * lectures « extra » (têtes d'Hydre / formation) gouvernées par l'option Barres de vie. Pulsation = horloge
 * de rendu (jamais world.rng). `hbY` = Y de la barre de vie (repère haut de l'unité). */
function drawStatusFX2D(g, u, fx, bx, by, s, t, hbY) {
  // teinte venin translucide sur le corps + TICK sim-synchronisé (dotAcc qui retombe → pop vert)
  if (fx.poison) {
    let acc = 0; if (u.statuses) for (const st of u.statuses) if (st.dot > 0) { acc = st.dotAcc || 0; break; }
    if (acc < (_venMem2D[u.id] || 0) - 1e-4) fxHit(bx, by - 5 * s, '#8ef07a');
    _venMem2D[u.id] = acc;
    g.globalAlpha = 0.14 + 0.06 * (0.5 + 0.5 * Math.sin(t * 5 + u.phase));
    px(g, bx - 4 * s, by - 13 * s, 8 * s, 13 * s, '#5ad24a'); g.globalAlpha = 1;
  }
  const topY = hbY - 9;   // au-dessus de la barre de vie
  let icon = null, icol = null;
  if (fx.statue) { icon = 'stone'; icol = '#b8b8c0'; }
  else if (fx.choke) { icon = 'choke'; icol = '#d0b6e4'; }
  else if (fx.immob) { icon = 'chains'; icol = '#d6dae4'; }
  else if (fx.root) { icon = 'roots'; icol = '#c2a678'; }
  else if (fx.constricting) { icon = 'constrict'; icol = '#a9c4a0'; }
  if (icon && typeof drawIcon2D === 'function') { px(g, bx - 5, topY - 1, 10, 10, 'rgba(10,12,22,0.7)'); drawIcon2D(g, icon, bx - 4, topY, icol); }
  if (fx.slowed && !fx.immob) {   // ralenti (Cri) : petit bandeau segmenté ∝ stacks (discret)
    const n = Math.min(5, Math.max(1, fx.slowStacks || 1)), bw = n * 2 + 1, sy = topY - 3;
    px(g, bx - bw / 2, sy, bw, 3, 'rgba(10,12,22,0.6)');
    for (let k = 0; k < n; k++) px(g, bx - bw / 2 + 1 + k * 2, sy + 1, 1, 1, '#7fb2ff');
  }
  // SYNASPISMOS (docs/14 §9.1) — parité avec le 3D, TOUJOURS visible (≠ « extras ») :
  //   Mur de BOUCLIERS : liseré doré au sol, intensité (opacité + rayon) ∝ shieldWallDR (force réelle du mur).
  if (fx.shieldWallDR > 0) {
    const cap = (typeof CFG !== 'undefined' && CFG.phalange) ? CFG.phalange.drCap : 0.3;
    const k = Math.min(1, fx.shieldWallDR / (cap || 0.3));
    g.strokeStyle = 'rgba(255,213,74,' + (0.35 + 0.45 * k) + ')'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(bx, by, (5.5 + 1.6 * k) * s, (2 + 0.6 * k) * s, 0, 0, 7); g.stroke();
    if (typeof drawIcon2D === 'function') drawIcon2D(g, 'synaspismos', bx - 4, topY, '#ffd54a');
  }
  //   Mur de LANCES : court glint bleu acier au-dessus, pointé vers l'ennemi (l'estoc passe le rang avant).
  if (fx.spearWall) {
    const dir = (u.side === 'left') ? 1 : -1, gy = topY - 4;
    g.strokeStyle = 'rgba(188,208,232,0.85)'; g.lineWidth = 1; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx, gy + 2); g.lineTo(bx + dir * 5, gy); g.stroke();
    px(g, bx + dir * 5 - 1, gy - 1, 2, 2, '#e2f0ff');   // pointe
  }
  if (MFSettings.get('showHealthBars')) {
    if (fx.heads != null && typeof drawIcon2D === 'function') {   // Hydre : compteur de têtes
      drawIcon2D(g, 'regrow', bx - 12, topY, '#8fd07a');
      // texte dé-compressé localement (le rendu 2D compresse l'axe X par WORLD_SX) pour rester lisible
      g.save(); g.translate(bx, 0); g.scale(1 / WORLD_SX, 1); txt(g, '×' + fx.heads, 0, topY, '#cfeecc', 'left', 7); g.restore();
    }
  }
}
/* mini-jauge de ressource (couleur distincte mana/faveur), 1 px de haut sous la barre de vie. */
function gaugebar(g, x, y, w, ratio, color) {
  px(g, x - 1, y - 1, w + 2, 3, 'rgba(0,0,0,0.55)');
  px(g, x, y, w, 1, '#1b2236');
  px(g, x, y, Math.max(0, Math.round(w * Math.max(0, Math.min(1, ratio)))), 1, color || '#5b8cff');
}

/* --- Bâtiment --- */
function drawBuilding(g, b, t) {
  const col = SIDE_COL[b.side];
  const x = Math.round(b.x), y = Math.round(b.y);
  const flash = b.flash > 0;
  if (b.facing != null) px(g, Math.round(x + Math.cos(b.facing) * 13) - 3, Math.round(y - 3 + Math.sin(b.facing) * 6), 6, 3, '#e6d9b4');   // perron : côté de la façade choisie à la pose
  if (b.type === 'tower') {
    // le rang se lit à la hauteur du fût (+1 px par rang), aux créneaux teintés par le palier et à son halo
    const up = (b.rankNum || 1) - 1, top = y - up;
    const trim = b.rank === 'legendaire' ? '#ffd24a' : b.rank === 'mythique' ? '#d4ecff' : '#9aa0ac';
    if (up && b.rank !== 'mortel') { g.globalAlpha = 0.18 + 0.12 * (0.5 + 0.5 * Math.sin(t * 4)); g.fillStyle = trim; g.beginPath(); g.ellipse(x, y - 10, 13, 14, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    px(g, x - 5, y - 2, 10, 4, '#5a5a66');                  // socle
    px(g, x - 4, top - 22, 8, 22 + up, flash ? '#fff' : '#8a8a98'); // fût
    px(g, x - 4, y - 14, 8, 1, '#6a6a78');
    px(g, x - 6, top - 26, 12, 5, flash ? '#fff' : trim);   // créneaux
    px(g, x - 6, top - 28, 2, 2, trim); px(g, x - 1, top - 28, 2, 2, trim); px(g, x + 4, top - 28, 2, 2, trim);
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    g.globalAlpha = 0.5 + 0.4 * pulse; px(g, x - 2, top - 24, 4, 4, col.accent); g.globalAlpha = 1; // cristal
  } else {
    // bâtiment de recrutement (toit teinté par le rang)
    const trim = b.rank === 'legendaire' ? '#ffd24a' : b.rank === 'mythique' ? '#d4ecff' : '#7a6a55';
    if (b.rank !== 'mortel') { g.globalAlpha = 0.18 + 0.12 * (0.5 + 0.5 * Math.sin(t * 4)); g.fillStyle = trim; g.beginPath(); g.ellipse(x, y - 8, 16, 12, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    px(g, x - 9, y - 16, 18, 16, flash ? '#fff' : '#b9a888');   // corps
    px(g, x - 9, y - 16, 18, 2, '#cdbf9f');
    g.fillStyle = flash ? '#fff' : trim;                         // toit
    g.beginPath(); g.moveTo(x - 11, y - 16); g.lineTo(x, y - 24); g.lineTo(x + 11, y - 16); g.fill();
    px(g, x - 2, y - 8, 4, 8, '#5a4630');                        // porte
    px(g, x - 7, y - 13, 3, 3, '#3a4a66'); px(g, x + 4, y - 13, 3, 3, '#3a4a66'); // fenêtres
    // bannière de la créature produite
    px(g, x + 7, y - 24, 1, 9, '#6a5535');
    px(g, x + 7, y - 24, 5, 4, col.banner);
    if (b.rank === 'legendaire') px(g, x - 1, y - 27, 2, 3, '#ffd24a');  // fanion légendaire
  }
  if (MFSettings.get('showHealthBars') && b.hp < b.maxHp) hpbar(g, x - 8, y - 30 - (b.type === 'tower' ? (b.rankNum || 1) - 1 : 0), 16, hpShownRatio(b, _rndDt), b.side === 'left' ? '#5bd1ff' : '#ff7a6a');
  // barre de progression de recrutement : avancement vers le prochain spawn (doré ; grisé en pause)
  if (b.type === 'recruit' && b.interval > 0) {
    const prog = Math.max(0, Math.min(1, 1 - b.spawnTimer / b.interval));
    px(g, x - 9, y - 27, 18, 4, 'rgba(0,0,0,0.6)');
    px(g, x - 8, y - 26, 16, 2, '#241a07');
    px(g, x - 8, y - 26, Math.round(16 * prog), 2, b.paused ? '#7c6a3a' : '#ffd24a');
  }
  if (b.paused) {   // production interrompue : badge pause au-dessus
    px(g, x - 5, y - 40, 10, 8, 'rgba(0,0,0,0.55)');
    px(g, x - 3, y - 39, 2, 6, '#ffd24a'); px(g, x + 1, y - 39, 2, 6, '#ffd24a');
  }
  // recrutement groupé (« muster », docs/07) : indicateur « k/n » + pastilles au-dessus de la demeure
  if (b.type === 'recruit' && b.musterSize > 0) {
    const n = b.musterSize | 0, k = Math.max(0, Math.min(n, b.reserve | 0)), full = k >= n;
    const gy = b.paused ? y - 50 : y - 36, pipW = 2, pipG = 1, totW = n * pipW + (n - 1) * pipG;
    for (let i = 0; i < n; i++) px(g, x - (totW >> 1) + i * (pipW + pipG), gy, pipW, 2, i < k ? (full ? '#ffd24a' : '#9a7cff') : 'rgba(120,124,148,0.5)');
    g.save(); g.translate(x, 0); g.scale(1 / WORLD_SX, 1);   // texte dé-compressé (l'axe X du monde est compressé par WORLD_SX)
    txt(g, k + '/' + n, 0, gy - 8, full ? '#ffe08a' : '#cfd6ee', 'center', 7);
    g.restore();
  }
}

/* --- Sanctuaire (le grand objectif) --- */
function drawSanctuaire(g, s, side, t) {
  const col = SIDE_COL[side];
  const x = Math.round(s.x), y = Math.round(s.y);
  const flash = s.flash > 0;
  const dmg = 1 - s.hp / s.maxHp;
  const stone = flash ? '#ffffff' : '#e7e3d6';
  // aura
  g.globalAlpha = 0.12 + 0.06 * Math.sin(t * 2); g.fillStyle = col.accent;
  g.beginPath(); g.ellipse(x, y - 6, 30, 36, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  // marches
  px(g, x - 22, y + 12, 44, 4, '#cfc8b6'); px(g, x - 18, y + 8, 36, 4, '#ddd6c4');
  // colonnes
  for (let i = -2; i <= 2; i++) { px(g, x + i * 8 - 1, y - 18, 3, 26, stone); px(g, x + i * 8 - 2, y - 20, 5, 2, '#cfc8b6'); }
  // soubassement + fronton
  px(g, x - 20, y - 24, 40, 6, stone);
  g.fillStyle = flash ? '#fff' : col.banner;
  g.beginPath(); g.moveTo(x - 22, y - 24); g.lineTo(x, y - 38); g.lineTo(x + 22, y - 24); g.fill();
  px(g, x - 1, y - 44, 2, 6, col.banner);
  // cœur divin lumineux
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  g.globalAlpha = 0.5 + 0.4 * pulse; px(g, x - 4, y - 18, 8, 8, col.accent); g.globalAlpha = 1;
  px(g, x - 2, y - 16, 4, 4, '#fff');
  // fissures de dégâts
  if (dmg > 0.33) { g.strokeStyle = 'rgba(20,10,10,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 6, y - 18); g.lineTo(x - 2, y - 2); g.stroke(); }
  if (dmg > 0.66) { g.beginPath(); g.moveTo(x + 8, y - 22); g.lineTo(x + 3, y + 4); g.stroke(); }
}

/* TIR DES TOURS (docs/04) : le rayon et l'éclair n'ont pas de projectile visible ; quand le leur disparaît (= dégât
 * appliqué), on trace la frappe du sommet de la tour à la cible. Rendu pur : la sim n'est que lue. */
function towerMuzzle2D(p) { const s = p.src; return s && s.type === 'tower' ? { x: s.x, y: s.y - 21 - (s.rankNum || 1) } : { x: p.x0, y: p.y0 }; }
const STRIKES2D = { world: null, live: new Map(), fx: [] };
function drawTowerStrikes(g, world, dt) {
  const S = STRIKES2D;
  if (S.world !== world) { S.world = world; S.live.clear(); S.fx.length = 0; }
  for (const [id, p] of S.live) if (p.done) {
    const m = towerMuzzle2D(p), pts = [m], n = p.kind === 'bolt' ? 6 : 1;
    for (let i = 1; i <= n; i++) { const k = i / n, j = i < n ? 7 : 0; pts.push({ x: m.x + (p.tx - m.x) * k + (fxr() - 0.5) * j, y: m.y + (p.ty - m.y) * k + (fxr() - 0.5) * j }); }
    S.fx.push({ pts: pts, c: p.c, w: p.src && p.src.rank === 'legendaire' ? 1.5 : 1, life: 0.24 }); S.live.delete(id);
  }
  for (const p of world.projectiles) if (p.kind === 'sunray' || p.kind === 'bolt') S.live.set(p.id, p);
  for (const f of S.fx) {
    f.life -= dt; if (f.life <= 0) continue;
    for (const [c, w, a] of [[f.c, 4, 0.55], ['#fff', 1.4, 0.95]]) {
      g.globalAlpha = a * f.life / 0.24; g.strokeStyle = c; g.lineWidth = w * f.w;
      g.beginPath(); f.pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.stroke();
    }
  }
  g.globalAlpha = 1; S.fx = S.fx.filter(f => f.life > 0);
}
function drawProjectile(g, p) {
  const c = p.c || '#ffe9a0';
  if (p.kind === 'rock') {                                  // rocher : petit disque pierre + ombre légère
    g.fillStyle = p.c || '#8a8276'; g.beginPath(); g.arc(p.x, p.y, 2.2, 0, 7); g.fill();
    g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.arc(p.x + 0.6, p.y + 0.8, 2.2, 0, 7); g.fill(); g.globalAlpha = 1;
    return;
  }
  if (p.kind === 'trait-arrow') {                          // TRAIT D'ATALANTE : flèche SUBLIMÉE — traînée radiante or-solaire + halo + pointe éclatante (docs/14 §9.2)
    const d = Math.hypot(p.dx, p.dy) || 1, ux = p.dx / d, uy = p.dy / d;
    const fx = (typeof CFG !== 'undefined' && CFG.chasseresse && CFG.chasseresse.traitFx) ? CFG.chasseresse.traitFx : { core: '#fff6d8', glow: '#ffcf5a', trail: '#ffe49a' };
    // traînée cométaire (dégradé le long de l'axe, s'estompe vers l'arrière)
    for (let i = 1; i <= 5; i++) { g.globalAlpha = 0.42 * (1 - i / 6); g.fillStyle = fx.trail; g.beginPath(); g.arc(p.x - ux * i * 2.4, p.y - uy * i * 2.4, 2.2 - i * 0.3, 0, 7); g.fill(); }
    g.globalAlpha = 0.5; g.fillStyle = fx.glow; g.beginPath(); g.arc(p.x, p.y, 3.4, 0, 7); g.fill();   // halo
    g.globalAlpha = 1; g.fillStyle = fx.core; g.beginPath(); g.arc(p.x + ux * 1.5, p.y + uy * 1.5, 1.6, 0, 7); g.fill();   // pointe éclatante
    g.globalAlpha = 1;
    return;
  }
  if (p.kind === 'wave') {                                  // ONDE DE COR (tour d'Asgard) : arcs qui s'ouvrent vers la cible
    const a = Math.atan2(p.dy, p.dx), k = 1 + 0.8 * clamp(Math.hypot(p.x - p.x0, p.y - p.y0) / (Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1), 0, 1);
    g.lineWidth = 1.5; g.strokeStyle = c;
    for (let i = 0; i < 3; i++) { g.globalAlpha = 0.95 - i * 0.25; g.beginPath(); g.arc(p.x - Math.cos(a) * i * 3, p.y - Math.sin(a) * i * 3, (5 - i) * k, a - 0.9, a + 0.9); g.stroke(); }
    g.globalAlpha = 1; return;
  }
  if (p.kind === 'sunray' || p.kind === 'bolt') {           // RAYON / ÉCLAIR de tour : charge au sommet, frappe à l'arrivée (drawTowerStrikes)
    const m = towerMuzzle2D(p), k = clamp(Math.hypot(p.x - p.x0, p.y - p.y0) / (Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1), 0, 1);
    g.globalAlpha = 0.5; g.fillStyle = c; g.beginPath(); g.arc(m.x, m.y, 1.5 + 4 * k, 0, 7); g.fill();
    g.globalAlpha = 0.95; g.fillStyle = '#fff'; g.beginPath(); g.arc(m.x, m.y, 0.8 + 1.6 * k, 0, 7); g.fill(); g.globalAlpha = 1;
    return;
  }
  // flèche : court trait orienté le long de dx/dy + traînée discrète
  const d = Math.hypot(p.dx, p.dy) || 1, ux = p.dx / d, uy = p.dy / d;
  g.strokeStyle = c; g.lineWidth = 1; g.beginPath();
  g.moveTo(p.x - ux * 3, p.y - uy * 3); g.lineTo(p.x + ux * 2, p.y + uy * 2); g.stroke();
  g.globalAlpha = 0.35; px(g, p.x - ux * 5 - 0.5, p.y - uy * 5 - 0.5, 1, 1, c); g.globalAlpha = 1;
}

/* --- FX au-dessus du monde --- */
function drawFX(g, t) {
  for (const r of FX.rings) { g.globalAlpha = clamp(r.life / 0.4, 0, 1); g.strokeStyle = r.c; g.lineWidth = 1; g.beginPath(); g.arc(r.x, r.y, r.r, 0, 7); g.stroke(); }
  g.globalAlpha = 1;
  for (const p of FX.parts) { g.globalAlpha = clamp(p.life / p.max, 0, 1); px(g, p.x, p.y, p.s, p.s, p.c); }
  g.globalAlpha = 1;
  for (const b of FX.bolts) {
    const w = b.crit ? 2 : 1, jit = b.crit ? 18 : 10;
    if (b.crit) g.strokeStyle = b.life > 0.2 ? '#ff6a4a' : '#d01404';   // éclair critique ROUGE
    else g.strokeStyle = b.life > 0.2 ? '#ffffff' : '#ffd24a';
    g.lineWidth = b.life > 0.2 ? w + 1 : w;
    if (b.crit) { g.shadowColor = '#ff5a3a'; g.shadowBlur = 8; }
    g.beginPath(); let yy = 0, xx = b.x; g.moveTo(xx, 0);
    while (yy < b.y) { yy += 14; xx = b.x + (fxr() - 0.5) * jit; g.lineTo(xx, Math.min(yy, b.y)); }
    g.stroke(); g.shadowBlur = 0;
  }
  // dégâts flottants : texte → on annule la compression horizontale locale pour ne pas l'étirer
  for (const f of FX.floaters) {
    g.globalAlpha = clamp(f.life / 0.8, 0, 1);
    g.save(); g.translate(f.x, 0); g.scale(1 / WORLD_SX, 1); txt(g, f.s, 0, f.y, f.c, 'center', 7); g.restore();
  }
  g.globalAlpha = 1;
}

/* --- FX de combat des Gorgones/Lerne (parité 2D sobre du rendu 3D, docs/14 §9.4/§9.6) ---
 * Marqueurs transitoires world.cries (onde du Cri) / world.gazes (faisceau du Regard) posés par la sim, + spirales
 * d'enlacement lues sur l'état persistant u.constrictTargets. Coords SIM (Y aplati par AOE_YSCALE → disque au sol). */
function drawCombatFX2D(g, world, t) {
  // ONDE DU CRI D'EURYALE — anneaux concentriques (arcs) se propageant dans le cône depuis Euryale.
  if (world.cries) for (const cm of world.cries) {
    const op = clamp(cm.t / (cm.life || 0.55), 0, 1), prog = 1 - op;
    const axis = Math.atan2(cm.dy * AOE_YSCALE, cm.dx), half = (cm.ang || 30) * Math.PI / 180;
    g.strokeStyle = cm.color || '#c8a0e0'; g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const ph = (prog + i / 3) % 1, r = 4 + ph * (cm.range || 76);
      g.globalAlpha = 0.5 * (1 - ph) * op;
      g.beginPath(); g.ellipse(cm.x, cm.y, r, r * AOE_YSCALE, 0, axis - half, axis + half); g.stroke();
    }
  }
  // FAISCEAU DU REGARD PÉTRIFIANT — wedge translucide + flash depuis les yeux de Méduse.
  if (world.gazes) for (const gm of world.gazes) {
    const op = clamp(gm.t / (gm.life || 0.5), 0, 1);
    const axis = Math.atan2(gm.dy * AOE_YSCALE, gm.dx), half = (gm.ang || 32) * Math.PI / 180;
    const R = gm.range || 120, ax = gm.x, ay = gm.y - 6;
    g.globalAlpha = 0.22 * op; g.fillStyle = gm.color || '#9be8b0';
    g.beginPath(); g.moveTo(ax, ay); g.ellipse(ax, ay, R, R * AOE_YSCALE, 0, axis - half, axis + half); g.closePath(); g.fill();
    g.globalAlpha = 0.8 * op; g.fillStyle = '#eafff0';
    g.beginPath(); g.arc(ax, ay, 3, 0, 7); g.fill();
  }
  // SPIRALES D'ENLACEMENT — anneaux empilés qui se RESSERRENT autour de la proie (∝ avancement de l'étouffement).
  for (const u of world.units) {
    if (!u.constrictTargets || !u.constrictTargets.length) continue;
    const venom = !!(u.constrict && u.constrict.venom);
    g.strokeStyle = venom ? '#8fd14f' : '#7ab648'; g.lineWidth = 1.5;
    for (const c of u.constrictTargets) {
      const prey = c.prey; if (!prey || prey.dead || prey.hp <= 0) continue;
      const cp = c.params || { n: 5, m: 5 };
      const prog = clamp(c.t / ((cp.n + cp.m) || 1), 0, 1);
      const sf = prey.rank === 'legendaire' ? 1.5 : prey.rank === 'mythique' ? 1.2 : 1;
      for (let i = 0; i < 3; i++) {
        const rr = (7 + i * 3) * sf * (1 - 0.45 * prog);
        g.globalAlpha = 0.4 + 0.5 * prog;
        g.beginPath(); g.ellipse(prey.x, prey.y + (-4 + i * 5), rr, rr * AOE_YSCALE, 0, 0, 7); g.stroke();
      }
    }
  }
  g.globalAlpha = 1;
}

/* --- Rendu complet du monde --- */
function drawWave(g, wv, t) {   // tsunami (Colère de Poséidon) : mur d'eau balayant le couloir
  const thick = CFG.tsunami.thickness, x = wv.x, y0 = 88, y1 = 272;
  px(g, x - thick, y0, thick * 2, y1 - y0, 'rgba(58,140,225,0.34)');                 // corps d'eau translucide
  px(g, x - wv.dir * thick, y0, thick, y1 - y0, 'rgba(26,86,165,0.34)');             // creux arrière plus sombre
  const fx = x + wv.dir * thick;                                                     // crête d'écume (bord avant)
  px(g, fx - 1, y0, 2, y1 - y0, 'rgba(225,242,255,0.8)');
  for (let yy = y0 + 6; yy < y1; yy += 16) px(g, fx - 2, yy + Math.sin(t * 8 + yy) * 2, 4, 3, 'rgba(255,255,255,0.7)');   // mousse animée
}
/* --- Pouvoirs à bascule de Khemet (FX purement client : lit p.toggles, ne change rien) --- */
// Pouvoir 'ra_burn' (slot 0, Protection de Rê) actif pour `side` ? (lit p.toggles ; géométrie via raCenter/raRange de sim.js)
function raBurnActive(world, side) {
  const p = world.players && world.players[side]; if (!p || !p.toggles) return false;
  const powers = FACTIONS[p.faction].powers;
  for (let i = 0; i < powers.length; i++) if (powers[i].behavior === 'ra_burn' && p.toggles[i]) return true;
  return false;
}
// Soleil de Rê au pyramidion : cœur lumineux doré-blanc + couronne de rayons en rotation lente,
// PRÉSENT tant que le pouvoir est actif (toggle ON). `boost` (0→1, p.ex. la charge) l'intensifie.
// Ancré sur l'apex exact d'où part le faisceau (cx, apexY) pour suivre toute correction de calibrage.
function drawRaSun(g, cx, apexY, t, boost) {
  const b = boost || 0;
  const breathe = 0.5 + 0.5 * Math.sin(t * 1.7);                           // pulsation douce (non clignotante)
  const rot = t * 0.5;                                                     // rotation lente de la couronne
  const core = 3 + 1.2 * breathe + 4 * b;                                  // rayon du cœur
  g.save();
  g.translate(cx, apexY);
  const prevOp = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';  // additif → lumière chaude
  // halo diffus (lueur ambiante)
  const hr = core * 3.4;
  let grd = g.createRadialGradient(0, 0, 0, 0, 0, hr);
  grd.addColorStop(0, 'rgba(255,248,210,0.55)');
  grd.addColorStop(0.4, 'rgba(255,210,90,0.28)');
  grd.addColorStop(1, 'rgba(255,180,60,0)');
  g.globalAlpha = 0.55 + 0.25 * breathe + 0.2 * b; g.fillStyle = grd;
  g.beginPath(); g.ellipse(0, 0, hr, hr, 0, 0, 7); g.fill();
  // couronne de rayons solaires en rotation lente (deux jeux décalés)
  g.strokeStyle = 'rgba(255,224,130,0.9)'; g.lineWidth = 1; g.lineCap = 'round';
  const nRays = 8, rOut = core * (2.1 + 0.4 * breathe + 0.6 * b);
  for (let pass = 0; pass < 2; pass++) {
    g.globalAlpha = (pass === 0 ? 0.6 : 0.3) * (0.7 + 0.3 * breathe) * (0.8 + 0.4 * b);
    for (let i = 0; i < nRays; i++) {
      const a = rot * (pass === 0 ? 1 : -0.6) + (i + pass * 0.5) * (Math.PI * 2 / nRays);
      const ca = Math.cos(a), sa = Math.sin(a), rin = core * 1.25, ro = rOut + (pass ? core * 0.9 : 0);
      g.beginPath(); g.moveTo(ca * rin, sa * rin); g.lineTo(ca * ro, sa * ro); g.stroke();
    }
  }
  g.lineCap = 'butt';
  // cœur lumineux doré-blanc chaud
  grd = g.createRadialGradient(0, 0, 0, 0, 0, core);
  grd.addColorStop(0, 'rgba(255,255,250,1)');
  grd.addColorStop(0.55, 'rgba(255,240,170,0.95)');
  grd.addColorStop(1, 'rgba(255,200,80,0.2)');
  g.globalAlpha = 0.85 + 0.15 * breathe; g.fillStyle = grd;
  g.beginPath(); g.ellipse(0, 0, core, core, 0, 0, 7); g.fill();
  g.globalCompositeOperation = prevOp; g.globalAlpha = 1;
  g.restore();
}
// Rayon solaire de Rê : cycle CHARGE (montée d'énergie au sommet) → FLUX (faisceau soutenu + impact AoE),
// piloté ENTIÈREMENT par l'état de la sim (raPhase) via raCharging/raFiring/raChargeFrac/raTargetPoint.
// Distinct de la Foudre (or/soleil, pas de zigzag blanc). Cercle de portée toujours visible quand armé.
function drawRaBeam(g, world, side, t) {
  const p = world.players[side], c = raCenter(side), rng = raRange(p);
  const apexY = c.y - 14;                                                  // sommet du sanctuaire (point haut côté rendu)
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  // cercle de portée au sol (ellipse aplatie). Discret en auto, bien visible en mode manuel. TOUJOURS dessiné (pouvoir armé).
  const manual = p.raManual && raManualUnlocked(p);
  g.lineWidth = 1;
  g.globalAlpha = manual ? 0.5 + 0.2 * pulse : 0.16 + 0.08 * pulse;
  g.strokeStyle = 'rgba(255,210,74,0.95)';
  g.beginPath(); g.ellipse(c.x, c.y, rng, rng * AOE_YSCALE, 0, 0, 7); g.stroke();
  if (manual) { g.globalAlpha = 0.05 + 0.03 * pulse; g.fillStyle = '#ffd24a'; g.beginPath(); g.ellipse(c.x, c.y, rng, rng * AOE_YSCALE, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // Soleil permanent au pyramidion (toggle actif) : la charge le fait gonfler ; même apex que le faisceau.
  drawRaSun(g, c.x, apexY, t, raCharging(p) ? raChargeFrac(p) : 0);
  const tgt = raTargetPoint(world, p);
  if (!tgt) return;                                                        // pas de cible → ni charge ni flux (juste le cercle)

  if (raCharging(p)) {
    // PHASE CHARGE : télégraphe (le soleil au sommet, déjà dessiné, gonfle via le boost de charge).
    const f = raChargeFrac(p);                                             // 0 → 1
    // anneaux convergents (rayon décroissant avec la charge) annonçant la concentration de l'énergie
    g.strokeStyle = 'rgba(255,210,74,0.9)'; g.lineWidth = 1; g.globalAlpha = 0.5 * f;
    const ring = 14 * (1 - f) + 3;
    g.beginPath(); g.ellipse(c.x, apexY, ring, ring, 0, 0, 7); g.stroke();
    // pré-lueur le long de la trajectoire vers la cible (fine ligne pointillée d'intensité croissante)
    g.globalAlpha = 0.1 + 0.35 * f; g.strokeStyle = 'rgba(255,200,80,0.8)'; g.lineWidth = 1;
    g.setLineDash([2, 4]); g.beginPath(); g.moveTo(c.x, apexY); g.lineTo(tgt.x, tgt.y); g.stroke(); g.setLineDash([]);
    g.globalAlpha = 1;
    return;                                                                // pas encore de faisceau plein ni de halo d'impact
  }

  if (raFiring(p)) {
    // PHASE FLUX : faisceau solaire SOUTENU + halo d'impact AoE continu (léger scintillement pour la vie).
    const R = CFG.raProtection.aoeRadius, flick = 0.9 + 0.1 * pulse;
    // halo AoE au sol au point d'impact
    g.globalAlpha = 0.18 + 0.1 * pulse; g.fillStyle = '#ffd24a';
    g.beginPath(); g.ellipse(tgt.x, tgt.y, R, R * AOE_YSCALE, 0, 0, 7); g.fill();
    g.globalAlpha = 0.65; g.strokeStyle = 'rgba(255,236,150,0.95)'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(tgt.x, tgt.y, R, R * AOE_YSCALE, 0, 0, 7); g.stroke();
    // faisceau solaire continu : large halo doux + cœur lumineux permanent
    g.lineCap = 'round';
    g.globalAlpha = 0.42 * flick; g.strokeStyle = 'rgba(255,200,80,0.9)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(c.x, apexY); g.lineTo(tgt.x, tgt.y); g.stroke();
    g.globalAlpha = 0.95 * flick; g.strokeStyle = 'rgba(255,248,210,0.95)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(c.x, apexY); g.lineTo(tgt.x, tgt.y); g.stroke();
    g.lineCap = 'butt';
    // étincelle d'impact
    g.globalAlpha = 0.8 * flick; px(g, tgt.x - 1, tgt.y - 1, 2, 2, '#fff8d2');
    g.globalAlpha = 1;
  }
}
// Aura d'Osiris : halo doré translucide pulsé sur un bâtiment / le Sanctuaire protégé.
function drawOsirisWard(g, x, y, t, scale) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3 + x * 0.05);
  const r = 11 * scale;
  g.globalAlpha = 0.18 + 0.12 * pulse;
  g.fillStyle = '#ffd24a'; g.beginPath(); g.ellipse(x, y - 4 * scale, r, r * 0.62, 0, 0, 7); g.fill();
  g.globalAlpha = 0.4 + 0.25 * pulse;
  g.strokeStyle = 'rgba(255,236,150,0.9)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(x, y - 4 * scale, r, r * 0.62, 0, 0, 7); g.stroke();
  g.globalAlpha = 1;
}
function drawKhemetToggles(g, world, t) {
  for (const side of ['left', 'right']) {
    if (raBurnActive(world, side)) drawRaBeam(g, world, side, t);
    if (typeof osirisActive === 'function' && osirisActive(world, side)) {
      const s = world.players[side].sanctuaire;
      drawOsirisWard(g, Math.round(s.x), Math.round(s.y), t, 1.8);          // Sanctuaire (plus gros halo)
      for (const b of world.buildings) if (!b.dead && b.side === side && (b.type === 'recruit' || b.type === 'tower')) drawOsirisWard(g, b.x, b.y, t, 1);
    }
  }
}
function drawWorld(g, world, t) {
  const _now = (typeof performance !== 'undefined') ? performance.now() : _rndLast;
  _rndDt = Math.min(0.1, Math.max(0, (_now - _rndLast) / 1000)); _rndLast = _now;   // clamp anti-pic (onglet en pause)
  drawBackground(g, t);             // décor plein cadre (espace backbuffer, non compressé)
  g.save();
  g.scale(WORLD_SX, 1);             // compresse le champ (axe X) pour le faire tenir dans le backbuffer
  g.translate(-MFView2D.panX, 0);   // caméra 2D : déplacement horizontal (mobile/portrait ; 0 sur desktop)
  if (world.players) drawKhemetToggles(g, world, t);   // FX sous les unités : voile de Rê + auras d'Osiris
  drawSanctuaire(g, world.players.left.sanctuaire, 'left', t);
  drawSanctuaire(g, world.players.right.sanctuaire, 'right', t);
  // les tours se trient en profondeur AVEC les unités : sur la route, on passe derrière ou devant elles
  for (const b of world.buildings) if (b.type !== 'tower') drawBuilding(g, b, t);
  const ents = world.units.concat(world.buildings.filter(b => b.type === 'tower')).sort((a, b) => a.y - b.y);
  for (const e of ents) { if (e.type === 'tower') drawBuilding(g, e, t); else drawUnit(g, e, t); }
  for (const p of world.projectiles) drawProjectile(g, p);
  drawTowerStrikes(g, world, _rndDt);
  if (world.waves) for (const wv of world.waves) drawWave(g, wv, t);
  drawCombatFX2D(g, world, t);      // ondes du Cri / faisceau du Regard / spirales d'enlacement (Gorgones + Lerne)
  drawFX(g, t);
  g.restore();
}
