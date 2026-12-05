// ============================================================================
// FLAPPY RIMURU — MAGICULE ORB POWER-UP & PROTECTIVE SHIELD MECHANIC
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  FR.createPowerups = function createPowerups() {
    let orb = null;           // { x, y, baseY, r, phase }
    let spawnCooldown = 9.0;  // seconds until next orb can spawn
    let hasShield = false;
    let invulnTimer = 0;      // brief invulnerability frames after shield breaks

    function reset() {
      orb = null;
      spawnCooldown = 8.5;
      hasShield = false;
      invulnTimer = 0;
    }

    function spawnOrb(logicalWidth, logicalHeight, safeGapY) {
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      const minY = 96;
      const maxY = groundY - 96;
      let y;
      if (typeof safeGapY === 'number' && Number.isFinite(safeGapY)) {
        // Align closely with safe corridor so the orb never spawns inside a solid pillar
        y = Math.max(minY, Math.min(maxY, safeGapY + (Math.random() - 0.5) * 32));
      } else {
        y = minY + Math.random() * Math.max(40, maxY - minY);
      }

      orb = {
        x: logicalWidth + 55,
        y,
        baseY: y,
        r: 14,
        phase: 0
      };
    }

    function consumeShield() {
      if (!hasShield) return false;
      hasShield = false;
      invulnTimer = 1.05;
      spawnCooldown = 11 + Math.random() * 5;
      return true;
    }

    function update(dt, speed, logicalWidth, logicalHeight, rimuruState, getSafeYAtX) {
      let pickedUp = false;

      if (invulnTimer > 0) {
        invulnTimer = Math.max(0, invulnTimer - dt);
      }

      if (!hasShield && !orb) {
        spawnCooldown -= dt;
        if (spawnCooldown <= 0) {
          const spawnX = logicalWidth + 55;
          const safeY = typeof getSafeYAtX === 'function' ? getSafeYAtX(spawnX) : null;
          spawnOrb(logicalWidth, logicalHeight, safeY);
          spawnCooldown = 13 + Math.random() * 6;
        }
      }

      if (orb) {
        orb.phase += dt * 4.2;
        orb.x -= speed * 0.92 * dt;
        orb.y = orb.baseY + Math.sin(orb.phase) * 14;

        const dx = rimuruState.x - orb.x;
        const dy = rimuruState.y - orb.y;
        const pickupDist = FR.RIMURU.VISUAL_RX + orb.r;
        if (dx * dx + dy * dy <= pickupDist * pickupDist) {
          hasShield = true;
          orb = null;
          pickedUp = true;
        } else if (orb.x < -40) {
          orb = null;
          spawnCooldown = 7 + Math.random() * 4;
        }
      }

      return { pickedUp };
    }

    function drawOrb(ctx) {
      if (!orb) return;
      ctx.save();
      ctx.translate(orb.x, orb.y);

      const pulse = 1 + Math.sin(orb.phase * 1.5) * 0.1;
      ctx.scale(pulse, pulse);

      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, orb.r + 12);
      glow.addColorStop(0, 'rgba(103, 232, 249, 0.95)');
      glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, orb.r + 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#07131f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    function drawShieldAura(ctx, rimuruState, time) {
      if (!hasShield && invulnTimer <= 0) return;

      ctx.save();
      ctx.translate(rimuruState.x, rimuruState.y);

      if (hasShield) {
        const r = FR.RIMURU.VISUAL_RX + 9 + Math.sin(time * 5) * 1.8;
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const ox = Math.cos(time * 3.8) * r;
        const oy = Math.sin(time * 3.8) * r;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (invulnTimer > 0) {
        if (Math.floor(invulnTimer * 18) % 2 === 0) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, FR.RIMURU.VISUAL_RX + 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    return {
      reset,
      update,
      consumeShield,
      drawOrb,
      drawShieldAura,
      hasShield: () => hasShield,
      isInvulnerable: () => invulnTimer > 0
    };
  };
})();
