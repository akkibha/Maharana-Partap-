import React, { useState } from 'react';
import { Plus, Trash2, X, UploadCloud } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CAR_STUDIO_IMAGES, INITIAL_SHOWCASE_CARS } from '../lib/seedData';
import {
  calcEMI,
  formatLakhs,
  sanitizeRegNumber,
  type BodyType,
  type CarListing,
  type CarStatus,
  type FuelType,
  type TransmissionType,
} from '../lib/types';

interface AdminInventoryTabProps {
  cars: CarListing[];
  onRefresh: () => Promise<void>;
}

export function AdminInventoryTab({ cars, onRefresh }: AdminInventoryTabProps) {
  const { user } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [title, setTitle] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2022');
  const [price, setPrice] = useState('1450000');
  const [fuelType, setFuelType] = useState<FuelType>('Petrol');
  const [transmission, setTransmission] = useState<TransmissionType>('Automatic');
  const [bodyType, setBodyType] = useState<BodyType>('SUV');
  const [kmDriven, setKmDriven] = useState('22000');
  const [regNumber, setRegNumber] = useState('');
  const [city, setCity] = useState('Noida');
  const [color, setColor] = useState('Silver');
  const [photoKey, setPhotoKey] = useState('mg');

  const handleSeedCatalog = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      for (const sample of INITIAL_SHOWCASE_CARS) {
        await addDoc(collection(db, 'cars'), {
          ...sample,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cars');
    } finally {
      setSeeding(false);
    }
  };

  const handleAddCar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const numericPrice = Math.max(10000, Number(price) || 1000000);
    try {
      await addDoc(collection(db, 'cars'), {
        title: title.trim().slice(0, 120),
        make: make.trim().slice(0, 40),
        model: model.trim().slice(0, 60),
        year: Math.min(2030, Math.max(2000, parseInt(year, 10) || 2022)),
        price: numericPrice,
        emiMonthly: calcEMI(numericPrice),
        fuelType,
        transmission,
        bodyType,
        kmDriven: Math.max(0, Math.min(1000000, parseInt(kmDriven, 10) || 0)),
        owners: 1,
        regNumber: sanitizeRegNumber(regNumber),
        city: city.slice(0, 40),
        hub: `Rajwat Hub — ${city}`.slice(0, 80),
        color: color.slice(0, 30),
        imageUrl: CAR_STUDIO_IMAGES[photoKey] || CAR_STUDIO_IMAGES.mg,
        status: 'Available',
        featured: false,
        checksPassed: 196,
        highlights: ['200-point verified', 'Clean RC transfer', 'Single owner log', 'Zero major damage'],
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setShowAdd(false);
      setTitle('');
      setMake('');
      setModel('');
      setRegNumber('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cars');
    }
  };

  const handleStatusChange = async (carId: string, nextStatus: CarStatus) => {
    try {
      await updateDoc(doc(db, 'cars', carId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cars/${carId}`);
    }
  };

  const handleDelete = async (carId: string) => {
    try {
      await deleteDoc(doc(db, 'cars', carId));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cars/${carId}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Car Inventory</h2>
          <p className="text-sm text-slate-600 tabular-nums">
            {cars.length} live marketplace listings
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {cars.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedCatalog()}
              className="px-3.5 py-2 rounded-lg bg-[#d9531e] hover:bg-[#be4416] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              {seeding ? 'Publishing...' : 'Publish 6 Starter Cars'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Vehicle
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4 whitespace-nowrap">Reg. No.</th>
                <th className="py-3 px-4 whitespace-nowrap">Specs</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Price</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cars.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center text-sm text-slate-500">
                    No vehicles published in Firestore yet. Click &ldquo;Publish 6 Starter Cars&rdquo; to populate the marketplace with studio listings.
                  </td>
                </tr>
              ) : (
                cars.map((car) => (
                  <tr key={car.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 flex items-center gap-3 min-w-[220px]">
                      <img
                        src={car.imageUrl}
                        alt={car.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-10 rounded-md object-cover bg-slate-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{car.title}</p>
                        <p className="text-xs text-slate-500">{car.city}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">{car.regNumber}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {car.bodyType} · {car.fuelType} · {car.transmission}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {formatLakhs(car.price)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        value={car.status}
                        onChange={(e) => void handleStatusChange(car.id, e.target.value as CarStatus)}
                        className="text-xs font-medium border border-slate-200 rounded-md px-2 py-1 bg-white"
                      >
                        <option value="Available">Available</option>
                        <option value="Reserved">Reserved</option>
                        <option value="Sold">Sold</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        aria-label={`Delete ${car.title}`}
                        onClick={() => void handleDelete(car.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={(e) => void handleAddCar(e)} className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-xl p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Add Certified Vehicle</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input required placeholder="Listing Title (e.g. 2022 MG Astor Sharp)" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <div className="grid grid-cols-2 gap-2.5">
              <input required placeholder="Make (e.g. MG)" value={make} onChange={(e) => setMake(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input required placeholder="Model (e.g. Astor)" value={model} onChange={(e) => setModel(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input required placeholder="Reg. No. (UP16DL2997)" value={regNumber} onChange={(e) => setRegNumber(e.target.value.toUpperCase())} className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              <input required type="number" min={10000} placeholder="Price (INR)" value={price} onChange={(e) => setPrice(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              <input required type="number" min={2000} max={2030} placeholder="Year" value={year} onChange={(e) => setYear(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              <input required type="number" min={0} placeholder="KM Driven" value={kmDriven} onChange={(e) => setKmDriven(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              <select value={bodyType} onChange={(e) => setBodyType(e.target.value as BodyType)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option>SUV</option>
                <option>Sedan</option>
                <option>Hatchback</option>
              </select>
              <select value={fuelType} onChange={(e) => setFuelType(e.target.value as FuelType)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option>Petrol</option>
                <option>Diesel</option>
                <option>Electric</option>
                <option>Hybrid</option>
                <option>CNG</option>
              </select>
              <select value={transmission} onChange={(e) => setTransmission(e.target.value as TransmissionType)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option>Automatic</option>
                <option>Manual</option>
              </select>
              <input required placeholder="City (Noida)" value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input required placeholder="Color" value={color} onChange={(e) => setColor(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <select value={photoKey} onChange={(e) => setPhotoKey(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option value="mg">Silver Compact SUV Studio</option>
                <option value="bmw">Midnight Blue Sedan Studio</option>
                <option value="mazda">Red Hatchback Studio</option>
                <option value="mercedes">Slate Teal EV SUV Studio</option>
                <option value="toyota">Graphite Full-Size SUV Studio</option>
                <option value="volvo">Pearl White Showroom SUV</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer">Publish Listing</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
