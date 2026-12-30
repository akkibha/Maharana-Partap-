import { ART_ASSETS, type ChapterDef, type LevelDef } from './types';

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1,
    title: 'Kumbhalgarh Awakening',
    era: '1572 CE',
    location: 'Kumbhalgarh Fort',
    summary: 'Rise to the Mewar throne behind the Great Wall of the Aravallis and forge your royal guard.',
    backdropUrl: ART_ASSETS.kumbhalgarh,
    mood: 'dawn',
    skyTop: '#241c24',
    skyBottom: '#c97b36',
    accentHex: '#e8b04b',
    bossName: 'Sardar Vikram Khan',
    levelStart: 1,
    levelEnd: 26,
  },
  {
    id: 2,
    title: 'Chittorgarh Echoes',
    era: '1573 CE',
    location: 'Chittorgarh Ramparts',
    summary: 'Reclaim the torchlit bastions beneath Vijay Stambh and answer the ancient call of Mewar.',
    backdropUrl: ART_ASSETS.chittorgarh,
    mood: 'twilight',
    skyTop: '#161731',
    skyBottom: '#b4532a',
    accentHex: '#d95b16',
    bossName: 'Subedar Qasim Mirza',
    levelStart: 27,
    levelEnd: 52,
  },
  {
    id: 3,
    title: 'Udaipur Lake Sanctuary',
    era: '1574 CE',
    location: 'Pichola Hills',
    summary: 'Defend the royal supply caravans moving across the misty ridges around Udaipur.',
    backdropUrl: ART_ASSETS.kumbhalgarh,
    mood: 'dawn',
    skyTop: '#14262e',
    skyBottom: '#d99a4e',
    accentHex: '#eab308',
    bossName: 'Mirza Farid Beg',
    levelStart: 53,
    levelEnd: 78,
  },
  {
    id: 4,
    title: 'Gogunda War Council',
    era: '1575 CE',
    location: 'Gogunda Plateau',
    summary: 'Unite Bhil archers and Rajput chiefs along the ochre approaches to Gogunda.',
    backdropUrl: ART_ASSETS.haldighati,
    mood: 'sunset',
    skyTop: '#2c1410',
    skyBottom: '#d96b27',
    accentHex: '#f59e0b',
    bossName: 'General Hashim Khan',
    levelStart: 79,
    levelEnd: 104,
  },
  {
    id: 5,
    title: 'The Haldighati Pass',
    era: '18 June 1576',
    location: 'Haldighati Canyon',
    summary: 'Ride Chetak through golden-ochre dust storms in the most legendary battle in Rajputana history.',
    backdropUrl: ART_ASSETS.haldighati,
    mood: 'dust',
    skyTop: '#3a1a0d',
    skyBottom: '#e59a2d',
    accentHex: '#f97316',
    bossName: 'Commander Bahlol Khan',
    levelStart: 105,
    levelEnd: 130,
  },
  {
    id: 6,
    title: "Chetak's Eternal Leap",
    era: '1576 CE',
    location: 'Rakt Talai Gorge',
    summary: 'Vault canyon barricades and break armored pursuit lines with unstoppable mounted momentum.',
    backdropUrl: ART_ASSETS.hero,
    mood: 'sunset',
    skyTop: '#2b1215',
    skyBottom: '#c2511e',
    accentHex: '#fbbf24',
    bossName: 'Warlord Asaf Ali',
    levelStart: 131,
    levelEnd: 156,
  },
  {
    id: 7,
    title: 'Aravalli Shadow Guerrilla',
    era: '1577–1581 CE',
    location: 'Aravalli Forests',
    summary: 'Strike silently by moonlight from mountain passes and protect Mewar villages under firefly skies.',
    backdropUrl: ART_ASSETS.chittorgarh,
    mood: 'night',
    skyTop: '#0d1326',
    skyBottom: '#2d325a',
    accentHex: '#facc15',
    bossName: 'Nawab Shahbaz Khan',
    levelStart: 157,
    levelEnd: 182,
  },
  {
    id: 8,
    title: 'Battle of Dewair',
    era: '1582 CE',
    location: 'Dewair Fortress',
    summary: 'Lead the decisive saffron counter-offensive that shattered thirty-six enemy outposts across Mewar.',
    backdropUrl: ART_ASSETS.kumbhalgarh,
    mood: 'sunset',
    skyTop: '#2e1612',
    skyBottom: '#e07a22',
    accentHex: '#f59e0b',
    bossName: 'Commander Sultan Khan',
    levelStart: 183,
    levelEnd: 208,
  },
  {
    id: 9,
    title: 'Chavand Renaissance',
    era: '1585–1595 CE',
    location: 'Chavand Capital',
    summary: 'Guard the thriving capital where Mewar miniature painting, valor, and heritage flourished anew.',
    backdropUrl: ART_ASSETS.chittorgarh,
    mood: 'twilight',
    skyTop: '#1f162e',
    skyBottom: '#b8622c',
    accentHex: '#e8b04b',
    bossName: 'Sardar Jalal Mirza',
    levelStart: 209,
    levelEnd: 234,
  },
  {
    id: 10,
    title: 'Immortal Lion of Mewar',
    era: '400-Year Legacy',
    location: 'Crown of Aravalli',
    summary: 'Face the final royal gauntlet across every fort of Rajasthan and seal the legend of Maharana Pratap.',
    backdropUrl: ART_ASSETS.hero,
    mood: 'victory',
    skyTop: '#24140e',
    skyBottom: '#eab308',
    accentHex: '#fde047',
    bossName: 'Grand Marshal Sikandar',
    levelStart: 235,
    levelEnd: 260,
  },
];

