// ── Palette (mirrors Figma "VOLTSHIFT / Color" variables) ───────────────
const COL = {
  void: '#05040D', deep: '#0B0A1F', surface: '#14122E', raised: '#1E1B42', stroke: '#2E2A5C',
  signal: '#22F0FF', signalDim: '#0B5D73', noise: '#FF2BD6', noiseDim: '#6B0F5C',
  volt: '#FFC233', voltDim: '#6B4A00', hazard: '#FF3355', green: '#3DFFA2',
  text: '#F2F0FF', text2: '#A8A3D9', muted: '#5F5A8F',
};
const FONT_DISPLAY = 'Orbitron, monospace';
const FONT_UI      = '"Chakra Petch", Rajdhani, sans-serif';
const FONT_MONO    = '"JetBrains Mono", monospace';
const phaseColor = p => (p === 'N' ? COL.noise : COL.signal);
const TOP_D = 7;   // depth of the visible top face (camera pitch)

// ── 2.5D block ─────────────────────────────────────────────────────────
// Collision top = y. The lit top face spans y-TOP_D … y+TOP_D/2 so SPARK's
// feet stand in the middle of it, like a 3D box seen from slightly above.
function drawBlock(x, y, w, h, face, top, edge) {
  ctx.save();
  // Top face (trapezoid → perspective)
  const tg = ctx.createLinearGradient(0, y - TOP_D, 0, y + TOP_D / 2);
  tg.addColorStop(0, top + '40'); tg.addColorStop(1, top + 'cc');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(x + 5, y - TOP_D); ctx.lineTo(x + w - 5, y - TOP_D);
  ctx.lineTo(x + w, y + TOP_D / 2); ctx.lineTo(x, y + TOP_D / 2);
  ctx.closePath(); ctx.fill();
  // Front face
  const fy = y + TOP_D / 2, fh = Math.max(4, h - TOP_D / 2);
  const fg = ctx.createLinearGradient(0, fy, 0, fy + Math.min(fh, 140));
  fg.addColorStop(0, face); fg.addColorStop(1, COL.void);
  ctx.fillStyle = fg;
  ctx.fillRect(x, fy, w, fh);
  // Emissive front-top edge
  ctx.shadowBlur = 10 * SHADOW_SCALE; ctx.shadowColor = edge;
  ctx.fillStyle = edge;
  ctx.fillRect(x, fy, w, 2);
  ctx.shadowBlur = 0;
  // Side shading (lit left, shadowed right)
  ctx.fillStyle = top + '30'; ctx.fillRect(x, fy, 4, fh);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + w - 4, fy, 4, fh);
  // Circuit traces
  if (w > 50 && fh > 14) {
    ctx.strokeStyle = edge + '40'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let tx = x + 18; tx < x + w - 24; tx += 64) {
      ctx.moveTo(tx, fy + 7); ctx.lineTo(tx + 20, fy + 7); ctx.lineTo(tx + 20, fy + Math.min(fh - 4, 16));
    }
    ctx.stroke();
  }
  ctx.restore();
}

// Inactive phase platform: dashed hologram, not solid
function drawGhost(x, y, w, h, color) {
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 5, y - TOP_D); ctx.lineTo(x + w - 5, y - TOP_D); ctx.lineTo(x + w, y + TOP_D / 2); ctx.lineTo(x, y + TOP_D / 2); ctx.closePath();
  ctx.stroke();
  ctx.strokeRect(x + 0.5, y + TOP_D / 2 + 0.5, w - 1, Math.max(4, h - TOP_D / 2) - 1);
  ctx.fillStyle = color + '0d';
  ctx.fillRect(x, y + TOP_D / 2, w, h - TOP_D / 2);
  ctx.restore();
}

