#!/usr/bin/env node
// Verifies every prototype level:
//   1. a scripted run reaches the exit (level is beatable), and
//   2. the level's gate is impossible without its mechanic (negative checks).
// Usage: node tools/verify-levels.js [levelIndex] [--trace]
'use strict';
const { load } = require('./sim');

const X  = x => p => p.x >= x;
const XL = x => p => p.x <= x;
const ground = p => p.onGround;
// walk right to x, jump (held for `hold` frames), optionally phase after `flipAt` frames, land
function hop(x, { hold = 14, flipAt = null, dir = 'R' } = {}) {
  const steps = [[X(x), dir]];
  if (flipAt === null) steps.push([hold, dir + 'J', 'j']);
  else steps.push([flipAt, dir + 'J', 'j'], [Math.max(1, hold - flipAt), dir + 'J', 'p']);
  steps.push([ground, dir]);
  return steps;
}

// approach drone i, jump, and Ground Pound when right above it
function poundDrone(i) {
  const d = g => g.level.drones[i];
  return [
    [(p, g) => !d(g).alive || (d(g).x - p.x < 75 && d(g).x - p.x > 10), 'R'],
    [1, 'RJ', 'j'],
    // the pound starts POUND_BUF_T (4) frames after ↓ — aim at where the drone will be
    [(p, g) => !d(g).alive || p.onGround ||
      (Math.abs(p.x + P_W2 - (d(g).x + 4 * d(g).dir * d(g).speed + 15)) < 12 && p.vy > -6), 'RJ'],
    [1, '', 'd'], [ground, ''],
  ];
}
const P_W2 = 11;

// jump at the right wall, then kick back and forth until above `topY`, then step right
function wallClimb(topY, kicks = 11) {
  const steps = [[10, 'RJ', 'j'], [p => p.wallSide === 1, 'RJ']];
  for (let i = 0; i < kicks; i++) {
    const toward = i % 2 === 0 ? 'L' : 'R';      // after kicking off the right wall, hold left
    const side = i % 2 === 0 ? -1 : 1;
    let n = 0;   // kick lasts one frame; skipped once SPARK is above the wall top
    steps.push([p => p.y < topY || n++ >= 1, toward + 'J', 'j'], [p => p.wallSide === side || p.y < topY, toward + 'J']);
  }
  steps.push([40, 'RJ', 'j']);
  return steps;
}

const SOLUTIONS = {
  // 1-1 COLD BOOT — phase through the SIGNAL wall, then back through the NOISE wall
  0: [
    [X(570), 'R'], [2, '', 'p'],
    ...hop(1290), ...hop(1440), ...hop(1580),
    [X(1770), 'R'], [2, '', 'p'],
    ...hop(2140),
    [400, 'R'],
  ],
  // 1-2 SPLIT SIGNAL — flip during jumps, then thread the phase lasers
  1: [
    ...hop(380),
    ...hop(568, { flipAt: 8 }),
    ...hop(818, { flipAt: 8 }),
    ...hop(1008),
    [X(1260), 'R'], [1, 'R', 'p'],
    [X(1400), 'R'], [1, 'R', 'p'],
    [X(1540), 'R'], [1, 'R', 'p'],
    [X(1680), 'R'], [1, 'R', 'p'],
    ...hop(1880, { hold: 8, flipAt: 4 }),
    ...hop(2075, { hold: 10, flipAt: 4 }),
    ...hop(2285, { hold: 8, flipAt: 4 }),
    ...hop(2495, { hold: 8, flipAt: 4 }),
    ...hop(2685, { hold: 8 }),
    [400, 'R'],
  ],
  // 2-1 EXPRESS LANE — jump+dash gaps, dash through a laser, up-dash a ledge
  2: [
    [X(690), 'R'], [18, 'RJ', 'j'], [10, 'R', 'k'], [ground, 'R'],
    [X(1290), 'R'], [10, 'R', 'k'], [ground, 'R'],
    [X(1530), 'R'], [16, 'RJ', 'j'], [10, 'R', 'k'], [12, 'R', 'k'], [ground, 'R'],
    [X(2400), 'R'], [20, 'RJ', 'j'], [10, 'RU', 'k'], [ground, 'R'],
    [X(2890), 'R'], [16, 'RJ', 'j'], [10, 'R', 'k'], [ground, 'R'],
    [400, 'R'],
  ],
  // 2-2 JUNCTION BOX — hop on the rails, jump off the long one at full speed
  3: [
    [X(585), 'R'], [8, 'RJ', 'j'], [p => p.rail, 'R'],
    [p => !p.rail, 'R'], [ground, 'R'],
    [X(1525), 'R'], [8, 'RJ', 'j'], [p => p.rail, 'R'],
    [X(2270), 'R'], [20, 'RJ', 'j'], [ground, 'R'],
    [400, 'R'],
  ],
  // 3-1 COLD FORGE — crumble steps, then wall-jump up the conductive shaft
  4: [
    ...hop(476, { hold: 3 }), ...hop(636, { hold: 3 }), ...hop(796, { hold: 3 }),
    [X(950), 'R'], ...wallClimb(175),
    [400, 'R'],
  ],
  // 4-1 ANTENNA — stomp both drones, then pound through the cracked slab
  5: [
    ...poundDrone(0), ...poundDrone(1),
    [X(1960), 'R'], [14, 'J', 'j'], [1, '', 'd'], [ground, ''],
    [400, 'R'],
  ],
  // 5-1 FIREWALL — phase wall, dash gap, rail chasm, wall shaft, drone, pound slab
  6: [
    [X(570), 'R'], [2, '', 'p'], [X(800), 'R'], [2, '', 'p'],
    [X(990), 'R'], [18, 'RJ', 'j'], [10, 'R', 'k'], [ground, 'R'],
    [X(1850), 'R'], [8, 'RJ', 'j'], [p => p.rail, 'R'],
    [X(2560), 'R'], [20, 'RJ', 'j'], [ground, 'R'],
    [X(3380), 'R'], ...wallClimb(135),
    [ground, 'R'], ...poundDrone(0),
    [X(4060), 'R'], [14, 'J', 'j'], [1, '', 'd'], [ground, ''],
    [600, 'R'],
  ],
};