const STAGE_ARCHETYPES = [
  'Watchtower Gate',
  'Saffron Vanguard',
  'Outer Courtyard',
  'Arrow Volley',
  'Stone Rampart',
  'Canyon March',
  'Iron Shield Wall',
  'Cavalry Charge',
  'Torchlit Ridge',
  'Commander Duel',
  'Ambush Pass',
  'Royal Standard',
  'Mid-Chapter Siege',
  'Supply Caravan',
  'Dust Gale',
  'Archer Nest',
  'Fortress Bridge',
  'Lance Line',
  'Night Patrol',
  'War Drum Rally',
  'Surya Bastion',
  'High Citadel',
  'Elite Guard',
  'Crimson Dawn',
  'Inner Sanctum',
  'Chapter Finale',
];

export const TOTAL_LEVELS = 260;

export function getChapterForLevel(levelNum: number): ChapterDef {
  const clamped = Math.min(TOTAL_LEVELS, Math.max(1, levelNum));
  const idx = Math.floor((clamped - 1) / 26);
  return CHAPTERS[idx] || CHAPTERS[0];
}

export function getLevelDef(levelNum: number): LevelDef {
  const number = Math.min(TOTAL_LEVELS, Math.max(1, levelNum));
  const chapter = getChapterForLevel(number);
  const chapterIndex = ((number - 1) % 26) + 1;
  const archetype = STAGE_ARCHETYPES[chapterIndex - 1];
  const isChapterBoss = chapterIndex === 26;
  const isMiniBoss = chapterIndex === 10 || chapterIndex === 13 || chapterIndex === 20 || number % 10 === 0;
  const hasBoss = isChapterBoss || isMiniBoss;

  // Smooth progressive curve across 260 levels
  const progress = (number - 1) / (TOTAL_LEVELS - 1);
  const totalEnemies = Math.min(28, 5 + Math.floor(chapterIndex * 0.45) + Math.floor(progress * 10));
  const enemyHpScale = Number((0.9 + progress * 2.8 + (isChapterBoss ? 0.35 : 0)).toFixed(2));
  const enemySpeedScale = Number((0.95 + progress * 0.55).toFixed(2));

  const archerRatio = number >= 3 ? Math.min(0.32, 0.14 + progress * 0.18) : 0.1;
  const shieldRatio = number >= 6 ? Math.min(0.3, 0.12 + progress * 0.18) : 0;
  const cavalryRatio = number >= 15 ? Math.min(0.26, 0.08 + progress * 0.18) : 0;
  const obstacleCount = Math.min(4, 1 + Math.floor(chapterIndex / 8));
  const mohurReward = 45 + Math.floor(number * 2.2) + (isChapterBoss ? 180 : hasBoss ? 80 : 0);

  return {
    number,
    chapterId: chapter.id,
    chapterIndex,
    title: isChapterBoss ? `${chapter.location} Finale` : `${chapter.location} — ${archetype}`,
    objective: hasBoss
      ? `Defeat ${chapter.bossName} and clear all guards`
      : `Defeat ${totalEnemies} enemies and hold the Mewar line`,
    backdropUrl: chapter.backdropUrl,
    mood: chapter.mood,
    skyTop: chapter.skyTop,
    skyBottom: chapter.skyBottom,
    totalEnemies,
    hasBoss,
    bossName: isChapterBoss ? chapter.bossName : `${chapter.bossName.split(' ')[0]} Captain`,
    enemyHpScale,
    enemySpeedScale,
    archerRatio,
    shieldRatio,
    cavalryRatio,
    obstacleCount,
    mohurReward,
  };
}
