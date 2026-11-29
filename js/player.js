// ── Player (SPARK) ─────────────────────────────────────────────────────
const player = {
  x: 80, y: 350,
  vx: 0, vy: 0,
  onGround: false,
  ground: null,      // platform currently stood on
  coyoteT: 0,
  jBuf: 0,
  facing: 1,
  legAnim: 0,
  blinkT: 0,
  dead: false,
  deathT: 0,
  respawning: false, // brief invincibility after respawn
  // VOLTSHIFT mechanics
  dashT: 0, dashDx: 0, dashDy: 0,
  trail: [],         // dash afterimages
  wallSide: 0,       // -1 conductive wall on the left, +1 on the right
  wallRunT: 0, lastWallSide: 0,
  kickLockT: 0,
  rail: null, railV: 0, railDir: 1,
  pounding: false,
  poundBuf: 0,       // frames until a requested pound starts (lets ↓+K become a down-dash)
  refillT: 0,

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.onGround = false; this.ground = null;
    this.coyoteT = 0; this.jBuf = 0;
    this.dead = false; this.deathT = 0;
    this.facing = 1; this.legAnim = 0;
    this.respawning = true;
    this.dashT = 0; this.trail = [];
    this.wallSide = 0; this.wallRunT = 0; this.lastWallSide = 0; this.kickLockT = 0;
    this.rail = null; this.pounding = false; this.poundBuf = 0; this.refillT = 0;
  },

  update(level) {
    this.blinkT++;
    if (this.respawning && this.blinkT > 30) this.respawning = false;

    if (this.dead) {
      this.deathT++;
      if (this.deathT === 40) this.respawn(level);
      return;
    }

    const { dx, dy } = inputDir();
    if (dx !== 0 && this.kickLockT === 0) this.facing = dx;

    if (pressed['ActPhase']) this.tryPhaseShift(level);
    if (pressed['ActDash'])  this.tryDash(dx, dy);
    if (pressed['ActPound'] && !this.onGround && !this.rail && this.dashT === 0 && !this.pounding) {
      this.poundBuf = POUND_BUF_T;
    }
    if (this.poundBuf > 0 && --this.poundBuf === 0 &&
        !this.onGround && !this.rail && this.dashT === 0 && !this.pounding) {
      this.pounding = true;
      sfxPound();
    }

    if (this.rail) this.updateRail(level);
    else           this.updateFree(level, dx);
    if (this.dead) return;

    if (this.jBuf > 0 && this.dashT === 0) this.jBuf--;
    if (this.kickLockT > 0) this.kickLockT--;
    if (this.onGround && dx !== 0) this.legAnim += 0.28;

    // Dash afterimages
    if (this.dashT > 0) this.trail.push({ x: this.x, y: this.y, life: 10 });
    this.trail = this.trail.filter(t => --t.life > 0);

    this.updateGroundEffects();

    // Level bounds
    if (this.x < 0) { this.x = 0; this.vx = 0; }
    if (this.x + P_W > level.width) { this.x = level.width - P_W; this.vx = 0; }
    if (this.y > level.height + 60) { this.die(); return; }

    this.checkInteractions(level);
  },

  // ─ Free movement (run, jump, dash, pound, walls) ──────────────────────
  updateFree(level, dx) {
    if (this.dashT > 0) {
      this.vx = this.dashDx * DASH_SPEED;
      this.vy = this.dashDy * DASH_SPEED;
      if (--this.dashT === 0) {
        this.vx = this.dashDx * P_SPEED * 1.3;
        this.vy = this.dashDy < 0 ? this.dashDy * 5 : 0;
      }
    } else if (this.pounding) {
      this.vx = 0;
      this.vy = POUND_VY;
    } else {
      // Horizontal: instant control at run speed, momentum preserved above it
      if (this.kickLockT === 0) {
        const target = dx * P_SPEED;
        if (Math.abs(this.vx) <= P_SPEED + 0.01) this.vx = target;
        else if (this.onGround) this.vx += (target - this.vx) * 0.2;
        else if (dx === 0 || Math.sign(dx) === Math.sign(this.vx)) this.vx *= 0.992;
        else this.vx += (target - this.vx) * 0.25;
      }

      this.vy = Math.min(this.vy + GRAV, MAX_FALL);

      // Wall-run / wall-slide on conductive walls
      const onWall = !this.onGround && this.wallSide !== 0;
      if (onWall && dx === this.wallSide) {
        if (jumpHeld() && this.wallRunT < WALL_RUN_T) {
          this.vy = WALL_RUN_VY; this.wallRunT++;
        } else if (this.vy > WALL_SLIDE_MAX) {
          this.vy = WALL_SLIDE_MAX;
        }
      }

      // Variable-height jump (early release cuts the apex)
      if (this.vy < -4 && !jumpHeld()) this.vy += 0.7;

      // Jump / wall-jump
      if (this.jBuf > 0) {
        if (this.coyoteT > 0) {
          this.vy = JUMP_F; this.coyoteT = 0; this.jBuf = 0;
          sfxJump();
        } else if (onWall) {
          this.vx = -this.wallSide * WALL_KICK_VX;
          this.vy = WALL_KICK_VY;
          this.facing = -this.wallSide;
          this.kickLockT = WALL_LOCK_T;
          this.jBuf = 0;
          sfxWallJump();
          wallSpark(this.wallSide > 0 ? this.x + P_W : this.x, this.y + P_H / 2);
        }
      }
    }

    this.x += this.vx;
    this.resolveX(level);

    const prevBottom = this.y + P_H;
    this.y += this.vy;
    this.onGround = false; this.ground = null;
    this.resolveY(level);

    if (this.onGround) this.coyoteT = COYOTE_T;
    else if (this.coyoteT > 0) this.coyoteT--;

    this.wallSide = this.probeWall(level);
    if (this.onGround) { this.wallRunT = 0; this.lastWallSide = 0; }
    else if (this.wallSide !== 0 && this.wallSide !== this.lastWallSide) {
      this.wallRunT = 0; this.lastWallSide = this.wallSide;   // fresh wall = fresh wall-run
    }

    if (!this.onGround && this.vy >= 0 && this.dashT === 0) this.tryAttachRail(level, prevBottom);
  },

  // ─ Rail grind ────────────────────────────────────────────────────────
  updateRail(level) {
    const r = this.rail;
    this.railV = Math.min(this.railV + RAIL_ACCEL, RAIL_MAX_V);
    this.vx = this.railDir * this.railV;
    this.x += this.vx;
    this.coyoteT = 0;

    const foot = this.x + P_W / 2;
    if (!r.covers(foot)) {             // rode off the end — keep momentum,
      this.rail = null; this.vy = 0;   // and allow a late jump (coyote time)
      this.coyoteT = COYOTE_T;
      return;
    }
    this.y = r.yAt(foot) - P_H;
    this.vy = 0;

    if (this.jBuf > 0) {               // jump off with rail speed
      this.rail = null; this.vy = JUMP_F; this.jBuf = 0;
      sfxJump();
      return;
    }
    // Hitting a solid while grinding knocks you off
    for (const p of solidsOf(level)) {
      if (this.overlaps(p.x, p.y, p.w, p.h)) { this.rail = null; this.resolveX(level); return; }
    }
    if (frameCount % 3 === 0) railSpark(foot, this.y + P_H);
  },

  tryAttachRail(level, prevBottom) {
    const foot = this.x + P_W / 2, bottom = this.y + P_H;
    for (const r of level.rails) {
      if (!r.covers(foot)) continue;
      const ry = r.yAt(foot);
      if (bottom >= ry - 2 && prevBottom <= ry + RAIL_SNAP) {
        this.rail = r;
        this.railDir = this.vx < 0 ? -1 : this.vx > 0 ? 1 : this.facing;
        this.railV = Math.max(Math.abs(this.vx), RAIL_MIN_V);
        this.y = ry - P_H; this.vy = 0;
        this.pounding = false; this.kickLockT = 0;
        bumpCombo(); sfxRail();
        return;
      }
    }
  },

  // ─ Phase Shift ───────────────────────────────────────────────────────
  tryPhaseShift(level) {
    if (phaseCd > 0) return;
    const prev = phase, prevY = this.y;
    phase = phase === 'S' ? 'N' : 'S';
    // A block may materialise inside SPARK: lift slightly or refuse the flip
    for (const p of solidsOf(level)) {
      if (!p.phase || !this.overlaps(p.x, p.y, p.w, p.h)) continue;
      const lift = this.y + P_H - p.y;
      if (lift > 0 && lift <= PHASE_SNAP_UP) this.y = p.y - P_H;
    }
    if (solidsOf(level).some(p => this.overlaps(p.x, p.y, p.w, p.h))) {
      phase = prev; this.y = prevY;
      phaseCd = PHASE_CD;
      sfxDeny();
      return;
    }
    phaseCd = PHASE_CD; phaseFlash = 8;
    bumpCombo();
    sfxPhase();
  },

  // ─ Volt Dash ─────────────────────────────────────────────────────────
  tryDash(dx, dy) {
    if (volt <= 0 || this.dashT > 0) return;
    let ddx = dx, ddy = dy;
    if (ddx === 0 && ddy === 0) ddx = this.facing;
    if (this.onGround && ddy > 0) ddy = 0;          // no dashing into the floor
    if (ddx === 0 && ddy === 0) ddx = this.facing;
    const len = Math.hypot(ddx, ddy);
    this.dashDx = ddx / len; this.dashDy = ddy / len;
    this.dashT = DASH_T;
    this.rail = null; this.pounding = false; this.poundBuf = 0; this.kickLockT = 0;
    volt--;
    bumpCombo();
    sfxDash();
    shakeAmt = Math.max(shakeAmt, 4);
  },

  // ─ Collisions ────────────────────────────────────────────────────────
  resolveX(level) {
    for (const p of solidsOf(level)) {
      if (this.overlaps(p.x, p.y, p.w, p.h)) {
        if (this.x + P_W / 2 < p.x + p.w / 2) this.x = p.x - P_W;
        else                                  this.x = p.x + p.w;
        this.vx = 0;
        if (this.dashT > 0 && this.dashDy === 0) this.dashT = 0;
      }
    }
  },

  resolveY(level) {
    for (const p of solidsOf(level)) {
      if (!this.overlaps(p.x, p.y, p.w, p.h)) continue;
      if (this.vy >= 0) {
        if (this.pounding && p.breakable) { this.breakBlock(p); continue; }
        this.y = p.y - P_H;
        this.vy = 0;
        this.onGround = true; this.ground = p;
        if (p.isCrumble) p.triggerFall();
        if (this.pounding) this.landPound();
        if (this.dashT > 0 && this.dashDy > 0) this.dashT = 0;
      } else {
        this.y = p.y + p.h;
        this.vy = 0;
        if (this.dashT > 0 && this.dashDy < 0) this.dashT = 0;
      }
    }
  },

  probeWall(level) {
    if (this.onGround) return 0;
    for (const p of solidsOf(level)) {
      if (!p.wall || this.y + P_H <= p.y + 2 || this.y >= p.y + p.h) continue;
      if (Math.abs(this.x + P_W - p.x) <= 1) return 1;
      if (Math.abs(this.x - (p.x + p.w)) <= 1) return -1;
    }
    return 0;
  },

  breakBlock(p) {
    p.broken = true;
    sfxBreak();
    shakeAmt = 16;
    bumpCombo(2);
    for (let i = 0; i < 4; i++) burst(p.x + p.w * (i + 0.5) / 4, p.y + p.h / 2, ['#FFC233', '#A8A3D9', '#1E1B42'], 8, 0.5);
  },

  landPound() {
    this.pounding = false;
    shakeAmt = Math.max(shakeAmt, 10);
    burst(this.x + P_W / 2, this.y + P_H, ['#FF2BD6', '#F2F0FF', '#A8A3D9'], 14, 2.5);
  },

  // Volt refills and Overcharge decays only on neutral (always-solid) ground
  updateGroundEffects() {
    const neutral = this.onGround && this.ground && !this.ground.phase && !this.ground.isCrumble;
    if (neutral) {
      if (volt < VOLT_MAX && ++this.refillT >= VOLT_REFILL_T) { volt++; this.refillT = 0; }
      if (combo > 0 && ++comboIdleT > COMBO_DECAY_T) combo = 0;
    } else {
      this.refillT = 0;
    }
  },

  // ─ Hazards, pickups, checkpoints, exit ────────────────────────────────
  checkInteractions(level) {
    for (const s of level.shards) {
      if (!s.taken && this.overlaps(s.x - 10, s.y - 14, 20, 28)) {
        s.taken = true; s.respawnT = 0;
        volt = Math.min(VOLT_MAX, volt + 1);
        bumpCombo();
        sfxShard();
        burst(s.x, s.y, ['#FFC233', '#FFF3C4'], 10, 1);
      }
    }

    for (const cp of level.checkpoints) {
      if (!cp.triggered && this.overlaps(cp.x - 12, cp.y - 44, 34, 54)) {
        cp.triggered = true;
        checkpointPos = { x: cp.x, y: cp.y - P_H, phase };
        spawnCheckpointFX(cp.x + 10, cp.y - 22);
        sfxCheckpoint();
      }
    }

    const ex = level.exit;
    if (this.overlaps(ex.x - 22, ex.y - 240, 54, 240)) { triggerComplete(); return; }  // gate + uplink beam

    if (this.respawning) return;   // grace period: no hazards

    for (const d of level.drones) {
      if (!d.alive || !this.overlaps(d.x, d.y, d.w, d.h)) continue;
      const fromAbove = this.vy > 0 && this.y + P_H - this.vy <= d.y + 8;
      if (this.pounding || fromAbove) {
        d.alive = false;
        this.vy = STOMP_BOUNCE; this.pounding = false;
        bumpCombo(3);
        sfxStomp();
        burst(d.x + d.w / 2, d.y + d.h / 2, ['#FF3355', '#FF2BD6', '#F2F0FF'], 16);
      } else { this.die(); return; }
    }

    for (const s of level.spikes) {
      const n = s.n || 1;
      if (this.overlaps(s.x + 3, s.y - SPIKE_H + 4, SPIKE_W * n - 6, SPIKE_H - 4)) { this.die(); return; }
    }

    if (this.dashT === 0) {          // Volt Dash grants i-frames vs lasers
      for (const l of level.lasers) {
        if (l.active && this.overlaps(l.x, l.y, l.bw, l.bh)) { this.die(); return; }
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
    this.rail = null; this.dashT = 0; this.pounding = false;
    burst(this.x + P_W / 2, this.y + P_H / 2, DEATH_COLORS);
    sfxDeath();
    shakeAmt = 18;
  },

  respawn(level) {
    deaths++;
    const cp = checkpointPos;
    this.reset(cp ? cp.x : level.spawn.x, cp ? cp.y : level.spawn.y);
    this.blinkT = 0;
    phase = cp ? cp.phase : level.startPhase;
    volt = VOLT_MAX; combo = 0; comboIdleT = 0; phaseCd = 0;
    resetLevelObjects(level);
    particles = particles.filter(p => p.life > 5);
    snapCamera(level);
  },
};

// Platforms that are solid right now (phase-aware, unbroken, crumbles not gone)
function solidsOf(level) {
  const out = [];
  for (const p of level.platforms) if (!p.broken && phaseActive(p.phase)) out.push(p);
  for (const c of level.crumbles)  if (!c.gone) out.push(c);
  return out;
}
