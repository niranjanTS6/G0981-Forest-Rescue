(function (FR) {
  'use strict';

  const STORAGE_KEY = 'g0981_forest_rescue_save_v1';

  const DEFAULT_DATA = {
    unlockedLevel: 1,
    completedLevels: [],
    highScores: {},
    bestTimes: {},
    ratings: {},
    soundEnabled: true
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_DATA);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_DATA),
        ...parsed,
        highScores: { ...(parsed.highScores || {}) },
        bestTimes: { ...(parsed.bestTimes || {}) },
        ratings: { ...(parsed.ratings || {}) },
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : []
      };
    } catch (err) {
      return structuredClone(DEFAULT_DATA);
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      // Ignore storage quota errors cleanly
    }
  }

  function recordLevelWin(levelId, score, timeRemaining, rating) {
    const data = load();
    if (!data.completedLevels.includes(levelId)) {
      data.completedLevels.push(levelId);
    }
    if (levelId >= data.unlockedLevel && levelId < 5) {
      data.unlockedLevel = levelId + 1;
    }
    if ((data.highScores[levelId] || 0) < score) {
      data.highScores[levelId] = score;
      data.ratings[levelId] = rating;
    }
    if (timeRemaining > 0) {
      const prevBest = data.bestTimes[levelId] || 0;
      if (timeRemaining > prevBest) {
        data.bestTimes[levelId] = Math.round(timeRemaining);
      }
    }
    save(data);
    return data;
  }

  function setSoundEnabled(enabled) {
    const data = load();
    data.soundEnabled = Boolean(enabled);
    save(data);
  }

  function getTotalHighScore() {
    const data = load();
    return Object.values(data.highScores).reduce((sum, val) => sum + (Number(val) || 0), 0);
  }

  FR.Storage = {
    load,
    save,
    recordLevelWin,
    setSoundEnabled,
    getTotalHighScore
  };
})(window.FR = window.FR || {});
