// ===== 結算成績圖產生器 =====
import { ZOMBIE_TYPES, WEAPONS } from './config.js';

const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const rrp = (x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};
let ctx;

export function drawResult(res) {
  const W = 1280, H = 720;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  ctx = cv.getContext('2d');
  const st = res.stats;

  // ---- 背景 ----
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1c1440'); bg.addColorStop(0.55, '#141027'); bg.addColorStop(1, '#241226');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // 星星
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5) % W, y = (i * 89.3) % (H * 0.5);
    ctx.globalAlpha = 0.12 + (i % 5) * 0.06;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // 光暈
  const glow = ctx.createRadialGradient(W * 0.82, H * 0.28, 10, W * 0.82, H * 0.28, 300);
  glow.addColorStop(0, res.victory ? 'rgba(255,184,77,.28)' : 'rgba(255,93,122,.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

  // ---- 標題列 ----
  ctx.fillStyle = '#ffb84d';
  ctx.font = '900 26px system-ui';
  ctx.textBaseline = 'top';
  ctx.fillText('🐱 喵星最後防線 · 戰績報告', 56, 44);
  ctx.fillStyle = '#b9b0e0'; ctx.font = '600 18px system-ui';
  ctx.fillText(`${res.diff.ico} ${res.diff.name} (${res.diff.id.toUpperCase()}) · 第 ${st.waveReached}/10 波 · ${fmtTime(st.time)}`, 56, 82);

  // ---- 勝負 + 分數 ----
  ctx.font = '900 56px system-ui';
  ctx.fillStyle = res.victory ? '#7ef0a0' : '#ff5d7a';
  ctx.fillText(res.victory ? '🏆 守住了！' : '💀 貓倒了…', 56, 132);
  ctx.font = '900 30px system-ui'; ctx.fillStyle = '#f5f1ff';
  ctx.fillText(`总分 ${res.score.toLocaleString()}`, 56, 206);

  // ---- 等級徽章 ----
  const gx = W - 210, gy = 110;
  const gc = { S: '#ffd23d', A: '#7ef0a0', B: '#59d8ff', C: '#b9b0e0', D: '#8a81b5' }[res.grade];
  ctx.save();
  ctx.translate(gx + 80, gy + 80);
  ctx.rotate(Math.sin(Date.now() / 9000) * 0.02);
  const badge = ctx.createLinearGradient(-80, -80, 80, 80);
  badge.addColorStop(0, gc); badge.addColorStop(1, '#ffffff22');
  ctx.globalAlpha = 0.16; ctx.fillStyle = gc;
  ctx.beginPath(); ctx.arc(0, 0, 96, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = gc; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 78, 0, 7); ctx.stroke();
  ctx.fillStyle = gc; ctx.font = '900 110px system-ui';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(res.grade, 0, 6);
  ctx.restore();
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';

  // ---- 統計卡片 ----
  const cards = [
    ['💀 擊殺', String(st.killsTotal)],
    ['🔰 等級', `Lv.${res.player.level}`],
    ['⚔️ 總傷害', Math.round(st.dmgDealt).toLocaleString()],
    ['🛡️ 承傷', Math.round(st.dmgTaken).toLocaleString()],
    ['🔥 最大連殺', `x${st.maxCombo}`],
    ['👑 BOSS 擊殺', String(st.bossKills)],
  ];
  const cw = 186, ch = 92, gap = 16, x0 = 56, y0 = 280;
  cards.forEach((c, i) => {
    const x = x0 + (i % 3) * (cw + gap), y = y0 + Math.floor(i / 3) * (ch + gap);
    ctx.fillStyle = '#ffffff0d'; rrp(x, y, cw, ch, 14); ctx.fill();
    ctx.strokeStyle = '#ffffff1a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#b9b0e0'; ctx.font = '600 16px system-ui'; ctx.fillText(c[0], x + 16, y + 14);
    ctx.fillStyle = '#f5f1ff'; ctx.font = '900 30px system-ui'; ctx.fillText(c[1], x + 16, y + 44);
  });

  // ---- 怪物擊殺分布（兩列排版，容納全部種類）----
  const bx = 56, by = 500;
  ctx.fillStyle = '#b9b0e0'; ctx.font = '800 17px system-ui';
  ctx.fillText('🧟 怪物擊殺分布', bx, by);
  const types = ['walker', 'runner', 'brute', 'wisp', 'bat', 'sprite',
                 'ghostdog', 'hand', 'vampire', 'boss_minor', 'boss_king'];
  const maxK = Math.max(1, ...types.map(t => st.kills[t] || 0));
  types.forEach((t, i) => {
    const col = i < 6 ? 0 : 1, row = i % 6;
    const x = bx + col * 300, y = by + 30 + row * 26;
    const k = st.kills[t] || 0;
    const isBoss = ZOMBIE_TYPES[t].boss;
    ctx.fillStyle = '#8a81b5'; ctx.font = '600 13px system-ui';
    ctx.fillText(ZOMBIE_TYPES[t].name, x, y + 2);
    const bw = 130, f = k / maxK;
    ctx.fillStyle = '#ffffff10'; rrp(x + 90, y, bw, 15, 7); ctx.fill();
    if (k > 0) {
      const g2 = ctx.createLinearGradient(x + 90, 0, x + 90 + bw, 0);
      g2.addColorStop(0, isBoss ? '#b04aff' : '#76d94a'); g2.addColorStop(1, isBoss ? '#ff7ab8' : '#c8ff8a');
      ctx.fillStyle = g2; rrp(x + 90, y, Math.max(14, bw * f), 15, 7); ctx.fill();
    }
    ctx.fillStyle = '#f5f1ff'; ctx.font = '800 13px system-ui';
    ctx.fillText(String(k), x + 98 + bw, y + 1);
  });

  // ---- 構築（武器+被動）----
  const ux = 640, uy = 500;
  ctx.fillStyle = '#b9b0e0'; ctx.font = '800 17px system-ui';
  ctx.fillText('✨ 本局構築', ux, uy);
  const ups = st.upgrades.slice(0, 10);
  ctx.font = '600 16px system-ui'; ctx.fillStyle = '#f0ebff';
  const lines = [];
  for (let i = 0; i < ups.length; i += 2) {
    lines.push(ups.slice(i, i + 2).map(u => `${u.ico} ${u.name}`).join('　'));
  }
  lines.slice(0, 7).forEach((l, i) => ctx.fillText(l, ux, uy + 34 + i * 26));
  if (!ups.length) ctx.fillText('（還沒拿到任何強化）', ux, uy + 34);

  // ---- 武器列 ----
  const wy = uy - 150;
  ctx.fillStyle = '#b9b0e0'; ctx.font = '800 17px system-ui';
  ctx.fillText('🎒 武器', 700, wy);
  let wx = 700;
  for (const wid in res.player.weapons) {
    const wd = WEAPONS[wid], lv = res.player.weapons[wid].lv;
    ctx.fillStyle = '#ffffff10'; rrp(wx, wy + 30, 96, 66, 12); ctx.fill();
    ctx.strokeStyle = '#ffb84d55'; ctx.stroke();
    ctx.font = '34px system-ui'; ctx.fillText(wd.ico, wx + 12, wy + 38);
    ctx.fillStyle = '#ffb84d'; ctx.font = '800 14px system-ui';
    ctx.fillText(`Lv.${lv}`, wx + 56, wy + 48);
    ctx.fillStyle = '#b9b0e0'; ctx.font = '600 12px system-ui';
    ctx.fillText(wd.name, wx + 10, wy + 72);
    ctx.fillStyle = '#f0ebff';
    wx += 108;
  }

  // ---- 頁腳 ----
  ctx.fillStyle = '#7f76ad'; ctx.font = '600 15px system-ui';
  const d = new Date();
  ctx.fillText(`喵星曆 ${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')} · Meow Last Stand · 點連結就能玩`, 56, H - 44);

  return cv;
}
