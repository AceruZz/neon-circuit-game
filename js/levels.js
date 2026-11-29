// ── Level builder ──────────────────────────────────────────────────────
// Platform flags: phase 'S'|'N' (solid only in that phase), wall (conductive:
// wall-run / wall-jump), breakable (only a Ground Pound breaks it).
function buildLevel(def) {
  return {
    name:        def.name,
    code:        def.code,
    width:       def.width,
    height:      def.height || H,
    startPhase:  def.startPhase || 'S',
    spawn:       def.spawn,
    exit:        def.exit,
    hints:       def.hints || [],
    checkpoints: def.checkpoints.map(c => ({ ...c, triggered: false })),
    platforms:   def.platforms.map(p => ({ ...p, h: p.h || 20, broken: false })),
    spikes:      def.spikes || [],
    crumbles:    (def.crumbles || []).map(d => new Crumble(d)),
    lasers:      (def.lasers   || []).map(l => new Laser(l)),
    rails:       (def.rails    || []).map(r => new Rail(r)),
    drones:      (def.drones   || []).map(d => new Drone(d)),
    shards:      (def.shards   || []).map(s => new Shard(s)),
  };
}

function resetLevel(level) {
  for (const cp of level.checkpoints) cp.triggered = false;
  resetLevelObjects(level);
}

// Objects that restore on every respawn (checkpoints stay triggered)
function resetLevelObjects(level) {
  for (const p of level.platforms) p.broken = false;
  for (const o of [...level.crumbles, ...level.lasers, ...level.drones, ...level.shards]) o.reset();
}

