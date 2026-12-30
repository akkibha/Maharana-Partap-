import React, { useState } from 'react';
import { X, ShieldCheck, MessageSquare, Calendar, CheckCircle2, CarFront } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  calcEMI,
  formatINR,
  formatKm,
  formatLakhs,
  generateGatecode,
  type CarListing,
} from '../lib/types';

interface CarDetailModalProps {
  car: CarListing;
  onClose: () => void;
  onReserve: (car: CarListing, paymentType: 'token' | 'full') => void;
  onOpenChat: (car: CarListing) => void;
}

export function CarDetailModal({ car, onClose, onReserve, onOpenChat }: CarDetailModalProps) {
  const { user, signInWithGoogle } = useAuth();
  const [downPct, setDownPct] = useState(20);
  const [tenureMonths, setTenureMonths] = useState(60);
  const [showTestDrive, setShowTestDrive] = useState(false);
  const [tdName, setTdName] = useState(user?.displayName || '');
  const [tdPhone, setTdPhone] = useState('');
  const [tdDate, setTdDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [tdSlot, setTdSlot] = useState('11:00 AM');
  const [submitting, setSubmitting] = useState(false);
  const [tdConfirmation, setTdConfirmation] = useState<string | null>(null);
  const [tdError, setTdError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const downAmount = Math.round((car.price * downPct) / 100);
  const emi = calcEMI(car.price, downAmount, 9.5, tenureMonths);

  const handleBookTestDrive = async (e: React.FormEvent) => {
    e.preventDefault();
    setTdError(null);
    if (!user) {
      await signInWithGoogle();
      return;
    }
    const cleanPhone = tdPhone.replace(/[^0-9+\s-]/g, '').trim();
    if (tdName.trim().length < 2 || cleanPhone.length < 7) {
      setTdError('Please enter your name and a valid phone number.');
      return;
    }

    setSubmitting(true);
    const gatecode = generateGatecode();
    try {
      await addDoc(collection(db, 'leads'), {
        gatecode,
        userId: user.uid,
        type: 'test_drive',
        carId: car.id,
        regNumber: car.regNumber,
        vehicleTitle: car.title.slice(0, 120),
        year: car.year,
        fuelType: car.fuelType,
        transmission: car.transmission,
        kmDriven: car.kmDriven,
        customerName: tdName.trim().slice(0, 100),
        phone: cleanPhone.slice(0, 20),
        email: (user.email || '').slice(0, 160),
        city: car.city,
        inspectionDate: tdDate,
        inspectionSlot: tdSlot,
        askingPrice: car.price,
        offerPrice: 0,
        status: 'Pending',
        followUpNote: `Test drive request at ${car.hub}`.slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTdConfirmation(gatecode);
      setShowTestDrive(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'leads');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-5xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[100vh] sm:max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 font-mono tabular-nums truncate">
              {car.regNumber} · {car.hub}
            </p>
            <h2 className="text-lg font-bold text-slate-900 truncate">{car.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close car details"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12">
          {/* Left column: Image + Specs + Inspection */}
          <div className="lg:col-span-7 p-6 space-y-6 border-b lg:border-b-0 lg:border-r border-slate-200">
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-100">
              {!imgFailed && car.imageUrl ? (
                <img
                  src={car.imageUrl}
                  alt={car.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500">
                  <CarFront className="w-12 h-12 mb-2 text-slate-400" />
                  <span className="text-sm">{car.title}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 py-4 border-y border-slate-200 text-sm">
              <div>
                <p className="text-xs text-slate-500">Model Year</p>
                <p className="font-semibold text-slate-900 font-mono tabular-nums">{car.year}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Kilometers</p>
                <p className="font-semibold text-slate-900 font-mono tabular-nums">{formatKm(car.kmDriven)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Fuel Type</p>
                <p className="font-semibold text-slate-900">{car.fuelType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Transmission</p>
                <p className="font-semibold text-slate-900">{car.transmission}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Ownership</p>
                <p className="font-semibold text-slate-900">{car.owners === 1 ? 'First Owner' : `${car.owners} Owners`}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Exterior Color</p>
                <p className="font-semibold text-slate-900">{car.color}</p>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Rajwat Inspection Summary ({car.checksPassed} of 200 checks passed)
                </h3>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {car.highlights.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right column: Contiguous Purchase Module */}
          <div className="lg:col-span-5 p-6 bg-slate-50/70 space-y-6">
            <div>
              <p className="text-xs text-slate-500 mb-1">All-inclusive listed price</p>
              <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {formatLakhs(car.price)}
              </p>
              <p className="text-xs text-slate-600 mt-1 tabular-nums">
                Exact figure: {formatINR(car.price)} · RC transfer & 7-day return included
              </p>
            </div>

            {tdConfirmation && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                <p className="font-semibold">Test drive request confirmed</p>
                <p className="mt-1">
                  Gatecode: <span className="font-mono font-semibold">{tdConfirmation}</span>. Our Noida DSA desk will confirm your slot shortly.
                </p>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={car.status === 'Sold'}
                onClick={() => onReserve(car, 'token')}
                className="w-full py-3 px-5 rounded-lg bg-[#d9531e] hover:bg-[#be4416] disabled:bg-slate-300 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                {car.status === 'Sold' ? 'Vehicle Sold' : 'Reserve with ₹11,000 Token'}
              </button>
              <button
                type="button"
                disabled={car.status === 'Sold'}
                onClick={() => onReserve(car, 'full')}
                className="w-full py-2.5 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Pay Full Amount Online
              </button>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowTestDrive((prev) => !prev)}
                  className="py-2.5 px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Book Test Drive
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChat(car)}
                  className="py-2.5 px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat With Desk
                </button>
              </div>
            </div>

            {showTestDrive && (
              <form onSubmit={(e) => void handleBookTestDrive(e)} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <p className="text-sm font-semibold text-slate-900">Schedule a Hub or Home Test Drive</p>
                {tdError && <p className="text-xs text-red-600">{tdError}</p>}
                <input
                  type="text"
                  required
                  placeholder="Your full name"
                  value={tdName}
                  onChange={(e) => setTdName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                />
                <input
                  type="tel"
                  required
                  placeholder="Mobile number (+91)"
                  value={tdPhone}
                  onChange={(e) => setTdPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={tdDate}
                    onChange={(e) => setTdDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                  <select
                    value={tdSlot}
                    onChange={(e) => setTdSlot(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  >
                    <option>10:00 AM</option>
                    <option>11:00 AM</option>
                    <option>1:00 PM</option>
                    <option>3:00 PM</option>
                    <option>5:00 PM</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {user ? (submitting ? 'Booking...' : 'Confirm Test Drive Slot') : 'Sign In & Confirm Slot'}
                </button>
              </form>
            )}

            {/* Interactive EMI Calculator */}
            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Finance Estimate</h3>
                <span className="text-xs text-slate-500 tabular-nums">9.5% p.a. indicative</span>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs text-slate-600 mb-1 tabular-nums">
                    <span>Down payment ({downPct}%)</span>
                    <span className="font-mono font-medium text-slate-900">{formatINR(downAmount)}</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={60}
                    step={5}
                    value={downPct}
                    onChange={(e) => setDownPct(Number(e.target.value))}
                    className="w-full accent-[#d9531e]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-600 mb-1 tabular-nums">
                    <span>Loan tenure</span>
                    <span className="font-mono font-medium text-slate-900">{tenureMonths / 12} years ({tenureMonths} mo)</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[24, 36, 48, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setTenureMonths(m)}
                        className={`py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                          tenureMonths === m
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {m / 12} yr
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex items-baseline justify-between">
                <span className="text-xs text-slate-600">Estimated Monthly EMI</span>
                <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {formatINR(emi)}/mo
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
