'use strict';
// All sound is synthesized live with WebAudio: no audio files needed.
const Snd = (() => {
  let ac = null, master, sfx, music, musicFilter, comp, noiseBuf, clipCurve, hardCurve;
  let muted = false;
  const S = { tempo: 118, step: 0, nextTime: 0, kicks: [], silentUntil: 0, mode: 'menu' };

  function curve(k) {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.15;
    const clip = ac.createWaveShaper(); clip.curve = curve(2.5);
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.75;
    comp.connect(clip); clip.connect(master); master.connect(ac.destination);
    sfx = ac.createGain(); sfx.gain.value = 0.9; sfx.connect(comp);
    musicFilter = ac.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 550; musicFilter.Q.value = 0.7;
    music = ac.createGain(); music.gain.value = 0.5;
    music.connect(musicFilter); musicFilter.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    clipCurve = curve(30); hardCurve = curve(120);
    S.nextTime = ac.currentTime + 0.05;
    setInterval(schedule, 25);
    setMode(S.mode);
  }

  function noise(t, dur, o = {}) {
    const { type = 'highpass', freq = 1000, q = 0.8, gain = 0.5, dest = sfx, attack = 0.002, freqEnd = null } = o;
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  function tone(t, dur, o = {}) {
    const { type = 'sine', f0 = 100, f1 = null, glide = null, gain = 0.5, dest = sfx, dist = 0, attack = 0.002 } = o;
    const osc = ac.createOscillator(); osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + (glide || dur));
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (dist) { const ws = ac.createWaveShaper(); ws.curve = dist > 1 ? hardCurve : clipCurve; osc.connect(ws); node = ws; }
    node.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  const now = () => ac.currentTime + 0.005;
  const safe = fn => (...a) => { if (!ac) return; try { fn(...a); } catch (e) { /* ignore audio errors */ } };

  const fx = {
    punch: safe(heavy => { const t = now();
      tone(t, heavy ? 0.28 : 0.12, { f0: heavy ? 150 : 220, f1: 40, gain: heavy ? 0.9 : 0.55, dist: 1 });
      noise(t, heavy ? 0.16 : 0.07, { type: 'bandpass', freq: heavy ? 900 : 1800, gain: heavy ? 0.6 : 0.4 }); }),
    block: safe(() => { const t = now();
      noise(t, 0.06, { type: 'highpass', freq: 3500, gain: 0.3 });
      tone(t, 0.06, { type: 'square', f0: 900, f1: 500, gain: 0.08 }); }),
    whoosh: safe(() => { const t = now(); noise(t, 0.2, { type: 'bandpass', freq: 400, freqEnd: 3200, q: 2, gain: 0.3, attack: 0.03 }); }),
    swing: safe(() => { const t = now(); noise(t, 0.25, { type: 'bandpass', freq: 250, freqEnd: 1400, q: 1.5, gain: 0.28, attack: 0.05 }); }),
    shot: safe(kind => { const t = now();
      if (kind === 'shotgun') { noise(t, 0.4, { type: 'lowpass', freq: 2500, freqEnd: 200, gain: 1 }); tone(t, 0.3, { f0: 90, f1: 30, gain: 0.8, dist: 1 }); }
      else if (kind === 'smg') { noise(t, 0.06, { type: 'highpass', freq: 1200, gain: 0.4 }); tone(t, 0.05, { f0: 160, f1: 60, gain: 0.3 }); }
      else { noise(t, 0.14, { type: 'lowpass', freq: 3500, freqEnd: 500, gain: 0.7 }); tone(t, 0.12, { f0: 130, f1: 45, gain: 0.6, dist: 1 }); } }),
    thud: safe(() => { const t = now(); tone(t, 0.35, { f0: 90, f1: 30, gain: 0.9, dist: 1 }); noise(t, 0.22, { type: 'lowpass', freq: 500, gain: 0.5 }); }),
    pickup: safe(() => { const t = now(); tone(t, 0.08, { type: 'square', f0: 300, f1: 600, gain: 0.12 }); noise(t + 0.06, 0.08, { type: 'highpass', freq: 4000, gain: 0.25 }); }),
    staticBurst: safe((dur = 0.4) => { const t = now(); noise(t, dur, { type: 'bandpass', freq: 2600, q: 0.4, gain: 0.35, attack: 0.01 }); }),
    glitch: safe(() => { const t = now(); for (let i = 0; i < 6; i++) tone(t + i * 0.03, 0.03, { type: 'square', f0: 200 + Math.random() * 2000, gain: 0.08 }); }),
    ko: safe(() => { const t = now(); tone(t, 1.3, { f0: 110, f1: 25, gain: 1, dist: 2 }); noise(t, 0.9, { type: 'lowpass', freq: 1500, freqEnd: 80, gain: 0.8 }); }),
    select: safe(() => { const t = now(); tone(t, 0.05, { type: 'square', f0: 330, gain: 0.07 }); }),
    confirm: safe(() => { const t = now(); tone(t, 0.18, { type: 'sawtooth', f0: 220, f1: 110, gain: 0.15, dist: 1 }); noise(t, 0.12, { type: 'highpass', freq: 2000, gain: 0.2 }); }),
    fight: safe(() => { const t = now(); tone(t, 0.6, { f0: 70, f1: 35, gain: 1, dist: 2 }); noise(t, 0.5, { type: 'bandpass', freq: 1800, q: 0.5, gain: 0.5 }); }),
    screech: safe(() => { const t = now(); for (let i = 0; i < 5; i++) noise(t + i * 0.12, 0.35, { type: 'bandpass', freq: 3000 + Math.random() * 3000, freqEnd: 7000, q: 12, gain: 0.25, attack: 0.02 }); tone(t, 1.6, { f0: 55, f1: 41, gain: 0.7, dist: 1, attack: 0.2 }); }),
    mosh: safe(() => { const t = now(); tone(t, 1.0, { f0: 60, f1: 28, gain: 1.2, dist: 2 }); noise(t, 0.7, { type: 'lowpass', freq: 900, freqEnd: 60, gain: 1 }); }),
    bassDrop: safe(() => { const t = now();
      tone(t, 2.2, { f0: 82, f1: 31, glide: 1.4, gain: 1.3, dist: 2 });
      tone(t, 1.6, { type: 'triangle', f0: 164, f1: 40, gain: 0.6, dist: 2 });
      noise(t, 1.2, { type: 'lowpass', freq: 1200, freqEnd: 50, gain: 1 }); }),
  };

  // ---------- Music: dark distorted rage beat ----------
  // 32 sixteenth-note steps (2 bars), looped. Second half of a 64-step cycle varies.
  const KICK  = [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 0,0,1,0, 0,1,0,0];
  const SNARE = [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0];
  const HAT   = [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,1,1, 1,0,1,0, 2,2,2,2];
  const BASS  = { 0: [41.2, 0.55], 10: [41.2, 0.3], 16: [49.0, 0.4], 19: [46.25, 0.3], 26: [36.7, 0.5], 29: [41.2, 0.2] };
  const LEAD  = [329.6,0,392,0, 466.2,0,392,0, 329.6,0,392,0, 493.9,0,466.2,0,
                 349.2,0,392,0, 466.2,0,587.3,0, 493.9,0,466.2,0, 392,0,349.2,0];

  function playStep(step, t) {
    const s = step % 32, alt = step >= 32;
    const spb = 60 / S.tempo / 4;
    if (t < S.silentUntil) return;
    if (KICK[s]) { tone(t, 0.3, { f0: 160, f1: 38, glide: 0.08, gain: 0.9, dest: music, dist: 1 }); S.kicks.push(t); if (S.kicks.length > 16) S.kicks.shift(); }
    if (SNARE[s]) { noise(t, 0.22, { type: 'bandpass', freq: 1800, q: 0.6, gain: 0.55, dest: music }); tone(t, 0.1, { type: 'triangle', f0: 240, f1: 160, gain: 0.25, dest: music }); }
    if (HAT[s] === 1) noise(t, 0.035, { type: 'highpass', freq: 8000, gain: 0.16, dest: music });
    if (HAT[s] === 2) for (let i = 0; i < 3; i++) noise(t + i * spb / 3, 0.025, { type: 'highpass', freq: 8500, gain: 0.13, dest: music });
    const b = BASS[s];
    if (b) { const f = alt && s >= 16 ? b[0] * 0.89 : b[0];
      tone(t, b[1] * 1.6, { f0: f * 2, f1: f, glide: 0.04, gain: 0.85, dest: music, dist: 2, attack: 0.005 }); }
    const n = LEAD[s];
    if (n && (alt || s < 24)) {
      const f = alt ? n * 0.5 : n;
      for (const det of [-6, 7]) {
        const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
        const flt = ac.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(2400, t); flt.frequency.exponentialRampToValueAtTime(500, t + spb * 2);
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 2.2);
        o.connect(flt); flt.connect(g); g.connect(music); o.start(t); o.stop(t + spb * 2.4);
      }
    }
  }

  function schedule() {
    if (!ac) return;
    if (S.nextTime < ac.currentTime - 0.25) S.nextTime = ac.currentTime + 0.05;
    const spb = 60 / S.tempo / 4;
    while (S.nextTime < ac.currentTime + 0.12) {
      try { playStep(S.step, S.nextTime); } catch (e) { /* ignore */ }
      S.nextTime += spb; S.step = (S.step + 1) % 64;
    }
  }

  function setMode(mode) {
    S.mode = mode;
    if (!ac) return;
    const t = ac.currentTime;
    S.tempo = mode === 'fight' ? 150 : 112;
    musicFilter.frequency.cancelScheduledValues(t);
    musicFilter.frequency.setValueAtTime(musicFilter.frequency.value, t);
    musicFilter.frequency.exponentialRampToValueAtTime(mode === 'fight' ? 16000 : 520, t + 0.4);
  }

  function silence(sec) {
    if (!ac) return;
    const t = ac.currentTime;
    S.silentUntil = t + sec;
    music.gain.cancelScheduledValues(t);
    music.gain.setValueAtTime(0.0001, t);
    music.gain.setValueAtTime(0.0001, t + sec);
    music.gain.linearRampToValueAtTime(0.5, t + sec + 0.05);
  }

  function beat() {
    if (!ac) return 0.4;
    const t = ac.currentTime; let last = -1;
    for (const k of S.kicks) if (k <= t) last = k;
    return last < 0 ? 0 : Math.max(0, 1 - (t - last) / 0.3);
  }

  function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.75; return muted; }

  return { init, fx, setMode, silence, beat, toggleMute, get muted() { return muted; } };
})();
