import { ArrowLeft, Shield, Swords, Zap, Sparkles, Heart } from 'lucide-react';
import { getUpgradeCost } from '../game/storage';
import type { UpgradeLevels } from '../game/types';

interface ArmoryViewProps {
  totalMohurs: number;
  upgrades: UpgradeLevels;
  onUpgrade: (key: keyof UpgradeLevels) => void;
  onBack: () => void;
}

const ARMORY_ITEMS: Array<{
  key: keyof UpgradeLevels;
  name: string;
  subtitle: string;
  effectText: (level: number) => string;
  icon: typeof Swords;
}> = [
  {
    key: 'talwar',
    name: 'Talwar Edge',
    subtitle: 'Curved Mewar royal sabre',
    effectText: (lvl) => `Cleaving damage +${(lvl - 1) * 14}%`,
    icon: Swords,
  },
  {
    key: 'bhala',
    name: 'Bhala Solar Spear',
    subtitle: 'Long-range flaming javelin',
    effectText: (lvl) => `Throw damage +${(lvl - 1) * 16}%`,
    icon: Zap,
  },
  {
    key: 'katar',
    name: 'Katar Push-Dagger',
    subtitle: 'Guard-breaking flurry dash',
    effectText: (lvl) => `Crit & dash strike +${(lvl - 1) * 15}%`,
    icon: Sparkles,
  },
  {
    key: 'dhal',
    name: 'Dhal Royal Shield',
    subtitle: 'Forged iron deflection shield',
    effectText: (lvl) => `Block & parry mitigation +${(lvl - 1) * 8}%`,
    icon: Shield,
  },
  {
    key: 'chetak',
    name: 'Chetak Vitality',
    subtitle: 'Armored Marwari warhorse barding',
    effectText: (lvl) => `Max HP +${(lvl - 1) * 28} · Speed +${(lvl - 1) * 4}%`,
    icon: Heart,
  },
];

export function ArmoryView({ totalMohurs, upgrades, onUpgrade, onBack }: ArmoryViewProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-amber-500/20 mb-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to home"
            className="h-10 w-10 rounded-lg border border-amber-500/30 text-amber-200 hover:bg-amber-500/10 inline-flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-xs font-mono tracking-widest text-amber-400">
              ROYAL FORGE OF KUMBHALGARH
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-amber-50">
              Rajputana Armory
            </h1>
          </div>
        </div>

        <div className="text-right">
          <p className="text-[11px] font-mono text-amber-200/65">ROYAL TREASURY</p>
          <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {totalMohurs.toLocaleString()} Mohurs
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ARMORY_ITEMS.map((item) => {
          const Icon = item.icon;
          const level = upgrades[item.key];
          const isMax = level >= 10;
          const cost = getUpgradeCost(level);
          const canAfford = totalMohurs >= cost;

          return (
            <div
              key={item.key}
              className="bg-[#1b120e] border border-amber-500/25 rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/12 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-amber-50">{item.name}</h2>
                    <p className="text-xs text-amber-200/70 mt-0.5">{item.subtitle}</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-amber-300 whitespace-nowrap tabular-nums">
                  LV {level}/10
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-amber-100/80">
                  <span>{item.effectText(level)}</span>
                  {!isMax && <span className="text-amber-400">Next: LV {level + 1}</span>}
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {Array.from({ length: 10 }, (_, i) => (
                    <div
                      key={i}
                      className={`h-1.5 rounded-full ${
                        i < level ? 'bg-gradient-to-r from-[#d95b16] to-amber-400' : 'bg-stone-800'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={isMax || !canAfford}
                onClick={() => onUpgrade(item.key)}
                className="w-full h-11 rounded-lg bg-[#d95b16] hover:bg-orange-600 disabled:bg-stone-800 disabled:text-stone-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed font-mono"
              >
                {isMax ? 'MAX MASTERWORK' : `Forge Upgrade · ${cost} Mohurs`}
              </button>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-amber-200/60 mt-6 text-center">
        Earn Gold Mohurs by clearing campaign stages across Mewar or winning matches in Royal Chaupar.
      </p>
    </div>
  );
}
