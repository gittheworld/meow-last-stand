// ===== 遊戲設定：難度 / 波次 / 劇情 / 升級池 =====

export const ARENA_R = 42;          // 遊樂場半徑
export const TOTAL_WAVES = 10;
export const BOSS_WAVES = [5, 10];

export const DIFFICULTIES = {
  easy:      { name: '輕鬆', ico: '🌱', hp: 0.70, dmg: 0.55, spd: 0.90, rate: 0.75, xp: 1.25, score: 0.8,
               desc: '殭屍慢又脆，適合第一次當貓。死亡後可復活一次。' },
  normal:    { name: '普通', ico: '⚔️', hp: 1.00, dmg: 1.00, spd: 1.00, rate: 1.00, xp: 1.00, score: 1.0,
               desc: '標準難度：殭屍潮適中，適合初次上貓。' },
  hard:      { name: '困難', ico: '🔥', hp: 1.55, dmg: 1.35, spd: 1.12, rate: 1.30, xp: 0.90, score: 1.5,
               desc: '殭屍更硬更兇、湧現更快。跑位與搭配是關鍵。' },
  nightmare: { name: '噩夢', ico: '💀', hp: 2.40, dmg: 1.90, spd: 1.25, rate: 1.70, xp: 0.80, score: 2.5,
               desc: '黑色潮水。被碰到就是一個痛，只給極少回復。真貓限定。' },
};

// 每波：敵人組成與數量基底
// w=walker r=runner b=brute，其餘種類用全名 key
export const WAVES = [
  { comp: { w: 20, r: 8 },     msg: '牠們聞到罐頭的氣味了…這次是整條街！' },
  { comp: { w: 24, r: 12, wisp: 8 }, msg: '草叢間飄著大片橙色火光…鬼火自爆群！' },
  { comp: { w: 24, r: 14, bat: 14 },  msg: '天上傳來翅膀的聲音…蝙蝠群遮住了月亮！' },
  { comp: { w: 26, r: 14, wisp: 10, hand: 6 }, msg: '腳下的泥土到處在翻動…鬼手破土而出！' },
  { comp: { w: 18, r: 14, b: 5, wisp: 10, boss: 'boss_minor' }, msg: 'BOSS：暴走的金毛屍王帶著鬼火來了！' },
  { comp: { w: 30, r: 18, bat: 18, ghostdog: 8 }, msg: '犬哭聲由遠而近…幽靈犬群衝來了！' },
  { comp: { w: 30, r: 18, hand: 8, ghostdog: 10, sprite: 8, vampire: 3 }, msg: '粉紫光點中飄著斗篷身影…吸血鬼會吸血，別讓牠咬到！' },
  { comp: { w: 34, r: 22, bat: 22, ghostdog: 10, wisp: 12 }, msg: '殭屍潮開始暴動…天空全暗了！' },
  { comp: { w: 36, r: 24, ghostdog: 12, sprite: 12, hand: 8 }, msg: '最後衝刺了喵！四面八方的鬼影！' },
  { comp: { w: 32, r: 20, b: 8, ghostdog: 10, sprite: 10, vampire: 5, boss: 'boss_king' }, msg: 'BOSS：汪星殭屍之王率大軍降臨！！' },
];

export const STORY = {
  intro: [
    '喵星曆 3025 年。',
    '「汪星病毒」從地平線的盡頭蔓延而來，被咬到的動物都變成了渴望貓薄荷的殭屍。',
    '貓貓避難所是最後的堡壘，而今晚，守門的只有一隻橘貓——',
    '代号「麻糬」。体重 7.2 公斤，膽小 0 分，幹勁 100 分。',
    '撐過十波殭屍潮。為了罐頭，為了鏟屎官，為了家。',
  ].join('\n'),
  interlude: {
    5: '你擊倒了屍王先鋒！遠方傳來貓媽的掌聲。\n但真正的「汪星殭屍之王」正在甦醒——',
    10: '殭屍之王倒下了。地平線泛起魚子醬色的晨光。\n麻糬，你是傳說中的貓了。',
  },
};

