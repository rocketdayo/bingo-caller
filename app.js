(() => {
  'use strict';

  const MAX_CELLS = 500;
  const $ = (id) => document.getElementById(id);

  const body = document.body;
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
  const themeBtn = $('theme-toggle');
  const fullscreenBtn = $('fullscreen');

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
    const { start, end, width } = readSettings();
    rangePreview.textContent = `${start} 〜 ${end}（全 ${width} 個）`;
  }

  const INTERVALS = [1000, 1500, 2000, 3000, 5000];

  function readInterval() {
    const value = Number.parseInt(autoIntervalSelect.value, 10);
    return INTERVALS.includes(value) ? value : 2000;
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
    state.theme = theme;
    body.dataset.theme = theme;
    themeBtn.textContent = theme === 'dopamine' ? 'シンプル表示に切替' : 'ドーパミン表示に切替';
    saveSettings();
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
      resumeCount.textContent = `（${saved.drawn.length} / ${saved.end - saved.start + 1} 個 出たところ）`;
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

  /* ---------- 抽選 ---------- */

  const pickNumber = () => state.pool[Math.floor(Math.random() * state.pool.length)];

  function abortSpin() {
    state.busy = false;
    state.spinning = false;
    stopRequested = false;
    reel.classList.remove('spinning');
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
    stageHint.textContent = '回転中…';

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

    if (state.theme === 'dopamine' && !reducedMotion) burst();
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
    saveProgress();
    flashHint(`${number} を出し直しました`);
  }

  /* ---------- 設定メニュー ---------- */

  function setMenuOpen(open) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
  }

  /* ---------- 全画面 ---------- */

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function syncFullscreenLabel() {
    fullscreenBtn.textContent = document.fullscreenElement ? '全画面を終了' : '全画面';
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
  }

  /* ---------- 紙吹雪 ---------- */

  const COLORS = ['#ff2fb3', '#26e7ff', '#b8ff38', '#ffd93d', '#ff7a3d', '#a06bff'];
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

  function burst() {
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
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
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

  autoIntervalSelect.addEventListener('change', saveSettings);

  resumeBtn.addEventListener('click', () => {
    const saved = loadProgress();
    if (!saved) {
      refreshResume();
      return;
    }

    const theme = saved.theme === 'simple' ? 'simple' : 'dopamine';
    form.querySelector(`input[name="theme"][value="${theme}"]`).checked = true;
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
    startInput.value = String(state.start);
    widthInput.value = String(state.end - state.start + 1);
    autoIntervalSelect.value = String(state.interval);
    updatePreview();
    refreshResume();
    clearFx();
  });

  themeBtn.addEventListener('click', () => {
    setTheme(state.theme === 'dopamine' ? 'simple' : 'dopamine');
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

  // 前回の範囲とモードを復元
  const saved = loadSettings();
  if (saved) {
    startInput.value = String(Math.min(9999, Math.max(0, saved.start)));
    widthInput.value = String(Math.min(MAX_CELLS, Math.max(2, saved.width)));
    if (saved.theme === 'simple' || saved.theme === 'dopamine') {
      form.querySelector(`input[name="theme"][value="${saved.theme}"]`).checked = true;
      setTheme(saved.theme);
    }
    if (typeof saved.selfStop === 'boolean') setSelfStop(saved.selfStop);
    if (INTERVALS.includes(saved.interval)) {
      autoIntervalSelect.value = String(saved.interval);
      state.interval = saved.interval;
    }
    updatePreview();
  }

  refreshResume();

  syncFullscreenLabel();
})();
