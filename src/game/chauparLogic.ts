export type ChauparSide = 'player' | 'bot';

export const CHAUPAR_GOAL = 58;

// 52-square counter-clockwise outer track on a 15x15 cross-shaped Chaupar cloth board
export const OUTER_TRACK: [number, number][] = [
  [14, 7],
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14],
  [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7],
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0],
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
];

export const PLAYER_HOME_LANE: [number, number][] = [
  [13, 7], [12, 7], [11, 7], [10, 7], [9, 7],
];

export const BOT_HOME_LANE: [number, number][] = [
  [1, 7], [2, 7], [3, 7], [4, 7], [5, 7],
];

// Symmetric Rajasthani Chira (safe lotus) squares
export const SAFE_OUTER_INDICES = new Set([0, 4, 9, 13, 17, 22, 26, 30, 35, 39, 43, 48]);

export const PLAYER_BASE_CELLS: [number, number][] = [
  [11, 11], [11, 13], [13, 11], [13, 13],
];

export const BOT_BASE_CELLS: [number, number][] = [
  [1, 1], [1, 3], [3, 1], [3, 3],
];

export const OUTER_LOOKUP = new Map<string, number>();
OUTER_TRACK.forEach(([r, c], idx) => OUTER_LOOKUP.set(`${r},${c}`, idx));

export const PLAYER_LANE_SET = new Set(PLAYER_HOME_LANE.map(([r, c]) => `${r},${c}`));
export const BOT_LANE_SET = new Set(BOT_HOME_LANE.map(([r, c]) => `${r},${c}`));

export function getOuterIndex(side: ChauparSide, progress: number): number | null {
  if (progress < 1 || progress > 52) return null;
  if (side === 'player') {
    return progress === 52 ? 0 : progress;
  }
  return progress === 52 ? 26 : (26 + progress) % 52;
}

export function getPawnCoord(side: ChauparSide, progress: number, pawnIdx: number): [number, number] {
  if (progress <= 0) {
    return side === 'player' ? PLAYER_BASE_CELLS[pawnIdx] : BOT_BASE_CELLS[pawnIdx];
  }
  if (progress >= CHAUPAR_GOAL) {
    return side === 'player'
      ? [7 + (pawnIdx < 2 ? 1 : 0), pawnIdx % 2 === 0 ? 6 : 8]
      : [6, pawnIdx === 0 ? 6 : pawnIdx === 1 ? 7 : pawnIdx === 2 ? 8 : 6];
  }
  if (progress <= 52) {
    const idx = getOuterIndex(side, progress);
    return idx !== null ? OUTER_TRACK[idx] : [7, 7];
  }
  const laneIdx = progress - 53;
  const lane = side === 'player' ? PLAYER_HOME_LANE : BOT_HOME_LANE;
  return lane[Math.min(lane.length - 1, laneIdx)];
}

export function throwCowrieShells(): { shells: boolean[]; value: number; bonus: boolean } {
  const shells = Array.from({ length: 6 }, () => Math.random() < 0.48);
  const openCount = shells.filter(Boolean).length;
  if (openCount === 0) return { shells, value: 25, bonus: true };
  if (openCount === 1) return { shells, value: 10, bonus: true };
  if (openCount === 6) return { shells, value: 6, bonus: true };
  return { shells, value: openCount, bonus: false };
}

export function getMovablePawns(pawns: number[], roll: number): number[] {
  const res: number[] = [];
  pawns.forEach((pos, idx) => {
    if (pos < CHAUPAR_GOAL && pos + roll <= CHAUPAR_GOAL) {
      res.push(idx);
    }
  });
  return res;
}
