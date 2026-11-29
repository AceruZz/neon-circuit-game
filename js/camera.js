// ── Camera ─────────────────────────────────────────────────────────────
// Follows on both axes. On touch devices SPARK is framed higher so the
// thumbs/controls in the bottom band never cover the play area.
const cam = { x: 0, y: 0 };
const CAM_Y_ANCHOR = () => (document.body.classList.contains('has-touch') ? 0.45 : 0.55);

function cameraTarget(level) {
  const tx = player.x + P_W / 2 - W / 2;
  const ty = player.y + P_H / 2 - H * CAM_Y_ANCHOR();
  return {
    x: Math.max(0, Math.min(tx, level.width  - W)),
    y: Math.max(0, Math.min(ty, level.height - H)),
  };
}

function updateCamera(level) {
  const t = cameraTarget(level);
  cam.x += (t.x - cam.x) * 0.12;
  cam.y += (t.y - cam.y) * 0.1;
}

function snapCamera(level) {
  const t = cameraTarget(level);
  cam.x = t.x; cam.y = t.y;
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
