import { ArrowLeft, ExternalLink } from 'lucide-react';
import { CHAPTERS } from '../game/levels';
import {
  HISTORICAL_ALLIES_AND_RIVALS,
  MAHARANA_LIFE_FACTS,
  REAL_LIFE_TIMELINE,
} from '../game/history';
import { ART_ASSETS, SPRITE_ASSETS } from '../game/types';

interface LorePdfViewProps {
  onBack: () => void;
}

export function LorePdfView({ onBack }: LorePdfViewProps) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-amber-500/20">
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
              REAL-LIFE HISTORY &amp; HERITAGE ARCHIVE
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-amber-50">
              Chronicles of Maharana Pratap
            </h1>
          </div>
        </div>

        <a
          href={ART_ASSETS.pdfDeck}
          target="_blank"
          rel="noopener noreferrer"
          className="h-10 px-4 rounded-lg border border-amber-400/40 text-amber-200 hover:bg-amber-500/10 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
        >
          Open Original PDF
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Real-Life Royal Biography Card */}
      <section className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-6 items-center bg-[#1b120e] border border-amber-500/25 rounded-2xl overflow-hidden">
        <div className="h-full bg-gradient-to-b from-[#f4e7cb] to-[#e4cea2] p-4 flex items-center justify-center min-h-[260px]">
          <img
            src={SPRITE_ASSETS.hero.url}
            alt="Maharana Pratap on Chetak"
            referrerPolicy="no-referrer"
            className="max-h-60 object-contain mix-blend-multiply"
          />
        </div>
        <div className="p-6 space-y-4">
          <div>
            <p className="text-xs font-mono text-amber-400">{MAHARANA_LIFE_FACTS.dynasty}</p>
            <h2 className="font-display text-2xl font-bold text-amber-50 mt-0.5">
              {MAHARANA_LIFE_FACTS.fullName}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-amber-300/80 font-mono">BORN</p>
              <p className="text-amber-50 mt-0.5">{MAHARANA_LIFE_FACTS.born}</p>
            </div>
            <div>
              <p className="text-amber-300/80 font-mono">REIGN</p>
              <p className="text-amber-50 mt-0.5">{MAHARANA_LIFE_FACTS.reign}</p>
            </div>
            <div>
              <p className="text-amber-300/80 font-mono">PARENTS</p>
              <p className="text-amber-50 mt-0.5">{MAHARANA_LIFE_FACTS.parents}</p>
            </div>
            <div>
              <p className="text-amber-300/80 font-mono">ROYAL STEED</p>
              <p className="text-amber-50 mt-0.5">{MAHARANA_LIFE_FACTS.horse}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-amber-300/80 font-mono">CAPITALS &amp; LEGACY</p>
              <p className="text-amber-100/85 mt-0.5 leading-relaxed">
                {MAHARANA_LIFE_FACTS.legacy}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Authentic 1540–1597 Timeline */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-amber-50">
          Real-Life Historical Timeline (1540–1597 CE)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {REAL_LIFE_TIMELINE.map((ev) => (
            <div
              key={ev.year}
              className="border-t border-amber-500/25 pt-4 space-y-1.5"
            >
              <p className="text-xs font-mono text-amber-400">
                {ev.year} · {ev.location}
              </p>
              <h3 className="font-display text-base font-bold text-amber-50">{ev.title}</h3>
              <p className="text-xs text-amber-100/75 leading-relaxed">{ev.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Heroes & Allies of Mewar */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-amber-50">
          Legends &amp; Allies of Mewar
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {HISTORICAL_ALLIES_AND_RIVALS.map((fig) => (
            <div
              key={fig.name}
              className="bg-[#1b120e] border border-amber-500/20 rounded-xl p-5 space-y-2"
            >
              <p className="text-[11px] font-mono text-amber-400">{fig.era}</p>
              <h3 className="font-display text-base font-bold text-amber-50">{fig.name}</h3>
              <p className="text-xs font-medium text-amber-200/80">{fig.role}</p>
              <p className="text-xs text-amber-100/70 leading-relaxed">{fig.summary}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 10 Campaign Chapters */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-amber-50">
          10 Historical Campaign Chapters (260 Stages)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CHAPTERS.map((ch) => (
            <div
              key={ch.id}
              className="bg-[#1b120e] border border-amber-500/20 rounded-xl overflow-hidden flex items-stretch"
            >
              <img
                src={ch.backdropUrl}
                alt={ch.location}
                referrerPolicy="no-referrer"
                className="w-24 sm:w-28 object-cover shrink-0"
              />
              <div className="p-3.5 min-w-0">
                <p className="text-[11px] font-mono text-amber-400">
                  CH {ch.id} · {ch.era} · LV {ch.levelStart}–{ch.levelEnd}
                </p>
                <h3 className="font-display text-sm font-bold text-amber-50 truncate">{ch.title}</h3>
                <p className="text-xs text-amber-100/70 line-clamp-2 mt-1">{ch.summary}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Embedded Presentation PDF Deck */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-amber-50">
            Original Concept Presentation
          </h2>
          <p className="text-xs text-amber-200/65">
            Maharana Pratap: A Rajasthani Gaming Legend — by Aklesh &amp; Ashok
          </p>
        </div>
        <div className="w-full h-[540px] rounded-2xl overflow-hidden border border-amber-500/30 bg-[#1a1310]">
          <iframe
            src={ART_ASSETS.pdfDeck}
            title="Maharana Pratap: A Rajasthani Gaming Legend PDF Deck"
            className="w-full h-full border-0"
          />
        </div>
      </section>
    </div>
  );
}
