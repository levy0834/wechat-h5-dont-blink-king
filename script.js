const STORAGE_KEY = 'dont-blink-king-best-score-v1';

const ROUNDS = [
  { target: 3.0, tolerance: 0.18, multiplier: 1, label: '常规模式：别太自信，秒表会轻微乱速。' },
  { target: 2.96, tolerance: 0.12, multiplier: 1.35, label: '错觉模式：它会突然假减速一下。' },
  { target: 3.04, tolerance: 0.08, multiplier: 1.8, label: '翻倍模式：更难、更贪、更容易差 0.01 秒。' },
];

const state = {
  roundIndex: 0,
  totalScore: 0,
  bestScore: Number(localStorage.getItem(STORAGE_KEY) || 0),
  running: false,
  startTs: 0,
  displayTime: 0,
  rafId: 0,
  results: [],
};

const els = {
  screens: document.querySelectorAll('.screen'),
  startBtn: document.getElementById('start-btn'),
  readyBtn: document.getElementById('ready-btn'),
  stopBtn: document.getElementById('stop-btn'),
  restartBtn: document.getElementById('restart-btn'),
  copyBtn: document.getElementById('copy-btn'),
  roundLabel: document.getElementById('round-label'),
  scoreLabel: document.getElementById('score-label'),
  bestLabel: document.getElementById('best-label'),
  targetTime: document.getElementById('target-time'),
  ruleLabel: document.getElementById('rule-label'),
  timerReadout: document.getElementById('timer-readout'),
  feedbackLine: document.getElementById('feedback-line'),
  accuracyZone: document.getElementById('accuracy-zone'),
  accuracyMarker: document.getElementById('accuracy-marker'),
  timerPanel: document.getElementById('timer-panel'),
  titleRank: document.getElementById('title-rank'),
  finalScore: document.getElementById('final-score'),
  bestHit: document.getElementById('best-hit'),
  perfectCount: document.getElementById('perfect-count'),
  gradeLabel: document.getElementById('grade-label'),
  bestScoreResult: document.getElementById('best-score-result'),
  summaryText: document.getElementById('summary-text'),
  shareCard: document.getElementById('share-card'),
};

function formatTime(value) {
  return `${value.toFixed(2)}s`;
}

function switchScreen(id) {
  els.screens.forEach((screen) => {
    screen.classList.toggle('active', screen.id === id);
  });
}

function syncHud() {
  els.roundLabel.textContent = `${state.roundIndex + 1} / ${ROUNDS.length}`;
  els.scoreLabel.textContent = `${Math.round(state.totalScore)}`;
  els.bestLabel.textContent = `${Math.round(state.bestScore)}`;
}

function loadRound() {
  const round = ROUNDS[state.roundIndex];
  els.targetTime.textContent = formatTime(round.target);
  els.ruleLabel.textContent = round.label;
  els.feedbackLine.textContent = '准备好了就点开始，本轮别眨眼。';
  els.timerReadout.textContent = '0.00';
  els.accuracyMarker.style.left = '0%';

  const widthPercent = Math.max(6, round.tolerance * 100 / 1.2);
  const centerPercent = (round.target / 4.2) * 100;
  els.accuracyZone.style.width = `${widthPercent}%`;
  els.accuracyZone.style.left = `${Math.max(0, Math.min(100 - widthPercent, centerPercent - widthPercent / 2))}%`;

  syncHud();
}

function resetGame() {
  cancelAnimationFrame(state.rafId);
  state.roundIndex = 0;
  state.totalScore = 0;
  state.running = false;
  state.startTs = 0;
  state.displayTime = 0;
  state.results = [];
  els.readyBtn.disabled = false;
  els.stopBtn.disabled = true;
  loadRound();
  switchScreen('game-screen');
}

function computeWarpedTime(elapsed, roundIndex) {
  const seconds = elapsed / 1000;
  let warped = seconds;

  if (roundIndex >= 0) {
    warped += Math.sin(seconds * 6.4) * 0.015;
  }
  if (roundIndex >= 1) {
    warped += seconds > 1.18 && seconds < 1.48 ? -0.07 : 0;
    warped += seconds > 2.18 && seconds < 2.38 ? 0.05 : 0;
  }
  if (roundIndex >= 2) {
    warped += Math.sin(seconds * 14) * 0.028;
    warped += seconds > 2.75 ? (seconds - 2.75) * 0.08 : 0;
  }
  return Math.max(0, warped);
}

function maybeGlitch(seconds) {
  if (state.roundIndex === 0) return;
  const hotZone = state.roundIndex === 1
    ? (seconds > 1.16 && seconds < 1.5)
    : (seconds > 1.1 && seconds < 1.6) || (seconds > 2.72 && seconds < 3.1);

  if (hotZone && Math.random() < 0.12) {
    els.timerPanel.classList.remove('glitch');
    void els.timerPanel.offsetWidth;
    els.timerPanel.classList.add('glitch');
  }
}

function tick(now) {
  if (!state.running) return;
  const elapsed = now - state.startTs;
  const warped = computeWarpedTime(elapsed, state.roundIndex);
  state.displayTime = warped;
  els.timerReadout.textContent = warped.toFixed(2);

  const marker = Math.max(0, Math.min(100, (warped / 4.2) * 100));
  els.accuracyMarker.style.left = `${marker}%`;
  maybeGlitch(warped);

  if (warped >= 4.18) {
    stopRound(true);
    return;
  }
  state.rafId = requestAnimationFrame(tick);
}

