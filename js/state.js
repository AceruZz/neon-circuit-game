// ── State ──────────────────────────────────────────────────────────────
let state      = 'menu'; // menu | playing | paused | complete | win
let levelIdx   = 0;
let timer      = 0;      // frames elapsed this attempt
let deaths     = 0;
let frameCount = 0;
let checkpointPos = null; // {x, y} – stored as player.y spawn position

let bestTimes = new Array(9).fill(null); // frames
try {
  const s = localStorage.getItem('neonCircuit_v2');
  if (s) {
    const saved = JSON.parse(s);
    if (Array.isArray(saved)) {
      for (let i = 0; i < saved.length && i < bestTimes.length; i++) {
        bestTimes[i] = saved[i];
      }
    }
  }
} catch(e) {}

function saveBest() {
  try { localStorage.setItem('neonCircuit_v2', JSON.stringify(bestTimes)); } catch(e) {}
}
