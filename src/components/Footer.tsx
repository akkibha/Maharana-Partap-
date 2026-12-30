import type { AppView } from '../lib/types';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onOpenChat: () => void;
}

export function Footer({ onNavigate, onOpenChat }: FooterProps) {
  const go = (view: AppView) => {
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-white border-t border-slate-200 mt-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <p className="font-display text-xl font-extrabold text-slate-900">Rajwat</p>
          <p className="text-sm text-slate-600 max-w-md leading-relaxed">
            Certified pre-owned cars, transparent DSA lead management, secure online booking tokens, and real-time support for buyers and sellers.
          </p>
          <p className="text-xs text-slate-500">
            Founded & owned by Mohit Rajawat · Noida · Delhi · Gurgaon · Faridabad · Ghaziabad
          </p>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Platform</h3>
          <ul className="space-y-2 text-sm text-slate-600">
            <li><button type="button" onClick={() => go('buy')} className="hover:text-slate-900 cursor-pointer">Buy Certified Cars</button></li>
            <li><button type="button" onClick={() => go('sell')} className="hover:text-slate-900 cursor-pointer">Sell Your Car</button></li>
            <li><button type="button" onClick={() => go('lookup')} className="hover:text-slate-900 cursor-pointer">Check Car Number & Value</button></li>
            <li><button type="button" onClick={() => go('about')} className="hover:text-slate-900 cursor-pointer">About & Founder</button></li>
            <li><button type="button" onClick={() => go('dashboard')} className="hover:text-slate-900 cursor-pointer">DSA Dashboard</button></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Support</h3>
          <ul className="space-y-2 text-sm text-slate-600">
            <li><button type="button" onClick={onOpenChat} className="hover:text-slate-900 cursor-pointer">Live Buyer & Seller Chat</button></li>
            <li>Sector 18 Hub, Noida (NCR)</li>
            <li>10:00 AM – 7:00 PM Daily</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 py-4 px-4 sm:px-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Rajwat. All rights reserved.
      </div>
    </footer>
  );
}
