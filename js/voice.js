/* =====================================================================
 * Myths Fight — voice.js
 * The voice call of a conversation (docs/26 « Appels »). The voices go straight from one browser to each of the others (WebRTC), encrypted: the server only helps them find each other (server/line.mjs), through js/talks.js.
 * Everyone sees the same list, in order of arrival: whoever came later calls those who were there before. Without a microphone, the player only listens.
 * ===================================================================== */
const MFVoice = (function () {
  const TRIES = 3, LOUD = 0.012, LINGER = 350;   // new attempts between two browsers ; level above which someone speaks ; ms the sign stays after that
  let id = '', mic = null, ice = null, muted = false, deaf = '', failed = '', at = 0, begun = 0, changed = () => {}, ended = () => {};   // id: conversation of the call, '' without one ; deaf: why there is no microphone ; begun: number of the call, so that a late answer of an older one is dropped
  const peers = new Map();   // key → { name, pc, el, state: '' | 'on' | 'lost', tries, early: candidates before the description, turn: promise, loud }

  const send = (key, data) => MFTalks.tell({ t: 'to', key: key, data: data });
  function close(key) { const p = peers.get(key); if (!p) return; peers.delete(key); p.pc.onicecandidate = p.pc.ontrack = p.pc.onconnectionstatechange = null; p.pc.close(); p.el.srcObject = null; }
  function make(key, name, first) {
    const pc = new RTCPeerConnection({ iceServers: ice }), p = { name: name, pc: pc, el: new Audio(), state: '', tries: 0, early: [], turn: Promise.resolve(), loud: 0, first: first }; peers.set(key, p); p.el.autoplay = true; p.el.muted = MFTalks.muted(name);
    pc.onicecandidate = (e) => { if (e.candidate) send(key, { ice: e.candidate.toJSON() }); };
    pc.ontrack = (e) => { p.el.srcObject = e.streams[0] || new MediaStream([e.track]); p.el.play().catch(() => {}); };
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'connected') { p.state = 'on'; p.tries = 0; } else if (s === 'failed') { p.state = 'lost'; if (first && p.tries++ < TRIES) { p.state = ''; pc.restartIce(); offer(key, p); } } else if (s === 'disconnected') p.state = ''; changed(); };
    if (first) { if (mic) pc.addTrack(mic.getAudioTracks()[0], mic); else pc.addTransceiver('audio', { direction: 'recvonly' }); }
    return p;
  }
  /* What concerns one browser is done in order. */
  const queue = (p, f) => { p.turn = p.turn.then(f).catch((e) => { if (p.pc.connectionState !== 'closed') console.warn('[voix]', e.message); }); return p.turn; };
  const offer = (key, p) => queue(p, async () => { await p.pc.setLocalDescription(await p.pc.createOffer()); send(key, { sdp: p.pc.localDescription.sdp, type: 'offer' }); });
  function from(m) {
    if (!id || !m.data) return; const d = m.data; let p = peers.get(m.key); if (!p) { if (d.type !== 'offer') return; const w = (MFTalks.call(id) || { who: [] }).who.find((o) => o.key === m.key); if (!w) return; p = make(m.key, w.name, false); }
    queue(p, async () => {
      if (d.sdp) {
        await p.pc.setRemoteDescription({ type: d.type, sdp: d.sdp }); for (const c of p.early.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
        if (d.type === 'offer') { if (mic && !p.pc.getSenders().some((s) => s.track)) { const t = p.pc.getTransceivers()[0]; if (t) { t.direction = 'sendrecv'; await t.sender.replaceTrack(mic.getAudioTracks()[0]); } } await p.pc.setLocalDescription(await p.pc.createAnswer()); send(m.key, { sdp: p.pc.localDescription.sdp, type: 'answer' }); }
      } else if (d.ice) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.ice).catch(() => {}); else p.early.push(d.ice); }
    });
  }
  /* The list of the call has changed. */
  function sync() {
    if (!id || !ice) return; const c = MFTalks.call(id), who = c ? c.who : [], me = who.findIndex((w) => w.key === MFTalks.key()); if (me < 0) return;
    for (const key of [...peers.keys()]) if (!who.some((w) => w.key === key)) close(key);
    who.forEach((w, i) => { if (i < me && !peers.has(w.key)) offer(w.key, make(w.key, w.name, true)); }); changed();
  }

  async function join(where) {
    if (id === where) return; if (id) hang(); const n = ++begun; id = where; at = Date.now(); muted = false; deaf = ''; failed = ''; ice = null; changed();
    const [m, r] = await Promise.all([navigator.mediaDevices ? navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch((e) => e) : new Error('none'), MFAccount.ask('ice', {})]);
    if (n !== begun || id !== where) { if (m.getTracks) m.getTracks().forEach((t) => t.stop()); return; }
    if (m.getTracks) mic = m; else deaf = m.name === 'NotAllowedError' ? 'refused' : 'none';
    ice = r.ice || [{ urls: 'stun:stun.cloudflare.com:3478' }]; enter(false); changed();
  }
  const enter = (again) => MFTalks.tell(Object.assign({ t: 'call', again: again, mute: muted }, MFTalks.where(id))) || again || stop('line');
  /* `why`: it was not the player who put an end to it. */
  function stop(why) {
    if (!id) return; const was = id; begun++; id = ''; for (const key of [...peers.keys()]) close(key); if (mic) mic.getTracks().forEach((t) => t.stop()); mic = null; ice = null; ended(was, why || ''); changed();
  }
  function hang() { if (!id) return; MFTalks.tell({ t: 'hang' }); stop(''); }

  return {
    /* changed(): something to draw again ; ended(id, why): '' when the player hung up. */
    init: function (opts) { changed = opts.changed; ended = opts.ended; window.addEventListener('pagehide', () => hang()); },
    /* What js/talks.js hears for the call. */
    heard: function (what, m) {
      if (what === 'mutes') for (const p of peers.values()) p.el.muted = MFTalks.muted(p.name);
      if (what === 'from') from(m); else if (what === 'bye') stop(m.why || 'out'); else if (what === 'call' && m === id) sync();
      else if (what === 'line' && id && ice && MFTalks.open()) { for (const key of [...peers.keys()]) close(key); enter(true); }   // back after a cut, under another key: everyone is called again
      else if (what === 'line' && id && !MFAccount.name()) stop('out');
    },
    join: join, hang: hang, on: () => id, since: () => at, deaf: () => deaf, muted: () => muted || !!deaf,
    mute: function (v) { if (!id || deaf) return; muted = !!v; if (mic) mic.getAudioTracks()[0].enabled = !muted; MFTalks.tell({ t: 'mute', on: muted }); changed(); },
    /* Of another player: '' while their browser is being reached, 'on', or 'lost'. */
    state: (key) => (peers.get(key) || { state: '' }).state,
    /* The keys of those who are speaking. Asked a few times a second. */
    speaking: function (now) {
      const l = []; for (const [key, p] of peers) { let v = 0; for (const r of p.pc.getReceivers()) for (const s of r.getSynchronizationSources ? r.getSynchronizationSources() : []) v = Math.max(v, s.audioLevel || 0); if (v > LOUD) p.loud = now; if (p.loud && now - p.loud < LINGER) l.push(key); } return l;
    },
    debug: () => peers,
  };
})();
