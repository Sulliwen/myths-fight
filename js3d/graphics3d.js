/* =====================================================================
 * Myths Fight 3D — graphics3d.js
 * Graphics quality (docs/07 « Graphismes »): three levels, and three details. Only the player changes them, in the Options: the game never adjusts them by itself.
 * ===================================================================== */
const Graphics3D = (function () {
  const DETAILS = ['resolution', 'shadows', 'decor'];
  const LEVELS = { legere: { resolution: 'reduite', shadows: 'sans', decor: 'leger' }, moyenne: { resolution: 'pleine', shadows: 'simples', decor: 'leger' }, haute: { resolution: 'pleine', shadows: 'nettes', decor: 'complet' } };
  const SHADOW = { nettes: 2048, simples: 1024 };   // width of the shadow map, twice its height

  /* 'auto' in the settings: the player has not chosen. The finest details cannot be seen on a small touch screen. */
  const level = () => { const own = MFSettings.get('graphics'); return LEVELS[own] ? own : MFEnv.compact ? 'moyenne' : 'haute'; };
  const value = (k) => { const own = MFSettings.get(k); return own && own !== 'auto' ? own : LEVELS[level()][k]; };
  const ratio = () => { const full = Math.min(2, window.devicePixelRatio || 1); return value('resolution') === 'pleine' ? full : Math.max(0.75, full / 2); };

  /* The scenery is read by Land3D at each image. */
  function apply() {
    if (renderer.getPixelRatio() !== ratio()) renderer.setPixelRatio(ratio());
    const w = SHADOW[value('shadows')] || 0, s = sunLight.shadow; sunLight.castShadow = !!w;
    if (w && s.mapSize.x !== w) { s.mapSize.set(w, w / 2); if (s.map) { s.map.dispose(); s.map = null; } }
  }

  return {
    level: level, value: value, apply: apply,
    /* From the Options. A level sets every detail ; a detail changes alone. */
    set: function (k, v) { MFSettings.set(k, v); if (k === 'graphics') DETAILS.forEach((d) => MFSettings.set(d, 'auto')); apply(); },
  };
})();
