// Every sound is synthesized live with WebAudio: no audio files.
let ac = null, master, sfx, music, musicFilter, comp, noiseBuf, softCurve, hardCurve;
const S = { tempo: 112, step: 0, nextTime: 0, silentUntil: 0, mode: 'menu', vol: 0.8, mus: 0.5, on: false };

function curve(k) { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  master = ac.createGain(); master.gain.value = S.vol;
  comp.connect(master); master.connect(ac.destination);
  sfx = ac.createGain(); sfx.gain.value = 1; sfx.connect(comp);
  musicFilter = ac.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 500;
  music = ac.createGain(); music.gain.value = S.mus * 0.6;
  music.connect(musicFilter); musicFilter.connect(comp);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  softCurve = curve(25); hardCurve = curve(120);
  S.nextTime = ac.currentTime + 0.05;
  setInterval(schedule, 25);
  setMusicMode(S.mode);
}

export function setVolumes(vol, mus) {
  S.vol = vol; S.mus = mus;
  if (!ac) return;
  master.gain.value = vol; music.gain.value = mus * 0.6;
}

function noise(t, dur, o = {}) {
  const { type = 'highpass', freq = 1000, q = 0.8, gain = 0.5, dest = sfx, attack = 0.002, freqEnd = null } = o;
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest); src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
function tone(t, dur, o = {}) {
  const { type = 'sine', f0 = 100, f1 = null, glide = null, gain = 0.5, dest = sfx, dist = 0, attack = 0.002 } = o;
  const osc = ac.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(f0, t);
  if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + (glide || dur));
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = osc;
  if (dist) { const ws = ac.createWaveShaper(); ws.curve = dist > 1 ? hardCurve : softCurve; osc.connect(ws); node = ws; }
  node.connect(g); g.connect(dest); osc.start(t); osc.stop(t + dur + 0.05);
}
const now = () => ac.currentTime + 0.003;
const safe = fn => (...a) => { if (!ac) return; try { fn(...a); } catch (e) { /* ignore */ } };

