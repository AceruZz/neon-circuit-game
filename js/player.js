// ── Player ─────────────────────────────────────────────────────────────
const player = {
  x: 80, y: 350,
  vx: 0, vy: 0,
  onGround: false,
  coyoteT: 0,
  jBuf: 0,
  facing: 1,
  legAnim: 0,
  blinkT: 0,
  dead: false,
  deathT: 0,
  respawning: false, // brief invincibility after respawn

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.onGround = false;
    this.coyoteT = 0; this.jBuf = 0;
    this.dead = false; this.deathT = 0;
    this.facing = 1; this.legAnim = 0;
    this.respawning = true;
  },

  update(level) {
    this.blinkT++;
    if (this.respawning && this.blinkT % 6 === 0) {
      // count 30 frames of respawn invincibility
      if (this.blinkT > 30) this.respawning = false;
    }

    if (this.dead) {
      this.deathT++;
      if (this.deathT === 55) {
        deaths++;
        const cp = checkpointPos;
        const rx = cp ? cp.x : level.spawn.x;
        const ry = cp ? cp.y : level.spawn.y;
        this.reset(rx, ry);
        this.blinkT = 0;
        for (const dp of level.dispPlatforms) dp.reset();
        particles = particles.filter(p => p.life > 5); // clean old particles
      }
      return;
    }

    // ─ Horizontal input
    let dx = 0;
    if (keys['ArrowLeft']  || keys['KeyA']) dx = -1;
    if (keys['ArrowRight'] || keys['KeyD']) dx = 1;
    if (dx !== 0) this.facing = dx;
    this.vx = dx * P_SPEED;

    // ─ Gravity
    this.vy = Math.min(this.vy + GRAV, MAX_FALL);

    // ─ Variable-height jump
    if (this.vy < -4 && !(keys['Space'] || keys['ArrowUp'] || keys['KeyW'])) {
      this.vy += 0.7; // early-release cuts apex
    }

    // ─ Jump
    if (this.jBuf > 0 && this.coyoteT > 0) {
      this.vy = JUMP_F;
      this.coyoteT = 0; this.jBuf = 0;
      sfxJump();
    }
    if (this.jBuf > 0) this.jBuf--;

    // ─ Horizontal move + collision
    this.x += this.vx;
    this.resolveX(level);

    // ─ Vertical move + collision
    this.y += this.vy;
    this.onGround = false;
    this.resolveY(level);

    // ─ Coyote time
    if (this.onGround) this.coyoteT = COYOTE_T;
    else if (this.coyoteT > 0) this.coyoteT--;

    // ─ Leg animation
    if (this.onGround && dx !== 0) this.legAnim += 0.28;

    // ─ Level bounds
    if (this.x < 0) { this.x = 0; this.vx = 0; }
    if (this.x + P_W > level.width) { this.x = level.width - P_W; this.vx = 0; }

    // ─ Fall into void
    if (this.y > H + 120) this.die();

    if (this.respawning) return; // skip hazards during grace period

    // ─ Spike collisions
    for (const s of level.spikes) {
      if (this.overlaps(s.x, s.y - SPIKE_H, SPIKE_W, SPIKE_H)) { this.die(); return; }
    }

    // ─ Laser collisions
    for (const laser of level.lasers) {
      if (laser.active && this.overlaps(laser.x, laser.y, laser.bw, laser.bh)) { this.die(); return; }
    }

    // ─ Checkpoint triggers
    for (const cp of level.checkpoints) {
      if (!cp.triggered && this.overlaps(cp.x - 12, cp.y - 44, 34, 54)) {
        cp.triggered = true;
        checkpointPos = { x: cp.x, y: cp.y - P_H };
        spawnCheckpointFX(cp.x + 10, cp.y - 22);
        sfxCheckpoint();
      }
    }

    // ─ Exit trigger
    const ex = level.exit;
    if (this.overlaps(ex.x - 22, ex.y - 52, 54, 64)) {
      triggerComplete();
    }
  },

  resolveX(level) {
    const all = allSolids(level);
    for (const p of all) {
      if (this.overlaps(p.x, p.y, p.w, p.h)) {
        if (this.vx > 0) { this.x = p.x - P_W; }
        else              { this.x = p.x + p.w; }
        this.vx = 0;
      }
    }
  },

  resolveY(level) {
    const all = allSolids(level);
    for (const p of all) {
      if (this.overlaps(p.x, p.y, p.w, p.h)) {
        if (this.vy >= 0) {
          this.y = p.y - P_H;
          this.vy = 0;
          this.onGround = true;
          if (p.isDisp) p.triggerFall();
        } else {
          this.y = p.y + p.h;
          this.vy = 0;
        }
      }
    }
  },

  overlaps(rx, ry, rw, rh) {
    return this.x < rx + rw && this.x + P_W > rx &&
           this.y < ry + rh && this.y + P_H > ry;
  },

  die() {
    if (this.dead || this.respawning) return;
    this.dead = true; this.deathT = 0;
    burst(this.x + P_W / 2, this.y + P_H / 2, DEATH_COLORS);
    sfxDeath();
    shakeAmt = 18;
  },

  draw() {
    if (this.dead) return;

    // Flicker during respawn grace
    if (this.respawning && Math.floor(frameCount / 4) % 2 === 1) return;

    const px = Math.round(this.x - cam.x);
    const py = Math.round(this.y);

    ctx.save();

    // ─ Antenna
    ctx.shadowBlur = 12 * SHADOW_SCALE; ctx.shadowColor = '#ff00ff';
    ctx.fillStyle = '#cc00cc';
    ctx.fillRect(px + 10, py - 4, 2, 4);
    ctx.fillStyle = '#ff00ff';
    ctx.beginPath();
    ctx.arc(px + 11, py - 6, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // ─ Head shell
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#111128';
    ctx.fillRect(px + 4, py + 1, 14, 8);
    ctx.strokeStyle = '#00bfff'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 4.75, py + 1.75, 12.5, 6.5);

    // ─ Visor
    const blink = this.blinkT % 145 < 6;
    ctx.shadowBlur = blink ? 0 : 16 * SHADOW_SCALE;
    ctx.shadowColor = '#00ffff';
    ctx.fillStyle = blink ? '#00080f' : '#00e5ff';
    ctx.fillRect(px + 6, py + 3, 10, 4);
    if (!blink) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(px + 7, py + 3, 3, 2);
    }

    // ─ Body
    ctx.shadowBlur = 10 * SHADOW_SCALE; ctx.shadowColor = '#0055aa';
    ctx.fillStyle = '#181830';
    ctx.fillRect(px + 2, py + 9, 18, 17);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#00bfff'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 2.75, py + 9.75, 16.5, 15.5);

    // Body panel details
    ctx.strokeStyle = 'rgba(0,191,255,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 5, py + 14); ctx.lineTo(px + 17, py + 14);
    ctx.moveTo(px + 5, py + 19); ctx.lineTo(px + 17, py + 19);
    ctx.stroke();

    // ─ Energy core (chest)
    ctx.shadowBlur = 14 * SHADOW_SCALE; ctx.shadowColor = '#ff00ff';
    ctx.fillStyle = '#ff00ff';
    ctx.beginPath();
    ctx.arc(px + 11, py + 22, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,200,255,0.6)';
    ctx.beginPath();
    ctx.arc(px + 10, py + 21, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // ─ Thruster glow when airborne
    if (!this.onGround && this.vy > 0) {
      const tg = Math.min(1, this.vy / MAX_FALL);
      ctx.shadowBlur = 18 * tg * SHADOW_SCALE; ctx.shadowColor = '#8800ff';
      ctx.fillStyle = `rgba(136,0,255,${0.35 * tg})`;
      ctx.fillRect(px + 5, py + 26, 5, 4 * tg);
      ctx.fillRect(px + 12, py + 26, 5, 4 * tg);
    }

    // ─ Legs
    ctx.shadowBlur = 0;
    const legOff = this.onGround ? Math.sin(this.legAnim) * 5 : 0;
    ctx.fillStyle = '#22224a';
    ctx.fillRect(px + 4,  py + 25, 6, 3 + legOff);
    ctx.fillRect(px + 12, py + 25, 6, 3 - legOff);
    ctx.shadowBlur = 4 * SHADOW_SCALE; ctx.shadowColor = '#00bfff';
    ctx.fillStyle = '#00bfff';
    ctx.fillRect(px + 4,  py + 26, 6, 1.5);
    ctx.fillRect(px + 12, py + 26, 6, 1.5);

    ctx.restore();
  }
};

// Get all currently solid platforms (including non-gone disp platforms)
function allSolids(level) {
  return [
    ...level.platforms,
    ...level.dispPlatforms.filter(d => !d.gone),
  ];
}
