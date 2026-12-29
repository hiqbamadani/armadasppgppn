import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Plus,
  ReceiptText,
  Truck,
  Wallet,
} from 'lucide-react';
import type {
  ComplianceAlert,
  Expense,
  MaintenanceRecord,
  NavSection,
  Vehicle,
} from '../types';
import {
  FLEET_CHART_COLORS,
  formatCompactRupiah,
  formatDateId,
  formatMonthLabel,
  formatNumber,
  formatRupiah,
  getCategoryColor,
  getCurrentMonthKey,
  getDaysUntil,
  getUrgencyColorClass,
  getUrgencyDaysText,
  getUrgencyLabel,
  getUrgencyLevel,
} from '../lib/utils';

interface OverviewViewProps {
  vehicles: Vehicle[];
  expenses: Expense[];
  maintenance: MaintenanceRecord[];
  alerts: ComplianceAlert[];
  reminderDays: 14 | 30 | 60;
  onChangeReminderDays: (days: 14 | 30 | 60) => void;
  demoSeeded: boolean;
  seeding: boolean;
  onSeedDemo: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenAddVehicle: () => void;
  onOpenAddExpense: () => void;
  onOpenAddExpenseFor: (vehicle: Vehicle) => void;
  onOpenRenewal: (alert: ComplianceAlert) => void;
}

type FleetFilter = 'all' | 'Aktif' | 'Perawatan' | 'needsRenewal' | 'Nonaktif';

