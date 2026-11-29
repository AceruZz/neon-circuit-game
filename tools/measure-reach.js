#!/usr/bin/env node
// Measures real movement reach in the simulator (used to tune gate sizes).
// Runs on an empty flat test level with no gaps: jumps from x=1000 and reports
// horizontal distance travelled until feet return to floor height.
'use strict';
const { load } = require('./sim');

function measure(label, taps) {
  const s = load(); s.start(0);
  const lv = s.g.level;
  lv.platforms.length = 0; lv.platforms.push({ x: 0, y: 2000, w: 99999, h: 20 }); // far floor
  lv.width = 99999; lv.height = 99999;
  lv.exit.x = -9999;
  const p = s.g.player; p.x = 1000; p.y = 382; p.vx = 4.8; p.vy = 0;
  // fake a floor at y=410 by measuring when feet come back to 410
  let f = 0, peak = 0; const x0 = p.x;
  p.coyoteT = 8; s.g.fireAction('ActJump');
  for (; f < 400; f++) {
    for (const [at, act, held] of taps) if (f === at) { s.g.fireAction(act); }
    s.g.keys['KeyD'] = true; s.g.keys['Space'] = true;
    for (const [at, , held] of taps) if (held && f >= at && f < at + 9) s.g.keys[held] = true;
    s.g.update();
    for (const [, , held] of taps) if (held) s.g.keys[held] = false;
    peak = Math.max(peak, 382 - p.y);
    if (f > 5 && p.y >= 382) break;
  }
  console.log(`${label.padEnd(26)} dx=${(p.x - x0).toFixed(0)}px  height=${peak.toFixed(0)}px  airtime=${f}f`);
}
measure('jump', []);
measure('jump + dash @apex', [[20, 'ActDash']]);
measure('jump + 2 dashes', [[18, 'ActDash'], [27, 'ActDash']]);
measure('jump + 3 dashes', [[16, 'ActDash'], [25, 'ActDash'], [34, 'ActDash']]);
measure('jump + 3 up-dashes', [[16, 'ActDash', 'KeyW'], [25, 'ActDash', 'KeyW'], [34, 'ActDash', 'KeyW']]);
