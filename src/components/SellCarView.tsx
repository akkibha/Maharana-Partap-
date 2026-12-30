import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { decodeIndianRegNumber } from '../lib/rtoData';
import { formatINR, generateGatecode, sanitizeRegNumber } from '../lib/types';
import type { SellPrefill } from './CarLookupView';

export function SellCarView({
  onGoToDashboard,
  initialPrefill,
}: {
  onGoToDashboard: () => void;
  initialPrefill?: SellPrefill | null;
}) {
  const { user, signInWithGoogle } = useAuth();
  const [regNumber, setRegNumber] = useState(initialPrefill?.regNumber || '');
  const [makeModel, setMakeModel] = useState(initialPrefill?.vehicleTitle || '');
  const [year, setYear] = useState(initialPrefill?.year || '2021');
  const [fuelType, setFuelType] = useState(initialPrefill?.fuelType || 'Petrol');
  const [transmission, setTransmission] = useState(initialPrefill?.transmission || 'Automatic');
  const [kmDriven, setKmDriven] = useState(initialPrefill?.kmDriven || '');
  const [askingPrice, setAskingPrice] = useState(initialPrefill?.askingPrice || '');
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(initialPrefill?.city || 'Noida');
  const [rtoHint, setRtoHint] = useState<string | null>(null);
  const [inspectionDate, setInspectionDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [inspectionSlot, setInspectionSlot] = useState('1:00 PM');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLead, setCreatedLead] = useState<{ gatecode: string; vehicle: string; reg: string; date: string; slot: string } | null>(null);

  useEffect(() => {
    if (!initialPrefill) return;
    setRegNumber(initialPrefill.regNumber);
    setMakeModel(initialPrefill.vehicleTitle);
    setYear(initialPrefill.year);
    setFuelType(initialPrefill.fuelType);
    setTransmission(initialPrefill.transmission);
    setKmDriven(initialPrefill.kmDriven);
    setCity(initialPrefill.city);
    setAskingPrice(initialPrefill.askingPrice);
  }, [initialPrefill]);

  const handleRegChange = (val: string) => {
    const upper = val.toUpperCase();
    setRegNumber(upper);
    if (upper.replace(/[^A-Z0-9]/g, '').length >= 4) {
      const decoded = decodeIndianRegNumber(upper);
      if (decoded.valid) {
        setRtoHint(`${decoded.rtoCode} · ${decoded.city}, ${decoded.stateName}`);
        const cityMatch = ['Noida', 'New Delhi', 'Gurgaon', 'Faridabad', 'Ghaziabad'].find((c) =>
          decoded.city.toLowerCase().includes(c.toLowerCase().replace('new ', '')),
        );
        if (cityMatch) setCity(cityMatch);
      } else {
        setRtoHint(null);
      }
    } else {
      setRtoHint(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      await signInWithGoogle();
      return;
    }

    const cleanReg = sanitizeRegNumber(regNumber);
    const cleanPhone = phone.replace(/[^0-9+\s-]/g, '').trim();
    const parsedYear = Math.min(2030, Math.max(2000, parseInt(year, 10) || 2021));
    const parsedKm = Math.max(0, Math.min(1000000, parseInt(kmDriven, 10) || 0));
    const parsedAsk = Math.max(0, Math.min(500000000, Number(askingPrice) || 0));

    if (cleanReg.length < 4 || makeModel.trim().length < 2 || customerName.trim().length < 2 || cleanPhone.length < 7) {
      setError('Please complete registration number, vehicle name, owner name, and mobile number.');
      return;
    }

    setSubmitting(true);
    const gatecode = generateGatecode();
    try {
      await addDoc(collection(db, 'leads'), {
        gatecode,
        userId: user.uid,
        type: 'sell',
        carId: '',
        regNumber: cleanReg,
        vehicleTitle: `${parsedYear} ${makeModel.trim()}`.slice(0, 120),
        year: parsedYear,
        fuelType: fuelType.slice(0, 20),
        transmission: transmission.slice(0, 20),
        kmDriven: parsedKm,
        customerName: customerName.trim().slice(0, 100),
        phone: cleanPhone.slice(0, 20),
        email: (user.email || '').slice(0, 160),
        city: city.slice(0, 50),
        inspectionDate,
        inspectionSlot,
        askingPrice: parsedAsk,
        offerPrice: 0,
        status: 'Pending',
        followUpNote: note.trim().slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setCreatedLead({
        gatecode,
        vehicle: `${parsedYear} ${makeModel.trim()}`,
        reg: cleanReg,
        date: inspectionDate,
        slot: inspectionSlot,
      });
      setRegNumber('');
      setMakeModel('');
      setKmDriven('');
      setAskingPrice('');
      setNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'leads');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#d9531e] tracking-wide mb-2">Sell your car with Rajwat</p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
              Get a verified inspection and instant DSA quote.
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              Submit your registration number and preferred slot. Our Noida, Delhi, and Gurgaon inspection desk assigns a Gatecode, completes the 200-point check, and handles RC transfer end to end.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            <div className="py-4 flex items-start gap-3">
              <ClipboardCheck className="w-5 h-5 text-slate-900 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">01. Instant Gatecode Assignment</h2>
                <p className="text-sm text-slate-600 mt-0.5">Every seller lead is logged directly with our DSA desk for live status tracking.</p>
              </div>
            </div>
            <div className="py-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-slate-900 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">02. Doorstep or Hub Inspection</h2>
                <p className="text-sm text-slate-600 mt-0.5">Choose a convenient date and time slot between 10:00 AM and 6:00 PM.</p>
              </div>
            </div>
            <div className="py-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-slate-900 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">03. Direct Bank Payout & RC Transfer</h2>
                <p className="text-sm text-slate-600 mt-0.5">Transparent offer price published directly in your account dashboard with zero hidden deductions.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          {createdLead ? (
            <div className="space-y-5 py-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Inspection Lead Logged</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Our desk has received your request for <span className="font-semibold text-slate-900">{createdLead.vehicle}</span>.
                  </p>
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Gatecode</p>
                  <p className="font-mono text-lg font-bold text-slate-900">{createdLead.gatecode}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Registration No.</p>
                  <p className="font-mono text-lg font-bold text-slate-900">{createdLead.reg}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Inspection Date</p>
                  <p className="font-semibold text-slate-900">{createdLead.date}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Preferred Slot</p>
                  <p className="font-semibold text-slate-900">{createdLead.slot}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onGoToDashboard}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Track in Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => setCreatedLead(null)}
                  className="px-5 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Submit Another Car
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-900">Vehicle & Inspection Details</h2>
                {askingPrice && Number(askingPrice) > 0 && (
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    Ask: {formatINR(Number(askingPrice))}
                  </span>
                )}
              </div>

              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">{error}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Registration Number</label>
                  <input
                    type="text"
                    required
                    value={regNumber}
                    onChange={(e) => handleRegChange(e.target.value)}
                    placeholder="HR30T8226"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                  {rtoHint && (
                    <p className="text-[11px] text-emerald-700 mt-1">{rtoHint}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Make & Model</label>
                  <input
                    type="text"
                    required
                    value={makeModel}
                    onChange={(e) => setMakeModel(e.target.value)}
                    placeholder="e.g. Hyundai Creta SX"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Manufacturing Year</label>
                  <select
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  >
                    {Array.from({ length: 18 }, (_, i) => 2026 - i).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fuel Type</label>
                  <select
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  >
                    <option>Petrol</option>
                    <option>Diesel</option>
                    <option>Electric</option>
                    <option>Hybrid</option>
                    <option>CNG</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Transmission</label>
                  <select
                    value={transmission}
                    onChange={(e) => setTransmission(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  >
                    <option>Automatic</option>
                    <option>Manual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kilometers Driven</label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    required
                    value={kmDriven}
                    onChange={(e) => setKmDriven(e.target.value)}
                    placeholder="35000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Owner Name</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name as on RC"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98110 00000"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City / Hub</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  >
                    <option>Noida</option>
                    <option>New Delhi</option>
                    <option>Gurgaon</option>
                    <option>Faridabad</option>
                    <option>Ghaziabad</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Expected Price (INR)</label>
                  <input
                    type="number"
                    min={0}
                    value={askingPrice}
                    onChange={(e) => setAskingPrice(e.target.value)}
                    placeholder="950000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Inspection Date</label>
                  <input
                    type="date"
                    required
                    value={inspectionDate}
                    onChange={(e) => setInspectionDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Time Slot</label>
                  <select
                    value={inspectionSlot}
                    onChange={(e) => setInspectionSlot(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  >
                    <option>10:00 AM</option>
                    <option>11:00 AM</option>
                    <option>1:00 PM</option>
                    <option>3:00 PM</option>
                    <option>5:00 PM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Additional Notes (Optional)</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Service record availability, spare key, insurance validity, etc."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-lg bg-[#d9531e] hover:bg-[#be4416] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {user
                  ? submitting
                    ? 'Submitting Lead...'
                    : 'Schedule Inspection & Get Gatecode'
                  : 'Sign In with Google & Submit Car'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