function drawPlatformObj(p) {
  if (p.broken) return;
  if (p.phase) {
    const c = phaseColor(p.phase);
    if (phaseActive(p.phase)) drawBlock(p.x, p.y, p.w, p.h, p.phase === 'N' ? COL.noiseDim : COL.signalDim, c, c);
    else drawGhost(p.x, p.y, p.w, p.h, c);
    return;
  }
  drawBlock(p.x, p.y, p.w, p.h, COL.raised, COL.text2, '#7A73C9');
  if (p.wall) {          // conductive strips
    ctx.save();
    ctx.shadowBlur = 10 * SHADOW_SCALE; ctx.shadowColor = COL.signal;
    ctx.fillStyle = COL.signal;
    ctx.fillRect(p.x, p.y + 6, 3, p.h - 6);
    ctx.fillRect(p.x + p.w - 3, p.y + 6, 3, p.h - 6);
    ctx.shadowBlur = 0; ctx.fillStyle = COL.signal + '40';
    for (let yy = p.y + 30; yy < p.y + p.h - 10; yy += 40) ctx.fillRect(p.x + 8, yy, p.w - 16, 1);
    ctx.restore();
  }
  if (p.breakable) {     // cracks
    ctx.save();
    ctx.strokeStyle = COL.volt; ctx.lineWidth = 1.5;
    ctx.shadowBlur = 6 * SHADOW_SCALE; ctx.shadowColor = COL.volt;
    ctx.beginPath();
    for (let cx = p.x + 20; cx < p.x + p.w - 10; cx += 45) {
      ctx.moveTo(cx, p.y + 2); ctx.lineTo(cx + 8, p.y + 12); ctx.lineTo(cx + 2, p.y + 20); ctx.lineTo(cx + 12, p.y + p.h);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawCrumble(c) {
  if (c.gone) return;
  const flashing = c.timer > 0 && Math.floor(frameCount / 4) % 2 === 1;
  ctx.globalAlpha = flashing ? 0.35 : c.timer > 0 ? Math.max(0.4, 1 - c.timer / c.delay * 0.6) : 1;
  const shake = c.timer > 0 ? (Math.random() - 0.5) * 2 : 0;
  drawBlock(c.x + shake, c.y, c.w, c.h, COL.voltDim, COL.volt, COL.volt);
  ctx.globalAlpha = 1;
}

function drawSpikes(s) {
  const n = s.n || 1;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const sx = s.x + i * SPIKE_W;
    ctx.shadowBlur = 12 * SHADOW_SCALE; ctx.shadowColor = COL.hazard;
    ctx.fillStyle = COL.hazard;
    ctx.beginPath(); ctx.moveTo(sx, s.y); ctx.lineTo(sx + SPIKE_W / 2, s.y - SPIKE_H); ctx.lineTo(sx + SPIKE_W, s.y); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,224,230,0.6)';
    ctx.beginPath(); ctx.moveTo(sx + SPIKE_W / 2, s.y - SPIKE_H); ctx.lineTo(sx + SPIKE_W / 2 + 4, s.y - SPIKE_H / 2); ctx.lineTo(sx + SPIKE_W / 2, s.y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawLaser(l) {
  const col = l.phase ? phaseColor(l.phase) : COL.hazard;
  const harmless = l.phase && !phaseActive(l.phase);
  const vert = l.dir === 'v';
  ctx.save();
  // Emitters
  ctx.fillStyle = COL.raised; ctx.strokeStyle = col; ctx.lineWidth = 2;
  if (vert) {
    ctx.fillRect(l.x - 8, l.y - 6, l.bw + 16, 8);  ctx.strokeRect(l.x - 8, l.y - 6, l.bw + 16, 8);
    ctx.fillRect(l.x - 8, l.y + l.len - 2, l.bw + 16, 8); ctx.strokeRect(l.x - 8, l.y + l.len - 2, l.bw + 16, 8);
  } else {
    ctx.fillRect(l.x - 8, l.y - 8, 8, l.bh + 16); ctx.strokeRect(l.x - 8, l.y - 8, 8, l.bh + 16);
    ctx.fillRect(l.x + l.len, l.y - 8, 8, l.bh + 16); ctx.strokeRect(l.x + l.len, l.y - 8, 8, l.bh + 16);
  }
  if (l.on && harmless) {
    ctx.globalAlpha = 0.25; ctx.setLineDash([3, 5]); ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath();
    if (vert) { ctx.moveTo(l.x + l.bw / 2, l.y); ctx.lineTo(l.x + l.bw / 2, l.y + l.len); }
    else      { ctx.moveTo(l.x, l.y + l.bh / 2); ctx.lineTo(l.x + l.len, l.y + l.bh / 2); }
    ctx.stroke();
  } else if (l.on) {
    ctx.shadowBlur = 22 * SHADOW_SCALE; ctx.shadowColor = col;
    ctx.fillStyle = col + '66'; ctx.fillRect(l.x - 2, l.y, l.bw + 4, l.bh);
    ctx.fillStyle = 'rgba(255,240,245,0.9)';
    if (vert) ctx.fillRect(l.x + 2, l.y, l.bw - 4, l.bh); else ctx.fillRect(l.x, l.y + 2, l.bw, l.bh - 4);
  } else if (l.timeToOn < 36) {   // telegraph flicker
    ctx.globalAlpha = (Math.sin(frameCount * 0.35) * 0.5 + 0.5) * 0.4;
    ctx.fillStyle = col; ctx.fillRect(l.x, l.y, l.bw, l.bh);
  }
  ctx.restore();
}

function drawRail(r) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowBlur = 12 * SHADOW_SCALE; ctx.shadowColor = COL.volt;
  ctx.strokeStyle = COL.volt; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = '#FFF3C4'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); ctx.stroke();
  // Pylons
  ctx.fillStyle = COL.raised; ctx.strokeStyle = COL.volt; ctx.lineWidth = 1;
  const n = Math.max(2, Math.round((r.x2 - r.x1) / 180));
  for (let i = 0; i <= n; i++) {
    const px = r.x1 + (r.x2 - r.x1) * i / n, py = r.yAt(px);
    ctx.fillRect(px - 5, py + 3, 10, 14); ctx.strokeRect(px - 5, py + 3, 10, 14);
  }
  // Flowing energy dashes
  ctx.setLineDash([6, 22]); ctx.lineDashOffset = -frameCount * 3;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.moveTo(r.x1, r.y1 - 1); ctx.lineTo(r.x2, r.y2 - 1); ctx.stroke();
  ctx.restore();
}

function drawDrone(d) {
  if (!d.alive) return;
  const y = d.y + Math.sin(d.bob) * 3;
  ctx.save();
  ctx.fillStyle = COL.muted;
  ctx.fillRect(d.x - 8, y, 14, 3); ctx.fillRect(d.x + d.w - 6, y, 14, 3);
  ctx.fillStyle = COL.raised; ctx.strokeStyle = COL.noise; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(d.x, y + 4); ctx.lineTo(d.x + d.w, y + 4); ctx.lineTo(d.x + d.w - 6, y + d.h); ctx.lineTo(d.x + 6, y + d.h); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 12 * SHADOW_SCALE; ctx.shadowColor = COL.hazard; ctx.fillStyle = COL.hazard;
  ctx.beginPath(); ctx.arc(d.x + d.w / 2 + d.dir * 4, y + 11, 4, 0, Math.PI * 2); ctx.fill();
  // Scan cone
  ctx.shadowBlur = 0; ctx.globalAlpha = 0.12; ctx.fillStyle = COL.hazard;
  ctx.beginPath(); ctx.moveTo(d.x + d.w / 2, y + d.h); ctx.lineTo(d.x - 10, y + d.h + 60); ctx.lineTo(d.x + d.w + 10, y + d.h + 60); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawShard(s) {
  if (s.taken) return;
  const t = frameCount * 0.06 + s.x;
  const w = 9 * Math.abs(Math.cos(t)) + 2;   // rotating octahedron
  const y = s.y + Math.sin(t * 0.8) * 3;
  ctx.save();
  ctx.shadowBlur = 14 * SHADOW_SCALE; ctx.shadowColor = COL.volt;
  ctx.fillStyle = COL.volt;
  ctx.beginPath(); ctx.moveTo(s.x, y - 13); ctx.lineTo(s.x + w, y); ctx.lineTo(s.x, y + 13); ctx.lineTo(s.x - w, y); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#FFF3C4';
  ctx.beginPath(); ctx.moveTo(s.x, y - 13); ctx.lineTo(s.x + w, y); ctx.lineTo(s.x, y); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCheckpoint(cp) {
  const pulse = Math.sin(frameCount * 0.09) * 0.35 + 0.65;
  const on = cp.triggered;
  ctx.save();
  ctx.fillStyle = COL.raised;
  ctx.fillRect(cp.x + 6, cp.y - 30, 8, 30);
  const cy = cp.y - 46;
  ctx.shadowBlur = (on ? 20 * pulse : 4) * SHADOW_SCALE; ctx.shadowColor = on ? COL.green : COL.muted;
  ctx.globalAlpha = on ? 0.9 : 0.6;
  ctx.fillStyle = on ? COL.signal : COL.muted;
  ctx.beginPath(); ctx.moveTo(cp.x + 10, cy - 16); ctx.lineTo(cp.x + 26, cy); ctx.lineTo(cp.x + 10, cy + 16); ctx.lineTo(cp.x - 6, cy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = on ? COL.noise : COL.stroke;
  ctx.beginPath(); ctx.moveTo(cp.x + 10, cy - 16); ctx.lineTo(cp.x + 26, cy); ctx.lineTo(cp.x + 10, cy); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawExit(ex) {
  const x = ex.x - 26, top = ex.y - 70;
  ctx.save();
  // Uplink beam
  const g = ctx.createLinearGradient(0, top - 200, 0, ex.y);
  g.addColorStop(0, 'rgba(61,255,162,0)'); g.addColorStop(1, 'rgba(61,255,162,0.35)');
  ctx.fillStyle = g; ctx.fillRect(x + 8, top - 200, 44, ex.y - top + 200);
  // Pillars + lintel
  ctx.fillStyle = COL.raised; ctx.strokeStyle = COL.green; ctx.lineWidth = 1.5;
  ctx.fillRect(x, top, 8, 70); ctx.strokeRect(x, top, 8, 70);
  ctx.fillRect(x + 52, top, 8, 70); ctx.strokeRect(x + 52, top, 8, 70);
  ctx.fillRect(x - 2, top - 6, 64, 8); ctx.strokeRect(x - 2, top - 6, 64, 8);
  // Scan lines
  ctx.globalAlpha = 0.7; ctx.fillStyle = COL.green;
  for (let i = 0; i < 4; i++) {
    const ly = top + ((frameCount * 1.2 + i * 18) % 70);
    ctx.fillRect(x + 10, ly, 40, 1.5);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = COL.green; ctx.font = `bold 9px ${FONT_DISPLAY}`; ctx.textAlign = 'center';
  ctx.fillText('UPLINK', ex.x + 4, top - 12);
  ctx.restore();
}

function drawHint(h) {
  ctx.save();
  ctx.font = `600 11px ${FONT_UI}`; ctx.textAlign = 'center';
  const w = ctx.measureText(h.text).width + 20;
  ctx.fillStyle = 'rgba(20,18,46,0.75)'; ctx.strokeStyle = COL.stroke;
  ctx.fillRect(h.x - w / 2, h.y - 14, w, 20); ctx.strokeRect(h.x - w / 2, h.y - 14, w, 20);
  ctx.fillStyle = COL.text2;
  ctx.fillText(h.text, h.x, h.y);
  ctx.restore();
}

// ── Player (SPARK) ─────────────────────────────────────────────────────
function drawPlayer() {
  const p = player;
  if (p.dead) return;
  if (p.respawning && Math.floor(frameCount / 4) % 2 === 1) return;
  const c = phaseColor(phase);

  // Dash afterimages
  for (const t of p.trail) {
    ctx.globalAlpha = t.life / 25;
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(t.x) + 1, Math.round(t.y) + 8, P_W - 2, P_H - 10);
  }
  ctx.globalAlpha = 1;

  const px = Math.round(p.x), py = Math.round(p.y);
  ctx.save();
  if (p.pounding) {               // squash & stretch while slamming
    ctx.translate(px + P_W / 2, py + P_H);
    ctx.scale(0.8, 1.25);
    ctx.translate(-(px + P_W / 2), -(py + P_H));
  }

  // Antenna
  ctx.fillStyle = c;
  ctx.fillRect(px + 14, py - 5, 2, 6);
  ctx.shadowBlur = 10 * SHADOW_SCALE; ctx.shadowColor = c;
  ctx.beginPath(); ctx.arc(px + 15, py - 6, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  // Top face of the head (2.5D)
  ctx.fillStyle = COL.muted;
  ctx.beginPath(); ctx.moveTo(px + 4, py); ctx.lineTo(px + P_W - 4, py); ctx.lineTo(px + P_W, py + 3); ctx.lineTo(px, py + 3); ctx.closePath(); ctx.fill();

  // Body
  const g = ctx.createLinearGradient(px, py, px + P_W, py + P_H);
  g.addColorStop(0, COL.stroke); g.addColorStop(1, COL.deep);
  ctx.fillStyle = g;
  ctx.fillRect(px, py + 3, P_W, 19);
  ctx.strokeStyle = c; ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.75, py + 3.75, P_W - 1.5, 17.5);

  // Visor
  const blink = p.blinkT % 145 < 6;
  ctx.shadowBlur = blink ? 0 : 12 * SHADOW_SCALE; ctx.shadowColor = c;
  ctx.fillStyle = blink ? COL.void : c;
  const vx = p.facing > 0 ? px + 6 : px + 3;
  ctx.fillRect(vx, py + 7, 13, 6);
  if (!blink) { ctx.fillStyle = COL.text; ctx.fillRect(p.facing > 0 ? vx + 8 : vx + 2, py + 8, 3, 3); }
  ctx.shadowBlur = 0;

  // Volt trim (shows charges)
  for (let i = 0; i < VOLT_MAX; i++) {
    ctx.fillStyle = i < volt ? COL.volt : COL.voltDim;
    ctx.fillRect(px + 4 + i * 5, py + 16, 4, 2);
  }

  // Legs / thruster
  const legOff = p.onGround ? Math.sin(p.legAnim) * 3 : 0;
  ctx.fillStyle = COL.surface; ctx.strokeStyle = c; ctx.lineWidth = 1;
  ctx.fillRect(px + 3, py + 22, 6, 6 + legOff); ctx.strokeRect(px + 3.5, py + 22.5, 5, 5 + legOff);
  ctx.fillRect(px + 13, py + 22, 6, 6 - legOff); ctx.strokeRect(px + 13.5, py + 22.5, 5, 5 - legOff);
  if (!p.onGround && !p.rail && p.vy > 0) {
    const tg = Math.min(1, p.vy / MAX_FALL);
    ctx.fillStyle = `rgba(255,43,214,${0.4 * tg})`;
    ctx.fillRect(px + 4, py + P_H, 5, 5 * tg); ctx.fillRect(px + 13, py + P_H, 5, 5 * tg);
  }
  ctx.restore();
}

// ── Background (screen space, phase-tinted) ─────────────────────────────
function buildingRng(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967295; };
}

function drawBuildings(parallaxX, baseY, colorStr, winColor, minH, maxH, seed) {
  const BW  = 55;
  const offX = ((parallaxX % BW) + BW) % BW;
  const startI = Math.floor(parallaxX / BW) - 1;
  const count  = Math.ceil(W / BW) + 4;
  ctx.save();
  for (let i = startI; i < startI + count; i++) {
    const r = buildingRng(seed + i * 7919);
    const bh = minH + r() * (maxH - minH);
    const bw = 35 + r() * 25;
    const sx = (i - startI) * BW - offX;
    ctx.fillStyle = colorStr;
    ctx.fillRect(sx, baseY - bh, bw, bh + 400);
    if (r() > 0.35) {
      ctx.fillStyle = winColor;
      for (let wy = baseY - bh + 12; wy < baseY - 12; wy += 14)
        for (let wx = sx + 5; wx < sx + bw - 8; wx += 10)
          if (r() > 0.55) ctx.fillRect(wx, wy, 3, 3);
    }
  }
  ctx.restore();
}

function drawBackground(level) {
  const N = phase === 'N';
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, COL.void);
  sky.addColorStop(0.6, N ? '#1A0620' : '#0B0A2A');
  sky.addColorStop(1, N ? '#2A0830' : '#062430');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  // Data-core glow (far)
  const accent = phaseColor(phase);
  const gx = W * 0.7 - cam.x * 0.03, gy = 120 - cam.y * 0.03;
  const core = ctx.createRadialGradient(gx, gy, 10, gx, gy, 220);
  core.addColorStop(0, accent + '55'); core.addColorStop(1, accent + '00');
  ctx.fillStyle = core; ctx.fillRect(0, 0, W, H);

  // Vertical parallax: buildings sink as the camera climbs
  const vy = (level.height - H - cam.y) * 0.15;
  drawBuildings(cam.x * 0.12, H + vy, N ? '#24092E' : '#120F33', accent + '55', 170, 320, 3141);
  drawBuildings(cam.x * 0.3,  H + vy * 1.6, N ? '#170622' : '#0C0A26', '#FFC23355', 110, 250, 2718);

  // Perspective grid floor (3D horizon)
  const hy = H * 0.78 + vy * 2;
  if (hy < H) {
    ctx.save();
    ctx.strokeStyle = accent; ctx.lineWidth = 1;
    ctx.globalAlpha = 0.18;
    const vxp = W / 2 - (cam.x * 0.4) % 60;
    for (let i = -16; i <= 16; i++) {
      ctx.beginPath(); ctx.moveTo(vxp + i * 10, hy); ctx.lineTo(vxp + i * 90, H + 80); ctx.stroke();
    }
    for (const d of [0, 6, 16, 30, 50, 78, 115]) {
      ctx.globalAlpha = 0.1 + d / 400;
      ctx.beginPath(); ctx.moveTo(0, hy + d); ctx.lineTo(W, hy + d); ctx.stroke();
    }
    ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(W, hy); ctx.stroke();
    ctx.restore();
  }
}

// ── World (camera space) ───────────────────────────────────────────────
function drawWorld(level) {
  drawBackground(level);
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  for (const h of level.hints)       drawHint(h);
  drawExit(level.exit);
  for (const r of level.rails)       drawRail(r);
  for (const p of level.platforms)   drawPlatformObj(p);
  for (const c of level.crumbles)    drawCrumble(c);
  for (const s of level.spikes)      drawSpikes(s);
  for (const l of level.lasers)      drawLaser(l);
  for (const cp of level.checkpoints) drawCheckpoint(cp);
  for (const s of level.shards)      drawShard(s);
  for (const d of level.drones)      drawDrone(d);
  for (const p of particles)         p.draw();
  drawPlayer();
  ctx.restore();

  // Chromatic flash on phase flip + vignette
  if (phaseFlash > 0) {
    ctx.save();
    ctx.globalAlpha = phaseFlash / 8 * 0.25;
    ctx.fillStyle = phaseColor(phase);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.65);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

// ── HUD (layout from Figma "Gameplay" + "06 · Mobile") ──────────────────
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function statChip(x, y, label, value, color = COL.text) {
  ctx.font = `500 15px ${FONT_MONO}`;
  const w = Math.max(64, ctx.measureText(value).width + 22);
  ctx.fillStyle = 'rgba(20,18,46,0.8)'; ctx.strokeStyle = COL.stroke; ctx.lineWidth = 1;
  roundRect(x, y, w, 42, 6); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.muted; ctx.font = `10px ${FONT_MONO}`; ctx.fillText(label, x + 11, y + 15);
  ctx.fillStyle = color; ctx.font = `500 15px ${FONT_MONO}`; ctx.fillText(value, x + 11, y + 34);
  return w;
}

function drawHUD(level) {
  const touch = document.body.classList.contains('has-touch');
  const left = touch ? 36 : 20;   // safe inset for the camera cutout
  ctx.save();
  // Level + stats
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.text2; ctx.font = `600 12px ${FONT_UI}`;
  ctx.fillText(`${level.code} · ${level.name}`, left, 22);
  let x = left;
  x += statChip(x, 30, 'TIME', fmtTime(timer)) + 8;
  statChip(x, 30, 'RESETS', String(deaths).padStart(2, '0'));

  // Phase pill (centre)
  const pc = phaseColor(phase), label = phase === 'N' ? 'PHASE · NOISE' : 'PHASE · SIGNAL';
  ctx.font = `600 13px ${FONT_UI}`;
  const pw = ctx.measureText(label).width + 44;
  const pxp = W / 2 - pw / 2;
  ctx.fillStyle = (phase === 'N' ? COL.noiseDim : COL.signalDim) + 'aa';
  ctx.strokeStyle = pc; ctx.lineWidth = 1.5;
  ctx.shadowBlur = 12 * SHADOW_SCALE; ctx.shadowColor = pc;
  roundRect(pxp, 14, pw, 30, 15); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = pc;
  ctx.beginPath(); ctx.arc(pxp + 18, 29, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillText(label, pxp + 30, 34);

  // Volt meter (right)
  const right = W - (touch ? 70 : 20);
  const cellW = 34, gap = 4, mw = VOLT_MAX * cellW + (VOLT_MAX - 1) * gap;
  const mx = right - mw;
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.volt; ctx.font = `600 12px ${FONT_UI}`; ctx.fillText('⚡ VOLT', mx, 24);
  ctx.fillStyle = COL.text; ctx.font = `500 13px ${FONT_MONO}`; ctx.fillText(`${volt}/${VOLT_MAX}`, mx + 58, 24);
  for (let i = 0; i < VOLT_MAX; i++) {
    ctx.shadowBlur = i < volt ? 8 * SHADOW_SCALE : 0; ctx.shadowColor = COL.volt;
    ctx.fillStyle = i < volt ? COL.volt : COL.voltDim;
    ctx.fillRect(mx + i * (cellW + gap), 32, cellW, 8);
  }
  ctx.shadowBlur = 0;

  // Overcharge combo
  if (combo > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = COL.volt; ctx.font = `bold 24px ${FONT_MONO}`;
    ctx.fillText(`×${combo}`, mx - 20, 34);
    ctx.fillStyle = COL.text2; ctx.font = `10px ${FONT_MONO}`;
    ctx.fillText('OVERCHARGE', mx - 20, 48);
  }

  if (!touch) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(168,163,217,0.45)'; ctx.font = `11px ${FONT_UI}`;
    ctx.fillText('A/D move · SPACE jump · SHIFT phase · K dash (+direction) · S in air pound · ESC pause · R restart', W / 2, H - 10);
  }
  ctx.restore();
}

function fmtTime(frames) {
  const s = frames / 60, m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;
}

// ── Menu screen ─────────────────────────────────────────────────────────
let menuHover = -1;
const MENU_COLS = 4, MENU_BW = 190, MENU_BH = 74, MENU_GAP = 16, MENU_Y = 250;

function menuRect(i) {
  const row = Math.floor(i / MENU_COLS), col = i % MENU_COLS;
  const inRow = Math.min(MENU_COLS, LEVEL_DEFS.length - row * MENU_COLS);
  const rowW = inRow * MENU_BW + (inRow - 1) * MENU_GAP;
  return { x: (W - rowW) / 2 + col * (MENU_BW + MENU_GAP), y: MENU_Y + row * (MENU_BH + MENU_GAP), w: MENU_BW, h: MENU_BH };
}

function menuHitTest(mx, my) {
  for (let i = 0; i < LEVEL_DEFS.length; i++) {
    const r = menuRect(i);
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) return i;
  }
  return -1;
}

function drawMenu() {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, COL.void); sky.addColorStop(1, '#140A33');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  drawBuildings(frameCount * 0.18, H, '#120F33', COL.signal + '44', 160, 300, 3141);
  drawBuildings(frameCount * 0.4,  H, '#0C0A26', COL.volt + '44', 100, 220, 2718);

  const t = frameCount * 0.04;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COL.noise; ctx.font = `11px ${FONT_MONO}`;
  ctx.fillText('A NEON CIRCUIT SUCCESSOR · PROTOTYPE', W / 2, 62);
  ctx.font = `900 74px ${FONT_DISPLAY}`;
  ctx.shadowBlur = (26 + Math.sin(t) * 8) * SHADOW_SCALE; ctx.shadowColor = COL.signal;
  const vw = ctx.measureText('VOLT').width, sw = ctx.measureText('SHIFT').width;
  const x0 = W / 2 - (vw + sw) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.text;   ctx.fillText('VOLT', x0, 140);
  ctx.fillStyle = COL.signal; ctx.fillText('SHIFT', x0 + vw, 140);
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = COL.text2; ctx.font = `15px ${FONT_UI}`;
  ctx.fillText('Flip the world between two phases. Dash, grind and wall-run through a 2.5D neon megacity.', W / 2, 180);
  ctx.fillStyle = COL.muted; ctx.font = `600 12px ${FONT_UI}`;
  ctx.fillText('SELECT A LEVEL', W / 2, 228);

  LEVEL_DEFS.forEach((def, i) => {
    const r = menuRect(i);
    const hov = menuHover === i, done = bestTimes[i];
    const edge = hov ? COL.signal : done ? COL.green : COL.stroke;
    ctx.fillStyle = hov ? 'rgba(34,240,255,0.12)' : COL.surface;
    ctx.strokeStyle = edge; ctx.lineWidth = 1.5;
    ctx.shadowBlur = hov ? 14 * SHADOW_SCALE : 0; ctx.shadowColor = COL.signal;
    roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
    ctx.fillStyle = COL.text; ctx.font = `bold 20px ${FONT_MONO}`; ctx.fillText(def.code, r.x + 14, r.y + 28);
    ctx.fillStyle = hov ? COL.signal : COL.text; ctx.font = `600 14px ${FONT_DISPLAY}`; ctx.fillText(def.name, r.x + 14, r.y + 50);
    ctx.fillStyle = done ? COL.green : COL.muted; ctx.font = `10px ${FONT_MONO}`;
    ctx.fillText(done ? `BEST ${fmtTime(done)}` : 'NOT CLEARED', r.x + 14, r.y + 66);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(168,163,217,0.5)'; ctx.font = `11px ${FONT_UI}`;
  ctx.fillText(document.body.classList.contains('has-touch') ? 'TAP A LEVEL TO BEGIN' : 'CLICK A LEVEL OR PRESS 1–7', W / 2, H - 16);
  ctx.restore();
}

// ── Pause screen ────────────────────────────────────────────────────────
function drawPaused() {
  ctx.save();
  ctx.fillStyle = 'rgba(5,4,13,0.7)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.shadowBlur = 20 * SHADOW_SCALE; ctx.shadowColor = COL.signal;
  ctx.fillStyle = COL.text; ctx.font = `800 52px ${FONT_DISPLAY}`;
  ctx.fillText('PAUSED', W / 2, H / 2 - 20);
  ctx.shadowBlur = 0; ctx.fillStyle = COL.text2; ctx.font = `13px ${FONT_UI}`;
  ctx.fillText(document.body.classList.contains('has-touch') ? 'TAP TO RESUME' : 'ESC / P — Resume  ·  R — Restart  ·  M — Main Menu', W / 2, H / 2 + 26);
  ctx.restore();
}

// ── Level-complete screen ───────────────────────────────────────────────
let completeTime = 0;

function drawLevelComplete() {
  ctx.save();
  ctx.fillStyle = 'rgba(5,4,13,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COL.green; ctx.font = `600 13px ${FONT_UI}`;
  ctx.fillText(`UPLINK ESTABLISHED · ${currentLevel.code} ${currentLevel.name}`, W / 2, 140);
  ctx.shadowBlur = 24 * SHADOW_SCALE; ctx.shadowColor = COL.signal;
  ctx.fillStyle = COL.text; ctx.font = `800 46px ${FONT_DISPLAY}`;
  ctx.fillText('LEVEL CLEAR', W / 2, 196);
  ctx.shadowBlur = 0;
  ctx.font = `500 18px ${FONT_MONO}`;
  ctx.fillStyle = COL.text;  ctx.fillText(`TIME ${fmtTime(completeTime)}`, W / 2, 246);
  ctx.fillStyle = COL.text2; ctx.fillText(`RESETS ${deaths}   ·   MAX OVERCHARGE ×${comboBest}`, W / 2, 276);
  const bt = bestTimes[levelIdx];
  if (bt && completeTime <= bt) {
    ctx.fillStyle = COL.volt; ctx.font = `bold 15px ${FONT_DISPLAY}`;
    ctx.fillText('★ NEW PERSONAL BEST ★', W / 2, 312);
  }
  const blink = Math.sin(frameCount * 0.08) > 0;
  const touch = document.body.classList.contains('has-touch');
  ctx.fillStyle = blink ? COL.text : 'rgba(242,240,255,0.35)'; ctx.font = `13px ${FONT_UI}`;
  const last = levelIdx >= LEVEL_DEFS.length - 1;
  ctx.fillText(touch ? (last ? 'TAP FOR VICTORY SCREEN' : 'TAP TO CONTINUE')
                     : (last ? '[ ENTER ] Victory   [ ESC ] Menu' : '[ ENTER ] Next level   [ ESC ] Menu'), W / 2, 360);
  ctx.restore();
}

// ── Win screen ──────────────────────────────────────────────────────────
function drawWinScreen() {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, COL.void); sky.addColorStop(1, '#0B2A1E');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  for (const p of particles) p.draw();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowBlur = 28 * SHADOW_SCALE; ctx.shadowColor = COL.green;
  ctx.fillStyle = COL.text; ctx.font = `900 56px ${FONT_DISPLAY}`;
  ctx.fillText('ALL UPLINKS', W / 2, 110);
  ctx.fillStyle = COL.green; ctx.fillText('ONLINE', W / 2, 170);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COL.volt; ctx.font = `600 13px ${FONT_UI}`;
  ctx.fillText('BEST TIMES', W / 2, 220);
  LEVEL_DEFS.forEach((def, i) => {
    const bt = bestTimes[i];
    ctx.fillStyle = COL.text; ctx.font = `13px ${FONT_MONO}`;
    ctx.fillText(`${def.code}  ${def.name.padEnd(13)}  ${bt ? fmtTime(bt) : '—'}`, W / 2, 248 + i * 24);
  });
  const blink = Math.sin(frameCount * 0.07) > 0;
  ctx.fillStyle = blink ? COL.text : 'rgba(242,240,255,0.35)'; ctx.font = `13px ${FONT_UI}`;
  ctx.fillText(document.body.classList.contains('has-touch') ? 'TAP TO RETURN TO MENU' : '[ ENTER ] Return to menu', W / 2, 470);
  ctx.restore();
}
