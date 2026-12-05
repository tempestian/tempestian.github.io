// ============================================================================
// FLAPPY RIMURU — ANIME-STYLED TENSURA LANDSCAPES & 22 DETAILED CAMEOS
// Zero text tags · Strict no-duplicate rotation · Atmospheric anime depth
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  const BIOME_CAMEOS = {
    'veldora-cave': ['veldora', 'cave-bat', 'cave-serpent', 'cave-beetle', 'cave-spider'],
    'jura-forest': ['gobta', 'ranga', 'rigurd', 'treyni', 'shizu'],
    'tempest-city': ['shuna', 'benimaru', 'shion', 'souei', 'hakurou'],
    'dwargon': ['gazel', 'kaijin', 'vesta'],
    'walpurgis': ['milim', 'diablo', 'guy', 'ramiris']
  };

  FR.createWorld = function createWorld() {
    let scrollFar = 0;
    let scrollMid = 0;
    let scrollNear = 0;
    let scrollGround = 0;
    let ambientParticles = [];
    let cameos = [];
    let lastCameoId = null;
    let cameoCooldown = 2.6;

    function reset(logicalWidth, logicalHeight) {
      scrollFar = 0;
      scrollMid = 0;
      scrollNear = 0;
      scrollGround = 0;
      cameos = [];
      lastCameoId = null;
      cameoCooldown = 2.4;
      ambientParticles = [];
      for (let i = 0; i < 26; i++) {
        ambientParticles.push(makeAmbientParticle(logicalWidth, logicalHeight, 'cave', true));
      }
    }

    function makeAmbientParticle(w, h, kind, randomX) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;
      const x = randomX ? Math.random() * w : w + 10 + Math.random() * 60;
      const y = 20 + Math.random() * (groundY - 40);

      if (kind === 'cave') {
        return {
          x, y,
          vx: -(16 + Math.random() * 24),
          vy: -(10 + Math.random() * 20),
          size: 2 + Math.random() * 2.8,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.65 ? '#7dd3fc' : '#c084fc',
          kind
        };
      }
      if (kind === 'tempest') {
        return {
          x, y,
          vx: -(22 + Math.random() * 30),
          vy: (Math.random() - 0.5) * 16,
          size: 2.6 + Math.random() * 2.8,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.55 ? '#fda4af' : '#fef08a',
          kind: Math.random() < 0.55 ? 'leaf' : 'firefly'
        };
      }
      if (kind === 'dwargon') {
        return {
          x, y: groundY - 10 - Math.random() * 95,
          vx: -(28 + Math.random() * 30),
          vy: -(26 + Math.random() * 36),
          size: 1.8 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.6 ? '#fbbf24' : '#fb923c',
          kind
        };
      }
      if (kind === 'walpurgis') {
        return {
          x, y,
          vx: -(32 + Math.random() * 38),
          vy: (Math.random() - 0.35) * 20,
          size: 3 + Math.random() * 2.5,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.65 ? '#fb7185' : '#e879f9',
          kind: Math.random() < 0.6 ? 'leaf' : 'firefly'
        };
      }
      const isLeaf = Math.random() < 0.52;
      return {
        x, y,
        vx: -(24 + Math.random() * 32),
        vy: isLeaf ? 14 + Math.random() * 16 : (Math.random() - 0.5) * 14,
        size: isLeaf ? 3.8 + Math.random() * 2.5 : 2 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        color: isLeaf ? '#4ade80' : '#fef08a',
        kind: isLeaf ? 'leaf' : 'firefly'
      };
    }

    function spawnCameo(logicalWidth, logicalHeight, biomeId) {
      const pool = BIOME_CAMEOS[biomeId] || BIOME_CAMEOS['veldora-cave'];
      const candidates = pool.length > 1 ? pool.filter(id => id !== lastCameoId) : pool;
      const charId = candidates[Math.floor(Math.random() * candidates.length)];
      lastCameoId = charId;

      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
      const airborneSet = new Set(['veldora', 'cave-bat', 'cave-spider', 'treyni', 'milim', 'diablo', 'guy', 'ramiris']);
      const isAirborne = airborneSet.has(charId);

      let y = groundY - 2;
      if (charId === 'veldora') {
        y = groundY * 0.4;
      } else if (charId === 'cave-spider') {
        y = 76 + Math.random() * 68;
      } else if (charId === 'cave-bat' || charId === 'ramiris') {
        y = 74 + Math.random() * (groundY * 0.36);
      } else if (isAirborne) {
        y = 95 + Math.random() * (groundY * 0.28);
      }

      const speedFactor = charId === 'veldora' ? 0.22
        : charId === 'milim' ? 0.72
        : charId === 'cave-bat' ? 0.68
        : charId === 'ramiris' ? 0.62
        : charId === 'ranga' ? 0.58
        : charId === 'cave-serpent' ? 0.52
        : 0.44;

      cameos.push({
        charId,
        x: logicalWidth + 120,
        y,
        baseY: y,
        speedFactor,
        phase: Math.random() * Math.PI * 2
      });
    }

    function update(dt, speed, logicalWidth, logicalHeight, biomeId, ambientKind) {
      scrollFar += speed * 0.12 * dt;
      scrollMid += speed * 0.30 * dt;
      scrollNear += speed * 0.55 * dt;
      scrollGround += speed * dt;

      for (let i = ambientParticles.length - 1; i >= 0; i--) {
        const p = ambientParticles[i];
        p.phase += dt * 3.4;
        p.x += (p.vx - speed * 0.12) * dt;
        p.y += (p.vy + Math.sin(p.phase) * 10) * dt;

        const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;
        if (p.x < -20 || p.y < -20 || p.y > groundY + 10) {
          ambientParticles[i] = makeAmbientParticle(logicalWidth, logicalHeight, ambientKind, false);
        }
      }

      if (cameos.length === 0) {
        cameoCooldown -= dt;
        if (cameoCooldown <= 0) {
          spawnCameo(logicalWidth, logicalHeight, biomeId);
          cameoCooldown = 3.8 + Math.random() * 2.8;
        }
      }

      for (let i = cameos.length - 1; i >= 0; i--) {
        const c = cameos[i];
        c.phase += dt * 4.2;
        c.x -= speed * c.speedFactor * dt;

        if (c.charId === 'milim' || c.charId === 'cave-bat' || c.charId === 'ramiris') {
          c.y = c.baseY + Math.sin(c.phase * 1.5) * 16;
        } else if (c.charId === 'cave-spider') {
          c.y = c.baseY + Math.sin(c.phase * 0.9) * 20;
        } else if (c.charId === 'veldora' || c.charId === 'diablo' || c.charId === 'guy' || c.charId === 'treyni') {
          c.y = c.baseY + Math.sin(c.phase * 0.8) * 10;
        } else if (c.charId === 'ranga') {
          c.y = c.baseY - Math.abs(Math.sin(c.phase * 1.9)) * 10;
        }

        if (c.x < -210) {
          cameos.splice(i, 1);
        }
      }
    }

    // ------------------------------------------------------------------------
    // ANIME SKY, CLOUDS, LIGHT SHAFTS & CELESTIALS
    // ------------------------------------------------------------------------
    function drawAnimeCloud(ctx, x, y, scale, tint) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(-28, 6, 18, 0, Math.PI * 2);
      ctx.arc(-6, -4, 25, 0, Math.PI * 2);
      ctx.arc(22, 2, 20, 0, Math.PI * 2);
      ctx.arc(40, 10, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawSkyAndCelestials(ctx, w, h, palette, time) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, palette.skyTop);
      skyGrad.addColorStop(1, palette.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, groundY + 2);

      const id = palette.id;

      if (id === 'veldora-cave') {
        // Pale cyan magicule shafts from cavern fissures
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const bx = ((i * 310 - (scrollFar * 0.5) % 310) + w) % (w + 260) - 90;
          const beam = ctx.createLinearGradient(bx, 0, bx - 40, groundY);
          beam.addColorStop(0, 'rgba(103, 232, 249, 0.14)');
          beam.addColorStop(1, 'rgba(103, 232, 249, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(bx, 0); ctx.lineTo(bx + 54, 0);
          ctx.lineTo(bx - 16, groundY); ctx.lineTo(bx - 76, groundY);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Rugged cavern ceiling with hanging crystal tips
        ctx.fillStyle = '#060816';
        const step = 120;
        const off = scrollFar % step;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let x = -step; x <= w + step; x += step) {
          const px = x - off;
          ctx.lineTo(px + 28, 38);
          ctx.lineTo(px + 54, 16);
          ctx.lineTo(px + 86, 48);
          ctx.lineTo(px + step, 14);
        }
        ctx.lineTo(w, 0);
        ctx.closePath();
        ctx.fill();
      } else if (id === 'jura-forest') {
        // Soft anime sunlit clouds + golden komorebi sunbeams
        for (let i = 0; i < 4; i++) {
          const cx = ((i * 270 - (scrollFar * 0.55) % 270) + w) % (w + 220) - 80;
          drawAnimeCloud(ctx, cx, 62 + (i % 2) * 26, 0.85 + (i % 2) * 0.25, 'rgba(209, 250, 229, 0.12)');
        }
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const bx = ((i * 240 - (scrollFar * 0.45) % 240) + w) % (w + 200) - 70;
          const sunBeam = ctx.createLinearGradient(bx, 0, bx - 40, groundY);
          sunBeam.addColorStop(0, 'rgba(254, 249, 195, 0.13)');
          sunBeam.addColorStop(1, 'rgba(254, 249, 195, 0)');
          ctx.fillStyle = sunBeam;
          ctx.beginPath();
          ctx.moveTo(bx, 0); ctx.lineTo(bx + 66, 0);
          ctx.lineTo(bx - 30, groundY); ctx.lineTo(bx - 96, groundY);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (id === 'tempest-city') {
        // Golden-hour anime sunset clouds & warm sun
        const sx = w * 0.74;
        const sy = groundY * 0.44;
        const sunGrad = ctx.createRadialGradient(sx, sy, 10, sx, sy, 105);
        sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
        sunGrad.addColorStop(0.35, 'rgba(251, 146, 60, 0.48)');
        sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, 105, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 4; i++) {
          const cx = ((i * 280 - (scrollFar * 0.5) % 280) + w) % (w + 240) - 80;
          drawAnimeCloud(ctx, cx, 70 + (i % 2) * 28, 0.95, 'rgba(253, 186, 116, 0.18)');
        }
      } else if (id === 'dwargon') {
        // Warm amber forge glow rising from the deep mountain cavern
        const glow = ctx.createLinearGradient(0, groundY - 120, 0, groundY);
        glow.addColorStop(0, 'rgba(245, 158, 11, 0)');
        glow.addColorStop(1, 'rgba(245, 158, 11, 0.22)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, groundY - 120, w, 122);
      } else if (id === 'walpurgis') {
        // Huge crimson Walpurgis moon + dual counter-rotating anime magic circles
        const mx = w * 0.74;
        const my = 104;
        const moonGlow = ctx.createRadialGradient(mx, my, 20, mx, my, 112);
        moonGlow.addColorStop(0, 'rgba(251, 113, 133, 0.95)');
        moonGlow.addColorStop(0.4, 'rgba(225, 29, 72, 0.45)');
        moonGlow.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(mx, my, 112, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fecdd3';
        ctx.beginPath();
        ctx.arc(mx, my, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(time * 0.22);
        ctx.strokeStyle = 'rgba(253, 164, 175, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(-36, -36, 72, 72);
        ctx.restore();

        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(-time * 0.34);
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.32)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 64, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // ------------------------------------------------------------------------
    // ANIME PARALLAX LANDSCAPE LAYERS
    // ------------------------------------------------------------------------
    function drawFarLayer(ctx, w, h, palette) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;
      ctx.fillStyle = palette.farColor;

      const step = 200;
      const off = scrollFar % step;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      for (let x = -step; x <= w + step; x += step) {
        const px = x - off;
        if (palette.id === 'dwargon' || palette.id === 'walpurgis') {
          ctx.lineTo(px + step * 0.32, groundY - 138);
          ctx.lineTo(px + step * 0.62, groundY - 78);
          ctx.lineTo(px + step, groundY - 102);
        } else {
          ctx.quadraticCurveTo(px + step * 0.48, groundY - 132, px + step, groundY - 46);
        }
      }
      ctx.lineTo(w, groundY);
      ctx.closePath();
      ctx.fill();

      // Atmospheric horizon mist for anime depth
      const mist = ctx.createLinearGradient(0, groundY - 95, 0, groundY);
      mist.addColorStop(0, 'rgba(255, 255, 255, 0)');
      mist.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, groundY - 95, w, 95);
    }

    function drawMidLayer(ctx, w, h, palette) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;

      if (palette.id === 'veldora-cave') {
        // Faceted glowing hexagonal Magicule crystal clusters
        const step = 155;
        const off = scrollMid % step;
        for (let x = -step; x <= w + step; x += step) {
          const px = x - off;
          // Main crystal prism
          ctx.fillStyle = '#1e2958';
          ctx.beginPath();
          ctx.moveTo(px + 20, groundY);
          ctx.lineTo(px + 26, groundY - 82);
          ctx.lineTo(px + 42, groundY - 114);
          ctx.lineTo(px + 56, groundY - 82);
          ctx.lineTo(px + 62, groundY);
          ctx.closePath();
          ctx.fill();
          // Bright cyan crystal facet
          ctx.fillStyle = 'rgba(103, 232, 249, 0.34)';
          ctx.beginPath();
          ctx.moveTo(px + 42, groundY - 114);
          ctx.lineTo(px + 56, groundY - 82);
          ctx.lineTo(px + 46, groundY);
          ctx.lineTo(px + 38, groundY);
          ctx.closePath();
          ctx.fill();
          // Side amethyst crystal
          ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
          ctx.beginPath();
          ctx.moveTo(px + 58, groundY);
          ctx.lineTo(px + 78, groundY - 68);
          ctx.lineTo(px + 94, groundY);
          ctx.closePath();
          ctx.fill();
        }
        return;
      }

      if (palette.id === 'tempest-city') {
        // Authentic Japanese-fantasy Tempest rooftops, curved eaves & glowing lanterns
        const step = 142;
        const baseTile = Math.floor(scrollMid / step);
        const off = scrollMid - baseTile * step;
        const count = Math.ceil(w / step) + 2;
        for (let i = -1; i <= count; i++) {
          const px = i * step - off;
          const tileIdx = baseTile + i;
          const variant = ((tileIdx % 3) + 3) % 3;
          const bh = 66 + variant * 20;

          ctx.fillStyle = palette.midColor;
          ctx.fillRect(px + 14, groundY - bh, 86, bh);

          // Curved Japanese irimoya roof
          ctx.beginPath();
          ctx.moveTo(px - 2, groundY - bh + 5);
          ctx.quadraticCurveTo(px + 22, groundY - bh - 6, px + 57, groundY - bh - 26);
          ctx.quadraticCurveTo(px + 92, groundY - bh - 6, px + 116, groundY - bh + 5);
          ctx.closePath();
          ctx.fill();

          // Warm glowing shoji windows
          ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
          ctx.fillRect(px + 28, groundY - bh + 18, 14, 18);
          ctx.fillRect(px + 60, groundY - bh + 18, 14, 18);

          // Glowing paper lantern hanging under eave
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(px + 11, groundY - bh + 14, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }

      if (palette.id === 'dwargon') {
        // Monumental dwarven stone arches, fortress battlements & amber forge lights
        const step = 165;
        const off = scrollMid % step;
        for (let x = -step; x <= w + step; x += step) {
          const px = x - off;
          ctx.fillStyle = palette.midColor;
          ctx.fillRect(px, groundY - 94, step - 4, 94);
          // Battlements
          ctx.fillRect(px + 8, groundY - 106, 22, 12);
          ctx.fillRect(px + 68, groundY - 106, 22, 12);
          ctx.fillRect(px + 128, groundY - 106, 22, 12);
          // Grand stone arch
          ctx.fillStyle = palette.farColor;
          ctx.beginPath();
          ctx.arc(px + step * 0.5, groundY - 12, 36, Math.PI, 0);
          ctx.fill();
          // Warm forge furnace glow
          ctx.fillStyle = 'rgba(251, 146, 60, 0.65)';
          ctx.fillRect(px + 18, groundY - 72, 18, 10);
          ctx.fillRect(px + 124, groundY - 72, 18, 10);
        }
        return;
      }

      if (palette.id === 'walpurgis') {
        // Gothic Demon Lord banquet spires with crimson stained-glass windows
        const step = 155;
        const off = scrollMid % step;
        for (let x = -step; x <= w + step; x += step) {
          const px = x - off;
          ctx.fillStyle = palette.midColor;
          ctx.beginPath();
          ctx.moveTo(px + 16, groundY);
          ctx.lineTo(px + 24, groundY - 82);
          ctx.lineTo(px + 38, groundY - 142);
          ctx.lineTo(px + 52, groundY - 82);
          ctx.lineTo(px + 60, groundY);
          ctx.closePath();
          ctx.fill();
          // Crimson gothic window
          ctx.fillStyle = 'rgba(251, 113, 133, 0.5)';
          ctx.beginPath();
          ctx.arc(px + 38, groundY - 62, 6, Math.PI, 0);
          ctx.lineTo(px + 44, groundY - 44);
          ctx.lineTo(px + 32, groundY - 44);
          ctx.closePath();
          ctx.fill();
        }
        return;
      }

      // Jura Great Forest: towering layered anime pine & ancient broadleaf canopies
      const step = 115;
      const off = scrollMid % step;
      for (let x = -step; x <= w + step; x += step) {
        const px = x - off;
        ctx.fillStyle = palette.midColor;
        ctx.fillRect(px + 46, groundY - 76, 18, 76);
        // Layered lush canopy with highlight rim
        ctx.beginPath();
        ctx.arc(px + 55, groundY - 84, 38, 0, Math.PI * 2);
        ctx.arc(px + 28, groundY - 66, 26, 0, Math.PI * 2);
        ctx.arc(px + 80, groundY - 66, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(74, 222, 128, 0.12)';
        ctx.beginPath();
        ctx.arc(px + 48, groundY - 94, 24, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawNearLayer(ctx, w, h, palette) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;
      const step = 92;
      const off = scrollNear % step;
      ctx.fillStyle = palette.nearColor;

      ctx.beginPath();
      ctx.moveTo(0, groundY);
      for (let x = -step; x <= w + step; x += step) {
        const px = x - off;
        ctx.quadraticCurveTo(px + step * 0.5, groundY - 34, px + step, groundY - 6);
      }
      ctx.lineTo(w, groundY);
      ctx.closePath();
      ctx.fill();
    }

    // ------------------------------------------------------------------------
    // ANIME-STYLED LABEL-FREE TENSURA CAMEOS & CAVE MONSTERS
    // ------------------------------------------------------------------------
    function drawCameo(ctx, c) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.globalAlpha = 0.92;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      switch (c.charId) {
        case 'veldora': {
          ctx.globalAlpha = 0.78;
          const flap = Math.sin(c.phase * 1.1) * 18;
          const aura = ctx.createRadialGradient(0, 0, 16, 0, 0, 105);
          aura.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
          aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, 0, 105, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0c1528';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.moveTo(-14, 4); ctx.lineTo(-82, -50 + flap); ctx.lineTo(-114, -14 + flap);
          ctx.quadraticCurveTo(-78, -6 + flap * 0.6, -70, 14 + flap * 0.4);
          ctx.quadraticCurveTo(-42, 4, -14, 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(14, 4); ctx.lineTo(82, -50 + flap); ctx.lineTo(114, -14 + flap);
          ctx.quadraticCurveTo(78, -6 + flap * 0.6, 70, 14 + flap * 0.4);
          ctx.quadraticCurveTo(42, 4, 14, 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#172542';
          ctx.beginPath();
          ctx.ellipse(0, 12, 23, 17, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#0c1528';
          ctx.beginPath();
          ctx.moveTo(-16, -2); ctx.lineTo(-12, -24); ctx.lineTo(0, -30);
          ctx.lineTo(12, -24); ctx.lineTo(16, -2); ctx.lineTo(0, 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#67e8f9';
          ctx.beginPath();
          ctx.moveTo(-9, -22); ctx.lineTo(-28, -46); ctx.lineTo(-4, -26);
          ctx.moveTo(9, -22); ctx.lineTo(28, -46); ctx.lineTo(4, -26);
          ctx.fill();

          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(-10, -11); ctx.lineTo(-3, -9); ctx.lineTo(-8, -7);
          ctx.moveTo(10, -11); ctx.lineTo(3, -9); ctx.lineTo(8, -7);
          ctx.fill();
          break;
        }

        case 'cave-bat': {
          const flap = Math.sin(c.phase * 3.4) * 18;
          ctx.fillStyle = '#3b0764';
          ctx.strokeStyle = '#090612';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.quadraticCurveTo(-24, -22 + flap, -42, -6 + flap);
          ctx.quadraticCurveTo(-28, 2 + flap * 0.5, -20, 8);
          ctx.quadraticCurveTo(-12, 3, -6, 6);
          ctx.moveTo(6, 0);
          ctx.quadraticCurveTo(24, -22 + flap, 42, -6 + flap);
          ctx.quadraticCurveTo(28, 2 + flap * 0.5, 20, 8);
          ctx.quadraticCurveTo(12, 3, 6, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#581c87';
          ctx.beginPath();
          ctx.ellipse(0, 2, 10, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-7, -7); ctx.lineTo(-10, -18); ctx.lineTo(-2, -10);
          ctx.moveTo(7, -7); ctx.lineTo(10, -18); ctx.lineTo(2, -10);
          ctx.fill();
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(-3.5, -2, 1.8, 0, Math.PI * 2);
          ctx.arc(3.5, -2, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(-3, 4); ctx.lineTo(-2, 7.5); ctx.lineTo(-1, 4);
          ctx.moveTo(1, 4); ctx.lineTo(2, 7.5); ctx.lineTo(3, 4);
          ctx.fill();
          break;
        }

        case 'cave-serpent': {
          const wave = Math.sin(c.phase * 2.4);
          ctx.strokeStyle = '#052e16';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(-26, -16);
          ctx.quadraticCurveTo(-8, -32 + wave * 6, 10, -10);
          ctx.quadraticCurveTo(28, 4 - wave * 6, 48, -12);
          ctx.stroke();
          ctx.strokeStyle = '#15803d';
          ctx.lineWidth = 6;
          ctx.stroke();

          ctx.fillStyle = '#14532d';
          ctx.strokeStyle = '#04140a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(-30, -18, 12, 7, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(-34, -20, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-41, -16); ctx.lineTo(-50, -15 + wave * 2);
          ctx.lineTo(-54, -18 + wave * 2);
          ctx.moveTo(-50, -15 + wave * 2); ctx.lineTo(-54, -12 + wave * 2);
          ctx.stroke();
          break;
        }

        case 'cave-beetle': {
          const legMove = Math.sin(c.phase * 5) * 3;
          ctx.strokeStyle = '#4c1d95';
          ctx.lineWidth = 2.6;
          for (let i = -18; i <= 18; i += 9) {
            ctx.beginPath();
            ctx.moveTo(i, -6);
            ctx.lineTo(i - 4 + (i % 2 === 0 ? legMove : -legMove), 0);
            ctx.stroke();
          }
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          for (let s = 2; s >= 0; s--) {
            ctx.fillStyle = s === 0 ? '#7e22ce' : s === 1 ? '#581c87' : '#3b0764';
            ctx.beginPath();
            ctx.ellipse(-12 + s * 14, -13, 12, 9.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-22, -14); ctx.quadraticCurveTo(-34, -20, -32, -28);
          ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(-20, -14, 2, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'cave-spider': {
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, -c.y); ctx.lineTo(0, -10);
          ctx.stroke();
          const legWiggle = Math.sin(c.phase * 3.5) * 3;
          ctx.strokeStyle = '#1e1b4b';
          ctx.lineWidth = 2.4;
          for (let side of [-1, 1]) {
            for (let j = 0; j < 4; j++) {
              ctx.beginPath();
              ctx.moveTo(side * 6, 0);
              ctx.lineTo(side * (18 + j * 2), -10 + j * 7 + (j % 2 ? legWiggle : -legWiggle));
              ctx.lineTo(side * (26 + j), -2 + j * 8);
              ctx.stroke();
            }
          }
          ctx.fillStyle = '#312e81';
          ctx.strokeStyle = '#070712';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, -6, 11, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#1e1b4b';
          ctx.beginPath();
          ctx.arc(0, 7, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fb7185';
          [-3.5, -1.2, 1.2, 3.5].forEach(ex => {
            ctx.beginPath();
            ctx.arc(ex, 9, 1.2, 0, Math.PI * 2);
            ctx.fill();
          });
          break;
        }

        case 'gobta': {
          ctx.strokeStyle = '#091520';
          ctx.lineWidth = 1.8;
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.roundRect(-12, -30, 24, 28, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#d97706';
          ctx.fillRect(-12, -16, 24, 5);
          const wave = Math.sin(c.phase * 2.5) * 6;
          ctx.strokeStyle = '#65a30d';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(11, -24); ctx.lineTo(22, -37 + wave);
          ctx.stroke();
          ctx.fillStyle = '#84cc16';
          ctx.strokeStyle = '#091520';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-12, -42); ctx.lineTo(-24, -46); ctx.lineTo(-12, -37);
          ctx.moveTo(12, -42); ctx.lineTo(24, -46); ctx.lineTo(12, -37);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#84cc16';
          ctx.beginPath();
          ctx.arc(0, -42, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#14532d';
          ctx.beginPath();
          ctx.arc(0, -45, 13.5, Math.PI * 1.05, Math.PI * 1.95);
          ctx.lineTo(12, -42); ctx.lineTo(6, -46); ctx.lineTo(0, -41);
          ctx.lineTo(-6, -46); ctx.lineTo(-12, -42);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#091520';
          ctx.beginPath();
          ctx.arc(-4.5, -40, 1.8, 0, Math.PI * 2);
          ctx.arc(4.5, -40, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, -37, 4.2, 0.15, Math.PI - 0.15);
          ctx.stroke();
          break;
        }

        case 'ranga': {
          ctx.strokeStyle = '#07101f';
          ctx.lineWidth = 1.8;
          const tailWag = Math.sin(c.phase * 2.2) * 5;
          ctx.fillStyle = '#3b82f6';
          ctx.beginPath();
          ctx.moveTo(22, -20);
          ctx.quadraticCurveTo(44, -38 + tailWag, 50, -18 + tailWag);
          ctx.quadraticCurveTo(36, -8, 20, -14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          const stride = Math.sin(c.phase * 2.8) * 7;
          ctx.strokeStyle = '#1e3a8a';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(-14, -12); ctx.lineTo(-18 - stride, 0);
          ctx.moveTo(14, -12); ctx.lineTo(18 + stride, 0);
          ctx.stroke();
          ctx.fillStyle = '#1e3a8a';
          ctx.strokeStyle = '#07101f';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(0, -20, 26, 13, -0.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#60a5fa';
          ctx.beginPath();
          ctx.moveTo(-22, -28); ctx.lineTo(-10, -40); ctx.lineTo(-2, -31);
          ctx.lineTo(6, -37); ctx.lineTo(2, -16); ctx.lineTo(-18, -14);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1e3a8a';
          ctx.beginPath();
          ctx.arc(-22, -32, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(-33, -29, 7, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-18, -42); ctx.lineTo(-12, -55); ctx.lineTo(-11, -40);
          ctx.moveTo(-25, -42); ctx.lineTo(-24, -54); ctx.lineTo(-19, -42);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(-25, -40); ctx.lineTo(-34, -56); ctx.lineTo(-20, -43);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#67e8f9';
          ctx.beginPath();
          ctx.arc(-27, -33, 2.3, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'rigurd': {
          ctx.strokeStyle = '#091520';
          ctx.lineWidth = 1.8;
          ctx.fillStyle = '#65a30d';
          ctx.beginPath();
          ctx.roundRect(-16, -42, 32, 42, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(-16, -18, 32, 10);
          ctx.fillStyle = '#84cc16';
          ctx.beginPath();
          ctx.moveTo(-11, -52); ctx.lineTo(-22, -56); ctx.lineTo(-11, -47);
          ctx.moveTo(11, -52); ctx.lineTo(22, -56); ctx.lineTo(11, -47);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, -52, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f1f5f9';
          ctx.beginPath();
          ctx.arc(0, -56, 12.5, Math.PI, 0);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(0, -47, 7, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'treyni': {
          const aura = ctx.createRadialGradient(0, -24, 4, 0, -24, 36);
          aura.addColorStop(0, 'rgba(74, 222, 128, 0.38)');
          aura.addColorStop(1, 'rgba(74, 222, 128, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, -24, 36, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.roundRect(-14, -46, 28, 42, 12);
          ctx.fill();
          ctx.fillStyle = '#ecfdf5';
          ctx.strokeStyle = '#065f46';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-12, 8); ctx.lineTo(-7, -30); ctx.lineTo(7, -30); ctx.lineTo(12, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffedd5';
          ctx.beginPath();
          ctx.arc(0, -38, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#34d399';
          ctx.beginPath();
          ctx.arc(0, -41, 9.5, Math.PI, 0);
          ctx.fill();
          break;
        }

        case 'shizu': {
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#18181b';
          ctx.beginPath();
          ctx.roundRect(-13, -52, 26, 36, 10);
          ctx.fill();
          ctx.fillStyle = '#27272a';
          ctx.beginPath();
          ctx.moveTo(-13, 0); ctx.lineTo(-9, -35); ctx.lineTo(9, -35); ctx.lineTo(13, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(-10, -36, 20, 6);
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.ellipse(0, -45, 9.5, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.moveTo(-5, -47); ctx.lineTo(-2, -44); ctx.lineTo(-5, -41);
          ctx.moveTo(5, -47); ctx.lineTo(2, -44); ctx.lineTo(5, -41);
          ctx.fill();
          break;
        }

        case 'shuna': {
          ctx.strokeStyle = '#1e1024';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#f9a8d4';
          ctx.beginPath();
          ctx.roundRect(-15, -52, 30, 38, 12);
          ctx.fill();
          ctx.fillStyle = '#e11d48';
          ctx.beginPath();
          ctx.moveTo(-14, 0); ctx.lineTo(-10, -20); ctx.lineTo(10, -20); ctx.lineTo(14, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(-13, -18); ctx.lineTo(-9, -36); ctx.lineTo(9, -36); ctx.lineTo(13, -18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-4, -35); ctx.lineTo(0, -27); ctx.lineTo(4, -35);
          ctx.stroke();
          ctx.fillStyle = '#ffedd5';
          ctx.strokeStyle = '#1e1024';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, -45, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(0, -48, 10.5, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(-6, -54); ctx.lineTo(-9, -63); ctx.lineTo(-3, -55);
          ctx.moveTo(6, -54); ctx.lineTo(9, -63); ctx.lineTo(3, -55);
          ctx.fill();
          ctx.fillStyle = '#be185d';
          ctx.beginPath();
          ctx.arc(-3.5, -44, 1.5, 0, Math.PI * 2);
          ctx.arc(3.5, -44, 1.5, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'benimaru': {
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#18181b';
          ctx.beginPath();
          ctx.moveTo(-16, 0); ctx.lineTo(-11, -38); ctx.lineTo(11, -38); ctx.lineTo(16, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#b91c1c';
          ctx.fillRect(-5, -36, 10, 36);
          ctx.fillStyle = '#fed7aa';
          ctx.beginPath();
          ctx.arc(0, -47, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.moveTo(-12, -48); ctx.lineTo(-14, -59); ctx.lineTo(-5, -55);
          ctx.lineTo(0, -64); ctx.lineTo(6, -55); ctx.lineTo(14, -59); ctx.lineTo(12, -48);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.moveTo(-5, -54); ctx.lineTo(-10, -66); ctx.lineTo(-2, -56);
          ctx.moveTo(5, -54); ctx.lineTo(10, -66); ctx.lineTo(2, -56);
          ctx.fill();
          ctx.fillStyle = '#991b1b';
          ctx.fillRect(-5, -47, 3, 2);
          ctx.fillRect(2, -47, 3, 2);
          const fPulse = 4.5 + Math.sin(c.phase * 4) * 1.4;
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(18, -28, fPulse + 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(18, -28, fPulse * 0.55, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'shion': {
          ctx.strokeStyle = '#0f0a1a';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.moveTo(-22, -62); ctx.lineTo(-10, -65); ctx.lineTo(18, -4); ctx.lineTo(8, -2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#a855f7';
          ctx.beginPath();
          ctx.ellipse(10, -48, 8, 16, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#3b0764';
          ctx.beginPath();
          ctx.roundRect(-11, -36, 22, 36, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(-4, -36); ctx.lineTo(0, -23); ctx.lineTo(4, -36);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#c084fc';
          ctx.fillRect(-1.2, -33, 2.4, 12);
          ctx.fillStyle = '#ffedd5';
          ctx.beginPath();
          ctx.arc(0, -46, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#a855f7';
          ctx.beginPath();
          ctx.arc(0, -49, 10.5, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1e1b4b';
          ctx.beginPath();
          ctx.moveTo(-2.5, -55); ctx.lineTo(0, -68); ctx.lineTo(2.5, -55);
          ctx.closePath();
          ctx.fill();
          break;
        }

        case 'souei': {
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-26, -34); ctx.lineTo(26, -24);
          ctx.moveTo(-24, -18); ctx.lineTo(24, -40);
          ctx.stroke();
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.roundRect(-11, -36, 22, 36, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(-11, -36, 22, 6);
          ctx.fillStyle = '#ffedd5';
          ctx.beginPath();
          ctx.arc(0, -46, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#1e3a8a';
          ctx.beginPath();
          ctx.arc(0, -49, 10.5, Math.PI * 0.9, Math.PI * 2.1);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(-2, -55); ctx.lineTo(0, -66); ctx.lineTo(2, -55);
          ctx.closePath();
          ctx.fill();
          break;
        }

        case 'hakurou': {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(-14, 0); ctx.lineTo(-10, -36); ctx.lineTo(10, -36); ctx.lineTo(14, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#334155';
          ctx.fillRect(-11, -18, 22, 5);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-22, -12); ctx.lineTo(20, -24);
          ctx.stroke();
          ctx.fillStyle = '#fed7aa';
          ctx.beginPath();
          ctx.arc(0, -45, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f1f5f9';
          ctx.beginPath();
          ctx.arc(0, -48, 10, Math.PI, 0);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-9, -41); ctx.quadraticCurveTo(0, -44, 9, -41);
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 3;
          ctx.stroke();
          break;
        }

        case 'gazel': {
          ctx.strokeStyle = '#0c0a09';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(-16, 0); ctx.lineTo(-12, -38); ctx.lineTo(12, -38); ctx.lineTo(16, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#eab308';
          ctx.fillRect(-12, -38, 24, 7);
          ctx.fillRect(-4, -38, 8, 38);
          ctx.fillStyle = '#fed7aa';
          ctx.beginPath();
          ctx.arc(0, -48, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#1c1917';
          ctx.beginPath();
          ctx.arc(0, -44, 9, 0.2, Math.PI - 0.2);
          ctx.fill();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(-9, -55); ctx.lineTo(-9, -64); ctx.lineTo(-3, -59);
          ctx.lineTo(0, -66); ctx.lineTo(3, -59); ctx.lineTo(9, -64); ctx.lineTo(9, -55);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        }

        case 'kaijin': {
          ctx.strokeStyle = '#0c0a09';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#7c2d12';
          ctx.beginPath();
          ctx.roundRect(-14, -32, 28, 32, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(14, -36, 12, 8);
          ctx.strokeRect(14, -36, 12, 8);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(19, -28, 3, 18);
          ctx.fillStyle = '#fed7aa';
          ctx.beginPath();
          ctx.arc(0, -41, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#451a03';
          ctx.beginPath();
          ctx.arc(0, -37, 10.5, 0, Math.PI);
          ctx.fill();
          break;
        }

        case 'vesta': {
          ctx.strokeStyle = '#1c1917';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#991b1b';
          ctx.beginPath();
          ctx.moveTo(-13, 0); ctx.lineTo(-9, -36); ctx.lineTo(9, -36); ctx.lineTo(13, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-3, -36, 6, 36);
          ctx.fillStyle = '#fed7aa';
          ctx.beginPath();
          ctx.arc(0, -45, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#44403c';
          ctx.beginPath();
          ctx.arc(0, -48, 10, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(16, -24, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        }

        case 'milim': {
          const trailWave = Math.sin(c.phase * 2.2) * 7;
          ctx.strokeStyle = 'rgba(244, 114, 182, 0.58)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(14, 2);
          ctx.quadraticCurveTo(40, trailWave, 70, -trailWave * 0.6);
          ctx.stroke();
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-2, -1);
          ctx.quadraticCurveTo(16, -8 + trailWave * 0.5, 30, -3 + trailWave * 0.5);
          ctx.stroke();
          ctx.fillStyle = '#18181b';
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(3, 2, 13, 6.5, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.moveTo(-8, -9);
          ctx.quadraticCurveTo(12, -24 + trailWave * 0.5, 28, -14 + trailWave * 0.5);
          ctx.quadraticCurveTo(10, -10, -4, -3);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-8, 3);
          ctx.quadraticCurveTo(10, 18 + trailWave * 0.4, 26, 12 + trailWave * 0.4);
          ctx.quadraticCurveTo(10, 8, -4, 1);
          ctx.fill();
          ctx.fillStyle = '#ffedd5';
          ctx.beginPath();
          ctx.arc(-11, -2, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(-11, -4, 9, Math.PI * 0.9, Math.PI * 2.1);
          ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(-14, -2, 1.8, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'diablo': {
          const dAura = ctx.createRadialGradient(0, -24, 4, 0, -24, 34);
          dAura.addColorStop(0, 'rgba(225, 29, 72, 0.36)');
          dAura.addColorStop(1, 'rgba(225, 29, 72, 0)');
          ctx.fillStyle = dAura;
          ctx.beginPath();
          ctx.arc(0, -24, 34, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = 1.6;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(-14, 12); ctx.lineTo(-9, -30); ctx.lineTo(9, -30); ctx.lineTo(14, 12);
          ctx.lineTo(4, 2); ctx.lineTo(-4, 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(-4, -30); ctx.lineTo(0, -18); ctx.lineTo(4, -30);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(0, -24, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f1f5f9';
          ctx.beginPath();
          ctx.arc(0, -39, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#09090b';
          ctx.beginPath();
          ctx.arc(0, -42, 10, Math.PI * 0.95, Math.PI * 2.05);
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, -48); ctx.lineTo(-8, -38);
          ctx.moveTo(6, -48); ctx.lineTo(8, -38);
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(-3.5, -39, 1.7, 0, Math.PI * 2);
          ctx.arc(3.5, -39, 1.7, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'guy': {
          const gAura = ctx.createRadialGradient(0, -24, 6, 0, -24, 42);
          gAura.addColorStop(0, 'rgba(220, 38, 38, 0.38)');
          gAura.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = gAura;
          ctx.beginPath();
          ctx.arc(0, -24, 42, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.roundRect(-16, -50, 32, 46, 14);
          ctx.fill();
          ctx.fillStyle = '#09090b';
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-15, 10); ctx.lineTo(-10, -30); ctx.lineTo(10, -30); ctx.lineTo(15, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffedd5';
          ctx.beginPath();
          ctx.arc(0, -40, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#b91c1c';
          ctx.beginPath();
          ctx.arc(0, -43, 10, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-5, -40, 3, 1.8);
          ctx.fillRect(2, -40, 3, 1.8);
          break;
        }

        case 'ramiris': {
          const wingFlap = Math.sin(c.phase * 5.5) * 6;
          const fGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
          fGlow.addColorStop(0, 'rgba(253, 224, 71, 0.5)');
          fGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = fGlow;
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(217, 249, 157, 0.78)';
          ctx.beginPath();
          ctx.ellipse(9, -6 + wingFlap * 0.5, 11, 5, -0.4, 0, Math.PI * 2);
          ctx.ellipse(8, 3 - wingFlap * 0.4, 8, 4, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.moveTo(-6, 12); ctx.lineTo(0, -4); ctx.lineTo(6, 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffedd5';
          ctx.beginPath();
          ctx.arc(0, -9, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(0, -11, 6, Math.PI * 0.85, Math.PI * 2.15);
          ctx.fill();
          break;
        }
      }

      ctx.restore();
    }

    // ------------------------------------------------------------------------
    // AMBIENT PARTICLES & GROUND
    // ------------------------------------------------------------------------
    function drawAmbientParticles(ctx) {
      for (let i = 0; i < ambientParticles.length; i++) {
        const p = ambientParticles[i];
        const pulse = 0.45 + 0.45 * Math.sin(p.phase);
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = p.color;
        if (p.kind === 'leaf') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.phase * 0.6);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawBackground(ctx, w, h, palette, time) {
      drawSkyAndCelestials(ctx, w, h, palette, time);
      drawFarLayer(ctx, w, h, palette);
      drawMidLayer(ctx, w, h, palette);

      for (let i = 0; i < cameos.length; i++) {
        drawCameo(ctx, cameos[i]);
      }

      drawNearLayer(ctx, w, h, palette);
      drawAmbientParticles(ctx);
    }

    function drawGround(ctx, w, h, palette) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;

      ctx.fillStyle = palette.groundBody;
      ctx.fillRect(0, groundY, w, FR.PHYSICS.GROUND_HEIGHT);

      ctx.fillStyle = palette.groundTop;
      ctx.fillRect(0, groundY, w, 16);

      const stripeW = 36;
      const offset = scrollGround % stripeW;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      for (let x = -stripeW; x < w + stripeW; x += stripeW) {
        ctx.beginPath();
        ctx.moveTo(x - offset, groundY + 16);
        ctx.lineTo(x - offset + 14, groundY + 16);
        ctx.lineTo(x - offset + 4, groundY + 28);
        ctx.lineTo(x - offset - 10, groundY + 28);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = '#070b10';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(w, groundY);
      ctx.stroke();
    }

    return {
      reset,
      update,
      drawBackground,
      drawGround
    };
  };
})();
