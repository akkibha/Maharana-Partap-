import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
import { mewarAudio } from '../game/audio';

interface ChauparGameProps {
  muted: boolean;
  onToggleMute: () => void;
  wins: number;
  matches: number;
  onMatchComplete: (won: boolean, mohursEarned: number) => void;
  onBack: () => void;
}

type Side = 'player' | 'bot';
type TurnPhase = 'ROLL' | 'MOVE' | 'BOT_THINK' | 'OVER';

const GOAL = 58;

// 52-square counter-clockwise outer track on a 15x15 cross-shaped Chaupar cloth board
const OUTER_TRACK: [number, number][] = [
  // 0: Bottom arm tip
  [14, 7],
  // 1..6: Bottom arm right edge going UP
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  // 7..12: Right arm bottom edge going RIGHT
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  // 13: Right arm tip
  [7, 14],
  // 14..19: Right arm top edge going LEFT
  [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  // 20..25: Top arm right edge going UP
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  // 26: Top arm tip
  [0, 7],
  // 27..32: Top arm left edge going DOWN
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  // 33..38: Left arm top edge going LEFT
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  // 39: Left arm tip
  [7, 0],
  // 40..45: Left arm bottom edge going RIGHT
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  // 46..51: Bottom arm left edge going DOWN
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
];

const PLAYER_HOME_LANE: [number, number][] = [
  [13, 7], [12, 7], [11, 7], [10, 7], [9, 7],
];

const BOT_HOME_LANE: [number, number][] = [
  [1, 7], [2, 7], [3, 7], [4, 7], [5, 7],
];

// Symmetric Rajasthani Chira (safe lotus) squares
const SAFE_OUTER_INDICES = new Set([0, 4, 9, 13, 17, 22, 26, 30, 35, 39, 43, 48]);

const PLAYER_BASE_CELLS: [number, number][] = [
  [11, 11], [11, 13], [13, 11], [13, 13],
];
const BOT_BASE_CELLS: [number, number][] = [
  [1, 1], [1, 3], [3, 1], [3, 3],
];

const OUTER_LOOKUP = new Map<string, number>();
OUTER_TRACK.forEach(([r, c], idx) => OUTER_LOOKUP.set(`${r},${c}`, idx));

const PLAYER_LANE_SET = new Set(PLAYER_HOME_LANE.map(([r, c]) => `${r},${c}`));
const BOT_LANE_SET = new Set(BOT_HOME_LANE.map(([r, c]) => `${r},${c}`));

function getOuterIndex(side: Side, progress: number): number | null {
  if (progress < 1 || progress > 52) return null;
  if (side === 'player') {
    return progress === 52 ? 0 : progress;
  }
  return progress === 52 ? 26 : (26 + progress) % 52;
}

function getPawnCoord(side: Side, progress: number, pawnIdx: number): [number, number] {
  if (progress <= 0) {
    return side === 'player' ? PLAYER_BASE_CELLS[pawnIdx] : BOT_BASE_CELLS[pawnIdx];
  }
  if (progress >= GOAL) {
    return side === 'player'
      ? [7 + (pawnIdx < 2 ? 1 : 0), pawnIdx % 2 === 0 ? 6 : 8]
      : [6, pawnIdx % 2 === 0 ? 6 : 8];
  }
  if (progress <= 52) {
    const idx = getOuterIndex(side, progress);
    return idx !== null ? OUTER_TRACK[idx] : [7, 7];
  }
  const laneIdx = progress - 53;
  const lane = side === 'player' ? PLAYER_HOME_LANE : BOT_HOME_LANE;
  return lane[Math.min(lane.length - 1, laneIdx)];
}

function throwCowrieShells(): { shells: boolean[]; value: number; bonus: boolean } {
  const shells = Array.from({ length: 6 }, () => Math.random() < 0.48);
  const openCount = shells.filter(Boolean).length;
  if (openCount === 0) return { shells, value: 25, bonus: true };
  if (openCount === 1) return { shells, value: 10, bonus: true };
  if (openCount === 6) return { shells, value: 6, bonus: true };
  return { shells, value: openCount, bonus: false };
}

function getMovablePawns(pawns: number[], roll: number): number[] {
  const res: number[] = [];
  pawns.forEach((pos, idx) => {
    if (pos < GOAL && pos + roll <= GOAL) {
      res.push(idx);
    }
  });
  return res;
}

export function ChauparGame({
  muted,
  onToggleMute,
  wins,
  matches,
  onMatchComplete,
  onBack,
}: ChauparGameProps) {
  const [playerPawns, setPlayerPawns] = useState<number[]>([0, 0, 0, 0]);
  const [botPawns, setBotPawns] = useState<number[]>([0, 0, 0, 0]);
  const [turn, setTurn] = useState<Side>('player');
  const [phase, setPhase] = useState<TurnPhase>('ROLL');
  const [shells, setShells] = useState<boolean[]>([true, false, true, false, true, false]);
  const [lastRoll, setLastRoll] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const [statusMsg, setStatusMsg] = useState('Cast the 6 cowrie shells (Kodi) to begin.');
  const [winner, setWinner] = useState<Side | null>(null);
  const [earnedMohurs, setEarnedMohurs] = useState(0);
  const [captureFlash, setCaptureFlash] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const finishedRef = useRef(false);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const legalPlayerPawns = useMemo(() => {
    if (turn !== 'player' || phase !== 'MOVE' || lastRoll === null) return [];
    return getMovablePawns(playerPawns, lastRoll);
  }, [turn, phase, lastRoll, playerPawns]);

  const restartMatch = useCallback(() => {
    clearTimers();
    finishedRef.current = false;
    setPlayerPawns([0, 0, 0, 0]);
    setBotPawns([0, 0, 0, 0]);
    setTurn('player');
    setPhase('ROLL');
    setLastRoll(null);
    setRolling(false);
    setWinner(null);
    setEarnedMohurs(0);
    setCaptureFlash(null);
    setStatusMsg('Cast the 6 cowrie shells (Kodi) to begin.');
  }, [clearTimers]);

  const executeMove = useCallback(
    (side: Side, pawnIdx: number, rollVal: number, currentPlayer: number[], currentBot: number[], rollWasBonus: boolean) => {
      const nextPlayer = [...currentPlayer];
      const nextBot = [...currentBot];
      const movingArr = side === 'player' ? nextPlayer : nextBot;
      const enemyArr = side === 'player' ? nextBot : nextPlayer;

      const oldPos = movingArr[pawnIdx];
      const newPos = Math.min(GOAL, oldPos + rollVal);
      movingArr[pawnIdx] = newPos;

      let captured = false;
      const targetOuter = getOuterIndex(side, newPos);
      if (targetOuter !== null && !SAFE_OUTER_INDICES.has(targetOuter)) {
        const enemySide: Side = side === 'player' ? 'bot' : 'player';
        enemyArr.forEach((ePos, eIdx) => {
          if (getOuterIndex(enemySide, ePos) === targetOuter) {
            enemyArr[eIdx] = 0;
            captured = true;
          }
        });
      }

      const reachedGoal = newPos === GOAL;
      mewarAudio.playBoardMove();
      setPlayerPawns(nextPlayer);
      setBotPawns(nextBot);

      if (captured) {
        mewarAudio.playHit(true);
        setCaptureFlash(side === 'player' ? 'Captured Chittor pawn! Bonus throw!' : 'Chittor captured a Mewar pawn!');
        schedule(() => setCaptureFlash(null), 1500);
      } else if (reachedGoal) {
        mewarAudio.playParry();
      }

      const allDone = movingArr.every((p) => p === GOAL);
      if (allDone && !finishedRef.current) {
        finishedRef.current = true;
        const won = side === 'player';
        const mohurs = won ? 120 : 30;
        setWinner(side);
        setEarnedMohurs(mohurs);
        setPhase('OVER');
        setStatusMsg(won ? 'Mewar claims the royal Charkoni palace!' : 'Chittor reaches the Charkoni first.');
        if (won) mewarAudio.playVictoryFanfare();
        onMatchComplete(won, mohurs);
        return;
      }

      const getsBonus = rollWasBonus || captured || reachedGoal;
      if (getsBonus) {
        const reason = captured ? 'Capture bonus' : reachedGoal ? 'Palace bonus' : `Rolled ${rollVal}`;
        if (side === 'player') {
          setTurn('player');
          setPhase('ROLL');
          setStatusMsg(`${reason}! Throw the cowries again.`);
        } else {
          setTurn('bot');
          setPhase('BOT_THINK');
          setStatusMsg(`Chittor gets a bonus throw (${reason}).`);
        }
      } else if (side === 'player') {
        setTurn('bot');
        setPhase('BOT_THINK');
        setStatusMsg('Chittor is rolling the cowrie shells...');
      } else {
        setTurn('player');
        setPhase('ROLL');
        setStatusMsg('Your turn — cast the 6 cowrie shells.');
      }
    },
    [onMatchComplete, schedule],
  );

  const handlePlayerPawnClick = useCallback(
    (pawnIdx: number) => {
      if (turn !== 'player' || phase !== 'MOVE' || lastRoll === null) return;
      if (!legalPlayerPawns.includes(pawnIdx)) return;
      const rollWasBonus = lastRoll === 6 || lastRoll === 10 || lastRoll === 25;
      executeMove('player', pawnIdx, lastRoll, playerPawns, botPawns, rollWasBonus);
    },
    [turn, phase, lastRoll, legalPlayerPawns, playerPawns, botPawns, executeMove],
  );

  const handlePlayerRoll = useCallback(() => {
    if (turn !== 'player' || phase !== 'ROLL' || rolling) return;
    setRolling(true);
    mewarAudio.playCowrieRoll();

    schedule(() => {
      const result = throwCowrieShells();
      setShells(result.shells);
      setLastRoll(result.value);
      setRolling(false);

      const movable = getMovablePawns(playerPawns, result.value);
      if (movable.length === 0) {
        setStatusMsg(`Rolled ${result.value} — no pawn can move exact steps.`);
        schedule(() => {
          setTurn('bot');
          setPhase('BOT_THINK');
          setStatusMsg('Chittor is rolling the cowrie shells...');
        }, 900);
        return;
      }

      if (movable.length === 1) {
        setStatusMsg(`Rolled ${result.value} — moving your only available pawn.`);
        schedule(() => {
          executeMove('player', movable[0], result.value, playerPawns, botPawns, result.bonus);
        }, 380);
        return;
      }

      setPhase('MOVE');
      setStatusMsg(
        `Rolled ${result.value}${result.bonus ? ' (Bonus Throw!)' : ''} — choose a glowing saffron pawn.`,
      );
    }, 340);
  }, [turn, phase, rolling, playerPawns, botPawns, executeMove, schedule]);

  // Smart AI Bot turn runner
  useEffect(() => {
    if (phase !== 'BOT_THINK' || turn !== 'bot' || winner) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      mewarAudio.playCowrieRoll();
      const result = throwCowrieShells();
      setShells(result.shells);
      setLastRoll(result.value);

      const movable = getMovablePawns(botPawns, result.value);
      if (movable.length === 0) {
        setStatusMsg(`Chittor rolled ${result.value} — no legal move. Your turn!`);
        schedule(() => {
          setTurn('player');
          setPhase('ROLL');
        }, 800);
        return;
      }

      // Score candidate bot moves: prioritize reaching goal, captures, safe lotus tiles, leaving base
      let bestIdx = movable[0];
      let bestScore = -999;
      movable.forEach((idx) => {
        const cur = botPawns[idx];
        const next = cur + result.value;
        let score = next * 0.4;
        if (next === GOAL) score += 200;
        if (cur === 0) score += 25;
        if (next > 52) score += 40;
        const targetOuter = getOuterIndex('bot', next);
        if (targetOuter !== null) {
          if (SAFE_OUTER_INDICES.has(targetOuter)) score += 30;
          else {
            const canCapture = playerPawns.some((pp) => getOuterIndex('player', pp) === targetOuter);
            if (canCapture) score += 120;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      });

      setStatusMsg(`Chittor rolled ${result.value} and moves pawn #${bestIdx + 1}.`);
      schedule(() => {
        executeMove('bot', bestIdx, result.value, playerPawns, botPawns, result.bonus);
      }, 620);
    }, 680);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phase, turn, winner, botPawns, playerPawns, executeMove, schedule]);

  // Pre-compute pawns per grid cell
  const cellPawns = useMemo(() => {
    const map = new Map<string, Array<{ side: Side; idx: number; progress: number }>>();
    const add = (side: Side, pawns: number[]) => {
      pawns.forEach((pos, idx) => {
        const [r, c] = getPawnCoord(side, pos, idx);
        const key = `${r},${c}`;
        const list = map.get(key) || [];
        list.push({ side, idx, progress: pos });
        map.set(key, list);
      });
    };
    add('player', playerPawns);
    add('bot', botPawns);
    return map;
  }, [playerPawns, botPawns]);

  const playerFinished = playerPawns.filter((p) => p === GOAL).length;
  const botFinished = botPawns.filter((p) => p === GOAL).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="h-10 w-10 rounded-lg border border-amber-500/30 text-amber-200 hover:bg-amber-500/10 inline-flex items-center justify-center cursor-pointer"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-xs font-mono tracking-widest text-amber-400">
              TRADITIONAL RAJASTHANI GAME · CHAUPAR (PACHISI)
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-amber-50">
              Royal Chaupar of Mewar
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs font-mono text-amber-200/80 tabular-nums mr-1">
            {wins}W · {matches} PLAYED
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="h-10 w-10 rounded-lg border border-amber-500/30 text-amber-200 hover:bg-amber-500/10 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={restartMatch}
            className="h-10 px-4 rounded-lg border border-amber-500/30 text-amber-100 hover:bg-amber-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Match
          </button>
        </div>
      </div>

      {/* Main Board + Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-6 items-start">
        {/* Cross-shaped Cloth Chaupar Board */}
        <div className="relative bg-[#2b1411] border-2 border-amber-500/50 rounded-2xl p-3 sm:p-5 shadow-2xl">
          <div
            className="grid gap-[2px] w-full max-w-[560px] mx-auto aspect-square"
            style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gridTemplateRows: 'repeat(15, minmax(0, 1fr))' }}
          >
            {Array.from({ length: 225 }, (_, i) => {
              const r = Math.floor(i / 15);
              const c = i % 15;
              const key = `${r},${c}`;

              const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
              const isArm = (r >= 6 && r <= 8) || (c >= 6 && c <= 8);
              const outerIdx = OUTER_LOOKUP.get(key);
              const isSafe = outerIdx !== undefined && SAFE_OUTER_INDICES.has(outerIdx);
              const isPlayerLane = PLAYER_LANE_SET.has(key);
              const isBotLane = BOT_LANE_SET.has(key);
              const isPlayerCorner = r >= 10 && r <= 14 && c >= 10 && c <= 14;
              const isBotCorner = r >= 0 && r <= 4 && c >= 0 && c <= 4;

              const pawnsHere = cellPawns.get(key) || [];

              let bg = 'bg-transparent';
              let border = '';
              if (isCenter) {
                bg = r === 7 && c === 7
                  ? 'bg-gradient-to-br from-amber-300 via-amber-500 to-orange-700'
                  : 'bg-[#4f1f14]';
                border = 'border border-amber-400/50';
              } else if (isPlayerLane) {
                bg = 'bg-[#c94f15]/75';
                border = 'border border-amber-300/40';
              } else if (isBotLane) {
                bg = 'bg-[#0f6b6e]/75';
                border = 'border border-teal-200/40';
              } else if (isArm) {
                bg = (r + c) % 2 === 0 ? 'bg-[#3d1c16]' : 'bg-[#4d241c]';
                border = isSafe ? 'border border-amber-300/75' : 'border border-amber-500/20';
              } else if (isPlayerCorner) {
                bg = 'bg-[#421a0d]/80';
              } else if (isBotCorner) {
                bg = 'bg-[#0d3336]/80';
              }

              return (
                <div
                  key={key}
                  className={`relative rounded-[3px] flex items-center justify-center ${bg} ${border}`}
                >
                  {/* Safe Lotus (Chira) cross mark */}
                  {isSafe && pawnsHere.length === 0 && (
                    <span className="text-[10px] sm:text-xs text-amber-300/90 leading-none select-none">
                      ✦
                    </span>
                  )}

                  {/* Center Palace Emblem */}
                  {r === 7 && c === 7 && pawnsHere.length === 0 && (
                    <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-950" />
                  )}

                  {/* Render pawns inside cell */}
                  {pawnsHere.length > 0 && (
                    <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-[1px] p-[1px]">
                      {pawnsHere.map((p) => {
                        const selectable =
                          p.side === 'player' &&
                          turn === 'player' &&
                          phase === 'MOVE' &&
                          legalPlayerPawns.includes(p.idx);
                        return (
                          <button
                            key={`${p.side}-${p.idx}`}
                            type="button"
                            disabled={!selectable}
                            onClick={() => p.side === 'player' && handlePlayerPawnClick(p.idx)}
                            title={
                              p.side === 'player'
                                ? `Mewar Pawn ${p.idx + 1} (${p.progress}/${GOAL})`
                                : `Chittor Pawn ${p.idx + 1} (${p.progress}/${GOAL})`
                            }
                            className={`relative rounded-full border-2 transition-transform flex items-center justify-center font-mono text-[8px] sm:text-[9px] font-bold ${
                              pawnsHere.length === 1 ? 'w-[86%] h-[86%]' : 'w-[46%] h-[46%]'
                            } ${
                              p.side === 'player'
                                ? 'bg-gradient-to-br from-amber-300 to-[#d95b16] border-amber-100 text-stone-950'
                                : 'bg-gradient-to-br from-teal-300 to-teal-700 border-teal-100 text-stone-950'
                            } ${
                              selectable
                                ? 'ring-2 ring-amber-200 ring-offset-1 ring-offset-stone-950 scale-115 cursor-pointer z-10'
                                : 'cursor-default'
                            }`}
                          >
                            {pawnsHere.length === 1 ? p.idx + 1 : ''}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {captureFlash && (
            <div className="absolute inset-x-6 top-6 bg-[#120d0a]/90 border border-amber-400 text-amber-200 text-xs sm:text-sm font-semibold py-2 px-4 rounded-xl text-center shadow-lg">
              {captureFlash}
            </div>
          )}

          {winner && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-xs rounded-2xl flex items-center justify-center p-6 z-20">
              <div className="bg-[#1e1410] border border-amber-400/60 rounded-2xl p-8 max-w-sm w-full text-center space-y-5">
                <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
                <div>
                  <p className="text-xs font-mono tracking-widest text-amber-400">
                    {winner === 'player' ? 'ROYAL VICTORY' : 'REMATCH AWAITS'}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-amber-50 mt-1">
                    {winner === 'player' ? 'Mewar Wins!' : 'Chittor Wins'}
                  </h2>
                </div>
                <p className="text-sm text-amber-100/80">
                  Earned <span className="font-mono font-bold text-amber-300">+{earnedMohurs}</span> Gold Mohurs for the Armory.
                </p>
                <button
                  type="button"
                  onClick={restartMatch}
                  className="w-full py-3 rounded-lg bg-[#d95b16] hover:bg-orange-600 text-white font-semibold text-sm cursor-pointer"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Control Column: Turn Status, 6 Cowrie Shells, Movable Pawns, Rules */}
        <div className="space-y-4">
          {/* Active Turn & Scoreboard */}
          <div className="bg-[#1c130f] border border-amber-500/30 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className={turn === 'player' ? 'text-amber-300 font-bold' : 'text-amber-200/50'}>
                MEWAR (YOU) · {playerFinished}/4
              </span>
              <span className={turn === 'bot' ? 'text-teal-300 font-bold' : 'text-teal-200/50'}>
                CHITTOR (AI) · {botFinished}/4
              </span>
            </div>

            <div className="h-px bg-amber-500/20" />

            <div>
              <p className="text-xs text-amber-200/70 mb-1">
                Turn: <strong className={turn === 'player' ? 'text-amber-300' : 'text-teal-300'}>
                  {turn === 'player' ? 'Mewar Saffron' : 'Chittor Teal'}
                </strong>
              </p>
              <p className="text-sm text-amber-50 leading-relaxed min-h-[40px]">
                {statusMsg}
              </p>
            </div>

            {/* 6 Cowrie Shells (Kodi) */}
            <div className="bg-[#120d0a] border border-amber-500/20 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-mono text-amber-200/70">6 COWRIE SHELLS (KODI)</span>
                {lastRoll !== null && (
                  <span className="font-mono text-lg font-bold text-amber-300 tabular-nums">
                    {lastRoll}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-6 gap-2">
                {shells.map((open, idx) => (
                  <div
                    key={idx}
                    className={`h-11 rounded-full border-2 flex items-center justify-center transition-transform ${
                      rolling ? 'scale-90 rotate-45' : ''
                    } ${
                      open
                        ? 'bg-gradient-to-b from-amber-100 to-amber-300 border-amber-500/80'
                        : 'bg-gradient-to-b from-stone-600 to-stone-800 border-stone-500'
                    }`}
                  >
                    <div
                      className={`w-1 h-5 rounded-full ${
                        open ? 'bg-stone-900' : 'bg-amber-200/25'
                      }`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handlePlayerRoll}
              disabled={turn !== 'player' || phase !== 'ROLL' || rolling}
              className="w-full h-12 rounded-xl bg-[#d95b16] hover:bg-orange-600 disabled:bg-stone-800 disabled:text-stone-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" />
              {rolling
                ? 'Casting Cowries...'
                : phase === 'MOVE'
                ? 'Select a Pawn Below or on Board'
                : 'Cast Cowrie Shells'}
            </button>

            {/* Quick Clickable Pawn Selector (large >= 44px targets for mobile & accessibility) */}
            {phase === 'MOVE' && turn === 'player' && (
              <div className="grid grid-cols-4 gap-2 pt-1">
                {playerPawns.map((pos, idx) => {
                  const canMove = legalPlayerPawns.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!canMove}
                      onClick={() => handlePlayerPawnClick(idx)}
                      className={`h-11 rounded-lg border text-xs font-mono font-bold transition-colors ${
                        canMove
                          ? 'bg-amber-500/20 border-amber-300 text-amber-100 hover:bg-amber-500/35 cursor-pointer'
                          : 'bg-stone-900/60 border-stone-800 text-stone-600 cursor-not-allowed'
                      }`}
                    >
                      P{idx + 1} ({pos})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Rules Summary */}
          <div className="bg-[#18110d] border border-amber-500/20 rounded-2xl p-5 space-y-2.5 text-xs text-amber-100/75 leading-relaxed">
            <h3 className="font-display text-sm font-bold text-amber-200 tracking-wide">
              How Cowrie Throws Work
            </h3>
            <p>
              <strong className="text-amber-300">0 open = 25</strong> ·{' '}
              <strong className="text-amber-300">1 open = 10</strong> ·{' '}
              <strong className="text-amber-300">6 open = 6</strong> (all grant a bonus throw). 2–5 open move that exact count.
            </p>
            <p>
              ✦ Lotus (<em>Chira</em>) squares protect pawns from capture. Sending an enemy pawn back home awards a bonus throw. Reach the center <em>Charkoni</em> with all 4 pawns to win <strong className="text-amber-300">+120 Gold Mohurs</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
