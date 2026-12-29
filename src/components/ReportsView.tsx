import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Fuel,
  Wallet,
  Wrench,
} from 'lucide-react';
import type {
  ComplianceAlert,
  Expense,
  MaintenanceRecord,
  Vehicle,
} from '../types';
import { EXPENSE_CATEGORIES } from '../types';
import {
  formatCompactRupiah,
  formatDateId,
  formatMonthLabel,
  formatRupiah,
  getCategoryColor,
  getCurrentMonthKey,
  buildMonthOptions,
} from '../lib/utils';
import { exportMonthlyReportToExcel } from '../lib/excel';

interface ReportsViewProps {
  vehicles: Vehicle[];
  expenses: Expense[];
  maintenance: MaintenanceRecord[];
  alerts: ComplianceAlert[];
  onExportSuccess: (filename: string) => void;
}

type ChartMode = 'vehicle' | 'category';
type DetailTab = 'all' | 'bbm' | 'service' | 'tax' | 'other';

export function ReportsView({
  vehicles,
  expenses,
  maintenance,
  alerts,
  onExportSuccess,
}: ReportsViewProps) {
  const monthOptions = useMemo(() => buildMonthOptions(18), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [sppgFilter, setSppgFilter] = useState<string>('ALL');
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL');
  const [chartMode, setChartMode] = useState<ChartMode>('vehicle');
  const [detailTab, setDetailTab] = useState<DetailTab>('all');

  const sppgUnits = useMemo(() => {
    const set = new Set<string>();
    for (const v of vehicles) set.add(v.sppgUnit);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [vehicles]);

  const vehiclesInSppg = useMemo(
    () => (sppgFilter === 'ALL' ? vehicles : vehicles.filter((v) => v.sppgUnit === sppgFilter)),
    [vehicles, sppgFilter]
  );

  const scopedVehicles = useMemo(() => {
    if (vehicleFilter === 'ALL') return vehiclesInSppg;
    return vehiclesInSppg.filter((v) => v.id === vehicleFilter);
  }, [vehiclesInSppg, vehicleFilter]);

  const scopedVehicleIds = useMemo(
    () => new Set(scopedVehicles.map((v) => v.id)),
    [scopedVehicles]
  );

  const scopedExpenses = useMemo(
    () => expenses.filter((e) => scopedVehicleIds.has(e.vehicleId)),
    [expenses, scopedVehicleIds]
  );

  const scopedMaintenance = useMemo(
    () => maintenance.filter((m) => scopedVehicleIds.has(m.vehicleId)),
    [maintenance, scopedVehicleIds]
  );

  const scopedAlerts = useMemo(
    () => alerts.filter((a) => scopedVehicleIds.has(a.vehicleId)),
    [alerts, scopedVehicleIds]
  );

  const monthExpenses = useMemo(
    () =>
      scopedExpenses
        .filter((e) => e.monthKey === selectedMonth)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [scopedExpenses, selectedMonth]
  );

  const monthMaintenance = useMemo(
    () => scopedMaintenance.filter((m) => m.date.startsWith(selectedMonth)),
    [scopedMaintenance, selectedMonth]
  );

  const totals = useMemo(() => {
    const sumCat = (cat: Expense['category']) =>
      monthExpenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);

    const bbm = sumCat('BBM');
    const service = sumCat('Servis & Perbaikan');
    const parts = sumCat('Suku Cadang & Ban');
    const tol = sumCat('Tol & Parkir');
    const tax = sumCat('Pajak & STNK');
    const kir = sumCat('Uji KIR');
    const other = sumCat('Lainnya');
    const grandTotal = monthExpenses.reduce((s, e) => s + e.amount, 0);

    return {
      bbm,
      service,
      parts,
      serviceAndParts: service + parts,
      tol,
      taxAndKir: tax + kir,
      other,
      otherOps: tol + tax + kir + other,
      grandTotal,
    };
  }, [monthExpenses]);

  const recapRows = useMemo(() => {
    return scopedVehicles
      .map((v) => {
        const vExp = monthExpenses.filter((e) => e.vehicleId === v.id);
        const sumCat = (cat: Expense['category']) =>
          vExp.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);
        const bbm = sumCat('BBM');
        const service = sumCat('Servis & Perbaikan');
        const parts = sumCat('Suku Cadang & Ban');
        const tol = sumCat('Tol & Parkir');
        const taxKir = sumCat('Pajak & STNK') + sumCat('Uji KIR');
        const other = sumCat('Lainnya');
        const total = vExp.reduce((s, e) => s + e.amount, 0);
        const maintCount = monthMaintenance.filter((m) => m.vehicleId === v.id).length;

        return {
          vehicle: v,
          bbm,
          service,
          parts,
          tol,
          taxKir,
          other,
          total,
          txCount: vExp.length,
          maintCount,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [scopedVehicles, monthExpenses, monthMaintenance]);

  const vehicleChartData = useMemo(() => {
    return recapRows.map((row) => ({
      name: row.vehicle.plateNumber,
      BBM: row.bbm,
      Service: row.service,
      'Perawatan & Suku Cadang': row.parts,
      Lainnya: row.tol + row.taxKir + row.other,
    }));
  }, [recapRows]);

  const categoryChartData = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => ({
      name: cat.replace(' & ', '/'),
      rawCategory: cat,
      total: monthExpenses
        .filter((e) => e.category === cat)
        .reduce((sum, e) => sum + e.amount, 0),
    })).filter((item) => item.total > 0);
  }, [monthExpenses]);

  const filteredDetailExpenses = useMemo(() => {
    return monthExpenses.filter((e) => {
      if (detailTab === 'bbm') return e.category === 'BBM';
      if (detailTab === 'service') {
        return e.category === 'Servis & Perbaikan' || e.category === 'Suku Cadang & Ban';
      }
      if (detailTab === 'tax') {
        return e.category === 'Pajak & STNK' || e.category === 'Uji KIR';
      }
      if (detailTab === 'other') {
        return e.category === 'Tol & Parkir' || e.category === 'Lainnya';
      }
      return true;
    });
  }, [monthExpenses, detailTab]);

  const handleSppgChange = (nextSppg: string) => {
    setSppgFilter(nextSppg);
    setVehicleFilter('ALL');
  };

  const handleDownloadFullExcel = () => {
    let filterLabel = 'Semua Armada';
    if (vehicleFilter !== 'ALL') {
      const target = scopedVehicles[0];
      filterLabel = target ? target.plateNumber : 'Satu Armada';
    } else if (sppgFilter !== 'ALL') {
      filterLabel = sppgFilter;
    }

    const filename = exportMonthlyReportToExcel({
      monthKey: selectedMonth,
      filterLabel,
      vehicles: scopedVehicles,
      expenses: scopedExpenses,
      maintenance: scopedMaintenance,
      alerts: scopedAlerts,
    });
    onExportSuccess(filename);
  };

  const handleDownloadVehicleExcel = (vehicle: Vehicle) => {
    const filename = exportMonthlyReportToExcel({
      monthKey: selectedMonth,
      filterLabel: vehicle.plateNumber,
      vehicles: [vehicle],
      expenses: expenses.filter((e) => e.vehicleId === vehicle.id),
      maintenance: maintenance.filter((m) => m.vehicleId === vehicle.id),
      alerts: alerts.filter((a) => a.vehicleId === vehicle.id),
    });
    onExportSuccess(filename);
  };

  const pct = (part: number) =>
    totals.grandTotal > 0 ? `${Math.round((part / totals.grandTotal) * 100)}%` : '0%';

  return (
    <div className="space-y-6">
      {/* Controls & Download CTA */}
      <div className="bg-gradient-to-r from-white via-teal-50/40 to-sky-50/40 border border-teal-200/80 rounded-xl p-5 flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 max-w-3xl">
          <div>
            <label htmlFor="report-month" className="block text-xs font-semibold text-slate-600 mb-1">
              Periode Bulan
            </label>
            <select
              id="report-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              {monthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-sppg" className="block text-xs font-semibold text-slate-600 mb-1">
              Unit Dapur SPPG
            </label>
            <select
              id="report-sppg"
              value={sppgFilter}
              onChange={(e) => handleSppgChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              <option value="ALL">Semua Unit SPPG</option>
              {sppgUnits.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-vehicle" className="block text-xs font-semibold text-slate-600 mb-1">
              Mobil Operasional
            </label>
            <select
              id="report-vehicle"
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              <option value="ALL">Semua Mobil ({vehiclesInSppg.length})</option>
              {vehiclesInSppg.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plateNumber} — {v.brandModel}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          onClick={handleDownloadFullExcel}
          disabled={scopedVehicles.length === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Unduh Laporan Excel (.xlsx)
        </button>
      </div>

      {/* Color-Coded BBM / Service / Maintenance / Total KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-teal-50 via-white to-emerald-50 border border-teal-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-teal-800">Total Pengeluaran Bulanan</p>
            <div className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatCompactRupiah(totals.grandTotal)}
          </p>
          <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
            {formatRupiah(totals.grandTotal)} · {monthExpenses.length} transaksi
          </p>
        </div>

        <div className="bg-gradient-to-br from-sky-50 via-white to-cyan-50 border border-sky-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-sky-800">Biaya BBM</p>
            <div className="w-9 h-9 rounded-lg bg-sky-500 text-white flex items-center justify-center shrink-0">
              <Fuel className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-sky-700 tabular-nums mt-2">
            {formatCompactRupiah(totals.bbm)}
          </p>
          <p className="text-xs text-slate-600 mt-1 tabular-nums">
            {formatRupiah(totals.bbm)} · {pct(totals.bbm)} dari total
          </p>
        </div>

        <div className="bg-gradient-to-br from-amber-50 via-white to-orange-50 border border-amber-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-amber-800">Service & Perawatan</p>
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-amber-700 tabular-nums mt-2">
            {formatCompactRupiah(totals.serviceAndParts)}
          </p>
          <p className="text-xs text-slate-600 mt-1 tabular-nums">
            Service {formatCompactRupiah(totals.service)} · Suku cadang {formatCompactRupiah(totals.parts)}
          </p>
        </div>

        <div className="bg-gradient-to-br from-indigo-50 via-white to-violet-50 border border-indigo-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-indigo-800">Pajak, KIR & Operasional Lain</p>
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-indigo-700 tabular-nums mt-2">
            {formatCompactRupiah(totals.otherOps)}
          </p>
          <p className="text-xs text-slate-600 mt-1 tabular-nums">
            Pajak/KIR {formatCompactRupiah(totals.taxAndKir)} · Tol & lain {formatCompactRupiah(totals.tol + totals.other)}
          </p>
        </div>
      </div>

      {/* Vibrant Stacked / Category Chart */}
      <div className="bg-white border border-indigo-200/80 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {chartMode === 'vehicle'
                ? `Perbandingan Biaya BBM, Service & Perawatan per Mobil (${formatMonthLabel(selectedMonth)})`
                : `Pengeluaran per Kategori (${formatMonthLabel(selectedMonth)})`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {chartMode === 'vehicle'
                ? 'Rincian proporsi biaya operasional tiap kendaraan dalam warna berbeda'
                : 'Akumulasi seluruh transaksi berdasarkan kategori biaya'}
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            <button
              onClick={() => setChartMode('vehicle')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                chartMode === 'vehicle'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per Mobil
            </button>
            <button
              onClick={() => setChartMode('category')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                chartMode === 'category'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per Kategori
            </button>
          </div>
        </div>

        {totals.grandTotal === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 border-t border-slate-100">
            Belum ada data pengeluaran untuk periode {formatMonthLabel(selectedMonth)}.
          </div>
        ) : chartMode === 'vehicle' ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={vehicleChartData}
              margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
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
                cursor={{ fill: '#f8fafc' }}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
                itemStyle={{ color: '#e2e8f0' }}
                labelStyle={{ color: '#ffffff', fontWeight: 700, marginBottom: '4px' }}
                formatter={(value, name) => [formatRupiah(Number(value) || 0), String(name)]}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar dataKey="BBM" stackId="a" fill="#0ea5e9" maxBarSize={58} />
              <Bar dataKey="Service" stackId="a" fill="#6366f1" maxBarSize={58} />
              <Bar
                dataKey="Perawatan & Suku Cadang"
                stackId="a"
                fill="#f59e0b"
                maxBarSize={58}
              />
              <Bar
                dataKey="Lainnya"
                stackId="a"
                fill="#10b981"
                radius={[8, 8, 0, 0]}
                maxBarSize={58}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={categoryChartData}
              margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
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
                cursor={{ fill: '#f8fafc' }}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
                itemStyle={{ color: '#e2e8f0' }}
                labelStyle={{ color: '#ffffff', fontWeight: 700, marginBottom: '2px' }}
                formatter={(value) => [formatRupiah(Number(value) || 0), 'Total']}
              />
              <Bar dataKey="total" radius={[8, 8, 0, 0]} maxBarSize={60}>
                {categoryChartData.map((entry) => (
                  <Cell
                    key={`cat-${entry.rawCategory}`}
                    fill={getCategoryColor(entry.rawCategory).hex}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Recap Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-gradient-to-r from-white via-sky-50/30 to-indigo-50/30">
          <h2 className="text-base font-semibold text-slate-900">
            Rekapitulasi Biaya per Mobil Operasional
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            File Excel (.xlsx) mencakup 5 sheet: Ringkasan Bulanan, Rincian BBM, Perawatan & Service, Semua Transaksi, dan Jadwal Pajak & KIR.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 whitespace-nowrap">Mobil & Unit SPPG</th>
                <th className="text-right px-3 py-3 whitespace-nowrap text-sky-700">Biaya BBM</th>
                <th className="text-right px-3 py-3 whitespace-nowrap text-indigo-700">Biaya Service</th>
                <th className="text-right px-3 py-3 whitespace-nowrap text-amber-700">Perawatan & Suku Cadang</th>
                <th className="text-right px-3 py-3 whitespace-nowrap text-teal-700">Tol & Parkir</th>
                <th className="text-right px-3 py-3 whitespace-nowrap text-rose-700">Pajak & KIR</th>
                <th className="text-right px-3 py-3 whitespace-nowrap text-emerald-700">Lainnya</th>
                <th className="text-right px-4 py-3 whitespace-nowrap">Total Bulan Ini</th>
                <th className="text-right px-4 py-3 whitespace-nowrap">Excel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recapRows.map((row) => (
                <tr key={row.vehicle.id} className="hover:bg-sky-50/35 transition-colors">
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="font-mono font-bold text-slate-900">
                      {row.vehicle.plateNumber}
                    </div>
                    <div className="text-slate-500">
                      {row.vehicle.sppgUnit} · {row.txCount} transaksi
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-sky-800 whitespace-nowrap">
                    {formatRupiah(row.bbm)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-indigo-800 whitespace-nowrap">
                    {formatRupiah(row.service)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-amber-800 whitespace-nowrap">
                    {formatRupiah(row.parts)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-teal-800 whitespace-nowrap">
                    {formatRupiah(row.tol)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-rose-800 whitespace-nowrap">
                    {formatRupiah(row.taxKir)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-emerald-800 whitespace-nowrap">
                    {formatRupiah(row.other)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                    {formatRupiah(row.total)}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <button
                      onClick={() => handleDownloadVehicleExcel(row.vehicle)}
                      title={`Unduh Excel khusus ${row.vehicle.plateNumber}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 bg-teal-100 hover:bg-teal-200 rounded-md transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      .xlsx
                    </button>
                  </td>
                </tr>
              ))}
              {recapRows.length > 0 && (
                <tr className="bg-gradient-to-r from-teal-50 via-sky-50 to-indigo-50 font-bold border-t border-teal-200">
                  <td className="px-4 py-3.5 text-slate-900">TOTAL KESELURUHAN</td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-sky-900 whitespace-nowrap">
                    {formatRupiah(totals.bbm)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-indigo-900 whitespace-nowrap">
                    {formatRupiah(totals.service)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-amber-900 whitespace-nowrap">
                    {formatRupiah(totals.parts)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-teal-900 whitespace-nowrap">
                    {formatRupiah(totals.tol)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-rose-900 whitespace-nowrap">
                    {formatRupiah(totals.taxAndKir)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-emerald-900 whitespace-nowrap">
                    {formatRupiah(totals.other)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-teal-900 whitespace-nowrap">
                    {formatRupiah(totals.grandTotal)}
                  </td>
                  <td className="px-4 py-3.5 text-right text-[11px] text-slate-600">
                    {monthExpenses.length} trx
                  </td>
                </tr>
              )}
              {recapRows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada kendaraan untuk dibuatkan rekapitulasi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Line-item Preview Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Rincian Transaksi {formatMonthLabel(selectedMonth)}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pratinjau baris biaya BBM, service, dan perawatan sebelum mengunduh Excel
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'bbm', label: 'BBM' },
                { id: 'service', label: 'Service & Perawatan' },
                { id: 'tax', label: 'Pajak & KIR' },
                { id: 'other', label: 'Lainnya' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setDetailTab(tab.id)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  detailTab === tab.id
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
          <table className="w-full text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3">Tanggal</th>
                <th className="text-left px-5 py-3">Mobil & SPPG</th>
                <th className="text-left px-5 py-3">Kategori</th>
                <th className="text-left px-5 py-3">Vendor / Nota</th>
                <th className="text-left px-5 py-3">Keterangan</th>
                <th className="text-right px-5 py-3">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDetailExpenses.map((e) => {
                const catColor = getCategoryColor(e.category);
                return (
                  <tr key={e.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-5 py-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateId(e.date)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{e.plateNumber}</div>
                      <div className="text-slate-500">{e.sppgUnit}</div>
                    </td>
                    <td className={`px-5 py-3 font-semibold whitespace-nowrap ${catColor.text}`}>
                      {e.category}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="text-slate-800">{e.vendor || '-'}</div>
                      <div className="font-mono text-[11px] text-slate-500">{e.receiptNo || '-'}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600 max-w-[260px] truncate">
                      {e.description || '-'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(e.amount)}
                    </td>
                  </tr>
                );
              })}
              {filteredDetailExpenses.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                    Tidak ada transaksi pada kategori dan periode yang dipilih.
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
