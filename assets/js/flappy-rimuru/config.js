// ============================================================================
// FLAPPY RIMURU — CONFIGURATION, CONSTANTS & DIFFICULTY CURVE
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  FR.STATES = Object.freeze({
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAME_OVER: 'GAME_OVER'
  });

  FR.STORAGE = Object.freeze({
    BEST_SCORE: 'tp_flappy_rimuru_best',
    STATS: 'tp_flappy_rimuru_stats'
  });

  FR.PHYSICS = Object.freeze({
    GRAVITY: 1380,          // px/s²
    FLAP_VELOCITY: -430,    // px/s
    MAX_FALL_SPEED: 620,    // px/s
    MAX_RISE_SPEED: -490,   // px/s
    GROUND_HEIGHT: 66,      // logical px
    CEILING_PADDING: 14,    // logical px
    MAX_DT: 0.05            // cap deltaTime at 50ms to prevent tunneling
  });

  FR.RIMURU = Object.freeze({
    X_RATIO: 0.26,          // horizontal anchor ratio on logical canvas
    VISUAL_RX: 25,          // horizontal visual radius
    VISUAL_RY: 20,          // vertical visual radius
    HITBOX_RADIUS: 15.5,    // forgiving circular hitbox (< visual rim)
    MENU_BOB_AMP: 9,
    MENU_BOB_SPEED: 3.1
  });

  FR.OBSTACLES = Object.freeze({
    WIDTH: 74,
    CAP_HEIGHT: 24,
    CAP_OVERHANG: 7,
    MIN_TOP_MARGIN: 62,
    MIN_BOTTOM_MARGIN: 62,
    NEAR_MISS_MARGIN: 16,   // px clearance from top/bottom lip for near-miss bonus
    BASE_SPEED: 215,        // px/s
    MAX_SPEED: 365,         // px/s
    BASE_GAP: 172,          // logical px
    MIN_GAP: 124,           // logical px
    BASE_SPACING: 295,      // horizontal px between pillars
    MIN_SPACING: 230,
    MOVING_START_SCORE: 12  // score threshold where magical oscillating pillars appear
  });

  // Starter Jura Forest palette (Phase 3 will expand this into 5 full biomes)
  FR.DEFAULT_BIOME = Object.freeze({
    id: 'jura-forest',
    name: 'Jura Ormanı',
    skyTop: '#0d2233',
    skyBottom: '#1c4d5a',
    groundTop: '#2e6f40',
    groundBody: '#1d442b',
    pillarMain: '#4a3525',
    pillarHighlight: '#674b35',
    pillarShadow: '#2f2016',
    capMain: '#2e7d4f',
    capHighlight: '#4caf73',
    runeColor: '#58e1ff'
  });

  /**
   * Computes smooth progressive difficulty parameters based on current score.
   */
  FR.getDifficulty = function getDifficulty(score) {
    const s = Math.max(0, Number(score) || 0);
    // Smooth logarithmic-linear blend so early game is welcoming and late game stays thrilling
    const progress = Math.min(1, s / 65);
    const eased = 1 - Math.pow(1 - progress, 1.55);

    const speed = FR.OBSTACLES.BASE_SPEED + (FR.OBSTACLES.MAX_SPEED - FR.OBSTACLES.BASE_SPEED) * eased;
    const gap = FR.OBSTACLES.BASE_GAP - (FR.OBSTACLES.BASE_GAP - FR.OBSTACLES.MIN_GAP) * eased;
    const spacing = FR.OBSTACLES.BASE_SPACING - (FR.OBSTACLES.BASE_SPACING - FR.OBSTACLES.MIN_SPACING) * eased;
    const speedMultiplier = speed / FR.OBSTACLES.BASE_SPEED;

    // Chance & amplitude of gently moving magical pillars after threshold
    let movingChance = 0;
    let movingAmp = 0;
    if (s >= FR.OBSTACLES.MOVING_START_SCORE) {
      const mProg = Math.min(1, (s - FR.OBSTACLES.MOVING_START_SCORE) / 40);
      movingChance = 0.22 + mProg * 0.43; // 22% -> 65%
      movingAmp = 18 + mProg * 28;        // 18px -> 46px
    }

    return {
      speed,
      gap,
      spacing,
      speedMultiplier,
      movingChance,
      movingAmp
    };
  };
})();
