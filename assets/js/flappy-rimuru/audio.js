// ============================================================================
// FLAPPY RIMURU — 100% AUTOMATIC WEB AUDIO API PROCEDURAL OST & SFX ENGINE
// Zero external audio files · Zero copyright risk · Auto-starts on first action
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});
  const MUTE_KEY = 'tp_flappy_rimuru_muted';

  // Musical motifs per biome (MIDI note numbers, null = rest)
  const BIOME_TRACKS = {
    'veldora-cave': {
      bpm: 98,
      wave: 'sine',
      bassWave: 'triangle',
      melody: [69, null, 72, 76, 79, null, 76, 72, 67, null, 71, 74, 76, null, 72, null],
      bass:   [45, null, null, null, 45, null, null, null, 43, null, null, null, 48, null, null, null]
    },
    'jura-forest': {
      bpm: 116,
      wave: 'triangle',
      bassWave: 'sine',
      melody: [67, 71, 74, 79, 76, 74, 71, null, 69, 72, 76, 74, 71, null, 67, null],
      bass:   [43, null, 50, null, 48, null, 55, null, 45, null, 52, null, 50, null, 43, null]
    },
    'tempest-city': {
      bpm: 126,
      wave: 'triangle',
      bassWave: 'triangle',
      melody: [72, 76, 79, 84, 81, 79, 76, 74, 72, 74, 76, 79, 81, null, 79, null],
      bass:   [48, null, 55, null, 53, null, 57, null, 50, null, 55, null, 48, null, 55, null]
    },
    'dwargon': {
      bpm: 118,
      wave: 'sawtooth',
      bassWave: 'triangle',
      melody: [62, null, 69, 67, 65, 62, 64, null, 65, 67, 69, 72, 69, null, 62, null],
      bass:   [38, null, 45, null, 41, null, 45, null, 43, null, 45, null, 38, null, 45, null]
    },
    'walpurgis': {
      bpm: 136,
      wave: 'sawtooth',
      bassWave: 'sawtooth',
      melody: [64, 67, 71, 76, 75, 71, 67, 71, 64, 69, 72, 76, 79, 76, 75, null],
      bass:   [40, 40, null, 47, 40, 40, null, 47, 45, 45, null, 52, 47, 47, null, 46]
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

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();

        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.72;
        masterGain.connect(ctx.destination);

        musicGain = ctx.createGain();
        musicGain.gain.value = 0.24;
        musicGain.connect(masterGain);

        sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.55;
        sfxGain.connect(masterGain);
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function unlock() {
      ensureContext();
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
    // PROCEDURAL BIOME OST STEP SEQUENCER
    // ------------------------------------------------------------------------
    function playSynthNote(freq, wave, duration, vol, destination, lowpassFreq) {
      if (!ctx || !destination) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      if (lowpassFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(lowpassFreq, now);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function scheduleNextStep() {
      if (!isPlayingMusic) return;
      const track = BIOME_TRACKS[currentBiomeId] || BIOME_TRACKS['veldora-cave'];
      const stepMs = (60 / track.bpm / 2) * 1000; // 8th-note steps

      if (ctx && ctx.state === 'running' && !muted) {
        const idx = stepIndex % track.melody.length;
        const mNote = track.melody[idx];
        const bNote = track.bass[idx];

        if (mNote !== null) {
          const lp = track.wave === 'sawtooth' ? 1450 : 2800;
          playSynthNote(midiToFreq(mNote), track.wave, (stepMs / 1000) * 0.92, 0.22, musicGain, lp);
        }
        if (bNote !== null) {
          playSynthNote(midiToFreq(bNote), track.bassWave, (stepMs / 1000) * 1.6, 0.28, musicGain, 680);
        }
        stepIndex = (stepIndex + 1) % track.melody.length;
      }

      stepTimer = window.setTimeout(scheduleNextStep, stepMs);
    }

    function startMusic(biomeId) {
      ensureContext();
      if (biomeId) currentBiomeId = biomeId;
      if (musicGain && ctx) {
        musicGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.08);
      }
      if (isPlayingMusic) return;
      isPlayingMusic = true;
      stepIndex = 0;
      scheduleNextStep();
    }

    function setMusicDuck(ducked) {
      if (!musicGain || !ctx) return;
      musicGain.gain.setTargetAtTime(ducked ? 0.07 : 0.24, ctx.currentTime, 0.12);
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
    // SLIME & GAMEPLAY SOUND EFFECTS (SYNTHESIZED)
    // ------------------------------------------------------------------------
    function playFlap() {
      const c = ensureContext();
      if (!c || muted) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.075);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.13);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.32, now + 0.015);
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
        gain.gain.exponentialRampToValueAtTime(0.24, now + i * 0.055 + 0.01);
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
        gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.045 + 0.01);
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
        gain.gain.exponentialRampToValueAtTime(0.26, now + i * 0.05 + 0.02);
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
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.26, now + 0.012);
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
      gain.gain.exponentialRampToValueAtTime(0.42, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // JRPG-style voice chimes for Great Sage (crystalline) & Rimuru (bouncy)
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
          gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.06 + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(now + i * 0.06);
          osc.stop(now + i * 0.06 + 0.24);
        });
      } else {
        // Rimuru cheerful slime pop-chime
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.07);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.18, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now);
        osc.stop(now + 0.14);
      }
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
