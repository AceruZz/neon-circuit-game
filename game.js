'use strict';

/* =====================================================================
   NEON CIRCUIT — Cyberpunk Precision Platformer
   ===================================================================== */

// ── Canvas ─────────────────────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = 900, H = 500;

// ── Physics constants ──────────────────────────────────────────────────
const GRAV      = 0.58;
const MAX_FALL  = 16;
const P_W       = 22;   // player width
const P_H       = 28;   // player height
const P_SPEED   = 4.8;
const JUMP_F    = -13.5;
const COYOTE_T  = 8;    // coyote-time frames
const JBUF_T    = 8;    // jump-buffer frames
const SPIKE_W   = 20;
const SPIKE_H   = 18;

// ── State ──────────────────────────────────────────────────────────────
let state      = 'menu'; // menu | playing | paused | complete | win
let levelIdx   = 0;
let timer      = 0;      // frames elapsed this attempt
let deaths     = 0;
let frameCount = 0;
let checkpointPos = null; // {x, y} – stored as player.y spawn position

let bestTimes = [null, null, null]; // frames
try {
  const s = localStorage.getItem('neonCircuit_v2');
  if (s) bestTimes = JSON.parse(s);
} catch(e) {}

function saveBest() {
  try { localStorage.setItem('neonCircuit_v2', JSON.stringify(bestTimes)); } catch(e) {}
}

// ── Input ──────────────────────────────────────────────────────────────
const keys    = {};
const pressed = {};

window.addEventListener('keydown', e => {
  if (!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  if (['Space','ArrowUp','KeyW','ArrowLeft','ArrowRight','ArrowDown',
       'KeyA','KeyD','KeyS','Enter','Escape','KeyP','KeyR','KeyM'].includes(e.code)) {
    e.preventDefault();
  }
  // feed jump buffer
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    player.jBuf = JBUF_T;
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
function clearPressed() { for (const k in pressed) delete pressed[k]; }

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
  if (hp > 0) {
    const f = audioCtx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = hp;
    src.connect(f); f.connect(g);
  } else { src.connect(g); }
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

// ── Particles ──────────────────────────────────────────────────────────
let particles = [];

class Particle {
  constructor(x, y, vx, vy, color, life, size = 3) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.color = color;
    this.life = life; this.maxLife = life;
    this.size = size;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    this.vy += 0.13;
    return --this.life > 0;
  }
  draw(camX) {
    const a = this.life / this.maxLife;
    const s = this.size * a;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.shadowBlur = 8; ctx.shadowColor = this.color;
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - camX - s / 2, this.y - s / 2, s, s);
    ctx.restore();
  }
}

function burst(x, y, colors, count = 22, upBias = 1.5) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 1.5 + Math.random() * 5.5;
    particles.push(new Particle(
      x, y,
      Math.cos(ang) * spd,
      Math.sin(ang) * spd - upBias,
      colors[Math.floor(Math.random() * colors.length)],
      22 + Math.random() * 22,
      2.5 + Math.random() * 3.5
    ));
  }
}

const DEATH_COLORS = ['#ff00ff', '#00ffff', '#ff2266', '#ffffff', '#8800ff', '#ffcc00'];
const CP_COLORS    = ['#ffd700', '#ffee88', '#ffffff', '#ffaa00'];

function spawnCheckpointFX(x, y) {
  for (let i = 0; i < 20; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
    const spd = 1 + Math.random() * 4;
    particles.push(new Particle(x, y, Math.cos(ang)*spd, Math.sin(ang)*spd,
      CP_COLORS[Math.floor(Math.random() * CP_COLORS.length)], 30 + Math.random()*18, 4));
  }
}

// ── Camera ─────────────────────────────────────────────────────────────
const cam = { x: 0, tx: 0 };

function updateCamera(playerX, levelWidth) {
  cam.tx = playerX + P_W / 2 - W / 2;
  cam.tx = Math.max(0, Math.min(cam.tx, levelWidth - W));
  cam.x += (cam.tx - cam.x) * 0.12;
}

// ── Screen shake ───────────────────────────────────────────────────────
let shakeAmt = 0, shakeX = 0, shakeY = 0;

function tickShake() {
  if (shakeAmt > 0) {
    shakeX = (Math.random() - 0.5) * shakeAmt * 0.9;
    shakeY = (Math.random() - 0.5) * shakeAmt * 0.9;
    shakeAmt *= 0.82;
    if (shakeAmt < 0.3) shakeAmt = 0;
  } else { shakeX = shakeY = 0; }
}

// ── Disappearing Platform ──────────────────────────────────────────────
class DispPlatform {
  constructor(cfg) {
    this.x = cfg.x; this.y = cfg.y;
    this.w = cfg.w; this.h = cfg.h || 20;
    this.delay     = cfg.delay || 55;
    this.respawnIn = 200;
    this.isDisp    = true;
    this.reset();
  }
  reset() { this.timer = 0; this.gone = false; this.respawnT = 0; }
  get active() { return !this.gone; }
  update() {
    if (this.gone) {
      if (++this.respawnT >= this.respawnIn) this.reset();
      return;
    }
    if (this.timer > 0 && ++this.timer >= this.delay) {
      this.gone = true; this.respawnT = 0;
    }
  }
  triggerFall() { if (this.timer === 0) this.timer = 1; }
  draw(camX) {
    if (this.gone) return;
    const flashing = this.timer > 0 && Math.floor(frameCount / 4) % 2 === 1;
    const alpha = this.timer > 0 ? Math.max(0.25, 1 - this.timer / this.delay * 0.7) : 1;
    ctx.globalAlpha = flashing ? 0.25 : alpha;
    drawPlatform(this.x, this.y, this.w, this.h, camX, '#2a1200', '#ff8800');
    ctx.globalAlpha = 1;
  }
}

