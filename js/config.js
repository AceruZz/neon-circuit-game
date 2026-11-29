'use strict';

/* =====================================================================
   VOLTSHIFT — 2.5D precision-flow platformer (Canvas prototype)
   ===================================================================== */

// ── Canvas ─────────────────────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = 900, H = 500;

// ── Physics constants ──────────────────────────────────────────────────
const GRAV      = 0.58;
const MAX_FALL  = 16;
const P_W       = 22;   // player width
const P_H       = 28;   // player height
const P_SPEED   = 4.8;
const JUMP_F    = -13.5;
const COYOTE_T  = 8;    // coyote-time frames
const JBUF_T    = 8;    // jump-buffer frames
const SPIKE_W   = 20;
const SPIKE_H   = 18;

// ── Phase Shift ────────────────────────────────────────────────────────
const PHASE_CD      = 10;   // frames between flips
const PHASE_SNAP_UP = 22;   // max px the player is lifted when a block appears under them

// ── Volt Dash ──────────────────────────────────────────────────────────
const VOLT_MAX      = 3;    // dash charges
const DASH_T        = 8;    // dash duration (frames)
const DASH_SPEED    = 17.5; // px/frame → 140px per dash
const VOLT_REFILL_T = 12;   // frames on neutral ground per refilled cell

// ── Wall-run / wall-jump ───────────────────────────────────────────────
const WALL_SLIDE_MAX = 2.4;
const WALL_RUN_T     = 24;  // frames of upward run per wall contact
const WALL_RUN_VY    = -5.2;
const WALL_KICK_VX   = 7;
const WALL_KICK_VY   = -11.5;
const WALL_LOCK_T    = 12;  // frames of locked horizontal input after a kick

// ── Rail grind ─────────────────────────────────────────────────────────
const RAIL_SNAP   = 14;
const RAIL_MIN_V  = 6;
const RAIL_ACCEL  = 0.15;
const RAIL_MAX_V  = 11;

// ── Ground pound ───────────────────────────────────────────────────────
const POUND_VY     = 18;
const POUND_BUF_T  = 4;    // a dash within this many frames of ↓ wins over the pound
const STOMP_BOUNCE = -10;

// ── Overcharge combo ───────────────────────────────────────────────────
const COMBO_DECAY_T = 60;   // frames on neutral ground before combo resets

// ── Mobile detection ──────────────────────────────────────────────────
const isMobile = ('ontouchstart' in window || navigator.maxTouchPoints > 0)
              && (window.innerWidth <= 1024 || window.innerHeight <= 600);
const SHADOW_SCALE = isMobile ? 0.35 : 1.0;  // reduce shadowBlur on mobile
