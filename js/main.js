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
  if (levelIdx === levels.length - 1) { sfxWin(); state = 'win'; }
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
      if (pressed['Digit4']) { ensureAudio(); startLvl(3); }
      if (pressed['Digit5']) { ensureAudio(); startLvl(4); }
      if (pressed['Digit6']) { ensureAudio(); startLvl(5); }
      if (pressed['Digit7']) { ensureAudio(); startLvl(6); }
      if (pressed['Digit8']) { ensureAudio(); startLvl(7); }
      if (pressed['Digit9']) { ensureAudio(); startLvl(8); }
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
        if (levelIdx < levels.length - 1) startLvl(levelIdx + 1);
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
