import type { Timestamp } from 'firebase/firestore';

export const VEHICLE_TYPES = [
  'Blind Van',
  'Box Pendingin',
  'Pick Up',
  'Minibus',
  'Truk Box',
] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const VEHICLE_STATUSES = ['Aktif', 'Perawatan', 'Nonaktif'] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export const EXPENSE_CATEGORIES = [
  'BBM',
  'Tol & Parkir',
  'Servis & Perbaikan',
  'Pajak & STNK',
  'Uji KIR',
  'Suku Cadang & Ban',
  'Lainnya',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const MAINTENANCE_TYPES = [
  'Servis Berkala',
  'Perbaikan',
  'Uji KIR',
  'Perpanjangan Pajak',
] as const;

export type MaintenanceType = (typeof MAINTENANCE_TYPES)[number];

export const MAINTENANCE_STATUSES = [
  'Selesai',
  'Lulus',
  'Perlu Perbaikan',
  'Terjadwal',
] as const;

export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

// Limits mirrored verbatim from firebase-blueprint.json
export const FIELD_LIMITS = {
  displayName: 100,
  plateNumber: 24,
  brandModel: 80,
  sppgUnit: 100,
  picName: 80,
  picPhone: 24,
  vehicleNotes: 500,
  vendor: 120,
  receiptNo: 60,
  expenseDescription: 400,
  workshopOrAgency: 120,
  maintenanceNotes: 600,
  maxAmount: 1000000000,
  maxOdometer: 9999999,
  minYear: 1990,
  maxYear: 2035,
} as const;

export const PATTERNS = {
  plateNumber: /^[A-Z0-9\s\-]+$/,
  isoDate: /^\d{4}-\d{2}-\d{2}$/,
  monthKey: /^\d{4}-\d{2}$/,
} as const;

export interface UserWorkspace {
  id: string;
  ownerId: string;
  displayName: string;
  demoSeeded: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type UserRole = 'admin' | 'operator';

export interface AppUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  createdAt?: string;
}

export interface Vehicle {
  id: string;
  ownerId: string;
  plateNumber: string;
  brandModel: string;
  year: number;
  vehicleType: VehicleType;
  sppgUnit: string;
  picName: string;
  picPhone: string;
  loanDate: string;
  status: VehicleStatus;
  odometer: number;
  taxAnnualDue: string;
  tax5YearDue: string;
  kirRequired: boolean;
  kirDue: string;
  notes: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface Expense {
  id: string;
  ownerId: string;
  vehicleId: string;
  plateNumber: string;
  sppgUnit: string;
  date: string;
  monthKey: string;
  category: ExpenseCategory;
  amount: number;
  odometer: number;
  vendor: string;
  receiptNo: string;
  description: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface MaintenanceRecord {
  id: string;
  ownerId: string;
  vehicleId: string;
  plateNumber: string;
  sppgUnit: string;
  recordType: MaintenanceType;
  date: string;
  odometer: number;
  workshopOrAgency: string;
  resultStatus: MaintenanceStatus;
  nextDueDate: string;
  nextDueOdometer: number;
  cost: number;
  notes: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export type ComplianceKind = 'Pajak Tahunan' | 'Pajak 5 Tahunan (STNK)' | 'Uji KIR';
export type UrgencyLevel = 'overdue' | 'urgent' | 'upcoming' | 'safe';

export interface ComplianceAlert {
  id: string;
  vehicleId: string;
  plateNumber: string;
  brandModel: string;
  sppgUnit: string;
  picName: string;
  picPhone: string;
  kind: ComplianceKind;
  dueDate: string;
  daysRemaining: number;
  urgency: UrgencyLevel;
}

export type NavSection =
  | 'overview'
  | 'vehicles'
  | 'expenses'
  | 'maintenance'
  | 'alerts'
  | 'reports'
  | 'users';
