// ── Level actions ───────────────────────────────────────────────────────
function startLvl(idx) {
  levelIdx = idx;
  currentLevel = levels[idx];
  resetLevel(currentLevel);
  checkpointPos = null;
  timer = 0; deaths = 0;
  phase = currentLevel.startPhase; phaseCd = 0; phaseFlash = 0;
  volt = VOLT_MAX; combo = 0; comboBest = 0; comboIdleT = 0;
  particles = [];
  player.reset(currentLevel.spawn.x, currentLevel.spawn.y);
  player.blinkT = 0;
  snapCamera(currentLevel);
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
  state = 'complete';
}

// ── Main loop ───────────────────────────────────────────────────────────
function update() {
  frameCount++;

  switch (state) {
    case 'menu':
      for (let i = 0; i < LEVEL_DEFS.length; i++) {
        if (pressed['Digit' + (i + 1)]) { ensureAudio(); startLvl(i); break; }
      }
      break;

    case 'playing': {
      timer++;
      if (pressed['Escape'] || pressed['KeyP']) { state = 'paused'; break; }
      if (pressed['KeyR'])    { startLvl(levelIdx); break; }

      const lv = currentLevel;
      if (phaseCd > 0) phaseCd--;
      if (phaseFlash > 0) phaseFlash--;
      for (const c of lv.crumbles) c.update();
      for (const l of lv.lasers)   l.update();
      for (const d of lv.drones)   d.update();
      for (const s of lv.shards)   s.update();

      player.update(lv);
      updateCamera(lv);
      particles = particles.filter(p => p.update());
      break;
    }

    case 'paused':
      if (pressed['Escape'] || pressed['KeyP']) state = 'playing';
      if (pressed['KeyM'])                       { stopMusic(); state = 'menu'; }
      if (pressed['KeyR'])                       { startLvl(levelIdx); }
      break;

    case 'complete':
      if (pressed['Enter']) {
        if (levelIdx < LEVEL_DEFS.length - 1) startLvl(levelIdx + 1);
        else { particles = []; sfxWin(); state = 'win'; }
      }
      if (pressed['Escape']) { stopMusic(); state = 'menu'; }
      break;

    case 'win':
      spawnConfetti();
      particles = particles.filter(p => p.update());
      if (pressed['Enter'] || pressed['Escape']) { particles = []; state = 'menu'; }
      break;
  }

  tickShake();
  clearPressed();
  syncTouchControls();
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
    case 'paused':
      drawWorld(currentLevel);
      drawHUD(currentLevel);
      if (state === 'paused') drawPaused();
      break;
    case 'complete':
      drawWorld(currentLevel);
      drawLevelComplete();
      break;
    case 'win':
      drawWinScreen();
      break;
  }

  ctx.restore();
}

// Fixed 60 Hz simulation (deterministic; also keeps 120 Hz phones at game speed)
const STEP_MS = 1000 / 60;
let lastTs = 0, acc = 0;
function gameLoop(ts) {
  if (!lastTs) lastTs = ts;
  acc += Math.min(100, ts - lastTs);
  lastTs = ts;
  while (acc >= STEP_MS) { update(); acc -= STEP_MS; }
  render();
  requestAnimationFrame(gameLoop);
}

// ── Init ────────────────────────────────────────────────────────────────
requestAnimationFrame(gameLoop);
