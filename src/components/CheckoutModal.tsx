import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, CheckCircle2, Lock } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatINR,
  generateReceiptNo,
  type CarListing,
  type PaymentMethod,
  type PaymentType,
} from '../lib/types';

interface CheckoutModalProps {
  car: CarListing;
  paymentType: PaymentType;
  onClose: () => void;
  onSuccess: (receiptNo: string) => void;
}

interface PaymentConfig {
  mode: 'live' | 'test';
  keyId: string | null;
  tokenAmount: number;
  handlingFee: number;
}

export function CheckoutModal({ car, paymentType, onClose, onSuccess }: CheckoutModalProps) {
  const { user, signInWithGoogle } = useAuth();
  const [config, setConfig] = useState<PaymentConfig>({
    mode: 'test',
    keyId: null,
    tokenAmount: 11000,
    handlingFee: 2500,
  });
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [buyerName, setBuyerName] = useState(user?.displayName || '');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [upiId, setUpiId] = useState('buyer@okaxis');
  const [cardLast4, setCardLast4] = useState('4242');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    receiptNo: string;
    orderId: string;
    paymentId: string;
    totalAmount: number;
    mode: 'live' | 'test';
  } | null>(null);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PaymentConfig | null) => {
        if (data) setConfig(data);
      })
      .catch(() => {
        // default to test-mode preview configuration
      });
  }, []);

  const baseAmount = paymentType === 'token' ? config.tokenAmount : car.price;
  const handlingFee = paymentType === 'token' ? 0 : config.handlingFee;
  const gstAmount = paymentType === 'token' ? 0 : Math.round(handlingFee * 0.18);
  const totalAmount = baseAmount + handlingFee + gstAmount;

  const getMaskedRef = () => {
    if (method === 'upi') {
      const cleaned = upiId.trim();
      const atIdx = cleaned.indexOf('@');
      const handle = atIdx > 0 ? cleaned.slice(atIdx) : '@upi';
      return `UPI ••••${handle}`.slice(0, 80);
    }
    if (method === 'card') {
      const digits = cardLast4.replace(/\D/g, '').slice(-4) || '4242';
      return `Card •••• ${digits}`;
    }
    return `NetBanking · ${bankName}`.slice(0, 80);
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      await signInWithGoogle();
      return;
    }

    const cleanPhone = buyerPhone.replace(/[^0-9+\s-]/g, '').trim();
    if (buyerName.trim().length < 2 || cleanPhone.length < 7) {
      setError('Please enter your full name and valid contact number.');
      return;
    }

    setProcessing(true);
    try {
      const orderRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: totalAmount,
          carId: car.id,
          paymentType,
        }),
      });

      if (!orderRes.ok) {
        const errBody = (await orderRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Could not initialize payment order.');
      }

      const order = (await orderRes.json()) as {
        mode: 'live' | 'test';
        orderId: string;
        amount: number;
        receipt: string;
        testSignature?: string;
      };

      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: order.mode,
          orderId: order.orderId,
          signature: order.testSignature || '',
          amount: totalAmount,
          carId: car.id,
        }),
      });

      if (!verifyRes.ok) {
        const errBody = (await verifyRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Payment verification failed.');
      }

      const verified = (await verifyRes.json()) as {
        verified: boolean;
        mode: 'live' | 'test';
        gatewayOrderId: string;
        gatewayPaymentId: string;
      };

      if (!verified.verified) {
        throw new Error('Transaction could not be verified.');
      }

      const receiptNo = generateReceiptNo();

      try {
        await addDoc(collection(db, 'transactions'), {
          receiptNo,
          carId: car.id,
          carTitle: car.title.slice(0, 120),
          regNumber: car.regNumber,
          buyerId: user.uid,
          buyerName: buyerName.trim().slice(0, 100),
          buyerEmail: (user.email || '').slice(0, 160),
          buyerPhone: cleanPhone.slice(0, 20),
          paymentType,
          paymentMethod: method,
          maskedRef: getMaskedRef(),
          baseAmount,
          handlingFee,
          gstAmount,
          totalAmount,
          gatewayOrderId: verified.gatewayOrderId,
          gatewayPaymentId: verified.gatewayPaymentId,
          mode: verified.mode,
          status: 'Authorized',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, 'transactions');
      }

      setReceipt({
        receiptNo,
        orderId: verified.gatewayOrderId,
        paymentId: verified.gatewayPaymentId,
        totalAmount,
        mode: verified.mode,
      });
      onSuccess(receiptNo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete payment.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {paymentType === 'token' ? 'Reserve Vehicle — Booking Token' : 'Secure Online Payment'}
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
              {car.title} · {car.regNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {receipt ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-bold text-slate-900">Payment Authorized</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Your booking for <span className="font-semibold text-slate-900">{car.title}</span> is recorded in your Rajwat account ledger.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Receipt No.</span>
                <span className="font-mono font-semibold text-slate-900">{receipt.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Order Reference</span>
                <span className="font-mono text-slate-800">{receipt.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Payment ID</span>
                <span className="font-mono text-slate-800">{receipt.paymentId}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200">
                <span className="font-semibold text-slate-900">Total Authorized</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">{formatINR(receipt.totalAmount)}</span>
              </div>
            </div>

            {receipt.mode === 'test' && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                Processed in Test Mode. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server environment secrets to activate live charges.
              </p>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handlePay(e)} className="p-6 space-y-5">
            {config.mode === 'test' && (
              <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-slate-600 shrink-0" />
                <span>Test-mode verified checkout. No real money is charged and card numbers are never stored.</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Buyer Full Name</label>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Enter full legal name"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="+91 98100 00000"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-700 mb-2">Payment Method</p>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'upi', label: 'UPI' },
                  { id: 'card', label: 'Card' },
                  { id: 'netbanking', label: 'NetBanking' },
                ] as { id: PaymentMethod; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMethod(opt.id)}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      method === opt.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="mt-3">
                {method === 'upi' && (
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  />
                )}
                {method === 'card' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      maxLength={4}
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="Last 4 digits for test reference (e.g. 4242)"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                    />
                    <p className="text-xs text-slate-500">Full card numbers and CVV are handled directly by the gateway, never saved here.</p>
                  </div>
                )}
                {method === 'netbanking' && (
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                  >
                    <option>HDFC Bank</option>
                    <option>ICICI Bank</option>
                    <option>State Bank of India</option>
                    <option>Axis Bank</option>
                    <option>Kotak Mahindra Bank</option>
                  </select>
                )}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>{paymentType === 'token' ? 'Refundable booking token' : 'Vehicle price'}</span>
                <span className="font-mono text-slate-900">{formatINR(baseAmount)}</span>
              </div>
              {handlingFee > 0 && (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>RC transfer & handling</span>
                    <span className="font-mono text-slate-900">{formatINR(handlingFee)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>GST (18% on handling)</span>
                    <span className="font-mono text-slate-900">{formatINR(gstAmount)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold text-slate-900">
                <span>Total Payable</span>
                <span className="font-mono text-base">{formatINR(totalAmount)}</span>
              </div>
            </div>

            {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

            <button
              type="submit"
              disabled={processing}
              className="w-full py-3 rounded-lg bg-[#d9531e] hover:bg-[#be4416] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {user
                ? processing
                  ? 'Verifying Payment...'
                  : `Authorize ${formatINR(totalAmount)}`
                : 'Sign In with Google to Pay'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
