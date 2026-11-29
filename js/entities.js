// ── Entities ───────────────────────────────────────────────────────────
// Logic only — every draw routine lives in drawing.js.

// ── Crumble block (Overload platform) ──────────────────────────────────
class Crumble {
  constructor(cfg) {
    this.x = cfg.x; this.y = cfg.y;
    this.w = cfg.w; this.h = cfg.h || 20;
    this.delay     = cfg.delay || 55;
    this.respawnIn = 210;
    this.isCrumble = true;
    this.reset();
  }
  reset() { this.timer = 0; this.gone = false; this.respawnT = 0; }
  update() {
    if (this.gone) {
      if (++this.respawnT >= this.respawnIn) this.reset();
      return;
    }
    if (this.timer > 0 && ++this.timer >= this.delay) {
      this.gone = true; this.respawnT = 0;
    }
  }
  triggerFall() { if (this.timer === 0) this.timer = 1; }
}

// ── Laser (optionally phase-bound) ─────────────────────────────────────
// offTime 0 = always on. A phase-bound laser is harmless in the other phase.
class Laser {
  constructor(cfg) {
    this.x      = cfg.x;
    this.y      = cfg.y || 0;
    this.dir    = cfg.dir || 'v';
    this.len    = cfg.len;
    this.phase  = cfg.phase || null;
    this.onTime = cfg.onTime  || 55;
    this.offTime= cfg.offTime === undefined ? 65 : cfg.offTime;
    this.offset = cfg.offset  || 0;
    if (this.dir === 'v') { this.bw = 8; this.bh = this.len; }
    else                  { this.bw = this.len; this.bh = 8;  }
    this.reset();
  }
  reset() { this.timer = this.offset; this.on = this.offTime === 0; }
  update() {
    this.timer++;
    this.on = this.offTime === 0 || (this.timer % (this.onTime + this.offTime)) < this.onTime;
  }
  // Lethal right now?
  get active() { return this.on && phaseActive(this.phase); }
  // Frames until the beam switches on (for the warning flicker)
  get timeToOn() {
    if (this.offTime === 0) return 0;
    const cyc = this.onTime + this.offTime;
    return cyc - (this.timer % cyc);
  }
}

// ── Grind rail (straight magnetic conduit) ─────────────────────────────
class Rail {
  constructor(cfg) {
    this.x1 = cfg.x1; this.y1 = cfg.y1;
    this.x2 = cfg.x2; this.y2 = cfg.y2;
  }
  covers(x) { return x >= this.x1 && x <= this.x2; }
  yAt(x)    { return this.y1 + (this.y2 - this.y1) * (x - this.x1) / (this.x2 - this.x1); }
}

// ── Sentry drone (patrols, stompable) ──────────────────────────────────
class Drone {
  constructor(cfg) {
    this.x0 = cfg.x; this.y = cfg.y;
    this.range = cfg.range || 200;
    this.speed = cfg.speed || 1.3;
    this.w = 30; this.h = 20;
    this.reset();
  }
  reset() { this.x = this.x0; this.dir = 1; this.alive = true; this.bob = 0; }
  update() {
    if (!this.alive) return;
    this.x += this.dir * this.speed;
    if (this.x > this.x0 + this.range) { this.x = this.x0 + this.range; this.dir = -1; }
    if (this.x < this.x0)              { this.x = this.x0;              this.dir = 1;  }
    this.bob += 0.08;
  }
}

// ── Volt shard (pickup: +1 dash charge, +Overcharge) ───────────────────
class Shard {
  constructor(cfg) { this.x = cfg.x; this.y = cfg.y; this.reset(); }
  reset() { this.taken = false; this.respawnT = 0; }
  update() {
    if (this.taken && ++this.respawnT >= 240) this.reset();
  }
}