// ── Level definitions ──────────────────────────────────────────────────
// Reference numbers (see GDD "Every mechanic is required"):
//   max jump gap ≈ 290px (incl. coyote), jump height ≈ 164px,
//   jump+dash gap ≈ 377px, jump+3 dashes ≈ 660px (measured: tools/measure-reach.js).
// Each level has one GATE that is impossible without its mechanic.
const LEVEL_DEFS = [
  /* ════════════════════════════════════════════════════════
     1-1 COLD BOOT — GATE: Phase Shift
     Full-height SIGNAL wall, later a NOISE wall.
     ════════════════════════════════════════════════════════ */
  {
    code: '1-1', name: 'COLD BOOT',
    width: 2600, startPhase: 'S',
    spawn: { x: 80, y: 382 },
    exit:  { x: 2480, y: 300 },
    hints: [
      { x: 470,  y: 250, text: 'SIGNAL WALL — PRESS SHIFT / ◆ TO PHASE' },
      { x: 1380, y: 250, text: 'MAGENTA = SOLID ONLY IN NOISE' },
      { x: 1730, y: 200, text: 'NOISE WALL — PHASE BACK' },
    ],
    checkpoints: [{ x: 1680, y: 330 }],
    platforms: [
      { x: 0,    y: 410, w: 1300, h: 90 },
      { x: 600,  y: 0,   w: 40,   h: 410, phase: 'S' },   // GATE
      { x: 1360, y: 370, w: 100, phase: 'N' },
      { x: 1500, y: 350, w: 100, phase: 'N' },
      { x: 1640, y: 330, w: 520, h: 170 },
      { x: 1800, y: 0,   w: 40,  h: 330, phase: 'N' },    // GATE (reverse)
      { x: 2200, y: 315, w: 100, phase: 'S' },
      { x: 2340, y: 300, w: 260, h: 200 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     1-2 SPLIT SIGNAL — GATE: mid-air Phase Shift
     Take-off and landing platforms are in opposite phases.
     ════════════════════════════════════════════════════════ */
  {
    code: '1-2', name: 'SPLIT SIGNAL',
    width: 3100, startPhase: 'S',
    spawn: { x: 80, y: 382 },
    exit:  { x: 2980, y: 300 },
    hints: [
      { x: 430,  y: 290, text: 'JUMP, THEN PHASE IN THE AIR' },
      { x: 1180, y: 230, text: 'PHASE LASERS ONLY HURT IN THEIR COLOUR' },
    ],
    checkpoints: [{ x: 1140, y: 330 }, { x: 1800, y: 330 }],
    platforms: [
      { x: 0,    y: 410, w: 400, h: 90 },
      { x: 470,  y: 390, w: 120, phase: 'S' },
      { x: 720,  y: 360, w: 120, phase: 'N' },           // GATE: 320px from floor, 130px from S
      { x: 910,  y: 330, w: 120, phase: 'S' },
      { x: 1100, y: 330, w: 800, h: 170 },
      { x: 1960, y: 300, w: 140, phase: 'N' },
      { x: 2170, y: 270, w: 140, phase: 'S' },
      { x: 2380, y: 300, w: 140, phase: 'N' },
      { x: 2590, y: 300, w: 120, phase: 'S' },
      { x: 2770, y: 300, w: 330, h: 200 },
    ],
    lasers: [
      { x: 1300, y: 0, len: 330, phase: 'S', offTime: 0 },
      { x: 1440, y: 0, len: 330, phase: 'N', offTime: 0 },
      { x: 1580, y: 0, len: 330, phase: 'S', offTime: 0 },
      { x: 1720, y: 0, len: 330, phase: 'N', offTime: 0 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     2-1 EXPRESS LANE — GATE: Volt Dash
     330px gap (> max jump), 460px gap (2 dashes), 230px ledge (up-dash).
     ════════════════════════════════════════════════════════ */
  {
    code: '2-1', name: 'EXPRESS LANE',
    width: 3400, startPhase: 'S',
    spawn: { x: 80, y: 382 },
    exit:  { x: 3330, y: 300 },
    hints: [
      { x: 560,  y: 280, text: 'TOO WIDE — JUMP + K / ⚡ TO DASH' },
      { x: 1240, y: 250, text: 'DASH = I-FRAMES THROUGH LASERS' },
      { x: 2140, y: 250, text: 'HOLD ↑ WHILE DASHING' },
      { x: 2700, y: 110, text: 'SHARDS REFILL VOLT IN THE AIR' },
    ],
    checkpoints: [{ x: 1150, y: 410 }, { x: 2160, y: 410 }],
    platforms: [
      { x: 0,    y: 410, w: 700, h: 90 },
      { x: 1030, y: 410, w: 510, h: 90 },              // GATE: 330px gap (jump max ≈290)
      { x: 2000, y: 410, w: 500, h: 90 },              // 460px gap (needs 2 dashes)
      { x: 2500, y: 180, w: 400, h: 320 },             // 230px ledge
      { x: 3250, y: 300, w: 150, h: 200 },
    ],
    lasers: [
      { x: 1350, y: 250, len: 160, onTime: 50, offTime: 50 },
    ],
    shards: [
      { x: 1770, y: 330 }, { x: 3010, y: 150 }, { x: 3120, y: 170 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     2-2 JUNCTION BOX — GATE: Rail Grind
     1100px chasm: three dashes reach ≈660px, the rail + jump ≈1250px.
     ════════════════════════════════════════════════════════ */
  {
    code: '2-2', name: 'JUNCTION BOX',
    width: 3000, startPhase: 'S',
    spawn: { x: 80, y: 382 },
    exit:  { x: 2900, y: 380 },
    hints: [
      { x: 560,  y: 300, text: 'LAND ON THE RAIL' },
      { x: 1300, y: 290, text: 'RIDE TO THE END — JUMP FOR SPEED' },
    ],
    checkpoints: [{ x: 1200, y: 410 }],
    platforms: [
      { x: 0,    y: 410, w: 600, h: 90 },
      { x: 1150, y: 410, w: 400, h: 90 },
      { x: 2650, y: 380, w: 350, h: 120 },             // GATE: 1100px chasm
    ],
    rails: [
      { x1: 650,  y1: 380, x2: 1050, y2: 380 },
      { x1: 1560, y1: 370, x2: 2300, y2: 340 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     3-1 COLD FORGE — GATE: Wall-jump / Wall-run
     740px conductive shaft (jump + 3 up-dashes < 600px).
     ════════════════════════════════════════════════════════ */
  {
    code: '3-1', name: 'COLD FORGE',
    width: 1800, height: 1100, startPhase: 'S',
    spawn: { x: 80, y: 982 },
    exit:  { x: 1700, y: 200 },
    hints: [
      { x: 420, y: 900, text: 'AMBER BLOCKS CRUMBLE' },
      { x: 700, y: 800, text: 'JUMP BETWEEN CYAN WALLS' },
      { x: 700, y: 830, text: 'HOLD JUMP + TOWARD WALL = WALL-RUN' },
    ],
    checkpoints: [{ x: 930, y: 940 }],
    platforms: [
      { x: 0,    y: 1010, w: 500, h: 90 },
      { x: 860,  y: 940,  w: 240, h: 160 },
      { x: 860,  y: 140,  w: 40,  h: 750, wall: true },  // left wall (50px walk-in gap)
      { x: 1010, y: 200,  w: 40,  h: 740, wall: true },  // right wall — GATE
      { x: 1050, y: 200,  w: 750, h: 40 },
    ],
    crumbles: [
      { x: 560, y: 980, w: 100 },
      { x: 720, y: 960, w: 100 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     4-1 ANTENNA — GATE: Ground Pound
     The exit room is sealed under a cracked slab.
     ════════════════════════════════════════════════════════ */
  {
    code: '4-1', name: 'ANTENNA',
    width: 2600, height: 900, startPhase: 'S',
    spawn: { x: 80, y: 382 },
    exit:  { x: 2500, y: 800 },
    hints: [
      { x: 760,  y: 280, text: 'STOMP DRONES FROM ABOVE' },
      { x: 1880, y: 300, text: 'CRACKED FLOOR — JUMP + ↓ TO POUND' },
    ],
    checkpoints: [{ x: 1560, y: 410 }],
    platforms: [
      { x: 0,    y: 410, w: 1900, h: 90 },
      { x: 1900, y: 410, w: 200,  h: 30, breakable: true },  // GATE
      { x: 2100, y: 0,   w: 40,   h: 600 },
      { x: 1880, y: 800, w: 720,  h: 100 },
    ],
    drones: [
      { x: 820,  y: 375, range: 260 },
      { x: 1200, y: 375, range: 200, speed: 1.8 },
    ],
  },

  /* ════════════════════════════════════════════════════════
     5-1 FIREWALL — every mechanic in one run
     Phase wall → dash gap → rail chasm → wall shaft → pound slab.
     ════════════════════════════════════════════════════════ */
  {
    code: '5-1', name: 'FIREWALL',
    width: 4700, height: 1000, startPhase: 'S',
    spawn: { x: 80, y: 882 },
    exit:  { x: 4560, y: 880 },
    hints: [
      { x: 4000, y: 120, text: 'FINAL UPLINK BELOW' },
    ],
    checkpoints: [{ x: 1420, y: 910 }, { x: 3040, y: 880 }, { x: 3560, y: 160 }],
    platforms: [
      { x: 0,    y: 910, w: 1000, h: 90 },
      { x: 600,  y: 0,   w: 40,   h: 910, phase: 'S' },   // phase gate
      { x: 1330, y: 910, w: 550,  h: 90 },               // dash gate (330px)
      { x: 2980, y: 880, w: 510,  h: 120 },              // rail gate (1100px)
      { x: 3300, y: 100, w: 40,   h: 730, wall: true },  // wall shaft (720px, 50px walk-in gap)
      { x: 3450, y: 160, w: 40,   h: 720, wall: true },
      { x: 3490, y: 160, w: 510,  h: 40 },
      { x: 4000, y: 160, w: 200,  h: 30, breakable: true }, // pound gate
      { x: 4200, y: 0,   w: 40,   h: 600 },
      { x: 3490, y: 880, w: 1210, h: 120 },
    ],
    rails: [
      { x1: 1890, y1: 870, x2: 2620, y2: 840 },
    ],
    lasers: [
      { x: 1150, y: 760, len: 150, phase: 'N', offTime: 0 },
    ],
    drones: [
      { x: 3600, y: 125, range: 250 },
    ],
    shards: [
      { x: 2200, y: 800 }, { x: 2420, y: 790 },
    ],
  },
];

// Build runtime level objects
const levels = LEVEL_DEFS.map(buildLevel);
let currentLevel = null;
