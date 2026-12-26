// ===== UI 主控制器 =====
import { Game } from './game.js';
import { DIFFICULTIES, STORY, TOTAL_WAVES, ZOMBIE_TYPES } from './config.js';
import { drawResult } from './results.js';

const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add('touch');

// ---------- 畫面切換 ----------
const SCREENS = ['loading', 'menu', 'story', 'levelup', 'pause', 'result', 'help'];
function show(id) {
  SCREENS.forEach(s => $('#' + s).classList.toggle('show', s === id));
  $('#hud').classList.toggle('on', id === null);
}

// ---------- 品質 ----------
let quality = localStorage.getItem('mls-q') || 'auto';
const autoQ = () => (isTouch || navigator.hardwareConcurrency <= 4) ? 'low' : 'high';
const qLabel = { auto: '自動', high: '精緻', low: '流暢' };
$('#btn-quality').textContent = `✨ 畫質：${qLabel[quality]}`;
$('#btn-quality').onclick = () => {
  quality = quality === 'auto' ? 'high' : quality === 'high' ? 'low' : 'auto';
  localStorage.setItem('mls-q', quality);
  location.reload();
};

// ---------- Game 初始化 ----------
const game = new Game($('#game'), {
  quality: quality === 'auto' ? autoQ() : quality,
  onUi: {
    onLevelUp: choices => { luQueue.push(choices); showLu(); },
    onWaveStart: (n, msg) => {
      banner(`第 ${n} 波`, msg);
    },
    onWaveClear: n => {
      toast(`✅ 第 ${n} 波肅清！`);
      const inter = STORY.interlude[n];
      if (inter && n < TOTAL_WAVES) {
        game.state = 'paused';
        pendingStory = inter;
        $('#story-chapter').textContent = `第 ${n} 波後日誌`;
        $('#story-text').textContent = inter;
        show('story');
        storyAfter = () => { show(null); game.state = 'play'; };
      }
    },
    onBoss: z => { bossRef = z; },
    onToast: msg => toast(msg),
    onGameOver: res => finish(res),
  },
});
let bossRef = null, pendingStory = null, storyAfter = null;
window.__game = game; // debug / 測試用

// ---------- 載入 ----------
game.loadAssets((p, name) => {
  $('#load-fill').style.width = (p * 100).toFixed(0) + '%';
  $('#load-text').textContent = `載入「${name}」…`;
}).then(() => {
  setTimeout(() => show('menu'), 350);
}).catch(err => {
  console.error(err);
  $('#load-text').textContent = '❌ 載入失敗：' + err.message + '（請用本地伺服器開啟）';
});

// ---------- 主迴圈 ----------
let last = performance.now();
function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  game.update(dt);
  game.render();
  updateHud();
}
requestAnimationFrame(loop);

function updateHud() {
  if (game.state === 'boot' || !game.player) return;
  const p = game.player, st = game.stats;
  $('#hp-fill').style.width = (p.hp / p.maxHp * 100) + '%';
  $('#hp-text').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  $('#xp-fill').style.width = (p.xp / p.xpNext * 100) + '%';
  $('#lv-text').textContent = 'Lv.' + p.level;
  $('#time-text').textContent = `${Math.floor(st.time / 60)}:${String(Math.floor(st.time % 60)).padStart(2, '0')}`;
  $('#kill-text').textContent = st.killsTotal;
  const w = game.wave || 0;
  $('#wave-text').textContent = w ? `第 ${w} / ${TOTAL_WAVES} 波` : '準備戰鬥…';
  $('#wave-sub').textContent = game.waveState === 'intermission'
    ? `下一波 ${Math.ceil(game.waveT)} 秒後`
    : `剩餘殭屍 ${game.zombies.length + game.waveQueue.length}`;
  const bw = $('#boss-bar-wrap');
  if (bossRef && bossRef.hp > 0) {
    bw.classList.remove('hidden');
    $('#boss-name').textContent = '👑 ' + ZOMBIE_TYPES[bossRef.type].name;
    $('#boss-fill').style.width = (bossRef.hp / bossRef.maxHp * 100) + '%';
  } else bw.classList.add('hidden');
  // 技能按鈕冷卻
  setCd('#btn-dash .cd', p.dashCdT / p.dashCd);
  setCd('#btn-spin .cd', p.spinCdT / p.spinCd);
}
function setCd(sel, f) {
  const el = $(sel); if (el) el.style.transform = `scaleY(${Math.max(0, Math.min(1, f))})`;
}

