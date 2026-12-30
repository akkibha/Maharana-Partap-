import { mewarAudio } from './audio';
import { getCachedSprite, preloadAllGameSprites } from './sprites';
import {
  WEAPON_INFO,
  type EnemyKind,
  type LevelDef,
  type SpriteKey,
  type UpgradeLevels,
  type WeaponId,
} from './types';

export type BattlePhase = 'PLAYING' | 'PAUSED' | 'VICTORY' | 'DEFEAT';
export type PlayMode = 'running' | 'fighting';

export interface KillFeedItem {
  id: number;
  weapon: string;
  victim: string;
  crit: boolean;
}

export interface HudSnapshot {
  phase: BattlePhase;
  playMode: PlayMode;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  medkits: number;
  score: number;
  combo: number;
  defeated: number;
  totalEnemies: number;
  activeWeapon: WeaponId;
  blocking: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  starsEarned: number;
  mohursEarned: number;
  bannerText: string | null;
  cooldowns: Record<WeaponId, number>;
  distanceLeft: number;
  distanceTotal: number;
  journeyProgress: number;
  gamepadConnected: boolean;
  storyPoint: 1 | 2 | 3;
  hitMarker: 0 | 1 | 2;
  killFeed: KillFeedItem[];
  radarPlayerX: number;
  radarEnemies: Array<{ x: number; isBoss: boolean }>;
  radarPickups: Array<{ x: number; kind: 'medkit' | 'mohur' }>;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'spark' | 'dust' | 'ember' | 'petal' | 'ring' | 'firefly';
}

interface SlashArc {
  x: number;
  y: number;
  radius: number;
  facing: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'talwar' | 'katar' | 'enemy';
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  damage: number;
  life: number;
  pierce: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

interface AfterImage {
  x: number;
  y: number;
  alpha: number;
  facing: number;
}

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  hp: number;
  maxHp: number;
  shielded: boolean;
  facing: number;
  attackCooldown: number;
  telegraphTimer: number;
  hurtFlash: number;
  recoilTimer?: number;
  animTime: number;
  height: number;
  width: number;
  name?: string;
}

interface Obstacle {
  x: number;
  width: number;
  height: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

interface TrailPickup {
  x: number;
  y: number;
  kind: 'medkit' | 'mohur';
  life: number;
}

export class MewarBattleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private level: LevelDef;
  private upgrades: UpgradeLevels;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hudEmitAccum = 0;
  private worldW = 1280;
  private worldH = 720;
  private groundY = 582;

  private bgImage: HTMLImageElement | null = null;
  private bgReady = false;

  // Game state
  private phase: BattlePhase = 'PLAYING';
  private playMode: PlayMode = 'running';
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private defeated = 0;
  private spawnedCount = 0;
  private bossSpawned = false;
  private spawnTimer = 0.8;
  private nextEnemyId = 1;
  private bannerTimer = 2.0;
  private bannerText: string | null = null;
  private damageTaken = 0;
  private distanceTotal = 360;
  private distanceTraveled = 0;
  private storyPoint: 1 | 2 | 3 = 1;
  private hitMarkerTimer = 0;
  private hitMarkerKind: 0 | 1 | 2 = 0;
  private killFeed: KillFeedItem[] = [];
  private nextFeedId = 1;
  private pickupSpawnTimer = 2.8;
  private worldScroll = 0;

  // Player (Maharana Pratap on Chetak)
  private player = {
    x: 240,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    hp: 100,
    maxHp: 100,
    armor: 60,
    maxArmor: 60,
    stamina: 100,
    medkits: 2,
    activeWeapon: 'talwar' as WeaponId,
    blocking: false,
    blockStartTime: 0,
    hurtFlash: 0,
    invulnTimer: 0,
    attackAnim: 0,
    dashTimer: 0,
    gallopPhase: 0,
    isGalloping: false,
    landSquash: 0,
    lastGallopSin: 0,
    cooldowns: { talwar: 0, bhala: 0, katar: 0 } as Record<WeaponId, number>,
  };

  private keys = new Set<string>();
  private touchMove = 0;
  private touchBlock = false;
  private sensitivity = 1.4;
  private attackStack: Array<{ weapon: WeaponId; expires: number }> = [];
  private jumpBufferTimer = 0;
  private coyoteTimer = 0;
  private gamepadConnected = false;
  private prevGamepadButtons: boolean[] = [];

  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private slashes: SlashArc[] = [];
  private texts: FloatingText[] = [];
  private afterImages: AfterImage[] = [];
  private obstacles: Obstacle[] = [];
  private ambients: AmbientMote[] = [];
  private pickups: TrailPickup[] = [];

  private victoryProcessed = false;
  private starsEarned = 0;
  private mohursEarned = 0;

  private handleKeyDown: (e: KeyboardEvent) => void;
  private handleKeyUp: (e: KeyboardEvent) => void;
  private handleResize: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    level: LevelDef,
    upgrades: UpgradeLevels,
    onHudUpdate: (hud: HudSnapshot) => void,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.level = level;
    this.upgrades = upgrades;
    this.onHudUpdate = onHudUpdate;

    // Scale hero stats from Royal Armory upgrades
    this.player.maxHp = 120 + (upgrades.chetak - 1) * 28 + (upgrades.dhal - 1) * 10;
    this.player.hp = this.player.maxHp;
    this.player.maxArmor = 60 + (upgrades.dhal - 1) * 18;
    this.player.armor = this.player.maxArmor;
    this.player.y = this.groundY;
    this.distanceTotal = 260 + Math.min(260, level.chapterIndex * 18);

    this.bannerText = `PT 1 · ADVANCE TO ${level.title.toUpperCase()}`;

