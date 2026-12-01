(function (global) {
  const LS = (global.LaserSamurai = global.LaserSamurai || {});
  const STORAGE_KEY = 'laser_samurai_save_v1';

  const DEFAULT_SAVE = {
    unlockedLevel: 1,
    completed: {}, // { [levelId]: { score, rank, maxCombo, perfectBlocks } }
    soundEnabled: true,
    touchMode: 'auto', // 'auto' | 'on' | 'off'
  };

  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_SAVE));
  }

  function load() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefault();
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.min(5, Math.max(1, Number(parsed.unlockedLevel) || 1)),
        completed: parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : {},
        soundEnabled: parsed.soundEnabled !== false,
        touchMode: ['auto', 'on', 'off'].includes(parsed.touchMode) ? parsed.touchMode : 'auto',
      };
    } catch (_) {
      return cloneDefault();
    }
  }

  function save(data) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      // Ignore storage quota / privacy mode errors gracefully
    }
  }

  function recordLevelComplete(levelId, stats) {
    const data = load();
    const prev = data.completed[levelId];
    const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
    const bestScore = prev ? Math.max(prev.score || 0, stats.score) : stats.score;
    const bestRank =
      prev && (rankOrder[prev.rank] || 0) > (rankOrder[stats.rank] || 0)
        ? prev.rank
        : stats.rank;

    data.completed[levelId] = {
      score: bestScore,
      rank: bestRank,
      maxCombo: Math.max(prev?.maxCombo || 0, stats.maxCombo || 0),
      perfectBlocks: Math.max(prev?.perfectBlocks || 0, stats.perfectBlocks || 0),
    };

    if (levelId >= data.unlockedLevel && levelId < 5) {
      data.unlockedLevel = levelId + 1;
    }

    save(data);
    return data;
  }

  function getTotalScore(data) {
    const d = data || load();
    return Object.values(d.completed).reduce((sum, item) => sum + (item.score || 0), 0);
  }

  function reset() {
    const fresh = cloneDefault();
    save(fresh);
    return fresh;
  }

  LS.Storage = {
    load,
    save,
    recordLevelComplete,
    getTotalScore,
    reset,
  };
})(window);
