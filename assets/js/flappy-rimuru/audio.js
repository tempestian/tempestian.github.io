// ============================================================================
// FLAPPY RIMURU — RICH 32-STEP MULTI-VOICE ANIME FANTASY OST & SFX ENGINE
// Zero external files · Zero copyright risk · Auto-starts on first action
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});
  const MUTE_KEY = 'tp_flappy_rimuru_muted';

  // 32-step (2-bar) anime fantasy arrangements per biome
  // Lead + Harmony Arpeggio + Warm Bass + optional light rhythmic pulse
  const BIOME_TRACKS = {
    'veldora-cave': {
      bpm: 102,
      leadWave: 'sine',
      arpWave: 'triangle',
      pulse: false,
      // Ethereal A-minor / Dorian crystal cavern melody
      lead: [
        69, null, 72, null, 76, 79, 76, null,
        74, null, 72, 71, 69, null, null, null,
        67, null, 71, null, 74, 76, 74, null,
        72, null, 71, 67, 69, null, null, null
      ],
      arp: [
        57, 60, 64, 60, 57, 60, 64, 60,
        53, 57, 60, 57, 53, 57, 60, 57,
        55, 59, 62, 59, 55, 59, 62, 59,
        52, 55, 59, 55, 57, 60, 64, 60
      ],
      bass: [
        45, null, null, null, 45, null, null, null,
        41, null, null, null, 41, null, null, null,
        43, null, null, null, 43, null, null, null,
        40, null, null, null, 45, null, null, null
      ]
    },
    'jura-forest': {
      bpm: 120,
      leadWave: 'triangle',
      arpWave: 'sine',
      pulse: true,
      // Uplifting G-major anime adventure theme (IV-V-iii-vi feel)
      lead: [
        71, 74, 79, null, 78, 74, 76, null,
        74, 71, 72, 74, 71, null, 67, null,
        72, 74, 76, null, 79, 78, 74, null,
        76, 74, 72, 71, 74, null, null, null
      ],
      arp: [
        55, 59, 62, 67, 55, 59, 62, 67,
        57, 60, 64, 69, 50, 54, 57, 62,
        48, 52, 55, 60, 50, 54, 57, 62,
        52, 55, 59, 64, 50, 54, 57, 62
      ],
      bass: [
        43, null, null, 43, 47, null, 50, null,
        45, null, null, 45, 50, null, 45, null,
        48, null, null, 48, 50, null, 50, null,
        40, null, 43, null, 50, null, null, null
      ]
    },
    'tempest-city': {
      bpm: 128,
      leadWave: 'triangle',
      arpWave: 'triangle',
      pulse: true,
      // Cheerful C-major JRPG town celebration theme
      lead: [
        72, null, 76, 79, 84, null, 81, 79,
        76, 79, 74, null, 72, null, null, null,
        77, null, 76, 74, 72, 74, 76, 79,
        81, null, 79, 76, 79, null, null, null
      ],
      arp: [
        60, 64, 67, 64, 60, 64, 67, 64,
        55, 59, 62, 59, 60, 64, 67, 64,
        53, 57, 60, 57, 55, 59, 62, 59,
        57, 60, 64, 60, 55, 59, 62, 67
      ],
      bass: [
        48, null, 55, null, 48, null, 55, null,
        43, null, 50, null, 48, null, 52, null,
        41, null, 48, null, 43, null, 50, null,
        45, null, 52, null, 43, null, 50, null
      ]
    },
    'dwargon': {
      bpm: 116,
      leadWave: 'triangle',
      arpWave: 'sawtooth',
      pulse: true,
      // Noble D-minor / Dorian dwarven citadel march
      lead: [
        62, null, 69, null, 67, 65, 64, 62,
        65, null, 69, 72, 69, null, null, null,
        70, null, 69, 67, 65, 67, 69, null,
        64, null, 67, 65, 62, null, null, null
      ],
      arp: [
        50, 57, 62, 57, 50, 57, 62, 57,
        53, 57, 60, 57, 50, 57, 62, 57,
        46, 53, 58, 53, 48, 55, 60, 55,
        52, 57, 61, 57, 50, 57, 62, 57
      ],
      bass: [
        38, null, 45, null, 38, null, 45, null,
        41, null, 45, null, 38, null, 45, null,
        46, null, 41, null, 48, null, 43, null,
        45, null, 45, null, 38, null, 45, null
      ]
    },
    'walpurgis': {
      bpm: 136,
      leadWave: 'sawtooth',
      arpWave: 'triangle',
      pulse: true,
      // Dramatic E-harmonic-minor Walpurgis anime boss theme
      lead: [
        76, null, 75, 76, 79, null, 76, 71,
        72, null, 71, 69, 71, null, null, null,
        76, 79, 83, null, 81, 79, 76, 75,
        76, null, 71, 75, 76, null, null, null
      ],
      arp: [
        52, 55, 59, 64, 52, 55, 59, 64,
        48, 52, 55, 60, 47, 51, 54, 59,
        52, 55, 59, 64, 57, 60, 64, 69,
        47, 51, 54, 59, 52, 55, 59, 64
      ],
      bass: [
        40, 40, null, 47, 40, 40, null, 47,
        48, 48, null, 43, 47, 47, null, 42,
        40, 40, null, 47, 45, 45, null, 52,
        47, 47, null, 47, 40, null, 47, null
      ]
    }
  };

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  FR.createAudio = function createAudio() {
    let ctx = null;
    let masterGain = null;
    let musicGain = null;
    let sfxGain = null;
    let noiseBuffer = null;

    let muted = loadMuted();
    let currentBiomeId = 'veldora-cave';
    let isPlayingMusic = false;
    let stepIndex = 0;
    let stepTimer = null;

    function loadMuted() {
      try {
        return localStorage.getItem(MUTE_KEY) === '1';
      } catch (e) {
        return false;
      }
    }

    function saveMuted(val) {
      try {
        localStorage.setItem(MUTE_KEY, val ? '1' : '0');
      } catch (e) {}
    }

    function createNoiseBuffer(audioCtx) {
      const length = Math.floor(audioCtx.sampleRate * 0.04);
      const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }
      return buffer;
    }

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();

        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.72;
        masterGain.connect(ctx.destination);

        musicGain = ctx.createGain();
        musicGain.gain.value = 0.28;
        musicGain.connect(masterGain);

        sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.52;
        sfxGain.connect(masterGain);

        noiseBuffer = createNoiseBuffer(ctx);
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function unlock() {
      ensureContext();
    }

    function suspend() {
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    }

    function resume() {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    }

    function setMuted(nextMuted) {
      muted = !!nextMuted;
      saveMuted(muted);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.03);
      }
      return muted;
    }

    function toggleMute() {
      ensureContext();
      return setMuted(!muted);
    }

    // ------------------------------------------------------------------------
    // MULTI-VOICE SYNTHESIS HELPERS
    // ------------------------------------------------------------------------
    function playLeadVoice(freq, wave, duration, vol) {
      if (!ctx || !musicGain) return;
      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(wave === 'sawtooth' ? 1650 : 2900, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.022);
      gain.gain.exponentialRampToValueAtTime(vol * 0.55, now + duration * 0.5);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      // Slight dual-oscillator detune for rich chorus warmth
      [-4, 4].forEach(cents => {
        const osc = ctx.createOscillator();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(cents, now);
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + duration + 0.03);
      });

      filter.connect(gain);
      gain.connect(musicGain);
    }

    function playSoftVoice(freq, wave, duration, vol, lpFreq) {
      if (!ctx || !musicGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lpFreq || 1400, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(musicGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function playLightHiHat(accent) {
      if (!ctx || !musicGain || !noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6500, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(accent ? 0.055 : 0.028, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(musicGain);
      src.start(now);
    }

    function scheduleNextStep() {
      if (!isPlayingMusic) return;
      const track = BIOME_TRACKS[currentBiomeId] || BIOME_TRACKS['veldora-cave'];
      const stepSec = 60 / track.bpm / 2;
      const stepMs = stepSec * 1000;

      if (ctx && ctx.state === 'running' && !muted) {
        const idx = stepIndex % track.lead.length;
        const lNote = track.lead[idx];
        const aNote = track.arp[idx];
        const bNote = track.bass[idx];

        if (lNote !== null) {
          playLeadVoice(midiToFreq(lNote), track.leadWave, stepSec * 1.45, 0.19);
        }
        if (aNote !== null) {
          playSoftVoice(midiToFreq(aNote), track.arpWave, stepSec * 0.9, 0.095, 1300);
        }
        if (bNote !== null) {
          playSoftVoice(midiToFreq(bNote), 'triangle', stepSec * 1.75, 0.22, 520);
        }
        if (track.pulse && idx % 2 === 1) {
          playLightHiHat(idx % 4 === 3);
        }

        stepIndex = (stepIndex + 1) % track.lead.length;
      }

      stepTimer = window.setTimeout(scheduleNextStep, stepMs);
    }

    function startMusic(biomeId) {
      ensureContext();
      if (biomeId) currentBiomeId = biomeId;
      if (musicGain && ctx) {
        musicGain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.08);
      }
      if (isPlayingMusic) return;
      isPlayingMusic = true;
      stepIndex = 0;
      scheduleNextStep();
    }

    function setMusicDuck(ducked) {
      if (!musicGain || !ctx) return;
      musicGain.gain.setTargetAtTime(ducked ? 0.06 : 0.28, ctx.currentTime, 0.12);
    }

    function stopMusic() {
      isPlayingMusic = false;
      if (stepTimer) {
        clearTimeout(stepTimer);
        stepTimer = null;
      }
    }

    function setBiome(biomeId) {
      if (!biomeId || biomeId === currentBiomeId) return;
      currentBiomeId = biomeId;
      stepIndex = 0;
    }

    // ------------------------------------------------------------------------
    // SLIME & GAMEPLAY SOUND EFFECTS
    // ------------------------------------------------------------------------
    function playFlap() {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.075);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.13);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.3, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    function playScore() {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      [784, 1046.5].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.001, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.055 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.16);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.18);
      });
    }

    function playNearMiss() {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      [880, 1174.6, 1568].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.045);
        gain.gain.setValueAtTime(0.001, now + i * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.045 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.18);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now + i * 0.045);
        osc.stop(now + i * 0.045 + 0.2);
      });
    }

    function playBiomeChange() {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gain.gain.setValueAtTime(0.001, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.07 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.34);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.36);
      });
    }

    function playShieldPickup() {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      [587.3, 880, 1174.6].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        gain.gain.setValueAtTime(0.001, now + i * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.24, now + i * 0.05 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.28);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now + i * 0.05);
        osc.stop(now + i * 0.05 + 0.3);
      });
    }

    function playShieldBreak() {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.24, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    function playCrash() {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.26);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.4, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    function playVoiceChime(speaker) {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      if (speaker === 'sage') {
        [1046.5, 1318.5].forEach((freq, i) => {
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.06);
          gain.gain.setValueAtTime(0.001, now + i * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.15, now + i * 0.06 + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(now + i * 0.06);
          osc.stop(now + i * 0.06 + 0.24);
        });
      } else {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.07);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.16, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now);
        osc.stop(now + 0.14);
      }
    }

    return {
      unlock,
      suspend,
      resume,
      isMuted: () => muted,
      setMuted,
      toggleMute,
      startMusic,
      stopMusic,
      setMusicDuck,
      setBiome,
      playFlap,
      playScore,
      playNearMiss,
      playBiomeChange,
      playShieldPickup,
      playShieldBreak,
      playCrash,
      playVoiceChime
    };
  };
})();