    // Load painted backdrop & photorealistic character sprites
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.bgImage = img;
      this.bgReady = true;
    };
    img.src = level.backdropUrl;
    void preloadAllGameSprites();

    // Seed ambient weather motes
    for (let i = 0; i < 42; i++) {
      this.ambients.push({
        x: Math.random() * this.worldW,
        y: Math.random() * this.groundY,
        vx: level.mood === 'dust' ? -60 - Math.random() * 80 : -15 - Math.random() * 25,
        vy: level.mood === 'night' ? (Math.random() - 0.5) * 18 : -10 - Math.random() * 20,
        size: level.mood === 'dust' ? 2 + Math.random() * 4 : 1.5 + Math.random() * 3,
        alpha: 0.25 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Place scenic low barricades for Chetak leaps
    const count = Math.min(3, level.obstacleCount);
    for (let i = 0; i < count; i++) {
      this.obstacles.push({
        x: 560 + i * 260,
        width: 58,
        height: 44,
      });
    }

    this.handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'Escape' || code === 'KeyP') {
        this.togglePause();
        return;
      }
      if (this.phase !== 'PLAYING') return;
      this.keys.add(code);
      if (code === 'Tab' || code === 'KeyQ') {
        e.preventDefault();
        this.togglePlayMode();
        return;
      }
      if (code === 'KeyH' || code === 'KeyE') {
        this.useMedkit();
        return;
      }
      if (code === 'Digit1') this.setWeapon('talwar');
      if (code === 'Digit2') this.setWeapon('bhala');
      if (code === 'Digit3') this.setWeapon('katar');
      if (code === 'KeyW' || code === 'ArrowUp') this.triggerJump();
      if (code === 'KeyJ' || code === 'KeyZ' || code === 'Space') this.triggerAttack('talwar');
      if (code === 'KeyK' || code === 'KeyX') this.triggerAttack('bhala');
      if (code === 'KeyL' || code === 'KeyC') this.triggerAttack('katar');
      if ((code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyS') && !this.player.blocking) {
        this.player.blocking = true;
        this.player.blockStartTime = this.elapsed;
      }
    };

    this.handleKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyS') {
        this.player.blocking = this.touchBlock;
      }
    };

    this.handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.parentElement?.getBoundingClientRect();
      if (!rect) return;
      this.canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      this.canvas.height = Math.max(240, Math.floor(rect.height * dpr));
    };
  }

  start() {
    this.handleResize();
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    mewarAudio.startWarDrums(this.level.hasBoss);
    this.lastTs = performance.now();
    this.emitHud();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.update(dt);
      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  destroy() {
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    mewarAudio.stopWarDrums();
  }

  setWeapon(weapon: WeaponId) {
    this.player.activeWeapon = weapon;
    this.emitHud();
  }

  togglePlayMode() {
    this.setPlayMode(this.playMode === 'running' ? 'fighting' : 'running');
  }

  setPlayMode(mode: PlayMode) {
    if (this.playMode === mode) return;
    this.playMode = mode;
    this.bannerText =
      mode === 'running'
        ? 'GALLOP STANCE · ADVANCE THROUGH THE PASS'
        : 'DUEL STANCE · PRECISION COMBAT';
    this.bannerTimer = 1.4;
    mewarAudio.playBoardMove();
    this.emitHud();
  }

  useMedkit() {
    if (this.phase !== 'PLAYING' || this.player.medkits <= 0 || this.player.hp >= this.player.maxHp) return;
    this.player.medkits -= 1;
    const heal = Math.round(this.player.maxHp * 0.45);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.player.armor = Math.min(this.player.maxArmor, this.player.armor + Math.round(this.player.maxArmor * 0.35));
    mewarAudio.playParry();
    this.spawnSparks(this.player.x, this.player.y - 90, 18, '#4ade80');
    this.texts.push({
      x: this.player.x,
      y: this.player.y - 180,
      vy: -65,
      text: `SURYA HEAL +${heal}`,
      color: '#4ade80',
      scale: 1.15,
      life: 1.0,
      maxLife: 1.0,
    });
    this.emitHud();
  }

  setSensitivity(value: number) {
    this.sensitivity = Math.max(0.6, Math.min(2.5, value));
  }

  getSensitivity(): number {
    return this.sensitivity;
  }

  setTouchMove(dir: number) {
    const clamped = Math.max(-1, Math.min(1, dir));
    const deadzone = 0.06;
    if (Math.abs(clamped) < deadzone) {
      this.touchMove = 0;
      return;
    }
    const scaled = Math.sign(clamped) * Math.min(1, Math.abs(clamped) * (0.75 + this.sensitivity * 0.28));
    this.touchMove = scaled;
  }

  private pollGamepad(): number {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return 0;
    }
    const pads = navigator.getGamepads();
    const gp = pads ? Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected)) : undefined;
    if (!gp) {
      if (this.gamepadConnected) {
        this.gamepadConnected = false;
        this.emitHud();
      }
      return 0;
    }
    if (!this.gamepadConnected) {
      this.gamepadConnected = true;
      this.emitHud();
    }

    const pressed = (idx: number) => Boolean(gp.buttons[idx]?.pressed);
    const justPressed = (idx: number) => pressed(idx) && !this.prevGamepadButtons[idx];

    if (justPressed(9)) this.togglePause(); // Start button
    if (this.phase === 'PLAYING') {
      if (justPressed(0)) this.triggerJump(); // A / Cross
      if (justPressed(2)) this.triggerAttack('talwar'); // X / Square
      if (justPressed(3) || justPressed(7)) this.triggerAttack('bhala'); // Y / Triangle / R2
      if (justPressed(1)) this.triggerAttack('katar'); // B / Circle
      if (justPressed(4)) this.togglePlayMode(); // L1 / LB
      if (justPressed(6)) this.useMedkit(); // L2 / LT
      const rbHeld = pressed(5); // R1 / RB Dhal shield
      if (rbHeld && !this.player.blocking) {
        this.player.blockStartTime = this.elapsed;
      }
      this.player.blocking =
        rbHeld ||
        this.touchBlock ||
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.keys.has('KeyS');
    }

    this.prevGamepadButtons = gp.buttons.map((b) => b.pressed);

    let axisX = gp.axes[0] ?? 0;
    if (Math.abs(axisX) < 0.08) axisX = 0;
    else axisX = Math.sign(axisX) * Math.min(1, Math.pow(Math.abs(axisX), 0.85) * (0.75 + this.sensitivity * 0.28));
    if (pressed(14)) axisX = -1; // D-pad Left
    if (pressed(15)) axisX = 1; // D-pad Right
    return Math.max(-1, Math.min(1, axisX));
  }

  setTouchBlock(active: boolean) {
    this.touchBlock = active;
    if (active && !this.player.blocking) {
      this.player.blockStartTime = this.elapsed;
    }
    this.player.blocking = active || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyS');
  }

  togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      mewarAudio.stopWarDrums();
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      mewarAudio.startWarDrums(this.level.hasBoss);
      this.emitHud();
    }
  }

  private executeJump() {
    this.player.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.player.vy = -715;
    mewarAudio.playJump();
    this.spawnDustBurst(this.player.x, this.groundY, 10, '#d6b27c');
  }

  triggerJump() {
    if (this.phase !== 'PLAYING') return;
    if (this.player.grounded || this.coyoteTimer > 0) {
      this.executeJump();
    } else {
      // Buffer jump slightly before landing for ultra-responsive adventure feel
      this.jumpBufferTimer = 0.15;
    }
  }

  triggerAttack(weaponOverride?: WeaponId) {
    if (this.phase !== 'PLAYING') return;
    const weapon = weaponOverride || this.player.activeWeapon;
    if (this.player.cooldowns[weapon] > 0) {
      // Stack up to 3 rapid combo inputs so chained swings never drop
      if (this.attackStack.length < 3) {
        this.attackStack.push({ weapon, expires: this.elapsed + 0.28 });
      }
      return;
    }
    this.executeAttack(weapon);
  }

  private executeAttack(weapon: WeaponId) {
    this.player.activeWeapon = weapon;
    const meta = WEAPON_INFO[weapon];
    const upgLvl = this.upgrades[weapon];
    const dmgScale = 1 + (upgLvl - 1) * 0.18;
    const comboMult = 1 + Math.min(0.6, this.combo * 0.06);
    const damage = Math.round(meta.baseDamage * dmgScale * comboMult);

    this.player.cooldowns[weapon] = meta.cooldown * Math.max(0.68, 1 - (upgLvl - 1) * 0.03);
    this.player.attackAnim = 0.24;
    this.player.blocking = false;

    if (weapon === 'talwar') {
      mewarAudio.playSwordSlash();
      this.player.vx = this.player.facing * 240;
      this.slashes.push({
        x: this.player.x + this.player.facing * 72,
        y: this.player.y - 84,
        radius: 102,
        facing: this.player.facing,
        life: 0.24,
        maxLife: 0.24,
        color: '#fde047',
        kind: 'talwar',
      });
      this.spawnDirectionalSparks(this.player.x + this.player.facing * 58, this.player.y - 88, this.player.facing, 6, '#fef08a');
      this.checkMeleeHits(meta.range + 12, damage, false);
    } else if (weapon === 'bhala') {
      mewarAudio.playSpearThrow();
      this.player.vx = -this.player.facing * 120; // Spear thrust recoil kick
      this.projectiles.push({
        x: this.player.x + this.player.facing * 64,
        y: this.player.y - 96,
        vx: this.player.facing * 940,
        vy: -16,
        fromPlayer: true,
        damage,
        life: 1.15,
        pierce: 2 + (upgLvl >= 5 ? 1 : 0),
        color: '#fb923c',
      });
      this.particles.push({
        x: this.player.x + this.player.facing * 62,
        y: this.player.y - 96,
        vx: 0,
        vy: 0,
        size: 10,
        alpha: 0.9,
        life: 0.22,
        maxLife: 0.22,
        color: '#fb923c',
        kind: 'ring',
      });
      this.spawnDirectionalSparks(this.player.x + this.player.facing * 64, this.player.y - 96, this.player.facing, 10, '#fde047');
    } else if (weapon === 'katar') {
      mewarAudio.playKatarDash();
      this.player.dashTimer = 0.2;
      this.player.vx = this.player.facing * 760;
      this.slashes.push({
        x: this.player.x + this.player.facing * 64,
        y: this.player.y - 78,
        radius: 86,
        facing: this.player.facing,
        life: 0.22,
        maxLife: 0.22,
        color: '#fb7185',
        kind: 'katar',
      });
      this.spawnDustBurst(this.player.x, this.groundY, 8, '#d6b27c');
      this.checkMeleeHits(meta.range + 52, damage, true);
    }
  }

  private checkMeleeHits(range: number, damage: number, breaksShield: boolean) {
    let hitAny = false;
    for (const enemy of this.enemies) {
      const dx = enemy.x - this.player.x;
      const inFront = Math.sign(dx) === this.player.facing || Math.abs(dx) < 42;
      const dist = Math.abs(dx);
      if (inFront && dist <= range + enemy.width * 0.45 && Math.abs(enemy.y - this.player.y) < 120) {
        hitAny = true;
        this.applyDamageToEnemy(enemy, damage, breaksShield);
      }
    }
    if (hitAny) {
      this.hitstopTimer = Math.max(this.hitstopTimer, breaksShield ? 0.055 : 0.032);
      this.triggerShake(breaksShield ? 9 : 5, 0.12);
    }
  }

  private applyDamageToEnemy(enemy: Enemy, rawDamage: number, breaksShield: boolean) {
    if (enemy.shielded && !breaksShield) {
      const reduced = Math.max(6, Math.round(rawDamage * 0.3));
      enemy.hp -= reduced;
      enemy.vx = this.player.facing * 120;
      enemy.hurtFlash = 0.12;
      mewarAudio.playParry();
      this.spawnSparks(enemy.x - this.player.facing * 20, enemy.y - 68, 7, '#e2e8f0');
      this.texts.push({
        x: enemy.x,
        y: enemy.y - enemy.height - 16,
        vy: -70,
        text: `GUARD -${reduced}`,
        color: '#e2e8f0',
        scale: 0.9,
        life: 0.65,
        maxLife: 0.65,
      });
    } else {
      let dmg = rawDamage;
      let label = `-${dmg}`;
      let color = '#fde047';
      let isCrit = false;

      if (enemy.shielded && breaksShield) {
        enemy.shielded = false;
        dmg = Math.round(rawDamage * 1.35);
        label = `SHATTER! -${dmg}`;
        color = '#fb923c';
        isCrit = true;
      } else if (Math.random() < 0.22 + (this.upgrades.katar - 1) * 0.02) {
        dmg = Math.round(rawDamage * 1.45);
        label = `CRIT! -${dmg}`;
        color = '#fef08a';
        isCrit = true;
      }

      enemy.hp -= dmg;
      enemy.vx = this.player.facing * (enemy.kind === 'boss' ? 115 : 265);
      enemy.hurtFlash = 0.16;
      enemy.recoilTimer = 0.22;
      this.combo += 1;
      this.comboTimer = 3.2;
      this.score += dmg + this.combo * 12;
      this.hitMarkerTimer = 0.22;
      this.hitMarkerKind = isCrit ? 2 : 1;
      mewarAudio.playHit(isCrit);
      if (isCrit) {
        mewarAudio.playSteelClash();
        this.particles.push({
          x: enemy.x,
          y: enemy.y - enemy.height * 0.55,
          vx: 0,
          vy: 0,
          size: 14,
          alpha: 0.95,
          life: 0.28,
          maxLife: 0.28,
          color: '#fde047',
          kind: 'ring',
        });
      }
      this.spawnDirectionalSparks(
        enemy.x,
        enemy.y - enemy.height * 0.55,
        this.player.facing,
        isCrit ? 18 : 10,
        isCrit ? '#fb923c' : '#fde047',
      );
      this.spawnDustBurst(enemy.x, this.groundY, isCrit ? 6 : 3, '#c29b6c');
      this.texts.push({
        x: enemy.x + (Math.random() - 0.5) * 20,
        y: enemy.y - enemy.height - 12,
        vy: -88,
        text: label,
        color,
        scale: isCrit ? 1.18 : 1,
        life: 0.72,
        maxLife: 0.72,
      });
    }
  }

  private spawnEnemy() {
    const isBossNext = this.level.hasBoss && !this.bossSpawned && this.spawnedCount >= this.level.totalEnemies - 1;
    let kind: EnemyKind = 'swordsman';
    if (isBossNext) {
      kind = 'boss';
      this.bossSpawned = true;
    } else {
      const r = Math.random();
      if (r < this.level.archerRatio) kind = 'archer';
      else if (r < this.level.archerRatio + this.level.shieldRatio) kind = 'shield';
      else if (r < this.level.archerRatio + this.level.shieldRatio + this.level.cavalryRatio) kind = 'cavalry';
    }

    const fromRight = kind === 'boss' ? true : Math.random() > 0.2;
    const baseHp =
      kind === 'boss' ? 460 : kind === 'cavalry' ? 145 : kind === 'shield' ? 130 : kind === 'archer' ? 76 : 95;
    const maxHp = Math.round(baseHp * this.level.enemyHpScale);

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x: fromRight ? this.worldW + 60 : -60,
      y: this.groundY,
      vx: 0,
      hp: maxHp,
      maxHp,
      shielded: kind === 'shield',
      facing: fromRight ? -1 : 1,
      attackCooldown: 1.0 + Math.random() * 1.1,
      telegraphTimer: 0,
      hurtFlash: 0,
      animTime: Math.random() * 6,
      width: kind === 'boss' ? 88 : kind === 'cavalry' ? 92 : 52,
      height: kind === 'boss' ? 145 : kind === 'cavalry' ? 124 : 98,
      name: kind === 'boss' ? this.level.bossName : undefined,
    });

    this.spawnedCount += 1;
    if (kind === 'boss') {
      this.bannerText = `${this.level.bossName.toUpperCase()} ENTERS BATTLE`;
      this.bannerTimer = 2.0;
      this.triggerShake(10, 0.25);
    }
  }

  private damagePlayer(rawAmount: number, fromX: number) {
    if (this.player.invulnTimer > 0 || this.phase !== 'PLAYING') return;

    const dirToEnemy = fromX >= this.player.x ? 1 : -1;
    const facingThreat = dirToEnemy === this.player.facing || Math.abs(fromX - this.player.x) < 40;

    if (this.player.blocking && facingThreat) {
      const perfectParry = this.elapsed - this.player.blockStartTime < 0.28;
      if (perfectParry) {
        mewarAudio.playParry();
        this.hitstopTimer = 0.065;
        this.triggerShake(7, 0.14);
        this.score += 120;
        this.combo += 2;
        this.comboTimer = 3.2;
        this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 10);
        this.particles.push({
          x: this.player.x + this.player.facing * 42,
          y: this.player.y - 78,
          vx: 0,
          vy: 0,
          size: 16,
          alpha: 1,
          life: 0.35,
          maxLife: 0.35,
          color: '#fde047',
          kind: 'ring',
        });
        this.texts.push({
          x: this.player.x,
          y: this.player.y - 148,
          vy: -75,
          text: 'PERFECT PARRY! +10 DHAL',
          color: '#fef08a',
          scale: 1.15,
          life: 0.85,
          maxLife: 0.85,
        });
        return;
      }
      const reduced = Math.max(3, Math.round(rawAmount * (0.35 - Math.min(0.18, (this.upgrades.dhal - 1) * 0.02))));
      const armorAbsorb = Math.min(this.player.armor, Math.ceil(reduced * 0.75));
      this.player.armor = Math.max(0, this.player.armor - armorAbsorb);
      const hpLoss = reduced - armorAbsorb;
      this.player.hp = Math.max(0, this.player.hp - hpLoss);
      this.damageTaken += hpLoss;
      mewarAudio.playParry();
      this.spawnSparks(this.player.x + this.player.facing * 36, this.player.y - 78, 8, '#fde68a');
      this.texts.push({
        x: this.player.x,
        y: this.player.y - 140,
        vy: -65,
        text: hpLoss > 0 ? `BLOCK -${hpLoss}` : `DHAL BLOCKED`,
        color: '#e2e8f0',
        scale: 0.92,
        life: 0.65,
        maxLife: 0.65,
      });
      if (this.player.hp <= 0) {
        this.phase = 'DEFEAT';
        mewarAudio.stopWarDrums();
        this.emitHud();
      }
      return;
    }

    let remainingDamage = rawAmount;
    if (this.player.armor > 0) {
      const vestAbsorb = Math.min(this.player.armor, Math.round(rawAmount * 0.55));
      this.player.armor = Math.max(0, this.player.armor - vestAbsorb);
      remainingDamage = Math.max(1, rawAmount - vestAbsorb);
      if (this.player.armor === 0) {
        this.spawnSparks(this.player.x, this.player.y - 84, 14, '#7dd3fc');
      }
    }

    this.player.hp = Math.max(0, this.player.hp - remainingDamage);
    this.damageTaken += remainingDamage;
    this.player.hurtFlash = 0.22;
    this.player.invulnTimer = 0.42;
    this.combo = 0;
    mewarAudio.playPlayerHurt();
    this.triggerShake(8, 0.16);
    this.texts.push({
      x: this.player.x,
      y: this.player.y - 142,
      vy: -70,
      text: remainingDamage < rawAmount ? `-${remainingDamage} (DHAL)` : `-${remainingDamage}`,
      color: '#f87171',
      scale: 1.05,
      life: 0.72,
      maxLife: 0.72,
    });

    if (this.player.hp <= 0) {
      this.phase = 'DEFEAT';
      mewarAudio.stopWarDrums();
      this.emitHud();
    }
  }

  private triggerShake(intensity: number, duration: number) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnSparks(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 290;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 2.5 + Math.random() * 3.5,
        alpha: 1,
        life: 0.28 + Math.random() * 0.28,
        maxLife: 0.56,
        color,
        kind: 'spark',
      });
    }
  }

  private spawnDirectionalSparks(x: number, y: number, facing: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.15;
      const baseAng = facing >= 0 ? spread : Math.PI + spread;
      const spd = 220 + Math.random() * 360;
      this.particles.push({
        x,
        y,
        vx: Math.cos(baseAng) * spd,
        vy: Math.sin(baseAng) * spd - 80,
        size: 2.2 + Math.random() * 3.2,
        alpha: 1,
        life: 0.24 + Math.random() * 0.24,
        maxLife: 0.48,
        color: i % 3 === 0 ? '#ffffff' : color,
        kind: 'spark',
      });
    }
  }

  private spawnDustBurst(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y - Math.random() * 14,
        vx: (Math.random() - 0.5) * 140,
        vy: -30 - Math.random() * 75,
        size: 6 + Math.random() * 10,
        alpha: 0.55,
        life: 0.38 + Math.random() * 0.25,
        maxLife: 0.63,
        color,
        kind: 'dust',
      });
    }
  }

  private spawnVictoryPetals() {
    for (let i = 0; i < 45; i++) {
      this.particles.push({
        x: Math.random() * this.worldW,
        y: -20 - Math.random() * 180,
        vx: (Math.random() - 0.5) * 60,
        vy: 55 + Math.random() * 75,
        size: 5 + Math.random() * 5,
        alpha: 0.95,
        life: 3.5 + Math.random() * 2,
        maxLife: 5.5,
        color: i % 2 === 0 ? '#f97316' : '#facc15',
        kind: 'petal',
      });
    }
  }

  private update(dt: number) {
    this.elapsed += dt;
    if (this.phase === 'PAUSED') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.shakeTimer > 0) this.shakeTimer -= dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Update ambient weather particles
    for (const m of this.ambients) {
      m.x += m.vx * dt;
      m.y += m.vy * dt + Math.sin(this.elapsed * 1.8 + m.phase) * 10 * dt;
      if (m.x < -10) m.x = this.worldW + 10;
      if (m.x > this.worldW + 10) m.x = -10;
      if (m.y < -10) m.y = this.groundY - 10;
      if (m.y > this.groundY) m.y = 10;
    }

    // Update VFX particles even during victory celebration
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'ring') {
        p.size += 210 * dt;
        p.alpha = p.life / p.maxLife;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'spark') p.vy += 420 * dt;
        p.alpha = Math.max(0, p.life / p.maxLife);
      }
    }

    if (this.phase !== 'PLAYING') return;

    // Cooldowns & timers
    this.player.cooldowns.talwar = Math.max(0, this.player.cooldowns.talwar - dt);
    this.player.cooldowns.bhala = Math.max(0, this.player.cooldowns.bhala - dt);
    this.player.cooldowns.katar = Math.max(0, this.player.cooldowns.katar - dt);
    this.player.hurtFlash = Math.max(0, this.player.hurtFlash - dt);
    this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    this.player.attackAnim = Math.max(0, this.player.attackAnim - dt);
    this.player.landSquash = Math.max(0, this.player.landSquash - dt);
    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.hitMarkerTimer <= 0) this.hitMarkerKind = 0;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Drain buffered stacked combo attacks immediately when weapon is ready
    while (this.attackStack.length > 0 && this.attackStack[0].expires < this.elapsed) {
      this.attackStack.shift();
    }
    if (this.attackStack.length > 0) {
      const next = this.attackStack[0];
      if (this.player.cooldowns[next.weapon] <= 0) {
        this.attackStack.shift();
        this.executeAttack(next.weapon);
      }
    }

    // Update jump buffer & coyote time
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.player.grounded) this.coyoteTimer = 0.12;
    else if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    // Regenerate stamina slowly & auto-scroll in Running Mode
    this.player.stamina = Math.min(100, this.player.stamina + (this.playMode === 'running' ? -6 : 16) * dt);
    if (this.playMode === 'running' && this.player.stamina <= 2) {
      this.player.stamina = 10;
      this.setPlayMode('fighting');
    }

    // Horizontal movement (Running Mode gives PUBG/Free Fire tactical sprint speed + forward momentum)
    if (this.player.dashTimer > 0) {
      this.player.dashTimer -= dt;
      if (Math.random() < 0.75) {
        this.afterImages.push({
          x: this.player.x,
          y: this.player.y,
          alpha: 0.48,
          facing: this.player.facing,
        });
      }
    } else {
      const gpMove = this.pollGamepad();
      let move = gpMove !== 0 ? gpMove : this.touchMove;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move += 1;
      move = Math.max(-1, Math.min(1, move));
      const isRunning = this.playMode === 'running' && !this.player.blocking;
      const sensBoost = 0.72 + this.sensitivity * 0.28;
      const moveSpeed = (this.player.blocking ? 195 : (isRunning ? 560 : 410) + (this.upgrades.chetak - 1) * 14) * sensBoost;
      const responsiveness = Math.min(1, dt * (14 + this.sensitivity * 10));

      if (isRunning && move === 0) {
        // Auto-stride forward in Gallop stance with full realistic gallop animation
        this.player.facing = 1;
        this.player.isGalloping = true;
        this.player.vx = this.player.vx * (1 - responsiveness);
        this.worldScroll += 325 * dt;
        this.distanceTraveled = Math.min(this.distanceTotal, this.distanceTraveled + 34 * dt);
        this.player.gallopPhase += dt * 15.5;
      } else {
        const targetVx = move * moveSpeed;
        this.player.vx += (targetVx - this.player.vx) * responsiveness;
        this.player.isGalloping = move !== 0;
        if (move !== 0) {
          this.player.facing = move > 0 ? 1 : -1;
          this.player.gallopPhase += dt * (isRunning ? 16 : 13.5);
          if (move > 0) {
            this.worldScroll += (isRunning ? 345 : 135) * dt;
            this.distanceTraveled = Math.min(this.distanceTotal, this.distanceTraveled + (isRunning ? 38 : 12) * dt);
          }
        } else {
          this.player.gallopPhase += dt * 3.2;
        }
      }

      // Trigger realistic hoofbeat audio & earth dust plumes synced to Chetak's actual stride impact
      const curSin = Math.sin(this.player.gallopPhase);
      if (this.player.grounded && this.player.isGalloping && this.player.lastGallopSin > 0 && curSin <= 0) {
        mewarAudio.playHoofbeat(isRunning);
        this.spawnDustBurst(this.player.x - this.player.facing * 24, this.groundY, isRunning ? 5 : 3, '#c89d68');
        // Kick up a couple flying earth pebbles on hard gallop
        if (isRunning) {
          for (let p = 0; p < 2; p++) {
            this.particles.push({
              x: this.player.x - this.player.facing * (18 + Math.random() * 24),
              y: this.groundY - 4,
              vx: -this.player.facing * (160 + Math.random() * 140),
              vy: -95 - Math.random() * 80,
              size: 2.8 + Math.random() * 2,
              alpha: 0.85,
              life: 0.35,
              maxLife: 0.35,
              color: '#5c3a21',
              kind: 'spark',
            });
          }
        }
      }
      this.player.lastGallopSin = curSin;

      if (this.player.grounded && this.player.isGalloping && Math.random() < (isRunning ? 0.5 : 0.25)) {
        this.particles.push({
          x: this.player.x - this.player.facing * 32,
          y: this.groundY - 4,
          vx: -this.player.facing * (isRunning ? 155 : 65) - Math.random() * 55,
          vy: -16 - Math.random() * 32,
          size: 5 + Math.random() * 5,
          alpha: 0.38,
          life: 0.32,
          maxLife: 0.32,
          color: '#d6b27c',
          kind: 'dust',
        });
      }
    }

    // Spawn trail supply pickups (Surya Medkits & Gold Mohurs) in Running Mode
    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer <= 0 && this.pickups.length < 3) {
      this.pickupSpawnTimer = this.playMode === 'running' ? 3.2 : 6.0;
      const isMedkit = Math.random() < 0.42 && this.player.medkits < 5;
      this.pickups.push({
        x: this.worldW + 40,
        y: this.groundY - 42,
        kind: isMedkit ? 'medkit' : 'mohur',
        life: 12,
      });
    }

    // Update & collect pickups
    const scrollDx = this.playMode === 'running' ? 230 * dt : 70 * dt;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.x -= scrollDx;
      pk.life -= dt;
      if (Math.abs(pk.x - this.player.x) < 58 && Math.abs(pk.y - (this.player.y - 54)) < 96) {
        if (pk.kind === 'medkit') {
          this.player.medkits = Math.min(5, this.player.medkits + 1);
          this.texts.push({ x: pk.x, y: pk.y - 25, vy: -50, text: '+1 MEDKIT', color: '#4ade80', scale: 1, life: 0.85, maxLife: 0.85 });
        } else {
          this.score += 120;
          this.mohursEarned += 15;
          this.texts.push({ x: pk.x, y: pk.y - 25, vy: -50, text: '+15 MOHUR', color: '#fde047', scale: 1, life: 0.85, maxLife: 0.85 });
        }
        mewarAudio.playParry();
        this.pickups.splice(i, 1);
        continue;
      }
      if (pk.x < -60 || pk.life <= 0) {
        this.pickups.splice(i, 1);
      }
    }

    // Story Point progression (Point 1 -> Point 2 -> Point 3)
    const ratioDefeated = this.defeated / Math.max(1, this.level.totalEnemies);
    if (this.storyPoint === 1 && (this.distanceTraveled >= this.distanceTotal * 0.35 || ratioDefeated >= 0.25)) {
      this.storyPoint = 2;
      this.bannerText = 'POINT 2 · BREACH THE OUTPOST';
      this.bannerTimer = 2.0;
    } else if (this.storyPoint === 2 && (ratioDefeated >= 0.65 || this.enemies.some((e) => e.kind === 'boss'))) {
      this.storyPoint = 3;
      this.bannerText = this.level.hasBoss ? `POINT 3 · DUEL ${this.level.bossName.toUpperCase()}` : 'POINT 3 · SECURE THE FORT GATE';
      this.bannerTimer = 2.2;
    }

    this.player.x = Math.max(70, Math.min(this.worldW - 70, this.player.x + this.player.vx * dt));

    // Gravity & jumping
    if (!this.player.grounded) {
      this.player.vy += 1780 * dt;
      this.player.y += this.player.vy * dt;
      if (this.player.y >= this.groundY) {
        this.player.y = this.groundY;
        this.player.vy = 0;
        this.player.grounded = true;
        this.player.landSquash = 0.18;
        mewarAudio.playHoofbeat(true);
        this.spawnDustBurst(this.player.x, this.groundY, 10, '#d6b27c');
        if (this.jumpBufferTimer > 0) {
          this.executeJump();
        }
      }
    }

    // Spawn enemies progressively
    const maxConcurrent = Math.min(6, 3 + Math.floor(this.level.number / 40));
    if (this.spawnedCount < this.level.totalEnemies && this.enemies.length < maxConcurrent) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        this.spawnTimer = Math.max(0.8, 1.8 - this.level.number * 0.003);
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (!pr.fromPlayer) pr.vy += 260 * dt;
      pr.life -= dt;

      if (pr.fromPlayer && Math.random() < 0.7) {
        this.particles.push({
          x: pr.x,
          y: pr.y,
          vx: -pr.vx * 0.05,
          vy: (Math.random() - 0.5) * 40,
          size: 3.5,
          alpha: 0.8,
          life: 0.18,
          maxLife: 0.18,
          color: '#fbbf24',
          kind: 'ember',
        });
      }

      if (pr.fromPlayer) {
        for (const enemy of this.enemies) {
          if (Math.abs(pr.x - enemy.x) < enemy.width * 0.55 && Math.abs(pr.y - (enemy.y - enemy.height * 0.55)) < enemy.height * 0.55) {
            this.applyDamageToEnemy(enemy, pr.damage, false);
            pr.pierce -= 1;
            if (pr.pierce <= 0) {
              pr.life = 0;
              break;
            }
          }
        }
      } else {
        if (Math.abs(pr.x - this.player.x) < 42 && Math.abs(pr.y - (this.player.y - 72)) < 58) {
          this.damagePlayer(pr.damage, pr.x);
          pr.life = 0;
        }
      }

      if (pr.life <= 0 || pr.x < -80 || pr.x > this.worldW + 80 || pr.y > this.groundY + 20) {
        this.projectiles.splice(i, 1);
      }
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animTime += dt * 7;
      e.hurtFlash = Math.max(0, e.hurtFlash - dt);
      e.recoilTimer = Math.max(0, (e.recoilTimer || 0) - dt);
      e.attackCooldown -= dt;

      if (e.hp <= 0) {
        this.defeated += 1;
        this.score += e.kind === 'boss' ? 950 : e.kind === 'cavalry' ? 220 : 140;
        const label =
          e.kind === 'boss'
            ? e.name || 'Commander'
            : e.kind === 'cavalry'
            ? 'Cavalry Lancer'
            : e.kind === 'shield'
            ? 'Shield Guard'
            : e.kind === 'archer'
            ? 'Royal Archer'
            : 'Mughal Swordsman';
        this.killFeed = [
          {
            id: this.nextFeedId++,
            weapon: WEAPON_INFO[this.player.activeWeapon].name.toUpperCase(),
            victim: label,
            crit: e.kind === 'boss' || this.hitMarkerKind === 2,
          },
          ...this.killFeed,
        ].slice(0, 3);
        this.spawnSparks(e.x, e.y - 54, e.kind === 'boss' ? 32 : 14, '#fb923c');
        this.spawnDustBurst(e.x, this.groundY, 10, '#c29b6c');
        // Small Surya heal lotus reward on boss/heavy defeat
        if (e.kind === 'boss' || Math.random() < 0.16) {
          const heal = e.kind === 'boss' ? 40 : 18;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
          this.texts.push({
            x: this.player.x,
            y: this.player.y - 155,
            vy: -55,
            text: `+${heal} HP`,
            color: '#4ade80',
            scale: 1,
            life: 0.9,
            maxLife: 0.9,
          });
        }
        this.enemies.splice(i, 1);
        continue;
      }

      const dx = this.player.x - e.x;
      const absDx = Math.abs(dx);
      e.facing = dx >= 0 ? 1 : -1;

      const preferredRange = e.kind === 'archer' ? 370 : e.kind === 'boss' ? 112 : e.kind === 'cavalry' ? 115 : 86;
      const baseSpeed =
        (e.kind === 'cavalry' ? 220 : e.kind === 'boss' ? 132 : e.kind === 'archer' ? 95 : e.kind === 'shield' ? 90 : 142) *
        this.level.enemySpeedScale;

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        e.vx *= 0.85;
        if (e.telegraphTimer <= 0) {
          if (e.kind === 'archer') {
            mewarAudio.playSpearThrow();
            this.projectiles.push({
              x: e.x + e.facing * 24,
              y: e.y - 74,
              vx: e.facing * 490,
              vy: -95,
              fromPlayer: false,
              damage: Math.round(12 + this.level.number * 0.08),
              life: 2.2,
              pierce: 1,
              color: '#f87171',
            });
          } else if (absDx < preferredRange + 35) {
            this.slashes.push({
              x: e.x + e.facing * 42,
              y: e.y - 76,
              radius: e.kind === 'boss' ? 88 : 62,
              facing: e.facing,
              life: 0.2,
              maxLife: 0.2,
              color: '#f87171',
              kind: 'enemy',
            });
            const dmg =
              e.kind === 'boss'
                ? Math.round(24 + this.level.number * 0.1)
                : e.kind === 'cavalry'
                  ? Math.round(17 + this.level.number * 0.08)
                  : Math.round(11 + this.level.number * 0.06);
            this.damagePlayer(dmg, e.x);
          }
          e.attackCooldown = e.kind === 'boss' ? 1.35 : e.kind === 'archer' ? 2.1 : 1.55;
        }
      } else if (absDx > preferredRange) {
        e.vx = e.facing * baseSpeed;
      } else {
        e.vx *= 0.78;
        if (e.attackCooldown <= 0) {
          e.telegraphTimer = e.kind === 'boss' ? 0.52 : 0.42;
        }
      }

      e.x += e.vx * dt;
      // Keep enemies softly spaced apart
      if (e.x < 50 && this.spawnedCount > 0) e.x = Math.max(-50, e.x);
    }

    // Update slash arcs, floating text, afterimages
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy * dt;
      t.life -= dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.afterImages.length - 1; i >= 0; i--) {
      this.afterImages[i].alpha -= dt * 2.4;
      if (this.afterImages[i].alpha <= 0) this.afterImages.splice(i, 1);
    }

    // Victory check
    if (this.spawnedCount >= this.level.totalEnemies && this.enemies.length === 0 && !this.victoryProcessed) {
      this.victoryProcessed = true;
      this.phase = 'VICTORY';
      const hpRatio = this.player.hp / this.player.maxHp;
      this.starsEarned = hpRatio >= 0.75 ? 3 : hpRatio >= 0.4 ? 2 : 1;
      this.mohursEarned += this.level.mohurReward + this.starsEarned * 25;
      mewarAudio.playVictoryFanfare();
      this.spawnVictoryPetals();
      this.emitHud();
      return;
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private emitHud() {
    const boss = this.enemies.find((e) => e.kind === 'boss');
    this.onHudUpdate({
      phase: this.phase,
      playMode: this.playMode,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      armor: Math.ceil(this.player.armor),
      maxArmor: this.player.maxArmor,
      stamina: Math.round(this.player.stamina),
      medkits: this.player.medkits,
      score: Math.round(this.score),
      combo: this.combo,
      defeated: this.defeated,
      totalEnemies: this.level.totalEnemies,
      activeWeapon: this.player.activeWeapon,
      blocking: this.player.blocking,
      bossName: boss?.name || null,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss?.maxHp || 0,
      starsEarned: this.starsEarned,
      mohursEarned: this.mohursEarned,
      bannerText: this.bannerText,
      cooldowns: { ...this.player.cooldowns },
      distanceLeft: Math.max(0, Math.round(this.distanceTotal - this.distanceTraveled)),
      distanceTotal: this.distanceTotal,
      journeyProgress: Math.max(0, Math.min(1, this.distanceTraveled / Math.max(1, this.distanceTotal))),
      gamepadConnected: this.gamepadConnected,
      storyPoint: this.storyPoint,
      hitMarker: this.hitMarkerTimer > 0 ? this.hitMarkerKind : 0,
      killFeed: this.killFeed,
      radarPlayerX: Math.max(0, Math.min(1, this.player.x / this.worldW)),
      radarEnemies: this.enemies.map((e) => ({
        x: Math.max(0, Math.min(1, e.x / this.worldW)),
        isBoss: e.kind === 'boss',
      })),
      radarPickups: this.pickups.map((p) => ({
        x: Math.max(0, Math.min(1, p.x / this.worldW)),
        kind: p.kind,
      })),
    });
  }

  private render() {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const scaleX = cw / this.worldW;
    const scaleY = ch / this.worldH;

    ctx.save();
    ctx.scale(scaleX, scaleY);

    // Screen shake offset
    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.25);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 1.4);
    }

    // 1. Sky gradient + painted fort backdrop
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.groundY);
    skyGrad.addColorStop(0, this.level.skyTop);
    skyGrad.addColorStop(1, this.level.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.worldW, this.worldH);

    if (this.bgReady && this.bgImage) {
      const parallax = ((this.player.x - this.worldW * 0.5) / this.worldW) * -32;
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.drawImage(this.bgImage, parallax - 40, -10, this.worldW + 80, this.groundY + 40);
      ctx.restore();
    }

    // Atmospheric warmth / twilight wash
    const wash = ctx.createLinearGradient(0, 0, 0, this.groundY);
    wash.addColorStop(0, 'rgba(18, 12, 8, 0.28)');
    wash.addColorStop(0.65, 'rgba(217, 91, 22, 0.08)');
    wash.addColorStop(1, 'rgba(24, 15, 10, 0.55)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, this.worldW, this.groundY);

    // Surya sun / moon rays + diagonal volumetric god-rays
    const sunX = 980;
    const sunY = 148;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 240);
    sunGlow.addColorStop(0, this.level.mood === 'night' ? 'rgba(226,232,240,0.48)' : 'rgba(253,224,71,0.52)');
    sunGlow.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 240, 0, Math.PI * 2);
    ctx.fill();

    // Diagonal sweeping sunbeams across fortress pass
    if (this.level.mood !== 'night') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i++) {
        const sway = Math.sin(this.elapsed * 0.45 + i * 1.6) * 28;
        const bx = 260 + i * 240 + sway;
        const beamGrad = ctx.createLinearGradient(sunX, sunY, bx - 180, this.groundY);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
        beamGrad.addColorStop(0.6, 'rgba(245, 158, 11, 0.05)');
        beamGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(sunX - 30, sunY);
        ctx.lineTo(sunX + 35, sunY);
        ctx.lineTo(bx + 90, this.groundY);
        ctx.lineTo(bx - 120, this.groundY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Horizon dust haze layer blending painted fort into battle road
    const haze = ctx.createLinearGradient(0, this.groundY - 120, 0, this.groundY + 12);
    haze.addColorStop(0, 'rgba(217, 119, 6, 0)');
    haze.addColorStop(0.75, this.level.mood === 'night' ? 'rgba(30, 41, 59, 0.42)' : 'rgba(180, 83, 9, 0.28)');
    haze.addColorStop(1, 'rgba(18, 13, 10, 0.65)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, this.groundY - 120, this.worldW, 132);

    // Battle road ground plane with perspective stone/sand ridges
    const groundGrad = ctx.createLinearGradient(0, this.groundY, 0, this.worldH);
    groundGrad.addColorStop(0, '#6b4226');
    groundGrad.addColorStop(0.32, '#422818');
    groundGrad.addColorStop(1, '#140c08');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, this.groundY, this.worldW, this.worldH - this.groundY);

    // Subtle parallax stone/sand ridge marks along road
    ctx.fillStyle = 'rgba(232, 176, 75, 0.1)';
    for (let i = 0; i < 16; i++) {
      const rx = ((i * 110 - this.worldScroll * 0.7 - this.player.x * 0.18) % (this.worldW + 160) + (this.worldW + 160)) % (this.worldW + 160) - 80;
      ctx.fillRect(rx, this.groundY + 26 + (i % 3) * 28, 56, 3);
    }

    // Golden horizon rim line
    ctx.fillStyle = 'rgba(232, 176, 75, 0.48)';
    ctx.fillRect(0, this.groundY, this.worldW, 3);

    // Decorative saffron Mewar battle standards with Surya emblem
    for (let i = 0; i < 4; i++) {
      const fx = ((160 + i * 330 - this.worldScroll * 0.25 - this.player.x * 0.06) % (this.worldW + 200) + (this.worldW + 200)) % (this.worldW + 200) - 100;
      ctx.fillStyle = '#3f2818';
      ctx.fillRect(fx, this.groundY - 134, 5, 134);
      // Golden finial spear tip
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(fx + 2.5, this.groundY - 148);
      ctx.lineTo(fx + 8, this.groundY - 134);
      ctx.lineTo(fx - 3, this.groundY - 134);
      ctx.closePath();
      ctx.fill();
      const wave = Math.sin(this.elapsed * 4.2 + i * 1.4) * 9;
      ctx.fillStyle = '#d95b16';
      ctx.beginPath();
      ctx.moveTo(fx + 5, this.groundY - 128);
      ctx.quadraticCurveTo(fx + 30, this.groundY - 122 + wave * 0.5, fx + 54, this.groundY - 114 + wave);
      ctx.lineTo(fx + 5, this.groundY - 96);
      ctx.closePath();
      ctx.fill();
      // Mewar Surya gold dot on flag
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(fx + 19, this.groundY - 112 + wave * 0.18, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Adventure Checkpoint Fire Braziers marking story points along the road
    for (let i = 0; i < 2; i++) {
      const lit = this.storyPoint >= i + 2;
      const bx =
        (((420 + i * 520 - this.worldScroll * 0.22 - this.player.x * 0.05) % (this.worldW + 240)) +
          (this.worldW + 240)) %
          (this.worldW + 240) -
        120;
      ctx.fillStyle = '#3a2417';
      ctx.fillRect(bx - 8, this.groundY - 76, 16, 76);
      ctx.fillStyle = '#5c3a22';
      ctx.beginPath();
      ctx.moveTo(bx - 22, this.groundY - 76);
      ctx.lineTo(bx + 22, this.groundY - 76);
      ctx.lineTo(bx + 12, this.groundY - 58);
      ctx.lineTo(bx - 12, this.groundY - 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(232, 176, 75, 0.45)';
      ctx.fillRect(bx - 20, this.groundY - 78, 40, 3);
      if (lit) {
        const flicker = Math.sin(this.elapsed * 12 + i * 2) * 5;
        const glow = ctx.createRadialGradient(bx, this.groundY - 94, 4, bx, this.groundY - 94, 52);
        glow.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
        glow.addColorStop(0.5, 'rgba(234, 88, 12, 0.25)');
        glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(bx, this.groundY - 94, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(bx - 12, this.groundY - 78);
        ctx.quadraticCurveTo(bx, this.groundY - 124 + flicker, bx + 12, this.groundY - 78);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(bx - 6, this.groundY - 78);
        ctx.quadraticCurveTo(bx, this.groundY - 106 + flicker * 0.7, bx + 6, this.groundY - 78);
        ctx.fill();
      }
    }

    // Scenic low carved Rajasthani sandstone barricades
    for (const ob of this.obstacles) {
      ctx.fillStyle = '#4f311d';
      ctx.fillRect(ob.x - ob.width / 2, this.groundY - ob.height, ob.width, ob.height);
      ctx.fillStyle = '#321e11';
      ctx.fillRect(ob.x - ob.width / 2 + 6, this.groundY - ob.height + 10, ob.width - 12, ob.height - 14);
      ctx.fillStyle = 'rgba(232, 176, 75, 0.35)';
      ctx.fillRect(ob.x - ob.width / 2, this.groundY - ob.height, ob.width, 5);
    }

    // Ambient weather motes
    for (const m of this.ambients) {
      ctx.save();
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = this.level.mood === 'night' ? '#fde68a' : this.level.mood === 'dust' ? '#f59e0b' : '#fed7aa';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Render glowing trail pickups (Medkits & Gold Mohurs)
    for (const pk of this.pickups) {
      const bobY = pk.y + Math.sin(this.elapsed * 5 + pk.x * 0.04) * 6;
      ctx.save();
      ctx.translate(pk.x, bobY);
      ctx.fillStyle = pk.kind === 'medkit' ? 'rgba(74, 222, 128, 0.25)' : 'rgba(250, 204, 21, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      if (pk.kind === 'medkit') {
        ctx.fillStyle = '#14532d';
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-13, -13, 26, 26);
        ctx.strokeRect(-13, -13, 26, 26);
        ctx.fillStyle = '#dcfce7';
        ctx.fillRect(-3, -8, 6, 16);
        ctx.fillRect(-8, -3, 16, 6);
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Running Mode cinematic wind speed-lines
    if (this.playMode === 'running' && this.phase === 'PLAYING') {
      ctx.save();
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.16)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const ly = 80 + i * 74;
        const lx = ((this.worldW - ((this.elapsed * 980 + i * 210) % (this.worldW + 240))));
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx - 130, ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Katar dash ghost afterimages
    for (const img of this.afterImages) {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.5;
      this.drawHero(ctx, img.x, img.y, img.facing, true);
      ctx.restore();
    }

    // Enemies
    for (const e of this.enemies) {
      this.drawEnemy(ctx, e);
    }

    // Hero (Maharana Pratap on Chetak)
    this.drawHero(ctx, this.player.x, this.player.y, this.player.facing, false);

    // Weapon slash arcs (hero crescent blades, katar twin thrust, enemy steel swings)
    for (const arc of this.slashes) {
      ctx.save();
      const prog = arc.life / arc.maxLife;
      ctx.globalAlpha = prog;
      ctx.translate(arc.x, arc.y);
      ctx.scale(arc.facing, 1);
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.kind === 'talwar' ? 18 * prog + 4 : arc.kind === 'enemy' ? 11 * prog + 2 : 12 * prog + 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (arc.kind === 'talwar') {
        ctx.arc(0, 0, arc.radius, -Math.PI * 0.5, Math.PI * 0.42);
      } else if (arc.kind === 'enemy') {
        ctx.arc(0, 0, arc.radius, -Math.PI * 0.42, Math.PI * 0.35);
      } else {
        ctx.moveTo(-48, -18);
        ctx.lineTo(74, 0);
        ctx.moveTo(-40, 18);
        ctx.lineTo(80, 4);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = arc.kind === 'enemy' ? 2.5 : 4.5;
      ctx.stroke();
      ctx.restore();
    }

    // Projectiles (Bhala blazing spears & arrows)
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.rotate(ang);
      if (pr.fromPlayer) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-34, -3, 62, 6);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(40, 0);
        ctx.lineTo(20, -10);
        ctx.lineTo(20, 10);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-20, -2, 36, 4);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(12, -5);
        ctx.lineTo(12, 5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // VFX particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'petal') {
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(this.elapsed * 2 + p.x * 0.02);
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating combat numbers
    for (const t of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = `700 ${Math.round(20 * t.scale)}px "Cinzel", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#120d0a';
      ctx.fillText(t.text, t.x + 2, t.y + 2);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    // Low HP red edge vignette
    if (this.player.hp / this.player.maxHp < 0.3) {
      const pulse = 0.25 + Math.sin(this.elapsed * 7) * 0.1;
      const vig = ctx.createRadialGradient(this.worldW / 2, this.worldH / 2, 260, this.worldW / 2, this.worldH / 2, 760);
      vig.addColorStop(0, 'rgba(185,28,28,0)');
      vig.addColorStop(1, `rgba(185,28,28,${pulse})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.worldW, this.worldH);
    }

    ctx.restore();
  }

  private drawHero(ctx: CanvasRenderingContext2D, x: number, y: number, facing: number, ghost: boolean) {
    const sprite = getCachedSprite('hero');
    ctx.save();
    ctx.translate(x, y);

    const flash = !ghost && this.player.hurtFlash > 0;
    const galloping = this.player.grounded && this.player.isGalloping;
    const gallopSin = Math.sin(this.player.gallopPhase);
    const gallopCos = Math.cos(this.player.gallopPhase);
    const sprintBoost = this.playMode === 'running' && !this.player.blocking ? 1.18 : 0.92;

    // Realistic 4-beat horse suspension arc + idle breathing
    const bodyBob = this.player.grounded
      ? galloping
        ? -Math.pow(Math.abs(gallopSin), 0.72) * 18 * sprintBoost
        : Math.sin(this.elapsed * 3.1) * -3.5
      : -12;

    // Authentic forward charge lean + rocking stride pitch + rear-up leap angle
    const chargeLean = galloping ? 0.065 * sprintBoost : 0;
    const tilt = this.player.grounded
      ? galloping
        ? chargeLean + gallopCos * 0.055 * sprintBoost
        : Math.sin(this.elapsed * 2.1) * 0.012
      : Math.max(-0.26, Math.min(0.2, this.player.vy * -0.00032));

    // Subtle muscular squash & stretch on hoof push-off / landing impact
    const landFactor = this.player.landSquash / 0.18;
    const strideStretch = galloping ? Math.abs(gallopSin) * 0.045 : 0;
    const scaleX = 1 + landFactor * 0.09 + strideStretch - (this.player.grounded ? 0 : 0.03);
    const scaleY = 1 - landFactor * 0.08 - strideStretch * 0.55 + (this.player.grounded ? 0 : 0.04);

    // Kinetic lunge forward on attacks
    const attackLunge = this.player.attackAnim > 0 ? Math.sin(this.player.attackAnim * 14) * 26 : 0;

    // Ground contact shadow breathes with Chetak's actual stride height!
    if (!ghost) {
      const airHeight = Math.max(0, this.groundY - y - bodyBob);
      const shadowScale = Math.max(0.45, 1 - airHeight / 340);
      ctx.fillStyle = `rgba(0,0,0,${0.48 * shadowScale + 0.1})`;
      ctx.beginPath();
      ctx.ellipse(facing * (galloping ? 4 : 0), 6, 82 * shadowScale, 13 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (sprite) {
      const drawH = 202;
      const aspect = sprite.width / Math.max(1, sprite.height);
      const drawW = drawH * aspect;
      const flipX = facing * sprite.nativeFacing;

      ctx.save();
      ctx.translate(facing * attackLunge, bodyBob);
      ctx.scale(flipX * scaleX, scaleY);
      ctx.rotate(tilt);

      // Subtle warm golden rim aura behind Maharana Pratap
      if (!ghost) {
        ctx.shadowColor = galloping ? 'rgba(251, 146, 60, 0.45)' : 'rgba(251, 146, 60, 0.3)';
        ctx.shadowBlur = galloping ? 18 : 14;
      }
      ctx.drawImage(sprite.canvas, -drawW * 0.5, -drawH + 10, drawW, drawH);
      ctx.shadowBlur = 0;

      if (flash) {
        ctx.globalAlpha = 0.72;
        ctx.drawImage(sprite.flashCanvas, -drawW * 0.5, -drawH + 10, drawW, drawH);
      }
      ctx.restore();

      // Bhala solar spear shimmer overlay when equipped
      if (this.player.activeWeapon === 'bhala' && !ghost) {
        ctx.save();
        ctx.translate(facing * (46 + attackLunge), bodyBob - 118);
        ctx.scale(facing, 1);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-20, 8);
        ctx.lineTo(54, -8);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(54, -8, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Minimal loading silhouette while sprite initializes
      ctx.fillStyle = flash ? '#fef3c7' : '#d95b16';
      ctx.beginPath();
      ctx.ellipse(0, -68 + bodyBob, 42, 54, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dhal Shield protective golden dome when blocking
    if (this.player.blocking && !ghost) {
      ctx.save();
      ctx.scale(facing, 1);
      ctx.strokeStyle = '#fde047';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(48, -98 + bodyBob, 56, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy) {
    const spriteKey: SpriteKey = e.kind;
    const sprite = getCachedSprite(spriteKey);

    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hurtFlash > 0;
    const moving = Math.abs(e.vx) > 12;
    const recoil = (e.recoilTimer || 0) / 0.22;
    const bob = moving ? Math.abs(Math.sin(e.animTime)) * -8 : Math.sin(e.animTime * 0.5) * -2;
    const tilt = (moving ? Math.sin(e.animTime) * 0.04 : 0) - recoil * 0.22;
    const lunge = e.telegraphTimer > 0 ? Math.sin(this.elapsed * 30) * 4 : -recoil * 10;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    const shadowW = e.kind === 'cavalry' ? 76 : e.kind === 'boss' ? 58 : 40;
    ctx.ellipse(0, 6, shadowW, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Telegraph red danger halo before enemy strikes
    if (e.telegraphTimer > 0) {
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -82, e.kind === 'boss' ? 72 : 52, e.kind === 'boss' ? 92 : 70, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (sprite) {
      const targetH =
        e.kind === 'boss' ? 236 : e.kind === 'cavalry' ? 190 : e.kind === 'shield' ? 168 : 162;
      const aspect = sprite.width / Math.max(1, sprite.height);
      const drawW = targetH * aspect;
      const flipX = e.facing * sprite.nativeFacing;

      ctx.save();
      ctx.translate(lunge, bob);
      ctx.scale(flipX, 1);
      ctx.rotate(tilt);

      if (e.kind === 'boss') {
        ctx.shadowColor = 'rgba(220, 38, 38, 0.42)';
        ctx.shadowBlur = 18;
      }
      ctx.drawImage(sprite.canvas, -drawW * 0.5, -targetH + 8, drawW, targetH);
      ctx.shadowBlur = 0;

      if (flash) {
        ctx.globalAlpha = 0.72;
        ctx.drawImage(sprite.flashCanvas, -drawW * 0.5, -targetH + 8, drawW, targetH);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = flash ? '#ffffff' : e.kind === 'boss' ? '#7f1d1d' : '#334155';
      ctx.fillRect(-18, -96 + bob, 36, 96);
    }

    ctx.restore();

    // Overhead compact HP bar for non-boss damaged enemies
    if (e.kind !== 'boss' && e.hp < e.maxHp) {
      const bw = 54;
      const barY = e.y - (e.kind === 'cavalry' ? 202 : 178);
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(e.x - bw / 2, barY, bw, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(e.x - bw / 2, barY, bw * ratio, 6);
    }
  }
}
