/* =====================================================================
 * Myths Fight 3D — glyphs.js
 * The hieroglyphs of the game (docs/20 « La Maison de Vie »): the signs, the words made of them, and how they are written, on a page (html) or on a stela (texture).
 * Font: assets/ui/menus/fonts/noto-hiero.woff2, the signs of this file only (Noto Sans Egyptian Hieroglyphs, SIL OFL). A sign added here must be added to it: tools/hiero-font.js.
 * In the font every sign looks to the left: a line read from right to left is the same one, seen in a mirror.
 * ===================================================================== */
const Glyphs = (function () {
  const FONT = 'Noto Hiero';
  /* Signs of one sound: [sign, how it is said, what it shows]. ou, i: closer to w and y. */
  const SOUND = {
    r: ['𓂋', 'r', () => tr('une bouche')], n: ['𓈖', 'n', () => tr('un filet d\'eau')], m: ['𓅓', 'm', () => tr('une chouette')], s: ['𓋴', 's', () => tr('une étoffe pliée')],
    ou: ['𓅱', 'ou', () => tr('un poussin de caille')], i: ['𓇋', 'i', () => tr('un roseau fleuri')], t: ['𓏏', 't', () => tr('un pain')], p: ['𓊪', 'p', () => tr('un siège')],
    f: ['𓆑', 'f', () => tr('une vipère à cornes')], kh: ['𓐍', 'kh', () => tr('un disque rayé')], b: ['𓃀', 'b', () => tr('une jambe')], k: ['𓎡', 'k', () => tr('une corbeille à anse')],
    oun: ['𓃹', 'oun', () => tr('un lièvre')],
  };
  /* Words: [signs, how we say them (with e where the Egyptians wrote no vowel), what the last sign shows, meaning]. */
  const WORD = {
    chat: ['𓏇𓇋𓅱𓃠', 'miou', () => tr('un chat assis'), () => tr('Chat')], chien: ['𓇋𓅱𓇋𓅱𓃡', 'iouiou', () => tr('un chien'), () => tr('Chien')], lion: ['𓂋𓅱𓃭', 'rou', () => tr('un lion couché'), () => tr('Lion')],
    serpent: ['𓎛𓆑𓄿𓅱𓆙', 'hefaou', () => tr('un serpent'), () => tr('Serpent')], soleil: ['𓂋𓂝𓇳', 'rê', () => tr('le disque du soleil'), () => tr('Soleil')], sortir: ['𓉐𓂋𓂻', 'per', () => tr('deux jambes qui marchent'), () => tr('Sortir')],
    aller: ['𓈙𓅓𓂻', 'chem', () => tr('deux jambes qui marchent'), () => tr('Aller')], barque: ['𓂧𓊪𓏏𓊛', 'depet', () => tr('une barque'), () => tr('Barque')], biere: ['𓎛𓈖𓈎𓏏𓏊', 'heneqet', () => tr('une jarre de bière'), () => tr('Bière')],
    ounas: ['𓃹𓈖𓇋𓋴', 'Ounas'], kheops: ['𓐍𓅱𓆑𓅱', 'Khoufou'], pepi: ['𓊪𓊪𓇋', 'Pépi'], teti: ['𓏏𓏏𓇋', 'Téti'],
  };
  /* Which signs one sound of a king's name lights up: the hare says oun, and the water under it only repeats its n. */
  const LIT = { pepi: [[0], [1], [2]], teti: [[0], [1], [2]], ounas: [[0, 1], [2], [3]], kheops: [[0], [1], [2], [3]] };
  /* The inscriptions of the guard of Osiris: the two stelae of each pair, then the great sphinx. [signs of the left one, of the right one, how it is said, meaning, where it was found] */
  const FORMULA = [
    ['𓋴𓍯𓈐', '𓅓𓊵𓏏𓊪', 'soua em hetep', () => tr('Passe en paix.'), 254],
    ['𓋴𓍿𓍿𓅱𓇋𓂋𓐍𓏏𓇓𓅱', '𓋴𓍿𓇓𓅱𓂋𓐍𓍿𓅱', 'setch tchou irekhet sou, setch sou rekh tchou', () => tr('Car tu le connais, et il te connaît.'), 262],
    ['𓇋𓇬𓈖𓍯𓏏𓈐𓈖𓍹𓃹𓈖𓇋𓋴𓍺', '𓋴𓍯𓄿𓈐𓍹𓃹𓈖𓇋𓋴𓍺', 'ioun ouat en Ounas, soua Ounas', () => tr('Ouvre le chemin à Ounas, qu\'Ounas passe.'), 304],
    ['𓇋𓐩𓆓𓁷𓎡', '𓊩𓁹𓎟𓎛𓇳𓎛', 'inedj her-ek Ousir, neb neheh', () => tr('Salut à toi, Osiris, seigneur de l\'éternité.'), 0],
  ];
  const signs = (s) => [...s];
  let asked = null; const ready = () => asked || (asked = document.fonts.load(`40px "${FONT}"`, '𓂋').then(() => true, () => false));
  /* A line on a page. o.right: it looks to the right, and is read from there ; o.lit(i): this sign is lit ; o.cols: in two columns ; o.frame: a cartouche. */
  function html(text, o) {
    o = o || {}; const l = signs(text).map((c, i) => `<i${o.lit && o.lit(i) ? ' class="is-lit"' : ''}>${c}</i>`), half = Math.ceil(l.length / 2);
    return `<span class="hie${o.right ? ' is-right' : ''}${o.cols ? ' is-cols' : ''}${o.frame ? ' is-king' : ''}" aria-hidden="true">${o.cols ? `<span>${l.slice(0, half).join('')}</span><span>${l.slice(half).join('')}</span>` : l.join('')}</span>`;
  }
  /* Painted on the plaster of a stela: lines of signs, drawn in black on a light ground.
   * lines: strings ; right: seen in a mirror. */
  function texture(lines, right, cols) {
    const w = 512, h = 528, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    ready().then(() => {
      g.fillStyle = '#ecdcb6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b5452c'; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); g.lineJoin = g.lineCap = 'round';
      const cut = (s, x, y) => { g.fillStyle = g.strokeStyle = '#2b1a12'; g.lineWidth = 5; g.fillText(s, x, y); g.strokeText(s, x, y); };
      if (right) { g.translate(w, 0); g.scale(-1, 1); } g.textBaseline = 'middle'; g.textAlign = 'left'; if (cols) {   // one column for each line, the first one on the side the signs look at
        g.textAlign = 'center'; const n = Math.max(...lines.map((s) => signs(s).length)), step = h / n; const px = (v) => { g.font = `${v}px "${FONT}"`; }; let v = Math.min(210, step * 0.8); px(v); const wide = Math.max(...lines.flatMap(signs).map((ch) => g.measureText(ch).width)), room = w / lines.length - 44; if (wide > room) px(v *= room / wide); lines.forEach((s, i) => { signs(s).forEach((ch, j) => cut(ch, (i + 0.5) * w / lines.length, (j + 0.5) * step)); if (i) { g.fillStyle = 'rgba(74,47,28,.55)'; g.fillRect(i * w / lines.length - 1.5, 10, 3, h - 20); } }); t.needsUpdate = true; return;
      }
      const row = h / lines.length; let size = Math.min(230, row * 0.72); g.font = `${size}px "${FONT}"`;
      const long = Math.max(...lines.map((s) => g.measureText(s).width)); if (long > w - 64) { size *= (w - 64) / long; g.font = `${size}px "${FONT}"`; }
      lines.forEach((s, i) => { const x = 20 + (w - 40 - g.measureText(s).width) / 2, y = (i + 0.5) * row; cut(s, x, y); if (i) { g.fillStyle = 'rgba(74,47,28,.55)'; g.fillRect(14, i * row - 1.5, w - 28, 3); } }); t.needsUpdate = true;
    }); return t;
  }
  /* The front of a stela (osiris.glb): its words, to lay on the stone. */
  function face(lines, right, cols) { const map = texture(lines, right, cols), m = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.2), new THREE.MeshLambertMaterial({ map: map, emissiveMap: map, emissive: 0x3c3a36, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(0, 1.0, 0.162); m.receiveShadow = true; return m; }
  return { SOUND: SOUND, WORD: WORD, LIT: LIT, FORMULA: FORMULA, signs: signs, html: html, face: face, ready: ready };
})();
