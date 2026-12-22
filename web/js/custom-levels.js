/* ==========================================================================
   DART — Custom Handcrafted Levels Registry
   Add optional custom levels here keyed by "<stageId>:<levelNumber>".
   Every custom level is still verified solvable before play.
   See docs/ADDING_LEVELS.md for a step-by-step guide.
   ========================================================================== */
(function (global) {
  'use strict';

  /**
   * Example entry format:
   * 'beginner:1': {
   *   grid: 10,
   *   arrows: [
   *     { dir: [1, 0], cells: [[0, 0], [1, 0], [2, 0]] },
   *     ...
   *   ]
   * }
   */
  global.DartCustomLevels = {};
})(typeof window !== 'undefined' ? window : globalThis);
