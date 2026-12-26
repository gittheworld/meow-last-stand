// ===== 喵星最後防線 — 核心遊戲引擎 =====
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ARENA_R, TOTAL_WAVES, BOSS_WAVES, WAVES, ZOMBIE_TYPES, WEAPONS, PASSIVES,
         upgradeWeights, xpNeeded } from './config.js';

const V = new THREE.Vector3();
const V2 = new THREE.Vector3();
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- canvas 貼圖產生器 ----------
function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d').createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  const x = c.getContext('2d'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); return t;
}
function makeGroundTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = '#2a3d22'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const l = 22 + Math.random() * 30;
    x.fillStyle = `hsl(${95 + Math.random() * 30}, ${28 + Math.random() * 18}%, ${l * 0.42}%)`;
    x.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  for (let i = 0; i < 60; i++) { // dirt patches
    x.fillStyle = `rgba(70,52,34,${0.05 + Math.random() * 0.1})`;
    x.beginPath(); x.arc(Math.random() * S, Math.random() * S, 20 + Math.random() * 70, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeYarnTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#ff8fb3'; x.fillRect(0, 0, 128, 64);
  x.strokeStyle = '#e0507f'; x.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    x.beginPath();
    for (let t = 0; t < 12; t++) x.lineTo(i * 10 + Math.sin(t * 1.2) * 6, t * 6);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeTextSprite(txt, color, size = 44) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const x = c.getContext('2d');
  x.font = `900 ${size}px system-ui`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.85)';
  x.strokeText(txt, 128, 48); x.fillStyle = color; x.fillText(txt, 128, 48);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Game {
  constructor(canvas, { quality = 'high', onUi = {} } = {}) {
    this.canvas = canvas;
    this.quality = quality;
    this.ui = onUi;
    this.isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || 'ontouchstart' in window;
    this.input = { mx: 0, my: 0, dash: false, spin: false };
    this.state = 'boot'; // boot|play|levelup|paused|over
    this.models = {};
    this._glowTex = makeGlowTexture();
    this._yarnTex = makeYarnTexture();
    this._lowFrames = 0;
    this._initRenderer();
    this._initScene();
  }

  // ================= 渲染器 / 場景 =================
  _initRenderer() {
    const r = this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: this.quality === 'high' && !this.isMobile, powerPreference: 'high-performance',
    });
    r.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'high' ? 2 : 1.25));
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.32;
    addEventListener('resize', () => {
      r.setSize(innerWidth, innerHeight);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.composer?.setSize(innerWidth, innerHeight);
    });
  }

  _initScene() {
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(0x0d0a1e);
    s.fog = new THREE.FogExp2(0x0d0a1e, 0.0115);

    const cam = this.camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 400);
    cam.position.set(0, 18, 13);
    cam.lookAt(0, 0, 0);

    // 月光
    const hemi = new THREE.HemisphereLight(0x5058a0, 0x2a2018, 1.3);
    s.add(hemi);
    const moon = new THREE.DirectionalLight(0xaab8ff, 2.4);
    moon.position.set(-30, 45, -20);
    moon.castShadow = true;
    const sz = this.quality === 'high' ? 2048 : 1024;
    moon.shadow.mapSize.set(sz, sz);
    const d = 55;
    Object.assign(moon.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 5, far: 130 });
    moon.shadow.bias = -0.0004;
    moon.shadow.camera.updateProjectionMatrix();
    s.add(moon);

    // 月亮本體
    const moonBall = new THREE.Mesh(
      new THREE.SphereGeometry(6, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xe8ecff }));
    moonBall.position.set(-120, 70, -160); s.add(moonBall);
    const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this._glowTex, color: 0xaab8ff, transparent: true, opacity: 0.5, depthWrite: false }));
    moonGlow.scale.set(60, 60, 1); moonGlow.position.copy(moonBall.position); s.add(moonGlow);

    // 星空
    const starGeo = new THREE.BufferGeometry();
    const sp = [];
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 0.45 + 0.05, R = 260;
      sp.push(Math.cos(a) * Math.cos(b) * R, Math.sin(b) * R + 10, Math.sin(a) * Math.cos(b) * R);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    s.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xccd4ff, size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.8 })));

    // 地面
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(78, 64),
      new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; s.add(ground);

    // 結界光環
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_R - 0.35, ARENA_R, 128),
      new THREE.MeshBasicMaterial({ color: 0x59d8ff, transparent: true, opacity: 0.35,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; s.add(ring);
    this.ringMesh = ring;

    // 道具場景（載入後摆放）
    this._propGroups = [];
    // 特效群組
    this.fxGroup = new THREE.Group(); s.add(this.fxGroup);
    this.projGroup = new THREE.Group(); s.add(this.projGroup);
    this.mobGroup = new THREE.Group(); s.add(this.mobGroup);

    // Bloom（高畫質）
    if (this.quality === 'high') {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(s, cam));
      const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.85, 0.82);
      this.composer.addPass(bloom);
      this.composer.addPass(new OutputPass());
      this.bloom = bloom;
    }
  }

  async loadAssets(onProgress) {
    const files = ['cat', 'zombie_walker', 'zombie_runner', 'zombie_brute',
                   'ghost_dog', 'vampire', 'ghost_hand',
                   'tree', 'rock', 'grass', 'fence', 'lamp', 'crate'];
    const loader = new GLTFLoader();
    let done = 0;
    for (const f of files) {
      const gltf = await new Promise((res, rej) =>
        loader.load(`assets/models/${f}.glb`, res, undefined, rej));
      const root = gltf.scene || gltf.scenes[0];
      root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
      this.models[f] = root;
      onProgress(++done / files.length, f);
    }
    this._buildProcMonsters();
    this._buildProps();
  }

  // 程序化飛行怪：鬼火 / 蝙蝠 / 鬼妖精
  _buildProcMonsters() {
    const glow = (c, e, i) => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: i, roughness: 0.4 });
    const wisp = new THREE.Group();
    wisp.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), glow(0xffb347, 0xff7a1a, 1.4)));
    const wcore = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff3c0 }));
    wisp.add(wcore);
    this.models.wisp = wisp;
    const bat = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x241a2e, roughness: 0.85 });
    const bb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), dark);
    bb.scale.set(1, 1, 1.3); bat.add(bb);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x1a1224, roughness: 0.9 }));
      wing.position.set(sx * 0.42, 0.02, 0);
      wing.name = sx < 0 ? 'wing_l' : 'wing_r';
      bat.add(wing);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), dark);
      ear.position.set(sx * 0.12, 0.18, 0.1); bat.add(ear);
    }
    const eyem = new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff2020, emissiveIntensity: 2 });
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyem);
      e.position.set(sx * 0.09, 0.03, 0.3); bat.add(e);
    }
    this.models.bat = bat;
    const sp = new THREE.Group();
    sp.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), glow(0xff8ae2, 0xd050ff, 1.3)));
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.045, 8, 24), glow(0xffc0f0, 0xff60d0, 1.6));
    halo.rotation.x = Math.PI / 2; halo.name = 'halo'; sp.add(halo);
    this.models.sprite = sp;
  }

  _buildProps() {
    const s = this.scene, M = this.models;
    const place = (model, x, z, ry, sc = 1) => {
      const o = model.clone(true);
      o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(sc);
      s.add(o); return o;
    };
    // 四周燈柱
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const x = Math.cos(a) * (ARENA_R - 1), z = Math.sin(a) * (ARENA_R - 1);
      place(M.lamp, x, z, -a);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this._glowTex, color: 0xffc070, transparent: true, opacity: 0.65, depthWrite: false,
        blending: THREE.AdditiveBlending }));
      gl.scale.set(14, 14, 1); gl.position.set(x, 4.2, z); s.add(gl);
      const pl = new THREE.PointLight(0xffb060, 60, 30, 1.8);
      pl.position.set(x, 4, z); s.add(pl);
    }
    // 外圈柵欄
    const nF = 26;
    for (let i = 0; i < nF; i++) {
      const a = i / nF * Math.PI * 2;
      place(M.fence, Math.cos(a) * (ARENA_R + 2.2), Math.sin(a) * (ARENA_R + 2.2), -a + Math.PI / 2, 1.05);
    }
    // 外圈樹、岩石
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, r = ARENA_R + rand(6, 20);
      place(Math.random() < 0.6 ? M.tree : M.rock, Math.cos(a) * r, Math.sin(a) * r,
            Math.random() * 7, rand(0.8, 1.5));
    }
    // 場內點綴（避開中心）
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(9, ARENA_R - 4);
      const pick = Math.random();
      const m = pick < 0.5 ? M.grass : pick < 0.75 ? M.rock : M.crate;
      place(m, Math.cos(a) * r, Math.sin(a) * r, Math.random() * 7, rand(0.7, 1.2));
    }
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(16, ARENA_R - 6);
      place(M.tree, Math.cos(a) * r, Math.sin(a) * r, Math.random() * 7, rand(0.7, 0.95));
    }
  }

  // ================= 開局 =================
  start(diff) {
    this.diff = diff;
    // 玩家
    const p = this.player = {
      pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(),
      hp: 100, maxHp: 100, level: 1, xp: 0, xpNext: xpNeeded(1),
      moveSpeed: 7.5, atkSpeed: 1, regen: 0, crit: 0.05, critDmg: 1.5,
      pickupR: 3.2, dashCd: 4, dashT: 0, dashCdT: 0, spinCd: 6, spinCdT: 0, spinT: 0,
      armor: 0, leech: 0, thorns: 0, thornsT: 0, xpGain: 1,
      meow: 0, meowT: 0, burn: 0, execute: 0,
      invuln: 0, revived: false,
      weapons: {}, passives: {},
      aim: new THREE.Vector3(0, 0, 1),
    };
    p.weapons.yarn = { lv: 1, cd: 0, stats: { ...WEAPONS.yarn.base } };
    // 統計
    this.stats = { kills: {}, dmgDealt: 0, dmgTaken: 0, time: 0, killsTotal: 0,
                   maxCombo: 0, combo: 0, comboT: 0, orbs: 0, dashes: 0, spins: 0,
                   upgrades: [], waveReached: 0, bossKills: 0 };
    // 清除殭屍/特效
    this.mobGroup.clear(); this.projGroup.clear(); this.fxGroup.clear();
    this.zombies = []; this.projectiles = []; this.orbs = []; this.particles = [];
    this.dmgNums = []; this.beams = []; this.rings = [];
    this.pools = {};
    // 殭屍池
    for (const k in ZOMBIE_TYPES) this._makePool(k);
    // 波次
    this.wave = 0; this.waveQueue = []; this.spawnT = 0; this.waveState = 'intermission';
    this.waveT = 2.2;
    this.shake = 0;
    this.state = 'play';
    if (this.catMesh) this.scene.remove(this.catMesh);
    this._spawnCat();
    this._initPools();
  }

  _spawnCat() {
    const cat = this.models.cat.clone(true);
    cat.scale.setScalar(0.95);
    cat.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.catMesh = cat;
    this.catTail = cat.getObjectByName('tail');
    this.scene.add(cat);
  }

  // ================= 殭屍池 =================
  _makePool(typeKey) {
    const t = ZOMBIE_TYPES[typeKey];
    const proto = this.models[t.model].clone(true);
    const root = proto.getObjectByName('ZombieRoot') || proto;
    if (t.tint) {
      // boss 獨立材質，避免染色污染共用材質
      root.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
    }
    this.pools[typeKey] = { proto: root, free: [], busy: [] };
  }
  _acquireZombie(typeKey) {
    const pool = this.pools[typeKey];
    let obj = pool.free.pop();
    const fresh = !obj;
    if (fresh) {
      obj = pool.proto.clone(true);
      this.mobGroup.add(obj);
    }
    if (typeKey === 'hand') {
      // 鬼手需要每隻獨立材質才能單獨淡出
      obj.traverse(o => {
        if (!o.isMesh) return;
        if (!obj.userData.matsCloned) o.material = o.material.clone();
        if (o.userData.baseOpacity === undefined) o.userData.baseOpacity = o.material.opacity;
        o.material.transparent = true;
        o.material.opacity = o.userData.baseOpacity;
      });
      obj.userData.matsCloned = 1;
    }
    obj.visible = true;
    return obj;
  }
  _releaseZombie(z) {
    z.obj.visible = false;
    const pool = this.pools[z.type];
    pool.busy = pool.busy.filter(o => o !== z.obj);
    pool.free.push(z.obj);
  }
  _spawnZombie(typeKey) {
    const t = ZOMBIE_TYPES[typeKey];
    const a = Math.random() * Math.PI * 2;
    const r = ARENA_R + rand(3, 9);
    const obj = this._acquireZombie(typeKey);
    obj.scale.setScalar(t.scale);
    const hpScale = this.diff.hp * (1 + this.wave * 0.08);
    const z = {
      type: typeKey, obj, boss: !!t.boss,
      pos: new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r),
      hp: t.hp * hpScale, maxHp: t.hp * hpScale,
      dmg: t.dmg * this.diff.dmg, spd: t.spd * this.diff.spd,
      r: t.r * t.scale, xp: t.xp, kb: new THREE.Vector3(),
      hitT: 0, flashT: 0, anim: Math.random() * 7, dieT: 0,
      burnT: 0, burnDps: 0, burnAcc: 0, bladeT: 0,
      fly: !!t.flyY, flyY: t.flyY || 0,
      erratic: !!t.erratic, weave: !!t.weave, explode: !!t.explode,
      grab: !!t.grab, drain: !!t.drain, xpDrop: t.xpDrop || 1,
      lifeT: t.life || 0, enraged: false,
      summonT: typeKey === 'boss_minor' ? 4 : 0,
      chargeT: typeKey === 'boss_king' ? rand(3, 5) : 0, charging: 0,
    };
    // 鬼手特殊出生：直接在貓周圍 4-8 單位破土
    if (t.grab && this.player) {
      const pp = this.player.pos;
      const a2 = Math.random() * Math.PI * 2, r2 = rand(4, 8);
      z.pos.set(pp.x + Math.cos(a2) * r2, 0, pp.z + Math.sin(a2) * r2);
      if (z.pos.length() > ARENA_R - 1) z.pos.setLength(ARENA_R - 1);
      this._ring(z.pos.x, z.pos.z, 0xb090ff, 1.8);
      this._emit(z.pos.x, 0.25, z.pos.z, 0x8a7355, 14, 3.5, 0.6, 0.35);
    }
    this.zombies.push(z);
    this.pools[typeKey].busy.push(obj);
    if (t.boss) this.ui.onBoss?.(z);
    return z;
  }

  // ================= 特效池 =================
  _initPools() {
    const mk = (n, fn) => { const a = []; for (let i = 0; i < n; i++) a.push(fn()); return a; };
    const maxP = this.quality === 'high' ? 320 : 140;
    this._particlePool = mk(maxP, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._glowTex, transparent: true, depthWrite: false }));
      s.visible = false; this.fxGroup.add(s); return s;
    });
    this._numPool = mk(36, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
      s.visible = false; this.fxGroup.add(s); return s;
    });
  }
  _emit(x, y, z, color, n = 6, spd = 6, life = 0.5, size = 0.5, up = 3) {
    for (let i = 0; i < n; i++) {
      const s = this._particlePool.find(p => !p.userData.on);
      if (!s) return;
      s.userData = { on: 1, life: life * rand(0.7, 1.2), maxLife: life,
        v: new THREE.Vector3(rand(-spd, spd), rand(0, spd) + up, rand(-spd, spd)), size: size * rand(0.6, 1.4) };
      s.material.color.setHex(color); s.material.opacity = 1;
      s.position.set(x, y, z); s.scale.setScalar(s.userData.size); s.visible = true;
    }
  }
  _dmgNum(x, y, z, txt, color) {
    if (this.quality === 'low' && Math.random() < 0.5) return;
    const s = this._numPool.find(p => !p.userData.on);
    if (!s) return;
    if (s.material.map) s.material.map.dispose();
    s.material.map = makeTextSprite(txt, color);
    s.material.needsUpdate = true;
    s.userData = { on: 1, life: 0.8, vy: 4.5 };
    s.position.set(x + rand(-0.3, 0.3), y + 1.2, z + rand(-0.3, 0.3));
    s.scale.set(2.4, 0.9, 1); s.visible = true;
  }
  _ring(x, z, color, maxR, life = 0.45) {
    const g = this.fxGroup.children.find(c => c.userData.ring && !c.userData.on);
    let m;
    if (g) { m = g; } else {
      if (this.fxGroup.children.length > 60) return;
      m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48),
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.userData.ring = 1; this.fxGroup.add(m);
    }
    m.material.color.setHex(color);
    m.userData.on = 1; m.userData.life = life; m.userData.maxLife = life; m.userData.maxR = maxR;
    m.position.set(x, 0.08, z); m.scale.setScalar(0.5); m.visible = true;
  }
  _beam(a, b, color, width) {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, width * 0.5, len),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(a).add(b).multiplyScalar(0.5); m.position.y = 1;
    m.lookAt(b.x, 1, b.z);
    this.fxGroup.add(m);
    this.beams.push({ m, life: 0.14 });
  }

  // ================= 主迴圈 =================
  update(dt) {
    if (this.state !== 'play') return;
    dt = Math.min(dt, 0.05);
    const p = this.player, st = this.stats;
    st.time += dt;

    // ---- 玩家移動 ----
    const mv = V.set(this.input.mx, 0, this.input.my);
    if (mv.lengthSq() > 1) mv.normalize();
    // 鬼手抓取範圍減速
    let grabbed = false;
    for (const z of this.zombies)
      if (z.grab && Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < 1.8) { grabbed = true; break; }
    const speed = p.moveSpeed * (p.dashT > 0 ? 3.4 : 1) * (grabbed ? 0.55 : 1);
    p.vel.lerp(mv.multiplyScalar(speed), 1 - Math.pow(0.0001, dt));
    p.pos.addScaledVector(p.vel, dt);
    const pr = p.pos.length();
    if (pr > ARENA_R - 1) p.pos.setLength(ARENA_R - 1);

    // 衝刺
    p.dashCdT = Math.max(0, p.dashCdT - dt); p.spinCdT = Math.max(0, p.spinCdT - dt);
    p.invuln = Math.max(0, p.invuln - dt); p.dashT = Math.max(0, p.dashT - dt);
    if (this.input.dash) {
      this.input.dash = false;
      if (p.dashCdT <= 0) {
        p.dashT = 0.22; p.dashCdT = p.dashCd; st.dashes++;
        if (mv.lengthSq() < 0.01) mv.copy(p.aim);
        p.vel.copy(mv).setLength(speed * 1.2);
        this._emit(p.pos.x, 0.5, p.pos.z, 0x9be8ff, 10, 5, 0.4, 0.6);
      }
    }
    if (this.input.spin) {
      this.input.spin = false;
      if (p.spinCdT <= 0) {
        p.spinCdT = p.spinCd; st.spins++; p.spinT = 0.3;
        this._ring(p.pos.x, p.pos.z, 0xffb84d, 6);
        for (const z of this.zombies) {
          const d = z.pos.distanceTo(p.pos);
          if (d < 6) {
            z.kb.addScaledVector(V.subVectors(z.pos, p.pos).setY(0).normalize(), 16);
            this._hitZombie(z, 18 + p.level * 4, true);
          }
        }
        this.shake = Math.max(this.shake, 0.35);
      }
    }

    // ---- 瞄準（最近敵人）----
    let near = null, nd = 34;
    for (const z of this.zombies) {
      const d = z.pos.distanceTo(p.pos);
      if (d < nd) { nd = d; near = z; }
    }
    if (near) p.aim.subVectors(near.pos, p.pos).setY(0).normalize();

    // ---- 武器射擊 ----
    for (const wid in p.weapons) {
      const w = p.weapons[wid];
      w.cd -= dt * p.atkSpeed;
      if (w.cd <= 0 && near) { this._fire(wid, w, near); w.cd = w.stats.rate; }
    }
    // 貓薄荷風暴持續傷害
    const storm = p.weapons.storm;
    if (storm) {
      storm.tick = (storm.tick || 0) - dt * p.atkSpeed;
      if (storm.tick <= 0) {
        storm.tick = storm.stats.rate;
        for (const z of this.zombies)
          if (z.pos.distanceTo(p.pos) < storm.stats.radius) this._hitZombie(z, storm.stats.dmg, false, 0x6effc9);
      }
    }
    // 靜電呼嚕
    if (p.thorns > 0) {
      p.thornsT -= dt;
      if (p.thornsT <= 0) {
        p.thornsT = 4;
        this._ring(p.pos.x, p.pos.z, 0x59d8ff, 9);
        for (const z of this.zombies)
          if (z.pos.distanceTo(p.pos) < 9) this._hitZombie(z, 10 * p.thorns + p.level * 2, true, 0x59d8ff);
      }
    }
    // 怒喵音波
    if (p.meow > 0) {
      p.meowT -= dt;
      if (p.meowT <= 0) {
        p.meowT = Math.max(2.5, 6 - 0.5 * p.meow);
        this._ring(p.pos.x, p.pos.z, 0xffe066, 8);
        const md = (25 + p.level * 4) * Math.pow(1.4, p.meow - 1);
        for (const z of this.zombies)
          if (z.pos.distanceTo(p.pos) < 8) {
            this._hitZombie(z, md, true, 0xffe066);
            z.kb.addScaledVector(V.subVectors(z.pos, p.pos).setY(0).normalize(), 14);
          }
        this.shake = Math.max(this.shake, 0.18);
      }
    }
    // 回復
    if (p.regen > 0) p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);

    // ---- 殭屍 ----
    this._updateZombies(dt);

    // ---- 投射物 ----
    this._updateProjectiles(dt);

    // ---- 經驗星屑 ----
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.t += dt;
      const d = o.pos.distanceTo(p.pos);
      if (d < p.pickupR) o.pos.lerp(p.pos.clone().setY(0.8), 1 - Math.pow(0.001, dt));
      if (d < 0.8 || o.t > 20) {
        this.fxGroup.remove(o.mesh);
        this.orbs.splice(i, 1);
        st.orbs++;
        p.xp += o.val;
        while (p.xp >= p.xpNext) {
          p.xp -= p.xpNext; p.level++;
          p.xpNext = xpNeeded(p.level);
          this._offerLevelUp();
        }
      } else {
        o.mesh.position.set(o.pos.x, 0.7 + Math.sin(o.t * 4) * 0.15, o.pos.z);
        o.mesh.rotation.y += dt * 3;
      }
    }

    // ---- 粒子 / 數字 / 光束 / 波紋 ----
    for (const s of this._particlePool) {
      if (!s.userData.on) continue;
      const u = s.userData;
      u.life -= dt;
      if (u.life <= 0) { s.visible = false; u.on = 0; continue; }
      u.v.y -= 14 * dt;
      s.position.addScaledVector(u.v, dt);
      if (s.position.y < 0.1) { s.position.y = 0.1; u.v.y *= -0.4; u.v.x *= 0.7; u.v.z *= 0.7; }
      s.material.opacity = u.life / u.maxLife;
      s.scale.setScalar(u.size * (0.5 + 0.5 * u.life / u.maxLife));
    }
    for (const s of this._numPool) {
      if (!s.userData.on) continue;
      s.userData.life -= dt;
      if (s.userData.life <= 0) { s.visible = false; s.userData.on = 0; continue; }
      s.position.y += s.userData.vy * dt; s.userData.vy -= 4 * dt;
      s.material.opacity = Math.min(1, s.userData.life * 2.5);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i]; b.life -= dt;
      b.m.material.opacity = Math.max(0, b.life / 0.14);
      if (b.life <= 0) { this.fxGroup.remove(b.m); b.m.geometry.dispose(); this.beams.splice(i, 1); }
    }
    for (const c of this.fxGroup.children) {
      if (c.userData.ring && c.userData.on) {
        c.userData.life -= dt;
        if (c.userData.life <= 0) { c.visible = false; c.userData.on = 0; continue; }
        const k = 1 - c.userData.life / (c.userData.maxLife || 0.45);
        c.scale.setScalar(0.5 + k * c.userData.maxR);
        c.material.opacity = 1 - k;
      }
    }

    // ---- 波次 ----
    this._updateWaves(dt);

    // ---- 連擊 ----
    st.comboT -= dt;
    if (st.comboT <= 0) st.combo = 0;

    // ---- 玩家動畫 ----
    this._animateCat(dt);
    this._animateZombies(dt);

    // ---- 相機（順移修正：乾淨跟隨 + 平滑視角 + 衰減震動）----
    const camGoal = V.set(p.pos.x, 17.5 + p.level * 0.1, p.pos.z + 12.5);
    if (!this.camFollow) this.camFollow = camGoal.clone();
    // 跟隨步進上限 0.4：掉幀(dt 變大)時相機逐步追進，不再一次性彈跳
    const follow = Math.min(0.4, 1 - Math.pow(0.0008, dt));
    this.camFollow.lerp(camGoal, follow);
    // 視角目標平滑：最近敵人切換時視角緩慢轉向，不再瞬間甩鏡
    const lookGoal = V2.set(p.pos.x + p.aim.x * 2, 0.5, p.pos.z + p.aim.z * 2);
    if (!this.camLook) this.camLook = lookGoal.clone();
    this.camLook.lerp(lookGoal, Math.min(0.12, 1 - Math.pow(0.002, dt)));
    // 震動：衰減正弦波（非每幀隨機硬跳），且叠加在乾淨跟隨位置之外不污染跟隨狀態
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const sh = this.shake, tt = performance.now() / 1000;
    this.camera.position.set(
      this.camFollow.x + Math.sin(tt * 46) * sh * 0.6,
      this.camFollow.y + Math.sin(tt * 39 + 1.3) * sh * 0.5,
      this.camFollow.z + Math.sin(tt * 52 + 2.1) * sh * 0.4,
    );
    this.camera.lookAt(this.camLook);
    this.ringMesh.material.opacity = 0.25 + Math.sin(st.time * 2) * 0.1;

    // ---- 自動降畫質 ----
    if (dt > 0.022) { this._lowFrames++; } else this._lowFrames = Math.max(0, this._lowFrames - 1);
    if (this._lowFrames > 90 && this.quality === 'high') {
      this._downgrade();
    }
  }

  _downgrade() {
    this.quality = 'low'; this._lowFrames = 0;
    this.composer = null;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    this.ui.onToast?.('⚙️ 已自動切換流暢畫質');
  }

  _animateCat(dt) {
    const p = this.player, c = this.catMesh;
    if (!c) return;
    c.position.copy(p.pos);
    if (p.vel.lengthSq() > 0.5) {
      const yaw = Math.atan2(p.vel.x, p.vel.z) + Math.PI;
      let dy = yaw - c.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      c.rotation.y += dy * Math.min(1, dt * 12);
      c.position.y = Math.abs(Math.sin(p.pos.length() * 2.2 + p.vel.x * 3)) * 0.06 * Math.min(1, p.vel.length() / 5);
      c.rotation.z = Math.sin(st_time_wave()) * 0.04;
    } else {
      const yaw = Math.atan2(p.aim.x, p.aim.z) + Math.PI;
      c.rotation.y += (yaw - c.rotation.y) * Math.min(1, dt * 6);
      c.position.y = Math.sin(this.stats.time * 2.5) * 0.02;
    }
    function st_time_wave() { return performance.now() / 90; }
    if (this.catTail) {
      this.catTail.rotation.z = Math.sin(performance.now() / 260) * 0.25;
      this.catTail.rotation.x = Math.sin(performance.now() / 190) * 0.12;
    }
    // 受擊閃爍
    c.visible = p.invuln > 0 ? Math.floor(performance.now() / 70) % 2 === 0 : true;
    if (p.dashT > 0) c.scale.setScalar(0.95 * 1.12); else c.scale.setScalar(0.95);
  }

  _animateZombies(dt) {
    for (const z of this.zombies) {
      const o = z.obj;
      o.position.copy(z.pos);
      // glTF 模型正面為 -Z，lookAt 會把 +Z 指向目標導致背對玩家，改用 yaw 計算
      const dx = this.player.pos.x - z.pos.x, dz = this.player.pos.z - z.pos.z;
      o.rotation.y = Math.atan2(dx, dz) + Math.PI;
      z.anim += dt * (z.spd * 1.6 + 2);
      if (z.fly) {
        // 飛行單位：懸浮在 flyY 高度並小幅上下浮動
        o.position.y = z.flyY + Math.sin(z.anim * (z.erratic ? 4 : 2.4)) * (z.erratic ? 0.35 : 0.15);
      } else {
        o.position.y = Math.abs(Math.sin(z.anim)) * 0.08 * (z.type === 'runner' ? 1.6 : 1);
      }
      o.rotation.z = Math.sin(z.anim * 0.7) * 0.07;
      if (z.flashT > 0) {
        z.flashT -= dt;
        o.scale.setScalar(ZOMBIE_TYPES[z.type].scale * (1 + z.flashT * 0.9));
      } else if (z.type === 'wisp') {
        o.scale.setScalar(ZOMBIE_TYPES[z.type].scale * (1 + Math.sin(z.anim * 10) * 0.12));
      } else o.scale.setScalar(ZOMBIE_TYPES[z.type].scale);
      if (z.type === 'bat') { // 翅膀撲動
        const f = Math.sin(performance.now() / 45) * 0.9;
        const wl = o.getObjectByName('wing_l'), wr = o.getObjectByName('wing_r');
        if (wl) wl.rotation.z = f + 0.25;
        if (wr) wr.rotation.z = -f - 0.25;
      } else if (z.type === 'sprite') {
        const h = o.getObjectByName('halo');
        if (h) h.rotation.x = Math.PI / 2 + Math.sin(performance.now() / 500 + z.anim) * 0.4;
      }
    }
  }

  // ================= 殭屍更新 =================
  _updateZombies(dt) {
    const p = this.player, zs = this.zombies;
    for (let i = zs.length - 1; i >= 0; i--) {
      const z = zs[i];
      // 分離（避免重疊）
      const sep = V2.set(0, 0, 0);
      let nearC = 0;
      for (let j = 0; j < zs.length; j++) {
        if (j === i) continue;
        const o = zs[j];
        if (z.fly || o.fly) continue; // 飛行單位不参与推擠分離
        const dx = z.pos.x - o.pos.x, dz = z.pos.z - o.pos.z;
        const dd = dx * dx + dz * dz, minD = (z.r + o.r) * 0.9;
        if (dd < minD * minD && dd > 0.0001) {
          const f = 1 - Math.sqrt(dd) / minD;
          sep.x += dx / Math.sqrt(dd) * f; sep.z += dz / Math.sqrt(dd) * f;
          if (++nearC > 8) break;
        }
      }
      // BOSS 技能
      if (z.boss) {
        if (z.type === 'boss_minor') {
          z.summonT -= dt;
          if (z.summonT <= 0) {
            z.summonT = 5;
            for (let k = 0; k < 3; k++) {
              const w = this._spawnZombie('walker');
              w.pos.copy(z.pos).add(V.set(rand(-3, 3), 0, rand(-3, 3)));
            }
            this.ui.onToast?.('💢 屍王召喚了援軍！');
          }
        } else { // boss_king：衝鋒
          z.chargeT -= dt;
          if (z.charging > 0) {
            z.charging -= dt;
            z.pos.addScaledVector(z.chargeDir, 16 * dt);
            this._emit(z.pos.x, 0.6, z.pos.z, 0xb04aff, 2, 3, 0.3, 0.8);
          } else if (z.chargeT <= 0 && z.pos.distanceTo(p.pos) < 22) {
            z.chargeT = rand(4, 6); z.charging = 0.9;
            z.chargeDir = V.subVectors(p.pos, z.pos).setY(0).normalize().clone();
            this.ui.onToast?.('⚠️ 殭屍之王衝鋒！');
          }
        }
      }
      // 移動
      const toP = V.subVectors(p.pos, z.pos).setY(0);
      const dist = toP.length();
      toP.normalize();
      const chase = z.charging > 0 ? 0 : 1;
      z.pos.addScaledVector(toP, z.spd * chase * dt);
      // 飛行抖動：蝙蝠 erratic 大幅、鬼妖精 weave 橫向擺動
      if (z.erratic || z.weave) {
        const amp = z.erratic ? 3.5 : 2.2, fq = z.erratic ? 7 : 3;
        const wob = Math.sin(this.stats.time * fq + z.anim * 2) * amp;
        z.pos.x += -toP.z * wob * dt;
        z.pos.z += toP.x * wob * dt;
      }
      if (!z.grab) { // 鬼手固定不動，不被推擠/擊退
        z.pos.x += (sep.x * 6 + z.kb.x) * dt;
        z.pos.z += (sep.z * 6 + z.kb.z) * dt;
        z.kb.multiplyScalar(Math.pow(0.02, dt));
      }
      const rr = z.pos.length();
      if (rr > ARENA_R + 12) z.pos.setLength(ARENA_R + 12);
      // 接觸傷害（dist 為 xz 平面距離，飛行單位也能打到貓）
      z.hitT -= dt;
      if (dist < z.r + 0.9 && z.hitT <= 0 && p.invuln <= 0 && p.dashT <= 0) {
        z.hitT = 0.85;
        if (z.explode) {
          // 鬼火自爆：2.5 半徑 AoE 1.5x 傷害，自己死亡
          this._ring(z.pos.x, z.pos.z, 0xffa030, 2.5);
          this._emit(z.pos.x, 1, z.pos.z, 0xffa030, 16, 8, 0.5, 0.5);
          this.shake = Math.max(this.shake, 0.3);
          if (dist < 2.5) this._hurtPlayer(z.dmg * 1.5);
          this._killZombie(z, i);
          continue;
        }
        const dealt = this._hurtPlayer(z.dmg);
        if (z.drain && dealt > 0) { // 吸血鬼吸血
          const heal = dealt * 0.3;
          z.hp = Math.min(z.maxHp, z.hp + heal);
          this._dmgNum(z.pos.x, z.pos.y + z.r + 0.6, z.pos.z, '+' + Math.round(heal), '#7dff6e');
        }
      }
      // 吸血鬼半血暴怒加速（只觸發一次）
      if (z.drain && !z.enraged && z.hp < z.maxHp * 0.5) {
        z.enraged = true; z.spd *= 1.5;
        this._dmgNum(z.pos.x, z.pos.y + z.r + 0.6, z.pos.z, '狂暴!', '#ff5d3d');
      }
      // 鬼手存活計時：剩 2 秒淡出，歸零靜默消散（不算擊殺）
      if (z.grab && z.lifeT > 0) {
        z.lifeT -= dt;
        if (z.lifeT <= 2) {
          const k = Math.max(0, z.lifeT / 2);
          z.obj.traverse(o => { if (o.isMesh) o.material.opacity = (o.userData.baseOpacity ?? 0.7) * k; });
        }
        if (z.lifeT <= 0) {
          this.zombies.splice(i, 1);
          this._releaseZombie(z);
          continue;
        }
      }
      // 燃燒持續傷害
      if (z.burnT > 0) {
        z.burnT -= dt;
        const bd = z.burnDps * dt;
        z.hp -= bd; this.stats.dmgDealt += bd;
        z.burnAcc += bd;
        if (z.burnAcc >= 4) {
          this._dmgNum(z.pos.x, z.pos.y + z.r, z.pos.z, Math.round(z.burnAcc), '#7dff6e');
          z.burnAcc = 0;
        }
        if (Math.random() < dt * 8) this._emit(z.pos.x, rand(0.4, 1.2), z.pos.z, 0xff8a3d, 1, 1.5, 0.4, 0.2, 2);
        if (p.execute > 0 && z.hp > 0 && z.hp < z.maxHp * (0.12 + 0.04 * (p.execute - 1))) z.hp = 0;
      }
      // 死亡
      if (z.hp <= 0) this._killZombie(z, i);
    }
  }

  _hitZombie(z, dmg, kb = false, color = 0xffd080, fromPlayer = true) {
    const p = this.player;
    let real = dmg;
    const isCrit = Math.random() < p.crit;
    if (isCrit) real *= p.critDmg;
    z.hp -= real;
    this.stats.dmgDealt += real;
    if (p.leech > 0) p.hp = Math.min(p.maxHp, p.hp + real * p.leech);
    if (kb) z.kb.addScaledVector(V.subVectors(z.pos, p.pos).setY(0).normalize(), 8);
    z.flashT = 0.12;
    this._emit(z.pos.x, 1, z.pos.z, z.boss ? 0xb04aff : 0x76d94a, isCrit ? 10 : 4, 5, 0.35, 0.35);
    this._dmgNum(z.pos.x, z.pos.y + z.r, z.pos.z,
      (isCrit ? '💢' : '') + Math.round(real), isCrit ? '#ffd23d' : '#ffffff');
    // 灼熱抓痕：附加燃燒（3 秒持續傷害）
    if (p.burn > 0) {
      z.burnDps = real * (0.4 + 0.15 * (p.burn - 1)) / 3;
      z.burnT = 3;
    }
    // 致命咬喉：低血量直接處決
    if (p.execute > 0 && z.hp > 0 && z.hp < z.maxHp * (0.12 + 0.04 * (p.execute - 1))) {
      z.hp = 0;
      this._dmgNum(z.pos.x, z.pos.y + z.r + 0.7, z.pos.z, '⚔️處決', '#ff5d3d');
      this._emit(z.pos.x, 1, z.pos.z, 0xff5d3d, 8, 6, 0.4, 0.4);
    }
  }

  _killZombie(z, idx) {
    const i = idx ?? this.zombies.indexOf(z);
    if (i < 0) return;
    this.zombies.splice(i, 1);
    this._releaseZombie(z);
    const st = this.stats;
    st.killsTotal++;
    st.kills[z.type] = (st.kills[z.type] || 0) + 1;
    if (z.boss) { st.bossKills++; this.ui.onBoss?.(null); }
    st.combo++; st.comboT = 2.5;
    st.maxCombo = Math.max(st.maxCombo, st.combo);
    this._emit(z.pos.x, 0.8, z.pos.z, 0x76d94a, z.boss ? 30 : 8, z.boss ? 10 : 6, 0.6, z.boss ? 1 : 0.4);
    if (z.boss) { this._ring(z.pos.x, z.pos.z, 0xb04aff, 8, 0.7); this.shake = Math.max(this.shake, 0.5); }
    // 掉落星屑（鬼妖精雙倍）
    const n = z.boss ? 12 : (z.xpDrop || 1);
    for (let k = 0; k < n; k++) this._dropOrb(z.pos, z.xp * this.diff.xp * this.player.xpGain / n);
  }

  _dropOrb(pos, val) {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22),
      new THREE.MeshBasicMaterial({ color: 0x7ef0ff }));
    mesh.position.set(pos.x + rand(-0.6, 0.6), 0.7, pos.z + rand(-0.6, 0.6));
    this.fxGroup.add(mesh);
    this.orbs.push({ mesh, pos: mesh.position.clone(), val, t: 0 });
  }

  _hurtPlayer(dmg) {
    const p = this.player, st = this.stats;
    const real = Math.max(1, dmg * (1 - Math.min(0.7, p.armor)));
    p.hp -= real;
    st.dmgTaken += real;
    p.invuln = 0.45;
    this.shake = Math.max(this.shake, 0.4);
    this._emit(p.pos.x, 0.8, p.pos.z, 0xff5d7a, 8, 5, 0.4, 0.4);
    this._dmgNum(p.pos.x, 1.5, p.pos.z, '-' + Math.round(real), '#ff5d7a');
    if (p.hp <= 0) {
      if (this.diff.id === 'easy' && !p.revived) {
        p.revived = true; p.hp = p.maxHp * 0.4; p.invuln = 2;
        this.ui.onToast?.('😻 鏟屎官的祈禱！復活！');
        this._ring(p.pos.x, p.pos.z, 0xff9dd0, 10, 0.8);
      } else {
        p.hp = 0;
        this._endRun(false);
      }
    }
    return real;
  }

  // ================= 武器發射 =================
  _fire(wid, w, target) {
    const p = this.player, s = w.stats;
    const dir = V.subVectors(target.pos, p.pos).setY(0).normalize();
    const start = p.pos.clone().setY(1);
    if (wid === 'yarn') {
      for (let i = 0; i < s.count; i++) {
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (s.count - 1) / 2) * 0.16);
        this.projectiles.push({ kind: 'yarn', pos: start.clone(), vel: d.multiplyScalar(s.speed),
          dmg: s.dmg, pierce: s.pierce, life: 1.6, r: 0.35 });
      }
    } else if (wid === 'laser') {
      const far = p.pos.clone().addScaledVector(dir, 40);
      let end = far.clone();
      for (const z of this.zombies) {
        const proj = V.subVectors(z.pos, p.pos).setY(0).projectOnVector(dir);
        const dist = proj.length();
        const perp = V.subVectors(z.pos, p.pos).setY(0).sub(proj).length();
        if (dist > 0 && dist < 40 && perp < s.width() + z.r) {
          end = p.pos.clone().addScaledVector(dir, dist);
          this._hitZombie(z, s.dmg);
        }
      }
      // 光束寬度用 count 欄位（見 perLv 的 count*=1.25 作為寬度係數）
      this._beam(start, end, 0xff3d5e, 0.18 * (s.count > 2 ? 1.5 : 1));
      this.shake = Math.max(this.shake, 0.08);
    } else if (wid === 'mortar') {
      for (let i = 0; i < s.count; i++) {
        const tgt = target.pos.clone().add(V.set(rand(-2, 2), 0, rand(-2, 2)));
        const dist = p.pos.distanceTo(tgt);
        const vel = V.subVectors(tgt, p.pos).setY(0).normalize().multiplyScalar(Math.min(14, dist / 0.9));
        this.projectiles.push({ kind: 'mortar', pos: start.clone(), vel, vy: 9 + dist * 0.12,
          dmg: s.dmg, radius: s.radius, life: 3, r: 0.45, targetY: tgt });
      }
    } else if (wid === 'tuna') {
      for (let i = 0; i < s.count; i++) {
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rand(-0.5, 0.5));
        this.projectiles.push({ kind: 'tuna', pos: start.clone(), vel: d.multiplyScalar(s.speed * 0.5),
          dmg: s.dmg, speed: s.speed, boom: s.boom || 0, life: 4, r: 0.3, homing: true });
      }
    } else if (wid === 'blade') {
      const n = Math.min(3, s.count);
      for (let i = 0; i < n; i++) {
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (n - 1) / 2) * 0.5);
        this.projectiles.push({ kind: 'blade', pos: start.clone(), vel: d.multiplyScalar(s.speed),
          speed: s.speed, dmg: s.dmg, r: s.radius, range: 14, traveled: 0, phase: 'out', life: 8 });
      }
    } else if (wid === 'meteor') {
      const spots = this._densestSpots(Math.min(2, s.count), 6);
      for (const tp of spots) {
        this._ring(tp.x, tp.z, 0xff4040, s.radius, 0.8);
        this.projectiles.push({ kind: 'meteor', phase: 'warn', warnT: 0.8,
          pos: new THREE.Vector3(tp.x, 18, tp.z), dmg: s.dmg, radius: s.radius, life: 6 });
      }
    }
  }

  // 找殭屍最密集的地面點（半徑 R 內最多殭屍的殭屍位置），取 n 個且彼此距離 > 3
  _densestSpots(n, R) {
    const zs = this.zombies;
    const scored = zs.map(z => {
      let c = 0;
      for (const o of zs) if (o.pos.distanceTo(z.pos) < R) c++;
      return { pos: z.pos, c };
    }).sort((a, b) => b.c - a.c);
    const out = [];
    for (const s of scored) {
      if (out.every(o => o.distanceTo(s.pos) > 3)) out.push(s.pos.clone());
      if (out.length >= n) break;
    }
    return out;
  }

  _updateProjectiles(dt) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.kind === 'meteor') {
        if (pr.phase === 'warn') {
          pr.warnT -= dt;
          if (pr.warnT <= 0) pr.phase = 'fall';
          if (pr.life <= 0) this._removeProj(i);
          continue;
        }
        pr.pos.y -= 34 * dt;
        if (Math.random() < dt * 30) this._emit(pr.pos.x, pr.pos.y, pr.pos.z, 0xff8a3d, 1, 2, 0.35, 0.4, 1);
        if (pr.pos.y <= 0.5 || pr.life <= 0) {
          this._ring(pr.pos.x, pr.pos.z, 0xff8a3d, pr.radius * 1.1);
          this._emit(pr.pos.x, 0.5, pr.pos.z, 0xff8a3d, 16, 8, 0.6, 0.6);
          this._emit(pr.pos.x, 0.8, pr.pos.z, 0x8a7355, 10, 5, 0.7, 0.5);
          this.shake = Math.max(this.shake, 0.3);
          for (const z of this.zombies) {
            const d = z.pos.distanceTo(V.set(pr.pos.x, 0, pr.pos.z));
            if (d < pr.radius + z.r) this._hitZombie(z, pr.dmg, false, 0xff8a3d);
          }
          this._removeProj(i); continue;
        }
      } else if (pr.kind === 'blade') {
        if (pr.phase === 'out') {
          pr.pos.addScaledVector(pr.vel, dt);
          pr.traveled += pr.speed * dt;
          if (pr.traveled >= pr.range) pr.phase = 'back';
        } else {
          const want = V.subVectors(p.pos.clone().setY(pr.pos.y), pr.pos);
          if (want.length() < 1) {
            this._emit(pr.pos.x, pr.pos.y, pr.pos.z, 0x5effc0, 3, 2, 0.25, 0.25);
            this._removeProj(i); continue;
          }
          want.setLength(pr.speed);
          pr.vel.lerp(want, 1 - Math.pow(0.001, dt));
          pr.pos.addScaledVector(pr.vel, dt);
        }
        // 去程與回程路徑命中（同一殭屍 0.15 秒內不重複受擊）
        for (const z of this.zombies) {
          const d = pr.pos.distanceTo(V2.set(z.pos.x, pr.pos.y, z.pos.z));
          if (d < z.r + pr.r && this.stats.time >= (z.bladeT || 0)) {
            z.bladeT = this.stats.time + 0.15;
            this._hitZombie(z, pr.dmg, false, 0x5effc0);
          }
        }
        if (pr.pos.length() > ARENA_R + 8 || pr.life <= 0) { this._removeProj(i); continue; }
      } else if (pr.kind === 'mortar') {
        pr.pos.addScaledVector(pr.vel, dt);
        pr.vy -= 22 * dt; pr.pos.y += pr.vy * dt;
        if (pr.pos.y <= 0.4 || pr.pos.length() > ARENA_R + 6) {
          this._explode(pr);
          this._removeProj(i); continue;
        }
      } else {
        if (pr.homing) {
          let near = null, nd = 26;
          for (const z of this.zombies) {
            const d = z.pos.distanceTo(pr.pos);
            if (d < nd) { nd = d; near = z; }
          }
          if (near) {
            const want = V.subVectors(near.pos.setY(1), pr.pos).setLength(pr.speed);
            pr.vel.lerp(want, 1 - Math.pow(0.0005, dt));
          }
        }
        pr.pos.addScaledVector(pr.vel, dt);
        if (pr.pos.length() > ARENA_R + 6 || pr.life <= 0) { this._removeProj(i); continue; }
        // 命中偵測
        let hit = false;
        for (const z of this.zombies) {
          const d = pr.pos.distanceTo(z.pos.clone().setY(pr.pos.y));
          if (d < z.r + pr.r) {
            if (pr.kind === 'mortar') { this._explode(pr); hit = true; break; }
            this._hitZombie(z, pr.dmg);
            if (pr.boom) { this._ring(pr.pos.x, pr.pos.z, 0xffb84d, pr.boom);
              for (const z2 of this.zombies)
                if (z2 !== z && z2.pos.distanceTo(z.pos) < pr.boom) this._hitZombie(z2, pr.dmg * 0.6); }
            if (pr.pierce > 0) { pr.pierce--; } else { hit = true; break; }
          }
        }
        if (hit) { this._removeProj(i); continue; }
      }
      // 視覺
      if (!pr.mesh) {
        let geo, mat;
        if (pr.kind === 'blade') {
          geo = new THREE.CylinderGeometry(0.5, 0.5, 0.08, 24);
          mat = new THREE.MeshStandardMaterial({ color: 0x5effc0, emissive: 0x2fe8a8,
            emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.5 });
        } else if (pr.kind === 'meteor') {
          geo = new THREE.SphereGeometry(0.6, 14, 12);
          mat = new THREE.MeshStandardMaterial({ color: 0x6b5a44, emissive: 0xff7722,
            emissiveIntensity: 0.8, roughness: 0.9 });
        } else {
          const color = pr.kind === 'yarn' ? 0xff8fb3 : pr.kind === 'tuna' ? 0xffb84d : 0x9dff6e;
          geo = pr.kind === 'yarn'
            ? new THREE.SphereGeometry(pr.r, 12, 10)
            : new THREE.IcosahedronGeometry(pr.r, 1);
          mat = pr.kind === 'yarn'
            ? new THREE.MeshStandardMaterial({ map: this._yarnTex, roughness: 0.8 })
            : new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.6 });
        }
        pr.mesh = new THREE.Mesh(geo, mat);
        pr.mesh.castShadow = true;
        if (pr.kind === 'blade') pr.mesh.scale.set(pr.r / 0.9, 1, pr.r / 0.9);
        this.projGroup.add(pr.mesh);
      }
      pr.mesh.position.copy(pr.pos);
      if (pr.kind === 'blade') pr.mesh.rotation.y += dt * 22;
      else { pr.mesh.rotation.x += dt * 9; pr.mesh.rotation.y += dt * 7; }
      if (pr.kind === 'tuna' && Math.random() < 0.5)
        this._emit(pr.pos.x, pr.pos.y, pr.pos.z, 0xffb84d, 1, 1, 0.25, 0.2, 0.5);
    }
  }
  _explode(pr) {
    this._ring(pr.pos.x, pr.pos.z, 0x9dff6e, pr.radius * 1.1);
    this._emit(pr.pos.x, 0.5, pr.pos.z, 0x9dff6e, 14, 7, 0.5, 0.5);
    this.shake = Math.max(this.shake, 0.2);
    for (const z of this.zombies) {
      const d = z.pos.distanceTo(V.set(pr.pos.x, 0, pr.pos.z));
      if (d < pr.radius + z.r) this._hitZombie(z, pr.dmg * (1 - d / (pr.radius * 2)));
    }
  }
  _removeProj(i) {
    const pr = this.projectiles[i];
    if (pr.mesh) { this.projGroup.remove(pr.mesh); pr.mesh.geometry.dispose(); }
    this.projectiles.splice(i, 1);
  }

  // ================= 波次 =================
  _updateWaves(dt) {
    const w = this.wave;
    if (this.waveState === 'intermission') {
      this.waveT -= dt;
      if (this.waveT <= 0) this._startWave();
    } else if (this.waveState === 'spawning') {
      this.spawnT -= dt;
      if (this.spawnT <= 0 && this.waveQueue.length) {
        this.spawnT = rand(0.12, 0.35) / this.diff.rate * Math.max(0.35, 1 - w * 0.04);
        if (this.zombies.length < 150) this._spawnZombie(this.waveQueue.pop()); // 同時存活上限 150
      }
      if (!this.waveQueue.length && !this.zombies.length) {
        this.waveState = 'intermission';
        this.waveT = 3.2;
        this.ui.onWaveClear?.(w);
        if (w >= TOTAL_WAVES) { this._endRun(true); return; }
      }
    }
  }
  _startWave() {
    this.wave++;
    this.stats.waveReached = this.wave;
    const cfg = WAVES[this.wave - 1];
    this.waveQueue = [];
    const KEYMAP = { w: 'walker', r: 'runner', b: 'brute' };
    const boost = Math.round(1 + (this.diff.rate - 1) * 0.5);
    for (const k in cfg.comp) {
      if (k === 'boss') continue;
      const n = Math.round(cfg.comp[k] * (this.diff.rate > 1 ? boost : 1));
      for (let i = 0; i < n; i++) this.waveQueue.push(KEYMAP[k] || k);
    }
    // 打散順序
    for (let i = this.waveQueue.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [this.waveQueue[i], this.waveQueue[j]] = [this.waveQueue[j], this.waveQueue[i]];
    }
    if (cfg.comp.boss) this._spawnZombie(cfg.comp.boss);
    this.waveState = 'spawning';
    this.spawnT = 0.3;
    this.ui.onWaveStart?.(this.wave, cfg.msg);
  }

  _offerLevelUp() {
    const w = upgradeWeights(this.player);
    if (!w.length) { // 全部滿級：改為回滿血
      this.player.hp = this.player.maxHp;
      this.ui.onToast?.('💖 全部滿級！完全回復！');
      return;
    }
    const picks = [];
    const pool = [...w];
    for (let i = 0; i < 3 && pool.length; i++) {
      const tw = pool.reduce((a, b) => a + b.weight, 0);
      let r = Math.random() * tw, idx = 0;
      for (let j = 0; j < pool.length; j++) { r -= pool[j].weight; if (r <= 0) { idx = j; break; } }
      picks.push(pool.splice(idx, 1)[0]);
    }
    this.state = 'levelup';
    this.ui.onLevelUp?.(picks.map(c => this._describeChoice(c)));
  }
  _describeChoice(c) {
    if (c.type === 'weapon') {
      const wd = WEAPONS[c.id];
      const owned = this.player.weapons[c.id];
      if (owned) return { type: 'weapon', id: c.id, ico: wd.ico, name: wd.name,
        lv: `Lv.${owned.lv} → ${owned.lv + 1}`, desc: wd.perLv[owned.lv - 1][0], isNew: false };
      return { type: 'weapon', id: c.id, ico: wd.ico, name: wd.name, lv: '新武器！',
        desc: wd.desc, isNew: true };
    }
    const pd = PASSIVES.find(p => p.id === c.id);
    const lv = this.player.passives[c.id] || 0;
    return { type: 'passive', id: c.id, ico: pd.ico, name: pd.name,
      lv: `Lv.${lv} → ${lv + 1}`, desc: pd.desc, isNew: lv === 0 };
  }
  applyUpgrade(choice) {
    const p = this.player;
    if (choice.type === 'weapon') {
      const wd = WEAPONS[choice.id];
      let w = p.weapons[choice.id];
      if (!w) {
        w = p.weapons[choice.id] = { lv: 0, cd: 0, stats: { ...wd.base } };
        if (choice.id === 'laser') w.stats.width = () => 0.2 + (w.lv - 1) * 0.05;
      }
      w.lv++;
      const up = wd.perLv[Math.min(w.lv - 1, wd.perLv.length - 1)];
      if (up) up[1](w.stats);
    } else {
      const pd = PASSIVES.find(x => x.id === choice.id);
      p.passives[choice.id] = (p.passives[choice.id] || 0) + 1;
      pd.apply(p);
    }
    this.stats.upgrades.push({ ico: choice.ico, name: choice.name });
    this.state = 'play';
  }

  _endRun(victory) {
    this.state = 'over';
    const st = this.stats;
    const score = Math.round((st.killsTotal * 80 + st.waveReached * 400 + st.time * 4 +
      this.player.level * 150 + st.bossKills * 800 + (victory ? 2000 : 0)) * this.diff.score);
    const par = { easy: 9000, normal: 14000, hard: 21000, nightmare: 30000 }[this.diff.id];
    const g = score >= par * 1.2 ? 'S' : score >= par * 0.9 ? 'A' : score >= par * 0.6 ? 'B' : score >= par * 0.35 ? 'C' : 'D';
    this.result = { victory, score, grade: g, stats: st, diff: this.diff,
      player: { level: this.player.level, weapons: this.player.weapons, passives: this.player.passives } };
    this.ui.onGameOver?.(this.result);
  }

  render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
