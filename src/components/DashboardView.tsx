import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CarFront,
  ClipboardList,
  CreditCard,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatINR,
  formatLakhs,
  safeTimestampLabel,
  type CarListing,
  type Lead,
  type TransactionRecord,
  type TransactionStatus,
} from '../lib/types';
import { AdminLeadsTab } from './AdminLeadsTab';
import { AdminInventoryTab } from './AdminInventoryTab';
import { AdminInboxTab } from './AdminInboxTab';

interface DashboardViewProps {
  cars: CarListing[];
  onRefreshCars: () => Promise<void>;
  onOpenChat: () => void;
  onNavigateSell: () => void;
}

type AdminTab = 'overview' | 'leads' | 'inventory' | 'transactions' | 'inbox';

export function DashboardView({
  cars,
  onRefreshCars,
  onOpenChat,
  onNavigateSell,
}: DashboardViewProps) {
  const { user, isAdmin, authReady, signInWithGoogle } = useAuth();
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const leadsQuery = isAdmin
        ? query(collection(db, 'leads'), orderBy('createdAt', 'desc'), limit(100))
        : query(
            collection(db, 'leads'),
            where('userId', '==', user.uid),
            orderBy('createdAt', 'desc'),
            limit(50),
          );
      const txQuery = isAdmin
        ? query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(100))
        : query(
            collection(db, 'transactions'),
            where('buyerId', '==', user.uid),
            orderBy('createdAt', 'desc'),
            limit(50),
          );

      const [leadsSnap, txSnap] = await Promise.all([
        getDocs(leadsQuery),
        getDocs(txQuery),
      ]);

      setLeads(
        leadsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, 'id'>) })),
      );
      setTransactions(
        txSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionRecord, 'id'>),
        })),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'leads/transactions');
    } finally {
      setLoading(false);
    }
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleTxStatus = async (txId: string, nextStatus: TransactionStatus) => {
    try {
      await updateDoc(doc(db, 'transactions', txId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `transactions/${txId}`);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-20 text-center text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-4">
          <h1 className="text-2xl font-bold text-slate-900">Sign in to Rajwat Dashboard</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Access your vehicle bookings, payment receipts, sell-car gatecode leads, and live support conversations. Administrators manage full inventory and DSA leads here.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-2.5 rounded-lg bg-[#d9531e] hover:bg-[#be4416] text-white text-sm font-semibold cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  // Non-admin member account view
  if (!isAdmin) {
    return (
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Account</h1>
            <p className="text-sm text-slate-600">
              {user.displayName || user.email} · Track your vehicle leads and booking receipts
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onNavigateSell}
              className="px-3.5 py-2 rounded-lg bg-[#d9531e] hover:bg-[#be4416] text-xs font-semibold text-white cursor-pointer"
            >
              Sell a Car
            </button>
            <button
              type="button"
              onClick={onOpenChat}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Live Support
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">My Bookings & Payment Receipts</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Receipt</th>
                    <th className="py-3 px-4">Vehicle</th>
                    <th className="py-3 px-4">Type / Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        No bookings or payment receipts yet.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">{tx.receiptNo}</td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{tx.carTitle}</p>
                          <p className="text-xs font-mono text-slate-500">{tx.regNumber}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap capitalize">
                          {tx.paymentType} · {tx.maskedRef}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatINR(tx.totalAmount)}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                          {tx.status}{tx.mode === 'test' ? ' (Test)' : ''}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          {safeTimestampLabel(tx.createdAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">My Sell & Test-Drive Leads</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Gatecode</th>
                    <th className="py-3 px-4">Vehicle</th>
                    <th className="py-3 px-4">Slot</th>
                    <th className="py-3 px-4 text-right">Offer</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Desk Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leads.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        You have not submitted any sell or test-drive requests yet.
                      </td>
                    </tr>
                  ) : (
                    leads.map((l) => (
                      <tr key={l.id}>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">{l.gatecode}</td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{l.vehicleTitle}</p>
                          <p className="text-xs font-mono text-slate-500">{l.regNumber}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {l.inspectionDate} · {l.inspectionSlot}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                          {l.offerPrice > 0 ? formatINR(l.offerPrice) : 'Pending quote'}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-slate-800 whitespace-nowrap">{l.status}</td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-[240px] truncate">{l.followUpNote || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Admin DSA Operations Console
  const totalTxValue = transactions.reduce((sum, tx) => sum + tx.totalAmount, 0);
  const availableCount = cars.filter((c) => c.status === 'Available').length;
  const tradedLeads = leads.filter((l) => l.status === 'Traded').length;

  const statusBuckets = ['Pending', 'Inspected', 'Negotiating', 'Traded', 'No Response', 'Closed'];
  const leadChartData = statusBuckets.map((status) => ({
    name: status,
    count: leads.filter((l) => l.status === status).length,
  }));

  const navItems: { id: AdminTab; label: string; icon: typeof BarChart3 }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'leads', label: 'Leads & Gatecodes', icon: ClipboardList },
    { id: 'inventory', label: 'Car Inventory', icon: CarFront },
    { id: 'transactions', label: 'Transactions', icon: CreditCard },
    { id: 'inbox', label: 'Support Inbox', icon: MessageSquare },
  ];

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar */}
        <aside className="lg:w-60 shrink-0 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#d9531e] tracking-wide">Admin Operations</p>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">Rajwat DSA Desk</h1>
            <p className="text-xs text-slate-500 mt-1 truncate">{user.email}</p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = adminTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => {
              void loadData();
              void onRefreshCars();
            }}
            className="hidden lg:inline-flex w-full items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 space-y-6">
          {adminTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Operations Overview</h2>
                <p className="text-sm text-slate-600">Live snapshot of Rajwat inventory, DSA leads, and authorized bookings.</p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Active Listings</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">{availableCount}</p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">{cars.length} total vehicles</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Total Leads</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">{leads.length}</p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">{tradedLeads} traded</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Transactions</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">{transactions.length}</p>
                  <p className="text-xs text-slate-500 mt-1">Booking & full orders</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Authorized Volume</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">{formatLakhs(totalTxValue)}</p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">{formatINR(totalTxValue)}</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h3 className="text-sm font-semibold text-slate-900 mb-4">DSA Leads by Pipeline Stage</h3>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={leadChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" fill="#d9531e" radius={[6, 6, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {adminTab === 'leads' && <AdminLeadsTab leads={leads} onRefresh={loadData} />}
          {adminTab === 'inventory' && <AdminInventoryTab cars={cars} onRefresh={onRefreshCars} />}
          {adminTab === 'inbox' && <AdminInboxTab />}

          {adminTab === 'transactions' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Transactions Ledger</h2>
                <p className="text-sm text-slate-600 tabular-nums">
                  {transactions.length} recorded transactions · Total {formatINR(totalTxValue)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4 whitespace-nowrap">Receipt</th>
                        <th className="py-3 px-4">Buyer</th>
                        <th className="py-3 px-4">Vehicle</th>
                        <th className="py-3 px-4 whitespace-nowrap">Method</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
                        <th className="py-3 px-4 whitespace-nowrap">Status</th>
                        <th className="py-3 px-4 whitespace-nowrap">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                            No transactions recorded yet.
                          </td>
                        </tr>
                      ) : (
                        transactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                              {tx.receiptNo}
                              {tx.mode === 'test' && <span className="block text-[10px] font-sans font-normal text-amber-700">Test Mode</span>}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{tx.buyerName}</p>
                              <p className="text-xs text-slate-500 font-mono">{tx.buyerPhone}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{tx.carTitle}</p>
                              <p className="text-xs font-mono text-slate-500">{tx.regNumber}</p>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{tx.maskedRef}</td>
                            <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatINR(tx.totalAmount)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <select
                                value={tx.status}
                                onChange={(e) => void handleTxStatus(tx.id, e.target.value as TransactionStatus)}
                                className="text-xs font-medium border border-slate-200 rounded-md px-2 py-1 bg-white"
                              >
                                <option value="Pending">Pending</option>
                                <option value="Authorized">Authorized</option>
                                <option value="Completed">Completed</option>
                                <option value="Refunded">Refunded</option>
                              </select>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                              {safeTimestampLabel(tx.createdAt)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
