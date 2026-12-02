// SOLMARINA audio — all sound is synthesized with WebAudio inside this file:
// engine hum that follows RPM, tyre squeal, checkpoint chime, crash thud.
// No audio files, no network. Silent until the player first presses a key.
let actx = null;
let engineOsc = null;
let engineGain = null;
let noiseSrc = null;
let noiseGain = null;
let muted = false;

export function ensureAudio() {
  if (actx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    actx = new AC();
    engineOsc = actx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    engineGain = actx.createGain();
    engineGain.gain.value = 0;
    const filter = actx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(actx.destination);
    engineOsc.start();
    // Tyre-noise buffer (white noise, looped, gain-driven).
    const len = actx.sampleRate * 1;
    const buf = actx.createBuffer(1, len, actx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    noiseSrc = actx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;
    const bp = actx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    noiseGain = actx.createGain();
    noiseGain.gain.value = 0;
    noiseSrc.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(actx.destination);
    noiseSrc.start();
  } catch {
    actx = null;
  }
}

// Call every frame while racing: rpm 1400..8000, speed m/s, drifting bool.
export function updateEngine(rpm, speed, drifting) {
  if (!actx || muted) return;
  const t = actx.currentTime;
  engineOsc.frequency.setTargetAtTime(50 + rpm / 22, t, 0.05);
  engineGain.gain.setTargetAtTime(speed > 1 ? 0.045 + speed * 0.0012 : 0, t, 0.08);
  noiseGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.05);
}

export function chime() {
  if (!actx || muted) return;
  const t = actx.currentTime;
  for (const [freq, when] of [[880, 0], [1318, 0.09]]) {
    const o = actx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.12, t + when);
    g.gain.exponentialRampToValueAtTime(0.001, t + when + 0.35);
    o.connect(g);
    g.connect(actx.destination);
    o.start(t + when);
    o.stop(t + when + 0.4);
  }
}

export function crashThud() {
  if (!actx || muted) return;
  const t = actx.currentTime;
  const o = actx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(35, t + 0.3);
  const g = actx.createGain();
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g);
  g.connect(actx.destination);
  o.start(t);
  o.stop(t + 0.4);
}

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = 0;
  if (noiseGain) noiseGain.gain.value = 0;
  return muted;
}
