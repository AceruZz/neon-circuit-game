// Headless VOLTSHIFT simulator: loads the real game scripts into a Node VM
// with stubbed browser APIs, then drives the player with scripted input.
//   const sim = require('./sim'); const g = sim.load(); g.start(0); g.run(steps)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SCRIPTS = ['config', 'state', 'input', 'audio', 'camera', 'particles',
                 'entities', 'levels', 'player', 'drawing', 'main'];

function stubCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return new Proxy({}, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return () => ({ width: 10 });
      if (k.startsWith('create')) return () => grad;
      return noop;
    },
    set: (t, k, v) => { t[k] = v; return true; },
  });
}

function load() {
  const el = () => ({
    addEventListener() {}, appendChild() {}, classList: { add() {}, contains: () => false, toggle() {} },
    style: {}, dataset: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 900, height: 500 }),
  });
  const canvasEl = Object.assign(el(), { getContext: () => stubCtx() });
  const sandbox = {
    console, Math, JSON, Date, URLSearchParams,
    window: { addEventListener() {}, innerWidth: 1280, innerHeight: 800 },
    navigator: { maxTouchPoints: 0 },
    location: { search: '' },
    localStorage: { getItem: () => null, setItem() {} },
    screen: {},
    document: {
      getElementById: id => (id === 'gameCanvas' ? canvasEl : el()),
      createElement: el, body: el(), documentElement: el(),
    },
    requestAnimationFrame: () => {},
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const src = SCRIPTS.map(n => fs.readFileSync(path.join(ROOT, 'js', n + '.js'), 'utf8')).join('\n;\n')
    // expose script-scope bindings so the harness can read them
    + '\n;globalThis.__g = { get player(){return player}, get state(){return state}, get phase(){return phase},'
    + ' get volt(){return volt}, get deaths(){return deaths}, get level(){return currentLevel},'
    + ' get levels(){return levels}, keys, pressed, fireAction, startLvl, update,'
    + ' ensureAudioOff(){ ensureAudio = () => {}; } };';
  vm.runInContext(src.replace(/^'use strict';/m, ''), sandbox, { filename: 'voltshift-bundle.js' });
  const g = sandbox.__g;
  g.ensureAudioOff();

  const KEYMAP = { L: 'KeyA', R: 'KeyD', U: 'KeyW', D: 'KeyS', J: 'Space' };
  const ACTS = { j: 'ActJump', k: 'ActDash', p: 'ActPhase', d: 'ActPound' };

  return {
    g,
    start(i) { g.startLvl(i); },
    // steps: [[frames, held, taps?], ...]
    //   held: string of L R U D J (held keys); taps: string of j k p d (one-shot on first frame)
    run(steps, { trace = false, stopOnDeath = true } = {}) {
      let f = 0;
      const log = [];
      // A step's first element is a frame count or a predicate (player, g) => bool
      // (run until true, max 900 frames).
      for (const [cond, held = '', taps = ''] of steps) {
        for (const k of Object.values(KEYMAP)) g.keys[k] = false;
        for (const c of held) g.keys[KEYMAP[c]] = true;
        const frames = typeof cond === 'number' ? cond : 900;
        for (let i = 0; i < frames; i++) {
          if (typeof cond === 'function' && cond(g.player, g)) break;
          if (i === 0) for (const c of taps) g.fireAction(ACTS[c]);
          g.update(); f++;
          const p = g.player;
          if (trace) log.push(`${f}\tx=${p.x.toFixed(1)}\ty=${p.y.toFixed(1)}\tvx=${p.vx.toFixed(2)}\tvy=${p.vy.toFixed(2)}\tg=${p.onGround ? 1 : 0}\tw=${p.wallSide}\trail=${p.rail ? 1 : 0}\tph=${g.phase}\tvolt=${g.volt}`);
          if (g.state !== 'playing') return { result: g.state, frames: f, log };
          if (stopOnDeath && p.dead) return { result: 'dead', frames: f, x: p.x, y: p.y, log };
        }
      }
      for (const k of Object.values(KEYMAP)) g.keys[k] = false;
      const p = g.player;
      return { result: 'running', frames: f, x: p.x, y: p.y, log };
    },
  };
}

module.exports = { load };
