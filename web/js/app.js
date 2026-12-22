/* ==========================================================================
   DART — Main Game Controller, UI, Progression & Native macOS Menu Bridge
   ========================================================================== */
(function (global) {
  'use strict';

  const Config = global.DartConfig;
  const Generator = global.DartGenerator;
  const Audio = global.DartAudio;
  const Storage = global.DartStorage;
  const RendererFactory = global.DartRenderer;

  let saveData = Storage.loadSave();
  Audio.setEnabled(saveData.soundOn);

  const state = {
    view: 'menu', // 'menu' | 'game'
    theme: saveData.theme,
    soundOn: saveData.soundOn,
    sessionCleared: 0,
    stageIndex: 0,
    currentLevelNum: 1,
    grid: 10,
    arrows: [],
    occMap: null,
    history: [],
    moves: 0,
    hearts: 5,
    maxHearts: 5,
    hintsLeft: Config.HINTS_PER_LEVEL,
    hintedId: null,
    hintUntil: 0,
    hoveredId: null,
    status: 'playing', // 'playing' | 'won' | 'failed'
    pendingPromotionStageIdx: null,
    gameOverTimer: null,
    levelModalStageIdx: 0,
    resetConfirmPending: false
  };

  const canvas = document.getElementById('game-canvas');
  const renderer = RendererFactory.createRenderer(canvas, {
    onBlockedImpact: handleBlockedImpact,
    onArrowExited: checkWinCondition
  });

  function currentStage() {
    return Config.STAGES[state.stageIndex];
  }

  function clearGameOverTimer() {
    if (state.gameOverTimer) {
      clearTimeout(state.gameOverTimer);
      state.gameOverTimer = null;
    }
  }

  function rebuildOccMap() {
    const N = state.grid;
    const map = new Int32Array(N * N).fill(-1);
    for (let i = 0; i < state.arrows.length; i++) {
      const a = state.arrows[i];
      if (a.state === 'idle' || a.state === 'blocked') {
        for (let k = 0; k < a.cells.length; k++) {
          map[a.cells[k][1] * N + a.cells[k][0]] = a.id;
        }
      }
    }
    state.occMap = map;
  }

  function checkBlocked(arrow) {
    const N = state.grid;
    const head = arrow.cells[arrow.cells.length - 1];
    const dx = arrow.dir[0];
    const dy = arrow.dir[1];
    let step = 1;
    while (true) {
      const nc = head[0] + dx * step;
      const nr = head[1] + dy * step;
      if (nc < 0 || nc >= N || nr < 0 || nr >= N) {
        return { blocked: false, stepsToExit: step };
      }
      const occId = state.occMap[nr * N + nc];
      if (occId !== -1 && occId !== arrow.id) {
        return { blocked: true, stepsToBlocker: step, hitCell: [nc, nr] };
      }
      step++;
    }
  }

  // =========================================================================
  // GAME LIFECYCLE
  // =========================================================================
  function startLevel(stageIdx, levelNum) {
    clearGameOverTimer();
    closeAllModals();

    state.stageIndex = Math.max(0, Math.min(Config.STAGES.length - 1, stageIdx));
    const st = currentStage();
    state.currentLevelNum = Math.max(1, levelNum);

    saveData.lastStageId = st.id;
    Storage.persistSave(saveData);

    const lvl = Generator.generateVerifiedLevel(st, state.currentLevelNum);
    state.grid = lvl.grid;
    state.arrows = lvl.arrows.map(function (a, i) {
      return {
        id: i,
        ci: a.ci,
        dir: a.dir,
        cells: a.cells,
        state: 'idle',
        animStart: 0,
        exitDist: 0,
        blockDist: 0,
        outDur: 140,
        backDur: 220,
        impacted: false,
        bumpPos: null
      };
    });
    rebuildOccMap();

    state.history = [];
    state.moves = 0;
    state.hearts = st.hearts;
    state.maxHearts = st.hearts;
    state.hintsLeft = Config.HINTS_PER_LEVEL;
    state.hintedId = null;
    state.hoveredId = null;
    state.status = 'playing';
    state.pendingPromotionStageIdx = null;

    setZoom(1);
    document.getElementById('overlay-complete').classList.add('hidden');
    document.getElementById('overlay-failed').classList.add('hidden');

    showView('game');
    requestAnimationFrame(function () {
      renderer.resize();
      updateGameHUD(false);
    });
  }

  function restartCurrentLevel() {
    if (state.view !== 'game') return;
    clearGameOverTimer();
    for (let i = 0; i < state.arrows.length; i++) {
      const a = state.arrows[i];
      a.state = 'idle';
      a.animStart = 0;
      a.impacted = false;
      a.bumpPos = null;
    }
    rebuildOccMap();
    state.history = [];
    state.moves = 0;
    state.hearts = state.maxHearts;
    state.hintsLeft = Config.HINTS_PER_LEVEL;
    state.hintedId = null;
    state.hoveredId = null;
    state.status = 'playing';
    state.pendingPromotionStageIdx = null;
    renderer.markDirty();
    document.getElementById('overlay-complete').classList.add('hidden');
    document.getElementById('overlay-failed').classList.add('hidden');
    updateGameHUD(false);
  }

  function undoLastMove() {
    if (state.view !== 'game' || state.status !== 'playing') return;
    const lastId = state.history.pop();
    if (lastId === undefined) return;
    const arrow = state.arrows[lastId];
    if (!arrow) return;

    arrow.state = 'idle';
    for (let k = 0; k < arrow.cells.length; k++) {
      state.occMap[arrow.cells[k][1] * state.grid + arrow.cells[k][0]] = arrow.id;
    }
    state.sessionCleared = Math.max(0, state.sessionCleared - 1);
    saveData.lifetime.arrowsCleared = Math.max(0, saveData.lifetime.arrowsCleared - 1);
    Storage.persistSave(saveData);

    renderer.markDirty();
    Audio.play('undo');
    updateGameHUD(false);
  }

  function useHint() {
    if (state.view !== 'game' || state.status !== 'playing' || state.hintsLeft <= 0) return;
    for (let i = 0; i < state.arrows.length; i++) {
      const a = state.arrows[i];
      if (a.state === 'idle' && !checkBlocked(a).blocked) {
        state.hintsLeft--;
        state.hintedId = a.id;
        state.hintUntil = performance.now() + 2800;
        renderer.markDirty();
        Audio.play('hint');
        updateGameHUD(false);
        return;
      }
    }
  }

  function handleBlockedImpact() {
    Audio.play('bump');
    state.hearts = Math.max(0, state.hearts - 1);
    updateGameHUD(true);

    // Out of Hearts -> End game and return straight to Main Menu
    if (state.hearts === 0 && state.status === 'playing') {
      state.status = 'failed';
      setTimeout(function () {
        if (state.status !== 'failed') return;
        document.getElementById('overlay-failed').classList.remove('hidden');
        state.gameOverTimer = setTimeout(function () {
          if (state.status === 'failed' && state.view === 'game') {
            showView('menu');
          }
        }, 1600);
      }, 260);
    }
  }

  function checkWinCondition() {
    if (state.status !== 'playing') return;
    for (let i = 0; i < state.arrows.length; i++) {
      if (state.arrows[i].state !== 'gone') return;
    }

    state.status = 'won';
    const st = currentStage();
    const lvlNum = state.currentLevelNum;
    const stSave = saveData.stages[st.id];
    const prevRec = stSave.levels[String(lvlNum)];
    const perfect = state.hearts === state.maxHearts;
    const isNewBest = !prevRec || state.moves < prevRec.bestMoves;
    const bestMoves = prevRec ? Math.min(prevRec.bestMoves, state.moves) : state.moves;

    if (!prevRec || !prevRec.completed) {
      saveData.lifetime.levelsCompleted++;
      stSave.wins++;
    }
    if (perfect && (!prevRec || !prevRec.perfect)) {
      saveData.lifetime.perfectClears++;
    }

    stSave.levels[String(lvlNum)] = {
      completed: true,
      bestMoves: bestMoves,
      perfect: Boolean(perfect || (prevRec && prevRec.perfect))
    };

    const hasNextStage = state.stageIndex < Config.STAGES.length - 1;
    // Count how many levels 1..10 have been won in this stage
    let stage10Wins = 0;
    for (let n = 1; n <= Config.LEVELS_PER_STAGE; n++) {
      if (stSave.levels[String(n)] && stSave.levels[String(n)].completed) stage10Wins++;
    }

    const promoted = hasNextStage && (lvlNum >= Config.LEVELS_PER_STAGE || stage10Wins >= Config.LEVELS_PER_STAGE);
    state.pendingPromotionStageIdx = promoted ? state.stageIndex + 1 : null;

    if (!hasNextStage) {
      stSave.highestUnlocked = Math.max(stSave.highestUnlocked, lvlNum + 1);
    } else {
      stSave.highestUnlocked = Math.min(Config.LEVELS_PER_STAGE, Math.max(stSave.highestUnlocked, lvlNum + 1));
    }

    Storage.persistSave(saveData);
    Audio.play(promoted ? 'promote' : 'win');

    // Update Level Complete overlay
    const badge = document.getElementById('complete-badge');
    badge.className = 'status-badge ' + (promoted ? 'badge-promo' : 'badge-success');

    if (promoted) {
      const nextSt = Config.STAGES[state.pendingPromotionStageIdx];
      badge.textContent = '★ Stage Mastered — Promoted to ' + nextSt.name + '!';
      document.getElementById('complete-title').textContent = st.name + ' Complete!';
      document.getElementById('complete-sub').textContent =
        '10 levels won · Moving up to ' + nextSt.name + ' (' + nextSt.grid + '×' + nextSt.grid + ')';
      document.getElementById('btn-next-level').textContent =
        'Advance to ' + nextSt.name + ' (' + nextSt.grid + '×' + nextSt.grid + ') ›';
    } else {
      badge.textContent = perfect ? '✦ Perfect Clear — No Hearts Lost' : '✦ Level Cleared!';
      document.getElementById('complete-title').textContent = 'Level ' + lvlNum + ' Complete!';
      document.getElementById('complete-sub').textContent =
        st.name + ' Stage · ' + state.grid + '×' + state.grid + ' Board';
      document.getElementById('btn-next-level').textContent = 'Next Level (Level ' + (lvlNum + 1) + ') ›';
    }

    document.getElementById('stat-moves').textContent = String(state.moves);
    document.getElementById('stat-best').textContent = isNewBest ? bestMoves + ' ★' : String(bestMoves);
    document.getElementById('stat-hearts').textContent = state.hearts + ' / ' + state.maxHearts;
    document.getElementById('stat-session').textContent = String(state.sessionCleared);

    document.getElementById('complete-prog-label').textContent = hasNextStage
      ? st.name + ' → ' + Config.STAGES[state.stageIndex + 1].name
      : st.name + ' Levels Won';
    document.getElementById('complete-prog-val').textContent = hasNextStage
      ? stage10Wins + ' / ' + Config.LEVELS_PER_STAGE
      : String(stSave.wins);
    document.getElementById('complete-prog-fill').style.width = hasNextStage
      ? Math.round((stage10Wins / Config.LEVELS_PER_STAGE) * 100) + '%'
      : '100%';

    document.getElementById('overlay-complete').classList.remove('hidden');
  }

  // =========================================================================
  // POINTER, ZOOM & KEYBOARD INTERACTION
  // =========================================================================
  function setZoom(z) {
    const clamped = renderer.setZoom(z);
    document.getElementById('btn-zoom-reset').textContent = Math.round(clamped * 100) + '%';
  }

  function hitTestWorld(wx, wy) {
    const m = renderer.getMetrics(state.grid);
    const c = Math.floor((wx - m.pad) / m.cell);
    const r = Math.floor((wy - m.pad) / m.cell);
    const N = state.grid;
    if (c >= 0 && c < N && r >= 0 && r < N) {
      const id = state.occMap[r * N + c];
      if (id !== -1 && state.arrows[id].state === 'idle') return state.arrows[id];
    }
    let best = null;
    let bestD = m.cell * 0.62;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nc >= N || nr < 0 || nr >= N) continue;
        const id = state.occMap[nr * N + nc];
        if (id === -1 || state.arrows[id].state !== 'idle') continue;
        const pt = renderer.cellCenter(N, nc, nr);
        const d = Math.hypot(wx - pt[0], wy - pt[1]);
        if (d < bestD) {
          bestD = d;
          best = state.arrows[id];
        }
      }
    }
    return best;
  }

  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let panStart = { x: 0, y: 0 };

  canvas.addEventListener('pointerdown', function (e) {
    if (state.status !== 'playing') return;
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    panStart = renderer.getPan();
    if (renderer.getZoom() > 1) canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (state.status !== 'playing') {
      state.hoveredId = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const m = renderer.getMetrics(state.grid);

    if (isDragging && renderer.getZoom() > 1) {
      const dx = (e.clientX - dragStartX) * (m.boardPx / rect.width);
      const dy = (e.clientY - dragStartY) * (m.boardPx / rect.height);
      if (Math.hypot(dx, dy) > 5) dragMoved = true;
      if (dragMoved) {
        renderer.setPan(panStart.x + dx, panStart.y + dy);
        canvas.style.cursor = 'grabbing';
        return;
      }
    }

    const sx = (e.clientX - rect.left) * (m.boardPx / rect.width);
    const sy = (e.clientY - rect.top) * (m.boardPx / rect.height);
    const wp = renderer.screenToWorld(sx, sy);
    const hit = hitTestWorld(wp[0], wp[1]);
    const newId = hit ? hit.id : null;
    if (newId !== state.hoveredId) {
      state.hoveredId = newId;
      renderer.markDirty();
    }
    canvas.style.cursor = hit ? 'pointer' : (renderer.getZoom() > 1 ? 'grab' : 'default');
  });

  canvas.addEventListener('pointerup', function (e) {
    const wasDrag = dragMoved;
    isDragging = false;
    dragMoved = false;
    if (wasDrag || state.status !== 'playing') return;

    const rect = canvas.getBoundingClientRect();
    const m = renderer.getMetrics(state.grid);
    const sx = (e.clientX - rect.left) * (m.boardPx / rect.width);
    const sy = (e.clientY - rect.top) * (m.boardPx / rect.height);
    const wp = renderer.screenToWorld(sx, sy);
    const hit = hitTestWorld(wp[0], wp[1]);
    if (!hit) return;

    const res = checkBlocked(hit);
    if (!res.blocked) {
      hit.state = 'exiting';
      hit.animStart = performance.now();
      hit.exitDist = res.stepsToExit;
      for (let k = 0; k < hit.cells.length; k++) {
        state.occMap[hit.cells[k][1] * state.grid + hit.cells[k][0]] = -1;
      }
      state.moves++;
      state.sessionCleared++;
      saveData.lifetime.arrowsCleared++;
      Storage.persistSave(saveData);

      state.history.push(hit.id);
      if (state.hintedId === hit.id) state.hintedId = null;
      if (state.hoveredId === hit.id) state.hoveredId = null;
      renderer.markDirty();
      Audio.play('glide');
      updateGameHUD(false);
    } else {
      // Full-Travel Bump & Bounce
      hit.state = 'blocked';
      hit.animStart = performance.now();
      hit.blockDist = res.stepsToBlocker;
      hit.impacted = false;
      const travelCells = Math.max(0.3, res.stepsToBlocker - 0.62);
      hit.outDur = Math.min(360, Math.max(95, 85 + travelCells * 28));
      hit.backDur = Math.min(420, Math.max(175, 165 + travelCells * 24));

      const bCenter = renderer.cellCenter(state.grid, res.hitCell[0], res.hitCell[1]);
      hit.bumpPos = [
        bCenter[0] - hit.dir[0] * (m.cell * 0.36),
        bCenter[1] - hit.dir[1] * (m.cell * 0.36)
      ];
      renderer.markDirty();
      if (res.stepsToBlocker > 1) Audio.play('launch');
    }
  });

  canvas.addEventListener('pointerleave', function () {
    isDragging = false;
    if (state.hoveredId !== null) {
      state.hoveredId = null;
      renderer.markDirty();
    }
  });

  canvas.addEventListener('wheel', function (e) {
    if (state.view !== 'game' || state.status !== 'playing') return;
    e.preventDefault();
    setZoom(renderer.getZoom() + (e.deltaY < 0 ? 0.25 : -0.25));
  }, { passive: false });

  window.addEventListener('resize', function () {
    if (state.view === 'game') renderer.resize();
  });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!document.getElementById('modal-levels').classList.contains('hidden') ||
          !document.getElementById('modal-settings').classList.contains('hidden')) {
        closeAllModals();
        return;
      }
      if (state.view === 'game') showView('menu');
      return;
    }

    // Ignore shortcuts when a modal is open
    if (!document.getElementById('modal-levels').classList.contains('hidden') ||
        !document.getElementById('modal-settings').classList.contains('hidden')) {
      return;
    }

    const key = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && key === 'z') {
      e.preventDefault();
      undoLastMove();
    } else if (!e.metaKey && !e.ctrlKey && key === 'z') {
      undoLastMove();
    } else if (key === 'h') {
      useHint();
    } else if (key === 'r' && !e.metaKey && !e.ctrlKey) {
      restartCurrentLevel();
    } else if (key === 'd' && !e.metaKey && !e.ctrlKey) {
      toggleTheme();
    } else if (key === '+' || key === '=') {
      if (state.view === 'game') setZoom(renderer.getZoom() + 0.35);
    } else if (key === '-') {
      if (state.view === 'game') setZoom(renderer.getZoom() - 0.35);
    } else if (key === '0') {
      if (state.view === 'game') setZoom(1);
    }
  });

  // =========================================================================
  // UI RENDERING: MENU, HUD, LEVEL SELECT, SETTINGS
  // =========================================================================
  function showView(name) {
    clearGameOverTimer();
    state.view = name;
    document.getElementById('view-menu').classList.toggle('hidden', name !== 'menu');
    document.getElementById('view-game').classList.toggle('hidden', name !== 'game');
    if (name === 'menu') {
      renderMenuStages();
      document.getElementById('menu-session-score').textContent = String(state.sessionCleared);
    }
  }

  function applyThemeAndPrefs() {
    document.body.classList.toggle('theme-light', state.theme === 'light');
    document.body.classList.toggle('theme-dark', state.theme === 'dark');

    const themeLabel = state.theme === 'light' ? '☾ Dark' : '☀ Light';
    document.getElementById('menu-theme-btn').textContent = themeLabel;
    document.getElementById('game-theme-btn').textContent = themeLabel;

    const soundLabel = state.soundOn ? '♪ On' : '♪ Off';
    document.getElementById('menu-sound-btn').textContent = soundLabel;
    document.getElementById('game-sound-btn').textContent = soundLabel;

    document.getElementById('set-theme-light').classList.toggle('active', state.theme === 'light');
    document.getElementById('set-theme-dark').classList.toggle('active', state.theme === 'dark');
    document.getElementById('set-sound-on').classList.toggle('active', state.soundOn);
    document.getElementById('set-sound-off').classList.toggle('active', !state.soundOn);

    renderer.markDirty();
    if (state.view === 'menu') renderMenuStages();
    if (state.view === 'game') updateGameHUD(false);
  }

  function setTheme(mode) {
    state.theme = mode === 'dark' ? 'dark' : 'light';
    saveData.theme = state.theme;
    Storage.persistSave(saveData);
    applyThemeAndPrefs();
  }

  function toggleTheme() {
    setTheme(state.theme === 'light' ? 'dark' : 'light');
  }

  function setSound(on) {
    state.soundOn = Boolean(on);
    Audio.setEnabled(state.soundOn);
    saveData.soundOn = state.soundOn;
    Storage.persistSave(saveData);
    applyThemeAndPrefs();
    if (state.soundOn) Audio.play('hint');
  }

  function toggleSound() {
    setSound(!state.soundOn);
  }

  function renderMenuStages() {
    const pal = Config.THEMES[state.theme];
    const grid = document.getElementById('stage-grid');
    grid.innerHTML = '';

    Config.STAGES.forEach(function (st, idx) {
      const col = pal.colors[idx % pal.colors.length];
      const stSave = saveData.stages[st.id];
      const isMaster = idx === Config.STAGES.length - 1;

      let stage10Wins = 0;
      for (let n = 1; n <= Config.LEVELS_PER_STAGE; n++) {
        if (stSave.levels[String(n)] && stSave.levels[String(n)].completed) stage10Wins++;
      }

      const nextLvl = isMaster
        ? stSave.highestUnlocked
        : Math.min(Config.LEVELS_PER_STAGE, stSave.highestUnlocked);
      const pct = isMaster
        ? (stSave.wins > 0 ? 100 : 0)
        : Math.round((stage10Wins / Config.LEVELS_PER_STAGE) * 100);

      const progLabel = isMaster
        ? (stSave.wins > 0 ? stSave.wins + ' won' : 'Endless')
        : (stage10Wins >= Config.LEVELS_PER_STAGE ? 'Mastered ✓' : stage10Wins + ' / ' + Config.LEVELS_PER_STAGE + ' won');

      const playLabel = stSave.wins > 0
        ? (stage10Wins >= Config.LEVELS_PER_STAGE && !isMaster ? 'Play Lvl 1 ›' : 'Continue Lvl ' + nextLvl + ' ›')
        : 'Play Level 1 ›';

      const card = document.createElement('div');
      card.className = 'stage-card';
      card.innerHTML =
        '<div class="stage-card-top">' +
          '<div class="stage-title-wrap">' +
            '<span class="stage-swatch" style="background:' + col.main + (col.glow ? ';box-shadow:0 0 8px ' + col.glow : '') + '"></span>' +
            '<span class="stage-name">' + st.name + '</span>' +
          '</div>' +
          '<span class="stage-size-tag">' + st.grid + '×' + st.grid + '</span>' +
        '</div>' +
        '<p class="stage-desc">' + st.desc + '</p>' +
        '<div class="stage-meta-row">' +
          '<span class="stage-hearts" title="' + st.hearts + ' hearts per level">' + '♥'.repeat(st.hearts) + '</span>' +
          '<span class="muted tabular">' + progLabel + '</span>' +
        '</div>' +
        '<div class="stage-progress-mini">' +
          '<div class="stage-progress-mini-fill" style="width:' + pct + '%;background:' + col.main + '"></div>' +
        '</div>' +
        '<div class="stage-card-actions">' +
          '<button type="button" class="stage-play-btn" style="background:' + col.main + ';color:' + col.btnText + '">' + playLabel + '</button>' +
          '<button type="button" class="stage-levels-btn">Levels</button>' +
        '</div>';

      const targetLvl = (stage10Wins >= Config.LEVELS_PER_STAGE && !isMaster) ? 1 : nextLvl;
      card.querySelector('.stage-play-btn').addEventListener('click', function () {
        startLevel(idx, targetLvl);
      });
      card.querySelector('.stage-levels-btn').addEventListener('click', function () {
        openLevelSelect(idx);
      });
      grid.appendChild(card);
    });
  }

  function updateGameHUD(lostHeart) {
    const pal = Config.THEMES[state.theme];
    const st = currentStage();
    const isMaster = state.stageIndex === Config.STAGES.length - 1;
    document.getElementById('hud-stage-badge').textContent = isMaster
      ? st.name + ' (' + st.grid + '×' + st.grid + ') · Level ' + state.currentLevelNum
      : st.name + ' (' + st.grid + '×' + st.grid + ') · Level ' + state.currentLevelNum + ' / ' + Config.LEVELS_PER_STAGE;

    document.getElementById('hud-session-score').textContent = String(state.sessionCleared);
    document.getElementById('menu-session-score').textContent = String(state.sessionCleared);

    let remaining = 0;
    for (let i = 0; i < state.arrows.length; i++) {
      if (state.arrows[i].state === 'idle' || state.arrows[i].state === 'blocked') remaining++;
    }
    document.getElementById('dock-remaining').textContent = 'Arrows: ' + remaining;
    document.getElementById('dock-moves').textContent = 'Moves: ' + state.moves;
    document.getElementById('btn-undo').disabled = state.history.length === 0 || state.status !== 'playing';
    document.getElementById('btn-hint').disabled = state.hintsLeft <= 0 || state.status !== 'playing';
    document.getElementById('btn-hint').textContent = '✦ Hint (' + state.hintsLeft + ')';

    const heartsEl = document.getElementById('hud-hearts');
    heartsEl.innerHTML = '';
    for (let i = 0; i < state.maxHearts; i++) {
      const filled = i < state.hearts;
      const justLost = lostHeart && i === state.hearts;
      heartsEl.innerHTML +=
        '<svg class="heart-icon' + (justLost ? ' heart-lost' : '') + '" width="18" height="18" viewBox="0 0 24 24" fill="' +
        (filled ? pal.heartFill : pal.heartEmpty) + '">' +
        '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>' +
        '</svg>';
    }
  }

  // =========================================================================
  // MODALS: LEVEL SELECT & SETTINGS
  // =========================================================================
  function closeAllModals() {
    document.getElementById('modal-levels').classList.add('hidden');
    document.getElementById('modal-settings').classList.add('hidden');
    state.resetConfirmPending = false;
    document.getElementById('btn-reset-progress').textContent = 'Reset Saved Progress';
  }

  function openLevelSelect(stageIdx) {
    closeAllModals();
    state.levelModalStageIdx = typeof stageIdx === 'number' ? stageIdx : state.stageIndex;
    renderLevelSelectModal();
    document.getElementById('modal-levels').classList.remove('hidden');
  }

  function renderLevelSelectModal() {
    const st = Config.STAGES[state.levelModalStageIdx];
    const stSave = saveData.stages[st.id];
    const isMaster = state.levelModalStageIdx === Config.STAGES.length - 1;

    document.getElementById('levels-modal-title').textContent = st.name + ' Levels';
    document.getElementById('levels-modal-sub').textContent =
      st.grid + '×' + st.grid + ' Full Square · ' + st.hearts + ' Hearts' +
      (isMaster ? ' · Endless' : ' · Win 10 to advance');

    const tabsEl = document.getElementById('levels-stage-tabs');
    tabsEl.innerHTML = '';
    Config.STAGES.forEach(function (item, idx) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stage-tab' + (idx === state.levelModalStageIdx ? ' active' : '');
      btn.textContent = item.name;
      btn.addEventListener('click', function () {
        state.levelModalStageIdx = idx;
        renderLevelSelectModal();
      });
      tabsEl.appendChild(btn);
    });

    const totalShown = isMaster
      ? Math.max(10, Math.ceil((stSave.highestUnlocked + 1) / 5) * 5)
      : Config.LEVELS_PER_STAGE;

    const gridEl = document.getElementById('levels-grid');
    gridEl.innerHTML = '';
    for (let lvl = 1; lvl <= totalShown; lvl++) {
      const rec = stSave.levels[String(lvl)];
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'level-tile' + (rec && rec.completed ? ' completed' : '');

      let metaHtml = '';
      if (rec && rec.completed) {
        metaHtml = (rec.perfect ? '<span class="level-star">★</span> ' : '✓ ') + rec.bestMoves;
      } else {
        metaHtml = 'Play';
      }

      tile.innerHTML =
        '<span class="level-num tabular">' + lvl + '</span>' +
        '<span class="level-meta tabular">' + metaHtml + '</span>';

      (function (chosenLevel) {
        tile.addEventListener('click', function () {
          startLevel(state.levelModalStageIdx, chosenLevel);
        });
      })(lvl);

      gridEl.appendChild(tile);
    }
  }

  function openSettings() {
    closeAllModals();
    document.getElementById('life-levels').textContent = String(saveData.lifetime.levelsCompleted);
    document.getElementById('life-arrows').textContent = String(saveData.lifetime.arrowsCleared);
    document.getElementById('life-perfect').textContent = String(saveData.lifetime.perfectClears);
    applyThemeAndPrefs();
    document.getElementById('modal-settings').classList.remove('hidden');
  }

  // =========================================================================
  // EVENT BINDINGS
  // =========================================================================
  document.getElementById('menu-theme-btn').addEventListener('click', toggleTheme);
  document.getElementById('game-theme-btn').addEventListener('click', toggleTheme);
  document.getElementById('menu-sound-btn').addEventListener('click', toggleSound);
  document.getElementById('game-sound-btn').addEventListener('click', toggleSound);
  document.getElementById('menu-settings-btn').addEventListener('click', openSettings);
  document.getElementById('game-settings-btn').addEventListener('click', openSettings);

  document.getElementById('hud-stage-badge').addEventListener('click', function () {
    openLevelSelect(state.stageIndex);
  });

  document.getElementById('btn-quit-menu').addEventListener('click', function () { showView('menu'); });
  document.getElementById('btn-complete-menu').addEventListener('click', function () { showView('menu'); });
  document.getElementById('btn-failed-menu').addEventListener('click', function () { showView('menu'); });

  document.getElementById('btn-restart').addEventListener('click', restartCurrentLevel);
  document.getElementById('btn-complete-replay').addEventListener('click', restartCurrentLevel);
  document.getElementById('btn-undo').addEventListener('click', undoLastMove);
  document.getElementById('btn-hint').addEventListener('click', useHint);

  document.getElementById('btn-next-level').addEventListener('click', function () {
    if (state.pendingPromotionStageIdx !== null) {
      const nextIdx = state.pendingPromotionStageIdx;
      state.pendingPromotionStageIdx = null;
      startLevel(nextIdx, 1);
    } else {
      startLevel(state.stageIndex, state.currentLevelNum + 1);
    }
  });

  document.getElementById('btn-zoom-in').addEventListener('click', function () { setZoom(renderer.getZoom() + 0.35); });
  document.getElementById('btn-zoom-out').addEventListener('click', function () { setZoom(renderer.getZoom() - 0.35); });
  document.getElementById('btn-zoom-reset').addEventListener('click', function () { setZoom(1); });

  document.getElementById('set-theme-light').addEventListener('click', function () { setTheme('light'); });
  document.getElementById('set-theme-dark').addEventListener('click', function () { setTheme('dark'); });
  document.getElementById('set-sound-on').addEventListener('click', function () { setSound(true); });
  document.getElementById('set-sound-off').addEventListener('click', function () { setSound(false); });

  document.getElementById('btn-reset-progress').addEventListener('click', function () {
    const btn = document.getElementById('btn-reset-progress');
    if (!state.resetConfirmPending) {
      state.resetConfirmPending = true;
      btn.textContent = 'Click Again to Confirm Reset';
      return;
    }
    const keepTheme = state.theme;
    const keepSound = state.soundOn;
    saveData = Storage.resetSave();
    saveData.theme = keepTheme;
    saveData.soundOn = keepSound;
    Storage.persistSave(saveData);
    state.sessionCleared = 0;
    state.resetConfirmPending = false;
    btn.textContent = 'Progress Reset!';
    document.getElementById('life-levels').textContent = '0';
    document.getElementById('life-arrows').textContent = '0';
    document.getElementById('life-perfect').textContent = '0';
    document.getElementById('menu-session-score').textContent = '0';
    document.getElementById('hud-session-score').textContent = '0';
    renderMenuStages();
  });

  document.querySelectorAll('[data-close-modal]').forEach(function (el) {
    el.addEventListener('click', closeAllModals);
  });

  // Expose clean bridge for macOS native menu bar commands
  global.DartApp = {
    returnToMenu: function () { closeAllModals(); showView('menu'); },
    undo: undoLastMove,
    hint: useHint,
    restart: restartCurrentLevel,
    toggleTheme: toggleTheme,
    toggleSound: toggleSound,
    zoomIn: function () { if (state.view === 'game') setZoom(renderer.getZoom() + 0.35); },
    zoomOut: function () { if (state.view === 'game') setZoom(renderer.getZoom() - 0.35); },
    zoomReset: function () { if (state.view === 'game') setZoom(1); },
    openSettings: openSettings,
    openLevels: function () { openLevelSelect(state.stageIndex); },
    getState: function () { return state; }
  };

  // Animation loop
  function tick(now) {
    if (state.view === 'game') {
      renderer.render(state, now);
    }
    requestAnimationFrame(tick);
  }

  // Initialize
  applyThemeAndPrefs();
  renderMenuStages();
  requestAnimationFrame(tick);
})(typeof window !== 'undefined' ? window : globalThis);
