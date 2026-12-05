// ============================================================================
// FLAPPY RIMURU — CORE ENGINE, HIGH-DPI CANVAS, GAME LOOP & STATE MACHINE
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  const canvas = document.getElementById('frCanvas');
  const canvasWrap = document.getElementById('frCanvasWrap');
  if (!canvas || !canvasWrap) return;

  const ctx = canvas.getContext('2d');

  // Polyfill CanvasRenderingContext2D.roundRect for older mobile WebViews
  if (typeof ctx.roundRect !== 'function') {
    ctx.roundRect = function roundRectFallback(x, y, w, h, r) {
      const radius = Math.min(typeof r === 'number' ? r : 0, w * 0.5, h * 0.5);
      this.moveTo(x + radius, y);
      this.arcTo(x + w, y, x + w, y + h, radius);
      this.arcTo(x + w, y + h, x, y + h, radius);
      this.arcTo(x, y + h, x, y, radius);
      this.arcTo(x, y, x + w, y, radius);
      this.closePath();
      return this;
    };
  }

  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PAUSE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
  const PLAY_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4"/></svg>';

  // DOM Elements
  const els = {
    scoreVal: document.getElementById('frScoreVal'),
    lastVal: document.getElementById('frLastVal'),
    bestVal: document.getElementById('frBestVal'),
    shieldPill: document.getElementById('frShieldPill'),
    biomeName: document.getElementById('frBiomeName'),
    biomeDot: document.getElementById('frBiomeDot'),
    speedVal: document.getElementById('frSpeedVal'),
    nextTrackBtn: document.getElementById('frNextTrackBtn'),
    audioBtn: document.getElementById('frAudioBtn'),
    audioIcon: document.getElementById('frAudioIcon'),
    pauseBtn: document.getElementById('frPauseBtn'),
    themeBtn: document.getElementById('frThemeBtn'),
    themeLabel: document.getElementById('frThemeLabel'),
    menuOverlay: document.getElementById('frMenuOverlay'),
    pauseOverlay: document.getElementById('frPauseOverlay'),
    overOverlay: document.getElementById('frGameOverOverlay'),
    overEyebrow: document.getElementById('frOverEyebrow'),
    startBtn: document.getElementById('frStartBtn'),
    resumeBtn: document.getElementById('frResumeBtn'),
    pauseRestartBtn: document.getElementById('frPauseRestartBtn'),
    restartBtn: document.getElementById('frRestartBtn'),
    overScore: document.getElementById('frOverScore'),
    overBest: document.getElementById('frOverBest'),
    newRecordBadge: document.getElementById('frNewRecordBadge')
  };

  // Logical coordinate system (fixed height = 540, width adapts cleanly to viewport aspect)
  const LOGICAL_HEIGHT = 540;
  let logicalWidth = 864;

  // Game state
  let gameState = FR.STATES.MENU;
  let score = 0;
  let elapsedTime = 0;
  let shakeTimer = 0;
  let gameOverLockTimer = 0;
  let lastFrameTs = 0;

  const storage = FR.createStorage();
  const audio = FR.createAudio();
  const dialogue = FR.createDialogue(audio);
  const biomes = FR.createBiomeController();
  const world = FR.createWorld();
  const powerups = FR.createPowerups();
  const rimuru = FR.createRimuru();
  const obstacles = FR.createObstacles();

  function syncAudioButton() {
    if (!els.audioIcon) return;
    const muted = audio.isMuted();
    els.audioIcon.textContent = muted ? '🔇' : '🔊';
    if (els.audioBtn) {
      els.audioBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    }
  }

  function resizeCanvas() {
    const rect = canvasWrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const aspect = rect.width / rect.height;
    logicalWidth = Math.max(360, Math.round(LOGICAL_HEIGHT * aspect));

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    ctx.setTransform(canvas.width / logicalWidth, 0, 0, canvas.height / LOGICAL_HEIGHT, 0, 0);

    // Keep Rimuru anchored safely on mobile orientation changes
    rimuru.state.x = Math.round(logicalWidth * FR.RIMURU.X_RATIO);
  }

  function syncHud() {
    const diff = FR.getDifficulty(score);
    const activeBiome = biomes.getCurrentBiome();
    if (els.scoreVal) els.scoreVal.textContent = String(score);
    if (els.lastVal) els.lastVal.textContent = String(storage.getLastScore());
    if (els.bestVal) els.bestVal.textContent = String(Math.max(score, storage.getBestScore()));
    if (els.speedVal) els.speedVal.textContent = diff.speedMultiplier.toFixed(1) + '×';
    if (els.biomeName) els.biomeName.textContent = activeBiome.shortName;
    if (els.biomeDot) els.biomeDot.style.background = activeBiome.dotColor;
    if (els.shieldPill) els.shieldPill.hidden = !powerups.hasShield();
  }

  function setState(nextState) {
    gameState = nextState;

    if (els.menuOverlay) els.menuOverlay.hidden = nextState !== FR.STATES.MENU;
    if (els.pauseOverlay) els.pauseOverlay.hidden = nextState !== FR.STATES.PAUSED;
    if (els.overOverlay) els.overOverlay.hidden = nextState !== FR.STATES.GAME_OVER;

    if (els.pauseBtn) {
      els.pauseBtn.disabled = nextState !== FR.STATES.PLAYING && nextState !== FR.STATES.PAUSED;
      const isPaused = nextState === FR.STATES.PAUSED;
      els.pauseBtn.innerHTML = isPaused ? PLAY_SVG : PAUSE_SVG;
      els.pauseBtn.title = isPaused ? 'Devam Et (P)' : 'Duraklat (P)';
      els.pauseBtn.setAttribute('aria-label', isPaused ? 'Devam Et (P)' : 'Duraklat (P)');
    }
  }

  function startGame() {
    audio.unlock();
    score = 0;
    shakeTimer = 0;
    gameOverLockTimer = 0;
    biomes.reset();
    world.reset(logicalWidth, LOGICAL_HEIGHT);
    powerups.reset();
    obstacles.reset();
    dialogue.reset();
    rimuru.reset(logicalWidth, LOGICAL_HEIGHT);

    setState(FR.STATES.PLAYING);
    audio.startMusic(biomes.getCurrentBiome().id);
    audio.setMusicDuck(false);
    rimuru.flap();
    audio.playFlap();
    dialogue.trigger('start');
    syncHud();
  }

  function triggerGameOver() {
    if (gameState === FR.STATES.GAME_OVER) return;
    rimuru.crash();
    audio.playCrash();
    audio.setMusicDuck(true);
    shakeTimer = prefersReducedMotion ? 0 : 0.24;
    gameOverLockTimer = 0.45;

    const activeBiome = biomes.getCurrentBiome();
    const res = storage.recordRun(score);

    if (res.isNewRecord && score > 0) {
      dialogue.trigger('newRecord');
    } else {
      dialogue.trigger('gameOver');
    }

    if (els.overEyebrow) els.overEyebrow.textContent = activeBiome.name.toUpperCase();
    if (els.overScore) els.overScore.textContent = String(res.lastScore);
    if (els.overBest) els.overBest.textContent = String(res.bestScore);
    if (els.newRecordBadge) els.newRecordBadge.hidden = !(res.isNewRecord && score > 0);

    syncHud();
    setState(FR.STATES.GAME_OVER);
  }

  function absorbWithShield(fromGround) {
    powerups.consumeShield();
    const midY = (LOGICAL_HEIGHT - FR.PHYSICS.GROUND_HEIGHT) * 0.5;
    if (fromGround || rimuru.state.y >= midY) {
      rimuru.flap();
    } else {
      // Hitting an upper pillar nudges Rimuru gently toward the safe center
      rimuru.state.vy = 135;
      rimuru.setExpression('surprised', 0.4);
    }
    audio.playShieldBreak();
    dialogue.trigger('shieldBreak');
    shakeTimer = prefersReducedMotion ? 0 : 0.14;
    syncHud();
  }

  function togglePause() {
    if (gameState === FR.STATES.PLAYING) {
      setState(FR.STATES.PAUSED);
      audio.setPaused(true);
    } else if (gameState === FR.STATES.PAUSED) {
      lastFrameTs = performance.now();
      setState(FR.STATES.PLAYING);
      audio.setPaused(false);
    }
  }

  function handleJumpAction() {
    audio.unlock();
    if (gameState === FR.STATES.MENU) {
      startGame();
      return;
    }
    if (gameState === FR.STATES.PLAYING) {
      rimuru.flap();
      audio.playFlap();
      return;
    }
    if (gameState === FR.STATES.GAME_OVER) {
      if (gameOverLockTimer <= 0) startGame();
    }
  }

  function update(dt) {
    elapsedTime += dt;
    dialogue.update(dt);

    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
    }
    if (gameOverLockTimer > 0) {
      gameOverLockTimer = Math.max(0, gameOverLockTimer - dt);
    }

    const biomeUpdate = biomes.update(dt, score);
    if (biomeUpdate.changed) {
      audio.setBiome(biomeUpdate.biome.id);
      audio.playBiomeChange();
      dialogue.trigger('biome', biomeUpdate.biome.id);
      syncHud();
    }
    const activeBiome = biomeUpdate.biome;

    if (gameState === FR.STATES.MENU) {
      world.update(dt, FR.OBSTACLES.BASE_SPEED * 0.35, logicalWidth, LOGICAL_HEIGHT, activeBiome.id, activeBiome.ambientKind);
      rimuru.updateMenu(dt, logicalWidth, LOGICAL_HEIGHT);
      return;
    }

    if (gameState === FR.STATES.PLAYING) {
      const diff = FR.getDifficulty(score);
      world.update(dt, diff.speed, logicalWidth, LOGICAL_HEIGHT, activeBiome.id, activeBiome.ambientKind);

      const rimuruRes = rimuru.updatePlaying(dt, LOGICAL_HEIGHT);
      const obsRes = obstacles.update(dt, logicalWidth, LOGICAL_HEIGHT, rimuru.state, score);
      const powRes = powerups.update(dt, diff.speed, logicalWidth, LOGICAL_HEIGHT, rimuru.state, obstacles.getSafeYAtX);

      if (powRes.pickedUp) {
        audio.playShieldPickup();
        dialogue.trigger('shieldPickup');
        rimuru.setExpression('happy', 0.55);
        syncHud();
      }

      if (obsRes.scored > 0) {
        score += obsRes.scored;
        if (obsRes.nearMiss) {
          rimuru.emitNearMissRing();
          rimuru.setExpression('happy', 0.45);
          audio.playNearMiss();
          dialogue.trigger('nearMiss');
        } else {
          audio.playScore();
        }
        syncHud();
      }

      if (rimuruRes.hitGround) {
        if (powerups.hasShield()) {
          absorbWithShield(true);
        } else {
          triggerGameOver();
        }
      } else if (obsRes.collided && !powerups.isInvulnerable()) {
        if (powerups.hasShield()) {
          absorbWithShield(false);
        } else {
          triggerGameOver();
        }
      }
      return;
    }

    if (gameState === FR.STATES.GAME_OVER) {
      rimuru.updateGameOver(dt, LOGICAL_HEIGHT);
    }
  }

  function render() {
    const palette = biomes.getPalette();
    ctx.save();

    if (shakeTimer > 0 && !prefersReducedMotion) {
      const mag = (shakeTimer / 0.24) * 7;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    world.drawBackground(ctx, logicalWidth, LOGICAL_HEIGHT, palette, elapsedTime);
    obstacles.draw(ctx, LOGICAL_HEIGHT, palette, elapsedTime);
    powerups.drawOrb(ctx);
    world.drawGround(ctx, logicalWidth, LOGICAL_HEIGHT, palette);
    rimuru.draw(ctx);
    powerups.drawShieldAura(ctx, rimuru.state, elapsedTime);
    biomes.drawBanner(ctx, logicalWidth);
    dialogue.draw(ctx, logicalWidth, LOGICAL_HEIGHT);

    ctx.restore();
  }

  function loop(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const rawDt = (ts - lastFrameTs) / 1000;
    lastFrameTs = ts;

    if (gameState !== FR.STATES.PAUSED) {
      const dt = Math.min(Math.max(rawDt, 0), FR.PHYSICS.MAX_DT);
      update(dt);
    }

    render();
    requestAnimationFrame(loop);
  }

  // Theme button synchronization with assets/js/theme.js
  function syncThemeButton() {
    if (!els.themeLabel) return;
    const presetId = document.documentElement.dataset.preset || 'rimuru-dark';
    const list = window.THEMES_LIST || [];
    const found = list.find(t => t.id === presetId);
    els.themeLabel.textContent = found ? found.label : '💧 Rimuru';
  }

  if (els.themeBtn) {
    els.themeBtn.addEventListener('click', () => {
      if (typeof window.toggleTheme === 'function') window.toggleTheme();
    });
  }
  document.addEventListener('themechange', syncThemeButton);

  if (els.nextTrackBtn) {
    els.nextTrackBtn.addEventListener('click', () => {
      audio.nextTrack();
    });
  }

  if (els.audioBtn) {
    els.audioBtn.addEventListener('click', () => {
      audio.toggleMute();
      syncAudioButton();
    });
  }

  // Overlay buttons
  if (els.startBtn) els.startBtn.addEventListener('click', startGame);
  if (els.resumeBtn) els.resumeBtn.addEventListener('click', togglePause);
  if (els.pauseRestartBtn) els.pauseRestartBtn.addEventListener('click', startGame);
  if (els.restartBtn) els.restartBtn.addEventListener('click', startGame);
  if (els.pauseBtn) els.pauseBtn.addEventListener('click', togglePause);

  // Auto-pause & fully suspend audio when tab loses focus
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.suspend();
      if (gameState === FR.STATES.PLAYING) {
        setState(FR.STATES.PAUSED);
      }
    } else {
      audio.resume();
      lastFrameTs = performance.now();
    }
  });

  // Wire unified input layer
  FR.createInput(canvasWrap, {
    onJump: handleJumpAction,
    onPauseToggle: togglePause,
    onMuteToggle: () => {
      audio.toggleMute();
      syncAudioButton();
    },
    onRestart: () => {
      if ((gameState === FR.STATES.GAME_OVER && gameOverLockTimer <= 0) || gameState === FR.STATES.PAUSED) {
        startGame();
      }
    }
  });

  // Responsive High-DPI resize listener
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(canvasWrap);
  }
  window.addEventListener('resize', resizeCanvas);

  // Initialize
  resizeCanvas();
  biomes.reset();
  world.reset(logicalWidth, LOGICAL_HEIGHT);
  powerups.reset();
  rimuru.reset(logicalWidth, LOGICAL_HEIGHT);
  syncThemeButton();
  syncAudioButton();
  syncHud();
  setState(FR.STATES.MENU);
  requestAnimationFrame(loop);
})();