// ---------- 橫幅 / 提示 ----------
function banner(main, sub) {
  const b = $('#banner');
  b.innerHTML = `${main}<div style="font-size:.45em;color:#ffb84d;letter-spacing:.1em;margin-top:6px">${sub || ''}</div>`;
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}
function toast(msg) {
  const d = document.createElement('div');
  d.className = 'toast'; d.textContent = msg;
  $('#toasts').appendChild(d);
  setTimeout(() => d.remove(), 2500);
}

// ---------- 難度選擇 ----------
let curDiff = 'normal';
$$('.diff-btn').forEach(b => b.onclick = () => {
  $$('.diff-btn').forEach(x => x.classList.remove('sel'));
  b.classList.add('sel');
  curDiff = b.dataset.diff;
  $('#diff-desc').textContent = DIFFICULTIES[curDiff].desc;
});

// ---------- 開始流程 ----------
$('#btn-start').onclick = () => {
  $('#story-chapter').textContent = '序章 · 最後的守門貓';
  $('#story-text').textContent = STORY.intro;
  show('story');
  storyAfter = () => {
    show(null);
    const diff = { ...DIFFICULTIES[curDiff], id: curDiff };
    bossRef = null;
    game.start(diff);
    banner('開戰喵！', '撐過 ' + TOTAL_WAVES + ' 波殭屍潮');
  };
};
$('#btn-story-next').onclick = () => { const f = storyAfter; storyAfter = null; f && f(); };

$('#btn-help').onclick = () => show('help');
$('#btn-help-close').onclick = () => show(game.state === 'play' ? null : 'menu');

// ---------- 升級選單 ----------
let luQueue = [], luShown = false;
function showLu() {
  if (luShown || !luQueue.length) return;
  luShown = true;
  const box = $('#lu-cards'); box.innerHTML = '';
  luQueue[0].forEach((c, i) => {
    const el = document.createElement('div');
    el.className = 'lu-card' + (c.isNew ? ' new' : '');
    el.innerHTML = `${c.isNew ? '<i class="tag-new">NEW</i>' : ''}
      <div class="ico">${c.ico}</div><div class="nm">${c.name}</div>
      <div class="lv">${c.lv}</div><div class="ds">${c.desc}</div>`;
    el.onclick = () => {
      luQueue.shift(); luShown = false;
      game.applyUpgrade(c);
      if (luQueue.length) { showLu(); game.state = 'levelup'; }
      else show(null);
    };
    box.appendChild(el);
  });
  show('levelup');
}

// ---------- 暫停 ----------
function pauseGame() {
  if (game.state !== 'play') return;
  game.state = 'paused'; show('pause');
}
function resumeGame() {
  if (game.state !== 'paused') return;
  show(null); game.state = 'play'; last = performance.now();
}
$('#btn-pause').onclick = pauseGame;
$('#btn-resume').onclick = resumeGame;
$('#btn-quit').onclick = () => { game.state = 'over'; show('menu'); };
addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (game.state === 'play') pauseGame(); else if (game.state === 'paused') resumeGame();
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

