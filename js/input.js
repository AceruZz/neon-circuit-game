// ── Input ──────────────────────────────────────────────────────────────
// Raw keyboard state plus one-shot "actions" shared by keyboard and touch.
//   keys[code]    – held this frame
//   pressed[code] – went down since last frame (cleared by clearPressed)
// Virtual action codes: ActJump, ActDash, ActPhase, ActPound
const keys    = {};
const pressed = {};

const KEY_ACTIONS = {
  Space: 'ActJump', ArrowUp: 'ActJump', KeyW: 'ActJump',
  KeyK: 'ActDash', KeyX: 'ActDash',
  ShiftLeft: 'ActPhase', ShiftRight: 'ActPhase', KeyL: 'ActPhase', KeyC: 'ActPhase',
  ArrowDown: 'ActPound', KeyS: 'ActPound',
};

// Analog stick state (touch). Values in -1..1, already dead-zoned.
const stick = { x: 0, y: 0, active: false };

function fireAction(act) {
  pressed[act] = true;
  if (act === 'ActJump' && typeof player !== 'undefined') player.jBuf = JBUF_T;
}

window.addEventListener('keydown', e => {
  if (!keys[e.code]) {
    pressed[e.code] = true;
    if (KEY_ACTIONS[e.code]) fireAction(KEY_ACTIONS[e.code]);
  }
  keys[e.code] = true;
  if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD',
       'KeyK','KeyX','KeyL','KeyC','ShiftLeft','ShiftRight',
       'Enter','Escape','KeyP','KeyR','KeyM'].includes(e.code)) {
    e.preventDefault();
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; resetTouchInput(); });
function clearPressed() { for (const k in pressed) delete pressed[k]; }

// Combined direction from keyboard + stick (8-way for dash, analog for run)
function inputDir() {
  let dx = 0, dy = 0;
  if (keys['ArrowLeft']  || keys['KeyA']) dx -= 1;
  if (keys['ArrowRight'] || keys['KeyD']) dx += 1;
  if (keys['ArrowUp']    || keys['KeyW']) dy -= 1;
  if (keys['ArrowDown']  || keys['KeyS']) dy += 1;
  if (stick.active) {
    if (Math.abs(stick.x) > 0.35) dx = Math.sign(stick.x);
    if (Math.abs(stick.y) > 0.5)  dy = Math.sign(stick.y);
  }
  return { dx, dy };
}

let touchJumpHeld = false;
let releaseStick = () => {};   // set by initTouchControls

// Drop any held touch input (pause, blur, menus) so nothing stays "pressed"
function resetTouchInput() {
  touchJumpHeld = false;
  stick.active = false; stick.x = stick.y = 0;
  releaseStick();
}
function jumpHeld() {
  return touchJumpHeld || keys['Space'] || keys['ArrowUp'] || keys['KeyW'];
}

// ── Canvas pointer (menus / overlays) ──────────────────────────────────
function canvasCoords(e) {
  const r = canvas.getBoundingClientRect();
  return { mx: (e.clientX - r.left) * (W / r.width), my: (e.clientY - r.top) * (H / r.height) };
}
canvas.addEventListener('pointermove', e => {
  if (state !== 'menu') return;
  const { mx, my } = canvasCoords(e);
  menuHover = menuHitTest(mx, my);
});
canvas.addEventListener('pointerup', e => {
  ensureAudio();
  if (state === 'menu') {
    const { mx, my } = canvasCoords(e);
    const i = menuHitTest(mx, my);
    if (i >= 0) startLvl(i);
  } else if (state === 'complete' || state === 'win') {
    pressed['Enter'] = true;
  } else if (state === 'paused') {
    pressed['Escape'] = true;
  }
});

// ── Touch controls (layout from Figma page "06 · Mobile (Android)") ─────
// Left 45% of the screen: floating joystick. Right thumb arc: Jump 84dp,
// Dash 64dp (left of Jump), Phase 64dp (above Jump). Pause top-right.
// Flicking the stick down while airborne = Ground Pound.
const ICON_JUMP  = '<svg viewBox="0 0 32 32"><path d="M6 20 L16 9 L26 20" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_DASH  = '<svg viewBox="0 0 32 32"><path d="M18 3 L7 18 H15 L13 29 L25 13 H17 Z" fill="currentColor"/></svg>';
const ICON_PHASE = '<svg viewBox="0 0 32 32"><path d="M12 4 L22 16 L12 28 L2 16 Z" fill="#22F0FF"/><path d="M20 4 L30 16 L20 28 L10 16 Z" fill="#FF2BD6" opacity="0.85"/></svg>';

const STICK_R     = 52;   // max knob travel (px)
const STICK_DEAD  = 0.2;

