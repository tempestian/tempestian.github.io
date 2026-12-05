// ============================================================================
// FLAPPY RIMURU — YOUTUBE PLAYLIST OST (IFrame API) + WEB AUDIO SFX & FALLBACK
// Playlist: PLbnjjT_5BG2nxCgPfS60pW1ENWSep0C2e (Tensura OP/ED)
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});
  const MUTE_KEY = 'tp_flappy_rimuru_muted';
  const YT_PLAYLIST_ID = 'PLbnjjT_5BG2nxCgPfS60pW1ENWSep0C2e';

  // Fallback 32-step procedural OST if YouTube is offline or embed-blocked
  const FALLBACK_TRACKS = {
    'veldora-cave': {
      bpm: 102,
      leadWave: 'sine',
      arpWave: 'triangle',
      lead: [69, null, 72, null, 76, 79, 76, null, 74, null, 72, 71, 69, null, null, null],
      bass: [45, null, null, null, 45, null, null, null, 41, null, null, null, 45, null, null, null]
    },
    'jura-forest': {
      bpm: 120,
      leadWave: 'triangle',
      arpWave: 'sine',
      lead: [71, 74, 79, null, 78, 74, 76, null, 74, 71, 72, 74, 71, null, 67, null],
      bass: [43, null, null, 43, 47, null, 50, null, 45, null, null, 45, 50, null, 45, null]
    },
    'tempest-city': {
      bpm: 128,
      leadWave: 'triangle',
      arpWave: 'triangle',
      lead: [72, null, 76, 79, 84, null, 81, 79, 76, 79, 74, null, 72, null, null, null],
      bass: [48, null, 55, null, 48, null, 55, null, 43, null, 50, null, 48, null, 52, null]
    },
    'dwargon': {
      bpm: 116,
      leadWave: 'triangle',
      arpWave: 'sawtooth',
      lead: [62, null, 69, null, 67, 65, 64, 62, 65, null, 69, 72, 69, null, null, null],
      bass: [38, null, 45, null, 38, null, 45, null, 41, null, 45, null, 38, null, 45, null]
    },
    'walpurgis': {
      bpm: 136,
      leadWave: 'sawtooth',
      arpWave: 'triangle',
      lead: [76, null, 75, 76, 79, null, 76, 71, 72, null, 71, 69, 71, null, null, null],
      bass: [40, 40, null, 47, 40, 40, null, 47, 48, 48, null, 43, 47, 47, null, 42]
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
    let musicWanted = false;
    let musicDucked = false;

    // Fallback Web Audio sequencer state
    let fallbackActive = false;
    let stepIndex = 0;
    let stepTimer = null;

    // YouTube IFrame Player state
    let ytPlayer = null;
    let ytReady = false;
    let ytFailed = false;
    let ytErrorCount = 0;
    let ytApiRequested = false;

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
        masterGain.gain.value = muted ? 0 : 0.75;
        masterGain.connect(ctx.destination);

        musicGain = ctx.createGain();
        musicGain.gain.value = 0.24;
        musicGain.connect(masterGain);

        sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.52;
        sfxGain.connect(masterGain);
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    // ------------------------------------------------------------------------
    // YOUTUBE IFRAME PLAYLIST PLAYER
    // ------------------------------------------------------------------------
    function syncYtVolume() {
      if (!ytPlayer || !ytReady) return;
      try {
        if (muted) {
          ytPlayer.mute();
        } else {
          ytPlayer.unMute();
          ytPlayer.setVolume(musicDucked ? 18 : 48);
        }
      } catch (e) {}
    }

    function initYouTubePlayer() {
      const host = document.getElementById('frYtPlayer');
      if (!host || ytPlayer || ytFailed) return;
      if (!window.YT || !window.YT.Player) return;

      try {
        ytPlayer = new window.YT.Player('frYtPlayer', {
          width: '200',
          height: '200',
          playerVars: {
            listType: 'playlist',
            list: YT_PLAYLIST_ID,
            autoplay: 0,
            controls: 0,
            loop: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin
          },
          events: {
            onReady: () => {
              ytReady = true;
              try {
                ytPlayer.setLoop(true);
                ytPlayer.setShuffle(true);
              } catch (e) {}
              syncYtVolume();
              if (musicWanted && !muted) {
                stopFallbackMusic();
                try { ytPlayer.playVideo(); } catch (e) {}
              }
            },
            onStateChange: ev => {
              // 1 = PLAYING
              if (ev && ev.data === 1) {
                ytErrorCount = 0;
                stopFallbackMusic();
              }
            },
            onError: () => {
              ytErrorCount += 1;
              if (ytErrorCount <= 5 && ytPlayer && ytReady) {
                try { ytPlayer.nextVideo(); } catch (e) {}
              } else {
                // Playlist unavailable/blocked -> activate clean built-in OST fallback
                ytFailed = true;
                if (musicWanted) startFallbackMusic();
              }
            }
          }
        });
      } catch (e) {
        ytFailed = true;
      }
    }

    function loadYouTubeApi() {
      if (ytApiRequested || ytFailed) return;
      ytApiRequested = true;

      if (window.YT && window.YT.Player) {
        initYouTubePlayer();
        return;
      }

      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === 'function') prevReady();
        initYouTubePlayer();
      };

      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        ytFailed = true;
        if (musicWanted) startFallbackMusic();
      };
      document.head.appendChild(tag);
    }

    // Preload YouTube IFrame API immediately so player is ready on first click
    loadYouTubeApi();

    // ------------------------------------------------------------------------
    // FALLBACK PROCEDURAL OST (ONLY USED IF YOUTUBE IS BLOCKED / OFFLINE)
    // ------------------------------------------------------------------------
    function playFallbackNote(freq, wave, duration, vol, lpFreq) {
      if (!ctx || !musicGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lpFreq || 1800, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(musicGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function scheduleFallbackStep() {
      if (!fallbackActive) return;
      const track = FALLBACK_TRACKS[currentBiomeId] || FALLBACK_TRACKS['veldora-cave'];
      const stepSec = 60 / track.bpm / 2;
      if (ctx && ctx.state === 'running' && !muted) {
        const idx = stepIndex % track.lead.length;
        if (track.lead[idx] !== null) {
          playFallbackNote(midiToFreq(track.lead[idx]), track.leadWave, stepSec * 1.2, 0.2, 2200);
        }
        if (track.bass[idx] !== null) {
          playFallbackNote(midiToFreq(track.bass[idx]), 'triangle', stepSec * 1.6, 0.22, 560);
        }
        stepIndex = (stepIndex + 1) % track.lead.length;
      }
      stepTimer = window.setTimeout(scheduleFallbackStep, stepSec * 1000);
    }

    function startFallbackMusic() {
      ensureContext();
      if (fallbackActive) return;
      fallbackActive = true;
      stepIndex = 0;
      scheduleFallbackStep();
    }

    function stopFallbackMusic() {
      fallbackActive = false;
      if (stepTimer) {
        clearTimeout(stepTimer);
        stepTimer = null;
      }
    }

    // ------------------------------------------------------------------------
    // PUBLIC MUSIC CONTROLS
    // ------------------------------------------------------------------------
    function unlock() {
      ensureContext();
      loadYouTubeApi();
    }

    function startMusic(biomeId) {
      ensureContext();
      if (biomeId) currentBiomeId = biomeId;
      musicWanted = true;
      musicDucked = false;

      if (musicGain && ctx) {
        musicGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.08);
      }

      if (ytReady && ytPlayer && !ytFailed) {
        stopFallbackMusic();
        syncYtVolume();
        try {
          if (!muted) ytPlayer.playVideo();
        } catch (e) {
          startFallbackMusic();
        }
      } else if (ytFailed) {
        startFallbackMusic();
      }
    }

    function nextTrack() {
      ensureContext();
      if (ytReady && ytPlayer && !ytFailed) {
        try {
          ytPlayer.nextVideo();
          if (!muted) ytPlayer.playVideo();
        } catch (e) {}
      }
    }

    function setMusicDuck(ducked) {
      musicDucked = !!ducked;
      if (musicGain && ctx) {
        musicGain.gain.setTargetAtTime(musicDucked ? 0.06 : 0.24, ctx.currentTime, 0.12);
      }
      syncYtVolume();
    }

    function setPaused(paused) {
      if (paused) {
        setMusicDuck(true);
        if (ytReady && ytPlayer && !ytFailed) {
          try { ytPlayer.pauseVideo(); } catch (e) {}
        }
      } else {
        setMusicDuck(false);
        if (musicWanted && !muted && ytReady && ytPlayer && !ytFailed) {
          try { ytPlayer.playVideo(); } catch (e) {}
        }
      }
    }

    function suspend() {
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
      if (ytReady && ytPlayer && !ytFailed) {
        try { ytPlayer.pauseVideo(); } catch (e) {}
      }
    }

    function resume() {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (musicWanted && !muted && !musicDucked && ytReady && ytPlayer && !ytFailed) {
        try { ytPlayer.playVideo(); } catch (e) {}
      }
    }

    function setMuted(nextMuted) {
      muted = !!nextMuted;
      saveMuted(muted);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.75, ctx.currentTime, 0.03);
      }
      syncYtVolume();
      if (!muted && musicWanted && ytReady && ytPlayer && !ytFailed) {
        try { ytPlayer.playVideo(); } catch (e) {}
      }
      return muted;
    }

    function toggleMute() {
      ensureContext();
      return setMuted(!muted);
    }

    function setBiome(biomeId) {
      if (!biomeId || biomeId === currentBiomeId) return;
      currentBiomeId = biomeId;
      stepIndex = 0;
    }

    // ------------------------------------------------------------------------
    // SLIME & GAMEPLAY SOUND EFFECTS (WEB AUDIO API)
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
      gain.gain.exponentialRampToValueAtTime(0.28, now + 0.015);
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
        gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.055 + 0.01);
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
        gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.07 + 0.02);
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
        gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.05 + 0.02);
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
      gain.gain.exponentialRampToValueAtTime(0.38, now + 0.012);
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
          gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.06 + 0.01);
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
        gain.gain.exponentialRampToValueAtTime(0.15, now + 0.012);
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
      nextTrack,
      setPaused,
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
