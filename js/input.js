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
  // Note: player object is loaded after this script, but this callback fires later, so player is available.
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    if (typeof player !== 'undefined') {
      player.jBuf = JBUF_T;
    }
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
function clearPressed() { for (const k in pressed) delete pressed[k]; }

// ── Touch controls ────────────────────────────────────────────────────
let touchControlsVisible = false;

function initTouchControls() {
  if (!isMobile) return;
  const wrapper = document.getElementById('game-wrapper');
  if (!wrapper) return;

  // Create touch controls container
  const controls = document.createElement('div');
  controls.id = 'touch-controls';
  controls.innerHTML = `
    <div class="touch-dpad">
      <button class="touch-btn touch-left" id="touch-left" aria-label="Move left">◀</button>
      <button class="touch-btn touch-right" id="touch-right" aria-label="Move right">▶</button>
    </div>
    <div class="touch-actions">
      <button class="touch-btn touch-pause" id="touch-pause" aria-label="Pause">❚❚</button>
      <button class="touch-btn touch-jump" id="touch-jump" aria-label="Jump">▲</button>
    </div>
  `;
  wrapper.after(controls);

  // Create fullscreen button (inside wrapper, top-right overlay)
  const fsBtn = document.createElement('button');
  fsBtn.id = 'touch-fullscreen';
  fsBtn.className = 'touch-btn';
  fsBtn.innerHTML = '⛶';
  fsBtn.setAttribute('aria-label', 'Fullscreen');
  wrapper.appendChild(fsBtn);

  // Create landscape hint overlay
  const orientHint = document.createElement('div');
  orientHint.id = 'orient-hint';
  orientHint.innerHTML = '<span>↻ Obróć urządzenie do orientacji poziomej</span>';
  document.body.appendChild(orientHint);

  touchControlsVisible = true;
  document.body.classList.add('has-touch');

  // ── Touch button handlers ──────────────────────────────────────────
  const btnMap = [
    { id: 'touch-left',  keyDown: 'ArrowLeft',  keyUp: 'ArrowLeft'  },
    { id: 'touch-right', keyDown: 'ArrowRight', keyUp: 'ArrowRight' },
    { id: 'touch-jump',  keyDown: 'Space',      keyUp: 'Space'      },
  ];

  btnMap.forEach(({ id, keyDown, keyUp }) => {
    const el = document.getElementById(id);
    if (!el) return;

    el.addEventListener('touchstart', e => {
      e.preventDefault();
      if (!keys[keyDown]) pressed[keyDown] = true;
      keys[keyDown] = true;
      // feed jump buffer for jump button
      if (keyDown === 'Space' && typeof player !== 'undefined') {
        player.jBuf = JBUF_T;
      }
    }, { passive: false });

    el.addEventListener('touchend', e => {
      e.preventDefault();
      keys[keyUp] = false;
    }, { passive: false });

    el.addEventListener('touchcancel', e => {
      keys[keyUp] = false;
    });
  });

  // Pause button — fires as a one-shot press
  const pauseEl = document.getElementById('touch-pause');
  if (pauseEl) {
    pauseEl.addEventListener('touchstart', e => {
      e.preventDefault();
      pressed['Escape'] = true;
      keys['Escape'] = true;
    }, { passive: false });
    pauseEl.addEventListener('touchend', e => {
      e.preventDefault();
      keys['Escape'] = false;
    }, { passive: false });
  }

  // Fullscreen button
  fsBtn.addEventListener('click', e => {
    e.preventDefault();
    toggleFullscreen();
  });

  // Prevent default on all touch-controls to avoid scroll/zoom
  controls.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  // Canvas touch handling — on overlay screens, tap canvas to advance/dismiss
  canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    // Trigger audio context on first touch
    if (typeof ensureAudio !== 'undefined') ensureAudio();
    // Map canvas tap to Enter/Escape based on game state
    if (typeof state !== 'undefined') {
      if (state === 'complete' || state === 'win') {
        pressed['Enter'] = true; keys['Enter'] = true;
        setTimeout(() => { keys['Enter'] = false; }, 80);
      } else if (state === 'paused') {
        pressed['Escape'] = true; keys['Escape'] = true;
        setTimeout(() => { keys['Escape'] = false; }, 80);
      }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}

// ── Fullscreen API ────────────────────────────────────────────────────
function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    const rfs = el.requestFullscreen || el.webkitRequestFullscreen;
    if (rfs) rfs.call(el).catch(() => {});
    // Try locking to landscape
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  } else {
    const efs = document.exitFullscreen || document.webkitExitFullscreen;
    if (efs) efs.call(document).catch(() => {});
  }
}

// Initialize touch controls once DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTouchControls);
} else {
  // Scripts load after DOM (at end of body), so run immediately
  initTouchControls();
}
