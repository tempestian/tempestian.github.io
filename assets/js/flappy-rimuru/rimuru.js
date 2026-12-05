// ============================================================================
// FLAPPY RIMURU — SLIME RIMURU CHARACTER, PHYSICS, EXPRESSIONS & PARTICLES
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
      expression: 'happy', // happy | focused | surprised | dizzy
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
      state.expression = 'happy';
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
        const speed = 55 + Math.random() * 95;
        state.particles.push({
          x: state.x - 10 + (Math.random() - 0.5) * 14,
          y: state.y + 10 + (Math.random() - 0.5) * 6,
          vx: -Math.cos(spread) * speed - 40,
          vy: Math.sin(spread) * speed + 45,
          r: 2.6 + Math.random() * 3.8,
          life: 0.36 + Math.random() * 0.24,
          maxLife: 0.6,
          color: i % 3 === 0 ? '#d8f6ff' : '#58c8ff',
          kind: 'droplet'
        });
      }
    }

    function emitCrashParticles() {
      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.25;
        const speed = 70 + Math.random() * 170;
        state.particles.push({
          x: state.x,
          y: state.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 35,
          r: 3 + Math.random() * 4.5,
          life: 0.5 + Math.random() * 0.35,
          maxLife: 0.85,
          color: i % 2 === 0 ? '#58c8ff' : '#b7f0ff',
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
      // Squash horizontally & stretch vertically on launch, then rebound
      state.scaleX = 0.82;
      state.scaleY = 1.24;
      state.targetScaleX = 1;
      state.targetScaleY = 1;
      setExpression('happy', 0.28);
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
      state.angle = Math.cos(state.bobPhase) * 0.06;
      state.scaleX = 1 + Math.sin(state.bobPhase * 2) * 0.04;
      state.scaleY = 1 - Math.sin(state.bobPhase * 2) * 0.04;
      state.expression = 'happy';
      updateParticles(dt);
    }

    function updatePlaying(dt, logicalHeight) {
      state.glowPhase += dt * 3.2;

      // Gravity & velocity clamp
      state.vy += FR.PHYSICS.GRAVITY * dt;
      if (state.vy > FR.PHYSICS.MAX_FALL_SPEED) state.vy = FR.PHYSICS.MAX_FALL_SPEED;
      if (state.vy < FR.PHYSICS.MAX_RISE_SPEED) state.vy = FR.PHYSICS.MAX_RISE_SPEED;

      state.y += state.vy * dt;

      // Ceiling soft clamp
      const minY = FR.PHYSICS.CEILING_PADDING + FR.RIMURU.HITBOX_RADIUS;
      if (state.y < minY) {
        state.y = minY;
        if (state.vy < 0) state.vy = 0;
      }

      // Smooth velocity-based tilt
      const targetAngle = Math.max(-0.42, Math.min(0.68, state.vy / 680));
      state.angle += (targetAngle - state.angle) * Math.min(1, dt * 12);

      // Spring back squash & stretch smoothly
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

      // Expression transitions
      if (state.expressionTimer > 0) {
        state.expressionTimer -= dt;
      } else if (state.alive) {
        if (state.vy > 340) {
          state.expression = 'surprised';
        } else {
          state.expression = 'focused';
        }
      }

      // Ground check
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
        state.angle = Math.min(0.85, state.angle + dt * 3.2);
      } else {
        state.scaleX += (1.16 - state.scaleX) * Math.min(1, dt * 10);
        state.scaleY += (0.84 - state.scaleY) * Math.min(1, dt * 10);
      }
      updateParticles(dt);
    }

    function drawFace(ctx) {
      ctx.strokeStyle = '#091926';
      ctx.fillStyle = '#091926';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (state.expression === 'dizzy') {
        // X-shaped dizzy eyes
        const drawX = (cx, cy) => {
          ctx.beginPath();
          ctx.moveTo(cx - 3.5, cy - 3.5);
          ctx.lineTo(cx + 3.5, cy + 3.5);
          ctx.moveTo(cx + 3.5, cy - 3.5);
          ctx.lineTo(cx - 3.5, cy + 3.5);
          ctx.stroke();
        };
        drawX(-6.5, 1);
        drawX(9.5, 1);
        // Wavy mouth
        ctx.beginPath();
        ctx.arc(1.5, 9, 3.2, Math.PI, 0, false);
        ctx.stroke();
        return;
      }

      if (state.expression === 'surprised') {
        // Wide dot eyes + 'o' mouth
        ctx.beginPath();
        ctx.arc(-6, 0.5, 2.7, 0, Math.PI * 2);
        ctx.arc(9.5, 0.5, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(2, 8, 3, 0, Math.PI * 2);
        ctx.stroke();
        return;
      }

      if (state.expression === 'happy') {
        // Classic curved Rimuru slime eyes: > < / curved happy lines
        ctx.beginPath();
        ctx.moveTo(-10, 1.5);
        ctx.quadraticCurveTo(-6, -2.5, -2.5, 1.5);
        ctx.moveTo(6, 1.5);
        ctx.quadraticCurveTo(9.5, -2.5, 13, 1.5);
        ctx.stroke();
        return;
      }

      // Focused iconic Rimuru slime expression (slight angled lines)
      ctx.beginPath();
      ctx.moveTo(-10.5, 1);
      ctx.lineTo(-3, -0.5);
      ctx.moveTo(6.5, -0.5);
      ctx.lineTo(14, 1);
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

      const rx = FR.RIMURU.VISUAL_RX;
      const ry = FR.RIMURU.VISUAL_RY;

      // Outer magicule aura glow
      const glowRadius = rx + 8 + Math.sin(state.glowPhase) * 2.5;
      const aura = ctx.createRadialGradient(0, 0, rx * 0.4, 0, 0, glowRadius);
      aura.addColorStop(0, 'rgba(88, 200, 255, 0.36)');
      aura.addColorStop(1, 'rgba(88, 200, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Slime dome path (flattened bottom, rounded dome top)
      ctx.beginPath();
      ctx.moveTo(-rx, 5);
      ctx.bezierCurveTo(-rx, -ry * 1.15, -rx * 0.55, -ry * 1.18, 0, -ry * 1.18);
      ctx.bezierCurveTo(rx * 0.55, -ry * 1.18, rx, -ry * 1.15, rx, 5);
      ctx.bezierCurveTo(rx, ry * 0.92, rx * 0.55, ry * 0.95, 0, ry * 0.95);
      ctx.bezierCurveTo(-rx * 0.55, ry * 0.95, -rx, ry * 0.92, -rx, 5);
      ctx.closePath();

      // Translucent cyan/azure gradient fill
      const bodyGrad = ctx.createLinearGradient(0, -ry, 0, ry);
      bodyGrad.addColorStop(0, '#9be8ff');
      bodyGrad.addColorStop(0.42, '#4bc2ff');
      bodyGrad.addColorStop(1, '#1f88d9');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Inner translucent shimmer belly
      ctx.save();
      ctx.clip();
      const innerGrad = ctx.createRadialGradient(-4, -6, 2, 0, 2, rx);
      innerGrad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      innerGrad.addColorStop(0.55, 'rgba(130, 232, 255, 0.16)');
      innerGrad.addColorStop(1, 'rgba(11, 55, 110, 0.25)');
      ctx.fillStyle = innerGrad;
      ctx.fillRect(-rx - 2, -ry - 4, rx * 2 + 4, ry * 2 + 8);
      ctx.restore();

      // Crisp Neo-Brutalist dark outline
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#07131f';
      ctx.stroke();

      // Specular highlight droplet on upper-left
      ctx.save();
      ctx.translate(-9.5, -10.5);
      ctx.rotate(-0.38);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(8.5, 2.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle blush cheeks
      ctx.fillStyle = 'rgba(255, 145, 185, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-12.5, 4.5, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(14, 4.5, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      drawFace(ctx);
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