// Negative checks: best effort WITHOUT the gate mechanic must fail.
const NEGATIVE = {
  0: { why: 'SIGNAL wall blocks without Phase Shift', steps: [[X(570), 'R'], [12, 'RJ', 'j'], [60, 'R']], expect: p => p.x < 600 },
  1: { why: 'NOISE landing pad is unreachable without a mid-air flip',
       steps: [...hop(380), ...hop(568), [40, 'R']], expect: (p, g) => p.dead || g.deaths > 0 },
  2: { why: '330px gap is too wide for a jump (even with coyote time)',
       steps: [[X(700), 'R'], [7, 'R'], [60, 'RJ', 'j']], expect: (p, g) => p.dead || g.deaths > 0 },
  3: { why: '1100px chasm: jump + all 3 dashes falls short',
       steps: [[X(1549), 'R'], [6, 'R'], [16, 'RJ', 'j'], [9, 'R', 'k'], [9, 'R', 'k'], [9, 'R', 'k'], [60, 'R']],
       expect: (p, g) => p.dead || g.deaths > 0, noRails: true },
  4: { why: '740px shaft: jump + 3 up-dashes cannot reach the top without wall-jumps',
       steps: [[X(940), 'R'], [16, 'J', 'j'], [9, 'U', 'k'], [9, 'U', 'k'], [9, 'U', 'k'], [80, 'R']],
       expect: p => p.y > 300, noWalls: true },
  5: { why: 'cracked slab survives a normal landing (needs Ground Pound)',
       steps: [[(p, g) => g.level.drones[0].x - p.x < 95, 'R'], [14, 'RJ', 'j'], [p => p.onGround, 'R'],
               [(p, g) => g.level.drones[1].x - p.x < 95, 'R'], [14, 'RJ', 'j'], [p => p.onGround, 'R'],
               [X(1960), 'R'], [30, 'J', 'j'], [30, ''], [9, 'D', 'k'], [30, '']],
       expect: p => p.y < 420 },
};

function main() {
  const args = process.argv.slice(2);
  const only = args.find(a => /^\d+$/.test(a));
  const trace = args.includes('--trace');
  let fail = 0;
  for (const [idx, steps] of Object.entries(SOLUTIONS)) {
    if (only !== undefined && only !== idx) continue;
    const sim = load();
    sim.start(+idx);
    const name = `${sim.g.level.code} ${sim.g.level.name}`;
    const r = sim.run(steps, { trace });
    const ok = r.result === 'complete';
    if (!ok) fail++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(18)} ${r.result} after ${r.frames}f` + (ok ? ` (${(r.frames / 60).toFixed(1)}s)` : ` at x=${r.x.toFixed(0)} y=${r.y.toFixed(0)}`));
    if (!ok && trace) console.log(r.log.slice(-25).join('\n'));

    const neg = NEGATIVE[idx];
    if (neg) {
      const s2 = load(); s2.start(+idx);
      if (neg.noRails) s2.g.level.rails.length = 0;
      if (neg.noWalls) for (const p of s2.g.level.platforms) p.wall = false;
      s2.run(neg.steps, { stopOnDeath: false });
      const held = neg.expect(s2.g.player, s2.g) && s2.g.state === 'playing';
      if (!held) fail++;
      console.log(`${held ? 'PASS' : 'FAIL'}  ${''.padEnd(18)} gate: ${neg.why}`);
    }
  }
  process.exit(fail ? 1 : 0);
}

if (require.main === module) main();
module.exports = { SOLUTIONS, NEGATIVE, hop };