export function OverviewView({
  vehicles,
  expenses,
  maintenance,
  alerts,
  reminderDays,
  onChangeReminderDays,
  demoSeeded,
  seeding,
  onSeedDemo,
  onNavigate,
  onOpenAddVehicle,
  onOpenAddExpense,
  onOpenAddExpenseFor,
  onOpenRenewal,
}: OverviewViewProps) {
  const currentMonth = getCurrentMonthKey();
  const [fleetFilter, setFleetFilter] = useState<FleetFilter>('all');

  const stats = useMemo(() => {
    const activeVehicles = vehicles.filter((v) => v.status === 'Aktif').length;
    const maintenanceVehicles = vehicles.filter((v) => v.status === 'Perawatan').length;
    const inactiveVehicles = vehicles.filter((v) => v.status === 'Nonaktif').length;
    const monthExpenses = expenses.filter((e) => e.monthKey === currentMonth);
    const monthTotal = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const monthMaintenanceCount = maintenance.filter((m) =>
      m.date.startsWith(currentMonth)
    ).length;

    const actionableAlerts = alerts.filter(
      (a) => a.urgency === 'overdue' || a.urgency === 'urgent' || a.urgency === 'upcoming'
    );
    const overdueCount = alerts.filter((a) => a.urgency === 'overdue').length;
    const taxAnnualDueSoon = actionableAlerts.filter((a) => a.kind === 'Pajak Tahunan');
    const kirDueSoon = actionableAlerts.filter((a) => a.kind === 'Uji KIR');

    const vehiclesNeedingRenewal = new Set(actionableAlerts.map((a) => a.vehicleId));

    return {
      activeVehicles,
      maintenanceVehicles,
      inactiveVehicles,
      monthExpensesCount: monthExpenses.length,
      monthTotal,
      monthMaintenanceCount,
      actionableAlerts,
      overdueCount,
      taxAnnualDueSoon,
      kirDueSoon,
      vehiclesNeedingRenewal,
    };
  }, [vehicles, expenses, maintenance, alerts, currentMonth]);

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (fleetFilter === 'all') return true;
      if (fleetFilter === 'needsRenewal') {
        return stats.vehiclesNeedingRenewal.has(v.id);
      }
      return v.status === fleetFilter;
    });
  }, [vehicles, fleetFilter, stats.vehiclesNeedingRenewal]);

  const expensePerVehicle = useMemo(() => {
    const monthExpenses = expenses.filter((e) => e.monthKey === currentMonth);
    return vehicles
      .map((v) => {
        const total = monthExpenses
          .filter((e) => e.vehicleId === v.id)
          .reduce((sum, e) => sum + e.amount, 0);
        return {
          name: v.plateNumber,
          unit: v.sppgUnit,
          total,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [vehicles, expenses, currentMonth]);

  const categoryTotals = useMemo(() => {
    const monthExpenses = expenses.filter((e) => e.monthKey === currentMonth);
    const map = new Map<string, number>();
    for (const e of monthExpenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [expenses, currentMonth]);

  const recentExpenses = useMemo(
    () => expenses.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [expenses]
  );

  const getMostUrgentAlertForVehicle = (vehicleId: string): ComplianceAlert | null => {
    return (
      alerts.find(
        (a) =>
          a.vehicleId === vehicleId &&
          (a.urgency === 'overdue' || a.urgency === 'urgent' || a.urgency === 'upcoming')
      ) || null
    );
  };

  const renderComplianceCell = (isoDate: string, required = true) => {
    if (!required || !isoDate) {
      return <span className="text-xs text-slate-400">Tidak wajib</span>;
    }
    const days = getDaysUntil(isoDate);
    const urgency = getUrgencyLevel(days, reminderDays);
    return (
      <div>
        <div className="font-mono text-xs text-slate-900 tabular-nums">
          {formatDateId(isoDate)}
        </div>
        <div className={`text-[11px] font-semibold ${getUrgencyColorClass(urgency)}`}>
          {getUrgencyLabel(urgency)} · {getUrgencyDaysText(days)}
        </div>
      </div>
    );
  };

  if (vehicles.length === 0) {
    return (
      <div className="bg-white border border-teal-200 rounded-xl p-10 text-center max-w-2xl mx-auto my-8">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center mx-auto mb-4">
          <Truck className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900 mb-2">
          Belum ada data mobil operasional
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto mb-7">
          Mulai dengan mendaftarkan kendaraan yang dipinjamkan ke dapur SPPG, atau muat data contoh untuk mencoba dashboard status kendaraan, notifikasi otomatis pajak/KIR, dan laporan Excel.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onOpenAddVehicle}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Mobil Pertama
          </button>
          {!demoSeeded && (
            <button
              onClick={onSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Memuat Data Contoh...' : 'Muat Data Contoh'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const mostUrgent = stats.actionableAlerts[0] || null;
  const taxHasOverdue = stats.taxAnnualDueSoon.some((a) => a.urgency === 'overdue');
  const kirHasOverdue = stats.kirDueSoon.some((a) => a.urgency === 'overdue');

  return (
    <div className="space-y-6">
      {/* Automatic Tax & KIR Notification Banner */}
      {stats.actionableAlerts.length > 0 ? (
        <div
          className={`rounded-xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
            stats.overdueCount > 0
              ? 'bg-gradient-to-r from-rose-50 via-red-50 to-orange-50/70 border-rose-200'
              : 'bg-gradient-to-r from-amber-50 via-orange-50/80 to-yellow-50 border-amber-200'
          }`}
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 text-white ${
                stats.overdueCount > 0 ? 'bg-rose-600' : 'bg-amber-500'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                className={`text-sm font-bold ${
                  stats.overdueCount > 0 ? 'text-rose-950' : 'text-amber-950'
                }`}
              >
                {stats.overdueCount > 0
                  ? `${stats.overdueCount} kewajiban pajak/KIR telah melewati jatuh tempo`
                  : `${stats.actionableAlerts.length} jadwal pajak/KIR akan segera habis dalam ${reminderDays} hari`}
              </h2>
              <p
                className={`text-xs mt-1 leading-relaxed ${
                  stats.overdueCount > 0 ? 'text-rose-900/90' : 'text-amber-900/90'
                }`}
              >
                Terdeteksi otomatis:{' '}
                <strong>{stats.taxAnnualDueSoon.length} Pajak Tahunan</strong> dan{' '}
                <strong>{stats.kirDueSoon.length} Uji KIR</strong> perlu diperhatikan.
                {mostUrgent && (
                  <>
                    {' '}
                    Paling mendesak:{' '}
                    <span className="font-mono font-bold">{mostUrgent.plateNumber}</span> (
                    {mostUrgent.kind} · {getUrgencyDaysText(mostUrgent.daysRemaining)}).
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 pl-13 lg:pl-0">
            {mostUrgent && (
              <button
                onClick={() => onOpenRenewal(mostUrgent)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  stats.overdueCount > 0
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-amber-600 text-white hover:bg-amber-700'
                }`}
              >
                Perpanjang {mostUrgent.plateNumber}
              </button>
            )}
            <button
              onClick={() => onNavigate('alerts')}
              className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Tinjau Semua ({stats.actionableAlerts.length})
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-emerald-950">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <span>
              Seluruh pajak tahunan dan masa berlaku Uji KIR armada aktif aman lebih dari{' '}
              <strong>{reminderDays} hari</strong> ke depan.
            </span>
          </div>
          <button
            onClick={() => onNavigate('alerts')}
            className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 whitespace-nowrap cursor-pointer"
          >
            Lihat Jadwal Lengkap
          </button>
        </div>
      )}

      {/* Color-Coded KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Teal — Armada Aktif */}
        <div className="bg-gradient-to-br from-teal-50 via-white to-emerald-50/90 border border-teal-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-teal-800">Status Armada Operasional</p>
            <div className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
            {stats.activeVehicles}{' '}
            <span className="text-sm font-medium text-teal-700">
              / {vehicles.length} aktif
            </span>
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            {stats.maintenanceVehicles} perawatan · {stats.inactiveVehicles} nonaktif
          </p>
        </div>

        {/* Card 2: Amber/Rose — Pajak Tahunan */}
        <div
          className={`rounded-xl p-5 border bg-gradient-to-br ${
            taxHasOverdue
              ? 'from-rose-50 via-white to-red-50/90 border-rose-200'
              : 'from-amber-50 via-white to-orange-50/90 border-amber-200'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <p
              className={`text-xs font-semibold ${
                taxHasOverdue ? 'text-rose-800' : 'text-amber-800'
              }`}
            >
              Pajak Tahunan (≤ {reminderDays} hari)
            </p>
            <div
              className={`w-9 h-9 rounded-lg text-white flex items-center justify-center shrink-0 ${
                taxHasOverdue ? 'bg-rose-600' : 'bg-amber-500'
              }`}
            >
              <ReceiptText className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-2xl font-bold tabular-nums mt-2 ${
              taxHasOverdue
                ? 'text-rose-700'
                : stats.taxAnnualDueSoon.length > 0
                  ? 'text-amber-700'
                  : 'text-emerald-700'
            }`}
          >
            {stats.taxAnnualDueSoon.length}{' '}
            <span className="text-sm font-medium text-slate-500">unit</span>
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            {stats.taxAnnualDueSoon.length > 0
              ? `Terdekat: ${stats.taxAnnualDueSoon[0].plateNumber} (${getUrgencyDaysText(stats.taxAnnualDueSoon[0].daysRemaining)})`
              : 'Semua pajak tahunan masih berlaku'}
          </p>
        </div>

        {/* Card 3: Indigo/Rose — Masa Berlaku Uji KIR */}
        <div
          className={`rounded-xl p-5 border bg-gradient-to-br ${
            kirHasOverdue
              ? 'from-rose-50 via-white to-pink-50/90 border-rose-200'
              : 'from-indigo-50 via-white to-violet-50/90 border-indigo-200'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <p
              className={`text-xs font-semibold ${
                kirHasOverdue ? 'text-rose-800' : 'text-indigo-800'
              }`}
            >
              Masa Berlaku Uji KIR (≤ {reminderDays} hari)
            </p>
            <div
              className={`w-9 h-9 rounded-lg text-white flex items-center justify-center shrink-0 ${
                kirHasOverdue ? 'bg-rose-600' : 'bg-indigo-600'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-2xl font-bold tabular-nums mt-2 ${
              kirHasOverdue
                ? 'text-rose-700'
                : stats.kirDueSoon.length > 0
                  ? 'text-indigo-700'
                  : 'text-emerald-700'
            }`}
          >
            {stats.kirDueSoon.length}{' '}
            <span className="text-sm font-medium text-slate-500">unit</span>
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            {stats.kirDueSoon.length > 0
              ? `Terdekat: ${stats.kirDueSoon[0].plateNumber} (${getUrgencyDaysText(stats.kirDueSoon[0].daysRemaining)})`
              : 'Semua uji KIR masih berlaku'}
          </p>
        </div>

        {/* Card 4: Sky Blue — Pengeluaran Bulanan */}
        <div className="bg-gradient-to-br from-sky-50 via-white to-blue-50/90 border border-sky-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-sky-800">
              Pengeluaran {formatMonthLabel(currentMonth)}
            </p>
            <div className="w-9 h-9 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatCompactRupiah(stats.monthTotal)}
          </p>
          <p className="text-xs text-slate-600 mt-1.5 tabular-nums">
            {stats.monthExpensesCount} transaksi · {stats.monthMaintenanceCount} servis/KIR
          </p>
        </div>
      </div>

      {/* Live Operational Vehicle Status Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-gradient-to-r from-white via-teal-50/30 to-sky-50/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Status Kendaraan Operasional
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kondisi operasional, unit dapur SPPG peminjam, jatuh tempo pajak tahunan, dan masa berlaku Uji KIR
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
            {(
              [
                { id: 'all', label: `Semua (${vehicles.length})` },
                { id: 'Aktif', label: `Aktif (${stats.activeVehicles})` },
                { id: 'Perawatan', label: `Perawatan (${stats.maintenanceVehicles})` },
                {
                  id: 'needsRenewal',
                  label: `Perlu Perpanjangan (${stats.vehiclesNeedingRenewal.size})`,
                },
                { id: 'Nonaktif', label: `Nonaktif (${stats.inactiveVehicles})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFleetFilter(tab.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  fleetFilter === tab.id
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/90 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 whitespace-nowrap">Kendaraan</th>
                <th className="text-left px-5 py-3 whitespace-nowrap">Unit Dapur SPPG & PIC</th>
                <th className="text-left px-5 py-3 whitespace-nowrap">Status</th>
                <th className="text-right px-5 py-3 whitespace-nowrap">Odometer</th>
                <th className="text-left px-5 py-3 whitespace-nowrap">Pajak Tahunan</th>
                <th className="text-left px-5 py-3 whitespace-nowrap">Masa Berlaku KIR</th>
                <th className="text-right px-5 py-3 whitespace-nowrap">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredVehicles.map((v) => {
                const urgentAlert = getMostUrgentAlertForVehicle(v.id);
                return (
                  <tr key={v.id} className="hover:bg-teal-50/35 transition-colors">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {v.plateNumber}
                      </div>
                      <div className="text-xs text-slate-500">
                        {v.brandModel} · {v.vehicleType}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-xs font-medium text-sky-900">{v.sppgUnit}</div>
                      <div className="text-xs text-slate-500">
                        {v.picName}
                        {v.picPhone ? ` · ${v.picPhone}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-xs font-semibold">
                      <span
                        className={
                          v.status === 'Aktif'
                            ? 'text-emerald-700'
                            : v.status === 'Perawatan'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatNumber(v.odometer)} km
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {renderComplianceCell(v.taxAnnualDue, true)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {renderComplianceCell(v.kirDue, v.kirRequired)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {urgentAlert && (
                          <button
                            onClick={() => onOpenRenewal(urgentAlert)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors cursor-pointer"
                          >
                            Perpanjang
                          </button>
                        )}
                        <button
                          onClick={() => onOpenAddExpenseFor(v)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-sky-800 bg-sky-100 hover:bg-sky-200 rounded-md transition-colors cursor-pointer"
                        >
                          + Biaya
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredVehicles.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-slate-500">
                    Tidak ada kendaraan pada filter status yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Main Split: Colorful Multi-Color Chart + Priority Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 bg-white border border-sky-200/80 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pengeluaran per Mobil ({formatMonthLabel(currentMonth)})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan visual total biaya operasional tiap unit bulan ini
              </p>
            </div>
            <button
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat Laporan Excel
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.monthTotal === 0 ? (
            <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center border-t border-slate-100 pt-6">
              <p className="text-sm text-slate-600 mb-3">
                Belum ada pengeluaran tercatat untuk bulan {formatMonthLabel(currentMonth)}.
              </p>
              <button
                onClick={onOpenAddExpense}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                + Catat Pengeluaran Pertama
              </button>
            </div>
          ) : (
            <div className="flex-1 min-h-[270px]">
              <ResponsiveContainer width="100%" height={270}>
                <BarChart
                  data={expensePerVehicle}
                  margin={{ top: 10, right: 14, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      v >= 1_000_000
                        ? `${(v / 1_000_000).toFixed(1)}jt`
                        : v >= 1_000
                          ? `${Math.round(v / 1_000)}rb`
                          : `${v}`
                    }
                  />
                  <Tooltip
                    cursor={{ fill: '#f0f9ff' }}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    itemStyle={{ color: '#e2e8f0' }}
                    labelStyle={{ color: '#ffffff', fontWeight: 700, marginBottom: '2px' }}
                    formatter={(value) => [formatRupiah(Number(value) || 0), 'Pengeluaran']}
                  />
                  <Bar dataKey="total" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {expensePerVehicle.map((entry, idx) => (
                      <Cell
                        key={`cell-${entry.name}`}
                        fill={FLEET_CHART_COLORS[idx % FLEET_CHART_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Upcoming Tax & KIR Alerts with Reminder Threshold Toggle */}
        <div className="xl:col-span-5 bg-gradient-to-b from-amber-50/40 to-white border border-amber-200/80 rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pengingat Otomatis Pajak & KIR
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                Notifikasi aktif {reminderDays} hari sebelum jatuh tempo
              </p>
            </div>
            <button
              onClick={() => onNavigate('alerts')}
              className="text-xs font-semibold text-amber-700 hover:text-amber-900 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Semua
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-amber-100/70 rounded-lg self-start mb-3">
            {([14, 30, 60] as const).map((days) => (
              <button
                key={days}
                onClick={() => onChangeReminderDays(days)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  reminderDays === days
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-900 hover:bg-amber-200/60'
                }`}
              >
                {days} hari
              </button>
            ))}
          </div>

          <div className="divide-y divide-amber-100/80 flex-1">
            {alerts.slice(0, 5).map((alert) => (
              <div
                key={alert.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-mono font-bold text-slate-900 whitespace-nowrap">
                      {alert.plateNumber}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-700 truncate">{alert.kind}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{alert.sppgUnit}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateId(alert.dueDate)}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${getUrgencyColorClass(alert.urgency)}`}>
                      {getUrgencyLabel(alert.urgency)}: {getUrgencyDaysText(alert.daysRemaining)}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => onOpenRenewal(alert)}
                  className="text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Perpanjang
                </button>
              </div>
            ))}
            {alerts.length === 0 && (
              <p className="py-8 text-sm text-slate-500 text-center">
                Belum ada jadwal pajak atau KIR terdaftar.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Split: Color-Coded Category Breakdown + Recent Expenses */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white border border-indigo-200/80 rounded-xl p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Komposisi Kategori Biaya
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Distribusi pengeluaran bulan {formatMonthLabel(currentMonth)}
          </p>

          {categoryTotals.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Belum ada rincian kategori bulan ini.
            </p>
          ) : (
            <div className="space-y-4">
              {categoryTotals.map((item) => {
                const pct =
                  stats.monthTotal > 0 ? Math.round((item.amount / stats.monthTotal) * 100) : 0;
                const color = getCategoryColor(item.category);
                return (
                  <div key={item.category}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className={`font-semibold ${color.text}`}>{item.category}</span>
                      <span className="font-mono tabular-nums text-slate-700 font-medium">
                        {formatRupiah(item.amount)} · {pct}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${color.bar} rounded-full transition-all`}
                        style={{ width: `${Math.max(pct, 3)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-7 bg-white border border-emerald-200/80 rounded-xl overflow-hidden">
          <div className="p-5 flex items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-emerald-50/40 via-white to-teal-50/30">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Transaksi Pengeluaran Terbaru
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                5 catatan pengeluaran terakhir di seluruh armada
              </p>
            </div>
            <button
              onClick={() => onNavigate('expenses')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Semua Pengeluaran
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3">Tanggal</th>
                  <th className="text-left px-5 py-3">Mobil</th>
                  <th className="text-left px-5 py-3">Kategori</th>
                  <th className="text-left px-5 py-3">Keterangan</th>
                  <th className="text-right px-5 py-3">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentExpenses.map((e) => {
                  const catColor = getCategoryColor(e.category);
                  return (
                    <tr key={e.id} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateId(e.date)}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-slate-900">
                          {e.plateNumber}
                        </div>
                        <div className="text-xs text-slate-500">{e.sppgUnit}</div>
                      </td>
                      <td className={`px-5 py-3 text-xs font-semibold whitespace-nowrap ${catColor.text}`}>
                        {e.category}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600 max-w-[220px] truncate">
                        {e.description || e.vendor || '-'}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(e.amount)}
                      </td>
                    </tr>
                  );
                })}
                {recentExpenses.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                      Belum ada pengeluaran yang dicatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
