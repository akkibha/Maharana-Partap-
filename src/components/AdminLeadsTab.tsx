import React, { useState } from 'react';
import { Download, Plus, Trash2, Search, X } from 'lucide-react';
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
import { INITIAL_DEMO_LEADS } from '../lib/seedData';
import {
  csvEscape,
  formatINR,
  generateGatecode,
  sanitizeRegNumber,
  type Lead,
  type LeadStatus,
} from '../lib/types';

interface AdminLeadsTabProps {
  leads: Lead[];
  onRefresh: () => Promise<void>;
}

const ALL_STATUSES: LeadStatus[] = [
  'Pending',
  'Inspected',
  'Negotiating',
  'Traded',
  'No Response',
  'No Call',
  'Closed',
];

export function AdminLeadsTab({ leads, onRefresh }: AdminLeadsTabProps) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | LeadStatus>('ALL');
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [editOffer, setEditOffer] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editStatus, setEditStatus] = useState<LeadStatus>('Pending');
  const [showAdd, setShowAdd] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Add lead form state
  const [newReg, setNewReg] = useState('');
  const [newVehicle, setNewVehicle] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('Noida');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newSlot, setNewSlot] = useState('1:00 PM');
  const [newAsk, setNewAsk] = useState('');

  const filtered = leads.filter((l) => {
    const matchesStatus = statusFilter === 'ALL' || l.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      l.gatecode.toLowerCase().includes(q) ||
      l.regNumber.toLowerCase().includes(q) ||
      l.customerName.toLowerCase().includes(q) ||
      l.vehicleTitle.toLowerCase().includes(q) ||
      l.phone.toLowerCase().includes(q) ||
      l.city.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const openEdit = (lead: Lead) => {
    setEditingLead(lead);
    setEditOffer(String(lead.offerPrice || ''));
    setEditNote(lead.followUpNote || '');
    setEditStatus(lead.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;
    try {
      await updateDoc(doc(db, 'leads', editingLead.id), {
        status: editStatus,
        offerPrice: Math.max(0, Number(editOffer) || 0),
        followUpNote: editNote.trim().slice(0, 400),
        updatedAt: serverTimestamp(),
      });
      setEditingLead(null);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leads/${editingLead.id}`);
    }
  };

  const handleQuickStatus = async (leadId: string, nextStatus: LeadStatus) => {
    try {
      await updateDoc(doc(db, 'leads', leadId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leads/${leadId}`);
    }
  };

  const handleDelete = async (leadId: string) => {
    try {
      await deleteDoc(doc(db, 'leads', leadId));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `leads/${leadId}`);
    }
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await addDoc(collection(db, 'leads'), {
        gatecode: generateGatecode(),
        userId: user.uid,
        type: 'sell',
        carId: '',
        regNumber: sanitizeRegNumber(newReg),
        vehicleTitle: newVehicle.trim().slice(0, 120),
        year: 2021,
        fuelType: 'Petrol',
        transmission: 'Manual',
        kmDriven: 30000,
        customerName: newName.trim().slice(0, 100),
        phone: newPhone.trim().slice(0, 20),
        email: (user.email || '').slice(0, 160),
        city: newCity,
        inspectionDate: newDate,
        inspectionSlot: newSlot,
        askingPrice: Math.max(0, Number(newAsk) || 0),
        offerPrice: 0,
        status: 'Pending',
        followUpNote: 'Logged via Admin DSA Desk.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setShowAdd(false);
      setNewReg('');
      setNewVehicle('');
      setNewName('');
      setNewPhone('');
      setNewAsk('');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'leads');
    }
  };

  const handleSeedLeads = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      for (const sample of INITIAL_DEMO_LEADS) {
        await addDoc(collection(db, 'leads'), {
          ...sample,
          userId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'leads');
    } finally {
      setSeeding(false);
    }
  };

  const exportCSV = () => {
    const header = [
      'Gatecode',
      'Type',
      'Reg Number',
      'Vehicle',
      'Customer',
      'Phone',
      'City',
      'Inspection Date',
      'Slot',
      'Asking Price',
      'Offer Price',
      'Status',
      'Follow-up Note',
    ].join(',');
    const rows = filtered.map((l) =>
      [
        l.gatecode,
        l.type,
        l.regNumber,
        l.vehicleTitle,
        l.customerName,
        l.phone,
        l.city,
        l.inspectionDate,
        l.inspectionSlot,
        l.askingPrice,
        l.offerPrice,
        l.status,
        l.followUpNote,
      ]
        .map(csvEscape)
        .join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rajwat-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Leads & Gatecodes</h2>
          <p className="text-sm text-slate-600 tabular-nums">
            {filtered.length} of {leads.length} DSA records shown
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {leads.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedLeads()}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
            >
              {seeding ? 'Loading...' : 'Load Sample Leads'}
            </button>
          )}
          <button
            type="button"
            onClick={exportCSV}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search gatecode, reg no., customer, phone, city..."
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | LeadStatus)}
          className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
        >
          <option value="ALL">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* High-density DSA table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Gatecode</th>
                <th className="py-3 px-4 whitespace-nowrap">Reg. No.</th>
                <th className="py-3 px-4 whitespace-nowrap">Vehicle</th>
                <th className="py-3 px-4 whitespace-nowrap">Customer</th>
                <th className="py-3 px-4 whitespace-nowrap">Insp. Date</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Offer</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center text-sm text-slate-500">
                    No matching leads yet. Submit a car from the Sell Car page or add a lead manually.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {lead.gatecode}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-800 whitespace-nowrap tabular-nums">
                      {lead.regNumber}
                    </td>
                    <td className="py-3 px-4 min-w-[160px]">
                      <p className="font-medium text-slate-900 truncate max-w-[200px]">{lead.vehicleTitle}</p>
                      <p className="text-xs text-slate-500">{lead.city} · {lead.type.replace('_', ' ')}</p>
                    </td>
                    <td className="py-3 px-4 min-w-[140px]">
                      <p className="font-medium text-slate-900">{lead.customerName}</p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums">{lead.phone}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-700 tabular-nums">
                      <div>{lead.inspectionDate || '—'}</div>
                      <div className="text-slate-500">{lead.inspectionSlot || ''}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right font-mono text-xs text-slate-900 tabular-nums">
                      {lead.offerPrice > 0 ? formatINR(lead.offerPrice) : '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        value={lead.status}
                        onChange={(e) => void handleQuickStatus(lead.id, e.target.value as LeadStatus)}
                        className="text-xs font-medium border border-slate-200 rounded-md px-2 py-1 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                      >
                        {ALL_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(lead)}
                          className="text-xs font-semibold text-[#d9531e] hover:underline cursor-pointer"
                        >
                          Update
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete lead ${lead.gatecode}`}
                          onClick={() => void handleDelete(lead.id)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit modal */}
      {editingLead && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleSaveEdit(e)} className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Update Lead {editingLead.gatecode}</h3>
              <button type="button" onClick={() => setEditingLead(null)} className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">{editingLead.vehicleTitle} · {editingLead.regNumber} · {editingLead.customerName}</p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as LeadStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">DSA Offer Price (INR)</label>
              <input
                type="number"
                min={0}
                value={editOffer}
                onChange={(e) => setEditOffer(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Follow-up Note</label>
              <textarea
                rows={3}
                maxLength={400}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingLead(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Lead modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleAddLead(e)} className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Log New DSA Lead</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input required placeholder="Reg. Number (e.g. HR30T8226)" value={newReg} onChange={(e) => setNewReg(e.target.value.toUpperCase())} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            <input required placeholder="Vehicle (e.g. 2021 Hyundai Creta)" value={newVehicle} onChange={(e) => setNewVehicle(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <input required placeholder="Customer Name" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <input required placeholder="Mobile Number" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <div className="grid grid-cols-2 gap-2">
              <select value={newCity} onChange={(e) => setNewCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option>Noida</option>
                <option>New Delhi</option>
                <option>Gurgaon</option>
                <option>Faridabad</option>
                <option>Ghaziabad</option>
              </select>
              <input type="number" min={0} placeholder="Asking Price (INR)" value={newAsk} onChange={(e) => setNewAsk(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <select value={newSlot} onChange={(e) => setNewSlot(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option>10:00 AM</option>
                <option>11:00 AM</option>
                <option>1:00 PM</option>
                <option>3:00 PM</option>
                <option>5:00 PM</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer">Create Lead</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
