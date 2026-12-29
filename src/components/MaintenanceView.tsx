import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { MaintenanceRecord, MaintenanceType, Vehicle } from '../types';
import { MAINTENANCE_TYPES } from '../types';
import { formatDateId, formatNumber, formatRupiah } from '../lib/utils';

interface MaintenanceViewProps {
  vehicles: Vehicle[];
  records: MaintenanceRecord[];
  onAddRecord: () => void;
  onEditRecord: (record: MaintenanceRecord) => void;
  onDeleteRecord: (record: MaintenanceRecord) => void;
}

export function MaintenanceView({
  vehicles,
  records,
  onAddRecord,
  onEditRecord,
  onDeleteRecord,
}: MaintenanceViewProps) {
  const [typeFilter, setTypeFilter] = useState<'Semua' | MaintenanceType>('Semua');
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .filter((m) => {
        if (typeFilter !== 'Semua' && m.recordType !== typeFilter) return false;
        if (vehicleFilter !== 'ALL' && m.vehicleId !== vehicleFilter) return false;
        if (!q) return true;
        return (
          m.plateNumber.toLowerCase().includes(q) ||
          m.sppgUnit.toLowerCase().includes(q) ||
          m.workshopOrAgency.toLowerCase().includes(q) ||
          m.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [records, typeFilter, vehicleFilter, search]);

  const totalCost = useMemo(
    () => filtered.reduce((sum, m) => sum + m.cost, 0),
    [filtered]
  );

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-r from-indigo-50/75 via-white to-amber-50/75 border border-indigo-200/70 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari bengkel, instansi, catatan..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 focus:bg-white"
            />
          </div>

          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            aria-label="Filter kendaraan"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          >
            <option value="ALL">Semua Mobil</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plateNumber} — {v.sppgUnit}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-50/90 border border-indigo-100 rounded-lg">
            {(['Semua', ...MAINTENANCE_TYPES] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === t
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-indigo-800 hover:bg-white/70'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={onAddRecord}
          disabled={vehicles.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-700 hover:to-teal-700 disabled:opacity-50 rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Catat Servis / KIR
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white/90 border border-slate-200/90 rounded-lg text-sm">
        <span className="text-slate-600 tabular-nums">
          Total <strong className="text-indigo-700">{filtered.length}</strong> riwayat servis & KIR
        </span>
        <span className="text-slate-600">
          Akumulasi biaya:{' '}
          <strong className="font-mono text-indigo-800 tabular-nums">
            {formatRupiah(totalCost)}
          </strong>
        </span>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gradient-to-r from-indigo-50 to-amber-50/70 text-xs font-semibold text-slate-600 border-b border-indigo-100">
              <tr>
                <th className="text-left px-5 py-3">Tanggal</th>
                <th className="text-left px-5 py-3">Mobil & SPPG</th>
                <th className="text-left px-5 py-3">Jenis & Status</th>
                <th className="text-left px-5 py-3">Bengkel / Instansi</th>
                <th className="text-right px-5 py-3">Odometer</th>
                <th className="text-left px-5 py-3">Jadwal Berikutnya</th>
                <th className="text-right px-5 py-3">Biaya</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => (
                <tr key={m.id} className="hover:bg-indigo-50/35 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                    {formatDateId(m.date)}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {m.plateNumber}
                    </div>
                    <div className="text-xs text-slate-500">{m.sppgUnit}</div>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="text-xs font-medium text-slate-900">{m.recordType}</div>
                    <div
                      className={`text-[11px] font-medium ${
                        m.resultStatus === 'Lulus' || m.resultStatus === 'Selesai'
                          ? 'text-emerald-700'
                          : m.resultStatus === 'Perlu Perbaikan'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {m.resultStatus}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="text-xs text-slate-800">{m.workshopOrAgency || '-'}</div>
                    <div className="text-xs text-slate-500 max-w-[240px] truncate">
                      {m.notes || '-'}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {formatNumber(m.odometer)} km
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-xs">
                    <div className="font-mono text-slate-800 tabular-nums">
                      {m.nextDueDate ? formatDateId(m.nextDueDate) : '-'}
                    </div>
                    {m.nextDueOdometer > 0 && (
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatNumber(m.nextDueOdometer)} km
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs font-bold text-indigo-800 tabular-nums whitespace-nowrap">
                    {formatRupiah(m.cost)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => onEditRecord(m)}
                        title="Edit Riwayat"
                        className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteRecord(m)}
                        title="Hapus Riwayat"
                        className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                    {vehicles.length === 0
                      ? 'Tambahkan mobil operasional terlebih dahulu sebelum mencatat riwayat servis atau KIR.'
                      : 'Belum ada riwayat servis atau uji KIR yang sesuai filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
