/* =====================================================================
 * Myths Fight — contrib-glb.js
 * The 3D models of the contributions (docs/28): reads a .glb file, brings it to the ways of the game, puts together animations that came in several files, and says what is wrong with it.
 * The limits are those of the models of the game, measured on 2027-01-01 (175 creatures, 46 buildings). Shared by the workshop (js3d/forge-ui.js) and the merge (tools/contribution.js). It draws nothing.
 * ===================================================================== */
const MFContribGlb = (function () {
  const LIMITS = { creature: { tris: 9000, materials: 10, joints: 110 }, place: { tris: 30000, materials: 8 }, image: 1024, bytes: 3 * 1048576 };   // « à équilibrer »
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }, WIDE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  const KNOWN = ['KHR_mesh_quantization', 'KHR_materials_emissive_strength', 'KHR_texture_transform'], KEEP = ['KHR_materials_emissive_strength'];   // what js3d/vendor/GLTFLoader.js reads and the game uses
  const list = (v) => (Array.isArray(v) ? v : []), pad = (n) => (n + 3) & ~3;
  class Bad extends Error {}
  const T = (s, ...v) => v.reduce((t, x, i) => t.split('{' + i + '}').join(x), typeof tr === 'function' ? tr(s) : s);

  /* bytes: Uint8Array → { j: the description, bin: the numbers }. */
  function parse(bytes) {
    const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 20 || d.getUint32(0, true) !== 0x46546C67 || d.getUint32(4, true) !== 2) throw new Bad(T('Ce fichier n\'est pas un .glb (glTF 2.0 binaire).'));
    let j = null, bin = new Uint8Array(0);
    for (let p = 12; p + 8 <= bytes.length;) { const n = d.getUint32(p, true), kind = d.getUint32(p + 4, true); if (p + 8 + n > bytes.length) throw new Bad(T('Ce fichier est coupé.')); const part = bytes.subarray(p + 8, p + 8 + n); if (kind === 0x4E4F534A && !j) { try { j = JSON.parse(new TextDecoder().decode(part)); } catch (e) { throw new Bad(T('Ce fichier est abîmé.')); } } else if (kind === 0x004E4942 && !bin.length) bin = part; p += 8 + pad(n); }
    if (!j || typeof j !== 'object') throw new Bad(T('Ce fichier est abîmé.'));
    if (list(j.buffers).length > 1 || list(j.buffers).some((b) => b.uri) || list(j.images).some((i) => i.uri !== undefined)) throw new Bad(T('Ses images ou ses nombres sont dans d\'autres fichiers. Exportez tout dans un seul .glb.'));
    const odd = list(j.extensionsRequired).filter((e) => KNOWN.indexOf(e) < 0); if (odd.length) throw new Bad(T('Le jeu ne lit pas cette compression : {0}. Exportez sans elle.', odd.join(', ')));
    for (const v of list(j.bufferViews)) if (!(v.byteLength >= 0) || (v.byteOffset || 0) + v.byteLength > bin.length) throw new Bad(T('Ce fichier est abîmé.'));
    for (const a of list(j.accessors)) { const v = list(j.bufferViews)[a.bufferView], one = SIZE[a.type] * WIDE[a.componentType]; if (a.sparse || !one || !(a.count > 0) || !v || (a.byteOffset || 0) + (a.count - 1) * (v.byteStride || one) + one > v.byteLength) throw new Bad(T('Ce fichier est abîmé.')); }
    return { j: j, bin: bin };
  }
  /* The numbers of an accessor, tightly packed. */
  function raw(g, i) {
    const a = g.j.accessors[i], v = g.j.bufferViews[a.bufferView], one = SIZE[a.type] * WIDE[a.componentType], step = v.byteStride || one, from = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Uint8Array(a.count * one);
    for (let k = 0; k < a.count; k++) out.set(g.bin.subarray(from + k * step, from + k * step + one), k * one); return out;
  }
  const floats = (g, i) => { const a = g.j.accessors[i], b = raw(g, i); if (a.componentType === 5126) return new Float32Array(b.buffer); const A = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535] }[a.componentType]; return Float32Array.from(new A[0](b.buffer), (x) => Math.max(-1, x / A[1])); };

  /* A new file with only what is used. pictures: index of an image → { bytes, mime }, for those that change. */
  function build(g, pictures) {
    const j = JSON.parse(JSON.stringify(g.j)), parts = [], views = [], acc = [], seen = new Map(); let at = 0;
    const view = (bytes, more) => { const v = Object.assign({ buffer: 0, byteOffset: at, byteLength: bytes.length }, more); parts.push([at, bytes]); at += pad(bytes.length); return views.push(v) - 1; };
    const keep = (i) => { if (seen.has(i)) return seen.get(i); const a = JSON.parse(JSON.stringify(g.j.accessors[i])), v = g.j.bufferViews[a.bufferView], bytes = raw(g, i), one = SIZE[a.type] * WIDE[a.componentType], odd = v.target === 34962 && one % 4;   // an attribute starts every 4 bytes
      let data = bytes; if (odd) { const step = pad(one); data = new Uint8Array(a.count * step); for (let k = 0; k < a.count; k++) data.set(bytes.subarray(k * one, k * one + one), k * step); }
      a.bufferView = view(data, Object.assign({}, v.target ? { target: v.target } : {}, odd ? { byteStride: pad(one) } : {})); delete a.byteOffset; const n = acc.push(a) - 1; seen.set(i, n); return n; };
    for (const m of list(j.meshes)) for (const p of list(m.primitives)) { for (const k of Object.keys(p.attributes)) p.attributes[k] = keep(p.attributes[k]); if (p.indices !== undefined) p.indices = keep(p.indices); for (const t of list(p.targets)) for (const k of Object.keys(t)) t[k] = keep(t[k]); }
    for (const s of list(j.skins)) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = keep(s.inverseBindMatrices);
    for (const a of list(j.animations)) for (const s of a.samplers) { s.input = keep(s.input); s.output = keep(s.output); }
    list(j.images).forEach((im, i) => { const p = pictures && pictures[i], v = g.j.bufferViews[im.bufferView]; im.bufferView = view(p ? p.bytes : g.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); if (p) im.mimeType = p.mime; });
    j.accessors = acc; j.bufferViews = views; j.buffers = [{ byteLength: at }]; for (const k of ['accessors', 'bufferViews', 'images', 'textures', 'samplers', 'animations', 'skins']) if (j[k] && !j[k].length) delete j[k];
    const bin = new Uint8Array(at); for (const [o, b] of parts) bin.set(b, o);
    let text = new TextEncoder().encode(JSON.stringify(j)); const tl = pad(text.length), out = new Uint8Array(12 + 8 + tl + 8 + at).fill(0x20, 20, 20 + tl), d = new DataView(out.buffer);
    d.setUint32(0, 0x46546C67, true); d.setUint32(4, 2, true); d.setUint32(8, out.length, true); d.setUint32(12, tl, true); d.setUint32(16, 0x4E4F534A, true); out.set(text, 20); d.setUint32(20 + tl, at, true); d.setUint32(24 + tl, 0x004E4942, true); out.set(bin, 28 + tl);
    return out;
  }

  /* The ways of the game: flat colours, no relief in pictures, nothing shiny, no camera nor lamp. */
  function strip(g) {
    const j = g.j, used = {};
    for (const m of list(j.materials)) {
      for (const k of ['normalTexture', 'occlusionTexture']) delete m[k]; const p = m.pbrMetallicRoughness = m.pbrMetallicRoughness || {}; delete p.metallicRoughnessTexture; p.metallicFactor = 0; p.roughnessFactor = 1;
      if (!list(m.emissiveFactor).some((v) => v > 0)) { delete m.emissiveTexture; delete m.emissiveFactor; }
      for (const e of Object.keys(m.extensions || {})) if (KEEP.indexOf(e) < 0) delete m.extensions[e]; else used[e] = 1; if (m.extensions && !Object.keys(m.extensions).length) delete m.extensions;
      for (const t of [p.baseColorTexture, m.emissiveTexture]) if (t && t.extensions) { if (t.extensions.KHR_texture_transform) used.KHR_texture_transform = 1; }
    }
    for (const m of list(j.meshes)) for (const p of list(m.primitives)) for (const k of Object.keys(p.attributes)) if (k === 'TANGENT' || /^TEXCOORD_[1-9]/.test(k)) delete p.attributes[k];
    for (const n of list(j.nodes)) { delete n.camera; if (n.extensions) delete n.extensions; } for (const k of ['cameras', 'extensions', 'extras']) delete j[k];
    if (list(j.extensionsUsed).indexOf('KHR_mesh_quantization') >= 0) used.KHR_mesh_quantization = 1;
    const ext = Object.keys(used); if (ext.length) j.extensionsUsed = ext; else delete j.extensionsUsed; if (used.KHR_mesh_quantization) j.extensionsRequired = ['KHR_mesh_quantization']; else delete j.extensionsRequired;
    // pictures nobody looks at any more
    const tex = [], images = []; const turn = (t) => { if (!t) return; const old = j.textures[t.index], k = tex.findIndex((x) => x.was === t.index); if (k >= 0) { t.index = k; return; } let im = images.indexOf(old.source); if (im < 0) im = images.push(old.source) - 1; t.index = tex.push({ was: t.index, t: Object.assign({}, old, { source: im }) }) - 1; };
    for (const m of list(j.materials)) { turn(m.pbrMetallicRoughness.baseColorTexture); turn(m.emissiveTexture); }
    j.textures = tex.map((x) => { const t = x.t; delete t.extensions; return t; }); j.images = images.map((i) => j.images[i]); return g;
  }
  /* recode(bytes, mime, opaque, size) → { bytes, mime }: draws a picture again, no larger than `size` (the browser does it, js3d/forge-ui.js). */
  async function tidy(g, recode) {
    strip(g); const see = {}; for (const m of list(g.j.materials)) { const t = m.pbrMetallicRoughness.baseColorTexture; if (t && m.alphaMode && m.alphaMode !== 'OPAQUE') see[g.j.textures[t.index].source] = true; if (t) m.extras = Object.assign({}, m.extras, { mfDisplayTexture: true }); }   // shown as painted, like the creatures of the game (prepareUnitScene, js3d/render3d.js)
    const pics = {}; for (let i = 0; i < g.j.images.length; i++) { const im = g.j.images[i], v = g.j.bufferViews[im.bufferView], bytes = g.bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); pics[i] = await recode(bytes, im.mimeType || 'image/png', !see[i], LIMITS.image); }
    return parse(build(g, pics));
  }

  /* --- Animations --- */
  const bare = (s) => String(s || '').toLowerCase().replace(/^.*[:|]/, '').replace(/[^a-z0-9]/g, '');
  /* Adds to `g` the animations of another file made on the same skeleton: bones are recognised by their names. named: their name when the file has only one. → how many came */
  function join(g, more, named) {
    const by = {}; list(g.j.nodes).forEach((n, i) => { const b = bare(n.name); if (b && by[b] === undefined) by[b] = i; }); let came = 0, chunks = [], at = g.bin.length; g.j.animations = list(g.j.animations); at = pad(at);
    const bring = (i, done) => { if (done.has(i)) return done.get(i); const a = Object.assign({}, more.j.accessors[i]), b = raw(more, i); delete a.byteOffset; a.bufferView = g.j.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: b.length }) - 1; chunks.push([at, b]); at += pad(b.length); const n = g.j.accessors.push(a) - 1; done.set(i, n); return n; };
    const done = new Map(), all = list(more.j.animations);
    for (const a of all) {
      const ch = list(a.channels).map((c) => ({ c: c, to: by[bare((more.j.nodes[c.target.node] || {}).name)] })).filter((x) => x.to !== undefined); if (ch.length < Math.max(1, list(a.channels).length * 0.6)) continue;   // another skeleton
      const samplers = [], channels = ch.map((x) => { const s = a.samplers[x.c.sampler]; return { sampler: samplers.push({ input: bring(s.input, done), output: bring(s.output, done), interpolation: s.interpolation || 'LINEAR' }) - 1, target: { node: x.to, path: x.c.target.path } }; });
      let name = all.length === 1 && named ? named : a.name || named || 'Clip'; while (g.j.animations.some((o) => o.name === name)) name += '2'; g.j.animations.push({ name: name, channels: channels, samplers: samplers }); came++;
    }
    if (chunks.length) { const bin = new Uint8Array(at); bin.set(g.bin); for (const [o, b] of chunks) bin.set(b, o); g.bin = bin; } return came;
  }
  const length = (g, a) => a.samplers.reduce((t, s) => { const f = floats(g, s.input); return Math.max(t, f[f.length - 1]); }, 0);
  const moves = (g, a) => a.channels.some((c) => { if (c.target.path === 'weights') return true; const s = a.samplers[c.sampler], f = floats(g, s.output), n = SIZE[g.j.accessors[s.output].type]; for (let i = n; i < f.length; i++) if (Math.abs(f[i] - f[i % n]) > 1e-3) return true; return false; });
  /* Which animation is which, from their names: idle, walk, attack, death. */
  const LIKE = { idle: /idle|repos|stand|breath|wait/, walk: /walk|marche|run|trot|fly|swim|slither|move|locomot/, attack: /attack|attaque|bite|strike|slash|punch|shoot|throw|cast|hit|swing|thrust|fire|claw/, death: /death|mort|die|dying|dead|fall/ };
  function guess(names) { const o = {}, left = names.slice(); for (const k in LIKE) { const exact = left.findIndex((n) => bare(n) === k), i = exact >= 0 ? exact : left.findIndex((n) => LIKE[k].test(String(n).toLowerCase())); if (i >= 0) o[k] = left.splice(i, 1)[0]; } return o; }
  /* A walk that goes forward slides in the game: what its root gains from the first to the last image is taken back, evenly. → true when something was. */
  function stay(g, name) {
    const a = list(g.j.animations).find((x) => x.name === name); if (!a) return false; let did = false;
    for (const c of a.channels) { if (c.target.path !== 'translation') continue; const s = a.samplers[c.sampler], A = g.j.accessors[s.output]; if (A.componentType !== 5126 || s.interpolation === 'CUBICSPLINE') continue; const t = floats(g, s.input), f = floats(g, s.output), n = t.length, T0 = t[0], all = t[n - 1] - T0, far = [0, 1, 2].map((k) => f[(n - 1) * 3 + k] - f[k]); let wide = 1e-6; for (let i = 0; i < n * 3; i++) wide = Math.max(wide, Math.abs(f[i] - f[i % 3]));
      if (!(all > 0) || Math.hypot(far[0], far[1], far[2]) < 0.6 * wide || Math.hypot(far[0], far[1], far[2]) < 1e-3) continue; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] -= far[k] * (t[i] - T0) / all;
      const b = new Uint8Array(f.buffer), at = pad(g.bin.length), bin = new Uint8Array(at + b.length); bin.set(g.bin); bin.set(b, at); g.bin = bin; s.output = g.j.accessors.push({ bufferView: g.j.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: b.length }) - 1, componentType: 5126, count: n, type: 'VEC3' }) - 1; did = true; }
    return did;
  }

  const tris = (g) => { const inst = {}; for (const n of list(g.j.nodes)) if (n.mesh !== undefined) inst[n.mesh] = (inst[n.mesh] || 0) + 1; return list(g.j.meshes).reduce((t, m, i) => t + (inst[i] || 0) * list(m.primitives).reduce((s, p) => s + (p.mode === undefined || p.mode === 4 ? (p.indices !== undefined ? g.j.accessors[p.indices].count : g.j.accessors[p.attributes.POSITION].count) / 3 : 0), 0), 0); };
  /* clips: { idle: name in the file… }. → { bad: what stops it, facts } */
  function check(g, place, clips, bytes) {
    const B = place ? LIMITS.place : LIMITS.creature, j = g.j, bad = [], n = Math.round(tris(g)), m = list(j.materials).length, joints = list(j.skins).reduce((t, s) => Math.max(t, s.joints.length), 0), names = list(j.animations).map((a) => a.name || ''), c = clips || guess(names);
    if (!n) bad.push(T('Ce fichier ne contient aucune forme.')); if (n > B.tris) bad.push(T('{0} triangles : il en faut {1} au plus. Demandez un modèle plus simple, en mode low poly.', n, B.tris)); if (m > B.materials) bad.push(T('{0} matières : il en faut {1} au plus.', m, B.materials));
    if (bytes > LIMITS.bytes) bad.push(T('{0} Mo : il en faut {1} au plus.', (bytes / 1048576).toFixed(1), LIMITS.bytes / 1048576));
    if (!place) {
      if (!joints) bad.push(T('Il n\'a pas de squelette.')); else if (joints > B.joints) bad.push(T('{0} os : il en faut {1} au plus.', joints, B.joints));
      const WHAT = { idle: T('repos'), walk: T('marche'), attack: T('attaque'), death: T('mort') }; for (const k in WHAT) { const a = list(j.animations).find((x) => x.name === c[k]); if (!a || !c[k]) bad.push(T('Il manque l\'animation : {0}.', WHAT[k])); else if (!moves(g, a)) bad.push(T('L\'animation « {0} » ne bouge pas.', a.name)); }
    }
    return { bad: bad, facts: { tris: n, materials: m, joints: joints, bytes: bytes || 0, clips: names.map((x, i) => ({ name: x, dur: Math.round(length(g, j.animations[i]) * 100) / 100 })) }, clips: c };
  }
  /* Bones a shot may leave from, the likely ones first. */
  const bones = (g) => { const s = list(g.j.skins)[0]; if (!s) return []; const l = s.joints.map((i) => (g.j.nodes[i] || {}).name || '').filter(Boolean), w = (n) => { const b = n.toLowerCase(); return /launch|muzzle/.test(b) ? 0 : /hand/.test(b) && /right|[._]r\b|\br[._]/.test(b) && !/thumb|index|finger|pinky|ring|middle/.test(b) ? 1 : /hand/.test(b) && !/thumb|index|finger|pinky|ring|middle/.test(b) ? 2 : /mouth|jaw|head/.test(b) ? 3 : 4; }; return l.map((n, i) => [w(n), i, n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]); };

  return { LIMITS: LIMITS, Bad: Bad, parse: parse, build: build, strip: strip, tidy: tidy, join: join, guess: guess, stay: stay, check: check, bones: bones };
})();
if (typeof module !== 'undefined') module.exports = MFContribGlb;
