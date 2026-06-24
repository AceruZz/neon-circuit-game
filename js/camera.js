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
