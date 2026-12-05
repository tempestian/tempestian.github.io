// ============================================================================
// FLAPPY RIMURU — CEL-SHADED ANIME SLIME RIMURU, JELLY WOBBLE & EXPRESSIONS
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  FR.createRimuru = function createRimuru() {
    const state = {
      x: 180,
      y: 220,
      vy: 0,
      angle: 0,
      scaleX: 1,
      scaleY: 1,
      targetScaleX: 1,
      targetScaleY: 1,
      jigglePhase: 0,
      jiggleAmp: 0,
      blinkTimer: 2.6,
      blinkDuration: 0,
      expression: 'idle', // idle | happy | surprised | dizzy
      expressionTimer: 0,
      bobPhase: 0,
      glowPhase: 0,
      alive: true,
      particles: []
    };

    function reset(logicalWidth, logicalHeight) {
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      state.x = Math.round(logicalWidth * FR.RIMURU.X_RATIO);
      state.y = Math.round(groundY * 0.46);
      state.vy = 0;
      state.angle = 0;
      state.scaleX = 1;
      state.scaleY = 1;
      state.targetScaleX = 1;
      state.targetScaleY = 1;
      state.jigglePhase = 0;
      state.jiggleAmp = 0;
      state.blinkTimer = 2.4;
      state.blinkDuration = 0;
      state.expression = 'idle';
      state.expressionTimer = 0;
      state.bobPhase = 0;
      state.alive = true;
      state.particles = [];
    }

    function setExpression(expr, duration) {
      state.expression = expr;
      state.expressionTimer = duration || 0;
    }

    function emitFlapParticles() {
      const count = 8;
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.1;
        const speed = 48 + Math.random() * 92;
        const isSparkle = i % 3 === 0;
        state.particles.push({
          x: state.x - 10 + (Math.random() - 0.5) * 16,
          y: state.y + 11 + (Math.random() - 0.5) * 5,
          vx: -Math.cos(spread) * speed - 36,
          vy: Math.sin(spread) * speed + 38,
          r: isSparkle ? 2.4 + Math.random() * 2 : 2.5 + Math.random() * 3.5,
          life: 0.36 + Math.random() * 0.24,
          maxLife: 0.6,
          color: isSparkle ? '#ffffff' : '#6ee7ff',
          kind: isSparkle ? 'sparkle' : 'droplet'
        });
      }
    }

    function emitCrashParticles() {
      for (let i = 0; i < 20; i++) {
        const a = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.25;
        const speed = 75 + Math.random() * 170;
        state.particles.push({
          x: state.x,
          y: state.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 35,
          r: 2.6 + Math.random() * 4.2,
          life: 0.5 + Math.random() * 0.35,
          maxLife: 0.85,
          color: i % 2 === 0 ? '#6ee7ff' : '#dff8ff',
          kind: 'droplet'
        });
      }
    }

    function emitNearMissRing() {
      state.particles.push({
        x: state.x,
        y: state.y,
        vx: 0,
        vy: 0,
        r: FR.RIMURU.VISUAL_RX + 4,
        life: 0.45,
        maxLife: 0.45,
        color: '#f5c542',
        kind: 'ring'
      });
    }

    function flap() {
      if (!state.alive) return;
      state.vy = FR.PHYSICS.FLAP_VELOCITY;
      // Trigger damped harmonic jelly wobble + launch stretch
      state.scaleX = 0.82;
      state.scaleY = 1.22;
      state.jiggleAmp = 0.14;
      state.jigglePhase = 0;
      setExpression('happy', 0.28);
      emitFlapParticles();
    }

    function crash() {
      if (!state.alive) return;
      state.alive = false;
      state.scaleX = 1.3;
      state.scaleY = 0.7;
      state.jiggleAmp = 0.22;
      state.jigglePhase = 0;
      setExpression('dizzy', 99);
      emitCrashParticles();
    }

    function updateBlink(dt) {
      if (state.blinkDuration > 0) {
        state.blinkDuration = Math.max(0, state.blinkDuration - dt);
        return;
      }
      state.blinkTimer -= dt;
      if (state.blinkTimer <= 0) {
        state.blinkDuration = 0.11;
        state.blinkTimer = 2.5 + Math.random() * 2.6;
      }
    }

    function updateJiggle(dt) {
      if (state.jiggleAmp > 0.002) {
        state.jigglePhase += dt * 22;
        state.jiggleAmp *= Math.exp(-dt * 5.2);
      } else {
        state.jiggleAmp = 0;
      }
    }

    function updateParticles(dt) {
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          state.particles.splice(i, 1);
          continue;
        }
        if (p.kind === 'ring') {
          p.r += 98 * dt;
        } else if (p.kind === 'sparkle') {
          p.x += p.vx * 0.6 * dt;
          p.y += p.vy * 0.4 * dt;
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 310 * dt;
        }
      }
    }

    function updateMenu(dt, logicalWidth, logicalHeight) {
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      state.x = Math.round(logicalWidth * FR.RIMURU.X_RATIO);
      state.bobPhase += dt * FR.RIMURU.MENU_BOB_SPEED;
      state.glowPhase += dt * 2.5;
      state.y = groundY * 0.46 + Math.sin(state.bobPhase) * FR.RIMURU.MENU_BOB_AMP;
      state.angle = Math.cos(state.bobPhase) * 0.04;
      state.scaleX = 1 + Math.sin(state.bobPhase * 2) * 0.05;
      state.scaleY = 1 - Math.sin(state.bobPhase * 2) * 0.05;
      state.expression = 'idle';
      updateBlink(dt);
      updateJiggle(dt);
      updateParticles(dt);
    }

    function updatePlaying(dt, logicalHeight) {
      state.glowPhase += dt * 3.2;

      state.vy += FR.PHYSICS.GRAVITY * dt;
      if (state.vy > FR.PHYSICS.MAX_FALL_SPEED) state.vy = FR.PHYSICS.MAX_FALL_SPEED;
      if (state.vy < FR.PHYSICS.MAX_RISE_SPEED) state.vy = FR.PHYSICS.MAX_RISE_SPEED;

      state.y += state.vy * dt;

      const minY = FR.PHYSICS.CEILING_PADDING + FR.RIMURU.HITBOX_RADIUS;
      if (state.y < minY) {
        state.y = minY;
        if (state.vy < 0) state.vy = 0;
      }

      const targetAngle = Math.max(-0.32, Math.min(0.52, state.vy / 760));
      state.angle += (targetAngle - state.angle) * Math.min(1, dt * 11);

      const spring = Math.min(1, dt * 11);
      if (state.vy > 260) {
        state.targetScaleX = 1.1;
        state.targetScaleY = 0.91;
      } else {
        state.targetScaleX = 1;
        state.targetScaleY = 1;
      }
      state.scaleX += (state.targetScaleX - state.scaleX) * spring;
      state.scaleY += (state.targetScaleY - state.scaleY) * spring;

      updateBlink(dt);
      updateJiggle(dt);

      if (state.expressionTimer > 0) {
        state.expressionTimer -= dt;
      } else if (state.alive) {
        state.expression = state.vy > 360 ? 'surprised' : 'idle';
      }

      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      const hitGround = state.y + FR.RIMURU.HITBOX_RADIUS >= groundY;
      if (hitGround) {
        state.y = groundY - FR.RIMURU.HITBOX_RADIUS;
      }

      updateParticles(dt);
      return { hitGround };
    }

    function updateGameOver(dt, logicalHeight) {
      state.glowPhase += dt * 2.2;
      updateJiggle(dt);
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      if (state.y + FR.RIMURU.HITBOX_RADIUS < groundY) {
        state.vy += FR.PHYSICS.GRAVITY * dt;
        state.y = Math.min(groundY - FR.RIMURU.HITBOX_RADIUS, state.y + state.vy * dt);
        state.angle = Math.min(0.72, state.angle + dt * 3.0);
      } else {
        state.scaleX += (1.2 - state.scaleX) * Math.min(1, dt * 10);
        state.scaleY += (0.8 - state.scaleY) * Math.min(1, dt * 10);
      }
      updateParticles(dt);
    }

    function drawFaceAndEmotes(ctx) {
      ctx.strokeStyle = '#0c2748';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (state.expression === 'dizzy') {
        // Classic anime > < dizzy eyes
        ctx.beginPath();
        ctx.moveTo(-10.5, -2); ctx.lineTo(-5, 1.5); ctx.lineTo(-10.5, 5);
        ctx.moveTo(13.5, -2); ctx.lineTo(8, 1.5); ctx.lineTo(13.5, 5);
        ctx.stroke();

        // Orbiting tiny golden dizzy stars above Rimuru
        for (let s = 0; s < 3; s++) {
          const a = state.glowPhase * 2.8 + (s * Math.PI * 2) / 3;
          const sx = Math.cos(a) * 16;
          const sy = -24 + Math.sin(a) * 4;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }

      if (state.expression === 'surprised') {
        ctx.beginPath();
        ctx.moveTo(-11, 2.2);
        ctx.quadraticCurveTo(-7, -3.5, -3, 0.8);
        ctx.moveTo(6.5, 0.8);
        ctx.quadraticCurveTo(10.5, -3.5, 14.5, 2.2);
        ctx.stroke();

        // Cute anime sweat-drop on temple when diving fast
        ctx.fillStyle = '#e0f7ff';
        ctx.strokeStyle = '#1d6fa5';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(18, -12);
        ctx.quadraticCurveTo(21.5, -6, 18, -3.5);
        ctx.quadraticCurveTo(14.5, -6, 18, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        return;
      }

      if (state.expression === 'happy') {
        ctx.beginPath();
        ctx.moveTo(-11.5, 2.6);
        ctx.quadraticCurveTo(-7.2, -2.5, -3, 2.6);
        ctx.moveTo(6.5, 2.6);
        ctx.quadraticCurveTo(10.8, -2.5, 15, 2.6);
        ctx.stroke();
        return;
      }

      // Natural soft anime blink
      if (state.blinkDuration > 0) {
        ctx.beginPath();
        ctx.moveTo(-11, 2.2); ctx.lineTo(-3.2, 2.2);
        ctx.moveTo(6.8, 2.2); ctx.lineTo(14.6, 2.2);
        ctx.stroke();
        return;
      }

      // Iconic Rimuru slime expression lines (clean, gentle, unmistakably Rimuru)
      ctx.beginPath();
      ctx.moveTo(-11.8, 2.0);
      ctx.quadraticCurveTo(-7.2, 0.1, -3.2, 1.4);
      ctx.moveTo(6.8, 1.4);
      ctx.quadraticCurveTo(11.0, 0.1, 15.4, 2.0);
      ctx.stroke();
    }

    function draw(ctx) {
      // Draw particles behind Rimuru
      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (p.kind === 'ring') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.kind === 'sparkle') {
          ctx.fillStyle = p.color;
          ctx.translate(p.x, p.y);
          ctx.beginPath();
          ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.35, -p.r * 0.35);
          ctx.lineTo(p.r, 0); ctx.lineTo(p.r * 0.35, p.r * 0.35);
          ctx.lineTo(0, p.r); ctx.lineTo(-p.r * 0.35, p.r * 0.35);
          ctx.lineTo(-p.r, 0); ctx.lineTo(-p.r * 0.35, -p.r * 0.35);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.rotate(state.angle);

      // Apply harmonic jelly wobble on top of squash & stretch
      const wob = Math.sin(state.jigglePhase) * state.jiggleAmp;
      ctx.scale(state.scaleX * (1 + wob), state.scaleY * (1 - wob));

      const rx = 27.5;
      const ry = 20.5;

      // Soft anime magicule aura
      const glowRadius = rx + 11 + Math.sin(state.glowPhase) * 2.2;
      const aura = ctx.createRadialGradient(0, 2, rx * 0.45, 0, 2, glowRadius);
      aura.addColorStop(0, 'rgba(125, 226, 255, 0.36)');
      aura.addColorStop(0.65, 'rgba(56, 189, 248, 0.12)');
      aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 2, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      function traceSlimePath() {
        ctx.beginPath();
        ctx.moveTo(-rx, 7.5);
        ctx.bezierCurveTo(-rx, -5.5, -rx * 0.6, -ry * 1.14, 0, -ry * 1.14);
        ctx.bezierCurveTo(rx * 0.6, -ry * 1.14, rx, -5.5, rx, 7.5);
        ctx.bezierCurveTo(rx, ry * 0.92, rx * 0.6, ry * 0.96, 0, ry * 0.96);
        ctx.bezierCurveTo(-rx * 0.6, ry * 0.96, -rx, ry * 0.92, -rx, 7.5);
        ctx.closePath();
      }

      // Authentic anime Slime Rimuru silhouette
      traceSlimePath();

      // Luminous cel-shaded translucent blue jelly fill
      const bodyGrad = ctx.createLinearGradient(0, -ry * 1.1, 0, ry);
      bodyGrad.addColorStop(0, 'rgba(208, 246, 255, 0.96)');
      bodyGrad.addColorStop(0.32, 'rgba(116, 214, 255, 0.94)');
      bodyGrad.addColorStop(0.75, 'rgba(62, 169, 238, 0.95)');
      bodyGrad.addColorStop(1, 'rgba(46, 144, 218, 0.97)');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Internal anime cel-shading & translucent bottom bounce-light (clipped inside body)
      ctx.save();
      ctx.clip();

      // Soft cel-shadow along right rim
      const shadeGrad = ctx.createRadialGradient(-rx * 0.35, -ry * 0.4, 6, 4, 4, rx * 1.25);
      shadeGrad.addColorStop(0, 'rgba(24, 96, 172, 0)');
      shadeGrad.addColorStop(0.7, 'rgba(24, 96, 172, 0.08)');
      shadeGrad.addColorStop(1, 'rgba(18, 76, 145, 0.32)');
      ctx.fillStyle = shadeGrad;
      ctx.fillRect(-rx - 2, -ry - 4, rx * 2 + 4, ry * 2 + 8);

      // Signature luminous translucent belly reflection (subsurface light!)
      const bellyGrad = ctx.createRadialGradient(-2, ry * 0.88, 2, -2, ry * 0.72, rx * 0.9);
      bellyGrad.addColorStop(0, 'rgba(232, 253, 255, 0.78)');
      bellyGrad.addColorStop(0.5, 'rgba(166, 238, 255, 0.26)');
      bellyGrad.addColorStop(1, 'rgba(166, 238, 255, 0)');
      ctx.fillStyle = bellyGrad;
      ctx.fillRect(-rx - 2, -ry - 4, rx * 2 + 4, ry * 2 + 8);
      ctx.restore();

      // Re-trace exact slime outline before stroking (Canvas restore() does not restore paths)
      traceSlimePath();
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = '#124673';
      ctx.stroke();

      // Glossy upper-left anime jelly highlight + secondary dot
      ctx.save();
      ctx.translate(-10.5, -10.8);
      ctx.rotate(-0.42);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.2, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(9.8, 2.2, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawFaceAndEmotes(ctx);
      ctx.restore();
    }

    return {
      state,
      reset,
      flap,
      crash,
      setExpression,
      emitNearMissRing,
      updateMenu,
      updatePlaying,
      updateGameOver,
      draw
    };
  };
})();
