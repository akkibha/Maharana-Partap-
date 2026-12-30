export type ScreenView = 'TITLE_MENU' | 'LEVEL_SELECT' | 'PLAYING' | 'CHAUPAR' | 'ONLINE' | 'ARMORY' | 'LORE';

export type WeaponId = 'talwar' | 'bhala' | 'katar';

export type WeatherMood = 'dawn' | 'sunset' | 'twilight' | 'dust' | 'night' | 'victory';

export type EnemyKind = 'swordsman' | 'shield' | 'archer' | 'cavalry' | 'boss';

export interface ChapterDef {
  id: number;
  title: string;
  era: string;
  location: string;
  summary: string;
  backdropUrl: string;
  mood: WeatherMood;
  skyTop: string;
  skyBottom: string;
  accentHex: string;
  bossName: string;
  levelStart: number;
  levelEnd: number;
}

export interface LevelDef {
  number: number; // 1..260
  chapterId: number;
  chapterIndex: number; // 1..26
  title: string;
  objective: string;
  backdropUrl: string;
  mood: WeatherMood;
  skyTop: string;
  skyBottom: string;
  totalEnemies: number;
  hasBoss: boolean;
  bossName: string;
  enemyHpScale: number;
  enemySpeedScale: number;
  archerRatio: number;
  shieldRatio: number;
  cavalryRatio: number;
  obstacleCount: number;
  mohurReward: number;
}

export interface UpgradeLevels {
  talwar: number; // 1..10
  bhala: number;  // 1..10
  katar: number;  // 1..10
  dhal: number;   // 1..10
  chetak: number; // 1..10
}

export interface GameSaveData {
  highestUnlocked: number;
  practiceAllUnlocked: boolean;
  totalMohurs: number;
  totalScore: number;
  levelStars: Record<number, number>; // 1..3
  levelBestScore: Record<number, number>;
  upgrades: UpgradeLevels;
  muted: boolean;
  chauparWins: number;
  chauparMatches: number;
}

export const ART_ASSETS = {
  hero: '/src/assets/images/mewar_hero_banner_1798544829500.jpg',
  haldighati: '/src/assets/images/fort_haldighati_1798544828212.jpg',
  chittorgarh: '/src/assets/images/fort_chittorgarh_1798544829949.jpg',
  kumbhalgarh: '/src/assets/images/fort_kumbhalgarh_1798544827620.jpg',
  pdfDeck: '/assets/aistudio/Maharana-Pratap-A-Rajasthani-Gaming-Legend__1__d6d22127.PDF',
} as const;

export const SPRITE_ASSETS = {
  hero: { url: '/src/assets/images/sprite_maharana_chetak_1798545346626.jpg', nativeFacing: 1 as const },
  swordsman: { url: '/src/assets/images/sprite_enemy_swordsman_1798545347314.jpg', nativeFacing: -1 as const },
  shield: { url: '/src/assets/images/sprite_enemy_shield_1798545370766.jpg', nativeFacing: -1 as const },
  archer: { url: '/src/assets/images/sprite_enemy_archer_1798545346414.jpg', nativeFacing: -1 as const },
  cavalry: { url: '/src/assets/images/sprite_enemy_cavalry_1798545349053.jpg', nativeFacing: -1 as const },
  boss: { url: '/src/assets/images/sprite_enemy_boss_1798545347365.jpg', nativeFacing: 1 as const },
} as const;

export type SpriteKey = keyof typeof SPRITE_ASSETS;

export const WEAPON_INFO: Record<WeaponId, { name: string; subtitle: string; hotkey: string; baseDamage: number; range: number; cooldown: number }> = {
  talwar: {
    name: 'Talwar',
    subtitle: 'Wide crescent cleave',
    hotkey: 'J',
    baseDamage: 48,
    range: 138,
    cooldown: 0.28,
  },
  bhala: {
    name: 'Bhala',
    subtitle: 'Blazing solar spear',
    hotkey: 'K',
    baseDamage: 66,
    range: 520,
    cooldown: 0.56,
  },
  katar: {
    name: 'Katar',
    subtitle: 'Guard-break dash flurry',
    hotkey: 'L',
    baseDamage: 82,
    range: 112,
    cooldown: 0.48,
  },
};