// flyY=飛行高度 erratic/weave=飛行抖動 explode=接觸自爆 grab=破土抓取型
// drain=吸血 life=存活秒數後消散 xpDrop=掉落星屑倍數
export const ZOMBIE_TYPES = {
  walker: { hp: 18,  dmg: 8,  spd: 2.2, xp: 1.0, r: 0.55, model: 'zombie_walker', scale: 1.0,  name: '步行屍' },
  runner: { hp: 10,  dmg: 6,  spd: 4.6, xp: 1.2, r: 0.5,  model: 'zombie_runner', scale: 0.92, name: '奔襲屍' },
  brute:  { hp: 75,  dmg: 22, spd: 1.6, xp: 3.0, r: 0.9,  model: 'zombie_brute', scale: 1.35, name: '巨力屍' },
  wisp:     { hp: 9,   dmg: 12, spd: 4.0, xp: 1.2, r: 0.45, model: 'wisp', scale: 1.0, name: '鬼火', flyY: 1.6, explode: true },
  bat:      { hp: 5,   dmg: 6,  spd: 6.0, xp: 0.8, r: 0.4,  model: 'bat',  scale: 1.0, name: '蝙蝠', flyY: 2.2, erratic: true },
  sprite:   { hp: 16,  dmg: 8,  spd: 3.2, xp: 1.5, r: 0.45, model: 'sprite', scale: 1.0, name: '鬼妖精', flyY: 1.8, weave: true, xpDrop: 2 },
  ghostdog: { hp: 14,  dmg: 10, spd: 5.2, xp: 1.3, r: 0.6,  model: 'ghost_dog', scale: 1.0, name: '鬼狗' },
  hand:     { hp: 18,  dmg: 5,  spd: 0,   xp: 1.0, r: 0.55, model: 'ghost_hand', scale: 1.0, name: '鬼手', grab: true, life: 10 },
  vampire:  { hp: 58,  dmg: 14, spd: 3.0, xp: 3.0, r: 0.6,  model: 'vampire', scale: 1.0, name: '吸血鬼', drain: true },
  boss_minor: { hp: 700,  dmg: 30, spd: 1.9, xp: 40, r: 1.6, model: 'zombie_brute', scale: 2.4, name: '金毛屍王', boss: true, tint: 0xd8a24a },
  boss_king:  { hp: 2000, dmg: 42, spd: 2.2, xp: 90, r: 2.0, model: 'zombie_brute', scale: 3.2, name: '汪星殭屍之王', boss: true, tint: 0xb04aff },
};

// ===== 武器 =====
export const WEAPONS = {
  yarn: {
    id: 'yarn', ico: '🧶', name: '毛線球砲', color: 0xff8fb3, desc: '彈射毛線球，命中自動彈跳。',
    maxLv: 6, base: { dmg: 12, rate: 0.55, speed: 26, count: 1, pierce: 0 },
    perLv: [
      ['傷害 +35%', s => s.dmg *= 1.35],
      ['彈數 +1', s => s.count += 1],
      ['射速 +22%', s => s.rate *= 0.78],
      ['傷害 +35%', s => s.dmg *= 1.35],
      ['彈數 +1・穿透 +1', s => { s.count += 1; s.pierce += 1; }],
    ],
  },
  laser: {
    id: 'laser', ico: '🔦', name: '鐳射貓眼', color: 0xff3d5e, desc: '貫穿一切的紅色鐳射光束。',
    maxLv: 6, base: { dmg: 22, rate: 1.5, speed: 0, count: 1, pierce: 99 },
    perLv: [
      ['傷害 +40%', s => s.dmg *= 1.4],
      ['寬度 +25%', s => s.count *= 1.25],
      ['冷卻 -22%', s => s.rate *= 0.78],
      ['傷害 +40%', s => s.dmg *= 1.4],
      ['雙光束', s => s.count += 1],
    ],
  },
  mortar: {
    id: 'mortar', ico: '🥾', name: '毛球迫擊砲', color: 0x9dff6e, desc: '拋射大毛球，落地範圍爆炸。',
    maxLv: 6, base: { dmg: 34, rate: 2.2, radius: 3.2, count: 1 },
    perLv: [
      ['傷害 +35%', s => s.dmg *= 1.35],
      ['範圍 +30%', s => s.radius *= 1.3],
      ['彈數 +1', s => s.count += 1],
      ['冷卻 -25%', s => s.rate *= 0.75],
      ['傷害 +45%', s => s.dmg *= 1.45],
    ],
  },
  storm: {
    id: 'storm', ico: '🌿', name: '貓薄荷風暴', color: 0x6effc9, desc: '環繞自身的貓薄荷領域，持續傷害。',
    maxLv: 6, base: { dmg: 9, rate: 0.45, radius: 4.5 },
    perLv: [
      ['半徑 +25%', s => s.radius *= 1.25],
      ['傷害 +35%', s => s.dmg *= 1.35],
      ['半徑 +25%', s => s.radius *= 1.25],
      ['傷害 +35%・tick 加快', s => { s.dmg *= 1.35; s.rate *= 0.8; }],
      ['雙層風暴', s => s.radius *= 1.3],
    ],
  },
  tuna: {
    id: 'tuna', ico: '🐟', name: '鮪魚飛彈', color: 0xffb84d, desc: '自動追蹤最接近的獵物。',
    maxLv: 6, base: { dmg: 45, rate: 2.6, speed: 16, count: 1 },
    perLv: [
      ['傷害 +40%', s => s.dmg *= 1.4],
      ['飛彈 +1', s => s.count += 1],
      ['追蹤速度 +30%', s => s.speed *= 1.3],
      ['傷害 +40%', s => s.dmg *= 1.4],
      ['飛彈 +1・範圍爆炸', s => { s.count += 1; s.boom = 2.6; }],
    ],
  },
  blade: {
    id: 'blade', ico: '🌀', name: '貓爪旋刃', color: 0x5effc0, desc: '擲出回旋刃盤，去程回程都割傷殭屍。',
    maxLv: 6, base: { dmg: 26, rate: 2.0, speed: 15, count: 1, radius: 0.9 },
    perLv: [
      ['傷害 +40%', s => s.dmg *= 1.4],
      ['刃盤 +1', s => s.count += 1],
      ['飛行與回收速度 +30%', s => s.speed *= 1.3],
      ['傷害 +40%', s => s.dmg *= 1.4],
      ['半徑 +50%・傷害 +30%', s => { s.radius *= 1.5; s.dmg *= 1.3; }],
    ],
  },
  meteor: {
    id: 'meteor', ico: '☄️', name: '貓砂隕石', color: 0xff8a3d, desc: '隕石轟炸殭屍最密集處，落地範圍爆炸。',
    maxLv: 6, base: { dmg: 60, rate: 3.4, radius: 4.5, count: 1 },
    perLv: [
      ['傷害 +35%', s => s.dmg *= 1.35],
      ['範圍 +25%', s => s.radius *= 1.25],
      ['冷卻 -20%', s => s.rate *= 0.8],
      ['同時 +1 顆', s => s.count += 1],
      ['傷害 +50%', s => s.dmg *= 1.5],
    ],
  },
};

