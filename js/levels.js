// ── Level builder ──────────────────────────────────────────────────────
function buildLevel(def) {
  return {
    name:        def.name,
    width:       def.width,
    bgColors:    def.bgColors,
    spawn:       def.spawn,
    exit:        def.exit,
    checkpoints: def.checkpoints.map(c => ({ ...c, triggered: false })),
    platforms:   def.platforms.map(p => ({ ...p, h: p.h || 20 })),
    spikes:      def.spikes || [],
    dispPlatforms: (def.dispPlatforms || []).map(d => new DispPlatform(d)),
    lasers:        (def.lasers || []).map(l => new LaserObj(l)),
  };
}

function resetLevel(level) {
  for (const cp of level.checkpoints) cp.triggered = false;
  for (const dp of level.dispPlatforms) dp.reset();
  for (const l  of level.lasers) { l.timer = l.offset; l.active = false; }
}

// ── Level definitions ──────────────────────────────────────────────────
const LEVEL_DEFS = [
  /* ════════════════════════════════════════════════════════
     LEVEL 1 ─ BOOT SEQUENCE
     Introduces basic jumps + a spike gauntlet
     ════════════════════════════════════════════════════════ */
  {
    name: 'BOOT SEQUENCE',
    width: 2800,
    bgColors: ['#050008', '#0d0025', '#050012'],
    spawn: { x: 80, y: 382 },
    exit:  { x: 2670, y: 290 },
    checkpoints: [
      { x: 1255, y: 340 }
    ],
    platforms: [
      { x: 0,    y: 410, w: 300 },   // Start pad
      { x: 345,  y: 395, w: 90  },   // First hop
      { x: 485,  y: 375, w: 90  },   // Step up
      { x: 620,  y: 390, w: 220 },   // Spike platform
      { x: 890,  y: 375, w: 100 },   // After spikes
      { x: 1040, y: 355, w: 90  },
      { x: 1160, y: 340, w: 220 },   // Checkpoint
      { x: 1430, y: 315, w: 80  },   // Ascending stairs
      { x: 1560, y: 290, w: 80  },
      { x: 1690, y: 265, w: 80  },
      { x: 1820, y: 275, w: 180 },   // Breather
      { x: 2050, y: 285, w: 80  },   // Gap run
      { x: 2175, y: 285, w: 80  },
      { x: 2305, y: 282, w: 80  },
      { x: 2435, y: 285, w: 80  },
      { x: 2560, y: 290, w: 220 },   // Exit pad
    ],
    spikes: [
      { x: 690, y: 390 },
      { x: 722, y: 390 },
      { x: 754, y: 390 },
    ],
    dispPlatforms: [],
    lasers: [],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 2 ─ CIRCUIT BREACH
     Adds disappearing platforms + vertical lasers
     ════════════════════════════════════════════════════════ */
  {
    name: 'CIRCUIT BREACH',
    width: 3200,
    bgColors: ['#000510', '#001535', '#000a20'],
    spawn: { x: 80, y: 352 },
    exit:  { x: 3050, y: 235 },
    checkpoints: [
      { x: 1255, y: 295 },
      { x: 2325, y: 235 },
    ],
    platforms: [
      { x: 0,    y: 380, w: 230 },   // Start
      { x: 280,  y: 360, w: 90  },
      { x: 420,  y: 335, w: 90  },
      { x: 560,  y: 355, w: 90  },
      { x: 700,  y: 325, w: 90  },
      { x: 850,  y: 345, w: 120 },
      { x: 1030, y: 315, w: 90  },
      { x: 1170, y: 295, w: 220 },   // Checkpoint 1
      // Disappearing zone → solid
      { x: 1800, y: 278, w: 120 },
      { x: 1980, y: 258, w: 80  },
      { x: 2120, y: 240, w: 80  },
      { x: 2240, y: 235, w: 220 },   // Checkpoint 2
      // Laser zone
      { x: 2500, y: 248, w: 100 },
      { x: 2660, y: 248, w: 100 },
      { x: 2820, y: 248, w: 100 },
      { x: 2980, y: 242, w: 240 },   // Exit pad
    ],
    spikes: [
      { x: 292, y: 360 },
      { x: 432, y: 335 },
      { x: 712, y: 325 },
      { x: 862, y: 345 },
      { x: 894, y: 345 },
      { x: 1042, y: 315 },
    ],
    dispPlatforms: [
      { x: 1550, y: 308, w: 72, delay: 58 },
      { x: 1662, y: 292, w: 72, delay: 58 },
      { x: 1774, y: 310, w: 72, delay: 58 },
    ],
    lasers: [
      // Vertical barrier between post-cp2 platforms
      { dir: 'v', x: 2594, y: 0, len: 248, onTime: 52, offTime: 58, offset: 0  },
      { dir: 'v', x: 2754, y: 0, len: 248, onTime: 52, offTime: 58, offset: 55 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 3 ─ CORE MELTDOWN
     Full gauntlet: dense spikes, fast lasers, disp. platforms
     ════════════════════════════════════════════════════════ */
  {
    name: 'CORE MELTDOWN',
    width: 3700,
    bgColors: ['#080000', '#1a0008', '#0a0004'],
    spawn: { x: 80, y: 337 },
    exit:  { x: 3580, y: 232 },
    checkpoints: [
      { x: 1455, y: 260 },
      { x: 2720, y: 240 },
    ],
    platforms: [
      { x: 0,    y: 365, w: 190 },   // Start
      { x: 240,  y: 345, w: 65  },
      { x: 355,  y: 320, w: 65  },
      { x: 470,  y: 345, w: 65  },
      { x: 585,  y: 305, w: 65  },
      { x: 700,  y: 335, w: 65  },
      { x: 820,  y: 300, w: 80  },
      { x: 955,  y: 280, w: 80  },
      { x: 1090, y: 300, w: 80  },
      { x: 1225, y: 268, w: 80  },
      { x: 1380, y: 260, w: 170 },   // Checkpoint 1
      // Laser gauntlet
      { x: 1625, y: 288, w: 75  },
      { x: 1780, y: 268, w: 75  },
      { x: 1935, y: 288, w: 75  },
      { x: 2080, y: 262, w: 130 },   // Safe zone
      // Disappearing bridges
      { x: 2450, y: 248, w: 120 },   // Solid after disps
      // Checkpoint 2
      { x: 2640, y: 240, w: 200 },
      // Final gauntlet (small platforms w/ spikes)
      { x: 2910, y: 252, w: 68  },
      { x: 3040, y: 232, w: 68  },
      { x: 3170, y: 252, w: 68  },
      { x: 3305, y: 228, w: 68  },
      { x: 3460, y: 240, w: 250 },   // Exit pad
    ],
    spikes: [
      { x: 250,  y: 345 },
      { x: 282,  y: 345 },
      { x: 365,  y: 320 },
      { x: 480,  y: 345 },
      { x: 596,  y: 305 },
      { x: 710,  y: 335 },
      { x: 830,  y: 300 },
      { x: 965,  y: 280 },
      { x: 1100, y: 300 },
      { x: 1235, y: 268 },
      // Final gauntlet spikes (left-edge on each small platform)
      { x: 2915, y: 252 },
      { x: 3045, y: 232 },
      { x: 3175, y: 252 },
      { x: 3310, y: 228 },
    ],
    dispPlatforms: [
      { x: 2260, y: 270, w: 66, delay: 44 },
      { x: 2362, y: 254, w: 66, delay: 44 },
    ],
    lasers: [
      { dir: 'v', x: 1618, y: 0, len: 288, onTime: 42, offTime: 48, offset: 0  },
      { dir: 'v', x: 1773, y: 0, len: 268, onTime: 42, offTime: 48, offset: 45 },
      { dir: 'v', x: 1928, y: 0, len: 288, onTime: 42, offTime: 48, offset: 22 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 4 ─ GRID RUNNER
     Focuses on precise jumps over disappearing platforms
     ════════════════════════════════════════════════════════ */
  {
    name: 'GRID RUNNER',
    width: 3200,
    bgColors: ['#1a001a', '#2a0035', '#0f0015'],
    spawn: { x: 80, y: 350 },
    exit:  { x: 3050, y: 250 },
    checkpoints: [
      { x: 1450, y: 280 }
    ],
    platforms: [
      { x: 0,    y: 380, w: 200 }, // Start
      { x: 1350, y: 280, w: 200 }, // Checkpoint
      { x: 2950, y: 250, w: 250 }, // Exit
    ],
    spikes: [
      // Spikes on the checkpoint platform
      { x: 1360, y: 280 },
      { x: 1510, y: 280 },
    ],
    dispPlatforms: [
      { x: 280,  y: 360, w: 60, delay: 40 },
      { x: 420,  y: 340, w: 60, delay: 35 },
      { x: 560,  y: 320, w: 60, delay: 30 },
      { x: 700,  y: 300, w: 60, delay: 35 },
      { x: 840,  y: 280, w: 60, delay: 30 },
      { x: 980,  y: 260, w: 60, delay: 25 },
      { x: 1120, y: 240, w: 60, delay: 30 },
      // Post-checkpoint
      { x: 1650, y: 260, w: 80, delay: 50 },
      { x: 1800, y: 280, w: 80, delay: 40 },
      { x: 1950, y: 300, w: 80, delay: 35 },
      { x: 2100, y: 320, w: 80, delay: 40 },
      { x: 2250, y: 300, w: 80, delay: 30 },
      { x: 2400, y: 280, w: 80, delay: 25 },
      { x: 2550, y: 260, w: 80, delay: 35 },
      { x: 2700, y: 240, w: 80, delay: 30 },
    ],
    lasers: [],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 5 ─ LASER DANCE
     Heavy focus on lasers and tight timing
     ════════════════════════════════════════════════════════ */
  {
    name: 'LASER DANCE',
    width: 3500,
    bgColors: ['#001100', '#002211', '#000a00'],
    spawn: { x: 80, y: 350 },
    exit:  { x: 3350, y: 250 },
    checkpoints: [
      { x: 1550, y: 280 }
    ],
    platforms: [
      { x: 0,    y: 380, w: 200 },
      { x: 300,  y: 380, w: 1000 }, // Long run
      { x: 1400, y: 280, w: 300 }, // Checkpoint
      { x: 1800, y: 280, w: 1400 }, // Long run 2
      { x: 3300, y: 250, w: 200 }, // Exit
    ],
    spikes: [],
    dispPlatforms: [],
    lasers: [
      { dir: 'v', x: 400, y: 0, len: 380, onTime: 30, offTime: 40, offset: 0 },
      { dir: 'v', x: 550, y: 0, len: 380, onTime: 30, offTime: 40, offset: 20 },
      { dir: 'v', x: 700, y: 0, len: 380, onTime: 30, offTime: 40, offset: 40 },
      { dir: 'v', x: 850, y: 0, len: 380, onTime: 30, offTime: 40, offset: 60 },
      { dir: 'v', x: 1000, y: 0, len: 380, onTime: 30, offTime: 40, offset: 80 },
      { dir: 'v', x: 1150, y: 0, len: 380, onTime: 30, offTime: 40, offset: 100 },
      
      { dir: 'v', x: 1900, y: 0, len: 280, onTime: 20, offTime: 30, offset: 0 },
      { dir: 'v', x: 2050, y: 0, len: 280, onTime: 20, offTime: 30, offset: 10 },
      { dir: 'v', x: 2200, y: 0, len: 280, onTime: 20, offTime: 30, offset: 20 },
      { dir: 'v', x: 2350, y: 0, len: 280, onTime: 20, offTime: 30, offset: 30 },
      { dir: 'v', x: 2500, y: 0, len: 280, onTime: 20, offTime: 30, offset: 40 },
      { dir: 'v', x: 2650, y: 0, len: 280, onTime: 20, offTime: 30, offset: 0 },
      { dir: 'v', x: 2800, y: 0, len: 280, onTime: 20, offTime: 30, offset: 10 },
      { dir: 'v', x: 2950, y: 0, len: 280, onTime: 20, offTime: 30, offset: 20 },
      { dir: 'v', x: 3100, y: 0, len: 280, onTime: 20, offTime: 30, offset: 30 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 6 ─ THE TOWER
     Lots of verticality and stairs combined with spikes
     ════════════════════════════════════════════════════════ */
  {
    name: 'THE TOWER',
    width: 3200,
    bgColors: ['#0d0015', '#2b0035', '#0f001f'],
    spawn: { x: 80, y: 350 },
    exit:  { x: 3000, y: 380 },
    checkpoints: [
      { x: 1550, y: 150 }
    ],
    platforms: [
      { x: 0,    y: 380, w: 150 },
      { x: 200,  y: 340, w: 80 },
      { x: 320,  y: 300, w: 80 },
      { x: 440,  y: 260, w: 80 },
      { x: 560,  y: 220, w: 80 },
      { x: 680,  y: 180, w: 80 },
      { x: 800,  y: 140, w: 80 },
      { x: 920,  y: 180, w: 80 },
      { x: 1040, y: 220, w: 80 },
      { x: 1160, y: 260, w: 80 },
      { x: 1280, y: 220, w: 80 },
      { x: 1400, y: 180, w: 80 },
      { x: 1520, y: 150, w: 150 }, // Checkpoint
      { x: 1750, y: 150, w: 60 },
      { x: 1880, y: 190, w: 60 },
      { x: 2010, y: 230, w: 60 },
      { x: 2140, y: 270, w: 60 },
      { x: 2270, y: 310, w: 60 },
      { x: 2400, y: 350, w: 60 },
      { x: 2530, y: 390, w: 60 },
      { x: 2660, y: 350, w: 60 },
      { x: 2790, y: 390, w: 60 },
      { x: 2950, y: 380, w: 250 }, // Exit
    ],
    spikes: [
      { x: 230, y: 340 },
      { x: 470, y: 260 },
      { x: 830, y: 140 },
      { x: 1190, y: 260 },
      { x: 1770, y: 150 },
      { x: 2030, y: 230 },
      { x: 2290, y: 310 },
      { x: 2550, y: 390 },
    ],
    dispPlatforms: [],
    lasers: [],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 7 ─ ILLUSION
     Almost everything disappears, very few safe spots
     ════════════════════════════════════════════════════════ */
  {
    name: 'ILLUSION',
    width: 3800,
    bgColors: ['#001a1a', '#003333', '#000d0d'],
    spawn: { x: 80, y: 350 },
    exit:  { x: 3600, y: 250 },
    checkpoints: [
      { x: 1800, y: 280 }
    ],
    platforms: [
      { x: 0,    y: 380, w: 150 },
      { x: 1750, y: 280, w: 150 }, // Checkpoint
      { x: 3550, y: 250, w: 250 }, // Exit
    ],
    spikes: [],
    dispPlatforms: [
      { x: 220,  y: 360, w: 90, delay: 20 },
      { x: 380,  y: 340, w: 90, delay: 20 },
      { x: 540,  y: 360, w: 90, delay: 20 },
      { x: 700,  y: 340, w: 90, delay: 20 },
      { x: 860,  y: 320, w: 90, delay: 20 },
      { x: 1020, y: 340, w: 90, delay: 20 },
      { x: 1180, y: 320, w: 90, delay: 20 },
      { x: 1340, y: 300, w: 90, delay: 20 },
      { x: 1500, y: 280, w: 90, delay: 20 },
      
      { x: 2000, y: 280, w: 70, delay: 15 },
      { x: 2150, y: 260, w: 70, delay: 15 },
      { x: 2300, y: 280, w: 70, delay: 15 },
      { x: 2450, y: 300, w: 70, delay: 15 },
      { x: 2600, y: 280, w: 70, delay: 15 },
      { x: 2750, y: 260, w: 70, delay: 15 },
      { x: 2900, y: 240, w: 70, delay: 15 },
      { x: 3050, y: 260, w: 70, delay: 15 },
      { x: 3200, y: 280, w: 70, delay: 15 },
      { x: 3350, y: 260, w: 70, delay: 15 },
    ],
    lasers: [],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 8 ─ NEON HELL
     Extremely tight jumps and laser arrays
     ════════════════════════════════════════════════════════ */
  {
    name: 'NEON HELL',
    width: 4000,
    bgColors: ['#2a0000', '#4a0000', '#1a0000'],
    spawn: { x: 80, y: 350 },
    exit:  { x: 3800, y: 250 },
    checkpoints: [
      { x: 2000, y: 280 }
    ],
    platforms: [
      { x: 0,    y: 380, w: 120 },
      { x: 200,  y: 360, w: 60 },
      { x: 350,  y: 340, w: 60 },
      { x: 500,  y: 360, w: 60 },
      { x: 650,  y: 320, w: 60 },
      { x: 800,  y: 340, w: 60 },
      { x: 950,  y: 300, w: 60 },
      { x: 1100, y: 320, w: 60 },
      { x: 1250, y: 280, w: 60 },
      { x: 1400, y: 300, w: 60 },
      { x: 1550, y: 260, w: 60 },
      { x: 1700, y: 280, w: 60 },
      { x: 1850, y: 280, w: 60 },
      { x: 1980, y: 280, w: 100 }, // Checkpoint
      
      { x: 2200, y: 260, w: 50 },
      { x: 2350, y: 260, w: 50 },
      { x: 2500, y: 260, w: 50 },
      { x: 2650, y: 260, w: 50 },
      { x: 2800, y: 260, w: 50 },
      { x: 2950, y: 260, w: 50 },
      { x: 3100, y: 260, w: 50 },
      { x: 3250, y: 260, w: 50 },
      { x: 3400, y: 260, w: 50 },
      { x: 3550, y: 260, w: 50 },
      { x: 3750, y: 250, w: 250 }, // Exit
    ],
    spikes: [
      { x: 360, y: 340 },
      { x: 660, y: 320 },
      { x: 960, y: 300 },
      { x: 1260, y: 280 },
      { x: 1560, y: 260 },
    ],
    dispPlatforms: [],
    lasers: [
      { dir: 'v', x: 2260, y: 0, len: 260, onTime: 35, offTime: 40, offset: 0 },
      { dir: 'v', x: 2410, y: 0, len: 260, onTime: 35, offTime: 40, offset: 15 },
      { dir: 'v', x: 2560, y: 0, len: 260, onTime: 35, offTime: 40, offset: 30 },
      { dir: 'v', x: 2710, y: 0, len: 260, onTime: 35, offTime: 40, offset: 0 },
      { dir: 'v', x: 2860, y: 0, len: 260, onTime: 35, offTime: 40, offset: 15 },
      { dir: 'v', x: 3010, y: 0, len: 260, onTime: 35, offTime: 40, offset: 30 },
      { dir: 'v', x: 3160, y: 0, len: 260, onTime: 35, offTime: 40, offset: 0 },
      { dir: 'v', x: 3310, y: 0, len: 260, onTime: 35, offTime: 40, offset: 15 },
      { dir: 'v', x: 3460, y: 0, len: 260, onTime: 35, offTime: 40, offset: 30 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     LEVEL 9 ─ SYSTEM PURGE
     The final gauntlet combining all mechanics
     ════════════════════════════════════════════════════════ */
  {
    name: 'SYSTEM PURGE',
    width: 5000,
    bgColors: ['#050015', '#1a0033', '#0a0025'],
    spawn: { x: 80, y: 380 },
    exit:  { x: 4800, y: 200 },
    checkpoints: [
      { x: 1600, y: 300 },
      { x: 3300, y: 250 }
    ],
    platforms: [
      { x: 0,    y: 410, w: 200 },
      { x: 300,  y: 390, w: 100 },
      { x: 550,  y: 350, w: 100 },
      { x: 800,  y: 390, w: 100 },
      { x: 1050, y: 350, w: 100 },
      { x: 1300, y: 310, w: 100 },
      { x: 1550, y: 300, w: 200 }, // Checkpoint 1
      
      { x: 2500, y: 280, w: 150 }, // Safe zone mid
      { x: 3250, y: 250, w: 200 }, // Checkpoint 2
      
      { x: 3600, y: 250, w: 80 },
      { x: 3800, y: 230, w: 80 },
      { x: 4000, y: 210, w: 80 },
      { x: 4200, y: 190, w: 80 },
      { x: 4400, y: 170, w: 80 },
      { x: 4750, y: 200, w: 250 }, // Exit
    ],
    spikes: [
      { x: 340, y: 390 },
      { x: 840, y: 390 },
      { x: 1340, y: 310 },
      
      { x: 3620, y: 250 },
      { x: 3820, y: 230 },
      { x: 4020, y: 210 },
      { x: 4220, y: 190 },
      { x: 4420, y: 170 },
    ],
    dispPlatforms: [
      { x: 1850, y: 280, w: 70, delay: 30 },
      { x: 2000, y: 260, w: 70, delay: 30 },
      { x: 2150, y: 280, w: 70, delay: 30 },
      { x: 2300, y: 300, w: 70, delay: 30 },
      
      { x: 2750, y: 260, w: 60, delay: 25 },
      { x: 2900, y: 240, w: 60, delay: 25 },
      { x: 3050, y: 260, w: 60, delay: 25 },
    ],
    lasers: [
      { dir: 'v', x: 1920, y: 0, len: 280, onTime: 30, offTime: 40, offset: 0 },
      { dir: 'v', x: 2070, y: 0, len: 260, onTime: 30, offTime: 40, offset: 20 },
      { dir: 'v', x: 2220, y: 0, len: 280, onTime: 30, offTime: 40, offset: 40 },
      { dir: 'v', x: 2370, y: 0, len: 300, onTime: 30, offTime: 40, offset: 0 },
      
      { dir: 'v', x: 3700, y: 0, len: 250, onTime: 25, offTime: 35, offset: 0 },
      { dir: 'v', x: 3900, y: 0, len: 230, onTime: 25, offTime: 35, offset: 15 },
      { dir: 'v', x: 4100, y: 0, len: 210, onTime: 25, offTime: 35, offset: 30 },
      { dir: 'v', x: 4300, y: 0, len: 190, onTime: 25, offTime: 35, offset: 0 },
      { dir: 'v', x: 4500, y: 0, len: 170, onTime: 25, offTime: 35, offset: 15 },
      { dir: 'v', x: 4650, y: 0, len: 170, onTime: 25, offTime: 35, offset: 30 },
    ],
  }
];

// Build runtime level objects
const levels = LEVEL_DEFS.map(buildLevel);
let currentLevel = null;
