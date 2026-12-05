// ============================================================================
// FLAPPY RIMURU — RIMURU & GREAT SAGE (RAPHAEL) DIALOGUE TOAST SYSTEM
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});

  const LINES = {
    start: [
      { speaker: 'rimuru', text: 'Kötü bir slime değilim! Hadi çıkalım!' },
      { speaker: 'sage', text: 'Bildirim: Uçuş rotası hesaplandı. İyi şanslar.' }
    ],
    biomes: {
      'jura-forest': { speaker: 'sage', text: 'Rapor: Mağaradan çıkıldı. Jura Büyük Ormanı tespit edildi.' },
      'tempest-city': { speaker: 'rimuru', text: 'Tempest Şehri ne kadar da büyümüş!' },
      'dwargon': { speaker: 'sage', text: 'Rapor: Dwargon Krallığı hava sahasına girildi.' },
      'walpurgis': { speaker: 'rimuru', text: 'Walpurgis mi?! Milim, sakın beni vurma!' }
    },
    nearMiss: [
      { speaker: 'rimuru', text: 'Vay canına, kıl payı kurtuldum!' },
      { speaker: 'sage', text: 'Rapor: Milimetrik kaçış başarılı. +1 bonus.' },
      { speaker: 'rimuru', text: 'Esnek slime olmak böyle bir şey işte!' }
    ],
    shieldPickup: {
      speaker: 'sage',
      text: 'Bildirim: Magicule Kalkanı etkinleştirildi.'
    },
    shieldBreak: {
      speaker: 'sage',
      text: 'Rapor: Darbe Magicule Kalkanı ile emildi!'
    },
    newRecord: {
      speaker: 'sage',
      text: 'Bildirim: Yeni kişisel rekor kaydedildi!'
    },
    gameOver: [
      { speaker: 'rimuru', text: 'Ah! Kötü bir slime değilim dedim ama...' },
      { speaker: 'rimuru', text: 'Bir dahakine kesin daha uzağa uçacağım!' },
      { speaker: 'sage', text: 'Rapor: Uçuş sonlandı. Yeniden deneme önerilir.' }
    ]
  };

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  FR.createDialogue = function createDialogue(audio) {
    let active = null; // { speaker, text, timer, maxTimer }

    function reset() {
      active = null;
    }

    function show(speaker, text, duration) {
      active = {
        speaker: speaker || 'rimuru',
        text,
        timer: duration || 2.8,
        maxTimer: duration || 2.8
      };
      if (audio && typeof audio.playVoiceChime === 'function') {
        audio.playVoiceChime(active.speaker);
      }
    }

    function trigger(eventKey, extra) {
      if (eventKey === 'start') {
        const line = pick(LINES.start);
        show(line.speaker, line.text, 2.5);
        return;
      }
      if (eventKey === 'biome' && extra && LINES.biomes[extra]) {
        const line = LINES.biomes[extra];
        show(line.speaker, line.text, 3.2);
        return;
      }
      if (eventKey === 'nearMiss') {
        const line = pick(LINES.nearMiss);
        show(line.speaker, line.text, 2.1);
        return;
      }
      if (eventKey === 'shieldPickup') {
        show(LINES.shieldPickup.speaker, LINES.shieldPickup.text, 2.4);
        return;
      }
      if (eventKey === 'shieldBreak') {
        show(LINES.shieldBreak.speaker, LINES.shieldBreak.text, 2.5);
        return;
      }
      if (eventKey === 'newRecord') {
        show(LINES.newRecord.speaker, LINES.newRecord.text, 2.8);
        return;
      }
      if (eventKey === 'gameOver') {
        const line = pick(LINES.gameOver);
        show(line.speaker, line.text, 2.6);
      }
    }

    function update(dt) {
      if (!active) return;
      active.timer -= dt;
      if (active.timer <= 0) {
        active = null;
      }
    }

    function draw(ctx, logicalWidth, logicalHeight) {
      if (!active) return;
      const elapsed = active.maxTimer - active.timer;
      const fadeIn = Math.min(1, elapsed / 0.22);
      const fadeOut = Math.min(1, active.timer / 0.35);
      const alpha = Math.min(fadeIn, fadeOut);
      const slideY = (1 - fadeIn) * 12;

      const isSage = active.speaker === 'sage';
      const badgeLabel = isSage ? '◆ GREAT SAGE' : '💧 RIMURU';
      const accent = isSage ? '#67e8f9' : '#58b9ff';

      ctx.save();
      ctx.globalAlpha = alpha;

      const padX = 14;
      const maxBoxW = Math.min(logicalWidth - 28, 390);
      ctx.font = '700 12.5px Inter, sans-serif';
      const textW = ctx.measureText(active.text).width;
      const boxW = Math.min(maxBoxW, Math.max(210, textW + padX * 2 + 12));
      const boxH = 52;
      const x = 14;
      const y = logicalHeight - FR.PHYSICS.GROUND_HEIGHT - boxH - 12 + slideY;

      // Neo-Brutalist hard shadow
      ctx.fillStyle = '#070b10';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, boxW, boxH, 10);
      ctx.fill();

      // Box background
      ctx.fillStyle = 'rgba(20, 19, 29, 0.92)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 10);
      ctx.fill();
      ctx.stroke();

      // Speaker tag
      ctx.font = '800 10px "Space Grotesk", Inter, sans-serif';
      ctx.fillStyle = accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(badgeLabel, x + padX, y + 9);

      // Dialogue text
      ctx.font = '600 12.5px Inter, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(active.text, x + padX, y + 26, boxW - padX * 2);

      ctx.restore();
    }

    return {
      reset,
      show,
      trigger,
      update,
      draw
    };
  };
})();
