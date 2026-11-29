// ── State ──────────────────────────────────────────────────────────────
let state      = 'menu'; // menu | playing | paused | complete | win
let levelIdx   = 0;
let timer      = 0;      // frames elapsed this attempt
let deaths     = 0;
let frameCount = 0;
let checkpointPos = null; // {x, y, phase} – respawn position + phase

// ── Run state (VOLTSHIFT mechanics) ────────────────────────────────────
let phase      = 'S';    // 'S' = SIGNAL (cyan), 'N' = NOISE (magenta)
let phaseCd    = 0;      // frames until next flip allowed
let phaseFlash = 0;      // frames of chromatic flash after a flip
let volt       = VOLT_MAX;
let combo      = 0;      // Overcharge multiplier
let comboBest  = 0;
let comboIdleT = 0;      // frames spent on neutral ground

function phaseActive(p) { return !p || p === phase; }

function bumpCombo(n = 1) {
  combo += n; comboIdleT = 0;
  if (combo > comboBest) comboBest = combo;
}

const SAVE_KEY = 'voltshift_v1';
let bestTimes = [];
try {
  const s = localStorage.getItem(SAVE_KEY);
  if (s) {
    const saved = JSON.parse(s);
    if (Array.isArray(saved)) bestTimes = saved;
  }
} catch(e) {}

function saveBest() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(bestTimes)); } catch(e) {}
}
