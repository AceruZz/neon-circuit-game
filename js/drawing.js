// ── Drawing helpers ─────────────────────────────────────────────────────
function drawPlatform(x, y, w, h, camX, body = '#150528', edge = '#7700ff') {
  const sx = x - camX;
  ctx.save();
  ctx.fillStyle = body;
  ctx.fillRect(sx, y, w, h);
  // Top neon edge
  ctx.shadowBlur = 10 * SHADOW_SCALE; ctx.shadowColor = edge;
  ctx.fillStyle  = edge;
  ctx.fillRect(sx, y, w, 3);
  // Side trim
  ctx.shadowBlur = 4 * SHADOW_SCALE;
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
  ctx.shadowBlur = 14 * SHADOW_SCALE; ctx.shadowColor = '#ff2266';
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
  ctx.shadowBlur   = (cp.triggered ? 22 * pulse : 8) * SHADOW_SCALE;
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
  ctx.shadowBlur = 28 * SHADOW_SCALE; ctx.shadowColor = `hsl(${hue},100%,70%)`;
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
  ctx.shadowBlur = 8 * SHADOW_SCALE;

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

  // Controls hint (bottom) — hide on mobile since touch controls are visible
  if (!isMobile) {
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = '9px Rajdhani, sans-serif';
    ctx.fillText('WASD / Arrows — Move & Jump  |  ESC — Pause  |  R — Restart', W / 2, H - 8);
  }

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
  ctx.shadowBlur = (35 + Math.sin(t) * 12) * SHADOW_SCALE; ctx.shadowColor = '#aa00ff';
  ctx.fillStyle  = '#cc22ff';
  ctx.font = 'bold 62px Orbitron, monospace';
  ctx.fillText('NEON', W / 2, 80);
  // Title — CIRCUIT
  ctx.shadowColor = '#00ffff'; ctx.shadowBlur = (30 + Math.sin(t + 1) * 10) * SHADOW_SCALE;
  ctx.fillStyle   = '#00e5ff';
  ctx.fillText('CIRCUIT', W / 2, 142);
  ctx.restore();

  // Subtitle
  ctx.fillStyle = 'rgba(200,190,255,0.6)';
  ctx.font = '11px Orbitron, monospace';
  ctx.fillText('CYBERPUNK PRECISION PLATFORMER', W / 2, 172);

  // Decorative divider
  ctx.save();
  ctx.strokeStyle = 'rgba(100,0,220,0.4)'; ctx.lineWidth = 1;
  const dw = 320;
  ctx.beginPath(); ctx.moveTo(W/2 - dw/2, 186); ctx.lineTo(W/2 + dw/2, 186); ctx.stroke();
  ctx.shadowBlur = 6; ctx.shadowColor = '#aa00ff';
  ctx.strokeStyle = 'rgba(150,0,255,0.7)';
  ctx.beginPath(); ctx.moveTo(W/2 - 20, 186); ctx.lineTo(W/2 + 20, 186); ctx.stroke();
  ctx.restore();

  // Level buttons (3x3 grid)
  const btnW = 178, btnH = 54, gapX = 28, gapY = 20;
  const startX = (W - (3 * btnW + 2 * gapX)) / 2;
  const startY = 206;

  LEVEL_DEFS.forEach((def, i) => {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const bx = startX + col * (btnW + gapX);
    const by = startY + row * (btnH + gapY);
    const hov = menuHover === i;

    ctx.save();
    ctx.shadowBlur = hov ? 22 : 9;
    ctx.shadowColor = hov ? '#00ffff' : '#6600bb';
    ctx.fillStyle = hov ? 'rgba(0,200,255,0.18)' : 'rgba(60,0,130,0.45)';
    ctx.fillRect(bx, by, btnW, btnH);
    ctx.strokeStyle = hov ? '#00ffff' : '#8800ff';
    ctx.lineWidth = hov ? 2 : 1.5;
    ctx.strokeRect(bx, by, btnW, btnH);

    // Corner accents
    ctx.fillStyle = hov ? '#00ffff' : '#8800ff';
    const cs = 6;
    [[bx,by],[bx+btnW-cs,by],[bx,by+btnH-cs],[bx+btnW-cs,by+btnH-cs]].forEach(([cx,cy]) => {
      ctx.fillRect(cx, cy, cs, 2); ctx.fillRect(cx, cy, 2, cs);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = hov ? '#00ffff' : '#cc88ff';
    ctx.font = 'bold 13px Orbitron, monospace';
    ctx.fillText(`LEVEL ${i + 1}`, bx + btnW/2, by + 20);

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '8px Orbitron, monospace';
    ctx.fillText(def.name, bx + btnW/2, by + 34);

    const bt = bestTimes[i];
    ctx.fillStyle = bt ? '#ffd700' : 'rgba(255,255,255,0.28)';
    ctx.font = '9px Rajdhani, monospace';
    ctx.fillText(bt ? `BEST: ${(bt/60).toFixed(2)}s` : '— NOT COMPLETED —', bx + btnW/2, by + 48);

    ctx.restore();
  });

  // Prompt
  const blink = Math.sin(frameCount * 0.07) > 0;
  ctx.fillStyle = blink ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.3)';
  ctx.font = '11px Orbitron, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('— SELECT A LEVEL TO BEGIN —', W / 2, 440);

  // Controls
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.font = '9px Rajdhani, sans-serif';
  ctx.fillText(isMobile ? 'TAP A LEVEL TO BEGIN' : 'WASD / Arrow Keys — Move & Jump  |  ESC — Menu  |  P — Pause  |  R — Restart', W / 2, H - 10);
}

// Menu mouse
canvas.addEventListener('mousemove', e => {
  if (state !== 'menu') return;
  const r  = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (W / r.width);
  const my = (e.clientY - r.top)  * (H / r.height);
  const btnW = 178, btnH = 54, gapX = 28, gapY = 20;
  const startX = (W - (3 * btnW + 2 * gapX)) / 2;
  const startY = 206;
  menuHover = -1;
  for (let i = 0; i < LEVEL_DEFS.length; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const bx = startX + col * (btnW + gapX);
    const by = startY + row * (btnH + gapY);
    if (mx >= bx && mx <= bx + btnW && my >= by && my <= by + btnH) menuHover = i;
  }
});
canvas.addEventListener('click', e => {
  if (state !== 'menu') return;
  ensureAudio();
  const r  = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (W / r.width);
  const my = (e.clientY - r.top)  * (H / r.height);
  const btnW = 178, btnH = 54, gapX = 28, gapY = 20;
  const startX = (W - (3 * btnW + 2 * gapX)) / 2;
  const startY = 206;
  for (let i = 0; i < LEVEL_DEFS.length; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const bx = startX + col * (btnW + gapX);
    const by = startY + row * (btnH + gapY);
    if (mx >= bx && mx <= bx + btnW && my >= by && my <= by + btnH) { startLvl(i); return; }
  }
});

// Menu touch — map touchstart to highlight + tap to select
function menuTouchCoords(e) {
  const touch = e.changedTouches[0];
  const r = canvas.getBoundingClientRect();
  return {
    mx: (touch.clientX - r.left) * (W / r.width),
    my: (touch.clientY - r.top)  * (H / r.height),
  };
}
canvas.addEventListener('touchstart', e => {
  if (state !== 'menu') return;
  const { mx, my } = menuTouchCoords(e);
  const btnW = 178, btnH = 54, gapX = 28, gapY = 20;
  const startX = (W - (3 * btnW + 2 * gapX)) / 2;
  const startY = 206;
  menuHover = -1;
  for (let i = 0; i < LEVEL_DEFS.length; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const bx = startX + col * (btnW + gapX);
    const by = startY + row * (btnH + gapY);
    if (mx >= bx && mx <= bx + btnW && my >= by && my <= by + btnH) menuHover = i;
  }
}, { passive: true });
canvas.addEventListener('touchend', e => {
  if (state !== 'menu') return;
  ensureAudio();
  const { mx, my } = menuTouchCoords(e);
  const btnW = 178, btnH = 54, gapX = 28, gapY = 20;
  const startX = (W - (3 * btnW + 2 * gapX)) / 2;
  const startY = 206;
  for (let i = 0; i < LEVEL_DEFS.length; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const bx = startX + col * (btnW + gapX);
    const by = startY + row * (btnH + gapY);
    if (mx >= bx && mx <= bx + btnW && my >= by && my <= by + btnH) { startLvl(i); return; }
  }
  menuHover = -1;
}, { passive: true });

// ── Pause screen ────────────────────────────────────────────────────────
function drawPaused() {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.shadowBlur = 24 * SHADOW_SCALE; ctx.shadowColor = '#8800ff';
  ctx.fillStyle  = '#cc88ff';
  ctx.font = 'bold 54px Orbitron, monospace';
  ctx.fillText('PAUSED', W / 2, H / 2 - 20);
  ctx.shadowBlur = 4; ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '12px Orbitron, monospace';
  ctx.fillText(isMobile ? 'TAP TO RESUME' : 'ESC / P — Resume  |  M — Main Menu', W / 2, H / 2 + 28);
  ctx.restore();
}

// ── Level-complete screen ───────────────────────────────────────────────
let completeTime = 0;

function drawLevelComplete() {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';

  ctx.shadowBlur = 28 * SHADOW_SCALE; ctx.shadowColor = '#00ffff';
  ctx.fillStyle  = '#00e5ff';
  ctx.font = 'bold 46px Orbitron, monospace';
  ctx.fillText('LEVEL', W / 2, 160);
  ctx.fillText('COMPLETE!', W / 2, 212);

  ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 14 * SHADOW_SCALE;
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
  if (levelIdx < LEVEL_DEFS.length - 1) {
    ctx.fillStyle = blink ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.font = '12px Orbitron, monospace';
    ctx.fillText(isMobile ? 'TAP TO CONTINUE' : '[ ENTER ] — Next Level   [ ESC ] — Menu', W / 2, 360);
  } else {
    ctx.fillStyle = blink ? '#ffd700' : 'rgba(255,215,0,0.35)';
    ctx.font = '12px Orbitron, monospace';
    ctx.fillText(isMobile ? 'TAP FOR VICTORY SCREEN' : '[ ENTER ] — Victory Screen   [ ESC ] — Menu', W / 2, 360);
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
  ctx.shadowBlur = 32 * SHADOW_SCALE; ctx.shadowColor = `hsl(${hue},100%,60%)`;
  ctx.fillStyle  = `hsl(${hue},100%,72%)`;
  ctx.font = 'bold 64px Orbitron, monospace';
  ctx.fillText('VICTORY!', W / 2, 125);

  ctx.shadowBlur = 10 * SHADOW_SCALE; ctx.shadowColor = '#fff'; ctx.fillStyle = '#fff';
  ctx.font = '16px Orbitron, monospace';
  ctx.fillText('ALL CIRCUITS CLEARED', W / 2, 170);

  ctx.fillStyle = '#ffd700'; ctx.shadowColor = '#ffd700';
  ctx.font = 'bold 13px Orbitron, monospace';
  ctx.fillText('YOUR BEST TIMES', W / 2, 225);

  LEVEL_DEFS.forEach((def, i) => {
    const bt = bestTimes[i];
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '12px Orbitron, monospace';
    const row = i % 5;
    const col = Math.floor(i / 5);
    const xOff = LEVEL_DEFS.length > 5 ? (col === 0 ? W/2 - 160 : W/2 + 160) : W/2;
    ctx.fillText(
      `L${i+1} "${def.name}": ${bt ? (bt/60).toFixed(2)+'s' : '—'}`,
      xOff, 255 + row * 28
    );
  });

  const blink = Math.sin(frameCount * 0.07) > 0;
  ctx.shadowBlur = 0;
  ctx.fillStyle = blink ? '#fff' : 'rgba(255,255,255,0.35)';
  ctx.font = '12px Orbitron, monospace';
  ctx.fillText(isMobile ? 'TAP TO RETURN TO MENU' : '[ ENTER ] — Return to Menu', W / 2, 450);

  ctx.restore();
}
