import { useState } from 'react';
import { MapPin, PhoneCall, MessageSquare } from 'lucide-react';
import { FOUNDER_PORTRAIT, OPS_DESK_PHOTO, OPS_SCREEN_PHOTO } from '../lib/seedData';

interface AboutFounderViewProps {
  onOpenChat: () => void;
  onSellClick: () => void;
}

export function AboutFounderView({ onOpenChat, onSellClick }: AboutFounderViewProps) {
  const [portraitErr, setPortraitErr] = useState(false);
  const [deskErr, setDeskErr] = useState(false);
  const [screenErr, setScreenErr] = useState(false);

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-16">
      {/* Founder Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-5">
          <div className="aspect-[4/5] w-full rounded-2xl overflow-hidden bg-slate-200 border border-slate-200">
            {!portraitErr ? (
              <img
                src={FOUNDER_PORTRAIT}
                alt="Mohit Rajawat — Founder and Owner of Rajwat"
                referrerPolicy="no-referrer"
                onError={() => setPortraitErr(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-600 font-display text-2xl font-bold">
                MR
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#d9531e] tracking-wide mb-2">Leadership</p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
              Mohit Rajawat
            </h1>
            <p className="text-base text-slate-600 mt-1">Founder & Owner, Rajwat</p>
          </div>

          <p className="text-base text-slate-700 leading-relaxed max-w-[65ch]">
            Built from hands-on daily operations inside the Delhi NCR pre-owned car market, Rajwat connects buyers, sellers, and inspection hubs on a single transparent platform. Every vehicle lead receives a dedicated gatecode, timely phone follow-ups, honest valuation, and secure payment documentation.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
            <div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">200</p>
              <p className="text-xs text-slate-600 mt-1">Point vehicle inspection checklist</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">5 Hubs</p>
              <p className="text-xs text-slate-600 mt-1">Noida, Delhi, Gurgaon, Faridabad & Ghaziabad</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">Direct</p>
              <p className="text-xs text-slate-600 mt-1">Live chat with our buyer & seller desk</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onSellClick}
              className="px-5 py-2.5 rounded-lg bg-[#d9531e] hover:bg-[#be4416] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Sell Your Car
            </button>
            <button
              type="button"
              onClick={onOpenChat}
              className="px-5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              Message Support Desk
            </button>
          </div>
        </div>
      </div>

      {/* Real Operations Gallery */}
      <div className="space-y-6 pt-8 border-t border-slate-200">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Inside the Rajwat DSA Operations Desk</h2>
          <p className="text-sm text-slate-600 mt-1">
            Real gatecode tracking, inspection slot scheduling, and live lead coordination across Delhi NCR.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
              {!deskErr ? (
                <img
                  src={OPS_DESK_PHOTO}
                  alt="Rajwat team coordinating vehicle leads at the operations desk"
                  referrerPolicy="no-referrer"
                  onError={() => setDeskErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sm text-slate-500">
                  Noida DSA Desk
                </div>
              )}
            </div>
            <figcaption className="p-4 text-sm text-slate-700 flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Dedicated buyer & seller follow-up desk handling live valuation calls.</span>
            </figcaption>
          </figure>

          <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
              {!screenErr ? (
                <img
                  src={OPS_SCREEN_PHOTO}
                  alt="Live inspection slot schedule and Noida gatecode sheet"
                  referrerPolicy="no-referrer"
                  onError={() => setScreenErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sm text-slate-500">
                  Gatecode Operations Board
                </div>
              )}
            </div>
            <figcaption className="p-4 text-sm text-slate-700 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Daily inspection dates, registration numbers, and gatecode tracking digitized in Rajwat Admin Desk.</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
