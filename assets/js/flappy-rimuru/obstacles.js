// ============================================================================
// FLAPPY RIMURU — TENSURA OBSTACLES, FAIR HITBOXES & NEAR-MISS DETECTION
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < r * r;
  }

  FR.createObstacles = function createObstacles() {
    let pillars = [];
    let popups = [];
    let distanceSinceLast = 0;
    let totalSpawned = 0;

    function reset() {
      pillars = [];
      popups = [];
      distanceSinceLast = FR.OBSTACLES.BASE_SPACING * 0.45;
      totalSpawned = 0;
    }

    function addPopup(x, y, text, color) {
      popups.push({
        x,
        y,
        text,
        color: color || '#f5c542',
        life: 0.95,
        maxLife: 0.95
      });
    }

    function spawnPillar(logicalWidth, logicalHeight, score) {
      const diff = FR.getDifficulty(score);
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      const gap = diff.gap;
      const minCenter = FR.OBSTACLES.MIN_TOP_MARGIN + gap * 0.5;
      const maxCenter = groundY - FR.OBSTACLES.MIN_BOTTOM_MARGIN - gap * 0.5;
      const safeMax = Math.max(minCenter + 10, maxCenter);

      let gapY = minCenter + Math.random() * (safeMax - minCenter);

      // Avoid impossible vertical jumps relative to previous pillar
      if (pillars.length > 0) {
        const prev = pillars[pillars.length - 1];
        const maxDelta = Math.min(165, (safeMax - minCenter) * 0.65);
        gapY = Math.max(minCenter, Math.min(safeMax, prev.baseGapY + (Math.random() * 2 - 1) * maxDelta));
      }

      const isMoving = diff.movingChance > 0 && Math.random() < diff.movingChance;
      const maxAllowedAmp = Math.min(diff.movingAmp, gapY - minCenter, safeMax - gapY);
      const moveAmp = isMoving && maxAllowedAmp > 8 ? maxAllowedAmp : 0;

      totalSpawned += 1;
      pillars.push({
        id: totalSpawned,
        x: logicalWidth + 40,
        width: FR.OBSTACLES.WIDTH,
        gap,
        baseGapY: gapY,
        gapY,
        moveAmp,
        moveSpeed: 1.5 + Math.random() * 0.9,
        movePhase: Math.random() * Math.PI * 2,
        passed: false,
        runeSeed: (totalSpawned * 37) % 100
      });
    }

    function update(dt, logicalWidth, logicalHeight, rimuruState, score) {
      const diff = FR.getDifficulty(score);
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      const dx = diff.speed * dt;

      distanceSinceLast += dx;
      if (distanceSinceLast >= diff.spacing) {
        distanceSinceLast = 0;
        spawnPillar(logicalWidth, logicalHeight, score);
      }

      let scored = 0;
      let nearMiss = false;
      let collided = false;

      const cx = rimuruState.x;
      const cy = rimuruState.y;
      const hr = FR.RIMURU.HITBOX_RADIUS;

      for (let i = pillars.length - 1; i >= 0; i--) {
        const p = pillars[i];
        p.x -= dx;

        if (p.moveAmp > 0) {
          p.movePhase += dt * p.moveSpeed;
          p.gapY = p.baseGapY + Math.sin(p.movePhase) * p.moveAmp;
        }

        const topHeight = Math.max(0, p.gapY - p.gap * 0.5);
        const bottomY = p.gapY + p.gap * 0.5;
        const bottomHeight = Math.max(0, groundY - bottomY);

        // Collision check against trunk + slightly overhanging cap
        const capH = FR.OBSTACLES.CAP_HEIGHT;
        const capOver = FR.OBSTACLES.CAP_OVERHANG * 0.5;

        const hitTopTrunk = circleIntersectsRect(cx, cy, hr, p.x, 0, p.width, Math.max(0, topHeight - capH));
        const hitTopCap = circleIntersectsRect(cx, cy, hr, p.x - capOver, Math.max(0, topHeight - capH), p.width + capOver * 2, Math.min(capH, topHeight));
        const hitBottomCap = circleIntersectsRect(cx, cy, hr, p.x - capOver, bottomY, p.width + capOver * 2, Math.min(capH, bottomHeight));
        const hitBottomTrunk = circleIntersectsRect(cx, cy, hr, p.x, bottomY + capH, p.width, Math.max(0, bottomHeight - capH));

        if (hitTopTrunk || hitTopCap || hitBottomCap || hitBottomTrunk) {
          collided = true;
        }

        // Scoring + Near-Miss detection when Rimuru clears the center of the pillar
        if (!p.passed && p.x + p.width * 0.5 < cx) {
          p.passed = true;
          scored += 1;

          const topClearance = (cy - hr) - topHeight;
          const bottomClearance = bottomY - (cy + hr);
          const minClearance = Math.min(topClearance, bottomClearance);

          if (minClearance >= 0 && minClearance <= FR.OBSTACLES.NEAR_MISS_MARGIN) {
            nearMiss = true;
            scored += 1;
            addPopup(cx + 10, cy - 30, 'YAKIN GEÇİŞ! +1', '#f5c542');
          }
        }

        if (p.x + p.width + 24 < 0) {
          pillars.splice(i, 1);
        }
      }

      // Update floating popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.life -= dt;
        pop.y -= 42 * dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      return { scored, nearMiss, collided, diff };
    }

    function drawPillarBody(ctx, x, y, w, h, biome, isMoving, runeSeed, time) {
      if (h <= 0) return;

      // Trunk gradient
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, biome.pillarShadow);
      grad.addColorStop(0.28, biome.pillarHighlight);
      grad.addColorStop(0.7, biome.pillarMain);
      grad.addColorStop(1, biome.pillarShadow);

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Bark / stone vertical texture grooves
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.24, y);
      ctx.lineTo(x + w * 0.24, y + h);
      ctx.moveTo(x + w * 0.68, y);
      ctx.lineTo(x + w * 0.68, y + h);
      ctx.stroke();

      // Glowing magicule rune accent on pillar
      const runePulse = 0.45 + 0.35 * Math.sin(time * 3.5 + runeSeed);
      ctx.save();
      ctx.strokeStyle = isMoving ? '#c084fc' : biome.runeColor;
      ctx.globalAlpha = isMoving ? Math.min(0.95, runePulse + 0.25) : runePulse;
      ctx.lineWidth = 2.2;
      const cx = x + w * 0.5;
      const step = 46;
      for (let ry = y + 24; ry < y + h - 20; ry += step) {
        ctx.beginPath();
        ctx.moveTo(cx, ry - 7);
        ctx.lineTo(cx + 6, ry);
        ctx.lineTo(cx, ry + 7);
        ctx.lineTo(cx - 6, ry);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();

      // Neo-Brutalist crisp border
      ctx.strokeStyle = '#070b10';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(x, y, w, h);
    }

    function drawPillarCap(ctx, x, y, w, h, biome, isMoving) {
      if (h <= 0) return;
      const over = FR.OBSTACLES.CAP_OVERHANG;
      const cx = x - over;
      const cw = w + over * 2;

      const capGrad = ctx.createLinearGradient(cx, 0, cx + cw, 0);
      capGrad.addColorStop(0, biome.capMain);
      capGrad.addColorStop(0.32, isMoving ? '#a855f7' : biome.capHighlight);
      capGrad.addColorStop(1, biome.capMain);

      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.roundRect(cx, y, cw, h, 6);
      ctx.fill();

      // Top shine line
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(cx + 4, y + 3, cw - 8, 4);

      ctx.strokeStyle = '#070b10';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(cx, y, cw, h, 6);
      ctx.stroke();
    }

    function draw(ctx, logicalHeight, biome, time) {
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      const capH = FR.OBSTACLES.CAP_HEIGHT;

      for (let i = 0; i < pillars.length; i++) {
        const p = pillars[i];
        const isMoving = p.moveAmp > 0;
        const topHeight = Math.max(0, p.gapY - p.gap * 0.5);
        const bottomY = p.gapY + p.gap * 0.5;
        const bottomHeight = Math.max(0, groundY - bottomY);

        // Top pillar
        if (topHeight > 0) {
          drawPillarBody(ctx, p.x, 0, p.width, Math.max(0, topHeight - capH), biome, isMoving, p.runeSeed, time);
          drawPillarCap(ctx, p.x, Math.max(0, topHeight - capH), p.width, Math.min(capH, topHeight), biome, isMoving);
        }

        // Bottom pillar
        if (bottomHeight > 0) {
          drawPillarBody(ctx, p.x, bottomY + capH, p.width, Math.max(0, bottomHeight - capH), biome, isMoving, p.runeSeed + 11, time);
          drawPillarCap(ctx, p.x, bottomY, p.width, Math.min(capH, bottomHeight), biome, isMoving);
        }
      }

      // Draw near-miss floating popups
      for (let i = 0; i < popups.length; i++) {
        const pop = popups[i];
        const alpha = Math.max(0, pop.life / pop.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '800 15px "Space Grotesk", Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#070b10';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    }

    function getSafeYAtX(targetX) {
      for (let i = 0; i < pillars.length; i++) {
        const p = pillars[i];
        if (targetX >= p.x - 45 && targetX <= p.x + p.width + 45) {
          return p.gapY;
        }
      }
      if (pillars.length > 0) {
        return pillars[pillars.length - 1].gapY;
      }
      return null;
    }

    return {
      reset,
      update,
      draw,
      getSafeYAtX,
      getCount: () => pillars.length
    };
  };
})();
