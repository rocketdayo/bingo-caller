(() => {
  'use strict';

  const MAX_CELLS = 500;
  const $ = (id) => document.getElementById(id);

  // テーマ定義（追加・調整はここだけ）
  const THEMES = {
    dopamine: {
      name: 'ドーパミン',
      deco: true,
      bg: '#06010f',
      ink: '#f7f2ff',
      accent: '#ff2fb3',
      swatch: 'linear-gradient(135deg, #ff2fb3, #b13bff 55%, #26e7ff)',
      fx: ['#ff2fb3', '#26e7ff', '#b8ff38', '#ffd93d', '#ff7a3d', '#a06bff'],
    },
    simple: {
      name: 'シンプル',
      deco: false,
      light: true,
      bg: '#ffffff',
      ink: '#0d0d10',
      accent: '#0d0d10',
      swatch: 'linear-gradient(135deg, #0d0d10, #b9b9c2)',
      fx: null,
    },
    sakura: {
      name: 'さくら',
      deco: false,
      light: true,
      bg: '#fff7fa',
      ink: '#3a1f2b',
      accent: '#e1347c',
      swatch: 'linear-gradient(135deg, #ff9ec4, #e1347c)',
      fx: ['#ff5c9d', '#ff9ec4', '#ffd166', '#7bdff2', '#c2185b'],
    },
    ocean: {
      name: 'オーシャン',
      deco: true,
      bg: '#04121b',
      ink: '#eaf6ff',
      accent: '#35e0ff',
      swatch: 'linear-gradient(135deg, #35e0ff, #0a7cff 60%, #7af5d0)',
      fx: ['#35e0ff', '#7af5d0', '#0a7cff', '#c8f7ff'],
    },
    forest: {
      name: 'フォレスト',
      deco: true,
      bg: '#06140d',
      ink: '#effbf2',
      accent: '#59e08f',
      swatch: 'linear-gradient(135deg, #38d97a, #0f9d58 60%, #d7ff72)',
      fx: ['#59e08f', '#d7ff72', '#38d97a', '#f2ffe0'],
    },
    sunset: {
      name: 'サンセット',
      deco: true,
      bg: '#1a0b1e',
      ink: '#fff4ef',
      accent: '#ff8a3d',
      swatch: 'linear-gradient(135deg, #ffb03a, #ff5f5f 55%, #c02cd6)',
      fx: ['#ffb03a', '#ff5f5f', '#ff8a3d', '#ffd6a8'],
    },
    midnight: {
      name: 'ミッドナイト',
      deco: false,
      bg: '#0d0f14',
      ink: '#eef1f7',
      accent: '#6aa1ff',
      swatch: 'linear-gradient(135deg, #4d8dff, #8f6bff)',
      fx: ['#4d8dff', '#8f6bff', '#c7d6ff', '#3ce0c0'],
    },
    retro: {
      name: 'レトロ',
      deco: true,
      bg: '#08090a',
      ink: '#d7ffd0',
      accent: '#7dff5c',
      swatch: 'linear-gradient(135deg, #7dff5c, #18d36b)',
      fx: ['#7dff5c', '#18d36b', '#d7ffd0', '#ffd93d'],
    },
    pop: {
      name: 'ポップ',
      deco: false,
      light: true,
      bg: '#fffdf2',
      ink: '#1d1a12',
      accent: '#ff3d6e',
      swatch: 'linear-gradient(135deg, #ff3d6e, #ff9500 70%, #ffd000)',
      fx: ['#ff3d6e', '#ff9500', '#ffd000', '#3d8bff'],
    },
    galaxy: {
      name: 'ギャラクシー',
      deco: true,
      bg: '#070516',
      ink: '#f2eeff',
      accent: '#b18cff',
      swatch: 'linear-gradient(135deg, #a06bff, #3d6bff 60%, #26e7ff)',
      fx: ['#b18cff', '#26e7ff', '#ffffff', '#7d9bff'],
    },
    mint: {
      name: 'ミント',
      deco: false,
      light: true,
      bg: '#f3fbf8',
      ink: '#10312a',
      accent: '#0ea883',
      swatch: 'linear-gradient(135deg, #14b88a, #0a8f7a)',
      fx: ['#14b88a', '#0a8f7a', '#8ff0d4', '#ffd166'],
    },
    royal: {
      name: 'ロイヤル',
      deco: true,
      bg: '#0b1020',
      ink: '#fdf6e3',
      accent: '#f0c85a',
      swatch: 'linear-gradient(135deg, #f5d67a, #c9a13a 60%, #8d6b1f)',
      fx: ['#f0c85a', '#f5d67a', '#8d6b1f', '#ffffff'],
    },
  };

  const THEME_ORDER = [
    'dopamine',
    'simple',
    'sakura',
    'ocean',
    'forest',
    'sunset',
    'midnight',
    'retro',
    'pop',
    'galaxy',
    'mint',
    'royal',
  ];

  const body = document.body;
  body.dataset.screen = 'setup';
  const setupScreen = $('setup');
  const gameScreen = $('game');
  const form = $('setup-form');
  const startInput = $('start-num');
  const widthInput = $('width-num');
  const rangePreview = $('range-preview');
  const autoIntervalSelect = $('auto-interval');
  const resumeBtn = $('resume');
  const resumeCount = $('resume-count');

  const stage = $('stage');
  const machineCanvas = $('machine');
  const machineHint = $('machine-hint');
  const reel = $('reel');
  const currentNumberEl = $('current-number');
  const stageHint = $('stage-hint');
  const rangeLabel = $('range-label');
  const countLabel = $('count-label');
  const recentList = $('recent-list');
  const boardEl = $('board');

  const drawBtn = $('draw');
  const autoBtn = $('auto');
  const selfStopBtn = $('self-stop');
  const undoBtn = $('undo');
  const redoBtn = $('redo');
  const resetBtn = $('reset');
  const menuBtn = $('menu-toggle');
  const menu = $('menu');
  const backBtn = $('back-setup');
  const fullscreenBtn = $('fullscreen');
  const themeGrid = $('theme-grid');
  const themeDots = $('menu-theme-dots');
  const menuThemeName = $('menu-theme-name');
  const menuInterval = $('menu-interval');
  const updateBar = $('update');
  const updateApply = $('update-apply');
  const updateClose = $('update-close');
  const updateItem = $('update-item');
  const appVersionEl = $('app-version');
  const pillsEl = document.querySelector('.pills');

  const fx = $('fx');
  const ctx = fx.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    start: 1,
    end: 75,
    theme: 'dopamine',
    pool: [],
    drawn: [],
    redo: [],
    busy: false,
    spinning: false,
    selfStop: false,
    interval: 2000,
    auto: false,
    autoTimer: 0,
    runId: 0,
  };

  let hintTimer = 0;
  let stopRequested = false;
  let machine = null;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ---------- 設定 ---------- */

  const readNumber = (input, fallback) => {
    const value = Number.parseInt(input.value, 10);
    return Number.isFinite(value) ? value : fallback;
  };

  function readSettings() {
    const start = Math.max(0, readNumber(startInput, 1));
    const width = Math.min(MAX_CELLS, Math.max(2, readNumber(widthInput, 75)));
    return { start, width, end: start + width - 1 };
  }

  function updatePreview() {
    const { start, end } = readSettings();
    rangePreview.textContent = `${start} 〜 ${end}`;
  }

  const INTERVALS = [1000, 1500, 2000, 3000, 5000];

  function readInterval() {
    const value = Number.parseInt(autoIntervalSelect.value, 10);
    return INTERVALS.includes(value) ? value : 2000;
  }

  // ゲーム中でも自動の間隔を変えられるようにする
  function setIntervalValue(ms) {
    const value = INTERVALS.includes(ms) ? ms : 2000;
    state.interval = value;
    autoIntervalSelect.value = String(value);
    syncIntervalButtons();
    saveSettings();

    if (state.auto) {
      clearTimeout(state.autoTimer);
      state.autoTimer = 0;
      if (!state.busy) state.autoTimer = setTimeout(autoStep, state.interval);
    }
  }

  function syncIntervalButtons() {
    for (const btn of menuInterval.querySelectorAll('button[data-ms]')) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.ms) === state.interval));
    }
  }

  startInput.addEventListener('input', updatePreview);
  widthInput.addEventListener('input', updatePreview);
  updatePreview();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { start, end } = readSettings();
    startGame(start, end, form.querySelector('input[name="theme"]:checked').value);
  });

  /* ---------- 画面の状態 ---------- */

  function setTheme(theme) {
    const key = THEMES[theme] ? theme : 'dopamine';
    state.theme = key;
    body.dataset.theme = key;
    body.dataset.deco = THEMES[key].deco ? 'on' : 'off';

    const radio = form.querySelector(`input[name="theme"][value="${key}"]`);
    if (radio) radio.checked = true;

    menuThemeName.textContent = THEMES[key].name;
    for (const dot of themeDots.children) {
      dot.setAttribute('aria-pressed', String(dot.dataset.theme === key));
    }

    clearFx();
    saveSettings();
    syncMachinePalette();
  }

  const toRgba = (hex, alpha) => {
    const n = Number.parseInt(hex.replace('#', ''), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  };

  // 設定画面のテーマ一覧と、メニューのテーマ切り替えを作る
  function buildThemePickers() {
    const cards = document.createDocumentFragment();
    const dots = document.createDocumentFragment();

    for (const key of THEME_ORDER) {
      const theme = THEMES[key];

      const card = document.createElement('label');
      card.className = 'theme-card';
      card.style.setProperty('--card-bg', theme.bg);
      card.style.setProperty('--card-ink', theme.ink);
      card.style.setProperty('--card-accent', theme.accent);
      card.style.setProperty('--card-line', toRgba(theme.accent, 0.32));
      if (theme.light) card.classList.add('is-light');

      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'theme';
      input.value = key;
      input.checked = key === state.theme;
      input.addEventListener('change', () => {
        if (input.checked) setTheme(key);
      });

      const swatch = document.createElement('span');
      swatch.className = 'theme-swatch';
      swatch.setAttribute('aria-hidden', 'true');
      swatch.style.backgroundImage = theme.swatch;

      const name = document.createElement('span');
      name.className = 'theme-name';
      name.textContent = theme.name;

      card.append(input, swatch, name);
      cards.appendChild(card);

      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'theme-dot';
      dot.dataset.theme = key;
      dot.title = theme.name;
      dot.setAttribute('aria-label', theme.name);
      dot.setAttribute('aria-pressed', String(key === state.theme));
      dot.style.backgroundImage = theme.swatch;
      dot.addEventListener('click', () => setTheme(key));
      dots.appendChild(dot);
    }

    themeGrid.replaceChildren(cards);
    themeDots.replaceChildren(dots);
  }

  /* ---------- 設定の保存 ---------- */

  const STORAGE_KEY = 'bingo-caller-settings';

  function saveSettings() {
    try {
      const { start, width } = readSettings();
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          start,
          width,
          theme: state.theme,
          selfStop: state.selfStop,
          interval: readInterval(),
        }),
      );
    } catch {
      /* 保存できない環境では何もしない */
    }
  }

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || !Number.isFinite(saved.start) || !Number.isFinite(saved.width)) return null;
      return saved;
    } catch {
      return null;
    }
  }

  /* ---------- 途中経過の保存 ---------- */

  const PROGRESS_KEY = 'bingo-caller-progress';

  function saveProgress() {
    try {
      if (!state.drawn.length) {
        localStorage.removeItem(PROGRESS_KEY);
      } else {
        localStorage.setItem(
          PROGRESS_KEY,
          JSON.stringify({
            start: state.start,
            end: state.end,
            theme: state.theme,
            interval: state.interval,
            selfStop: state.selfStop,
            drawn: state.drawn,
          }),
        );
      }
    } catch {
      /* 保存できない環境では何もしない */
    }
    refreshResume();
  }

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
      if (!saved || !Number.isInteger(saved.start) || !Number.isInteger(saved.end)) return null;
      if (saved.end <= saved.start || saved.end - saved.start + 1 > MAX_CELLS) return null;
      if (!Array.isArray(saved.drawn) || !saved.drawn.length) return null;

      const drawn = saved.drawn.filter(
        (n) => Number.isInteger(n) && n >= saved.start && n <= saved.end,
      );
      if (drawn.length !== saved.drawn.length) return null;
      if (new Set(drawn).size !== drawn.length) return null;

      return { ...saved, drawn };
    } catch {
      return null;
    }
  }

  function refreshResume() {
    const saved = loadProgress();
    resumeBtn.hidden = !saved;
    if (saved) {
      resumeCount.textContent = `（${saved.drawn.length} / ${saved.end - saved.start + 1} 個）`;
    }
  }

  function fillPool() {
    state.pool = [];
    for (let n = state.start; n <= state.end; n += 1) {
      if (!state.drawn.includes(n)) state.pool.push(n);
    }
  }

  function startGame(start, end, theme, progress) {
    state.start = start;
    state.end = end;
    state.drawn = progress && Array.isArray(progress.drawn) ? progress.drawn.slice() : [];
    state.redo = [];
    state.busy = false;
    state.spinning = false;
    stopRequested = false;
    state.runId += 1;

    state.interval =
      progress && INTERVALS.includes(progress.interval) ? progress.interval : readInterval();
    autoIntervalSelect.value = String(state.interval);
    syncIntervalButtons();

    fillPool();
    setAuto(false);
    setTheme(theme);
    if (progress && typeof progress.selfStop === 'boolean') setSelfStop(progress.selfStop);
    saveSettings();

    const last = state.drawn[state.drawn.length - 1];
    currentNumberEl.textContent = Number.isInteger(last) ? String(last) : '?';
    reel.classList.remove('spinning', 'bang');
    rangeLabel.textContent = `${start} 〜 ${end}`;

    renderBoard();
    for (const n of state.drawn) {
      const cell = boardEl.querySelector(`[data-n="${n}"]`);
      if (cell) cell.classList.add('is-done');
    }
    renderRecent();
    updateStatus();
    saveProgress();

    setupScreen.hidden = true;
    gameScreen.hidden = false;
    body.dataset.screen = 'game';
    pillsEl.appendChild(updateBar);

    ensureMachine();
    if (machine) {
      machine.resize(window.innerWidth, window.innerHeight);
      machine.setBalls(state.pool.length);
    }
    closeMachine();
  }

  function renderBoard() {
    const fragment = document.createDocumentFragment();
    for (let n = state.start; n <= state.end; n += 1) {
      const cell = document.createElement('span');
      cell.textContent = String(n);
      cell.dataset.n = String(n);
      fragment.appendChild(cell);
    }
    boardEl.replaceChildren(fragment);
  }

  function renderRecent() {
    const fragment = document.createDocumentFragment();
    for (let i = state.drawn.length - 1; i >= 0; i -= 1) {
      const item = document.createElement('li');
      item.textContent = String(state.drawn[i]);
      fragment.appendChild(item);
    }
    recentList.replaceChildren(fragment);
  }

  function updateStatus() {
    clearTimeout(hintTimer);
    hintTimer = 0;
    countLabel.textContent = `${state.drawn.length} / ${state.end - state.start + 1} 個`;

    const canStop = state.spinning && state.selfStop;
    drawBtn.textContent = canStop ? 'ストップ' : '数字を出す';
    drawBtn.classList.toggle('is-stop', canStop);
    drawBtn.disabled = canStop ? false : state.busy || !state.pool.length;
    undoBtn.disabled = state.busy || !state.drawn.length;
    redoBtn.disabled = state.busy || !state.redo.length;
    autoBtn.disabled = !state.pool.length;
    selfStopBtn.disabled = state.spinning || !state.pool.length;

    if (!state.pool.length) stageHint.textContent = '全部の数字が出ました！';
    else if (canStop) stageHint.textContent = 'もう一度押すと止まります';
    else if (state.selfStop) stageHint.textContent = `残り ${state.pool.length} 個 ・ 自分で止めるモード`;
    else stageHint.textContent = `残り ${state.pool.length} 個`;
  }

  function flashHint(text) {
    clearTimeout(hintTimer);
    stageHint.textContent = text;
    hintTimer = setTimeout(() => {
      hintTimer = 0;
      updateStatus();
    }, 2200);
  }

  /* ---------- 3Dの抽選機 ---------- */

  function machinePalette() {
    const theme = THEMES[state.theme] || THEMES.dopamine;
    return { accent: theme.accent, light: !!theme.light };
  }

  function syncMachinePalette() {
    if (machine) machine.setPalette(machinePalette());
  }

  function ensureMachine() {
    if (machine) return machine;
    if (reducedMotion || !window.BingoMachine) return null;
    machine = window.BingoMachine.create(machineCanvas);
    if (!machine) return null;
    body.classList.add('has-3d');
    machine.resize(window.innerWidth, window.innerHeight);
    machine.setPalette(machinePalette());
    return machine;
  }

  // 抽選の間だけ、3Dの抽選機を画面いっぱいに出す
  function openMachine(hint) {
    body.classList.add('machine-open');
    machineHint.textContent = hint || '';
  }

  function closeMachine() {
    body.classList.remove('machine-open', 'is-cancelable');
  }

  /* ---------- 抽選 ---------- */

  const pickNumber = () => state.pool[Math.floor(Math.random() * state.pool.length)];

  function abortSpin() {
    state.busy = false;
    state.spinning = false;
    stopRequested = false;
    reel.classList.remove('spinning');
    if (machine) {
      machine.cancel();
      closeMachine();
    }
    updateStatus();
  }

  async function draw() {
    // 回転中にもう一度押されたら、自分で止めるモードはそこで停止する
    if (state.spinning) {
      stopRequested = true;
      return;
    }

    if (state.busy || !state.pool.length) return;

    const runId = state.runId;
    state.busy = true;
    state.spinning = true;
    stopRequested = false;
    updateStatus();
    stageHint.textContent = state.selfStop ? '回転中… もう一度押すと止まります' : '回転中…';

    // 3Dの抽選機があるときは、画面いっぱいで 回す → 球が出る → 寄る、のあと
    // 結果をステージに表示する
    if (machine) {
      reel.classList.remove('spinning', 'bang');
      machine.setBalls(state.pool.length);
      machine.resetView();
      if (state.selfStop) body.classList.add('is-cancelable');
      openMachine(state.selfStop ? '回転中… クリックかスペースキーで止まります' : '回転中…');
      machine.showIdle();

      const spinResult = await machine.spin({
        duration: state.auto ? 950 : 700,
        manual: state.selfStop,
        isCancelled: () => runId !== state.runId,
        shouldStop: () => stopRequested,
      });
      if (spinResult !== 'ok' || runId !== state.runId) {
        abortSpin();
        return;
      }

      // 止まった瞬間に当選番号を決めて、球を出す
      state.spinning = false;
      body.classList.remove('is-cancelable');
      const target = pickNumber();
      machine.setTarget(target, THEMES[state.theme].accent);
      updateStatus();
      machineHint.textContent = '球が出ます…';

      const released = await machine.release({
        duration: state.auto ? 900 : 950,
        hold: state.auto ? 750 : 1100,
        isCancelled: () => runId !== state.runId,
      });
      if (released !== 'ok' || runId !== state.runId) {
        abortSpin();
        return;
      }

      state.busy = false;
      state.spinning = false;
      closeMachine();
      machine.setBalls(state.pool.length);
      commit(target);
      updateStatus();
      return;
    }

    let target = pickNumber();

    if (!reducedMotion) {
      reel.classList.add('spinning');

      if (state.selfStop) {
        const stopped = await spinFree(runId);
        state.spinning = false;
        reel.classList.remove('spinning');
        if (!stopped || runId !== state.runId) {
          abortSpin();
          return;
        }

        // 止めた瞬間に当選番号を決めて、減速しながら着地させる
        target = pickNumber();
        updateStatus();
        if (!(await landOn(target, runId))) {
          abortSpin();
          return;
        }
      } else {
        const finished = await spinTo(target, state.auto ? 1700 : 1250, runId);
        reel.classList.remove('spinning');
        if (!finished) {
          abortSpin();
          return;
        }
      }
    }

    state.busy = false;
    state.spinning = false;
    commit(target);
    updateStatus();
  }

  // 停止ボタンが押されるまで回り続ける
  async function spinFree(runId) {
    while (true) {
      if (runId !== state.runId) return false;
      if (stopRequested) return true;
      currentNumberEl.textContent = String(pickNumber());
      await sleep(45);
    }
  }

  // 止めたあと、だんだん遅くなって当選番号で止まる
  async function landOn(target, runId) {
    let delay = 40;

    while (delay < 150) {
      if (runId !== state.runId) return false;
      currentNumberEl.textContent = String(pickNumber());
      await sleep(delay);
      delay *= 1.28;
    }

    if (runId !== state.runId) return false;
    currentNumberEl.textContent = String(target);
    await sleep(90);
    return runId === state.runId;
  }

  async function spinTo(target, duration, runId) {
    const startedAt = performance.now();

    while (performance.now() - startedAt < duration) {
      if (runId !== state.runId) return false;
      const progress = (performance.now() - startedAt) / duration;
      currentNumberEl.textContent = String(state.pool[Math.floor(Math.random() * state.pool.length)]);
      await sleep(35 + progress * progress * 170);
    }

    if (runId !== state.runId) return false;
    currentNumberEl.textContent = String(target);
    return true;
  }

  function commit(number) {
    state.pool.splice(state.pool.indexOf(number), 1);
    state.drawn.push(number);
    state.redo = [];

    currentNumberEl.textContent = String(number);

    reel.classList.remove('bang');
    void reel.offsetWidth;
    reel.classList.add('bang');

    boardEl.querySelector(`[data-n="${number}"]`).classList.add('is-done');
    renderRecent();

    const confetti = THEMES[state.theme].fx;
    if (confetti && !reducedMotion) burst(confetti);
    if (machine) machine.setBalls(state.pool.length);
    saveProgress();
  }

  /* ---------- 1つ戻す ---------- */

  function undo() {
    if (state.busy || !state.drawn.length) return;

    setAuto(false);
    const number = state.drawn.pop();
    state.redo.push(number);
    state.pool.push(number);
    state.pool.sort((a, b) => a - b);

    boardEl.querySelector(`[data-n="${number}"]`).classList.remove('is-done');
    reel.classList.remove('bang');
    currentNumberEl.textContent = state.drawn.length ? String(state.drawn[state.drawn.length - 1]) : '?';

    renderRecent();
    updateStatus();
    if (machine) machine.setBalls(state.pool.length);
    saveProgress();
    flashHint(`${number} を戻しました`);
  }

  /* ---------- 1つ進める（戻すの逆） ---------- */

  function redo() {
    if (state.busy || !state.redo.length) return;

    setAuto(false);
    const number = state.redo.pop();
    const index = state.pool.indexOf(number);
    if (index >= 0) state.pool.splice(index, 1);
    state.drawn.push(number);

    currentNumberEl.textContent = String(number);
    reel.classList.remove('bang');
    void reel.offsetWidth;
    reel.classList.add('bang');

    boardEl.querySelector(`[data-n="${number}"]`).classList.add('is-done');
    renderRecent();
    updateStatus();
    if (machine) machine.setBalls(state.pool.length);
    saveProgress();
    flashHint(`${number} を出し直しました`);
  }

  /* ---------- 設定メニュー ---------- */

  function setMenuOpen(open) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    if (open) checkUpdate(false);
  }

  /* ---------- 全画面 ---------- */

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function syncFullscreenLabel() {
    fullscreenBtn.textContent = document.fullscreenElement ? '全画面を終了' : '全画面';
  }

  /* ---------- 更新 ---------- */

  const APP_VERSION = '2026.12.24';
  const UPDATE_DISMISSED_KEY = 'bingo-caller-update-dismissed';
  const UPDATE_RESUME_KEY = 'bingo-caller-resume';

  let updateAvailable = false;
  let lastUpdateCheck = 0;

  function renderUpdate() {
    const dismissed = sessionStorage.getItem(UPDATE_DISMISSED_KEY) === '1';
    updateBar.hidden = !updateAvailable || dismissed;
    updateItem.hidden = !updateAvailable;
    menuBtn.classList.toggle('has-update', updateAvailable);
  }

  // version.json が新しければお知らせを出す（file:// やオフラインでは何もしない）
  async function checkUpdate(force) {
    if (location.protocol === 'file:') return;

    const now = Date.now();
    if (!force && now - lastUpdateCheck < 30000) return;
    lastUpdateCheck = now;

    try {
      const res = await fetch(`version.json?ts=${now}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.version === 'string' && data.version !== APP_VERSION) {
        updateAvailable = true;
        renderUpdate();
      }
    } catch {
      /* オフラインや file:// では何もしない */
    }
  }

  // キャッシュを避けて読み直し、進行中のゲームは続きから再開する
  async function applyUpdate() {
    sessionStorage.setItem(UPDATE_RESUME_KEY, '1');

    try {
      await Promise.all(
        ['index.html', 'styles.css', 'app.js'].map((file) => fetch(file, { cache: 'reload' })),
      );
    } catch {
      /* 取得できなくても再読み込みはする */
    }

    const url = new URL(location.href);
    url.searchParams.set('v', String(Date.now()));
    location.replace(url.toString());
  }

  /* ---------- 自動抽選 ---------- */

  function setAuto(on) {
    if (on === state.auto) return;
    if (on && state.selfStop) setSelfStop(false);

    state.auto = on;
    autoBtn.setAttribute('aria-pressed', String(on));
    autoBtn.textContent = on ? '自動ストップ' : '自動で出す';
    autoBtn.classList.toggle('is-on', on);

    clearTimeout(state.autoTimer);
    state.autoTimer = 0;
    if (on) autoStep();
  }

  async function autoStep() {
    await draw();
    if (!state.auto) return;
    if (!state.pool.length) {
      setAuto(false);
      return;
    }
    state.autoTimer = setTimeout(autoStep, state.interval);
  }

  /* ---------- 自分で止めるモード ---------- */

  function setSelfStop(on) {
    state.selfStop = on;
    selfStopBtn.setAttribute('aria-pressed', String(on));
    selfStopBtn.classList.toggle('is-on', on);
    selfStopBtn.textContent = on ? '手動ストップ中' : '自分で止める';
    if (on) setAuto(false);
    saveSettings();
    updateStatus();
    if (on && !gameScreen.hidden) flashHint('回して、もう一度押すと止まります');
  }

  /* ---------- リセット ---------- */

  function resetGame() {
    setAuto(false);
    if (machine) machine.cancel();
    state.busy = false;
    state.spinning = false;
    stopRequested = false;
    state.runId += 1;
    state.drawn = [];
    state.redo = [];
    fillPool();

    currentNumberEl.textContent = '?';
    reel.classList.remove('spinning', 'bang');
    boardEl.querySelectorAll('.is-done').forEach((cell) => cell.classList.remove('is-done'));

    renderRecent();
    updateStatus();
    saveProgress();
    clearFx();
    closeMachine();
  }

  /* ---------- 紙吹雪 ---------- */

  let particles = [];
  let rafId = 0;

  function sizeFx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = Math.floor(window.innerWidth * dpr);
    fx.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', sizeFx);
  sizeFx();

  function burst(colors) {
    const rect = stage.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    for (let i = 0; i < 90; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 10;
      particles.push({
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5,
        size: 4 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.34,
        life: 1,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function tick() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    particles = particles.filter((p) => p.life > 0 && p.y < window.innerHeight + 80);

    for (const p of particles) {
      p.vy += 0.28;
      p.vx *= 0.995;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 0.006;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      ctx.restore();
    }

    rafId = particles.length ? requestAnimationFrame(tick) : 0;
  }

  function clearFx() {
    particles = [];
    cancelAnimationFrame(rafId);
    rafId = 0;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  /* ---------- 操作 ---------- */

  autoIntervalSelect.addEventListener('change', () => setIntervalValue(readInterval()));

  menuInterval.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-ms]');
    if (btn) setIntervalValue(Number(btn.dataset.ms));
  });

  resumeBtn.addEventListener('click', () => {
    const saved = loadProgress();
    if (!saved) {
      refreshResume();
      return;
    }

    const theme = THEMES[saved.theme] ? saved.theme : 'dopamine';
    startInput.value = String(saved.start);
    widthInput.value = String(saved.end - saved.start + 1);
    updatePreview();
    startGame(saved.start, saved.end, theme, saved);
  });

  drawBtn.addEventListener('click', draw);
  autoBtn.addEventListener('click', () => setAuto(!state.auto));
  selfStopBtn.addEventListener('click', () => setSelfStop(!state.selfStop));
  undoBtn.addEventListener('click', undo);
  redoBtn.addEventListener('click', redo);
  menuBtn.addEventListener('click', () => setMenuOpen(menu.hidden));

  menu.addEventListener('click', (event) => {
    if (event.target.closest('.menu-item')) setMenuOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (menu.hidden) return;
    if (event.target.closest('.menu-wrap')) return;
    setMenuOpen(false);
  });
  fullscreenBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenLabel);
  window.addEventListener('resize', () => {
    if (machine) machine.resize(window.innerWidth, window.innerHeight);
  });

  // 自分で止めるモード中は、画面のどこを押しても止まる
  machineCanvas.addEventListener('click', () => {
    if (state.spinning && state.selfStop) draw();
  });

  updateApply.addEventListener('click', applyUpdate);
  updateItem.addEventListener('click', applyUpdate);
  updateClose.addEventListener('click', () => {
    sessionStorage.setItem(UPDATE_DISMISSED_KEY, '1');
    renderUpdate();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkUpdate(false);
  });

  resetBtn.addEventListener('click', () => {
    if (window.confirm('数字をすべてリセットして、最初からやり直しますか？')) resetGame();
  });

  backBtn.addEventListener('click', () => {
    if (
      state.drawn.length &&
      !window.confirm('設定画面に戻ります。抽選結果は保存されるので、「前回の続きから」で再開できます。')
    )
      return;

    setAuto(false);
    state.runId += 1;
    state.busy = false;
    state.spinning = false;
    stopRequested = false;
    reel.classList.remove('spinning');

    gameScreen.hidden = true;
    setupScreen.hidden = false;
    body.dataset.screen = 'setup';
    setupScreen.insertBefore(updateBar, resumeBtn);
    startInput.value = String(state.start);
    widthInput.value = String(state.end - state.start + 1);
    autoIntervalSelect.value = String(state.interval);
    updatePreview();
    refreshResume();
    clearFx();
    if (machine) machine.cancel();
    closeMachine();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) {
      setMenuOpen(false);
      menuBtn.focus();
      return;
    }

    if (gameScreen.hidden) return;
    const active = document.activeElement;
    if (active && active.closest('input, textarea, select, [contenteditable]')) return;

    if (event.code === 'Space') {
      event.preventDefault();
      draw();
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key.toLowerCase();
    if (key === 'a') {
      event.preventDefault();
      setAuto(!state.auto);
    } else if (key === 's') {
      event.preventDefault();
      setSelfStop(!state.selfStop);
    } else if (key === 'backspace') {
      event.preventDefault();
      undo();
    } else if (key === 'y') {
      event.preventDefault();
      redo();
    } else if (key === 'f') {
      event.preventDefault();
      toggleFullscreen();
    }
  });

  /* ---------- 初期化 ---------- */

  buildThemePickers();

  // 前回の範囲とテーマを復元
  const saved = loadSettings();
  if (saved) {
    startInput.value = String(Math.min(9999, Math.max(0, saved.start)));
    widthInput.value = String(Math.min(MAX_CELLS, Math.max(2, saved.width)));
    if (THEMES[saved.theme]) setTheme(saved.theme);
    if (typeof saved.selfStop === 'boolean') setSelfStop(saved.selfStop);
    if (INTERVALS.includes(saved.interval)) {
      autoIntervalSelect.value = String(saved.interval);
      state.interval = saved.interval;
    }
    updatePreview();
  }

  setTheme(state.theme);
  syncIntervalButtons();
  refreshResume();

  setupScreen.insertBefore(updateBar, resumeBtn);
  appVersionEl.textContent = `v${APP_VERSION}`;
  renderUpdate();
  checkUpdate(true);

  // 更新で再読み込みしたときは、抽選の途中でもそのまま続ける
  if (sessionStorage.getItem(UPDATE_RESUME_KEY) === '1') {
    sessionStorage.removeItem(UPDATE_RESUME_KEY);
    const pending = loadProgress();
    if (pending) {
      startGame(
        pending.start,
        pending.end,
        THEMES[pending.theme] ? pending.theme : 'dopamine',
        pending,
      );
    }
  }

  syncFullscreenLabel();
})();
