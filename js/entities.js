// ── Disappearing Platform ──────────────────────────────────────────────
class DispPlatform {
  constructor(cfg) {
    this.x = cfg.x; this.y = cfg.y;
    this.w = cfg.w; this.h = cfg.h || 20;
    this.delay     = cfg.delay || 55;
    this.respawnIn = 200;
    this.isDisp    = true;
    this.reset();
  }
  reset() { this.timer = 0; this.gone = false; this.respawnT = 0; }
  get active() { return !this.gone; }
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
  draw(camX) {
    if (this.gone) return;
    const flashing = this.timer > 0 && Math.floor(frameCount / 4) % 2 === 1;
    const alpha = this.timer > 0 ? Math.max(0.25, 1 - this.timer / this.delay * 0.7) : 1;
    ctx.globalAlpha = flashing ? 0.25 : alpha;
    drawPlatform(this.x, this.y, this.w, this.h, camX, '#2a1200', '#ff8800');
    ctx.globalAlpha = 1;
  }
}

// ── Laser ──────────────────────────────────────────────────────────────
class LaserObj {
  constructor(cfg) {
    this.x      = cfg.x;
    this.y      = cfg.y || 0;
    this.dir    = cfg.dir || 'v';   // 'v' = vertical (from y=0 to platform), 'h' = horizontal
    this.len    = cfg.len;           // for 'v': height of beam; for 'h': width
    this.onTime = cfg.onTime  || 55;
    this.offTime= cfg.offTime || 65;
    this.offset = cfg.offset  || 0;
    this.timer  = this.offset;
    this.active = false;

    if (this.dir === 'v') { this.bw = 8; this.bh = this.len; }
    else                  { this.bw = this.len; this.bh = 8;  }
  }
  update() {
    this.timer++;
    this.active = (this.timer % (this.onTime + this.offTime)) < this.onTime;
  }
  // collision rect
  get rect() { return { x: this.x, y: this.y, w: this.bw, h: this.bh }; }

  draw(camX) {
    const sx = this.x - camX;
    const sy = this.y;
    const phase = this.timer % (this.onTime + this.offTime);
    const timeToOn = (this.onTime + this.offTime) - phase;
    ctx.save();

    if (this.dir === 'v') {
      // Emitter boxes top and bottom
      ctx.shadowBlur = 12 * SHADOW_SCALE; ctx.shadowColor = '#00ffcc';
      ctx.fillStyle = '#007755';
      ctx.fillRect(sx - 5, sy - 6, this.bw + 10, 7);
      ctx.fillRect(sx - 5, sy + this.len - 2, this.bw + 10, 7);

      if (this.active) {
        // Beam
        const grd = ctx.createLinearGradient(sx, sy, sx + this.bw, sy);
        grd.addColorStop(0,   'rgba(0,255,200,0.3)');
        grd.addColorStop(0.5, 'rgba(0,255,200,1.0)');
        grd.addColorStop(1,   'rgba(0,255,200,0.3)');
        ctx.shadowBlur = 22 * SHADOW_SCALE; ctx.shadowColor = '#00ffcc';
        ctx.fillStyle = grd;
        ctx.fillRect(sx, sy, this.bw, this.len);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(sx + 2, sy, this.bw - 4, this.len);
      } else if (timeToOn < 35) {
        // Warning pulse
        const w = (Math.sin(frameCount * 0.35) * 0.5 + 0.5) * 0.35;
        ctx.globalAlpha = w;
        ctx.fillStyle = '#00ffcc';
        ctx.fillRect(sx, sy, this.bw, this.len);
      }
    } else {
      // Horizontal laser
      ctx.shadowBlur = 12 * SHADOW_SCALE; ctx.shadowColor = '#00ffcc';
      ctx.fillStyle = '#007755';
      ctx.fillRect(sx - 7, sy - 5, 8, this.bh + 10);
      ctx.fillRect(sx + this.len - 1, sy - 5, 8, this.bh + 10);

      if (this.active) {
        const grd = ctx.createLinearGradient(sx, sy, sx, sy + this.bh);
        grd.addColorStop(0,   'rgba(0,255,200,0.3)');
        grd.addColorStop(0.5, 'rgba(0,255,200,1.0)');
        grd.addColorStop(1,   'rgba(0,255,200,0.3)');
        ctx.shadowBlur = 22 * SHADOW_SCALE; ctx.shadowColor = '#00ffcc';
        ctx.fillStyle = grd;
        ctx.fillRect(sx, sy, this.len, this.bh);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(sx, sy + 2, this.len, this.bh - 4);
      } else if (timeToOn < 35) {
        const w = (Math.sin(frameCount * 0.35) * 0.5 + 0.5) * 0.35;
        ctx.globalAlpha = w;
        ctx.fillStyle = '#00ffcc';
        ctx.fillRect(sx, sy, this.len, this.bh);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
