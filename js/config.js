'use strict';

/* =====================================================================
   NEON CIRCUIT — Cyberpunk Precision Platformer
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

// ── Mobile detection ──────────────────────────────────────────────────
const isMobile = ('ontouchstart' in window || navigator.maxTouchPoints > 0)
              && (window.innerWidth <= 1024 || window.innerHeight <= 600);
const SHADOW_SCALE = isMobile ? 0.35 : 1.0;  // reduce shadowBlur on mobile
