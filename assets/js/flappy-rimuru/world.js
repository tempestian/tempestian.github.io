// ============================================================================
// FLAPPY RIMURU — MULTI-LAYER PARALLAX, TENSURA CAMEOS & AMBIENT PARTICLES
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  const BIOME_CAMEOS = {
    'jura-forest': ['gobta', 'ranga'],
    'veldora-cave': ['veldora'],
    'tempest-city': ['shuna', 'benimaru', 'shion'],
    'dwargon': ['gazel', 'kaijin'],
    'walpurgis': ['milim', 'diablo']
  };

  FR.createWorld = function createWorld() {
    let scrollFar = 0;
    let scrollMid = 0;
    let scrollNear = 0;
    let scrollGround = 0;
    let ambientParticles = [];
    let cameos = [];
    let cameoCooldown = 3.2;

    function reset(logicalWidth, logicalHeight) {
      scrollFar = 0;
      scrollMid = 0;
      scrollNear = 0;
      scrollGround = 0;
      cameos = [];
      cameoCooldown = 2.8;
      ambientParticles = [];
      // Seed initial ambient particles across viewport
      for (let i = 0; i < 24; i++) {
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
          vx: -(18 + Math.random() * 26),
          vy: -(12 + Math.random() * 20),
          size: 2 + Math.random() * 2.8,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.65 ? '#67e8f9' : '#c084fc',
          kind
        };
      }
      if (kind === 'tempest') {
        return {
          x, y,
          vx: -(24 + Math.random() * 32),
          vy: (Math.random() - 0.5) * 18,
          size: 2.5 + Math.random() * 3,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.5 ? '#fda4af' : '#fde047',
          kind
        };
      }
      if (kind === 'dwargon') {
        return {
          x, y: groundY - 10 - Math.random() * 90,
          vx: -(30 + Math.random() * 30),
          vy: -(28 + Math.random() * 36),
          size: 2 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.6 ? '#fbbf24' : '#fb923c',
          kind
        };
      }
      if (kind === 'walpurgis') {
        return {
          x, y,
          vx: -(34 + Math.random() * 40),
          vy: Math.sin(Math.random() * 6) * 20,
          size: 2.4 + Math.random() * 3,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.6 ? '#fb7185' : '#e879f9',
          kind
        };
      }
      // Default: Jura Forest leaves & fireflies
      const isLeaf = Math.random() < 0.55;
      return {
        x, y,
        vx: -(26 + Math.random() * 34),
        vy: isLeaf ? 14 + Math.random() * 18 : (Math.random() - 0.5) * 14,
        size: isLeaf ? 3.8 + Math.random() * 2.5 : 2 + Math.random() * 2,
        phase: Math.random() * Math.PI * 2,
        color: isLeaf ? '#4ade80' : '#fef08a',
        kind: isLeaf ? 'leaf' : 'firefly'
      };
    }

    function spawnCameo(logicalWidth, logicalHeight, biomeId) {
      const pool = BIOME_CAMEOS[biomeId] || BIOME_CAMEOS['jura-forest'];
      const charId = pool[Math.floor(Math.random() * pool.length)];
      const groundY = logicalHeight - FR.PHYSICS.GROUND_HEIGHT;

      const isAirborne = charId === 'veldora' || charId === 'milim' || charId === 'diablo';
      const y = charId === 'veldora'
        ? groundY * 0.42
        : isAirborne
          ? 75 + Math.random() * (groundY * 0.35)
          : groundY - 4;

      const speedFactor = charId === 'veldora' ? 0.18
        : charId === 'milim' ? 0.78
        : charId === 'ranga' ? 0.64
        : 0.46;

      cameos.push({
        charId,
        x: logicalWidth + 80,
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

      // Ambient particles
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

      // Cameo spawns & motion
      cameoCooldown -= dt;
      if (cameoCooldown <= 0 && cameos.length < 2) {
        spawnCameo(logicalWidth, logicalHeight, biomeId);
        cameoCooldown = 5.5 + Math.random() * 4.5;
      }

      for (let i = cameos.length - 1; i >= 0; i--) {
        const c = cameos[i];
        c.phase += dt * 4.2;
        c.x -= speed * c.speedFactor * dt;

        if (c.charId === 'milim') {
          c.y = c.baseY + Math.sin(c.phase * 1.4) * 18;
        } else if (c.charId === 'veldora' || c.charId === 'diablo') {
          c.y = c.baseY + Math.sin(c.phase * 0.7) * 10;
        } else if (c.charId === 'ranga') {
          c.y = c.baseY - Math.abs(Math.sin(c.phase * 1.8)) * 12;
        }

        if (c.x < -160) {
          cameos.splice(i, 1);
        }
      }
    }

    // ------------------------------------------------------------------------
    // SKY & DISTANT LANDMARKS
    // ------------------------------------------------------------------------
    function drawSkyAndCelestials(ctx, w, h, palette, time) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, palette.skyTop);
      skyGrad.addColorStop(1, palette.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, groundY + 2);

      const id = palette.id;

      if (id === 'jura-forest') {
        // Warm sunbeams filtering down through the canopy
        ctx.save();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.06)';
        for (let i = 0; i < 4; i++) {
          const bx = ((i * 250 - (scrollFar * 0.4) % 250) + w) % (w + 200) - 80;
          ctx.beginPath();
          ctx.moveTo(bx, 0);
          ctx.lineTo(bx + 72, 0);
          ctx.lineTo(bx - 30, groundY);
          ctx.lineTo(bx - 102, groundY);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (id === 'veldora-cave') {
        // Cavern ceiling stalactites & glowing crystal veins
        ctx.fillStyle = '#070918';
        const step = 110;
        const off = scrollFar % step;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let x = -step; x <= w + step; x += step) {
          const px = x - off;
          ctx.lineTo(px + step * 0.3, 34);
          ctx.lineTo(px + step * 0.55, 14);
          ctx.lineTo(px + step * 0.8, 44);
          ctx.lineTo(px + step, 12);
        }
        ctx.lineTo(w, 0);
        ctx.closePath();
        ctx.fill();
      } else if (id === 'tempest-city') {
        // Sunset golden sun behind distant hills
        const sx = w * 0.76;
        const sy = groundY * 0.46;
        const sunGrad = ctx.createRadialGradient(sx, sy, 8, sx, sy, 85);
        sunGrad.addColorStop(0, 'rgba(254, 215, 170, 0.85)');
        sunGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.35)');
        sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, 85, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'walpurgis') {
        // Crimson Walpurgis blood moon + rotating subtle magic circle
        const mx = w * 0.75;
        const my = 104;
        const moonGlow = ctx.createRadialGradient(mx, my, 18, mx, my, 92);
        moonGlow.addColorStop(0, 'rgba(251, 113, 133, 0.92)');
        moonGlow.addColorStop(0.42, 'rgba(225, 29, 72, 0.4)');
        moonGlow.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(mx, my, 92, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.arc(mx, my, 32, 0, Math.PI * 2);
        ctx.fill();

        // Faint rotating magic circle around moon
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(time * 0.25);
        ctx.strokeStyle = 'rgba(253, 164, 175, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(-33, -33, 66, 66);
        ctx.restore();
      }
    }

    // ------------------------------------------------------------------------
    // PARALLAX LAYERS (FAR + MID + NEAR)
    // ------------------------------------------------------------------------
    function drawFarLayer(ctx, w, h, palette) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;
      ctx.fillStyle = palette.farColor;

      const step = 190;
      const off = scrollFar % step;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      for (let x = -step; x <= w + step; x += step) {
        const px = x - off;
        if (palette.id === 'dwargon' || palette.id === 'walpurgis') {
          // Sharp jagged peaks
          ctx.lineTo(px + step * 0.35, groundY - 125);
          ctx.lineTo(px + step * 0.65, groundY - 72);
          ctx.lineTo(px + step, groundY - 95);
        } else {
          // Rolling Jura / Tempest hills
          ctx.quadraticCurveTo(px + step * 0.5, groundY - 120, px + step, groundY - 40);
        }
      }
      ctx.lineTo(w, groundY);
      ctx.closePath();
      ctx.fill();
    }

    function drawMidLayer(ctx, w, h, palette) {
      const groundY = h - FR.PHYSICS.GROUND_HEIGHT;
      ctx.fillStyle = palette.midColor;

      if (palette.id === 'tempest-city') {
        // Tempest Japanese-fantasy tiled rooftops & glowing windows
        const step = 135;
        const baseTile = Math.floor(scrollMid / step);
        const off = scrollMid - baseTile * step;
        const count = Math.ceil(w / step) + 2;
        for (let i = -1; i <= count; i++) {
          const px = i * step - off;
          const tileIdx = baseTile + i;
          const bh = 62 + ((((tileIdx % 3) + 3) % 3) * 18);
          // Building body
          ctx.fillStyle = palette.midColor;
          ctx.fillRect(px + 12, groundY - bh, 82, bh);
          // Curved eave roof
          ctx.beginPath();
          ctx.moveTo(px, groundY - bh + 4);
          ctx.lineTo(px + 53, groundY - bh - 24);
          ctx.lineTo(px + 106, groundY - bh + 4);
          ctx.closePath();
          ctx.fill();
          // Warm glowing windows
          ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
          ctx.fillRect(px + 28, groundY - bh + 18, 12, 16);
          ctx.fillRect(px + 56, groundY - bh + 18, 12, 16);
        }
        return;
      }

      if (palette.id === 'veldora-cave') {
        // Giant background magicule crystal clusters
        const step = 150;
        const off = scrollMid % step;
        for (let x = -step; x <= w + step; x += step) {
          const px = x - off;
          ctx.fillStyle = palette.midColor;
          ctx.beginPath();
          ctx.moveTo(px + 20, groundY);
          ctx.lineTo(px + 38, groundY - 104);
          ctx.lineTo(px + 58, groundY);
          ctx.moveTo(px + 52, groundY);
          ctx.lineTo(px + 78, groundY - 74);
          ctx.lineTo(px + 96, groundY);
          ctx.fill();
          // Crystal highlight facet
          ctx.fillStyle = 'rgba(103, 232, 249, 0.22)';
          ctx.beginPath();
          ctx.moveTo(px + 38, groundY - 104);
          ctx.lineTo(px + 48, groundY - 40);
          ctx.lineTo(px + 34, groundY - 40);
          ctx.closePath();
          ctx.fill();
        }
        return;
      }

      if (palette.id === 'dwargon') {
        // Arched fortress viaducts & glowing forge chimneys
        const step = 160;
        const off = scrollMid % step;
        for (let x = -step; x <= w + step; x += step) {
          const px = x - off;
          ctx.fillStyle = palette.midColor;
          ctx.fillRect(px, groundY - 88, step - 6, 88);
          // Arch cutout feel
          ctx.fillStyle = palette.farColor;
          ctx.beginPath();
          ctx.arc(px + step * 0.5, groundY - 10, 34, Math.PI, 0);
          ctx.fill();
          // Forge glow slit
          ctx.fillStyle = 'rgba(251, 146, 60, 0.5)';
          ctx.fillRect(px + 18, groundY - 68, 16, 8);
        }
        return;
      }

      if (palette.id === 'walpurgis') {
        // Gothic castle spires
        const step = 150;
        const off = scrollMid % step;
        ctx.fillStyle = palette.midColor;
        for (let x = -step; x <= w + step; x += step) {
          const px = x - off;
          ctx.beginPath();
          ctx.moveTo(px + 20, groundY);
          ctx.lineTo(px + 36, groundY - 130);
          ctx.lineTo(px + 52, groundY);
          ctx.moveTo(px + 78, groundY);
          ctx.lineTo(px + 92, groundY - 90);
          ctx.lineTo(px + 106, groundY);
          ctx.fill();
        }
        return;
      }

      // Default: Jura Forest layered pine/ancient canopy silhouettes
      const step = 110;
      const off = scrollMid % step;
      for (let x = -step; x <= w + step; x += step) {
        const px = x - off;
        ctx.fillStyle = palette.midColor;
        // Trunk
        ctx.fillRect(px + 44, groundY - 68, 18, 68);
        // Canopy tiers
        ctx.beginPath();
        ctx.arc(px + 53, groundY - 76, 36, 0, Math.PI * 2);
        ctx.arc(px + 30, groundY - 62, 24, 0, Math.PI * 2);
        ctx.arc(px + 76, groundY - 62, 24, 0, Math.PI * 2);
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
        ctx.quadraticCurveTo(px + step * 0.5, groundY - 32, px + step, groundY - 6);
      }
      ctx.lineTo(w, groundY);
      ctx.closePath();
      ctx.fill();
    }

    // ------------------------------------------------------------------------
    // STYLIZED TENSURA BACKGROUND CHARACTER CAMEOS
    // ------------------------------------------------------------------------
    function drawCameoTag(ctx, name, yOffset) {
      ctx.save();
      ctx.font = '700 10px "Space Grotesk", Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.fillText(name, 0, yOffset);
      ctx.restore();
    }

    function drawCameo(ctx, c) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.globalAlpha = 0.86;

      switch (c.charId) {
        case 'gobta': {
          // Green goblin silhouette waving with his iconic hair tuft
          ctx.fillStyle = '#4ade80';
          ctx.strokeStyle = '#07131f';
          ctx.lineWidth = 2;
          // Body / tunic
          ctx.fillStyle = '#854d0e';
          ctx.beginPath();
          ctx.roundRect(-10, -24, 20, 22, 5);
          ctx.fill();
          ctx.stroke();
          // Head
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(0, -34, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Pointy goblin ears
          ctx.beginPath();
          ctx.moveTo(-10, -34); ctx.lineTo(-18, -38); ctx.lineTo(-10, -30);
          ctx.moveTo(10, -34); ctx.lineTo(18, -38); ctx.lineTo(10, -30);
          ctx.fill();
          // Waving arm
          const wave = Math.sin(c.phase * 2.4) * 6;
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(9, -20);
          ctx.lineTo(18, -32 + wave);
          ctx.stroke();
          drawCameoTag(ctx, 'Gobta', -50);
          break;
        }
        case 'ranga': {
          // Tempest Star Wolf bounding forward with golden horn
          ctx.fillStyle = '#1e3a5f';
          ctx.strokeStyle = '#07131f';
          ctx.lineWidth = 2;
          // Wolf torso
          ctx.beginPath();
          ctx.ellipse(0, -18, 24, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Wolf head + spiky mane
          ctx.beginPath();
          ctx.arc(-20, -28, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Golden horn
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(-22, -38);
          ctx.lineTo(-27, -50);
          ctx.lineTo(-16, -39);
          ctx.closePath();
          ctx.fill();
          // Glowing cyan eyes & star tail
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(-24, -29, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(22, -20);
          ctx.quadraticCurveTo(36, -34 + Math.sin(c.phase * 2) * 5, 42, -24);
          ctx.stroke();
          drawCameoTag(ctx, 'Ranga', -56);
          break;
        }
        case 'veldora': {
          // Massive Storm Dragon silhouette in deep background
          ctx.globalAlpha = 0.52;
          ctx.fillStyle = '#0ea5e9';
          const flap = Math.sin(c.phase * 1.1) * 18;
          // Wings
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.quadraticCurveTo(-55, -55 + flap, -95, -20 + flap);
          ctx.quadraticCurveTo(-45, -10, -10, 14);
          ctx.moveTo(10, 0);
          ctx.quadraticCurveTo(55, -55 + flap, 95, -20 + flap);
          ctx.quadraticCurveTo(45, -10, 10, 14);
          ctx.fill();
          // Dragon body & horns
          ctx.fillStyle = '#1d4ed8';
          ctx.beginPath();
          ctx.ellipse(0, 8, 22, 14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(-6, 4, 2.5, 0, Math.PI * 2);
          ctx.arc(6, 4, 2.5, 0, Math.PI * 2);
          ctx.fill();
          drawCameoTag(ctx, 'Veldora', -46);
          break;
        }
        case 'shuna': {
          // Pink hair + white/red shrine maiden kimono
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#07131f';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-12, 0); ctx.lineTo(-8, -28); ctx.lineTo(8, -28); ctx.lineTo(12, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#e11d48';
          ctx.fillRect(-10, -14, 20, 14);
          // Pink hair & head
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(0, -37, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(0, -35, 7, 0, Math.PI * 2);
          ctx.fill();
          drawCameoTag(ctx, 'Shuna', -54);
          break;
        }
        case 'benimaru': {
          // Crimson hair + dark samurai cloak + flame glint
          ctx.fillStyle = '#1e1b4b';
          ctx.beginPath();
          ctx.moveTo(-14, 0); ctx.lineTo(-9, -30); ctx.lineTo(9, -30); ctx.lineTo(14, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(0, -38, 11, 0, Math.PI * 2);
          ctx.fill();
          // Flame aura spark
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(14, -26 + Math.sin(c.phase * 3) * 4, 4, 0, Math.PI * 2);
          ctx.fill();
          drawCameoTag(ctx, 'Benimaru', -55);
          break;
        }
        case 'shion': {
          // Purple hair + sharp suit + greatsword
          ctx.fillStyle = '#312e81';
          ctx.fillRect(-9, -28, 18, 28);
          ctx.fillStyle = '#a855f7';
          ctx.beginPath();
          ctx.arc(0, -38, 11, 0, Math.PI * 2);
          ctx.fill();
          // Greatsword on back
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-14, -48);
          ctx.lineTo(14, -8);
          ctx.stroke();
          drawCameoTag(ctx, 'Shion', -55);
          break;
        }
        case 'gazel':
        case 'kaijin': {
          // Dwarven armored/smith silhouette
          ctx.fillStyle = c.charId === 'gazel' ? '#eab308' : '#b45309';
          ctx.beginPath();
          ctx.roundRect(-12, -28, 24, 28, 4);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(0, -36, 10, 0, Math.PI * 2);
          ctx.fill();
          drawCameoTag(ctx, c.charId === 'gazel' ? 'Kral Gazel' : 'Kaijin', -52);
          break;
        }
        case 'milim': {
          // Pink twintails flying with magenta energy trail
          ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(52, Math.sin(c.phase * 2) * 8);
          ctx.stroke();
          // Body
          ctx.fillStyle = '#1f2937';
          ctx.beginPath();
          ctx.ellipse(0, 2, 13, 7, -0.15, 0, Math.PI * 2);
          ctx.fill();
          // Pink hair + twintails
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(-10, -2, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-6, -8); ctx.lineTo(10, -16); ctx.lineTo(6, -4);
          ctx.moveTo(-4, 4); ctx.lineTo(12, 10); ctx.lineTo(6, 0);
          ctx.fill();
          drawCameoTag(ctx, 'Milim', -22);
          break;
        }
        case 'diablo': {
          // Floating dark butler with crimson aura
          ctx.fillStyle = 'rgba(225, 29, 72, 0.25)';
          ctx.beginPath();
          ctx.arc(0, -12, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(-12, 12); ctx.lineTo(-7, -24); ctx.lineTo(7, -24); ctx.lineTo(12, 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(0, -32, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(-3, -32, 1.6, 0, Math.PI * 2);
          ctx.arc(3, -32, 1.6, 0, Math.PI * 2);
          ctx.fill();
          drawCameoTag(ctx, 'Diablo', -46);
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

      // Draw background character cameos between mid and near layers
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
