/* ==========================================================================
   DART — Unified Offline Save System
   Uses native macOS file storage (~Library/Application Support/Dart/save.json)
   when running inside Dart.app, and browser localStorage in the HTML5 edition.
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'dart_game_save_v1';

  function createDefaultSave() {
    const stages = {};
    const stageList = (global.DartConfig && global.DartConfig.STAGES) || [];
    for (let i = 0; i < stageList.length; i++) {
      stages[stageList[i].id] = {
        highestUnlocked: 1,
        wins: 0,
        levels: {} // { "1": { completed: true, bestMoves: 24, perfect: true } }
      };
    }
    return {
      version: 1,
      theme: 'light',
      soundOn: true,
      lastStageId: 'beginner',
      lifetime: {
        arrowsCleared: 0,
        levelsCompleted: 0,
        perfectClears: 0
      },
      stages
    };
  }

  function mergeWithDefaults(raw) {
    const def = createDefaultSave();
    if (!raw || typeof raw !== 'object') return def;

    def.theme = raw.theme === 'dark' ? 'dark' : 'light';
    def.soundOn = raw.soundOn !== false;
    if (typeof raw.lastStageId === 'string' && def.stages[raw.lastStageId]) {
      def.lastStageId = raw.lastStageId;
    }

    if (raw.lifetime && typeof raw.lifetime === 'object') {
      def.lifetime.arrowsCleared = Number(raw.lifetime.arrowsCleared) || 0;
      def.lifetime.levelsCompleted = Number(raw.lifetime.levelsCompleted) || 0;
      def.lifetime.perfectClears = Number(raw.lifetime.perfectClears) || 0;
    }

    if (raw.stages && typeof raw.stages === 'object') {
      Object.keys(def.stages).forEach(function (id) {
        const src = raw.stages[id];
        if (!src || typeof src !== 'object') return;
        def.stages[id].highestUnlocked = Math.max(1, Number(src.highestUnlocked) || 1);
        def.stages[id].wins = Math.max(0, Number(src.wins) || 0);
        if (src.levels && typeof src.levels === 'object') {
          def.stages[id].levels = src.levels;
        }
      });
    }
    return def;
  }

  function loadSave() {
    // 1. Prefer native macOS injected save JSON when inside Dart.app
    try {
      if (typeof global.__DART_NATIVE_SAVE__ === 'string' && global.__DART_NATIVE_SAVE__.length > 0) {
        return mergeWithDefaults(JSON.parse(global.__DART_NATIVE_SAVE__));
      }
    } catch (_) {}

    // 2. Fallback / HTML5 browser localStorage
    try {
      const str = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (str) return mergeWithDefaults(JSON.parse(str));
    } catch (_) {}

    return createDefaultSave();
  }

  function persistSave(data) {
    const json = JSON.stringify(data);
    try {
      if (global.localStorage) global.localStorage.setItem(STORAGE_KEY, json);
    } catch (_) {}

    try {
      if (global.webkit && global.webkit.messageHandlers && global.webkit.messageHandlers.dartStorage) {
        global.webkit.messageHandlers.dartStorage.postMessage(json);
      }
    } catch (_) {}
  }

  function resetSave() {
    const fresh = createDefaultSave();
    persistSave(fresh);
    return fresh;
  }

  global.DartStorage = {
    createDefaultSave,
    loadSave,
    persistSave,
    resetSave
  };
})(typeof window !== 'undefined' ? window : globalThis);
