import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type { ComplianceAlert, ComplianceKind, UrgencyLevel } from '../types';
import {
  formatDateLongId,
  getUrgencyColorClass,
  getUrgencyDaysText,
  getUrgencyLabel,
} from '../lib/utils';

interface AlertsViewProps {
  alerts: ComplianceAlert[];
  reminderDays: number;
  onChangeReminderDays: (days: 14 | 30 | 60) => void;
  onRenewAlert: (alert: ComplianceAlert) => void;
}

export function AlertsView({
  alerts,
  reminderDays,
  onChangeReminderDays,
  onRenewAlert,
}: AlertsViewProps) {
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | 'action' | UrgencyLevel>('all');
  const [kindFilter, setKindFilter] = useState<'all' | ComplianceKind>('all');

  const counts = useMemo(() => {
    return {
      overdue: alerts.filter((a) => a.urgency === 'overdue').length,
      urgent: alerts.filter((a) => a.urgency === 'urgent').length,
      upcoming: alerts.filter((a) => a.urgency === 'upcoming').length,
      safe: alerts.filter((a) => a.urgency === 'safe').length,
    };
  }, [alerts]);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (kindFilter !== 'all' && a.kind !== kindFilter) return false;
      if (urgencyFilter === 'action') {
        return a.urgency === 'overdue' || a.urgency === 'urgent' || a.urgency === 'upcoming';
      }
      if (urgencyFilter !== 'all' && a.urgency !== urgencyFilter) return false;
      return true;
    });
  }, [alerts, urgencyFilter, kindFilter]);

  return (
    <div className="space-y-6">
      {/* Color-Coded Urgency Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => setUrgencyFilter(urgencyFilter === 'overdue' ? 'all' : 'overdue')}
          className={`text-left bg-gradient-to-br from-rose-50 via-white to-red-50 border rounded-xl p-5 transition-all cursor-pointer ${
            urgencyFilter === 'overdue'
              ? 'border-rose-500 ring-2 ring-rose-500/20'
              : 'border-rose-200 hover:border-rose-300'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-rose-800">Terlambat</p>
            <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
              <AlertOctagon className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-700 tabular-nums mt-2">
            {counts.overdue}
          </p>
          <p className="text-xs text-slate-600 mt-1">Lewat tanggal jatuh tempo</p>
        </button>

        <button
          onClick={() => setUrgencyFilter(urgencyFilter === 'urgent' ? 'all' : 'urgent')}
          className={`text-left bg-gradient-to-br from-orange-50 via-white to-amber-50 border rounded-xl p-5 transition-all cursor-pointer ${
            urgencyFilter === 'urgent'
              ? 'border-orange-500 ring-2 ring-orange-500/20'
              : 'border-orange-200 hover:border-orange-300'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-orange-800">Segera (0–14 hari)</p>
            <div className="w-8 h-8 rounded-lg bg-orange-500 text-white flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-orange-700 tabular-nums mt-2">
            {counts.urgent}
          </p>
          <p className="text-xs text-slate-600 mt-1">Perlu segera diurus</p>
        </button>

        <button
          onClick={() => setUrgencyFilter(urgencyFilter === 'upcoming' ? 'all' : 'upcoming')}
          className={`text-left bg-gradient-to-br from-amber-50 via-white to-yellow-50 border rounded-xl p-5 transition-all cursor-pointer ${
            urgencyFilter === 'upcoming'
              ? 'border-amber-500 ring-2 ring-amber-500/20'
              : 'border-amber-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-amber-800">
              Mendatang (15–{reminderDays} hari)
            </p>
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-2">
            {counts.upcoming}
          </p>
          <p className="text-xs text-slate-600 mt-1">Siapkan berkas & anggaran</p>
        </button>

        <button
          onClick={() => setUrgencyFilter(urgencyFilter === 'safe' ? 'all' : 'safe')}
          className={`text-left bg-gradient-to-br from-emerald-50 via-white to-teal-50 border rounded-xl p-5 transition-all cursor-pointer ${
            urgencyFilter === 'safe'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-emerald-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-800">
              Aman (&gt; {reminderDays} hari)
            </p>
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-2">
            {counts.safe}
          </p>
          <p className="text-xs text-slate-600 mt-1">Masa berlaku masih panjang</p>
        </button>
      </div>

      {/* Filter Bar & Reminder Lead Time */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'action', label: 'Perlu Tindakan' },
              { id: 'overdue', label: 'Terlambat' },
              { id: 'urgent', label: '≤ 14 Hari' },
              { id: 'upcoming', label: `15–${reminderDays} Hari` },
              { id: 'safe', label: 'Aman' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setUrgencyFilter(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                urgencyFilter === item.id
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium">Ambang Pengingat:</span>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-amber-100/70 rounded-lg">
              {([14, 30, 60] as const).map((days) => (
                <button
                  key={days}
                  onClick={() => onChangeReminderDays(days)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    reminderDays === days
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-amber-900 hover:bg-amber-200/60'
                  }`}
                >
                  {days} hari
                </button>
              ))}
            </div>
          </div>

          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'all' | ComplianceKind)}
            aria-label="Filter jenis kewajiban"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          >
            <option value="all">Semua Kewajiban</option>
            <option value="Pajak Tahunan">Pajak Tahunan</option>
            <option value="Pajak 5 Tahunan (STNK)">Pajak 5 Tahunan (STNK)</option>
            <option value="Uji KIR">Uji KIR</option>
          </select>
        </div>
      </div>

      {/* Schedule List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="divide-y divide-slate-100">
          {filtered.map((alert) => {
            const rowBg =
              alert.urgency === 'overdue'
                ? 'hover:bg-rose-50/45'
                : alert.urgency === 'urgent'
                  ? 'hover:bg-orange-50/45'
                  : alert.urgency === 'upcoming'
                    ? 'hover:bg-amber-50/40'
                    : 'hover:bg-emerald-50/35';

            return (
              <div
                key={alert.id}
                className={`p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${rowBg}`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {alert.plateNumber}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-sm font-semibold text-indigo-800">{alert.kind}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className={`text-xs font-bold ${getUrgencyColorClass(alert.urgency)}`}>
                      {getUrgencyLabel(alert.urgency)} ({getUrgencyDaysText(alert.daysRemaining)})
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{alert.brandModel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-800 font-medium">{alert.sppgUnit}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      PIC: {alert.picName}
                      {alert.picPhone ? ` (${alert.picPhone})` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
                  <div className="text-left md:text-right">
                    <div className="text-[11px] text-slate-500">Jatuh Tempo</div>
                    <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatDateLongId(alert.dueDate)}
                    </div>
                  </div>
                  <button
                    onClick={() => onRenewAlert(alert)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-100 hover:bg-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <CalendarCheck className="w-4 h-4" />
                    Catat Perpanjangan
                  </button>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="p-10 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-900">
                Tidak ada jadwal yang sesuai filter saat ini
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Ubah filter di atas untuk melihat seluruh kewajiban pajak dan uji KIR armada.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