// ---------- 鍵盤 ----------
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { game.input.dash = true; e.preventDefault(); }
  if (e.code === 'KeyE') game.input.spin = true;
});
addEventListener('keyup', e => keys[e.code] = false);
function pollKeys() {
  if (game.state !== 'play') return;
  if (isTouch) return;
  let x = 0, z = 0;
  if (keys.KeyW || keys.ArrowUp) z -= 1;
  if (keys.KeyS || keys.ArrowDown) z += 1;
  if (keys.KeyA || keys.ArrowLeft) x -= 1;
  if (keys.KeyD || keys.ArrowRight) x += 1;
  game.input.mx = x; game.input.my = z;
}
setInterval(pollKeys, 16);

// ---------- 觸控搖桿 ----------
const stickZone = $('#stick-zone'), base = $('#stick-base'), knob = $('#stick-knob');
let stickId = null, sx0 = 0, sy0 = 0;
stickZone.addEventListener('pointerdown', e => {
  stickId = e.pointerId; sx0 = e.clientX; sy0 = e.clientY;
  base.style.display = 'block'; knob.style.display = 'block';
  base.style.left = sx0 + 'px'; base.style.top = sy0 + 'px';
  knob.style.left = sx0 + 'px'; knob.style.top = sy0 + 'px';
  e.preventDefault();
});
stickZone.addEventListener('pointermove', e => {
  if (e.pointerId !== stickId) return;
  let dx = e.clientX - sx0, dy = e.clientY - sy0;
  const len = Math.hypot(dx, dy), max = 52;
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  knob.style.left = sx0 + dx + 'px'; knob.style.top = sy0 + dy + 'px';
  game.input.mx = dx / max; game.input.my = dy / max;
});
const stickEnd = e => {
  if (e.pointerId !== stickId) return;
  stickId = null; game.input.mx = 0; game.input.my = 0;
  base.style.display = 'none'; knob.style.display = 'none';
};
stickZone.addEventListener('pointerup', stickEnd);
stickZone.addEventListener('pointercancel', stickEnd);
$('#btn-dash').addEventListener('pointerdown', e => { game.input.dash = true; e.preventDefault(); });
$('#btn-spin').addEventListener('pointerdown', e => { game.input.spin = true; e.preventDefault(); });

// ---------- 結算 ----------
let lastCanvas = null;
function finish(res) {
  lastCanvas = drawResult(res);
  const url = lastCanvas.toDataURL('image/png');
  $('#result-img').src = url;
  $('#result-title').textContent = res.victory ? '🏆 喵星之光！' : '💀 貓生艱難…';
  $('#result-title').style.color = res.victory ? '#7ef0a0' : '#ff5d7a';
  const st = res.stats;
  $('#result-sub').textContent =
    `${res.diff.name}難度 · 撐到第 ${st.waveReached} 波 · 擊殺 ${st.killsTotal} · 等級 ${res.player.level} · 評級 ${res.grade}`;
  setTimeout(() => { show('result'); $('#hud').classList.remove('on'); }, 600);
}
$('#btn-download').onclick = () => {
  const a = document.createElement('a');
  a.download = `meow-last-stand-${Date.now()}.png`;
  a.href = lastCanvas.toDataURL('image/png');
  a.click();
};
$('#btn-share').onclick = async () => {
  try {
    const blob = await new Promise(r => lastCanvas.toBlob(r, 'image/png'));
    const file = new File([blob], 'meow-result.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: '喵星最後防線戰績',
        text: `我拿到了 ${game.result.grade} 評級！分數 ${game.result.score}！` });
    } else {
      await navigator.clipboard.writeText(`【喵星最後防線】我拿到了 ${game.result.grade} 評級！分數 ${game.result.score}！`);
      toast('📋 成績文字已複製！');
    }
  } catch { /* 使用者取消 */ }
};
$('#btn-retry').onclick = () => {
  const diff = { ...DIFFICULTIES[curDiff], id: curDiff };
  bossRef = null;
  game.start(diff);
  banner('再戰喵！', '撐過 ' + TOTAL_WAVES + ' 波殭屍潮');
};
$('#btn-menu').onclick = () => show('menu');
