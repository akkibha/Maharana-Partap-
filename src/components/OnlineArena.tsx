import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { mewarAudio } from '../game/audio';
import {
  BOT_LANE_SET,
  CHAUPAR_GOAL,
  getMovablePawns,
  getOuterIndex,
  getPawnCoord,
  OUTER_LOOKUP,
  PLAYER_LANE_SET,
  SAFE_OUTER_INDICES,
  throwCowrieShells,
  type ChauparSide,
} from '../game/chauparLogic';
import {
  createOnlineRoom,
  deleteOnlineRoom,
  fetchLeaderboard,
  joinOnlineRoom,
  rematchOnlineRoom,
  submitRoomMove,
  subscribeRoom,
  subscribeWaitingRooms,
  type ChauparRoomDoc,
  type LeaderboardEntry,
} from '../game/online';
import { SPRITE_ASSETS, type GameSaveData } from '../game/types';

interface OnlineArenaProps {
  save: GameSaveData;
  muted: boolean;
  onToggleMute: () => void;
  onSyncNow: () => Promise<void>;
  onOnlineMatchComplete: (won: boolean, mohursEarned: number) => void;
  onBack: () => void;
}

export function OnlineArena({
  save,
  muted,
  onToggleMute,
  onSyncNow,
  onOnlineMatchComplete,
  onBack,
}: OnlineArenaProps) {
  const {
    user,
    authReady,
    signingIn,
    providerLabel,
    authError,
    signInWithGoogle,
    signInWithFacebook,
    signOutUser,
    clearAuthError,
  } = useAuth();

  const [tab, setTab] = useState<'rooms' | 'leaderboard'>('rooms');
  const [waitingRooms, setWaitingRooms] = useState<ChauparRoomDoc[]>([]);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<ChauparRoomDoc | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingLb, setLoadingLb] = useState(false);

  const rewardedMoveCountRef = useRef<number>(-1);

  const loadLeaderboard = useCallback(async () => {
    setLoadingLb(true);
    setErrorMsg(null);
    try {
      const entries = await fetchLeaderboard();
      setLeaderboard(entries);
    } catch {
      setErrorMsg('Could not load leaderboard right now.');
    } finally {
      setLoadingLb(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'leaderboard') {
      void loadLeaderboard();
    }
  }, [tab, loadLeaderboard]);

  // Subscribe to open waiting rooms when signed in & in lobby
  useEffect(() => {
    if (!authReady || !user || activeRoomCode) return;
    const unsub = subscribeWaitingRooms(
      (rooms) => setWaitingRooms(rooms),
      () => setErrorMsg('Live room list paused. Refresh to retry.'),
    );
    return unsub;
  }, [authReady, user, activeRoomCode]);

  // Subscribe to the active multiplayer room in real time
  useEffect(() => {
    if (!authReady || !user || !activeRoomCode) return;
    const unsub = subscribeRoom(
      activeRoomCode,
      (nextRoom) => {
        setRoom(nextRoom);
        if (!nextRoom) {
          setActiveRoomCode(null);
          setErrorMsg('Room was closed by the host.');
        }
      },
      () => setErrorMsg('Connection to room lost.'),
    );
    return unsub;
  }, [authReady, user, activeRoomCode]);

  // Reward local player once when a live match finishes
  useEffect(() => {
    if (!room || !user || room.status !== 'finished') return;
    if (rewardedMoveCountRef.current === room.moveCount) return;
    rewardedMoveCountRef.current = room.moveCount;
    const won = room.winnerUid === user.uid;
    if (won) mewarAudio.playVictoryFanfare();
    onOnlineMatchComplete(won, won ? 200 : 50);
  }, [room, user, onOnlineMatchComplete]);

  const myRole: 'host' | 'guest' | null = useMemo(() => {
    if (!room || !user) return null;
    if (room.hostUid === user.uid) return 'host';
    if (room.guestUid === user.uid) return 'guest';
    return null;
  }, [room, user]);

  const isMyTurn = Boolean(room && myRole && room.status === 'playing' && room.turn === myRole);

  const myPawns = useMemo(() => {
    if (!room || !myRole) return [0, 0, 0, 0];
    return myRole === 'host' ? room.hostPawns : room.guestPawns;
  }, [room, myRole]);

  const legalMyPawns = useMemo(() => {
    if (!room || !isMyTurn || room.phase !== 'MOVE' || room.lastRoll <= 0) return [];
    return getMovablePawns(myPawns, room.lastRoll);
  }, [room, isMyTurn, myPawns]);

  const cellPawns = useMemo(() => {
    const map = new Map<string, Array<{ side: ChauparSide; role: 'host' | 'guest'; idx: number; progress: number }>>();
    if (!room) return map;
    room.hostPawns.forEach((pos, idx) => {
      const [r, c] = getPawnCoord('player', pos, idx);
      const key = `${r},${c}`;
      const list = map.get(key) || [];
      list.push({ side: 'player', role: 'host', idx, progress: pos });
      map.set(key, list);
    });
    room.guestPawns.forEach((pos, idx) => {
      const [r, c] = getPawnCoord('bot', pos, idx);
      const key = `${r},${c}`;
      const list = map.get(key) || [];
      list.push({ side: 'bot', role: 'guest', idx, progress: pos });
      map.set(key, list);
    });
    return map;
  }, [room]);

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Mewar Warrior';

  const handleCreateRoom = async () => {
    if (!user || busy) return;
    setBusy(true);
    setErrorMsg(null);
    rewardedMoveCountRef.current = -1;
    try {
      const code = await createOnlineRoom(user.uid, displayName);
      setActiveRoomCode(code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (codeOverride?: string) => {
    if (!user || busy) return;
    const target = (codeOverride ?? joinCodeInput).trim().toUpperCase();
    if (!target) {
      setErrorMsg('Enter a room code to join.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    rewardedMoveCountRef.current = -1;
    try {
      const joined = await joinOnlineRoom(target, user.uid, displayName);
      setActiveRoomCode(joined.code);
      setJoinCodeInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (!room || !activeRoomCode) {
      setActiveRoomCode(null);
      setRoom(null);
      return;
    }
    const code = activeRoomCode;
    const shouldDelete = room.status === 'waiting' && room.hostUid === user?.uid;
    setActiveRoomCode(null);
    setRoom(null);
    if (shouldDelete) {
      try {
        await deleteOnlineRoom(code);
      } catch {
        // ignore cleanup error
      }
    }
  };

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleOnlineRoll = async () => {
    if (!room || !myRole || !isMyTurn || room.phase !== 'ROLL' || busy) return;
    setBusy(true);
    setErrorMsg(null);
    mewarAudio.playCowrieRoll();

    try {
      const result = throwCowrieShells();
      const movable = getMovablePawns(myPawns, result.value);

      if (movable.length === 0) {
        const nextTurn = myRole === 'host' ? 'guest' : 'host';
        await submitRoomMove(room.code, {
          shells: result.shells,
          lastRoll: result.value,
          phase: 'ROLL',
          turn: nextTurn,
          lastMessage: `${displayName} rolled ${result.value} — no legal move. ${nextTurn === 'host' ? room.hostName : room.guestName}'s turn.`,
          moveCount: room.moveCount + 1,
        });
      } else {
        await submitRoomMove(room.code, {
          shells: result.shells,
          lastRoll: result.value,
          phase: 'MOVE',
          lastMessage: `${displayName} rolled ${result.value}${result.bonus ? ' (Bonus Throw!)' : ''} — choose a pawn.`,
          moveCount: room.moveCount + 1,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Move failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleOnlinePawnMove = async (pawnIdx: number) => {
    if (!room || !myRole || !isMyTurn || room.phase !== 'MOVE' || busy) return;
    if (!legalMyPawns.includes(pawnIdx)) return;

    setBusy(true);
    setErrorMsg(null);
    try {
      const hostPawns = [...room.hostPawns];
      const guestPawns = [...room.guestPawns];
      const movingArr = myRole === 'host' ? hostPawns : guestPawns;
      const enemyArr = myRole === 'host' ? guestPawns : hostPawns;
      const side: ChauparSide = myRole === 'host' ? 'player' : 'bot';
      const enemySide: ChauparSide = myRole === 'host' ? 'bot' : 'player';

      const newPos = Math.min(CHAUPAR_GOAL, movingArr[pawnIdx] + room.lastRoll);
      movingArr[pawnIdx] = newPos;

      let captured = false;
      const targetOuter = getOuterIndex(side, newPos);
      if (targetOuter !== null && !SAFE_OUTER_INDICES.has(targetOuter)) {
        enemyArr.forEach((ePos, eIdx) => {
          if (getOuterIndex(enemySide, ePos) === targetOuter) {
            enemyArr[eIdx] = 0;
            captured = true;
          }
        });
      }

      const reachedGoal = newPos === CHAUPAR_GOAL;
      mewarAudio.playBoardMove();
      if (captured) mewarAudio.playHit(true);
      else if (reachedGoal) mewarAudio.playParry();

      const allDone = movingArr.every((p) => p === CHAUPAR_GOAL);
      if (allDone && user) {
        await submitRoomMove(room.code, {
          hostPawns,
          guestPawns,
          status: 'finished',
          winnerUid: user.uid,
          winnerName: displayName,
          phase: 'ROLL',
          lastMessage: `${displayName} reached the Charkoni and won the match!`,
          moveCount: room.moveCount + 1,
        });
        return;
      }

      const bonusRoll = room.lastRoll === 6 || room.lastRoll === 10 || room.lastRoll === 25;
      const getsBonus = bonusRoll || captured || reachedGoal;
      const nextTurn = getsBonus ? myRole : myRole === 'host' ? 'guest' : 'host';
      const note = captured
        ? `${displayName} captured an opponent pawn and gets a bonus throw!`
        : reachedGoal
        ? `${displayName} reached the palace and gets a bonus throw!`
        : bonusRoll
        ? `${displayName} keeps a bonus throw!`
        : `${nextTurn === 'host' ? room.hostName : room.guestName}'s turn to cast cowries.`;

      await submitRoomMove(room.code, {
        hostPawns,
        guestPawns,
        turn: nextTurn,
        phase: 'ROLL',
        lastMessage: note,
        moveCount: room.moveCount + 1,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not move pawn.');
    } finally {
      setBusy(false);
    }
  };

  const handleRematch = async () => {
    if (!room || busy) return;
    setBusy(true);
    rewardedMoveCountRef.current = -1;
    try {
      await rematchOnlineRoom(room.code, room.hostName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rematch failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleManualSync = async () => {
    if (!user || syncing) return;
    setSyncing(true);
    setErrorMsg(null);
    try {
      await onSyncNow();
      if (tab === 'leaderboard') {
        await loadLeaderboard();
      }
    } catch {
      setErrorMsg('Cloud sync failed. Please try again.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-amber-500/20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={activeRoomCode ? handleLeaveRoom : onBack}
            aria-label="Back"
            className="h-10 w-10 rounded-lg border border-amber-500/30 text-amber-200 hover:bg-amber-500/10 inline-flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-xs font-mono tracking-widest text-amber-400">
              LIVE MULTIPLAYER · CLOUD SYNC · GLOBAL RANKINGS
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-amber-50">
              Online Arena of Mewar
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {user && (
            <>
              <button
                type="button"
                onClick={handleManualSync}
                disabled={syncing}
                className="h-9 px-3.5 rounded-lg border border-amber-500/30 text-amber-100 hover:bg-amber-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Syncing...' : 'Sync Score'}
              </button>
              <button
                type="button"
                onClick={() => void signOutUser()}
                title="Sign out"
                className="h-9 w-9 rounded-lg border border-amber-500/30 text-amber-200 hover:bg-amber-500/10 inline-flex items-center justify-center cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="h-9 w-9 rounded-lg border border-amber-500/30 text-amber-200 hover:bg-amber-500/10 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mode Switch Tabs (when not inside an active match) */}
      {!activeRoomCode && (
        <div className="flex items-center gap-6 border-b border-amber-500/15">
          <button
            type="button"
            onClick={() => setTab('rooms')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
              tab === 'rooms'
                ? 'border-amber-400 text-amber-200'
                : 'border-transparent text-amber-100/60 hover:text-amber-100'
            }`}
          >
            <Users className="w-4 h-4" />
            Live Chaupar Rooms
          </button>
          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
              tab === 'leaderboard'
                ? 'border-amber-400 text-amber-200'
                : 'border-transparent text-amber-100/60 hover:text-amber-100'
            }`}
          >
            <Globe className="w-4 h-4" />
            Global Leaderboard
          </button>
        </div>
      )}

      {(errorMsg || authError) && (
        <div className="bg-red-950/60 border border-red-500/40 rounded-xl px-4 py-3 text-xs text-red-100 flex items-center justify-between gap-3">
          <span>{errorMsg || authError}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              clearAuthError();
            }}
            className="text-red-200 hover:text-white font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* LIVE MULTIPLAYER ROOM VIEW */}
      {activeRoomCode && room ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-6 items-start">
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
                const isHostLane = PLAYER_LANE_SET.has(key);
                const isGuestLane = BOT_LANE_SET.has(key);
                const pawnsHere = cellPawns.get(key) || [];

                let bg = 'bg-transparent';
                let border = '';
                if (isCenter) {
                  bg = r === 7 && c === 7
                    ? 'bg-gradient-to-br from-amber-300 via-amber-500 to-orange-700'
                    : 'bg-[#4f1f14]';
                  border = 'border border-amber-400/50';
                } else if (isHostLane) {
                  bg = 'bg-[#c94f15]/75';
                  border = 'border border-amber-300/40';
                } else if (isGuestLane) {
                  bg = 'bg-[#0f6b6e]/75';
                  border = 'border border-teal-200/40';
                } else if (isArm) {
                  bg = (r + c) % 2 === 0 ? 'bg-[#3d1c16]' : 'bg-[#4d241c]';
                  border = isSafe ? 'border border-amber-300/75' : 'border border-amber-500/20';
                }

                return (
                  <div key={key} className={`relative rounded-[3px] flex items-center justify-center ${bg} ${border}`}>
                    {isSafe && pawnsHere.length === 0 && (
                      <span className="text-[10px] sm:text-xs text-amber-300/90 leading-none select-none">✦</span>
                    )}
                    {r === 7 && c === 7 && pawnsHere.length === 0 && (
                      <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-950" />
                    )}
                    {pawnsHere.length > 0 && (
                      <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-[1px] p-[1px]">
                        {pawnsHere.map((p) => {
                          const canSelect =
                            p.role === myRole && isMyTurn && room.phase === 'MOVE' && legalMyPawns.includes(p.idx);
                          return (
                            <button
                              key={`${p.role}-${p.idx}`}
                              type="button"
                              disabled={!canSelect || busy}
                              onClick={() => canSelect && void handleOnlinePawnMove(p.idx)}
                              className={`relative rounded-full border-2 flex items-center justify-center font-mono text-[8px] sm:text-[9px] font-bold ${
                                pawnsHere.length === 1 ? 'w-[86%] h-[86%]' : 'w-[46%] h-[46%]'
                              } ${
                                p.role === 'host'
                                  ? 'bg-gradient-to-br from-amber-300 to-[#d95b16] border-amber-100 text-stone-950'
                                  : 'bg-gradient-to-br from-teal-300 to-teal-700 border-teal-100 text-stone-950'
                              } ${canSelect ? 'ring-2 ring-amber-200 scale-110 cursor-pointer z-10' : 'cursor-default'}`}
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

            {room.status === 'finished' && (
              <div className="absolute inset-0 bg-black/75 backdrop-blur-xs rounded-2xl flex items-center justify-center p-6 z-20">
                <div className="bg-[#1e1410] border border-amber-400/60 rounded-2xl p-8 max-w-sm w-full text-center space-y-5">
                  <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
                  <div>
                    <p className="text-xs font-mono tracking-widest text-amber-400">
                      {room.winnerUid === user?.uid ? 'ONLINE VICTORY · +200 MOHURS' : 'MATCH OVER · +50 MOHURS'}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-amber-50 mt-1">
                      {room.winnerName} Wins!
                    </h2>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleRematch}
                      disabled={busy}
                      className="w-full py-2.5 rounded-lg bg-[#d95b16] hover:bg-orange-600 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Play Rematch
                    </button>
                    <button
                      type="button"
                      onClick={handleLeaveRoom}
                      className="w-full py-2 text-xs text-amber-200/75 hover:text-amber-100 cursor-pointer"
                    >
                      Return to Lobby
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Live Match Panel */}
          <div className="space-y-4">
            <div className="bg-[#1c130f] border border-amber-500/30 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono text-amber-400">ROOM CODE</p>
                  <p className="font-mono text-xl font-bold tracking-widest text-amber-100">{room.code}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="h-9 px-3 rounded-lg border border-amber-500/30 text-amber-200 hover:bg-amber-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Share'}
                </button>
              </div>

              <div className="h-px bg-amber-500/20" />

              <div className="space-y-1.5 text-xs font-mono">
                <div className={`flex justify-between ${room.turn === 'host' && room.status === 'playing' ? 'text-amber-300 font-bold' : 'text-amber-200/65'}`}>
                  <span>MEWAR · {room.hostName}</span>
                  <span>{room.hostPawns.filter((p) => p === CHAUPAR_GOAL).length}/4</span>
                </div>
                <div className={`flex justify-between ${room.turn === 'guest' && room.status === 'playing' ? 'text-teal-300 font-bold' : 'text-teal-200/65'}`}>
                  <span>CHITTOR · {room.guestName || 'Waiting...'}</span>
                  <span>{room.guestPawns.filter((p) => p === CHAUPAR_GOAL).length}/4</span>
                </div>
              </div>

              <p className="text-sm text-amber-50 bg-[#120d0a] border border-amber-500/15 rounded-xl p-3 leading-relaxed">
                {room.lastMessage}
              </p>

              {/* 6 Cowrie Shells */}
              <div className="bg-[#120d0a] border border-amber-500/20 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono text-amber-200/70">COWRIE THROW</span>
                  {room.lastRoll > 0 && (
                    <span className="font-mono text-lg font-bold text-amber-300 tabular-nums">{room.lastRoll}</span>
                  )}
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {room.shells.map((open, idx) => (
                    <div
                      key={idx}
                      className={`h-10 rounded-full border-2 flex items-center justify-center ${
                        open
                          ? 'bg-gradient-to-b from-amber-100 to-amber-300 border-amber-500/80'
                          : 'bg-gradient-to-b from-stone-600 to-stone-800 border-stone-500'
                      }`}
                    >
                      <div className={`w-1 h-4 rounded-full ${open ? 'bg-stone-900' : 'bg-amber-200/25'}`} />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={!isMyTurn || room.phase !== 'ROLL' || busy}
                onClick={() => void handleOnlineRoll()}
                className="w-full h-12 rounded-xl bg-[#d95b16] hover:bg-orange-600 disabled:bg-stone-800 disabled:text-stone-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <Sparkles className="w-4 h-4" />
                {room.status === 'waiting'
                  ? 'Waiting for Player 2...'
                  : !isMyTurn
                  ? 'Opponent Turn...'
                  : room.phase === 'MOVE'
                  ? 'Tap a Glowing Pawn'
                  : 'Cast Cowrie Shells'}
              </button>

              {isMyTurn && room.phase === 'MOVE' && (
                <div className="grid grid-cols-4 gap-2">
                  {myPawns.map((pos, idx) => {
                    const canMove = legalMyPawns.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!canMove || busy}
                        onClick={() => void handleOnlinePawnMove(idx)}
                        className={`h-11 rounded-lg border text-xs font-mono font-bold ${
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

              <button
                type="button"
                onClick={() => void handleLeaveRoom()}
                className="w-full py-2 text-xs text-amber-200/65 hover:text-amber-100 cursor-pointer"
              >
                Leave Room
              </button>
            </div>
          </div>
        </div>
      ) : tab === 'rooms' ? (
        /* ROOMS LOBBY */
        !user ? (
          <div className="bg-[#1b120e] border border-amber-500/30 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] items-center">
            <div className="p-8 sm:p-10 space-y-5">
              <p className="text-xs font-mono tracking-widest text-amber-400">
                REAL PLAYERS · WORLDWIDE
              </p>
              <h2 className="font-display text-3xl font-bold text-amber-50">
                Sign In to Play Online
              </h2>
              <p className="text-sm text-amber-100/80 leading-relaxed max-w-md">
                Connect with <strong className="text-amber-200">Gmail</strong> or <strong className="text-amber-200">Facebook</strong> to host live Chaupar multiplayer rooms with friends, sync your 260-level Maharana Pratap journey across devices, and climb the global leaderboard.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={signingIn || !authReady}
                  onClick={() => void signInWithGoogle()}
                  className="h-12 px-6 rounded-xl bg-[#fdf4e3] hover:bg-amber-100 text-stone-900 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Globe className="w-4 h-4 text-[#d95b16]" />
                  {signingIn ? 'Connecting...' : 'Sign in with Gmail'}
                </button>
                <button
                  type="button"
                  disabled={signingIn || !authReady}
                  onClick={() => void signInWithFacebook()}
                  className="h-12 px-6 rounded-xl bg-[#1877f2] hover:bg-[#166fe5] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Users className="w-4 h-4" />
                  {signingIn ? 'Connecting...' : 'Continue with Facebook'}
                </button>
              </div>
              <p className="text-[11px] text-amber-200/55 leading-relaxed max-w-md">
                Firebase project <span className="font-mono text-amber-300/80">double-theme-44flp</span> · Single-player campaign and offline Chaupar work anytime without signing in.
              </p>
            </div>
            <div className="bg-gradient-to-br from-[#f3e5c8] to-[#e2cb9f] p-6 flex items-center justify-center min-h-[280px]">
              <img
                src={SPRITE_ASSETS.hero.url}
                alt="Maharana Pratap on Chetak"
                referrerPolicy="no-referrer"
                className="max-h-64 object-contain mix-blend-multiply"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-6 items-start">
            <div className="bg-[#1b120e] border border-amber-500/25 rounded-2xl p-6 space-y-5">
              <div>
                <p className="text-xs font-mono text-amber-400">
                  CONNECTED VIA {providerLabel ? providerLabel.toUpperCase() : 'CLOUD'}
                </p>
                <p className="text-base font-bold text-amber-50 mt-0.5">{displayName}</p>
                <p className="text-xs text-amber-200/65 mt-0.5">
                  Lv {save.highestUnlocked} · {save.totalScore.toLocaleString()} pts · {save.chauparWins}W
                </p>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCreateRoom()}
                className="w-full h-12 rounded-xl bg-[#d95b16] hover:bg-orange-600 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                Create Live Room
              </button>

              <div className="space-y-2 pt-2 border-t border-amber-500/15">
                <label htmlFor="room-code-input" className="text-xs font-mono text-amber-200/70">
                  JOIN WITH CODE
                </label>
                <div className="flex gap-2">
                  <input
                    id="room-code-input"
                    type="text"
                    maxLength={8}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. MEWAR7"
                    className="flex-1 h-11 px-3 rounded-lg bg-[#120d0a] border border-amber-500/30 text-amber-50 font-mono text-sm uppercase tracking-widest focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleJoinRoom()}
                    className="h-11 px-4 rounded-lg border border-amber-400/50 text-amber-200 hover:bg-amber-500/15 text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Join
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-[#1b120e] border border-amber-500/25 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-amber-50">
                  Open Public Rooms
                </h2>
                <span className="text-xs font-mono text-amber-300 tabular-nums">
                  {waitingRooms.length} OPEN
                </span>
              </div>

              {waitingRooms.length === 0 ? (
                <div className="py-12 text-center space-y-2 border border-dashed border-amber-500/20 rounded-xl">
                  <p className="text-sm text-amber-100/80">No waiting rooms right now.</p>
                  <p className="text-xs text-amber-200/55">
                    Click <strong>Create Live Room</strong> and share your 6-character code with a friend.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-amber-500/15">
                  {waitingRooms.map((wr) => (
                    <div key={wr.code} className="py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-mono text-sm font-bold text-amber-300 tracking-wider">
                          {wr.code}
                        </p>
                        <p className="text-xs text-amber-100/75 mt-0.5">
                          Hosted by {wr.hostName}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (wr.hostUid === user.uid) {
                            setActiveRoomCode(wr.code);
                          } else {
                            void handleJoinRoom(wr.code);
                          }
                        }}
                        className="h-9 px-4 rounded-lg bg-[#d95b16] hover:bg-orange-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {wr.hostUid === user.uid ? 'Enter Room' : 'Join Match'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        /* GLOBAL LEADERBOARD */
        <div className="bg-[#1b120e] border border-amber-500/25 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-amber-500/20 flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold text-amber-50">
              Top Warriors of Mewar
            </h2>
            <button
              type="button"
              disabled={loadingLb}
              onClick={() => void loadLeaderboard()}
              className="text-xs font-semibold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingLb ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {loadingLb ? (
            <p className="py-12 text-center text-sm text-amber-200/70">Loading global rankings...</p>
          ) : leaderboard.length === 0 ? (
            <div className="py-12 text-center space-y-2 px-4">
              <p className="text-sm text-amber-100/80">No online warriors posted yet.</p>
              <p className="text-xs text-amber-200/55">
                Sign in and click <strong>Sync Score</strong> to claim the #1 rank.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#140e0a] text-[11px] font-mono text-amber-200/65">
                  <tr>
                    <th className="py-3 px-6">RANK</th>
                    <th className="py-3 px-4">WARRIOR</th>
                    <th className="py-3 px-4 text-right">SCORE</th>
                    <th className="py-3 px-4 text-right">STAGE</th>
                    <th className="py-3 px-4 text-right">STARS</th>
                    <th className="py-3 px-6 text-right">CHAUPAR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-500/12">
                  {leaderboard.map((entry, idx) => (
                    <tr
                      key={entry.uid}
                      className={entry.uid === user?.uid ? 'bg-amber-500/10' : ''}
                    >
                      <td className="py-3.5 px-6 font-mono font-bold text-amber-300 tabular-nums">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {entry.photoURL ? (
                            <img
                              src={entry.photoURL}
                              alt={entry.displayName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-amber-400/40 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-xs font-bold text-amber-200 shrink-0">
                              {entry.displayName.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span className="font-semibold text-amber-50 truncate max-w-[180px]">
                            {entry.displayName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-amber-200 tabular-nums">
                        {entry.totalScore.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-amber-100/80 tabular-nums">
                        Lv {entry.highestLevel}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-amber-300 tabular-nums">
                        {entry.totalStars}★
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono text-teal-300 tabular-nums">
                        {entry.chauparWins}W
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