function startRound() {
  if (state.running) return;
  state.running = true;
  state.startTs = performance.now();
  els.readyBtn.disabled = true;
  els.stopBtn.disabled = false;
  els.feedbackLine.textContent = '盯住它。别死数，它会演。';
  state.rafId = requestAnimationFrame(tick);
}

function evaluateRound(diff, tolerance, multiplier) {
  const abs = Math.abs(diff);
  if (abs <= 0.015) return { score: 180 * multiplier, label: '神之一按', perfect: true };
  if (abs <= 0.04) return { score: 140 * multiplier, label: '高手时刻', perfect: true };
  if (abs <= tolerance) {
    const ratio = 1 - abs / tolerance;
    return { score: (70 + ratio * 55) * multiplier, label: '还挺会装', perfect: false };
  }
  if (abs <= tolerance * 1.6) return { score: 26 * multiplier, label: '差一点就能吹牛了', perfect: false };
  return { score: 0, label: '翻车，纯靠自信', perfect: false };
}

function stopRound(forceTimeout = false) {
  if (!state.running) return;
  state.running = false;
  cancelAnimationFrame(state.rafId);
  els.stopBtn.disabled = true;

  const round = ROUNDS[state.roundIndex];
  const actual = state.displayTime;
  const diff = actual - round.target;
  const result = forceTimeout
    ? { score: 0, label: '看太久了，直接超时翻车', perfect: false }
    : evaluateRound(diff, round.tolerance, round.multiplier);

  state.totalScore += result.score;
  state.results.push({
    actual,
    target: round.target,
    diff,
    score: result.score,
    label: result.label,
    perfect: result.perfect,
  });

  const abs = Math.abs(diff);
  els.feedbackLine.textContent = forceTimeout
    ? `${result.label}（目标 ${formatTime(round.target)}，你放到了 ${formatTime(actual)}）`
    : `${result.label}｜你按在 ${formatTime(actual)}，偏差 ${abs.toFixed(3)}s`;

  syncHud();

  if (state.roundIndex < ROUNDS.length - 1) {
    state.roundIndex += 1;
    setTimeout(() => {
      els.readyBtn.disabled = false;
      loadRound();
    }, 1100);
  } else {
    finishGame();
  }
}

function getRank(score, perfectCount, bestAbs) {
  if (perfectCount >= 2 || score >= 360) return { title: '时间管理仙人', grade: 'S', summary: '你不是在按秒表，你是在驯服时间。' };
  if (score >= 260 || bestAbs <= 0.02) return { title: '卡点装逼大师', grade: 'A', summary: '你已经可以把战绩甩群里，然后假装随手按的。' };
  if (score >= 170) return { title: '差一点封神', grade: 'B', summary: '你的问题不是不会，是太想证明自己会。' };
  if (score >= 90) return { title: '时间错觉受害者', grade: 'C', summary: '你不是菜，你只是过分相信自己的节奏感。' };
  return { title: '乱按型选手', grade: 'D', summary: '你按的不是秒表，是情绪。' };
}

function buildShareText(rank, bestAbs) {
  const teasing = bestAbs <= 0.02
    ? '差一点就该被怀疑开挂了。'
    : bestAbs <= 0.05
      ? '已经够拿去群里嘚瑟了。'
      : '还得再来一把洗白。';

  return `我刚在《别眨眼：3秒装高手》打了 ${Math.round(state.totalScore)} 分，称号【${rank.title}】\n最准一击只差 ${bestAbs.toFixed(3)} 秒，${teasing}\n你也来试试，看看能不能把 3 秒按服。`;
}

function finishGame() {
  const bestHit = state.results.reduce((min, item) => Math.min(min, Math.abs(item.diff)), Infinity);
  const perfectCount = state.results.filter((item) => item.perfect).length;
  const rank = getRank(state.totalScore, perfectCount, bestHit);

  state.bestScore = Math.max(state.bestScore, Math.round(state.totalScore));
  localStorage.setItem(STORAGE_KEY, String(state.bestScore));

  els.titleRank.textContent = rank.title;
  els.finalScore.textContent = `${Math.round(state.totalScore)}`;
  els.bestHit.textContent = `${bestHit.toFixed(3)}s`;
  els.perfectCount.textContent = `${perfectCount}`;
  els.gradeLabel.textContent = rank.grade;
  els.bestScoreResult.textContent = `${state.bestScore}`;
  els.summaryText.textContent = rank.summary;
  els.shareCard.textContent = buildShareText(rank, bestHit);
  syncHud();
  switchScreen('result-screen');
}

async function copyShare() {
  const text = els.shareCard.textContent;
  try {
    await navigator.clipboard.writeText(text);
    els.copyBtn.textContent = '已复制，快去群里装一下';
  } catch {
    const input = document.createElement('textarea');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    els.copyBtn.textContent = '已复制，快去群里装一下';
  }
  setTimeout(() => {
    els.copyBtn.textContent = '复制战绩文案';
  }, 1800);
}

els.startBtn.addEventListener('click', resetGame);
els.readyBtn.addEventListener('click', startRound);
els.stopBtn.addEventListener('click', () => stopRound(false));
els.restartBtn.addEventListener('click', resetGame);
els.copyBtn.addEventListener('click', copyShare);

syncHud();
