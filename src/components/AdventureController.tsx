import { useRef, useState, type PointerEvent } from 'react';
import { Footprints, HeartPulse, Shield, Swords } from 'lucide-react';
import type { PlayMode } from '../game/engine';
import type { WeaponId } from '../game/types';

interface AdventureControllerProps {
  playMode: PlayMode;
  activeWeapon: WeaponId;
  blocking: boolean;
  medkits: number;
  hp: number;
  maxHp: number;
  cooldowns: Record<WeaponId, number>;
  sensitivity: number;
  onMove: (dir: number) => void;
  onJump: () => void;
  onAttack: (weapon: WeaponId) => void;
  onBlock: (active: boolean) => void;
  onToggleMode: () => void;
  onUseMedkit: () => void;
}

const MAX_STICK_OFFSET = 26;

export function AdventureController({
  playMode,
  activeWeapon,
  blocking,
  medkits,
  hp,
  maxHp,
  cooldowns,
  sensitivity,
  onMove,
  onJump,
  onAttack,
  onBlock,
  onToggleMode,
  onUseMedkit,
}: AdventureControllerProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (clientX - cx) * (0.85 + sensitivity * 0.25);
    const dy = (clientY - cy) * 0.5;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(MAX_STICK_OFFSET, dist);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const ny = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setStickOffset({ x: nx, y: ny });
    const axisX = nx / MAX_STICK_OFFSET;
    onMove(Math.abs(axisX) < 0.08 ? 0 : axisX);
  };

  const handleStickDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
    setStickOffset({ x: 0, y: 0 });
    onMove(0);
  };

  const isGallop = playMode === 'running';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 sm:px-7 pb-4 sm:pb-6 flex items-end justify-between gap-4">
      {/* Floating Left Corner: Quick Stance / Heal + High-Sensitivity Analog Stick */}
      <div className="pointer-events-auto flex flex-col items-start gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMode}
            className={`h-9 px-3 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer whitespace-nowrap ${
              isGallop
                ? 'bg-emerald-950/55 border-emerald-400/50 text-emerald-100 hover:bg-emerald-900/70'
                : 'bg-[#7c2d12]/60 border-amber-400/55 text-amber-50 hover:bg-[#9a3412]/75'
            }`}
          >
            {isGallop ? <Footprints className="w-3.5 h-3.5" /> : <Swords className="w-3.5 h-3.5" />}
            <span>{isGallop ? 'Gallop' : 'Duel'}</span>
          </button>

          <button
            type="button"
            onClick={onUseMedkit}
            disabled={medkits <= 0 || hp >= maxHp}
            className="h-9 px-3 rounded-full border border-emerald-400/40 bg-black/40 hover:bg-emerald-950/65 disabled:opacity-35 text-emerald-200 text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span className="tabular-nums">{medkits}</span>
          </button>
        </div>

        {/* Translucent Precision Analog Stick */}
        <div
          ref={padRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          role="application"
          aria-label="Floating analog stick"
          className="relative w-[96px] h-[96px] rounded-full bg-black/30 border border-amber-300/35 backdrop-blur-xs touch-none cursor-grab active:cursor-grabbing flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          <div className="absolute inset-2.5 rounded-full border border-amber-200/15 pointer-events-none" />
          <div
            style={{ transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)` }}
            className="w-11 h-11 rounded-full bg-amber-100/20 border border-amber-200/70 backdrop-blur-xs shadow-[0_4px_12px_rgba(0,0,0,0.45)] transition-transform duration-50 ease-out pointer-events-none"
          />
        </div>
      </div>

      {/* Floating Right Corner: Stacked Translucent Combat & Leap Buttons */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        <button
          type="button"
          onPointerDown={() => onBlock(true)}
          onPointerUp={() => onBlock(false)}
          onPointerLeave={() => onBlock(false)}
          aria-label="Guard"
          className={`h-11 px-3.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 backdrop-blur-xs transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
            blocking
              ? 'bg-amber-400/85 border-amber-100 text-stone-950'
              : 'bg-black/35 border-amber-300/35 text-amber-100 hover:bg-black/55'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>Guard</span>
        </button>

        <div className="grid grid-cols-3 grid-rows-3 gap-1.5 w-[150px] h-[116px] place-items-center">
          <div />
          <button
            type="button"
            onClick={() => onAttack('bhala')}
            aria-label="Bhala spear"
            className={`w-12 h-12 rounded-full border backdrop-blur-xs flex flex-col items-center justify-center leading-none transition-transform active:scale-90 cursor-pointer ${
              activeWeapon === 'bhala'
                ? 'bg-[#d95b16]/75 border-amber-100 text-white'
                : 'bg-black/35 border-orange-300/45 text-orange-100 hover:bg-black/55'
            } ${cooldowns.bhala > 0.05 ? 'opacity-55' : ''}`}
          >
            <span className="text-[10px]">Bhala</span>
          </button>
          <div />

          <button
            type="button"
            onClick={() => onAttack('talwar')}
            aria-label="Talwar slash"
            className={`w-12 h-12 rounded-full border backdrop-blur-xs flex flex-col items-center justify-center leading-none transition-transform active:scale-90 cursor-pointer ${
              activeWeapon === 'talwar'
                ? 'bg-[#b45309]/80 border-amber-100 text-white'
                : 'bg-black/35 border-amber-300/45 text-amber-100 hover:bg-black/55'
            } ${cooldowns.talwar > 0.05 ? 'opacity-60' : ''}`}
          >
            <span className="text-[10px]">Talwar</span>
          </button>
          <div />
          <button
            type="button"
            onClick={() => onAttack('katar')}
            aria-label="Katar dash"
            className={`w-12 h-12 rounded-full border backdrop-blur-xs flex flex-col items-center justify-center leading-none transition-transform active:scale-90 cursor-pointer ${
              activeWeapon === 'katar'
                ? 'bg-[#9f1239]/80 border-rose-100 text-white'
                : 'bg-black/35 border-rose-300/45 text-rose-100 hover:bg-black/55'
            } ${cooldowns.katar > 0.05 ? 'opacity-55' : ''}`}
          >
            <span className="text-[10px]">Katar</span>
          </button>

          <div />
          <button
            type="button"
            onClick={onJump}
            aria-label="Leap"
            className="w-12 h-12 rounded-full border border-emerald-300/45 bg-black/35 hover:bg-emerald-950/55 text-emerald-100 backdrop-blur-xs flex items-center justify-center text-[10px] font-medium transition-transform active:scale-90 cursor-pointer"
          >
            Leap
          </button>
          <div />
        </div>
      </div>
    </div>
  );
}
