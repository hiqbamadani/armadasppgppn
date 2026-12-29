import { useMemo, useState } from 'react';
import { Pencil, Plus, ReceiptText, Search, Trash2, Wrench } from 'lucide-react';
import type { Expense, MaintenanceRecord, Vehicle, VehicleStatus } from '../types';
import { VEHICLE_STATUSES } from '../types';
import {
  formatDateId,
  formatNumber,
  formatRupiah,
  getCategoryColor,
  getDaysUntil,
  getUrgencyColorClass,
  getUrgencyDaysText,
  getUrgencyLevel,
} from '../lib/utils';

interface VehiclesViewProps {
  vehicles: Vehicle[];
  expenses: Expense[];
  maintenance: MaintenanceRecord[];
  canDelete?: boolean;
  onAddVehicle: () => void;
  onEditVehicle: (vehicle: Vehicle) => void;
  onDeleteVehicle: (vehicle: Vehicle) => void;
  onAddExpenseFor: (vehicle: Vehicle) => void;
  onAddMaintenanceFor: (vehicle: Vehicle) => void;
}

export function VehiclesView({
  vehicles,
  expenses,
  maintenance,
  canDelete = true,
  onAddVehicle,
  onEditVehicle,
  onDeleteVehicle,
  onAddExpenseFor,
  onAddMaintenanceFor,
}: VehiclesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | VehicleStatus>('Semua');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (statusFilter !== 'Semua' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.plateNumber.toLowerCase().includes(q) ||
        v.brandModel.toLowerCase().includes(q) ||
        v.sppgUnit.toLowerCase().includes(q) ||
        v.picName.toLowerCase().includes(q)
      );
    });
  }, [vehicles, search, statusFilter]);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedId) || null,
    [vehicles, selectedId]
  );

  const totalCostByVehicle = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.vehicleId, (map.get(e.vehicleId) || 0) + e.amount);
    }
    return map;
  }, [expenses]);

  const renderDueText = (isoDate: string, required = true) => {
    if (!required || !isoDate) return <span className="text-slate-400">Tidak wajib</span>;
    const days = getDaysUntil(isoDate);
    const urgency = getUrgencyLevel(days);
    return (
      <div>
        <div className="font-mono text-xs text-slate-900 tabular-nums">
          {formatDateId(isoDate)}
        </div>
        <div className={`text-[11px] font-medium ${getUrgencyColorClass(urgency)}`}>
          {getUrgencyDaysText(days)}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari plat, unit SPPG, PIC..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-teal-50/90 border border-teal-100 rounded-lg">
            {(['Semua', ...VEHICLE_STATUSES] as const).map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === status
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-teal-800 hover:bg-white/70'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={onAddVehicle}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Mobil
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gradient-to-r from-teal-50 to-sky-50/80 text-xs font-semibold text-slate-600 border-b border-teal-100">
              <tr>
                <th className="text-left px-5 py-3">Kendaraan</th>
                <th className="text-left px-5 py-3">Dapur SPPG & PIC</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-right px-5 py-3">Odometer</th>
                <th className="text-left px-5 py-3">Pajak Tahunan</th>
                <th className="text-left px-5 py-3">Uji KIR</th>
                <th className="text-right px-5 py-3">Total Biaya</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((v) => {
                const totalCost = totalCostByVehicle.get(v.id) || 0;
                const isSelected = selectedId === v.id;
                return (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedId(isSelected ? null : v.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/75' : 'hover:bg-teal-50/35'
                    }`}
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">
                        {v.plateNumber}
                      </div>
                      <div className="text-xs text-slate-500">
                        {v.brandModel} · {v.year} · {v.vehicleType}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-medium text-slate-800 text-xs">{v.sppgUnit}</div>
                      <div className="text-xs text-slate-500">
                        PIC: {v.picName}
                        {v.picPhone ? ` · ${v.picPhone}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-xs font-medium">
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
                      {renderDueText(v.taxAnnualDue, true)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {renderDueText(v.kirDue, v.kirRequired)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs font-bold text-teal-800 tabular-nums whitespace-nowrap">
                      {formatRupiah(totalCost)}
                    </td>
                    <td
                      className="px-5 py-3.5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onAddExpenseFor(v)}
                          title="Catat Pengeluaran"
                          className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                        >
                          <ReceiptText className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onAddMaintenanceFor(v)}
                          title="Catat Servis / KIR"
                          className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Wrench className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onEditVehicle(v)}
                          title="Edit Mobil"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {canDelete && (
                          <button
                            onClick={() => onDeleteVehicle(v)}
                            title="Hapus Mobil"
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                    {vehicles.length === 0
                      ? 'Belum ada data mobil operasional terdaftar.'
                      : 'Tidak ada mobil yang cocok dengan filter pencarian.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Vehicle Detail Panel */}
      {selectedVehicle && (
        <div className="bg-gradient-to-br from-teal-50/50 via-white to-sky-50/40 border border-teal-200/80 rounded-xl p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-teal-100">
            <div>
              <h3 className="text-lg font-bold text-teal-900 font-mono">
                {selectedVehicle.plateNumber}
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                {selectedVehicle.brandModel} · {selectedVehicle.year} ·{' '}
                {selectedVehicle.vehicleType} · Dipinjam oleh {selectedVehicle.sppgUnit}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onAddExpenseFor(selectedVehicle)}
                className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
              >
                + Pengeluaran
              </button>
              <button
                onClick={() => onAddMaintenanceFor(selectedVehicle)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                + Servis / KIR
              </button>
              <button
                onClick={() => onEditVehicle(selectedVehicle)}
                className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                Edit Data
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 py-5 border-b border-slate-100 text-sm">
            <div>
              <div className="text-xs text-slate-500">Tanggal Pinjam</div>
              <div className="font-mono text-slate-900 mt-1">
                {formatDateId(selectedVehicle.loanDate)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Pajak 5 Tahunan (STNK)</div>
              <div className="mt-1">{renderDueText(selectedVehicle.tax5YearDue, true)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Penanggung Jawab</div>
              <div className="text-slate-900 mt-1">{selectedVehicle.picName}</div>
              <div className="text-xs text-slate-500 font-mono">
                {selectedVehicle.picPhone || '-'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Catatan Unit</div>
              <div className="text-slate-700 text-xs mt-1 leading-relaxed">
                {selectedVehicle.notes || 'Tidak ada catatan khusus.'}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-8 pt-5">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 mb-3">
                Pengeluaran Terbaru Unit Ini
              </h4>
              <div className="divide-y divide-slate-100 text-xs">
                {expenses
                  .filter((e) => e.vehicleId === selectedVehicle.id)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 5)
                  .map((e) => {
                    const catColor = getCategoryColor(e.category);
                    return (
                    <div key={e.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className={`font-semibold inline-flex items-center gap-1.5 ${catColor.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${catColor.bar}`} />
                          {e.category}
                        </div>
                        <div className="text-slate-500 truncate">
                          {formatDateId(e.date)} · {e.description || e.vendor || '-'}
                        </div>
                      </div>
                      <div className="font-mono font-bold text-teal-800 tabular-nums whitespace-nowrap">
                        {formatRupiah(e.amount)}
                      </div>
                    </div>
                    );
                  })}
                {expenses.filter((e) => e.vehicleId === selectedVehicle.id).length === 0 && (
                  <p className="py-3 text-slate-500">Belum ada pengeluaran untuk unit ini.</p>
                )}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-slate-900 mb-3">
                Riwayat Servis & KIR Unit Ini
              </h4>
              <div className="divide-y divide-slate-100 text-xs">
                {maintenance
                  .filter((m) => m.vehicleId === selectedVehicle.id)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 5)
                  .map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800">
                          {m.recordType} · {m.resultStatus}
                        </div>
                        <div className="text-slate-500 truncate">
                          {formatDateId(m.date)} · {m.workshopOrAgency || '-'}
                        </div>
                      </div>
                      <div className="font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(m.cost)}
                      </div>
                    </div>
                  ))}
                {maintenance.filter((m) => m.vehicleId === selectedVehicle.id).length === 0 && (
                  <p className="py-3 text-slate-500">Belum ada riwayat servis atau KIR.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
