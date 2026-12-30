import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AdventureController } from './AdventureController';
import { MewarBattleEngine, type HudSnapshot } from '../game/engine';
import { CHAPTER_DISPATCHES, getStageStoryBeats } from '../game/history';
import { mewarAudio } from '../game/audio';
import type { LevelDef, UpgradeLevels } from '../game/types';

interface BattleArenaProps {
  level: LevelDef;
  upgrades: UpgradeLevels;
  muted: boolean;
  onToggleMute: () => void;
  onVictory: (levelNum: number, stars: number, score: number, mohurs: number) => void;
  onNextLevel: () => void;
  onExitToMap: () => void;
}

const SENSITIVITY_KEY = 'mewar_control_sensitivity';

const INITIAL_HUD: HudSnapshot = {
  phase: 'PLAYING',
  playMode: 'running',
  hp: 100,
  maxHp: 100,
  armor: 60,
  maxArmor: 60,
  stamina: 100,
  medkits: 2,
  score: 0,
  combo: 0,
  defeated: 0,
  totalEnemies: 1,
  activeWeapon: 'talwar',
  blocking: false,
  bossName: null,
  bossHp: 0,
  bossMaxHp: 0,
  starsEarned: 0,
  mohursEarned: 0,
  bannerText: null,
  cooldowns: { talwar: 0, bhala: 0, katar: 0 },
  distanceLeft: 320,
  distanceTotal: 320,
  journeyProgress: 0,
  gamepadConnected: false,
  storyPoint: 1,
  hitMarker: 0,
  killFeed: [],
  radarPlayerX: 0.2,
  radarEnemies: [],
  radarPickups: [],
};

function readInitialSensitivity(): number {
  try {
    const raw = window.localStorage.getItem(SENSITIVITY_KEY);
    if (raw) {
      const num = parseFloat(raw);
      if (Number.isFinite(num) && num >= 0.6 && num <= 2.5) return num;
    }
  } catch {
    // Ignore storage issues
  }
  return 1.5;
}

