import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Expense, ExpenseCategory, Vehicle } from '../types';
import { EXPENSE_CATEGORIES } from '../types';
import {
  buildMonthOptions,
  formatDateId,
  formatNumber,
  formatRupiah,
  getCategoryColor,
} from '../lib/utils';

interface ExpensesViewProps {
  vehicles: Vehicle[];
  expenses: Expense[];
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}

export function ExpensesView({
  vehicles,
  expenses,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const monthOptions = useMemo(() => buildMonthOptions(12), []);
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ExpenseCategory>('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (monthFilter !== 'ALL' && e.monthKey !== monthFilter) return false;
        if (vehicleFilter !== 'ALL' && e.vehicleId !== vehicleFilter) return false;
        if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          e.plateNumber.toLowerCase().includes(q) ||
          e.sppgUnit.toLowerCase().includes(q) ||
          e.vendor.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.receiptNo.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, monthFilter, vehicleFilter, categoryFilter, search]);

  const totalFiltered = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered]
  );

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="bg-gradient-to-r from-sky-50/80 via-white to-teal-50/80 border border-sky-200/70 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari vendor, nota, keterangan..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 focus:bg-white"
            />
          </div>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter bulan"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          >
            <option value="ALL">Semua Bulan</option>
            {monthOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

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

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | ExpenseCategory)}
            aria-label="Filter kategori"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          >
            <option value="ALL">Semua Kategori</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onAddExpense}
          disabled={vehicles.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 disabled:opacity-50 rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Catat Pengeluaran
        </button>
      </div>

      {/* Inline summary line */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white/90 border border-slate-200/90 rounded-lg text-sm">
        <span className="text-slate-600 tabular-nums">
          Menampilkan <strong className="text-sky-700">{filtered.length}</strong> transaksi
        </span>
        <span className="text-slate-600">
          Total sesuai filter:{' '}
          <strong className="font-mono text-teal-800 tabular-nums">
            {formatRupiah(totalFiltered)}
          </strong>
        </span>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gradient-to-r from-sky-50 to-teal-50/70 text-xs font-semibold text-slate-600 border-b border-sky-100">
              <tr>
                <th className="text-left px-5 py-3">Tanggal</th>
                <th className="text-left px-5 py-3">Mobil & SPPG</th>
                <th className="text-left px-5 py-3">Kategori</th>
                <th className="text-left px-5 py-3">Vendor / Nota</th>
                <th className="text-left px-5 py-3">Keterangan</th>
                <th className="text-right px-5 py-3">Odometer</th>
                <th className="text-right px-5 py-3">Nominal</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((e) => {
                const catColor = getCategoryColor(e.category);
                return (
                <tr key={e.id} className="hover:bg-sky-50/40 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                    {formatDateId(e.date)}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="font-mono text-xs font-bold text-slate-900">
                      {e.plateNumber}
                    </div>
                    <div className="text-xs text-slate-500">{e.sppgUnit}</div>
                  </td>
                  <td className="px-5 py-3.5 text-xs font-semibold whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1.5 ${catColor.text}`}>
                      <span className={`w-2 h-2 rounded-full ${catColor.bar}`} />
                      {e.category}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="text-xs text-slate-800">{e.vendor || '-'}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {e.receiptNo || '-'}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600 max-w-[240px] truncate">
                    {e.description || '-'}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {formatNumber(e.odometer)} km
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs font-bold text-teal-800 tabular-nums whitespace-nowrap">
                    {formatRupiah(e.amount)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => onEditExpense(e)}
                        title="Edit Pengeluaran"
                        className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteExpense(e)}
                        title="Hapus Pengeluaran"
                        className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                    {vehicles.length === 0
                      ? 'Tambahkan mobil operasional terlebih dahulu sebelum mencatat pengeluaran.'
                      : 'Belum ada transaksi pengeluaran yang sesuai filter.'}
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