function initTouchControls() {
  // ?touch or #touch forces touch controls (embedded viewers pass only a plain #hash)
  const forced = new URLSearchParams(location.search).has('touch') || location.hash === '#touch';
  if (!isMobile && !forced) return;

  const wrap = document.createElement('div');
  wrap.id = 'touch-controls';
  wrap.innerHTML = `
    <div id="stick-zone"><div id="stick-base"><div id="stick-knob"></div></div></div>
    <button class="tbtn tbtn-phase" id="btn-phase" aria-label="Phase shift">${ICON_PHASE}</button>
    <button class="tbtn tbtn-dash"  id="btn-dash"  aria-label="Volt dash">${ICON_DASH}</button>
    <button class="tbtn tbtn-jump"  id="btn-jump"  aria-label="Jump">${ICON_JUMP}</button>
    <button class="tbtn tbtn-pause" id="btn-pause" aria-label="Pause">❚❚</button>
    <button class="tbtn tbtn-fs"    id="btn-fs"    aria-label="Fullscreen">⛶</button>
  `;
  document.body.appendChild(wrap);
  document.body.classList.add('has-touch');

  const orientHint = document.createElement('div');
  orientHint.id = 'orient-hint';
  orientHint.innerHTML = '<span>↻ Obróć urządzenie do orientacji poziomej</span>';
  document.body.appendChild(orientHint);

  // Buttons: pointerdown = press (works for multi-touch and mouse)
  const bindBtn = (id, onDown, onUp) => {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); ensureAudio();
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic / stale pointer */ }
      el.classList.add('down');
      onDown();
      if (navigator.vibrate) navigator.vibrate(10);
    });
    const up = () => { el.classList.remove('down'); if (onUp) onUp(); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  bindBtn('btn-jump',  () => { touchJumpHeld = true; fireAction('ActJump'); }, () => { touchJumpHeld = false; });
  bindBtn('btn-dash',  () => fireAction('ActDash'));
  bindBtn('btn-phase', () => { fireAction('ActPhase'); if (navigator.vibrate) navigator.vibrate([8, 30, 8]); });
  bindBtn('btn-pause', () => {
    if (state === 'playing' || state === 'paused') pressed['Escape'] = true;
    else if (state === 'complete' || state === 'win') pressed['Enter'] = true;
  });
  bindBtn('btn-fs', toggleFullscreen);

  // Floating joystick
  const zone = document.getElementById('stick-zone');
  const base = document.getElementById('stick-base');
  const knob = document.getElementById('stick-knob');
  let stickId = null, cx = 0, cy = 0;

  const moveKnob = (px, py) => {
    let ox = px - cx, oy = py - cy;
    const d = Math.hypot(ox, oy);
    if (d > STICK_R) { ox *= STICK_R / d; oy *= STICK_R / d; }
    knob.style.transform = `translate(${ox}px, ${oy}px)`;
    const nx = ox / STICK_R, ny = oy / STICK_R;
    const prevY = stick.y;
    stick.x = Math.abs(nx) < STICK_DEAD ? 0 : nx;
    stick.y = Math.abs(ny) < STICK_DEAD ? 0 : ny;
    if (prevY < 0.5 && stick.y >= 0.7) fireAction('ActPound');   // flick down
  };
  zone.addEventListener('pointerdown', e => {
    if (stickId !== null) return;
    e.preventDefault(); ensureAudio();
    stickId = e.pointerId;
    try { zone.setPointerCapture(e.pointerId); } catch (err) { /* synthetic / stale pointer */ }
    const r = zone.getBoundingClientRect();
    cx = e.clientX; cy = e.clientY;
    base.style.left = `${cx - r.left}px`; base.style.top = `${cy - r.top}px`;
    base.classList.add('active'); stick.active = true;
    moveKnob(e.clientX, e.clientY);
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveKnob(e.clientX, e.clientY); });
  const release = e => {
    if (e.pointerId !== stickId) return;
    stickId = null; stick.active = false; stick.x = stick.y = 0;
    knob.style.transform = ''; base.classList.remove('active');
    base.style.left = ''; base.style.top = '';
  };
  zone.addEventListener('pointerup', release);
  zone.addEventListener('pointercancel', release);
  releaseStick = () => {
    stickId = null; knob.style.transform = ''; base.classList.remove('active');
    base.style.left = ''; base.style.top = '';
    for (const b of wrap.querySelectorAll('.tbtn.down')) b.classList.remove('down');
  };

  wrap.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}

// Called every frame: reflect game state on the touch HUD (dash greyed at 0 Volt)
let lastSyncedState = null;
function syncTouchControls() {
  if (!document.body.classList.contains('has-touch')) return;
  if (state !== lastSyncedState) {
    if (state !== 'playing') resetTouchInput();
    document.body.dataset.state = state;
    lastSyncedState = state;
  }
  const d = document.getElementById('btn-dash');
  if (d) d.classList.toggle('disabled', volt <= 0);
}

// ── Fullscreen API ────────────────────────────────────────────────────
function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    const rfs = el.requestFullscreen || el.webkitRequestFullscreen;
    try { Promise.resolve(rfs && rfs.call(el)).catch(() => {}); } catch (e) { /* not allowed here */ }
    try { Promise.resolve(screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); } catch (e) {}
  } else {
    const efs = document.exitFullscreen || document.webkitExitFullscreen;
    try { Promise.resolve(efs && efs.call(document)).catch(() => {}); } catch (e) {}
  }
}

// Scripts load at the end of <body>, so the DOM is ready.
initTouchControls();
