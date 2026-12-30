import type { GameSaveData, UpgradeLevels } from './types';

const STORAGE_KEY = 'maharana_pratap_mewar_save_v1';

export const DEFAULT_UPGRADES: UpgradeLevels = {
  talwar: 1,
  bhala: 1,
  katar: 1,
  dhal: 1,
  chetak: 1,
};

export const DEFAULT_SAVE: GameSaveData = {
  highestUnlocked: 1,
  practiceAllUnlocked: false,
  totalMohurs: 150,
  totalScore: 0,
  levelStars: {},
  levelBestScore: {},
  upgrades: { ...DEFAULT_UPGRADES },
  muted: false,
  chauparWins: 0,
  chauparMatches: 0,
};

export function loadSave(): GameSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, upgrades: { ...DEFAULT_UPGRADES } };
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    return {
      highestUnlocked: Math.max(1, Math.min(260, Number(parsed.highestUnlocked) || 1)),
      practiceAllUnlocked: Boolean(parsed.practiceAllUnlocked),
      totalMohurs: Math.max(0, Number(parsed.totalMohurs) || 0),
      totalScore: Math.max(0, Number(parsed.totalScore) || 0),
      levelStars: parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      levelBestScore: parsed.levelBestScore && typeof parsed.levelBestScore === 'object' ? parsed.levelBestScore : {},
      upgrades: {
        talwar: Math.min(10, Math.max(1, Number(parsed.upgrades?.talwar) || 1)),
        bhala: Math.min(10, Math.max(1, Number(parsed.upgrades?.bhala) || 1)),
        katar: Math.min(10, Math.max(1, Number(parsed.upgrades?.katar) || 1)),
        dhal: Math.min(10, Math.max(1, Number(parsed.upgrades?.dhal) || 1)),
        chetak: Math.min(10, Math.max(1, Number(parsed.upgrades?.chetak) || 1)),
      },
      muted: Boolean(parsed.muted),
      chauparWins: Math.max(0, Number(parsed.chauparWins) || 0),
      chauparMatches: Math.max(0, Number(parsed.chauparMatches) || 0),
    };
  } catch {
    return { ...DEFAULT_SAVE, upgrades: { ...DEFAULT_UPGRADES } };
  }
}

export function persistSave(data: GameSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota failures
  }
}

export function getUpgradeCost(currentLevel: number): number {
  return 90 + (currentLevel - 1) * 110;
}
