import { useState } from 'react';
import { CarFront } from 'lucide-react';
import { formatKm, formatLakhs, type CarListing } from '../lib/types';

interface CarCardProps {
  car: CarListing;
  onSelect: (car: CarListing) => void;
}

export function CarCard({ car, onSelect }: CarCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article
      onClick={() => onSelect(car)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(car);
        }
      }}
      className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9531e]"
    >
      <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
        {!imgFailed && car.imageUrl ? (
          <img
            src={car.imageUrl}
            alt={car.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-4 text-center">
            <CarFront className="w-10 h-10 mb-2 text-slate-400" />
            <span className="text-sm font-medium text-slate-600">{car.make} {car.model}</span>
          </div>
        )}
      </div>

      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <span className="text-xs font-medium text-slate-500 tracking-wide">
            {car.bodyType} · {car.city}
          </span>
          {car.status !== 'Available' && (
            <span className={`text-xs font-semibold ${car.status === 'Reserved' ? 'text-amber-700' : 'text-slate-500'}`}>
              {car.status}
            </span>
          )}
        </div>

        <h3 className="text-base font-semibold text-slate-900 leading-snug line-clamp-1 group-hover:text-[#d9531e] transition-colors">
          {car.title}
        </h3>

        <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
          {formatKm(car.kmDriven)}
          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
          {car.fuelType}
          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
          {car.transmission}
          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
          {car.owners === 1 ? '1st Owner' : `${car.owners} Owners`}
        </p>

        <div className="mt-auto pt-4 border-t border-slate-100 flex items-baseline justify-between gap-2">
          <div>
            <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              {formatLakhs(car.price)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              EMI from ₹{car.emiMonthly.toLocaleString('en-IN')}/mo
            </p>
          </div>
          <span className="text-xs font-medium text-slate-600 font-mono tabular-nums">
            {car.regNumber}
          </span>
        </div>
      </div>
    </article>
  );
}
