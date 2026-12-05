// ============================================================================
// FLAPPY RIMURU — AUTHENTIC ANIME SLIME RIMURU CHARACTER, PHYSICS & PARTICLES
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
      expression: 'idle', // idle | happy | focused | surprised | dizzy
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
      const count = 7;
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.05;
        const speed = 50 + Math.random() * 88;
        state.particles.push({
          x: state.x - 10 + (Math.random() - 0.5) * 14,
          y: state.y + 10 + (Math.random() - 0.5) * 5,
          vx: -Math.cos(spread) * speed - 35,
          vy: Math.sin(spread) * speed + 42,
          r: 2.3 + Math.random() * 3.4,
          life: 0.34 + Math.random() * 0.22,
          maxLife: 0.56,
          color: i % 3 === 0 ? '#e0f7ff' : '#63d2ff',
          kind: 'droplet'
        });
      }
    }

    function emitCrashParticles() {
      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.25;
        const speed = 70 + Math.random() * 165;
        state.particles.push({
          x: state.x,
          y: state.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 35,
          r: 2.8 + Math.random() * 4.2,
          life: 0.48 + Math.random() * 0.34,
          maxLife: 0.82,
          color: i % 2 === 0 ? '#63d2ff' : '#d2f5ff',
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
        life: 0.42,
        maxLife: 0.42,
        color: '#f5c542',
        kind: 'ring'
      });
    }

    function flap() {
      if (!state.alive) return;
      state.vy = FR.PHYSICS.FLAP_VELOCITY;
      // Soft gelatinous squash & stretch
      state.scaleX = 0.84;
      state.scaleY = 1.2;
      state.targetScaleX = 1;
      state.targetScaleY = 1;
      setExpression('happy', 0.26);
      emitFlapParticles();
    }

    function crash() {
      if (!state.alive) return;
      state.alive = false;
      state.scaleX = 1.28;
      state.scaleY = 0.72;
      setExpression('dizzy', 99);
      emitCrashParticles();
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
          p.r += 95 * dt;
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 320 * dt;
        }
      }
    }

    function updateMenu(dt, logicalWidth, logicalHeight) {
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      state.x = Math.round(logicalWidth * FR.RIMURU.X_RATIO);
      state.bobPhase += dt * FR.RIMURU.MENU_BOB_SPEED;
      state.glowPhase += dt * 2.4;
      state.y = groundY * 0.46 + Math.sin(state.bobPhase) * FR.RIMURU.MENU_BOB_AMP;
      state.angle = Math.cos(state.bobPhase) * 0.04;
      state.scaleX = 1 + Math.sin(state.bobPhase * 2) * 0.045;
      state.scaleY = 1 - Math.sin(state.bobPhase * 2) * 0.045;
      state.expression = 'idle';
      updateParticles(dt);
    }

    function updatePlaying(dt, logicalHeight) {
      state.glowPhase += dt * 3.0;

      state.vy += FR.PHYSICS.GRAVITY * dt;
      if (state.vy > FR.PHYSICS.MAX_FALL_SPEED) state.vy = FR.PHYSICS.MAX_FALL_SPEED;
      if (state.vy < FR.PHYSICS.MAX_RISE_SPEED) state.vy = FR.PHYSICS.MAX_RISE_SPEED;

      state.y += state.vy * dt;

      const minY = FR.PHYSICS.CEILING_PADDING + FR.RIMURU.HITBOX_RADIUS;
      if (state.y < minY) {
        state.y = minY;
        if (state.vy < 0) state.vy = 0;
      }

      const targetAngle = Math.max(-0.34, Math.min(0.55, state.vy / 740));
      state.angle += (targetAngle - state.angle) * Math.min(1, dt * 11);

      const spring = Math.min(1, dt * 11);
      if (state.vy > 260) {
        state.targetScaleX = 1.09;
        state.targetScaleY = 0.92;
      } else {
        state.targetScaleX = 1;
        state.targetScaleY = 1;
      }
      state.scaleX += (state.targetScaleX - state.scaleX) * spring;
      state.scaleY += (state.targetScaleY - state.scaleY) * spring;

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
      state.glowPhase += dt * 2;
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      if (state.y + FR.RIMURU.HITBOX_RADIUS < groundY) {
        state.vy += FR.PHYSICS.GRAVITY * dt;
        state.y = Math.min(groundY - FR.RIMURU.HITBOX_RADIUS, state.y + state.vy * dt);
        state.angle = Math.min(0.75, state.angle + dt * 3.0);
      } else {
        state.scaleX += (1.18 - state.scaleX) * Math.min(1, dt * 10);
        state.scaleY += (0.82 - state.scaleY) * Math.min(1, dt * 10);
      }
      updateParticles(dt);
    }

    function drawAuthenticRimuruFace(ctx) {
      // Iconic anime Rimuru slime eyes: clean, expressive dark-navy lines (no mouth or cartoon blush)
      ctx.strokeStyle = '#0c2340';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (state.expression === 'dizzy') {
        // Classic anime > < dizzy/ouch eyes
        ctx.beginPath();
        ctx.moveTo(-10, -2.5);
        ctx.lineTo(-4.5, 1.5);
        ctx.lineTo(-10, 5.5);

        ctx.moveTo(13, -2.5);
        ctx.lineTo(7.5, 1.5);
        ctx.lineTo(13, 5.5);
        ctx.stroke();
        return;
      }

      if (state.expression === 'surprised') {
        // Slightly raised startled brow-lines
        ctx.beginPath();
        ctx.moveTo(-11, 2);
        ctx.quadraticCurveTo(-7, -3.5, -3, 0.5);
        ctx.moveTo(6.5, 0.5);
        ctx.quadraticCurveTo(10.5, -3.5, 14.5, 2);
        ctx.stroke();
        return;
      }

      if (state.expression === 'happy') {
        // Happy gentle upward curves (^ ^)
        ctx.beginPath();
        ctx.moveTo(-11, 2.5);
        ctx.quadraticCurveTo(-7, -2.2, -3, 2.5);
        ctx.moveTo(6.5, 2.5);
        ctx.quadraticCurveTo(10.5, -2.2, 14.5, 2.5);
        ctx.stroke();
        return;
      }

      // Default signature Rimuru slime face: calm slightly tilted horizontal lines
      ctx.beginPath();
      ctx.moveTo(-11.5, 1.8);
      ctx.quadraticCurveTo(-7, 0.2, -3.2, 1.2);
      ctx.moveTo(6.8, 1.2);
      ctx.quadraticCurveTo(10.8, 0.2, 15.2, 1.8);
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
      ctx.scale(state.scaleX, state.scaleY);

      const rx = 27;
      const ry = 20;

      // Subtle translucent blue magicule glow
      const glowRadius = rx + 9 + Math.sin(state.glowPhase) * 2;
      const aura = ctx.createRadialGradient(0, 2, rx * 0.45, 0, 2, glowRadius);
      aura.addColorStop(0, 'rgba(110, 218, 255, 0.34)');
      aura.addColorStop(1, 'rgba(110, 218, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 2, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Authentic anime Slime Rimuru silhouette:
      // Smooth rounded droplet-bell top curving gently into a wide, soft squishy base
      ctx.beginPath();
      ctx.moveTo(-rx, 7);
      ctx.bezierCurveTo(-rx, -5, -rx * 0.62, -ry * 1.12, 0, -ry * 1.12);
      ctx.bezierCurveTo(rx * 0.62, -ry * 1.12, rx, -5, rx, 7);
      ctx.bezierCurveTo(rx, ry * 0.92, rx * 0.62, ry * 0.96, 0, ry * 0.96);
      ctx.bezierCurveTo(-rx * 0.62, ry * 0.96, -rx, ry * 0.92, -rx, 7);
      ctx.closePath();

      // Soft, luminous translucent anime jelly fill
      const bodyGrad = ctx.createLinearGradient(0, -ry * 1.1, 0, ry);
      bodyGrad.addColorStop(0, 'rgba(195, 242, 255, 0.94)');
      bodyGrad.addColorStop(0.32, 'rgba(116, 214, 255, 0.92)');
      bodyGrad.addColorStop(0.78, 'rgba(66, 174, 240, 0.93)');
      bodyGrad.addColorStop(1, 'rgba(54, 152, 224, 0.95)');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Clipped internal subsurface bounce-light & top rim shading
      ctx.save();
      ctx.clip();

      // Soft lighter translucent crescent along the bottom belly (signature anime jelly refraction!)
      const bellyGrad = ctx.createRadialGradient(2, ry * 0.85, 2, 2, ry * 0.72, rx * 0.95);
      bellyGrad.addColorStop(0, 'rgba(218, 250, 255, 0.72)');
      bellyGrad.addColorStop(0.55, 'rgba(155, 232, 255, 0.25)');
      bellyGrad.addColorStop(1, 'rgba(155, 232, 255, 0)');
      ctx.fillStyle = bellyGrad;
      ctx.fillRect(-rx - 2, -ry - 4, rx * 2 + 4, ry * 2 + 8);

      // Subtle cool shading along the lower-right edge for 3D jelly volume
      ctx.strokeStyle = 'rgba(28, 108, 180, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 2, rx - 1, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();

      // Clean thin dark-cerulean anime lineart (softer and more authentic than thick black)
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#144c7a';
      ctx.stroke();

      // Glossy oval jelly highlight on upper-left + tiny secondary dot
      ctx.save();
      ctx.translate(-10, -10.5);
      ctx.rotate(-0.42);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.8, 3.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(9.2, 2.2, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawAuthenticRimuruFace(ctx);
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