// ===== 被動技能 =====
export const PASSIVES = [
  { id: 'atkspd',  ico: '⚡', name: '貓速反射', max: 5, desc: '所有武器射速 +14%', apply: p => p.atkSpeed *= 1.14 },
  { id: 'movespd', ico: '🐾', name: '肉墊跑鞋', max: 5, desc: '移動速度 +10%', apply: p => p.moveSpeed *= 1.10 },
  { id: 'maxhp',   ico: '❤️', name: '小魚乾体质', max: 5, desc: '最大生命 +25，並立刻回復', apply: p => { p.maxHp += 25; p.hp = Math.min(p.maxHp, p.hp + 25); } },
  { id: 'regen',   ico: '🥛', name: '溫牛奶療法', max: 5, desc: '每秒回復 +0.8 HP', apply: p => p.regen += 0.8 },
  { id: 'crit',    ico: '🎯', name: '獵手直覺', max: 5, desc: '暴擊率 +7%', apply: p => p.crit += 0.07 },
  { id: 'critdmg', ico: '💥', name: '致命肉球', max: 5, desc: '暴擊傷害 +30%', apply: p => p.critDmg += 0.3 },
  { id: 'pickup',  ico: '🧲', name: '貓鼻感知', max: 4, desc: '經驗吸取範圍 +35%', apply: p => p.pickupR *= 1.35 },
  { id: 'dashcd',  ico: '💨', name: '液態貓身', max: 4, desc: '衝刺冷卻 -16%', apply: p => p.dashCd *= 0.84 },
  { id: 'armor',   ico: '🛡️', name: '厚實冬毛', max: 5, desc: '受到的傷害 -9%', apply: p => p.armor += 0.09 },
  { id: 'leech',   ico: '🩸', name: '舔毛回複', max: 4, desc: '造成伤害的 2% 轉為生命', apply: p => p.leech += 0.02 },
  { id: 'thorns',  ico: '📡', name: '靜電呼嚕', max: 4, desc: '每 4 秒放出電擊波（可疊加）', apply: p => p.thorns += 1 },
  { id: 'xpup',    ico: '⭐', name: '好學小貓', max: 4, desc: '經驗獲得 +18%', apply: p => p.xpGain *= 1.18 },
  { id: 'meow',    ico: '📢', name: '怒喵音波', max: 4, desc: '每 6 秒以自身為中心放出音波，傷害並強擊退（可疊加）', apply: p => p.meow += 1 },
  { id: 'burn',    ico: '🔥', name: '灼熱抓痕', max: 4, desc: '命中附加燃燒：3 秒內持續傷害（可疊加）', apply: p => p.burn += 1 },
  { id: 'execute', ico: '⚔️', name: '致命咬喉', max: 4, desc: '血量過低的殭屍被你直接咬死（可疊加）', apply: p => p.execute += 1 },
];

// 升級時各選項的權重
export function upgradeWeights(state) {
  const w = [];
  for (const wid in WEAPONS) {
    const owned = state.weapons[wid];
    if (owned && owned.lv < WEAPONS[wid].maxLv) w.push({ type: 'weapon', id: wid, weight: 10 });
    else if (!owned && Object.keys(state.weapons).length < 6 && state.level >= 3) w.push({ type: 'weapon', id: wid, weight: 6 });
  }
  for (const p of PASSIVES) {
    const lv = state.passives[p.id] || 0;
    if (lv < p.max) w.push({ type: 'passive', id: p.id, weight: 8 });
  }
  return w;
}

export const xpNeeded = lv => Math.round(9 * Math.pow(lv, 1.45) + 12);