// ── Laser ──────────────────────────────────────────────────────────────
class LaserObj {
  constructor(cfg) {
    this.x      = cfg.x;
    this.y      = cfg.y || 0;
    this.dir    = cfg.dir || 'v';   // 'v' = vertical (from y=0 to platform), 'h' = horizontal
    this.len    = cfg.len;           // for 'v': height of beam; for 'h': width
    this.onTime = cfg.onTime  || 55;
    this.offTime= cfg.offTime || 65;
    this.offset = cfg.offset  || 0;
    this.timer  = this.offset;
    this.active = false;

    if (this.dir === 'v') { this.bw = 8; this.bh = this.len; }
    else                  { this.bw = this.len; this.bh = 8;  }
  }
  update() {
    this.timer++;
    this.active = (this.timer % (this.onTime + this.offTime)) < this.onTime;
  }
  // collision rect
  get rect() { return { x: this.x, y: this.y, w: this.bw, h: this.bh }; }

  draw(camX) {
    const sx = this.x - camX;
    const sy = this.y;
    const phase = this.timer % (this.onTime + this.offTime);
    const timeToOn = (this.onTime + this.offTime) - phase;
    ctx.save();

    if (this.dir === 'v') {
      // Emitter boxes top and bottom
      ctx.shadowBlur = 12; ctx.shadowColor = '#00ffcc';
      ctx.fillStyle = '#007755';
      ctx.fillRect(sx - 5, sy - 6, this.bw + 10, 7);
      ctx.fillRect(sx - 5, sy + this.len - 2, this.bw + 10, 7);

      if (this.active) {
        // Beam
        const grd = ctx.createLinearGradient(sx, sy, sx + this.bw, sy);
        grd.addColorStop(0,   'rgba(0,255,200,0.3)');
        grd.addColorStop(0.5, 'rgba(0,255,200,1.0)');
        grd.addColorStop(1,   'rgba(0,255,200,0.3)');
        ctx.shadowBlur = 22; ctx.shadowColor = '#00ffcc';
        ctx.fillStyle = grd;
        ctx.fillRect(sx, sy, this.bw, this.len);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(sx + 2, sy, this.bw - 4, this.len);
      } else if (timeToOn < 35) {
        // Warning pulse
        const w = (Math.sin(frameCount * 0.35) * 0.5 + 0.5) * 0.35;
        ctx.globalAlpha = w;
        ctx.fillStyle = '#00ffcc';
        ctx.fillRect(sx, sy, this.bw, this.len);
      }
    } else {
      // Horizontal laser
      ctx.shadowBlur = 12; ctx.shadowColor = '#00ffcc';
      ctx.fillStyle = '#007755';
      ctx.fillRect(sx - 7, sy - 5, 8, this.bh + 10);
      ctx.fillRect(sx + this.len - 1, sy - 5, 8, this.bh + 10);

      if (this.active) {
        const grd = ctx.createLinearGradient(sx, sy, sx, sy + this.bh);
        grd.addColorStop(0,   'rgba(0,255,200,0.3)');
        grd.addColorStop(0.5, 'rgba(0,255,200,1.0)');
        grd.addColorStop(1,   'rgba(0,255,200,0.3)');
        ctx.shadowBlur = 22; ctx.shadowColor = '#00ffcc';
        ctx.fillStyle = grd;
        ctx.fillRect(sx, sy, this.len, this.bh);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(sx, sy + 2, this.len, this.bh - 4);
      } else if (timeToOn < 35) {
        const w = (Math.sin(frameCount * 0.35) * 0.5 + 0.5) * 0.35;
        ctx.globalAlpha = w;
        ctx.fillStyle = '#00ffcc';
        ctx.fillRect(sx, sy, this.len, this.bh);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

// ── Level builder ──────────────────────────────────────────────────────
function buildLevel(def) {
  return {
    name:        def.name,
    width:       def.width,
    bgColors:    def.bgColors,
    spawn:       def.spawn,
    exit:        def.exit,
    checkpoints: def.checkpoints.map(c => ({ ...c, triggered: false })),
    platforms:   def.platforms.map(p => ({ ...p, h: p.h || 20 })),
    spikes:      def.spikes || [],
    dispPlatforms: (def.dispPlatforms || []).map(d => new DispPlatform(d)),
    lasers:        (def.lasers || []).map(l => new LaserObj(l)),
  };
}

function resetLevel(level) {
  for (const cp of level.checkpoints) cp.triggered = false;
  for (const dp of level.dispPlatforms) dp.reset();
  for (const l  of level.lasers) { l.timer = l.offset; l.active = false; }
}

// ── Level definitions ──────────────────────────────────────────────────
const LEVEL_DEFS = [
  /* ════════════════════════════════════════════════════════
     LEVEL 1 ─ BOOT SEQUENCE
     Introduces basic jumps + a spike gauntlet
     ════════════════════════════════════════════════════════ */
  {
    name: 'BOOT SEQUENCE',
    width: 2800,
    bgColors: ['#050008', '#0d0025', '#050012'],
    spawn: { x: 80, y: 382 },
    exit:  { x: 2670, y: 290 },
    checkpoints: [
      { x: 1255, y: 340 }
    ],
    platforms: [
      { x: 0,    y: 410, w: 300 },   // Start pad
      { x: 345,  y: 395, w: 90  },   // First hop
      { x: 485,  y: 375, w: 90  },   // Step up
      { x: 620,  y: 390, w: 220 },   // Spike platform
      { x: 890,  y: 375, w: 100 },   // After spikes
      { x: 1040, y: 355, w: 90  },
      { x: 1160, y: 340, w: 220 },   // Checkpoint
      { x: 1430, y: 315, w: 80  },   // Ascending stairs
      { x: 1560, y: 290, w: 80  },
      { x: 1690, y: 265, w: 80  },
      { x: 1820, y: 275, w: 180 },   // Breather
      { x: 2050, y: 285, w: 80  },   // Gap run
      { x: 2175, y: 285, w: 80  },
      { x: 2305, y: 282, w: 80  },
      { x: 2435, y: 285, w: 80  },
      { x: 2560, y: 290, w: 220 },   // Exit pad
    ],
    spikes: [
      { x: 690, y: 390 },
      { x: 722, y: 390 },
      { x: 754, y: 390 },
    ],
    dispPlatforms: [],
    lasers: [],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 2 ─ CIRCUIT BREACH
     Adds disappearing platforms + vertical lasers
     ════════════════════════════════════════════════════════ */
  {
    name: 'CIRCUIT BREACH',
    width: 3200,
    bgColors: ['#000510', '#001535', '#000a20'],
    spawn: { x: 80, y: 352 },
    exit:  { x: 3050, y: 235 },
    checkpoints: [
      { x: 1255, y: 295 },
      { x: 2325, y: 235 },
    ],
    platforms: [
      { x: 0,    y: 380, w: 230 },   // Start
      { x: 280,  y: 360, w: 90  },
      { x: 420,  y: 335, w: 90  },
      { x: 560,  y: 355, w: 90  },
      { x: 700,  y: 325, w: 90  },
      { x: 850,  y: 345, w: 120 },
      { x: 1030, y: 315, w: 90  },
      { x: 1170, y: 295, w: 220 },   // Checkpoint 1
      // Disappearing zone → solid
      { x: 1800, y: 278, w: 120 },
      { x: 1980, y: 258, w: 80  },
      { x: 2120, y: 240, w: 80  },
      { x: 2240, y: 235, w: 220 },   // Checkpoint 2
      // Laser zone
      { x: 2500, y: 248, w: 100 },
      { x: 2660, y: 248, w: 100 },
      { x: 2820, y: 248, w: 100 },
      { x: 2980, y: 242, w: 240 },   // Exit pad
    ],
    spikes: [
      { x: 292, y: 360 },
      { x: 432, y: 335 },
      { x: 712, y: 325 },
      { x: 862, y: 345 },
      { x: 894, y: 345 },
      { x: 1042, y: 315 },
    ],
    dispPlatforms: [
      { x: 1550, y: 308, w: 72, delay: 58 },
      { x: 1662, y: 292, w: 72, delay: 58 },
      { x: 1774, y: 310, w: 72, delay: 58 },
    ],
    lasers: [
      // Vertical barrier between post-cp2 platforms
      { dir: 'v', x: 2594, y: 0, len: 248, onTime: 52, offTime: 58, offset: 0  },
      { dir: 'v', x: 2754, y: 0, len: 248, onTime: 52, offTime: 58, offset: 55 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 3 ─ CORE MELTDOWN
     Full gauntlet: dense spikes, fast lasers, disp. platforms
     ════════════════════════════════════════════════════════ */
  {
    name: 'CORE MELTDOWN',
    width: 3700,
    bgColors: ['#080000', '#1a0008', '#0a0004'],
    spawn: { x: 80, y: 337 },
    exit:  { x: 3580, y: 232 },
    checkpoints: [
      { x: 1455, y: 260 },
      { x: 2720, y: 240 },
    ],
    platforms: [
      { x: 0,    y: 365, w: 190 },   // Start
      { x: 240,  y: 345, w: 65  },
      { x: 355,  y: 320, w: 65  },
      { x: 470,  y: 345, w: 65  },
      { x: 585,  y: 305, w: 65  },
      { x: 700,  y: 335, w: 65  },
      { x: 820,  y: 300, w: 80  },
      { x: 955,  y: 280, w: 80  },
      { x: 1090, y: 300, w: 80  },
      { x: 1225, y: 268, w: 80  },
      { x: 1380, y: 260, w: 170 },   // Checkpoint 1
      // Laser gauntlet
      { x: 1625, y: 288, w: 75  },
      { x: 1780, y: 268, w: 75  },
      { x: 1935, y: 288, w: 75  },
      { x: 2080, y: 262, w: 130 },   // Safe zone
      // Disappearing bridges
      { x: 2450, y: 248, w: 120 },   // Solid after disps
      // Checkpoint 2
      { x: 2640, y: 240, w: 200 },
      // Final gauntlet (small platforms w/ spikes)
      { x: 2910, y: 252, w: 68  },
      { x: 3040, y: 232, w: 68  },
      { x: 3170, y: 252, w: 68  },
      { x: 3305, y: 228, w: 68  },
      { x: 3460, y: 240, w: 250 },   // Exit pad
    ],
    spikes: [
      { x: 250,  y: 345 },
      { x: 282,  y: 345 },
      { x: 365,  y: 320 },
      { x: 480,  y: 345 },
      { x: 596,  y: 305 },
      { x: 710,  y: 335 },
      { x: 830,  y: 300 },
      { x: 965,  y: 280 },
      { x: 1100, y: 300 },
      { x: 1235, y: 268 },
      // Final gauntlet spikes (left-edge on each small platform)
      { x: 2915, y: 252 },
      { x: 3045, y: 232 },
      { x: 3175, y: 252 },
      { x: 3310, y: 228 },
    ],
    dispPlatforms: [
      { x: 2260, y: 270, w: 66, delay: 44 },
      { x: 2362, y: 254, w: 66, delay: 44 },
    ],
    lasers: [
      { dir: 'v', x: 1618, y: 0, len: 288, onTime: 42, offTime: 48, offset: 0  },
      { dir: 'v', x: 1773, y: 0, len: 268, onTime: 42, offTime: 48, offset: 45 },
      { dir: 'v', x: 1928, y: 0, len: 288, onTime: 42, offTime: 48, offset: 22 },
    ],
  },
];

// Build runtime level objects
const levels = LEVEL_DEFS.map(buildLevel);
let currentLevel = null;

// ── Player ─────────────────────────────────────────────────────────────
const player = {
  x: 80, y: 350,
  vx: 0, vy: 0,
  onGround: false,
  coyoteT: 0,
  jBuf: 0,
  facing: 1,
  legAnim: 0,
  blinkT: 0,
  dead: false,
  deathT: 0,
  respawning: false, // brief invincibility after respawn

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.onGround = false;
    this.coyoteT = 0; this.jBuf = 0;
    this.dead = false; this.deathT = 0;
    this.facing = 1; this.legAnim = 0;
    this.respawning = true;
  },

  update(level) {
    this.blinkT++;
    if (this.respawning && this.blinkT % 6 === 0) {
      // count 30 frames of respawn invincibility
      if (this.blinkT > 30) this.respawning = false;
    }

    if (this.dead) {
      this.deathT++;
      if (this.deathT === 55) {
        deaths++;
        const cp = checkpointPos;
        const rx = cp ? cp.x : level.spawn.x;
        const ry = cp ? cp.y : level.spawn.y;
        this.reset(rx, ry);
        this.blinkT = 0;
        for (const dp of level.dispPlatforms) dp.reset();
        particles = particles.filter(p => p.life > 5); // clean old particles
      }
      return;
    }

    // ─ Horizontal input
    let dx = 0;
    if (keys['ArrowLeft']  || keys['KeyA']) dx = -1;
    if (keys['ArrowRight'] || keys['KeyD']) dx = 1;
    if (dx !== 0) this.facing = dx;
    this.vx = dx * P_SPEED;

    // ─ Gravity
    this.vy = Math.min(this.vy + GRAV, MAX_FALL);

    // ─ Variable-height jump
    if (this.vy < -4 && !(keys['Space'] || keys['ArrowUp'] || keys['KeyW'])) {
      this.vy += 0.7; // early-release cuts apex
    }

    // ─ Jump
    if (this.jBuf > 0 && this.coyoteT > 0) {
      this.vy = JUMP_F;
      this.coyoteT = 0; this.jBuf = 0;
      sfxJump();
    }
    if (this.jBuf > 0) this.jBuf--;

    // ─ Horizontal move + collision
    this.x += this.vx;
    this.resolveX(level);

    // ─ Vertical move + collision
    this.y += this.vy;
    this.onGround = false;
    this.resolveY(level);

    // ─ Coyote time
    if (this.onGround) this.coyoteT = COYOTE_T;
    else if (this.coyoteT > 0) this.coyoteT--;

    // ─ Leg animation
    if (this.onGround && dx !== 0) this.legAnim += 0.28;

    // ─ Level bounds
    if (this.x < 0) { this.x = 0; this.vx = 0; }
    if (this.x + P_W > level.width) { this.x = level.width - P_W; this.vx = 0; }

    // ─ Fall into void
    if (this.y > H + 120) this.die();

    if (this.respawning) return; // skip hazards during grace period

    // ─ Spike collisions
    for (const s of level.spikes) {
      if (this.overlaps(s.x, s.y - SPIKE_H, SPIKE_W, SPIKE_H)) { this.die(); return; }
    }

    // ─ Laser collisions
    for (const laser of level.lasers) {
      if (laser.active && this.overlaps(laser.x, laser.y, laser.bw, laser.bh)) { this.die(); return; }
    }

    // ─ Checkpoint triggers
    for (const cp of level.checkpoints) {
      if (!cp.triggered && this.overlaps(cp.x - 12, cp.y - 44, 34, 54)) {
        cp.triggered = true;
        checkpointPos = { x: cp.x, y: cp.y - P_H };
        spawnCheckpointFX(cp.x + 10, cp.y - 22);
        sfxCheckpoint();
      }
    }

    // ─ Exit trigger
    const ex = level.exit;
    if (this.overlaps(ex.x - 22, ex.y - 52, 54, 64)) {
      triggerComplete();
    }
  },

  resolveX(level) {
    const all = allSolids(level);
    for (const p of all) {
      if (this.overlaps(p.x, p.y, p.w, p.h)) {
        if (this.vx > 0) { this.x = p.x - P_W; }
        else              { this.x = p.x + p.w; }
        this.vx = 0;
      }
    }
  },

  resolveY(level) {
    const all = allSolids(level);
    for (const p of all) {
      if (this.overlaps(p.x, p.y, p.w, p.h)) {
        if (this.vy >= 0) {
          this.y = p.y - P_H;
          this.vy = 0;
          this.onGround = true;
          if (p.isDisp) p.triggerFall();
        } else {
          this.y = p.y + p.h;
          this.vy = 0;
        }
      }
    }
  },

  overlaps(rx, ry, rw, rh) {
    return this.x < rx + rw && this.x + P_W > rx &&
           this.y < ry + rh && this.y + P_H > ry;
  },

  die() {
    if (this.dead || this.respawning) return;
    this.dead = true; this.deathT = 0;
    burst(this.x + P_W / 2, this.y + P_H / 2, DEATH_COLORS);
    sfxDeath();
    shakeAmt = 18;
  },

  draw() {
    if (this.dead) return;

    // Flicker during respawn grace
    if (this.respawning && Math.floor(frameCount / 4) % 2 === 1) return;

    const px = Math.round(this.x - cam.x);
    const py = Math.round(this.y);

    ctx.save();

    // ─ Antenna
    ctx.shadowBlur = 12; ctx.shadowColor = '#ff00ff';
    ctx.fillStyle = '#cc00cc';
    ctx.fillRect(px + 10, py - 4, 2, 4);
    ctx.fillStyle = '#ff00ff';
    ctx.beginPath();
    ctx.arc(px + 11, py - 6, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // ─ Head shell
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#111128';
    ctx.fillRect(px + 4, py + 1, 14, 8);
    ctx.strokeStyle = '#00bfff'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 4.75, py + 1.75, 12.5, 6.5);

    // ─ Visor
    const blink = this.blinkT % 145 < 6;
    ctx.shadowBlur = blink ? 0 : 16;
    ctx.shadowColor = '#00ffff';
    ctx.fillStyle = blink ? '#00080f' : '#00e5ff';
    ctx.fillRect(px + 6, py + 3, 10, 4);
    if (!blink) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(px + 7, py + 3, 3, 2);
    }

    // ─ Body
    ctx.shadowBlur = 10; ctx.shadowColor = '#0055aa';
    ctx.fillStyle = '#181830';
    ctx.fillRect(px + 2, py + 9, 18, 17);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#00bfff'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 2.75, py + 9.75, 16.5, 15.5);

    // Body panel details
    ctx.strokeStyle = 'rgba(0,191,255,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 5, py + 14); ctx.lineTo(px + 17, py + 14);
    ctx.moveTo(px + 5, py + 19); ctx.lineTo(px + 17, py + 19);
    ctx.stroke();

    // ─ Energy core (chest)
    ctx.shadowBlur = 14; ctx.shadowColor = '#ff00ff';
    ctx.fillStyle = '#ff00ff';
    ctx.beginPath();
    ctx.arc(px + 11, py + 22, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,200,255,0.6)';
    ctx.beginPath();
    ctx.arc(px + 10, py + 21, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // ─ Thruster glow when airborne
    if (!this.onGround && this.vy > 0) {
      const tg = Math.min(1, this.vy / MAX_FALL);
      ctx.shadowBlur = 18 * tg; ctx.shadowColor = '#8800ff';
      ctx.fillStyle = `rgba(136,0,255,${0.35 * tg})`;
      ctx.fillRect(px + 5, py + 26, 5, 4 * tg);
      ctx.fillRect(px + 12, py + 26, 5, 4 * tg);
    }

    // ─ Legs
    ctx.shadowBlur = 0;
    const legOff = this.onGround ? Math.sin(this.legAnim) * 5 : 0;
    ctx.fillStyle = '#22224a';
    ctx.fillRect(px + 4,  py + 25, 6, 3 + legOff);
    ctx.fillRect(px + 12, py + 25, 6, 3 - legOff);
    ctx.shadowBlur = 4; ctx.shadowColor = '#00bfff';
    ctx.fillStyle = '#00bfff';
    ctx.fillRect(px + 4,  py + 26, 6, 1.5);
    ctx.fillRect(px + 12, py + 26, 6, 1.5);

    ctx.restore();
  }
};

// Get all currently solid platforms (including non-gone disp platforms)
function allSolids(level) {
  return [
    ...level.platforms,
    ...level.dispPlatforms.filter(d => !d.gone),
  ];
}

// ── Drawing helpers ─────────────────────────────────────────────────────
function drawPlatform(x, y, w, h, camX, body = '#150528', edge = '#7700ff') {
  const sx = x - camX;
  ctx.save();
  ctx.fillStyle = body;
  ctx.fillRect(sx, y, w, h);
  // Top neon edge
  ctx.shadowBlur = 10; ctx.shadowColor = edge;
  ctx.fillStyle  = edge;
  ctx.fillRect(sx, y, w, 3);
  // Side trim
  ctx.shadowBlur = 4;
  ctx.fillStyle  = edge + '66';
  ctx.fillRect(sx,     y + 3, 2, h - 3);
  ctx.fillRect(sx + w - 2, y + 3, 2, h - 3);
  // Circuit tick marks
  ctx.shadowBlur = 0;
  ctx.strokeStyle = edge + '28'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let tx = sx + 22; tx < sx + w - 10; tx += 32) {
    ctx.moveTo(tx, y + 5); ctx.lineTo(tx, y + h - 2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSpike(x, y, camX) {
  const sx = x - camX;
  ctx.save();
  ctx.shadowBlur = 14; ctx.shadowColor = '#ff2266';
  ctx.fillStyle  = '#ff2266';
  ctx.beginPath();
  ctx.moveTo(sx,             y);
  ctx.lineTo(sx + SPIKE_W / 2, y - SPIKE_H);
  ctx.lineTo(sx + SPIKE_W, y);
  ctx.closePath();
  ctx.fill();
  // Highlight facet
  ctx.fillStyle = 'rgba(255,120,160,0.6)';
  ctx.beginPath();
  ctx.moveTo(sx + 4, y);
  ctx.lineTo(sx + SPIKE_W / 2, y - SPIKE_H + 5);
  ctx.lineTo(sx + 7, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCheckpoint(cp, camX) {
  const sx = cp.x - camX;
  const sy = cp.y;
  const pulse = Math.sin(frameCount * 0.09) * 0.35 + 0.65;
  ctx.save();
  // Pole
  ctx.fillStyle = cp.triggered ? '#886600' : '#333355';
  ctx.fillRect(sx + 7, sy - 42, 6, 42);
  // Orb
  ctx.shadowBlur   = cp.triggered ? 22 * pulse : 8;
  ctx.shadowColor  = cp.triggered ? '#ffd700' : '#5555aa';
  ctx.fillStyle    = cp.triggered ? `rgba(255,215,0,${pulse})` : '#555588';
  ctx.beginPath();
  ctx.arc(sx + 10, sy - 46, 9, 0, Math.PI * 2);
  ctx.fill();
  if (cp.triggered) {
    ctx.fillStyle = 'rgba(255,255,200,0.75)';
    ctx.beginPath();
    ctx.arc(sx + 8, sy - 49, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Radiating rings
    ctx.strokeStyle = `rgba(255,215,0,${0.3 * pulse})`;
    ctx.lineWidth   = 1.5;
    [14, 20, 28].forEach((r, i) => {
      ctx.globalAlpha = Math.max(0, pulse - i * 0.3);
      ctx.beginPath();
      ctx.arc(sx + 10, sy - 46, r, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawExit(exit, camX) {
  const sx = exit.x - camX;
  const sy = exit.y;
  const t  = frameCount * 0.045;
  const hue = (frameCount * 1.5) % 360;

  ctx.save();
  // Outer glow rings
  for (let r = 38; r >= 8; r -= 6) {
    const a = ((38 - r) / 38) * 0.25 * (Math.sin(t + r) * 0.3 + 0.7);
    ctx.fillStyle = `hsla(${hue},100%,60%,${a})`;
    ctx.beginPath();
    ctx.arc(sx, sy - 28, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Core
  ctx.shadowBlur = 28; ctx.shadowColor = `hsl(${hue},100%,70%)`;
  ctx.fillStyle  = `hsl(${hue},100%,75%)`;
  ctx.beginPath();
  ctx.arc(sx, sy - 28, 11, 0, Math.PI * 2);
  ctx.fill();
  // Inner white
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(sx, sy - 28, 5, 0, Math.PI * 2);
  ctx.fill();
  // Label
  ctx.shadowBlur = 0;
  ctx.fillStyle  = 'rgba(255,255,255,0.85)';
  ctx.font       = 'bold 9px Orbitron, monospace';
  ctx.textAlign  = 'center';
  ctx.fillText('EXIT', sx, sy - 4);
  ctx.restore();
}

// ── Background rendering ────────────────────────────────────────────────
// Simple seedable pseudo-RNG (same buildings every frame)
function buildingRng(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967295; };
}

function drawBuildings(parallaxX, colorStr, minH, maxH, seed) {
  const rng = buildingRng(seed);
  const BW  = 55;
  const offX = parallaxX % BW;
  const startI = Math.floor(parallaxX / BW) - 1;
  const count  = Math.ceil(W / BW) + 4;

  ctx.save();
  ctx.fillStyle = colorStr;

  for (let i = startI; i < startI + count; i++) {
    // Advance RNG consistently for this building index
    let rSeed = buildingRng(seed + i * 7919);
    const bh = minH + rSeed() * (maxH - minH);
    const bw = 35 + rSeed() * 25;
    const sx = (i - startI) * BW - offX;

    ctx.fillRect(sx, H - bh, bw, bh);

    // Lit windows
    if (rSeed() > 0.35) {
      const wc = `rgba(0,200,255,${0.04 + rSeed() * 0.09})`;
      for (let wy = H - bh + 12; wy < H - 12; wy += 14) {
        for (let wx = sx + 5; wx < sx + bw - 8; wx += 10) {
          if (rSeed() > 0.45) {
            ctx.fillStyle = wc;
            ctx.fillRect(wx, wy, 5, 6);
            ctx.fillStyle = colorStr;
          }
        }
      }
    }
  }
  ctx.restore();
}

function drawBackground(level, camX) {
  const c = level.bgColors;
  // Sky
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, c[0]);
  grad.addColorStop(1, c[1] || c[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Neon horizon glow
  const hGrad = ctx.createLinearGradient(0, H * 0.65, 0, H);
  hGrad.addColorStop(0, 'transparent');
  hGrad.addColorStop(1, 'rgba(80,0,180,0.18)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, W, H);

  // Far buildings
  drawBuildings(camX * 0.12, 'rgba(14,0,36,0.75)', 170, 310, 3141);
  // Mid buildings
  drawBuildings(camX * 0.30, 'rgba(10,0,28,0.9)',  120, 250, 2718);

  // Grid overlay
  ctx.save();
  ctx.strokeStyle = 'rgba(90,0,180,0.08)';
  ctx.lineWidth   = 1;
  const gSize = 58;
  const gOffX = camX * 0.18 % gSize;
  for (let x = -gOffX; x < W; x += gSize) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += gSize)       { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
}

// ── HUD ────────────────────────────────────────────────────────────────
function drawHUD(level) {
  ctx.save();
  ctx.shadowBlur = 8;

  // Level name (top-left)
  ctx.textAlign = 'left';
  ctx.shadowColor = '#00ffff'; ctx.fillStyle = '#00ffff';
  ctx.font = 'bold 12px Orbitron, monospace';
  ctx.fillText(`LV${levelIdx + 1}: ${level.name}`, 12, 24);

  // Timer (top-center)
  const sec = (timer / 60).toFixed(2);
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ffffff'; ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Orbitron, monospace';
  ctx.fillText(`${sec}s`, W / 2, 28);

  // Deaths (top-right)
  ctx.textAlign = 'right';
  ctx.shadowColor = '#ff2266'; ctx.fillStyle = '#ff2266';
  ctx.font = 'bold 12px Orbitron, monospace';
  ctx.fillText(`✕ ${deaths}`, W - 12, 24);

  // Controls hint (bottom)
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '9px Rajdhani, sans-serif';
  ctx.fillText('WASD / Arrows — Move & Jump  |  ESC — Pause  |  R — Restart', W / 2, H - 8);

  ctx.restore();
}

// ── Menu screen ─────────────────────────────────────────────────────────
let menuHover = -1;

function drawMenu() {
  // Background
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#030006');
  grad.addColorStop(1, '#0e0028');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Far buildings
  drawBuildings(frameCount * 0.18, 'rgba(14,0,36,0.6)', 160, 310, 3141);
  drawBuildings(frameCount * 0.08, 'rgba(8,0,24,0.85)', 110, 240, 2718);

  // Grid
  ctx.save();
  ctx.strokeStyle = 'rgba(80,0,160,0.10)'; ctx.lineWidth = 1;
  const g = 58;
  const ox = frameCount * 0.15 % g;
  for (let x = -ox; x < W; x += g) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += g)   { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();

  const t = frameCount * 0.04;
  ctx.textAlign = 'center';

  // Title — NEON
  ctx.save();
  ctx.shadowBlur = 35 + Math.sin(t) * 12; ctx.shadowColor = '#aa00ff';
  ctx.fillStyle  = '#cc22ff';
  ctx.font = 'bold 62px Orbitron, monospace';
  ctx.fillText('NEON', W / 2, 120);
  // Title — CIRCUIT
  ctx.shadowColor = '#00ffff'; ctx.shadowBlur = 30 + Math.sin(t + 1) * 10;
  ctx.fillStyle   = '#00e5ff';
  ctx.fillText('CIRCUIT', W / 2, 182);
  ctx.restore();

  // Subtitle
  ctx.fillStyle = 'rgba(200,190,255,0.6)';
  ctx.font = '11px Orbitron, monospace';
  ctx.fillText('CYBERPUNK PRECISION PLATFORMER', W / 2, 212);

  // Decorative divider
  ctx.save();
  ctx.strokeStyle = 'rgba(100,0,220,0.4)'; ctx.lineWidth = 1;
  const dw = 320;
  ctx.beginPath(); ctx.moveTo(W/2 - dw/2, 226); ctx.lineTo(W/2 + dw/2, 226); ctx.stroke();
  ctx.shadowBlur = 6; ctx.shadowColor = '#aa00ff';
  ctx.strokeStyle = 'rgba(150,0,255,0.7)';
  ctx.beginPath(); ctx.moveTo(W/2 - 20, 226); ctx.lineTo(W/2 + 20, 226); ctx.stroke();
  ctx.restore();

  // Level buttons
  const btnY = 258, btnW = 178, btnH = 54, gap = 28;
  const total = 3 * btnW + 2 * gap;
  const startX = (W - total) / 2;

  LEVEL_DEFS.forEach((def, i) => {
    const bx = startX + i * (btnW + gap);
    const hov = menuHover === i;
    const locked = false; // all levels unlocked

    ctx.save();
    ctx.shadowBlur = hov ? 22 : 9;
    ctx.shadowColor = hov ? '#00ffff' : '#6600bb';
    ctx.fillStyle = hov ? 'rgba(0,200,255,0.18)' : 'rgba(60,0,130,0.45)';
    ctx.fillRect(bx, btnY, btnW, btnH);
    ctx.strokeStyle = hov ? '#00ffff' : '#8800ff';
    ctx.lineWidth = hov ? 2 : 1.5;
    ctx.strokeRect(bx, btnY, btnW, btnH);

    // Corner accents
    ctx.fillStyle = hov ? '#00ffff' : '#8800ff';
    const cs = 6;
    [[bx,btnY],[bx+btnW-cs,btnY],[bx,btnY+btnH-cs],[bx+btnW-cs,btnY+btnH-cs]].forEach(([cx,cy]) => {
      ctx.fillRect(cx, cy, cs, 2); ctx.fillRect(cx, cy, 2, cs);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = hov ? '#00ffff' : '#cc88ff';
    ctx.font = 'bold 13px Orbitron, monospace';
    ctx.fillText(`LEVEL ${i + 1}`, bx + btnW/2, btnY + 20);

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '8px Orbitron, monospace';
    ctx.fillText(def.name, bx + btnW/2, btnY + 34);

    const bt = bestTimes[i];
    ctx.fillStyle = bt ? '#ffd700' : 'rgba(255,255,255,0.28)';
    ctx.font = '9px Rajdhani, monospace';
    ctx.fillText(bt ? `BEST: ${(bt/60).toFixed(2)}s` : '— NOT COMPLETED —', bx + btnW/2, btnY + 48);

    ctx.restore();
  });

  // Prompt
  const blink = Math.sin(frameCount * 0.07) > 0;
  ctx.fillStyle = blink ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.3)';
  ctx.font = '11px Orbitron, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('— SELECT A LEVEL TO BEGIN —', W / 2, 360);

  // Controls
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.font = '9px Rajdhani, sans-serif';
  ctx.fillText('WASD / Arrow Keys — Move & Jump  |  ESC — Menu  |  P — Pause  |  R — Restart', W / 2, H - 10);
}

// Menu mouse
canvas.addEventListener('mousemove', e => {
  if (state !== 'menu') return;
  const r  = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (W / r.width);
  const my = (e.clientY - r.top)  * (H / r.height);
  const btnY = 258, btnW = 178, btnH = 54, gap = 28;
  const startX = (W - (3*btnW + 2*gap)) / 2;
  menuHover = -1;
  for (let i = 0; i < 3; i++) {
    const bx = startX + i * (btnW + gap);
    if (mx >= bx && mx <= bx + btnW && my >= btnY && my <= btnY + btnH) menuHover = i;
  }
});
canvas.addEventListener('click', e => {
  if (state !== 'menu') return;
  ensureAudio();
  const r  = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (W / r.width);
  const my = (e.clientY - r.top)  * (H / r.height);
  const btnY = 258, btnW = 178, btnH = 54, gap = 28;
  const startX = (W - (3*btnW + 2*gap)) / 2;
  for (let i = 0; i < 3; i++) {
    const bx = startX + i * (btnW + gap);
    if (mx >= bx && mx <= bx + btnW && my >= btnY && my <= btnY + btnH) { startLvl(i); return; }
  }
});

// ── Pause screen ────────────────────────────────────────────────────────
function drawPaused() {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.shadowBlur = 24; ctx.shadowColor = '#8800ff';
  ctx.fillStyle  = '#cc88ff';
  ctx.font = 'bold 54px Orbitron, monospace';
  ctx.fillText('PAUSED', W / 2, H / 2 - 20);
  ctx.shadowBlur = 4; ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '12px Orbitron, monospace';
  ctx.fillText('ESC / P — Resume  |  M — Main Menu', W / 2, H / 2 + 28);
  ctx.restore();
}

// ── Level-complete screen ───────────────────────────────────────────────
let completeTime = 0;

function drawLevelComplete() {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';

  ctx.shadowBlur = 28; ctx.shadowColor = '#00ffff';
  ctx.fillStyle  = '#00e5ff';
  ctx.font = 'bold 46px Orbitron, monospace';
  ctx.fillText('LEVEL', W / 2, 160);
  ctx.fillText('COMPLETE!', W / 2, 212);

  ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 14;
  ctx.fillStyle   = '#ffd700';
  ctx.font = 'bold 22px Orbitron, monospace';
  ctx.fillText(`TIME: ${(completeTime/60).toFixed(2)}s`, W / 2, 268);

  const bt = bestTimes[levelIdx];
  if (bt && completeTime <= bt) {
    ctx.shadowColor = '#ff00ff'; ctx.fillStyle = '#ff00ff';
    ctx.font = 'bold 15px Orbitron, monospace';
    ctx.fillText('★ NEW BEST ★', W / 2, 300);
  }

  const blink = Math.sin(frameCount * 0.08) > 0;
  ctx.shadowBlur = 0;
  if (levelIdx < 2) {
    ctx.fillStyle = blink ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.font = '12px Orbitron, monospace';
    ctx.fillText('[ ENTER ] — Next Level   [ ESC ] — Menu', W / 2, 360);
  } else {
    ctx.fillStyle = blink ? '#ffd700' : 'rgba(255,215,0,0.35)';
    ctx.font = '12px Orbitron, monospace';
    ctx.fillText('[ ENTER ] — Victory Screen   [ ESC ] — Menu', W / 2, 360);
  }
  ctx.restore();
}

// ── Win screen ──────────────────────────────────────────────────────────
function drawWinScreen() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#040008');
  grad.addColorStop(1, '#180030');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Celebration particles
  if (frameCount % 3 === 0) {
    const cols = DEATH_COLORS;
    const wx = Math.random() * W;
    particles.push(new Particle(wx + cam.x, -20, (Math.random()-0.5)*3, 2+Math.random()*4,
      cols[Math.floor(Math.random()*cols.length)], 90+Math.random()*40, 5));
  }
  for (const p of particles) { p.update(); p.draw(cam.x); }

  ctx.save();
  ctx.textAlign = 'center';

  const hue = (frameCount * 2) % 360;
  ctx.shadowBlur = 32; ctx.shadowColor = `hsl(${hue},100%,60%)`;
  ctx.fillStyle  = `hsl(${hue},100%,72%)`;
  ctx.font = 'bold 64px Orbitron, monospace';
  ctx.fillText('VICTORY!', W / 2, 125);

  ctx.shadowBlur = 10; ctx.shadowColor = '#fff'; ctx.fillStyle = '#fff';
  ctx.font = '16px Orbitron, monospace';
  ctx.fillText('ALL CIRCUITS CLEARED', W / 2, 170);

  ctx.fillStyle = '#ffd700'; ctx.shadowColor = '#ffd700';
  ctx.font = 'bold 13px Orbitron, monospace';
  ctx.fillText('YOUR BEST TIMES', W / 2, 225);

  LEVEL_DEFS.forEach((def, i) => {
    const bt = bestTimes[i];
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '12px Orbitron, monospace';
    ctx.fillText(
      `Level ${i+1} "${def.name}": ${bt ? (bt/60).toFixed(2)+'s' : '—'}`,
      W/2, 255 + i * 28
    );
  });

  const blink = Math.sin(frameCount * 0.07) > 0;
  ctx.shadowBlur = 0;
  ctx.fillStyle = blink ? '#fff' : 'rgba(255,255,255,0.35)';
  ctx.font = '12px Orbitron, monospace';
  ctx.fillText('[ ENTER ] — Return to Menu', W / 2, 390);

  ctx.restore();
}

// ── Level actions ───────────────────────────────────────────────────────
function startLvl(idx) {
  levelIdx = idx;
  currentLevel = levels[idx];
  resetLevel(currentLevel);
  checkpointPos = null;
  timer = 0; deaths = 0;
  particles = [];
  cam.x = 0; cam.tx = 0;
  player.reset(currentLevel.spawn.x, currentLevel.spawn.y);
  player.blinkT = 0;
  state = 'playing';
  ensureAudio();
}

function triggerComplete() {
  if (state === 'complete' || state === 'win') return;
  completeTime = timer;
  if (!bestTimes[levelIdx] || completeTime < bestTimes[levelIdx]) {
    bestTimes[levelIdx] = completeTime;
    saveBest();
  }
  sfxComplete();
  if (levelIdx === 2) { sfxWin(); state = 'win'; }
  else                state = 'complete';
}

// ── Main loop ───────────────────────────────────────────────────────────
function update() {
  frameCount++;

  switch (state) {
    case 'menu':
      if (pressed['Digit1']) { ensureAudio(); startLvl(0); }
      if (pressed['Digit2']) { ensureAudio(); startLvl(1); }
      if (pressed['Digit3']) { ensureAudio(); startLvl(2); }
      break;

    case 'playing':
      timer++;

      if (pressed['Escape'] || pressed['KeyP']) { state = 'paused'; break; }
      if (pressed['KeyR'])    { startLvl(levelIdx); break; }

      // Update hazards
      for (const dp of currentLevel.dispPlatforms) dp.update();
      for (const l  of currentLevel.lasers)        l.update();

      // Update player
      player.update(currentLevel);

      // Camera
      updateCamera(player.x, currentLevel.width);

      // Particles
      particles = particles.filter(p => p.update());

      // Screen shake
      tickShake();
      break;

    case 'paused':
      if (pressed['Escape'] || pressed['KeyP']) state = 'playing';
      if (pressed['KeyM'])                       { stopMusic(); state = 'menu'; }
      if (pressed['KeyR'])                       { startLvl(levelIdx); }
      break;

    case 'complete':
      if (pressed['Enter']) {
        if (levelIdx < 2) startLvl(levelIdx + 1);
        else              state = 'win';
      }
      if (pressed['Escape']) state = 'menu';
      break;

    case 'win':
      if (pressed['Enter'] || pressed['Escape']) { particles = []; state = 'menu'; }
      break;
  }

  clearPressed();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(Math.round(shakeX), Math.round(shakeY));

  switch (state) {
    case 'menu':
      drawMenu();
      break;

    case 'playing':
    case 'paused': {
      const lv = currentLevel;
      const cx = Math.round(cam.x);
      drawBackground(lv, cx);
      drawExit(lv.exit, cx);
      for (const p  of lv.platforms)     drawPlatform(p.x, p.y, p.w, p.h || 20, cx);
      for (const dp of lv.dispPlatforms) dp.draw(cx);
      for (const s  of lv.spikes)        drawSpike(s.x, s.y, cx);
      for (const l  of lv.lasers)        l.draw(cx);
      for (const cp of lv.checkpoints)   drawCheckpoint(cp, cx);
      for (const p  of particles)        p.draw(cx);
      player.draw();
      drawHUD(lv);
      if (state === 'paused') drawPaused();
      break;
    }

    case 'complete': {
      const lv = currentLevel;
      const cx = Math.round(cam.x);
      drawBackground(lv, cx);
      drawExit(lv.exit, cx);
      for (const p  of lv.platforms)     drawPlatform(p.x, p.y, p.w, p.h || 20, cx);
      for (const dp of lv.dispPlatforms) dp.draw(cx);
      for (const s  of lv.spikes)        drawSpike(s.x, s.y, cx);
      for (const l  of lv.lasers)        l.draw(cx);
      for (const cp of lv.checkpoints)   drawCheckpoint(cp, cx);
      for (const p  of particles)        p.draw(cx);
      player.draw();
      drawLevelComplete();
      break;
    }

    case 'win':
      drawWinScreen();
      break;
  }

  ctx.restore();
}

function gameLoop() {
  update();
  render();
  requestAnimationFrame(gameLoop);
}

// ── Init ────────────────────────────────────────────────────────────────
gameLoop();