// v = 0..1 loudness (distance falloff applied by caller)
export const sfxPlay = {
  shot: safe((kind, v = 1) => { const t = now();
    if (kind === 'shotgun') { noise(t, 0.5, { type: 'lowpass', freq: 3000, freqEnd: 150, gain: 1 * v }); tone(t, 0.35, { f0: 95, f1: 30, gain: 0.9 * v, dist: 2 }); }
    else if (kind === 'smg') { noise(t, 0.09, { type: 'bandpass', freq: 1800, q: 0.5, gain: 0.6 * v }); tone(t, 0.07, { f0: 170, f1: 60, gain: 0.45 * v, dist: 1 }); }
    else if (kind === 'rifle') { noise(t, 0.22, { type: 'lowpass', freq: 4000, freqEnd: 300, gain: 0.85 * v }); tone(t, 0.18, { f0: 120, f1: 38, gain: 0.8 * v, dist: 2 }); }
    else { noise(t, 0.18, { type: 'lowpass', freq: 3600, freqEnd: 400, gain: 0.75 * v }); tone(t, 0.14, { f0: 140, f1: 45, gain: 0.6 * v, dist: 1 }); } }),
  punch: safe((heavy, v = 1) => { const t = now(); tone(t, heavy ? 0.26 : 0.13, { f0: heavy ? 150 : 210, f1: 40, gain: (heavy ? 0.9 : 0.6) * v, dist: 1 }); noise(t, heavy ? 0.14 : 0.07, { type: 'bandpass', freq: heavy ? 900 : 1700, gain: 0.5 * v }); }),
  whiff: safe(() => { const t = now(); noise(t, 0.16, { type: 'bandpass', freq: 500, freqEnd: 2400, q: 1.6, gain: 0.18, attack: 0.03 }); }),
  flesh: safe((v = 1) => { const t = now(); noise(t, 0.09, { type: 'lowpass', freq: 900, gain: 0.5 * v }); tone(t, 0.08, { f0: 180, f1: 90, gain: 0.25 * v }); }),
  head: safe(() => { const t = now(); tone(t, 0.12, { type: 'triangle', f0: 1900, gain: 0.25 }); tone(t + 0.02, 0.1, { type: 'triangle', f0: 2600, gain: 0.15 }); }),
  hitmark: safe(() => { const t = now(); tone(t, 0.04, { type: 'square', f0: 1200, gain: 0.06 }); }),
  ric: safe((v = 1) => { const t = now(); noise(t, 0.08, { type: 'highpass', freq: 3000, gain: 0.25 * v }); tone(t, 0.12, { type: 'triangle', f0: 2400, f1: 1200, gain: 0.05 * v }); }),
  click: safe(() => { const t = now(); noise(t, 0.03, { type: 'highpass', freq: 4000, gain: 0.3 }); }),
  reload: safe(() => { const t = now(); noise(t, 0.05, { type: 'highpass', freq: 2500, gain: 0.35 }); noise(t + 0.45, 0.06, { type: 'bandpass', freq: 1500, gain: 0.4 }); tone(t + 0.48, 0.05, { type: 'square', f0: 300, gain: 0.08 }); noise(t + 0.9, 0.05, { type: 'highpass', freq: 3000, gain: 0.35 }); }),
  pickup: safe(() => { const t = now(); noise(t, 0.06, { type: 'bandpass', freq: 1200, gain: 0.4 }); tone(t + 0.04, 0.06, { type: 'square', f0: 260, gain: 0.07 }); noise(t + 0.12, 0.05, { type: 'highpass', freq: 3500, gain: 0.3 }); }),
  step: safe((v = 1) => { const t = now(); noise(t, 0.05, { type: 'lowpass', freq: 500, gain: 0.12 * v }); }),
  land: safe(() => { const t = now(); noise(t, 0.12, { type: 'lowpass', freq: 400, gain: 0.35 }); }),
  ui: safe(() => { const t = now(); tone(t, 0.04, { type: 'square', f0: 420, gain: 0.05 }); }),
  uiOk: safe(() => { const t = now(); tone(t, 0.16, { type: 'sawtooth', f0: 200, f1: 100, gain: 0.12, dist: 1 }); noise(t, 0.1, { type: 'highpass', freq: 2500, gain: 0.15 }); }),
  beep: safe(hi => { const t = now(); tone(t, 0.15, { type: 'square', f0: hi ? 880 : 440, gain: 0.08 }); }),
  horn: safe(() => { const t = now(); tone(t, 0.7, { f0: 70, f1: 35, gain: 1, dist: 2 }); noise(t, 0.5, { type: 'bandpass', freq: 1600, q: 0.5, gain: 0.4 }); }),
  ko: safe(() => { const t = now(); tone(t, 1.3, { f0: 110, f1: 25, gain: 1, dist: 2 }); noise(t, 0.9, { type: 'lowpass', freq: 1500, freqEnd: 80, gain: 0.7 }); }),
  money: safe(() => { const t = now(); [1320, 1760, 2640].forEach((f, i) => tone(t + i * 0.06, 0.18, { type: 'triangle', f0: f, gain: 0.09 })); }),
  hurt: safe(() => { const t = now(); tone(t, 0.18, { type: 'sawtooth', f0: 160, f1: 90, gain: 0.12 }); }),
  screech: safe(() => { const t = now(); for (let i = 0; i < 5; i++) noise(t + i * 0.1, 0.35, { type: 'bandpass', freq: 3000 + Math.random() * 3000, freqEnd: 7000, q: 12, gain: 0.22, attack: 0.02 }); tone(t, 1.6, { f0: 55, f1: 41, gain: 0.7, dist: 1, attack: 0.2 }); }),
  bassDrop: safe(() => { const t = now(); tone(t, 2.2, { f0: 82, f1: 31, glide: 1.4, gain: 1.3, dist: 2 }); tone(t, 1.6, { type: 'triangle', f0: 164, f1: 40, gain: 0.6, dist: 2 }); noise(t, 1.2, { type: 'lowpass', freq: 1200, freqEnd: 50, gain: 1 }); }),
  glitch: safe(() => { const t = now(); for (let i = 0; i < 10; i++) tone(t + i * 0.03, 0.03, { type: 'square', f0: 200 + Math.random() * 2400, gain: 0.07 }); noise(t, 0.8, { type: 'bandpass', freq: 2600, q: 0.4, gain: 0.3 }); }),
  impact: safe(() => { const t = now(); tone(t, 1.0, { f0: 60, f1: 28, gain: 1.2, dist: 2 }); noise(t, 0.7, { type: 'lowpass', freq: 900, freqEnd: 60, gain: 1 }); }),
  whoosh: safe(() => { const t = now(); noise(t, 0.5, { type: 'bandpass', freq: 300, freqEnd: 3000, q: 1.2, gain: 0.4, attack: 0.15 }); }),
};

