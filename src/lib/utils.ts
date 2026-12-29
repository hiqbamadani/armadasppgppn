import { differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import type { ComplianceAlert, UrgencyLevel, Vehicle } from '../types';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatCompactRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (safe >= 1_000_000_000) {
    return `Rp ${(safe / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (safe >= 1_000_000) {
    return `Rp ${(safe / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (safe >= 1_000) {
    return `Rp ${Math.round(safe / 1_000)} rb`;
  }
  return formatRupiah(safe);
}

export function formatNumber(num: number): string {
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat('id-ID').format(safe);
}

export function formatDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return isoDate;
  return format(parsed, 'd MMM yyyy', { locale: idLocale });
}

export function formatDateLongId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return isoDate;
  return format(parsed, 'd MMMM yyyy', { locale: idLocale });
}

export function formatMonthLabel(monthKey: string): string {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const parsed = parseISO(`${monthKey}-01`);
  if (!isValid(parsed)) return monthKey;
  return format(parsed, 'MMMM yyyy', { locale: idLocale });
}

export function getTodayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function getCurrentMonthKey(): string {
  return format(new Date(), 'yyyy-MM');
}

export function getDaysUntil(isoDate: string): number {
  const target = parseISO(isoDate);
  if (!isValid(target)) return 9999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return differenceInCalendarDays(target, today);
}

export function getUrgencyLevel(
  daysRemaining: number,
  warningWindowDays = 30
): UrgencyLevel {
  if (daysRemaining < 0) return 'overdue';
  if (daysRemaining <= 14) return 'urgent';
  if (daysRemaining <= warningWindowDays) return 'upcoming';
  return 'safe';
}

export function getUrgencyLabel(urgency: UrgencyLevel): string {
  switch (urgency) {
    case 'overdue':
      return 'Terlambat';
    case 'urgent':
      return 'Segera';
    case 'upcoming':
      return 'Mendatang';
    case 'safe':
      return 'Aman';
  }
}

export function getUrgencyDaysText(daysRemaining: number): string {
  if (daysRemaining < 0) {
    return `Terlambat ${Math.abs(daysRemaining)} hari`;
  }
  if (daysRemaining === 0) {
    return 'Jatuh tempo hari ini';
  }
  return `${daysRemaining} hari lagi`;
}

export function getUrgencyColorClass(urgency: UrgencyLevel): string {
  switch (urgency) {
    case 'overdue':
      return 'text-red-700';
    case 'urgent':
      return 'text-amber-700';
    case 'upcoming':
      return 'text-amber-600';
    case 'safe':
      return 'text-emerald-700';
  }
}

export function computeComplianceAlerts(
  vehicles: Vehicle[],
  warningWindowDays = 30
): ComplianceAlert[] {
  const alerts: ComplianceAlert[] = [];

  for (const v of vehicles) {
    if (v.status === 'Nonaktif') continue;

    if (v.taxAnnualDue) {
      const days = getDaysUntil(v.taxAnnualDue);
      alerts.push({
        id: `${v.id}-tax-annual`,
        vehicleId: v.id,
        plateNumber: v.plateNumber,
        brandModel: v.brandModel,
        sppgUnit: v.sppgUnit,
        picName: v.picName,
        picPhone: v.picPhone,
        kind: 'Pajak Tahunan',
        dueDate: v.taxAnnualDue,
        daysRemaining: days,
        urgency: getUrgencyLevel(days, warningWindowDays),
      });
    }

    if (v.tax5YearDue) {
      const days = getDaysUntil(v.tax5YearDue);
      alerts.push({
        id: `${v.id}-tax-5yr`,
        vehicleId: v.id,
        plateNumber: v.plateNumber,
        brandModel: v.brandModel,
        sppgUnit: v.sppgUnit,
        picName: v.picName,
        picPhone: v.picPhone,
        kind: 'Pajak 5 Tahunan (STNK)',
        dueDate: v.tax5YearDue,
        daysRemaining: days,
        urgency: getUrgencyLevel(days, warningWindowDays),
      });
    }

    if (v.kirRequired && v.kirDue) {
      const days = getDaysUntil(v.kirDue);
      alerts.push({
        id: `${v.id}-kir`,
        vehicleId: v.id,
        plateNumber: v.plateNumber,
        brandModel: v.brandModel,
        sppgUnit: v.sppgUnit,
        picName: v.picName,
        picPhone: v.picPhone,
        kind: 'Uji KIR',
        dueDate: v.kirDue,
        daysRemaining: days,
        urgency: getUrgencyLevel(days, warningWindowDays),
      });
    }
  }

  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function sanitizePlateNumber(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9\s\-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

export function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`;
}

export function buildMonthOptions(count = 12): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = format(d, 'yyyy-MM');
    options.push({
      value,
      label: format(d, 'MMMM yyyy', { locale: idLocale }),
    });
  }
  return options;
}

export function addMonthsToIso(isoDate: string, months: number): string {
  const base = parseISO(isoDate);
  if (!isValid(base)) return getTodayIso();
  const next = new Date(base.getFullYear(), base.getMonth() + months, base.getDate());
  return format(next, 'yyyy-MM-dd');
}

export function getNextDueSuggestion(
  kind: 'Pajak Tahunan' | 'Pajak 5 Tahunan (STNK)' | 'Uji KIR',
  fromIso: string
): string {
  if (kind === 'Uji KIR') return addMonthsToIso(fromIso, 6);
  if (kind === 'Pajak 5 Tahunan (STNK)') return addMonthsToIso(fromIso, 60);
  return addMonthsToIso(fromIso, 12);
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export const FLEET_CHART_COLORS = [
  '#0d9488', // Teal
  '#0284c7', // Sky Blue
  '#6366f1', // Indigo
  '#f59e0b', // Amber
  '#ec4899', // Rose Pink
  '#10b981', // Emerald
  '#8b5cf6', // Violet
  '#f97316', // Orange
] as const;

export const CATEGORY_COLORS: Record<string, { hex: string; text: string; bar: string }> = {
  BBM: { hex: '#0ea5e9', text: 'text-sky-700', bar: 'bg-sky-500' },
  'Servis & Perbaikan': { hex: '#6366f1', text: 'text-indigo-700', bar: 'bg-indigo-500' },
  'Suku Cadang & Ban': { hex: '#f59e0b', text: 'text-amber-700', bar: 'bg-amber-500' },
  'Pajak & STNK': { hex: '#e11d48', text: 'text-rose-700', bar: 'bg-rose-500' },
  'Uji KIR': { hex: '#8b5cf6', text: 'text-violet-700', bar: 'bg-violet-500' },
  'Tol & Parkir': { hex: '#0d9488', text: 'text-teal-700', bar: 'bg-teal-500' },
  Lainnya: { hex: '#10b981', text: 'text-emerald-700', bar: 'bg-emerald-500' },
};

export function getCategoryColor(category: string): { hex: string; text: string; bar: string } {
  return (
    CATEGORY_COLORS[category] || {
      hex: '#64748b',
      text: 'text-slate-700',
      bar: 'bg-slate-500',
    }
  );
}