export function BattleArena({
  level,
  upgrades,
  muted,
  onToggleMute,
  onVictory,
  onNextLevel,
  onExitToMap,
}: BattleArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<MewarBattleEngine | null>(null);
  const savedVictoryRef = useRef(false);
  const gestureRef = useRef<{ active: boolean; startX: number; startY: number; mode: 'move' | 'attack' }>({
    active: false,
    startX: 0,
    startY: 0,
    mode: 'move',
  });

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runId, setRunId] = useState(0);
  // Default FALSE so the game fills 100% of the screen cleanly without control clutter
  const [showOverlayControls, setShowOverlayControls] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [sensitivity, setSensitivity] = useState<number>(readInitialSensitivity);
  const [showDispatch, setShowDispatch] = useState<boolean>(
    level.chapterIndex === 1 || level.hasBoss,
  );

  const dispatch = CHAPTER_DISPATCHES[level.chapterId];
  const storyBeats = useMemo(
    () => getStageStoryBeats(level.chapterId, level.bossName, level.hasBoss),
    [level.chapterId, level.bossName, level.hasBoss],
  );
  const activeBeat = storyBeats[hud.storyPoint - 1] || storyBeats[0];

  useEffect(() => {
    const shouldShow = level.chapterIndex === 1 || level.hasBoss;
    setShowDispatch(shouldShow);
    if (!shouldShow) return;
    const t = window.setTimeout(() => setShowDispatch(false), 4500);
    return () => window.clearTimeout(t);
  }, [level.number, level.chapterIndex, level.hasBoss]);

  useEffect(() => {
    mewarAudio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    engineRef.current?.setSensitivity(sensitivity);
    try {
      window.localStorage.setItem(SENSITIVITY_KEY, String(sensitivity));
    } catch {
      // Ignore storage issues
    }
  }, [sensitivity]);

  useEffect(() => {
    if (!canvasRef.current) return;
    savedVictoryRef.current = false;
    const engine = new MewarBattleEngine(canvasRef.current, level, upgrades, (snap) => {
      setHud(snap);
      if (snap.phase === 'VICTORY' && !savedVictoryRef.current) {
        savedVictoryRef.current = true;
        onVictory(level.number, snap.starsEarned, snap.score, snap.mohursEarned);
      }
    });
    engine.setSensitivity(sensitivity);
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally keep sensitivity synced via separate effect so changing slider never resets the match
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, upgrades, runId, onVictory]);

  // Direct high-sensitivity gestures on the full-screen canvas when overlay controls are hidden
  const handleCanvasPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (hud.phase !== 'PLAYING' || showOverlayControls || showSettings) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.5) {
      gestureRef.current = { active: true, startX: e.clientX, startY: e.clientY, mode: 'move' };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      gestureRef.current = { active: true, startX: e.clientX, startY: e.clientY, mode: 'attack' };
      engineRef.current?.triggerAttack();
    }
  };

  const handleCanvasPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const g = gestureRef.current;
    if (!g.active || hud.phase !== 'PLAYING' || showOverlayControls) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (dy < -42) {
      engineRef.current?.triggerJump();
      g.startY = e.clientY;
    }
    if (g.mode === 'move') {
      const dead = 8;
      if (Math.abs(dx) < dead) {
        engineRef.current?.setTouchMove(0);
      } else {
        const range = Math.max(26, 72 / sensitivity);
        engineRef.current?.setTouchMove(Math.max(-1, Math.min(1, dx / range)));
      }
    }
  };

  const handleCanvasPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!gestureRef.current.active) return;
    if (gestureRef.current.mode === 'move') {
      engineRef.current?.setTouchMove(0);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }
    gestureRef.current.active = false;
  };

  const restart = () => {
    setHud(INITIAL_HUD);
    setShowSettings(false);
    setRunId((n) => n + 1);
  };

  const openSettings = () => {
    setShowSettings(true);
    if (hud.phase === 'PLAYING') {
      engineRef.current?.togglePause();
    }
  };

  const closeSettings = () => {
    setShowSettings(false);
    if (hud.phase === 'PAUSED') {
      engineRef.current?.togglePause();
    }
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / Math.max(1, hud.maxArmor)) * 100));
  const staminaPct = Math.max(0, Math.min(100, hud.stamina));
  const journeyPct = Math.max(
    4,
    Math.min(
      96,
      Math.max(hud.journeyProgress * 100, (hud.defeated / Math.max(1, hud.totalEnemies)) * 100),
    ),
  );

  return (
    <div className="relative w-screen h-screen bg-[#120d0a] overflow-hidden select-none">
      {/* FULL-SCREEN 100% GAME DISPLAY */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className="absolute inset-0 block w-full h-full touch-none"
      />

      {/* SLIM FLOATING TOP HUD */}
      <div className="absolute inset-x-0 top-0 z-20 p-3 sm:p-4 flex items-start justify-between gap-3 pointer-events-none">
        {/* Top-Left: Map Exit + Slim Vitality Bars */}
        <div className="flex items-start gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onExitToMap}
            aria-label="Back to campaign map"
            className="h-9 w-9 rounded-lg bg-black/45 border border-amber-400/30 text-amber-100 hover:bg-black/65 inline-flex items-center justify-center cursor-pointer backdrop-blur-xs shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="bg-black/40 border border-amber-400/25 rounded-lg px-2.5 py-1.5 backdrop-blur-xs w-[160px] sm:w-[196px] space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-amber-200/80 w-6">HP</span>
              <div className="flex-1 h-1.5 bg-black/60 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-300 transition-all duration-100"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-amber-100 tabular-nums w-7 text-right">
                {hud.hp}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-sky-200/80 w-6">Dhal</span>
              <div className="flex-1 h-1 bg-black/60 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-150"
                  style={{ width: `${armorPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-sky-100 tabular-nums w-7 text-right">
                {hud.armor}
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-2">
              <span className="text-[10px] text-emerald-200/80 w-6">Pace</span>
              <div className="flex-1 h-1 bg-black/60 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-lime-300 transition-all duration-100"
                  style={{ width: `${staminaPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-emerald-100 tabular-nums w-7 text-right">
                {hud.stamina}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Center: Minimal Brass Journey Compass */}
        <div className="hidden lg:flex flex-col items-center bg-black/38 border border-amber-400/22 rounded-lg px-4 py-1.5 backdrop-blur-xs w-[340px]">
          <div className="w-full flex items-center justify-between text-[10px] text-amber-200/85 mb-1">
            <span className="inline-flex items-center gap-1 font-medium text-amber-300">
              <Compass className="w-3 h-3" />
              {activeBeat.title}
            </span>
            <span className="font-mono tabular-nums text-amber-100/75">
              Stage {level.number} · {hud.defeated}/{hud.totalEnemies} · {hud.distanceLeft}m
            </span>
          </div>
          <div className="relative w-full h-1.5 flex items-center">
            <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-200"
                style={{ width: `${journeyPct}%` }}
              />
            </div>
            <div
              style={{ left: `${journeyPct}%` }}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#d95b16] border border-amber-100 transition-all duration-200"
            />
          </div>
        </div>

        {/* Top-Right: Score + Display Controls Toggle + Sensitivity + Mute + Pause */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <div className="hidden sm:flex items-center gap-2 bg-black/40 border border-amber-400/20 rounded-lg px-2.5 h-9 backdrop-blur-xs text-xs">
              <span className="font-mono font-bold text-amber-300 tabular-nums">
                {hud.score.toLocaleString()}
              </span>
              {hud.combo > 1 && (
                <span className="text-[11px] font-mono text-orange-300">{hud.combo}x</span>
              )}
              {hud.gamepadConnected && (
                <Gamepad2 className="w-3.5 h-3.5 text-emerald-300" aria-label="Gamepad connected" />
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowOverlayControls((v) => !v)}
              title={showOverlayControls ? 'Hide on-screen controls' : 'Show on-screen controls'}
              aria-label={showOverlayControls ? 'Hide on-screen controls' : 'Show on-screen controls'}
              className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center cursor-pointer backdrop-blur-xs transition-colors ${
                showOverlayControls
                  ? 'bg-amber-500/35 border-amber-300/70 text-amber-50'
                  : 'bg-black/45 border-amber-400/30 text-amber-100 hover:bg-black/65'
              }`}
            >
              {showOverlayControls ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={openSettings}
              title="Sensitivity and controls"
              aria-label="Sensitivity and controls"
              className="h-9 w-9 rounded-lg bg-black/45 border border-amber-400/30 text-amber-100 hover:bg-black/65 inline-flex items-center justify-center cursor-pointer backdrop-blur-xs transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="h-9 w-9 rounded-lg bg-black/45 border border-amber-400/30 text-amber-100 hover:bg-black/65 inline-flex items-center justify-center cursor-pointer backdrop-blur-xs transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              aria-label={hud.phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="h-9 w-9 rounded-lg bg-black/45 border border-amber-400/30 text-amber-100 hover:bg-black/65 inline-flex items-center justify-center cursor-pointer backdrop-blur-xs transition-colors"
            >
              {hud.phase === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>

          {hud.killFeed.length > 0 && (
            <div className="hidden md:flex flex-col items-end gap-1 pointer-events-none">
              {hud.killFeed.slice(0, 2).map((kf) => (
                <div
                  key={kf.id}
                  className="px-2 py-0.5 rounded bg-black/45 text-[11px] text-amber-100/85 backdrop-blur-xs"
                >
                  <span className="text-amber-300 font-medium">{kf.weapon}</span>
                  <span className="mx-1 text-amber-500/50">·</span>
                  <span>{kf.victim}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Critical Strike Flash */}
      {hud.phase === 'PLAYING' && hud.hitMarker === 2 && (
        <div className="absolute inset-0 pointer-events-none z-10 border-2 border-amber-400/25" />
      )}

      {/* Story Checkpoint Banner */}
      {hud.bannerText && hud.phase === 'PLAYING' && !showDispatch && (
        <div className="absolute inset-x-0 top-16 flex justify-center pointer-events-none z-20 px-4">
          <div className="px-5 py-1.5 bg-black/60 border-y border-amber-400/50 backdrop-blur-xs text-center inline-flex items-center gap-2">
            <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <p className="font-display text-xs sm:text-sm font-bold text-amber-200 tracking-[0.12em]">
              {hud.bannerText}
            </p>
          </div>
        </div>
      )}

      {/* Historical Dispatch */}
      {showDispatch && dispatch && hud.phase === 'PLAYING' && (
        <div className="absolute inset-x-4 top-16 sm:top-20 flex justify-center z-20">
          <button
            type="button"
            onClick={() => setShowDispatch(false)}
            className="max-w-lg w-full text-left bg-[#170f0b]/88 border border-amber-400/45 rounded-xl px-4 py-3 backdrop-blur-sm shadow-2xl cursor-pointer hover:border-amber-300 transition-colors"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-mono text-amber-400">
                {dispatch.date} · {dispatch.location}
              </p>
              <span className="text-[10px] text-amber-200/60">Tap to close</span>
            </div>
            <p className="text-xs text-amber-50/90 mt-1 leading-relaxed">
              {dispatch.historicalFact}
            </p>
          </button>
        </div>
      )}

      {/* Boss Health Bar */}
      {hud.bossName && hud.phase === 'PLAYING' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 w-[min(460px,88%)] z-20 pointer-events-none ${
            showOverlayControls ? 'bottom-36 sm:bottom-8' : 'bottom-6'
          }`}
        >
          <div className="flex justify-between text-xs font-display font-bold text-amber-200 mb-1 drop-shadow">
            <span>{hud.bossName}</span>
            <span className="font-mono tabular-nums">
              {hud.bossHp} / {hud.bossMaxHp}
            </span>
          </div>
          <div className="h-2.5 bg-black/70 rounded-full overflow-hidden border border-amber-400/55">
            <div
              className="h-full bg-gradient-to-r from-red-800 via-red-600 to-orange-500 transition-all duration-100"
              style={{ width: `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Optional Translucent Stacked Overlay Controls (hidden by default for pure full-screen display) */}
      {showOverlayControls && hud.phase === 'PLAYING' && (
        <AdventureController
          playMode={hud.playMode}
          activeWeapon={hud.activeWeapon}
          blocking={hud.blocking}
          medkits={hud.medkits}
          hp={hud.hp}
          maxHp={hud.maxHp}
          cooldowns={hud.cooldowns}
          sensitivity={sensitivity}
          onMove={(dir) => engineRef.current?.setTouchMove(dir)}
          onJump={() => engineRef.current?.triggerJump()}
          onAttack={(wid) => engineRef.current?.triggerAttack(wid)}
          onBlock={(active) => engineRef.current?.setTouchBlock(active)}
          onToggleMode={() => engineRef.current?.togglePlayMode()}
          onUseMedkit={() => engineRef.current?.useMedkit()}
        />
      )}

      {/* Control Sensitivity & Display Settings Modal */}
      {showSettings && (
        <div className="absolute inset-0 z-40 bg-black/68 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#19120d] border border-amber-500/45 rounded-2xl p-6 w-full max-w-md space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-amber-100">Display & Sensitivity</h3>
              <button
                type="button"
                onClick={closeSettings}
                aria-label="Close settings"
                className="h-8 w-8 rounded-lg hover:bg-amber-500/15 text-amber-200 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* High-Precision Sensitivity Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-amber-200 font-medium">Control Sensitivity</span>
                <span className="font-mono text-amber-300 tabular-nums">{sensitivity.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={2.5}
                step={0.05}
                value={sensitivity}
                onChange={(e) => setSensitivity(parseFloat(e.target.value))}
                className="w-full accent-[#d95b16] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-amber-200/55">
                <span>Smooth (0.6×)</span>
                <span>Balanced (1.4×)</span>
                <span>Ultra Fast (2.5×)</span>
              </div>
            </div>

            {/* On-Screen Controls Visibility Toggle */}
            <div className="flex items-center justify-between gap-4 border border-amber-500/20 rounded-xl px-4 py-3 bg-[#120c08]">
              <div>
                <p className="text-sm font-medium text-amber-100">On-Screen Controls</p>
                <p className="text-[11px] text-amber-200/60">
                  Off gives pure full-display with direct touch drag & keyboard
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOverlayControls((v) => !v)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  showOverlayControls
                    ? 'bg-[#d95b16] text-white'
                    : 'bg-stone-800 text-amber-200 border border-amber-500/30'
                }`}
              >
                {showOverlayControls ? 'Shown' : 'Hidden'}
              </button>
            </div>

            {/* Quick Key Reference */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] font-mono text-amber-100/80 border-t border-amber-500/15 pt-4">
              <div className="flex justify-between"><span>Move</span><span>A / D · Drag Left</span></div>
              <div className="flex justify-between"><span>Leap</span><span>W / Swipe Up</span></div>
              <div className="flex justify-between"><span>Combo</span><span>J / K / L · Tap Right</span></div>
              <div className="flex justify-between"><span>Guard</span><span>Shift / R1</span></div>
              <div className="flex justify-between"><span>Stance</span><span>Q / Tab / L1</span></div>
              <div className="flex justify-between"><span>Heal</span><span>H / E / L2</span></div>
            </div>

            <button
              type="button"
              onClick={closeSettings}
              className="w-full py-2.5 rounded-lg bg-[#d95b16] hover:bg-orange-600 text-white font-semibold text-sm cursor-pointer transition-colors"
            >
              Resume Full Display
            </button>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud.phase === 'PAUSED' && !showSettings && (
        <div className="absolute inset-0 z-30 bg-black/68 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#1e1510] border border-amber-500/40 rounded-2xl p-8 w-full max-w-sm text-center space-y-5">
            <div>
              <p className="text-xs font-mono text-amber-400">Stage {level.number}</p>
              <h3 className="font-display text-2xl font-bold text-amber-200 mt-1">Adventure Paused</h3>
            </div>
            <p className="text-xs text-amber-100/75 leading-relaxed">
              Full-display mode active. Drag left half to steer, tap right half to stack combos, use keyboard, or plug in a USB gamepad.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 rounded-lg bg-[#d95b16] hover:bg-orange-600 text-white font-semibold text-sm cursor-pointer"
              >
                Resume Adventure
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="w-full py-2.5 rounded-lg border border-amber-500/35 text-amber-200 hover:bg-amber-500/10 font-medium text-sm cursor-pointer"
              >
                Display & Sensitivity
              </button>
              <button
                type="button"
                onClick={restart}
                className="w-full py-2.5 rounded-lg border border-amber-500/25 text-amber-200/90 hover:bg-amber-500/10 font-medium text-sm cursor-pointer"
              >
                Restart Stage
              </button>
              <button
                type="button"
                onClick={onExitToMap}
                className="w-full py-2 text-xs text-amber-200/70 hover:text-amber-100 cursor-pointer"
              >
                Exit to Campaign Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Defeat Summary Modal */}
      {(hud.phase === 'VICTORY' || hud.phase === 'DEFEAT') && (
        <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#1f1510] border border-amber-500/50 rounded-2xl p-8 w-full max-w-md text-center space-y-6 shadow-2xl">
            <div>
              <p className="text-xs font-mono text-amber-400">
                Stage {level.number} · {hud.phase === 'VICTORY' ? 'Fort Gate Secured' : 'Fall Back & Regroup'}
              </p>
              <h3 className="font-display text-3xl font-extrabold text-amber-100 mt-1">
                {hud.phase === 'VICTORY' ? 'Victory!' : 'Battle Fallen'}
              </h3>
            </div>

            {hud.phase === 'VICTORY' && (
              <div className="flex justify-center gap-3">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`w-9 h-9 ${
                      s <= hud.starsEarned
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-stone-700'
                    }`}
                  />
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm bg-[#140e0a] border border-amber-500/20 rounded-xl p-4">
              <div>
                <p className="text-xs text-amber-200/60">Final Score</p>
                <p className="font-mono text-xl font-bold text-amber-100 tabular-nums">
                  {hud.score.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-amber-200/60">
                  {hud.phase === 'VICTORY' ? 'Mohurs Earned' : 'Defeated'}
                </p>
                <p className="font-mono text-xl font-bold text-amber-400 tabular-nums">
                  {hud.phase === 'VICTORY'
                    ? `+${hud.mohursEarned}`
                    : `${hud.defeated}/${hud.totalEnemies}`}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={restart}
                className="flex-1 py-2.5 px-4 rounded-lg border border-amber-500/40 text-amber-100 hover:bg-amber-500/10 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              {hud.phase === 'VICTORY' && level.number < 260 ? (
                <button
                  type="button"
                  onClick={onNextLevel}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#d95b16] hover:bg-orange-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Next Stage
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExitToMap}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#d95b16] hover:bg-orange-600 text-white text-sm font-semibold cursor-pointer"
                >
                  Campaign Map
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