// ---------- music ----------
const KICK  = [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,1, 0,0,0,0, 0,0,1,0, 0,1,0,0];
const SNARE = [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0];
const HAT   = [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,1,1, 1,0,1,0, 2,2,2,2];
const BASS  = { 0: [41.2, 0.55], 10: [41.2, 0.3], 16: [49.0, 0.4], 19: [46.25, 0.3], 26: [36.7, 0.5], 29: [41.2, 0.2] };
const LEAD  = [329.6,0,392,0, 466.2,0,392,0, 329.6,0,392,0, 493.9,0,466.2,0, 349.2,0,392,0, 466.2,0,587.3,0, 493.9,0,466.2,0, 392,0,349.2,0];

function playStep(step, t) {
  if (t < S.silentUntil || S.mode === 'off') return;
  const s = step % 32, alt = step >= 32, spb = 60 / S.tempo / 4;
  if (KICK[s]) tone(t, 0.3, { f0: 160, f1: 38, glide: 0.08, gain: 0.9, dest: music, dist: 1 });
  if (SNARE[s]) { noise(t, 0.22, { type: 'bandpass', freq: 1800, q: 0.6, gain: 0.5, dest: music }); }
  if (HAT[s] === 1) noise(t, 0.035, { type: 'highpass', freq: 8000, gain: 0.14, dest: music });
  if (HAT[s] === 2) for (let i = 0; i < 3; i++) noise(t + i * spb / 3, 0.025, { type: 'highpass', freq: 8500, gain: 0.12, dest: music });
  const b = BASS[s];
  if (b) { const f = alt && s >= 16 ? b[0] * 0.89 : b[0]; tone(t, b[1] * 1.6, { f0: f * 2, f1: f, glide: 0.04, gain: 0.8, dest: music, dist: 2, attack: 0.005 }); }
  const n = LEAD[s];
  if (n && (alt || s < 24)) {
    const f = alt ? n * 0.5 : n;
    for (const det of [-6, 7]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      const flt = ac.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(2200, t); flt.frequency.exponentialRampToValueAtTime(450, t + spb * 2);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 2.2);
      o.connect(flt); flt.connect(g); g.connect(music); o.start(t); o.stop(t + spb * 2.4);
    }
  }
}
function schedule() {
  if (!ac) return;
  if (S.nextTime < ac.currentTime - 0.25) S.nextTime = ac.currentTime + 0.05;
  const spb = 60 / S.tempo / 4;
  while (S.nextTime < ac.currentTime + 0.12) { try { playStep(S.step, S.nextTime); } catch (e) { /* */ } S.nextTime += spb; S.step = (S.step + 1) % 64; }
}
export function setMusicMode(mode) {
  S.mode = mode;
  if (!ac) return;
  const t = ac.currentTime;
  S.tempo = mode === 'fight' ? 150 : 108;
  musicFilter.frequency.cancelScheduledValues(t);
  musicFilter.frequency.setValueAtTime(Math.max(60, musicFilter.frequency.value), t);
  musicFilter.frequency.exponentialRampToValueAtTime(mode === 'fight' ? 9000 : 480, t + 0.5);
  music.gain.setValueAtTime(mode === 'fight' ? S.mus * 0.35 : S.mus * 0.6, t);
}
export function silence(sec) { if (!ac) return; S.silentUntil = ac.currentTime + sec; }
