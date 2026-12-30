import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'user' | 'admin';
export type FuelType = 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid' | 'CNG';
export type TransmissionType = 'Automatic' | 'Manual';
export type BodyType = 'SUV' | 'Sedan' | 'Hatchback';
export type CarStatus = 'Available' | 'Reserved' | 'Sold';
export type LeadType = 'sell' | 'buy' | 'test_drive';
export type LeadStatus =
  | 'Pending'
  | 'Inspected'
  | 'Negotiating'
  | 'Traded'
  | 'No Response'
  | 'No Call'
  | 'Closed';
export type PaymentType = 'token' | 'full';
export type PaymentMethod = 'upi' | 'card' | 'netbanking';
export type TransactionStatus = 'Pending' | 'Authorized' | 'Completed' | 'Refunded';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  phone?: string;
  role: UserRole;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CarListing {
  id: string;
  title: string;
  make: string;
  model: string;
  year: number;
  price: number;
  emiMonthly: number;
  fuelType: FuelType;
  transmission: TransmissionType;
  bodyType: BodyType;
  kmDriven: number;
  owners: number;
  regNumber: string;
  city: string;
  hub: string;
  color: string;
  imageUrl: string;
  status: CarStatus;
  featured: boolean;
  checksPassed: number;
  highlights: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Lead {
  id: string;
  gatecode: string;
  userId: string;
  type: LeadType;
  carId: string;
  regNumber: string;
  vehicleTitle: string;
  year: number;
  fuelType: string;
  transmission: string;
  kmDriven: number;
  customerName: string;
  phone: string;
  email: string;
  city: string;
  inspectionDate: string;
  inspectionSlot: string;
  askingPrice: number;
  offerPrice: number;
  status: LeadStatus;
  followUpNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  receiptNo: string;
  carId: string;
  carTitle: string;
  regNumber: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  maskedRef: string;
  baseAmount: number;
  handlingFee: number;
  gstAmount: number;
  totalAmount: number;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  mode: 'live' | 'test';
  status: TransactionStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChatThread {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhoto: string;
  participantRole: 'buyer' | 'seller';
  carId: string;
  carTitle: string;
  lastMessage: string;
  status: 'open' | 'resolved';
  unreadByAdmin: number;
  unreadByUser: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'user' | 'admin';
  text: string;
  createdAt?: Timestamp;
}

export type AppView = 'buy' | 'sell' | 'lookup' | 'about' | 'dashboard';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatLakhs(amount: number): string {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} Lakh`;
  }
  return formatINR(amount);
}

export function formatKm(km: number): string {
  return `${new Intl.NumberFormat('en-IN').format(km)} km`;
}

export function calcEMI(price: number, downPayment = price * 0.2, rateAnnual = 9.5, months = 60): number {
  const principal = Math.max(0, price - downPayment);
  const r = rateAnnual / 12 / 100;
  if (principal === 0 || months <= 0) return 0;
  if (r === 0) return Math.round(principal / months);
  return Math.round((principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1));
}

export function sanitizeRegNumber(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
  return cleaned.length >= 4 ? cleaned : cleaned.padEnd(4, '0');
}

export function generateGatecode(): string {
  const num = Math.floor(1000 + Math.random() * 8999);
  return `RJW-${num}`;
}

export function generateReceiptNo(): string {
  const code = Math.random().toString(36).slice(2, 7).toUpperCase();
  const stamp = Date.now().toString().slice(-4);
  return `REC-${stamp}-${code}`;
}

export function safeTimestampLabel(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function safeTimeLabel(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  return ts.toDate().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function csvEscape(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
