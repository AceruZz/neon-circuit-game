// ── Audio ──────────────────────────────────────────────────────────────
let audioCtx   = null;
let musicOn    = false;
let musicTimer = null;
let beatCount  = 0;

function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } else if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  if (!musicOn) startMusic();
}

function tone(freq, dur, type = 'square', vol = 0.07, delay = 0, freqEnd = null) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const g   = audioCtx.createGain();
  osc.type  = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(audioCtx.destination);
  osc.start(t); osc.stop(t + dur + 0.01);
}

function noise(dur, vol, delay = 0, hp = 0, lp = 20000) {
  if (!audioCtx) return;
  const t   = audioCtx.currentTime + delay;
  const sr  = audioCtx.sampleRate;
  const buf = audioCtx.createBuffer(1, Math.ceil(sr * dur), sr);
  const d   = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  let node = src;
  if (hp > 0) {
    const f = audioCtx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = hp;
    node.connect(f); node = f;
  }
  if (lp < 20000) {
    const f = audioCtx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lp;
    node.connect(f); node = f;
  }
  node.connect(g);
  g.connect(audioCtx.destination);
  src.start(t);
}

const sfxJump = () => {
  tone(260, 0.04, 'square', 0.06);
  tone(440, 0.07, 'square', 0.04, 0.02);
};
const sfxDeath = () => {
  tone(280, 0.05, 'sawtooth', 0.14);
  tone(140, 0.18, 'sawtooth', 0.10, 0.04);
  noise(0.28, 0.18, 0, 150);
};
const sfxCheckpoint = () => {
  [523, 659, 1047].forEach((f, i) => tone(f, 0.15, 'sine', 0.10, i * 0.1));
};
const sfxComplete = () => {
  [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'sine', 0.11, i * 0.09));
};
const sfxWin = () => {
  [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.32, 'sine', 0.12, i * 0.09));
};

const sfxPhase = () => {
  const up = phase === 'S';
  tone(up ? 880 : 440, 0.09, 'triangle', 0.08, 0, up ? 1320 : 300);
  noise(0.06, 0.05, 0, 3000);
};
const sfxDeny = () => {
  tone(160, 0.08, 'square', 0.06);
  tone(120, 0.08, 'square', 0.05, 0.06);
};
const sfxDash = () => {
  noise(0.14, 0.12, 0, 900);
  tone(600, 0.12, 'sawtooth', 0.05, 0, 1400);
};
const sfxWallJump = () => {
  tone(340, 0.05, 'square', 0.05);
  tone(520, 0.06, 'square', 0.04, 0.03);
};
const sfxRail = () => {
  tone(220, 0.18, 'sawtooth', 0.04, 0, 440);
  noise(0.18, 0.04, 0, 4000);
};
const sfxPound = () => {
  tone(90, 0.22, 'sawtooth', 0.14, 0, 40);
  noise(0.25, 0.2, 0, 60, 900);
};
const sfxBreak = () => {
  noise(0.35, 0.22, 0, 200);
  tone(180, 0.2, 'square', 0.07, 0, 60);
};
const sfxShard = () => {
  const f = 880 * Math.pow(1.0595, Math.min(combo, 24));  // pitch rises with Overcharge
  tone(f, 0.07, 'sine', 0.08);
  tone(f * 1.5, 0.09, 'sine', 0.05, 0.04);
};
const sfxStomp = () => {
  tone(300, 0.06, 'square', 0.08, 0, 120);
  noise(0.1, 0.1, 0, 400);
};

// Generative synth beat
const BPM      = 128;
const MS_BEAT  = 60000 / BPM;
const CM_SCALE = [130.8, 155.6, 174.6, 196.0, 233.1, 261.6, 311.1, 349.2];
const MELODY   = [261.6, 311.1, 349.2, 311.1, 261.6, 233.1, 196.0, 233.1];
let   mIdx     = 0;

function startMusic() {
  if (musicOn || !audioCtx) return;
  musicOn = true;
  let beat = 0;

  function tick() {
    if (!musicOn) return;
    // Bass drum
    if (beat % 4 === 0 || beat % 4 === 2) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(95, audioCtx.currentTime);
      o.frequency.exponentialRampToValueAtTime(38, audioCtx.currentTime + 0.14);
      g.gain.setValueAtTime(0.48, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
      o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.2);
    }
    // Snare
    if (beat % 4 === 1 || beat % 4 === 3) noise(0.09, 0.12, 0, 900);
    // Hi-hat
    noise(0.04, beat % 2 === 0 ? 0.04 : 0.09, 0, 6000);
    // Sub bass
    if (beat % 4 === 0) tone(CM_SCALE[0], 0.18, 'sawtooth', 0.12);
    if (beat % 4 === 2) tone(CM_SCALE[1], 0.12, 'sawtooth', 0.09);
    // Lead melody (every 4 beats)
    if (beat % 8 === 0) {
      tone(MELODY[mIdx % MELODY.length] * 2, 0.22, 'square', 0.055);
      mIdx++;
    }
    if (beat % 8 === 4) tone(MELODY[(mIdx + 2) % MELODY.length] * 2, 0.18, 'square', 0.045);
    // Arpeggiated chord stabs
    if (beat % 16 === 8) {
      [0, 2, 4].forEach((n, i) => tone(CM_SCALE[n] * 4, 0.08, 'square', 0.04, i * 0.06));
    }

    beat++;
    musicTimer = setTimeout(tick, MS_BEAT / 2); // 8th-note grid
  }
  tick();
}

function stopMusic() {
  musicOn = false;
  if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
}
