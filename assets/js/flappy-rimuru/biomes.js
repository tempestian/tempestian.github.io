// ============================================================================
// FLAPPY RIMURU — 5 TENSURA BIOMES & SMOOTH PALETTE INTERPOLATION
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  FR.BIOMES = [
    {
      id: 'veldora-cave',
      name: 'Veldora Mağarası',
      shortName: 'Veldora Mağarası',
      minScore: 0,
      dotColor: '#38bdf8',
      skyTop: '#0b0e24',
      skyBottom: '#1c234d',
      farColor: '#14193a',
      midColor: '#1a224b',
      nearColor: '#111736',
      groundTop: '#28407a',
      groundBody: '#162044',
      pillarMain: '#273056',
      pillarHighlight: '#3d4c82',
      pillarShadow: '#161b33',
      capMain: '#0ea5e9',
      capHighlight: '#67e8f9',
      runeColor: '#7dd3fc',
      ambientKind: 'cave'
    },
    {
      id: 'jura-forest',
      name: 'Jura Büyük Ormanı',
      shortName: 'Jura Ormanı',
      minScore: 10,
      dotColor: '#34d399',
      skyTop: '#0d2233',
      skyBottom: '#215a63',
      farColor: '#133840',
      midColor: '#12332c',
      nearColor: '#0e2820',
      groundTop: '#2e7d4f',
      groundBody: '#1b432b',
      pillarMain: '#4a3525',
      pillarHighlight: '#6b4e38',
      pillarShadow: '#2f2016',
      capMain: '#2e7d4f',
      capHighlight: '#4caf73',
      runeColor: '#58e1ff',
      ambientKind: 'forest'
    },
    {
      id: 'tempest-city',
      name: 'Tempest Şehri',
      shortName: 'Tempest Şehri',
      minScore: 25,
      dotColor: '#fb923c',
      skyTop: '#2b183d',
      skyBottom: '#c2594b',
      farColor: '#3c214a',
      midColor: '#2c1836',
      nearColor: '#1f1229',
      groundTop: '#4c7a49',
      groundBody: '#2d3b2c',
      pillarMain: '#524743',
      pillarHighlight: '#736560',
      pillarShadow: '#332c29',
      capMain: '#b45309',
      capHighlight: '#f59e0b',
      runeColor: '#fde047',
      ambientKind: 'tempest'
    },
    {
      id: 'dwargon',
      name: 'Dwargon Krallığı',
      shortName: 'Dwargon',
      minScore: 45,
      dotColor: '#f5c542',
      skyTop: '#1c1917',
      skyBottom: '#4b3b2c',
      farColor: '#2b2420',
      midColor: '#3a3029',
      nearColor: '#241e1a',
      groundTop: '#78716c',
      groundBody: '#44403c',
      pillarMain: '#475569',
      pillarHighlight: '#64748b',
      pillarShadow: '#1e293b',
      capMain: '#a16207',
      capHighlight: '#eab308',
      runeColor: '#fbbf24',
      ambientKind: 'dwargon'
    },
    {
      id: 'walpurgis',
      name: 'Walpurgis Gökyüzü',
      shortName: 'Walpurgis',
      minScore: 70,
      dotColor: '#f43f5e',
      skyTop: '#16061d',
      skyBottom: '#5e1130',
      farColor: '#2b0b29',
      midColor: '#20071f',
      nearColor: '#140414',
      groundTop: '#881337',
      groundBody: '#3b071a',
      pillarMain: '#2d142c',
      pillarHighlight: '#511845',
      pillarShadow: '#180917',
      capMain: '#be123c',
      capHighlight: '#fb7185',
      runeColor: '#fda4af',
      ambientKind: 'walpurgis'
    }
  ];

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16)
    ];
  }

  function lerpColor(hexA, hexB, t) {
    if (t <= 0) return hexA;
    if (t >= 1) return hexB;
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(a[0] + (b[0] - a[0]) * t);
    const g = Math.round(a[1] + (b[1] - a[1]) * t);
    const bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  const COLOR_KEYS = [
    'skyTop', 'skyBottom', 'farColor', 'midColor', 'nearColor',
    'groundTop', 'groundBody', 'pillarMain', 'pillarHighlight',
    'pillarShadow', 'capMain', 'capHighlight', 'runeColor'
  ];

  FR.getBiomeForScore = function getBiomeForScore(score) {
    const s = Math.max(0, Number(score) || 0);
    let active = FR.BIOMES[0];
    for (let i = 0; i < FR.BIOMES.length; i++) {
      if (s >= FR.BIOMES[i].minScore) active = FR.BIOMES[i];
    }
    return active;
  };

  FR.createBiomeController = function createBiomeController() {
    let currentIndex = 0;
    let fromBiome = FR.BIOMES[0];
    let toBiome = FR.BIOMES[0];
    let blend = 1;
    let bannerTimer = 0;
    let bannerText = '';
    const blendedPalette = Object.assign({}, FR.BIOMES[0]);

    function reset() {
      currentIndex = 0;
      fromBiome = FR.BIOMES[0];
      toBiome = FR.BIOMES[0];
      blend = 1;
      bannerTimer = 0;
      bannerText = '';
      Object.assign(blendedPalette, FR.BIOMES[0]);
    }

    function update(dt, score) {
      const target = FR.getBiomeForScore(score);
      const targetIdx = FR.BIOMES.indexOf(target);
      let changed = false;

      if (targetIdx !== currentIndex) {
        fromBiome = Object.assign({}, toBiome);
        toBiome = target;
        currentIndex = targetIdx;
        blend = 0;
        bannerTimer = 2.6;
        bannerText = target.name;
        changed = true;
      }

      if (blend < 1) {
        blend = Math.min(1, blend + dt * 0.72);
        const eased = blend * blend * (3 - 2 * blend);
        for (let i = 0; i < COLOR_KEYS.length; i++) {
          const k = COLOR_KEYS[i];
          blendedPalette[k] = lerpColor(fromBiome[k], toBiome[k], eased);
        }
        blendedPalette.id = toBiome.id;
        blendedPalette.name = toBiome.name;
        blendedPalette.shortName = toBiome.shortName;
        blendedPalette.dotColor = toBiome.dotColor;
        blendedPalette.ambientKind = toBiome.ambientKind;
      }

      if (bannerTimer > 0) {
        bannerTimer = Math.max(0, bannerTimer - dt);
      }

      return { changed, biome: toBiome };
    }

    function drawBanner(ctx, logicalWidth) {
      if (bannerTimer <= 0 || !bannerText) return;
      const fadeIn = Math.min(1, (2.6 - bannerTimer) / 0.3);
      const fadeOut = Math.min(1, bannerTimer / 0.45);
      const alpha = Math.min(fadeIn, fadeOut);
      const slideY = (1 - fadeIn) * -14;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(logicalWidth * 0.5, 42 + slideY);

      const label = 'YENİ DİYAR · ' + bannerText.toUpperCase();
      ctx.font = '800 13px "Space Grotesk", Inter, sans-serif';
      const w = Math.max(190, ctx.measureText(label).width + 34);
      const h = 32;

      // Neo-brutalist shadow
      ctx.fillStyle = '#070b10';
      ctx.beginPath();
      ctx.roundRect(-w * 0.5 + 3, -h * 0.5 + 3, w, h, 999);
      ctx.fill();

      // Pill body
      ctx.fillStyle = '#14131d';
      ctx.strokeStyle = toBiome.dotColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0.5);
      ctx.restore();
    }

    return {
      reset,
      update,
      drawBanner,
      getPalette: () => blendedPalette,
      getCurrentBiome: () => toBiome
    };
  };
})();
