// ============================================================================
// FLAPPY RIMURU — MINIMAL LOCAL STORAGE (LAST SCORE & BEST SCORE ONLY)
// ============================================================================
(() => {
  'use strict';

  const FR = (window.FlappyRimuru = window.FlappyRimuru || {});
  const LAST_SCORE_KEY = 'tp_flappy_rimuru_last';

  FR.createStorage = function createStorage() {
    let bestScore = loadInt(FR.STORAGE.BEST_SCORE);
    let lastScore = loadInt(LAST_SCORE_KEY);

    function loadInt(key) {
      try {
        const v = parseInt(localStorage.getItem(key), 10);
        return Number.isFinite(v) && v >= 0 ? v : 0;
      } catch (e) {
        return 0;
      }
    }

    function save() {
      try {
        localStorage.setItem(FR.STORAGE.BEST_SCORE, String(bestScore));
        localStorage.setItem(LAST_SCORE_KEY, String(lastScore));
      } catch (e) {}
    }

    function recordRun(scoreVal) {
      const s = Math.max(0, Number(scoreVal) || 0);
      lastScore = s;
      const isNewRecord = s > bestScore;
      if (isNewRecord) {
        bestScore = s;
      }
      save();
      return { isNewRecord, lastScore, bestScore };
    }

    return {
      getBestScore: () => bestScore,
      getLastScore: () => lastScore,
      recordRun
    };
  };
})();
