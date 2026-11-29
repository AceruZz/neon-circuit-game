// ── Particles ──────────────────────────────────────────────────────────
let particles = [];

class Particle {
  constructor(x, y, vx, vy, color, life, size = 3) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.color = color;
    this.life = life; this.maxLife = life;
    this.size = size;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    this.vy += 0.13;
    return --this.life > 0;
  }
  // Drawn in world space (caller applies the camera transform)
  draw() {
    const a = this.life / this.maxLife;
    const s = this.size * a;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.shadowBlur = 8 * SHADOW_SCALE; ctx.shadowColor = this.color;
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - s / 2, this.y - s / 2, s, s);
    ctx.restore();
  }
}

function burst(x, y, colors, count = 22, upBias = 1.5) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 1.5 + Math.random() * 5.5;
    particles.push(new Particle(
      x, y,
      Math.cos(ang) * spd,
      Math.sin(ang) * spd - upBias,
      colors[Math.floor(Math.random() * colors.length)],
      22 + Math.random() * 22,
      2.5 + Math.random() * 3.5
    ));
  }
}

// Win-screen confetti (called from update(), screen-space coordinates)
function spawnConfetti() {
  if (frameCount % 3 !== 0) return;
  const cols = ['#22F0FF', '#FF2BD6', '#FFC233', '#3DFFA2'];
  particles.push(new Particle(Math.random() * W, -20, (Math.random() - 0.5) * 3, 2 + Math.random() * 4,
    cols[Math.floor(Math.random() * cols.length)], 90 + Math.random() * 40, 5));
}

function wallSpark(x, y) {
  for (let i = 0; i < 6; i++) {
    particles.push(new Particle(x, y + (Math.random() - 0.5) * 16,
      (Math.random() - 0.5) * 2, -Math.random() * 2, '#22F0FF', 14 + Math.random() * 8, 2.5));
  }
}

function railSpark(x, y) {
  particles.push(new Particle(x, y, -player.vx * 0.2 + (Math.random() - 0.5), -1 - Math.random() * 2,
    Math.random() > 0.5 ? '#FFC233' : '#FFF3C4', 14, 2.5));
}

const DEATH_COLORS = ['#ff00ff', '#00ffff', '#ff2266', '#ffffff', '#8800ff', '#ffcc00'];
const CP_COLORS    = ['#ffd700', '#ffee88', '#ffffff', '#ffaa00'];

function spawnCheckpointFX(x, y) {
  for (let i = 0; i < 20; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
    const spd = 1 + Math.random() * 4;
    particles.push(new Particle(x, y, Math.cos(ang)*spd, Math.sin(ang)*spd,
      CP_COLORS[Math.floor(Math.random() * CP_COLORS.length)], 30 + Math.random()*18, 4));
  }
}
