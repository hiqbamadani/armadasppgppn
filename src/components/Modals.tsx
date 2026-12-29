import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type {
  ComplianceAlert,
  Expense,
  ExpenseCategory,
  MaintenanceRecord,
  MaintenanceStatus,
  MaintenanceType,
  Vehicle,
  VehicleStatus,
  VehicleType,
} from '../types';
import {
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  PATTERNS,
  VEHICLE_STATUSES,
  VEHICLE_TYPES,
} from '../types';
import {
  addMonthsToIso,
  getNextDueSuggestion,
  getTodayIso,
  sanitizePlateNumber,
} from '../lib/utils';

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl max-h-[90vh] bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600';
const labelCls = 'block text-xs font-medium text-slate-700 mb-1';

// --- Vehicle Modal ---
export interface VehicleFormData {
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
}

export function VehicleModal({
  initial,
  saving,
  onClose,
  onSave,
}: {
  initial: Vehicle | null;
  saving: boolean;
  onClose: () => void;
  onSave: (data: VehicleFormData) => Promise<void>;
}) {
  const today = getTodayIso();
  const [plateNumber, setPlateNumber] = useState(initial?.plateNumber || '');
  const [brandModel, setBrandModel] = useState(initial?.brandModel || '');
  const [year, setYear] = useState(String(initial?.year || new Date().getFullYear()));
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    initial?.vehicleType || 'Blind Van'
  );
  const [sppgUnit, setSppgUnit] = useState(initial?.sppgUnit || '');
  const [picName, setPicName] = useState(initial?.picName || '');
  const [picPhone, setPicPhone] = useState(initial?.picPhone || '');
  const [loanDate, setLoanDate] = useState(initial?.loanDate || today);
  const [status, setStatus] = useState<VehicleStatus>(initial?.status || 'Aktif');
  const [odometer, setOdometer] = useState(String(initial?.odometer ?? 0));
  const [taxAnnualDue, setTaxAnnualDue] = useState(
    initial?.taxAnnualDue || addMonthsToIso(today, 12)
  );
  const [tax5YearDue, setTax5YearDue] = useState(
    initial?.tax5YearDue || addMonthsToIso(today, 60)
  );
  const [kirRequired, setKirRequired] = useState<boolean>(initial?.kirRequired ?? true);
  const [kirDue, setKirDue] = useState(
    initial?.kirDue || addMonthsToIso(today, 6)
  );
  const [notes, setNotes] = useState(initial?.notes || '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPlate = sanitizePlateNumber(plateNumber);
    if (cleanPlate.length < 3 || !PATTERNS.plateNumber.test(cleanPlate)) {
      setError('Plat nomor minimal 3 karakter (huruf kapital, angka, spasi, atau tanda hubung).');
      return;
    }
    const cleanBrand = brandModel.trim().slice(0, FIELD_LIMITS.brandModel);
    if (cleanBrand.length < 2) {
      setError('Merk / model kendaraan wajib diisi minimal 2 karakter.');
      return;
    }
    const parsedYear = Number.parseInt(year, 10);
    if (
      Number.isNaN(parsedYear) ||
      parsedYear < FIELD_LIMITS.minYear ||
      parsedYear > FIELD_LIMITS.maxYear
    ) {
      setError(`Tahun kendaraan harus antara ${FIELD_LIMITS.minYear} dan ${FIELD_LIMITS.maxYear}.`);
      return;
    }
    const cleanSppg = sppgUnit.trim().slice(0, FIELD_LIMITS.sppgUnit);
    if (cleanSppg.length < 2) {
      setError('Unit dapur SPPG peminjam wajib diisi.');
      return;
    }
    const cleanPic = picName.trim().slice(0, FIELD_LIMITS.picName);
    if (cleanPic.length < 1) {
      setError('Nama PIC / penanggung jawab wajib diisi.');
      return;
    }
    const parsedOdo = Number(odometer);
    if (Number.isNaN(parsedOdo) || parsedOdo < 0 || parsedOdo > FIELD_LIMITS.maxOdometer) {
      setError('Nilai odometer tidak valid.');
      return;
    }
    if (!PATTERNS.isoDate.test(loanDate) || !PATTERNS.isoDate.test(taxAnnualDue) || !PATTERNS.isoDate.test(tax5YearDue)) {
      setError('Pastikan seluruh tanggal pinjam dan pajak terisi lengkap.');
      return;
    }
    if (kirRequired && !PATTERNS.isoDate.test(kirDue)) {
      setError('Tanggal jatuh tempo Uji KIR wajib diisi jika kendaraan wajib KIR.');
      return;
    }

    await onSave({
      plateNumber: cleanPlate,
      brandModel: cleanBrand,
      year: parsedYear,
      vehicleType,
      sppgUnit: cleanSppg,
      picName: cleanPic,
      picPhone: picPhone.trim().slice(0, FIELD_LIMITS.picPhone),
      loanDate,
      status,
      odometer: Math.round(parsedOdo),
      taxAnnualDue,
      tax5YearDue,
      kirRequired,
      kirDue: kirRequired ? kirDue : '',
      notes: notes.trim().slice(0, FIELD_LIMITS.vehicleNotes),
    });
  };

  return (
    <ModalShell
      title={initial ? 'Edit Data Mobil Operasional' : 'Tambah Mobil Operasional'}
      subtitle="Lengkapi informasi kendaraan yang dipinjamkan ke dapur SPPG serta jadwal pajak dan KIR."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Plat Nomor *</label>
            <input
              type="text"
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
              maxLength={FIELD_LIMITS.plateNumber}
              placeholder="Contoh: D 8412 SPG"
              className={`${inputCls} font-mono uppercase`}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Merk / Model *</label>
            <input
              type="text"
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              maxLength={FIELD_LIMITS.brandModel}
              placeholder="Contoh: Daihatsu Gran Max BV"
              className={inputCls}
              required
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Tahun *</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              min={FIELD_LIMITS.minYear}
              max={FIELD_LIMITS.maxYear}
              className={`${inputCls} font-mono`}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Jenis Kendaraan</label>
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value as VehicleType)}
              className={inputCls}
            >
              {VEHICLE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Status Operasional</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as VehicleStatus)}
              className={inputCls}
            >
              {VEHICLE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Unit Dapur SPPG Peminjam *</label>
            <input
              type="text"
              value={sppgUnit}
              onChange={(e) => setSppgUnit(e.target.value)}
              maxLength={FIELD_LIMITS.sppgUnit}
              placeholder="Contoh: SPPG Kec. Sukajadi"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Tanggal Pinjam *</label>
            <input
              type="date"
              value={loanDate}
              onChange={(e) => setLoanDate(e.target.value)}
              className={`${inputCls} font-mono`}
              required
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Nama PIC Lapangan *</label>
            <input
              type="text"
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
              maxLength={FIELD_LIMITS.picName}
              placeholder="Nama sopir / PIC"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>No. HP PIC</label>
            <input
              type="text"
              value={picPhone}
              onChange={(e) => setPicPhone(e.target.value)}
              maxLength={FIELD_LIMITS.picPhone}
              placeholder="0812-xxxx-xxxx"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Odometer Terkini (km)</label>
            <input
              type="number"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              min={0}
              max={FIELD_LIMITS.maxOdometer}
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-800 mb-3">
            Jadwal Pajak & Uji KIR
          </p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Jatuh Tempo Pajak Tahunan *</label>
              <input
                type="date"
                value={taxAnnualDue}
                onChange={(e) => setTaxAnnualDue(e.target.value)}
                className={`${inputCls} font-mono`}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Jatuh Tempo Pajak 5 Tahunan (STNK) *</label>
              <input
                type="date"
                value={tax5YearDue}
                onChange={(e) => setTax5YearDue(e.target.value)}
                className={`${inputCls} font-mono`}
                required
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 mt-3 items-end">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={kirRequired}
                onChange={(e) => setKirRequired(e.target.checked)}
                className="w-4 h-4 accent-teal-700 rounded"
              />
              Kendaraan wajib Uji KIR berkala
            </label>
            {kirRequired && (
              <div>
                <label className={labelCls}>Jatuh Tempo Uji KIR *</label>
                <input
                  type="date"
                  value={kirDue}
                  onChange={(e) => setKirDue(e.target.value)}
                  className={`${inputCls} font-mono`}
                  required
                />
              </div>
            )}
          </div>
        </div>

        <div>
          <label className={labelCls}>Catatan</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={FIELD_LIMITS.vehicleNotes}
            rows={2}
            placeholder="Catatan kondisi unit atau rute operasional..."
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan...' : initial ? 'Simpan Perubahan' : 'Simpan Mobil'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// --- Expense Modal ---
export interface ExpenseFormData {
  vehicleId: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
  odometer: number;
  vendor: string;
  receiptNo: string;
  description: string;
}

export function ExpenseModal({
  vehicles,
  initial,
  defaultVehicleId,
  saving,
  onClose,
  onSave,
}: {
  vehicles: Vehicle[];
  initial: Expense | null;
  defaultVehicleId?: string;
  saving: boolean;
  onClose: () => void;
  onSave: (data: ExpenseFormData) => Promise<void>;
}) {
  const initialVehId = initial?.vehicleId || defaultVehicleId || vehicles[0]?.id || '';
  const initialVeh = vehicles.find((v) => v.id === initialVehId);

  const [vehicleId, setVehicleId] = useState(initialVehId);
  const [date, setDate] = useState(initial?.date || getTodayIso());
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category || 'BBM');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [odometer, setOdometer] = useState(
    initial ? String(initial.odometer) : String(initialVeh?.odometer ?? 0)
  );
  const [vendor, setVendor] = useState(initial?.vendor || '');
  const [receiptNo, setReceiptNo] = useState(initial?.receiptNo || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [error, setError] = useState<string | null>(null);

  const handleVehicleChange = (newId: string) => {
    setVehicleId(newId);
    if (!initial) {
      const v = vehicles.find((item) => item.id === newId);
      if (v) setOdometer(String(v.odometer));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!vehicleId) {
      setError('Pilih kendaraan operasional terlebih dahulu.');
      return;
    }
    if (!PATTERNS.isoDate.test(date)) {
      setError('Tanggal transaksi tidak valid.');
      return;
    }
    const parsedAmount = Number(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0 || parsedAmount > FIELD_LIMITS.maxAmount) {
      setError('Nominal pengeluaran harus berupa angka positif yang valid.');
      return;
    }
    const parsedOdo = Number(odometer || 0);
    if (Number.isNaN(parsedOdo) || parsedOdo < 0 || parsedOdo > FIELD_LIMITS.maxOdometer) {
      setError('Nilai odometer tidak valid.');
      return;
    }

    await onSave({
      vehicleId,
      date,
      category,
      amount: Math.round(parsedAmount),
      odometer: Math.round(parsedOdo),
      vendor: vendor.trim().slice(0, FIELD_LIMITS.vendor),
      receiptNo: receiptNo.trim().slice(0, FIELD_LIMITS.receiptNo),
      description: description.trim().slice(0, FIELD_LIMITS.expenseDescription),
    });
  };

  return (
    <ModalShell
      title={initial ? 'Edit Pengeluaran' : 'Catat Pengeluaran Operasional'}
      subtitle="Nominal akan otomatis masuk ke laporan pengeluaran bulanan per mobil."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className={labelCls}>Kendaraan *</label>
          <select
            value={vehicleId}
            onChange={(e) => handleVehicleChange(e.target.value)}
            className={inputCls}
            required
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plateNumber} — {v.brandModel} ({v.sppgUnit})
              </option>
            ))}
          </select>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Tanggal *</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputCls} font-mono`}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Kategori *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className={inputCls}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Nominal (Rp) *</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min={0}
              max={FIELD_LIMITS.maxAmount}
              placeholder="Contoh: 350000"
              className={`${inputCls} font-mono`}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Odometer Saat Transaksi (km)</label>
            <input
              type="number"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              min={0}
              max={FIELD_LIMITS.maxOdometer}
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Vendor / SPBU / Bengkel</label>
            <input
              type="text"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              maxLength={FIELD_LIMITS.vendor}
              placeholder="Contoh: SPBU Pertamina Dago"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Nomor Nota / Kwitansi</label>
            <input
              type="text"
              value={receiptNo}
              onChange={(e) => setReceiptNo(e.target.value)}
              maxLength={FIELD_LIMITS.receiptNo}
              placeholder="Contoh: STR-2026-001"
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Keterangan</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={FIELD_LIMITS.expenseDescription}
            rows={2}
            placeholder="Detail singkat transaksi..."
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan...' : initial ? 'Simpan Perubahan' : 'Simpan Pengeluaran'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// --- Maintenance & KIR Modal ---
export interface MaintenanceFormData {
  vehicleId: string;
  recordType: MaintenanceType;
  date: string;
  odometer: number;
  workshopOrAgency: string;
  resultStatus: MaintenanceStatus;
  nextDueDate: string;
  nextDueOdometer: number;
  cost: number;
  notes: string;
  logToExpense: boolean;
  syncVehicleKirDue: boolean;
}

export function MaintenanceModal({
  vehicles,
  initial,
  defaultVehicleId,
  saving,
  onClose,
  onSave,
}: {
  vehicles: Vehicle[];
  initial: MaintenanceRecord | null;
  defaultVehicleId?: string;
  saving: boolean;
  onClose: () => void;
  onSave: (data: MaintenanceFormData) => Promise<void>;
}) {
  const initialVehId = initial?.vehicleId || defaultVehicleId || vehicles[0]?.id || '';
  const initialVeh = vehicles.find((v) => v.id === initialVehId);

  const [vehicleId, setVehicleId] = useState(initialVehId);
  const [recordType, setRecordType] = useState<MaintenanceType>(
    initial?.recordType || 'Servis Berkala'
  );
  const [date, setDate] = useState(initial?.date || getTodayIso());
  const [odometer, setOdometer] = useState(
    initial ? String(initial.odometer) : String(initialVeh?.odometer ?? 0)
  );
  const [workshopOrAgency, setWorkshopOrAgency] = useState(
    initial?.workshopOrAgency || ''
  );
  const [resultStatus, setResultStatus] = useState<MaintenanceStatus>(
    initial?.resultStatus || 'Selesai'
  );
  const [nextDueDate, setNextDueDate] = useState(initial?.nextDueDate || '');
  const [nextDueOdometer, setNextDueOdometer] = useState(
    String(initial?.nextDueOdometer ?? 0)
  );
  const [cost, setCost] = useState(initial ? String(initial.cost) : '0');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [logToExpense, setLogToExpense] = useState(!initial);
  const [syncVehicleKirDue, setSyncVehicleKirDue] = useState(
    !initial && recordType === 'Uji KIR'
  );
  const [error, setError] = useState<string | null>(null);

  const handleTypeChange = (nextType: MaintenanceType) => {
    setRecordType(nextType);
    if (!initial && nextType === 'Uji KIR') {
      setResultStatus('Lulus');
      setNextDueDate(addMonthsToIso(date, 6));
      setSyncVehicleKirDue(true);
    } else if (!initial && nextType === 'Perpanjangan Pajak') {
      setResultStatus('Selesai');
      setNextDueDate(addMonthsToIso(date, 12));
      setSyncVehicleKirDue(false);
    } else if (!initial) {
      setSyncVehicleKirDue(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!vehicleId) {
      setError('Pilih kendaraan terlebih dahulu.');
      return;
    }
    if (!PATTERNS.isoDate.test(date)) {
      setError('Tanggal kegiatan tidak valid.');
      return;
    }
    if (nextDueDate && !PATTERNS.isoDate.test(nextDueDate)) {
      setError('Tanggal jadwal berikutnya tidak valid.');
      return;
    }
    const parsedOdo = Number(odometer || 0);
    const parsedNextOdo = Number(nextDueOdometer || 0);
    const parsedCost = Number(cost || 0);
    if (
      Number.isNaN(parsedOdo) ||
      parsedOdo < 0 ||
      parsedOdo > FIELD_LIMITS.maxOdometer ||
      Number.isNaN(parsedNextOdo) ||
      parsedNextOdo < 0 ||
      parsedNextOdo > FIELD_LIMITS.maxOdometer ||
      Number.isNaN(parsedCost) ||
      parsedCost < 0 ||
      parsedCost > FIELD_LIMITS.maxAmount
    ) {
      setError('Periksa kembali angka odometer dan biaya.');
      return;
    }

    await onSave({
      vehicleId,
      recordType,
      date,
      odometer: Math.round(parsedOdo),
      workshopOrAgency: workshopOrAgency.trim().slice(0, FIELD_LIMITS.workshopOrAgency),
      resultStatus,
      nextDueDate: nextDueDate || '',
      nextDueOdometer: Math.round(parsedNextOdo),
      cost: Math.round(parsedCost),
      notes: notes.trim().slice(0, FIELD_LIMITS.maintenanceNotes),
      logToExpense: !initial && logToExpense && parsedCost > 0,
      syncVehicleKirDue: !initial && syncVehicleKirDue && Boolean(nextDueDate),
    });
  };

  return (
    <ModalShell
      title={initial ? 'Edit Riwayat Servis / KIR' : 'Catat Riwayat Servis / Uji KIR'}
      subtitle="Simpan catatan perawatan berkala, perbaikan, atau hasil uji KIR kendaraan."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className={labelCls}>Kendaraan *</label>
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className={inputCls}
            required
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plateNumber} — {v.brandModel} ({v.sppgUnit})
              </option>
            ))}
          </select>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Jenis Kegiatan</label>
            <select
              value={recordType}
              onChange={(e) => handleTypeChange(e.target.value as MaintenanceType)}
              className={inputCls}
            >
              {MAINTENANCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Tanggal *</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputCls} font-mono`}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Status / Hasil</label>
            <select
              value={resultStatus}
              onChange={(e) => setResultStatus(e.target.value as MaintenanceStatus)}
              className={inputCls}
            >
              {MAINTENANCE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Bengkel / Instansi Dishub / Samsat</label>
            <input
              type="text"
              value={workshopOrAgency}
              onChange={(e) => setWorkshopOrAgency(e.target.value)}
              maxLength={FIELD_LIMITS.workshopOrAgency}
              placeholder="Contoh: UPT PKB Dishub / Bengkel Resmi"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Biaya (Rp)</label>
            <input
              type="number"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              min={0}
              max={FIELD_LIMITS.maxAmount}
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Odometer Saat Ini (km)</label>
            <input
              type="number"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              min={0}
              max={FIELD_LIMITS.maxOdometer}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Jadwal Berikutnya</label>
            <input
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Odometer Berikutnya</label>
            <input
              type="number"
              value={nextDueOdometer}
              onChange={(e) => setNextDueOdometer(e.target.value)}
              min={0}
              max={FIELD_LIMITS.maxOdometer}
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Catatan Teknis / Tindakan</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={FIELD_LIMITS.maintenanceNotes}
            rows={3}
            placeholder="Rincian pekerjaan, penggantian suku cadang, atau hasil pemeriksaan KIR..."
            className={inputCls}
          />
        </div>

        {!initial && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={logToExpense}
                onChange={(e) => setLogToExpense(e.target.checked)}
                className="w-4 h-4 accent-teal-700 rounded"
              />
              Catat biaya secara otomatis ke menu Pengeluaran & Laporan Bulanan
            </label>
            {recordType === 'Uji KIR' && (
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncVehicleKirDue}
                  onChange={(e) => setSyncVehicleKirDue(e.target.checked)}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                Perbarui tanggal jatuh tempo Uji KIR pada data kendaraan
              </label>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan...' : initial ? 'Simpan Perubahan' : 'Simpan Riwayat'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// --- Quick Renewal Modal ---
export interface RenewalFormData {
  alert: ComplianceAlert;
  renewalDate: string;
  nextDueDate: string;
  cost: number;
  agency: string;
  notes: string;
  logToExpense: boolean;
}

export function RenewalModal({
  alert,
  saving,
  onClose,
  onSave,
}: {
  alert: ComplianceAlert;
  saving: boolean;
  onClose: () => void;
  onSave: (data: RenewalFormData) => Promise<void>;
}) {
  const today = getTodayIso();
  const [renewalDate, setRenewalDate] = useState(today);
  const [nextDueDate, setNextDueDate] = useState(
    getNextDueSuggestion(alert.kind, today)
  );
  const [cost, setCost] = useState('');
  const [agency, setAgency] = useState(
    alert.kind === 'Uji KIR' ? 'UPT PKB Dishub' : 'Samsat'
  );
  const [notes, setNotes] = useState(`Perpanjangan ${alert.kind} kendaraan ${alert.plateNumber}`);
  const [logToExpense, setLogToExpense] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!PATTERNS.isoDate.test(renewalDate) || !PATTERNS.isoDate.test(nextDueDate)) {
      setError('Pastikan tanggal pelaksanaan dan jatuh tempo baru terisi.');
      return;
    }
    const parsedCost = Number(cost || 0);
    if (Number.isNaN(parsedCost) || parsedCost < 0 || parsedCost > FIELD_LIMITS.maxAmount) {
      setError('Biaya perpanjangan tidak valid.');
      return;
    }

    await onSave({
      alert,
      renewalDate,
      nextDueDate,
      cost: Math.round(parsedCost),
      agency: agency.trim().slice(0, FIELD_LIMITS.workshopOrAgency),
      notes: notes.trim().slice(0, FIELD_LIMITS.maintenanceNotes),
      logToExpense: logToExpense && parsedCost > 0,
    });
  };

  return (
    <ModalShell
      title={`Catat Perpanjangan ${alert.kind}`}
      subtitle={`${alert.plateNumber} · ${alert.brandModel} · ${alert.sppgUnit}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Tanggal Pelaksanaan *</label>
            <input
              type="date"
              value={renewalDate}
              onChange={(e) => {
                setRenewalDate(e.target.value);
                setNextDueDate(getNextDueSuggestion(alert.kind, e.target.value));
              }}
              className={`${inputCls} font-mono`}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Jatuh Tempo Berikutnya *</label>
            <input
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className={`${inputCls} font-mono`}
              required
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Biaya Perpanjangan (Rp)</label>
            <input
              type="number"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              min={0}
              max={FIELD_LIMITS.maxAmount}
              placeholder="Contoh: 185000"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Instansi / Lokasi</label>
            <input
              type="text"
              value={agency}
              onChange={(e) => setAgency(e.target.value)}
              maxLength={FIELD_LIMITS.workshopOrAgency}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Catatan</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={FIELD_LIMITS.maintenanceNotes}
            rows={2}
            className={inputCls}
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={logToExpense}
            onChange={(e) => setLogToExpense(e.target.checked)}
            className="w-4 h-4 accent-teal-700 rounded"
          />
          Catat biaya otomatis ke Pengeluaran & Laporan Bulanan
        </label>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Perbarui Jadwal'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
