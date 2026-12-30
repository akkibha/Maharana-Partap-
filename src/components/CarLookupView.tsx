import React, { useEffect, useState } from 'react';
import {
  Search,
  MapPin,
  ShieldCheck,
  TrendingUp,
  CarFront,
  CheckCircle2,
  ArrowRight,
  MessageSquare,
  Info,
  Loader2,
  FileText,
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import { decodeIndianRegNumber, type RtoDecodeResult } from '../lib/rtoData';
import type { CompleteVehicleProfile } from '../lib/vehicleRegistry';
import {
  calcEMI,
  formatINR,
  formatKm,
  formatLakhs,
  type CarListing,
  type Lead,
} from '../lib/types';

export interface SellPrefill {
  regNumber: string;
  vehicleTitle: string;
  year: string;
  fuelType: string;
  transmission: string;
  kmDriven: string;
  city: string;
  askingPrice: string;
}

interface TentativeValuation {
  tentativeLow: number;
  tentativeMid: number;
  tentativeHigh: number;
  dsaBuyOfferLow: number;
  dsaBuyOfferHigh: number;
  retailResaleLow: number;
  retailResaleHigh: number;
  exShowroomApprox: number;
  segment: string;
  demandLevel: 'High' | 'Moderate' | 'Steady';
  marketSummary: string;
  ngTRuleNote: string;
  inspectionChecklist: string[];
}

interface CarLookupViewProps {
  catalogCars: CarListing[];
  initialRegNumber?: string;
  onReserveCar: (car: CarListing) => void;
  onOpenChat: (car?: CarListing) => void;
  onProceedToSell: (prefill: SellPrefill) => void;
}

const SAMPLE_REGS = [
  'UP16DL2997',
  'DL10CJ7263',
  'HR30T8226',
  'MH14EH0286',
  'HR51BM3876',
  'HR82A3916',
];

export function CarLookupView({
  catalogCars,
  initialRegNumber,
  onReserveCar,
  onOpenChat,
  onProceedToSell,
}: CarLookupViewProps) {
  const { user, isAdmin } = useAuth();
  const [regInput, setRegInput] = useState(initialRegNumber || '');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [rtoInfo, setRtoInfo] = useState<RtoDecodeResult | null>(null);
  const [fullProfile, setFullProfile] = useState<CompleteVehicleProfile | null>(null);
  const [liveRcConfigured, setLiveRcConfigured] = useState(false);
  const [matchedCar, setMatchedCar] = useState<CarListing | null>(null);
  const [matchedLead, setMatchedLead] = useState<Lead | null>(null);

  // Editable vehicle specs for valuation refinement
  const [makeModel, setMakeModel] = useState('');
  const [year, setYear] = useState('2021');
  const [fuelType, setFuelType] = useState('Petrol');
  const [transmission, setTransmission] = useState('Automatic');
  const [kmDriven, setKmDriven] = useState('32000');
  const [owners, setOwners] = useState('1');
  const [condition, setCondition] = useState('Good');

  const [valLoading, setValLoading] = useState(false);
  const [valError, setValError] = useState<string | null>(null);
  const [valuation, setValuation] = useState<TentativeValuation | null>(null);

  const requestValuation = async (params: {
    regNumber: string;
    makeModel: string;
    year: number;
    fuelType: string;
    transmission: string;
    kmDriven: number;
    owners: number;
    condition: string;
    city: string;
    state: string;
  }) => {
    setValLoading(true);
    setValError(null);
    try {
      const res = await fetch('/api/vehicles/valuation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = (await res.json()) as { valuation?: TentativeValuation; error?: string };
      if (!res.ok || !data.valuation) {
        throw new Error(data.error || 'Could not calculate tentative valuation.');
      }
      setValuation(data.valuation);
    } catch (err) {
      setValError(err instanceof Error ? err.message : 'Unable to fetch market valuation.');
    } finally {
      setValLoading(false);
    }
  };

  const runLookup = async (rawReg: string) => {
    const cleaned = rawReg.toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
    if (cleaned.length < 4) {
      setLookupError('Please enter a valid Indian registration number (e.g. UP16DL2997).');
      return;
    }

    setLookupLoading(true);
    setLookupError(null);
    setValError(null);
    setValuation(null);
    setFullProfile(null);
    setMatchedCar(null);
    setMatchedLead(null);

    try {
      // 1. Server lookup: Live RC API (if configured) + Rajwat Fleet Registry + RTO decoder
      let decoded: RtoDecodeResult = decodeIndianRegNumber(cleaned);
      let serverProfile: CompleteVehicleProfile | null = null;
      let rcReady = false;
      try {
        const res = await fetch('/api/vehicles/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ regNumber: cleaned }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            rto: RtoDecodeResult;
            profile: CompleteVehicleProfile | null;
            liveRcConfigured: boolean;
          };
          decoded = payload.rto;
          serverProfile = payload.profile;
          rcReady = Boolean(payload.liveRcConfigured);
        }
      } catch {
        // Fallback to local RTO decode
      }
      setRtoInfo(decoded);
      setLiveRcConfigured(rcReady);

      // 2. Match against Rajwat live / preview catalog
      const normalizedTarget = cleaned.replace(/-/g, '');
      const carHit = catalogCars.find(
        (c) => c.regNumber.toUpperCase().replace(/-/g, '') === normalizedTarget,
      ) || null;
      setMatchedCar(carHit);

      // 3. Match against Firestore leads if signed in
      let leadHit: Lead | null = null;
      if (user) {
        try {
          const leadQuery = isAdmin
            ? query(collection(db, 'leads'), where('regNumber', '==', cleaned), limit(1))
            : query(
                collection(db, 'leads'),
                where('userId', '==', user.uid),
                where('regNumber', '==', cleaned),
                limit(1),
              );
          const snap = await getDocs(leadQuery);
          if (!snap.empty) {
            const docSnap = snap.docs[0];
            leadHit = { id: docSnap.id, ...(docSnap.data() as Omit<Lead, 'id'>) };
            setMatchedLead(leadHit);
          }
        } catch {
          // ignore if unavailable
        }
      }

      // 4. Build unified CompleteVehicleProfile if any full record was found
      let resolvedProfile: CompleteVehicleProfile | null = serverProfile;
      if (!resolvedProfile && carHit) {
        resolvedProfile = {
          source: 'rajwat_record',
          sourceLabel: 'Rajwat Certified Vehicle Record',
          regNumber: carHit.regNumber,
          make: carHit.make,
          model: carHit.model,
          variant: carHit.title.replace(`${carHit.year} ${carHit.make} ${carHit.model}`, '').trim() || 'Standard Variant',
          manufacturingYear: carHit.year,
          registrationDate: `${carHit.year} (verified at hub)`,
          fuelType: carHit.fuelType,
          transmission: carHit.transmission,
          bodyType: carHit.bodyType,
          color: carHit.color,
          engineSpec: `${carHit.fuelType} · ${carHit.transmission}`,
          seatingCapacity: 5,
          kmDriven: carHit.kmDriven,
          owners: carHit.owners,
          rcStatus: `Active · ${carHit.checksPassed}/200 checks`,
          insuranceValidTill: 'See hub documents',
          fitnessValidTill: carHit.fuelType === 'Diesel' ? `${carHit.year + 10} (NCR)` : `${carHit.year + 15}`,
          pucValidTill: carHit.fuelType === 'Electric' ? 'Exempt (EV)' : 'Verified at hub',
          hypothecation: 'Cleared / No Loan',
          rtoCode: decoded.rtoCode,
          rtoOffice: decoded.rtoOffice,
          city: carHit.city,
          stateName: decoded.stateName,
          chassisMasked: 'Available on hub RC',
          engineMasked: 'Available on hub RC',
          listedPrice: carHit.price,
        };
      } else if (!resolvedProfile && leadHit) {
        resolvedProfile = {
          source: 'rajwat_record',
          sourceLabel: `Rajwat DSA Lead (${leadHit.gatecode})`,
          regNumber: leadHit.regNumber,
          make: leadHit.vehicleTitle.replace(/^\d{4}\s+/, '').split(' ')[0] || leadHit.vehicleTitle,
          model: leadHit.vehicleTitle.replace(/^\d{4}\s+/, '').split(' ').slice(1).join(' ') || 'Vehicle',
          variant: 'Confirmed at inspection',
          manufacturingYear: leadHit.year,
          registrationDate: `${leadHit.year} (DSA record)`,
          fuelType: leadHit.fuelType || 'Petrol',
          transmission: leadHit.transmission || 'Manual',
          bodyType: 'Passenger Vehicle',
          color: 'Recorded on inspection',
          engineSpec: `${leadHit.fuelType || 'Petrol'} · ${leadHit.transmission || 'Manual'}`,
          seatingCapacity: 5,
          kmDriven: leadHit.kmDriven,
          owners: 1,
          rcStatus: leadHit.status,
          insuranceValidTill: 'Check RC file',
          fitnessValidTill: 'Check RC file',
          pucValidTill: 'Check RC file',
          hypothecation: 'Verify at hub',
          rtoCode: decoded.rtoCode,
          rtoOffice: decoded.rtoOffice,
          city: leadHit.city || decoded.city,
          stateName: decoded.stateName,
          chassisMasked: 'Available on RC copy',
          engineMasked: 'Available on RC copy',
          listedPrice: leadHit.askingPrice || null,
        };
      }

      setFullProfile(resolvedProfile);

      // 5. Auto-fill specs & automatically calculate tentative market value in ONE step!
      if (resolvedProfile) {
        const fullMakeModel = `${resolvedProfile.make} ${resolvedProfile.model}${
          resolvedProfile.variant && !resolvedProfile.variant.toLowerCase().includes('confirmed')
            ? ` ${resolvedProfile.variant}`
            : ''
        }`.trim();
        const resolvedYear = resolvedProfile.manufacturingYear || 2021;
        const resolvedKm = resolvedProfile.kmDriven ?? 32000;
        const resolvedOwners = resolvedProfile.owners ?? 1;

        setMakeModel(fullMakeModel);
        setYear(String(resolvedYear));
        setFuelType(resolvedProfile.fuelType || 'Petrol');
        setTransmission(resolvedProfile.transmission || 'Automatic');
        setKmDriven(String(resolvedKm));
        setOwners(String(resolvedOwners));

        // Automatically trigger valuation so just entering the car number returns details + price!
        void requestValuation({
          regNumber: decoded.normalizedReg,
          makeModel: fullMakeModel,
          year: resolvedYear,
          fuelType: resolvedProfile.fuelType || 'Petrol',
          transmission: resolvedProfile.transmission || 'Automatic',
          kmDriven: resolvedKm,
          owners: resolvedOwners,
          condition: 'Good',
          city: resolvedProfile.city || decoded.city,
          state: resolvedProfile.stateName,
        });
      }
    } finally {
      setLookupLoading(false);
    }
  };

  useEffect(() => {
    if (initialRegNumber && initialRegNumber.trim().length >= 4) {
      setRegInput(initialRegNumber.toUpperCase());
      void runLookup(initialRegNumber);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRegNumber]);

  const handleManualValuation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtoInfo) return;
    if (makeModel.trim().length < 2) {
      setValError('Please enter the car make and model (e.g. Hyundai Creta SX).');
      return;
    }
    await requestValuation({
      regNumber: rtoInfo.normalizedReg,
      makeModel: makeModel.trim(),
      year: Number(year),
      fuelType,
      transmission,
      kmDriven: Number(kmDriven) || 0,
      owners: Number(owners) || 1,
      condition,
      city: fullProfile?.city || matchedCar?.city || rtoInfo.city,
      state: rtoInfo.stateName,
    });
  };

  const handleSellHandoff = () => {
    if (!rtoInfo) return;
    const cityGuess =
      ['Noida', 'New Delhi', 'Gurgaon', 'Faridabad', 'Ghaziabad'].find((c) =>
        (fullProfile?.city || matchedCar?.city || rtoInfo.city)
          .toLowerCase()
          .includes(c.toLowerCase().replace('new ', '')),
      ) || 'Noida';
    onProceedToSell({
      regNumber: rtoInfo.normalizedReg,
      vehicleTitle: makeModel.trim(),
      year,
      fuelType,
      transmission,
      kmDriven,
      city: cityGuess,
      askingPrice: valuation
        ? String(valuation.tentativeMid)
        : matchedCar
          ? String(matchedCar.price)
          : '',
    });
  };

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 lg:py-14 space-y-8">
      {/* Search Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#d9531e] tracking-wide mb-2">
            Vehicle RC Lookup & Tentative Valuation
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
            Car number daalte hi complete details aur tentative value paayein.
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600">
            Enter any Indian registration number to fetch make, model, variant, year, registration details, validity, and automatic current market valuation.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLookup(regInput);
          }}
          className="flex flex-col sm:flex-row gap-3 max-w-2xl"
        >
          <div className="relative flex-1 flex items-center bg-slate-50 border border-slate-300 rounded-lg focus-within:ring-2 focus-within:ring-[#d9531e] focus-within:bg-white overflow-hidden">
            <span className="h-full px-3 py-3 bg-blue-700 text-white text-[10px] font-bold tracking-wider flex items-center justify-center shrink-0 select-none">
              IND
            </span>
            <input
              type="text"
              value={regInput}
              onChange={(e) => setRegInput(e.target.value.toUpperCase())}
              placeholder="UP16DL2997"
              className="w-full px-4 py-3 text-base font-mono font-semibold tracking-wider text-slate-900 bg-transparent focus:outline-none uppercase"
            />
          </div>
          <button
            type="submit"
            disabled={lookupLoading}
            className="px-6 py-3 rounded-lg bg-[#d9531e] hover:bg-[#be4416] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lookupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Get Full Details
          </button>
        </form>

        {lookupError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 max-w-2xl">
            {lookupError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 pt-1">
          <span>Try instant full lookup:</span>
          {SAMPLE_REGS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setRegInput(sample);
                void runLookup(sample);
              }}
              className="font-mono font-medium text-slate-700 hover:text-[#d9531e] underline underline-offset-2 decoration-slate-300 cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      {/* Results Area */}
      {rtoInfo && (
        <div className="space-y-6">
          {/* Complete Vehicle Specification Sheet (when found via Live RC API or Rajwat records) */}
          {fullProfile ? (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
                <div>
                  <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    {fullProfile.sourceLabel}
                  </p>
                  <h2 className="text-2xl font-bold text-slate-900 mt-0.5">
                    {fullProfile.manufacturingYear || ''} {fullProfile.make} {fullProfile.model}{' '}
                    <span className="font-normal text-slate-600">{fullProfile.variant}</span>
                  </h2>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="font-mono text-lg font-bold text-slate-900 tracking-wide">
                    {rtoInfo.formattedReg || fullProfile.regNumber}
                  </p>
                  <p className="text-xs text-slate-500">
                    {fullProfile.city}, {fullProfile.stateName}
                  </p>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {matchedCar && (
                  <div className="lg:col-span-4 space-y-3">
                    <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                      <img
                        src={matchedCar.imageUrl}
                        alt={matchedCar.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onReserveCar(matchedCar)}
                        className="py-2.5 px-3 rounded-lg bg-[#d9531e] hover:bg-[#be4416] text-white text-xs font-semibold cursor-pointer"
                      >
                        Reserve ₹11k Token
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenChat(matchedCar)}
                        className="py-2.5 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Ask Desk
                      </button>
                    </div>
                  </div>
                )}

                <div className={`${matchedCar ? 'lg:col-span-8' : 'lg:col-span-12'} grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-6 gap-y-5 text-sm`}>
                  <div>
                    <p className="text-xs text-slate-500">Make / Brand</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{fullProfile.make}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Model</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{fullProfile.model}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Variant / Trim</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{fullProfile.variant}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Model Year</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">{fullProfile.manufacturingYear || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Registration Date</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{fullProfile.registrationDate}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Fuel & Transmission</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{fullProfile.fuelType} · {fullProfile.transmission}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Body Type & Color</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{fullProfile.bodyType} · {fullProfile.color}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Engine / Battery</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{fullProfile.engineSpec}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Odometer</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {fullProfile.kmDriven !== null ? formatKm(fullProfile.kmDriven) : 'Check physically'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Ownership</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {fullProfile.owners === 1 ? '1st Owner' : fullProfile.owners ? `${fullProfile.owners} Owners` : 'Verify RC'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">RTO Office</p>
                    <p className="font-medium text-slate-800 mt-0.5 text-xs">{fullProfile.rtoOffice}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">RC Status</p>
                    <p className="font-semibold text-emerald-700 mt-0.5">{fullProfile.rcStatus}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Insurance Valid Till</p>
                    <p className="font-medium text-slate-800 mt-0.5">{fullProfile.insuranceValidTill}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Fitness / Age Validity</p>
                    <p className="font-medium text-slate-800 mt-0.5">{fullProfile.fitnessValidTill}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Hypothecation / Loan</p>
                    <p className="font-medium text-slate-800 mt-0.5">{fullProfile.hypothecation}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Chassis / Engine (Masked)</p>
                    <p className="font-mono text-xs text-slate-700 mt-0.5">{fullProfile.chassisMasked}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Unknown plate — show real RTO decoding + honest explanation */
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">Decoded RTO Registration</p>
                  <h2 className="font-mono text-2xl font-bold text-slate-900 mt-0.5">
                    {rtoInfo.formattedReg || rtoInfo.normalizedReg}
                  </h2>
                </div>
                <MapPin className="w-5 h-5 text-[#d9531e] shrink-0 mt-1" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-sm">
                <div>
                  <p className="text-xs text-slate-500">State / UT</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{rtoInfo.stateName}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">RTO Code & City</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{rtoInfo.rtoCode || '—'} · {rtoInfo.city}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">RTO Office</p>
                  <p className="font-medium text-slate-800 mt-0.5 text-xs">{rtoInfo.rtoOffice}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Plate Category</p>
                  <p className="font-medium text-slate-800 mt-0.5">{rtoInfo.estimatedPlateType}</p>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-2.5 text-xs text-amber-900 leading-relaxed">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  {liveRcConfigured
                    ? 'Live RC API did not return a record for this registration number. Enter the make/model below to calculate its tentative value.'
                    : 'Yeh number Rajwat database me abhi save nahi hai. Kisi bhi external gaadi ka live Vahan Make/Model/Variant/Owner auto-fetch karne ke liye Settings > Secrets me RC_API_URL aur RC_API_KEY (Surepass / Gridlines / CarInfo API) add karein. Abhi ke liye neeche quick details daalkar instant tentative value dekh sakte hain.'}
                </span>
              </div>
            </div>
          )}

          {/* Valuation Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              {valLoading && !valuation && (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 flex items-center gap-3 text-sm text-slate-600">
                  <Loader2 className="w-5 h-5 text-[#d9531e] animate-spin shrink-0" />
                  <span>Fetching current tentative market value for {makeModel}...</span>
                </div>
              )}

              {valError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  {valError}
                </div>
              )}

              {valuation && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-slate-200">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Tentative Fair Market Value · {valuation.segment}
                      </p>
                      <p className="font-mono text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1 tabular-nums">
                        {formatLakhs(valuation.tentativeMid)}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 tabular-nums">
                        Estimated range: <strong className="font-mono text-slate-900">{formatLakhs(valuation.tentativeLow)}</strong> – <strong className="font-mono text-slate-900">{formatLakhs(valuation.tentativeHigh)}</strong>
                      </p>
                    </div>
                    <div className="sm:text-right text-xs text-slate-600">
                      <p>Market Demand: <strong className="text-slate-900">{valuation.demandLevel}</strong></p>
                      <p className="mt-0.5 tabular-nums">Approx. EMI: <strong className="font-mono text-slate-900">{formatINR(calcEMI(valuation.tentativeMid))}/mo</strong></p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <p className="text-xs text-slate-500">DSA Instant Buy Range</p>
                      <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                        {formatLakhs(valuation.dsaBuyOfferLow)} – {formatLakhs(valuation.dsaBuyOfferHigh)}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">Direct trade-in procurement</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <p className="text-xs text-slate-500">Certified Retail Resale</p>
                      <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                        {formatLakhs(valuation.retailResaleLow)} – {formatLakhs(valuation.retailResaleHigh)}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">Showroom buyer asking price</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <p className="text-xs text-slate-500">Original Ex-Showroom</p>
                      <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                        {formatLakhs(valuation.exShowroomApprox)}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">Approximate new benchmark</p>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
                    <p>{valuation.marketSummary}</p>
                    <p className="text-xs text-slate-500">{valuation.ngTRuleNote}</p>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-2.5">
                      Inspection Points Before Final Quote
                    </h3>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {valuation.inspectionChecklist.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={handleSellHandoff}
                      className="px-5 py-2.5 rounded-lg bg-[#d9531e] hover:bg-[#be4416] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      Sell This Car & Get Gatecode
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChat(matchedCar || undefined)}
                      className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium cursor-pointer"
                    >
                      Confirm Exact Quote on Live Chat
                    </button>
                  </div>
                </div>
              )}

              {matchedLead && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <CarFront className="w-4 h-4 text-[#d9531e]" />
                      Matched DSA Lead ({matchedLead.gatecode})
                    </p>
                    <span className="text-xs font-semibold text-slate-700">{matchedLead.status}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Customer: {matchedLead.customerName} ({matchedLead.phone}) · Slot: {matchedLead.inspectionDate} {matchedLead.inspectionSlot}
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    Asking: <strong className="font-mono text-slate-900">{matchedLead.askingPrice > 0 ? formatINR(matchedLead.askingPrice) : '—'}</strong> · DSA Offer: <strong className="font-mono text-slate-900">{matchedLead.offerPrice > 0 ? formatINR(matchedLead.offerPrice) : 'Pending'}</strong>
                  </p>
                </div>
              )}
            </div>

            {/* Refine Specs Form */}
            <form onSubmit={(e) => void handleManualValuation(e)} className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {fullProfile ? 'Refine Condition & Value' : 'Enter Car Details for Value'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Adjust km, variant, or condition to recalculate.
                  </p>
                </div>
                <TrendingUp className="w-4 h-4 text-slate-700 shrink-0 mt-1" />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Make, Model & Variant</label>
                <input
                  type="text"
                  required
                  value={makeModel}
                  onChange={(e) => setMakeModel(e.target.value)}
                  placeholder="e.g. Hyundai Creta SX (O) Diesel"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Year</label>
                  <select value={year} onChange={(e) => setYear(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                    {Array.from({ length: 18 }, (_, i) => 2026 - i).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">KM Driven</label>
                  <input type="number" min={0} max={500000} value={kmDriven} onChange={(e) => setKmDriven(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fuel</label>
                  <select value={fuelType} onChange={(e) => setFuelType(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                    <option>Petrol</option>
                    <option>Diesel</option>
                    <option>Electric</option>
                    <option>Hybrid</option>
                    <option>CNG</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Transmission</label>
                  <select value={transmission} onChange={(e) => setTransmission(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                    <option>Automatic</option>
                    <option>Manual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Owners</label>
                  <select value={owners} onChange={(e) => setOwners(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                    <option value="1">1st Owner</option>
                    <option value="2">2nd Owner</option>
                    <option value="3">3rd Owner</option>
                    <option value="4">4+ Owners</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Condition</label>
                  <select value={condition} onChange={(e) => setCondition(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                    <option>Excellent</option>
                    <option>Good</option>
                    <option>Fair</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={valLoading}
                className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {valLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                {valLoading ? 'Calculating...' : 'Recalculate Tentative Value'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
