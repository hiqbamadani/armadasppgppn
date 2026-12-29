import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Bell, CheckCircle2, FileSpreadsheet, Menu, Plus } from 'lucide-react';
import {
  auth,
  authEmailToUsername,
  firebaseProjectInfo,
  testConnection,
  usernameToAuthEmail,
} from './lib/firebase';
import {
  createExpense,
  createMaintenance,
  createVehicle,
  deleteExpense,
  deleteMaintenance,
  deleteVehicle,
  ensureUserWorkspace,
  saveComplianceRenewal,
  subscribeFleetData,
  updateExpense,
  updateMaintenance,
  updateVehicle,
} from './lib/firebaseService';
import { seedSampleFleetData } from './lib/demoSeed';
import { exportMonthlyReportToExcel } from './lib/excel';
import {
  computeComplianceAlerts,
  formatDateId,
  getCurrentMonthKey,
  getUrgencyColorClass,
  getUrgencyDaysText,
  getUrgencyLabel,
} from './lib/utils';
import type {
  ComplianceAlert,
  Expense,
  MaintenanceRecord,
  NavSection,
  UserWorkspace,
  Vehicle,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { VehiclesView } from './components/VehiclesView';
import { ExpensesView } from './components/ExpensesView';
import { MaintenanceView } from './components/MaintenanceView';
import { AlertsView } from './components/AlertsView';
import { ReportsView } from './components/ReportsView';
import {
  ExpenseModal,
  MaintenanceModal,
  RenewalModal,
  VehicleModal,
  type ExpenseFormData,
  type MaintenanceFormData,
  type RenewalFormData,
  type VehicleFormData,
} from './components/Modals';

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Ringkasan Armada',
    subtitle: 'Pantau status kendaraan operasional, biaya bulanan, dan pengingat pajak/KIR otomatis',
  },
  vehicles: {
    title: 'Armada SPPG',
    subtitle: 'Daftar mobil operasional yang dipinjamkan ke unit dapur SPPG',
  },
  expenses: {
    title: 'Pengeluaran Operasional',
    subtitle: 'Pencatatan seluruh biaya harian, BBM, perawatan, dan servis per kendaraan',
  },
  maintenance: {
    title: 'Riwayat Servis & Uji KIR',
    subtitle: 'Arsip perawatan berkala, perbaikan, uji KIR, dan perpanjangan pajak',
  },
  alerts: {
    title: 'Jadwal & Notifikasi',
    subtitle: 'Pengingat otomatis pajak tahunan, STNK 5 tahunan, dan masa berlaku KIR',
  },
  reports: {
    title: 'Laporan Bulanan',
    subtitle: 'Rekapitulasi biaya BBM, perawatan, dan service per mobil serta unduh Excel (.xlsx)',
  },
  users: {
    title: 'Manajemen Pengguna',
    subtitle: 'Pengaturan akun pengguna aplikasi Armada SPPG',
  },
};

function parseFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Kuota harian Firebase Firestore tercapai. Kuota akan reset besok.';
  }
  if (raw.includes('Missing or insufficient permissions')) {
    return 'Akses ditolak oleh aturan keamanan Firestore. Silakan masuk kembali.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return `Metode Email/Password belum aktif di Firebase Console (${firebaseProjectInfo.projectId}). Buka Authentication → Sign-in method → Email/Password → Enable.`;
  }
  if (
    raw.includes('auth/invalid-credential') ||
    raw.includes('auth/wrong-password') ||
    raw.includes('auth/user-not-found')
  ) {
    return 'Username atau password salah. Jika akun belum dibuat, gunakan tab Aktivasi / Daftar.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'Username tersebut sudah terdaftar. Silakan langsung masuk lewat tab Masuk.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit lalu coba lagi.';
  }
  return raw || 'Terjadi kesalahan saat memproses data ke Firebase.';
}

function ArmadaApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<UserWorkspace | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);

  // Automatic tax/KIR reminder window preference (14 | 30 | 60 days)
  const [reminderDays, setReminderDays] = useState<14 | 30 | 60>(() => {
    try {
      const saved = window.localStorage.getItem('armada-sppg-reminder-days');
      if (saved === '14' || saved === '30' || saved === '60') {
        return Number(saved) as 14 | 30 | 60;
      }
    } catch {
      // ignore storage errors
    }
    return 30;
  });
  const handleChangeReminderDays = (days: 14 | 30 | 60) => {
    setReminderDays(days);
    try {
      window.localStorage.setItem('armada-sppg-reminder-days', String(days));
    } catch {
      // ignore storage errors
    }
  };

  // Header notification popover
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!notifOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [notifOpen]);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  // Modals
  const [vehicleModal, setVehicleModal] = useState<{ open: boolean; editing: Vehicle | null }>({
    open: false,
    editing: null,
  });
  const [expenseModal, setExpenseModal] = useState<{
    open: boolean;
    editing: Expense | null;
    defaultVehicleId?: string;
  }>({ open: false, editing: null });
  const [maintenanceModal, setMaintenanceModal] = useState<{
    open: boolean;
    editing: MaintenanceRecord | null;
    defaultVehicleId?: string;
  }>({ open: false, editing: null });
  const [renewalAlert, setRenewalAlert] = useState<ComplianceAlert | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Startup Firestore connectivity check
  useEffect(() => {
    void testConnection().then((ok) => {
      if (!ok) {
        setAuthError('Tidak dapat terhubung ke Firebase Firestore. Periksa konfigurasi Firebase.');
      }
    });
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setWorkspace(null);
        setVehicles([]);
        setExpenses([]);
        setMaintenance([]);
        setActiveSection('overview');
      }
    });
    return unsub;
  }, []);

  // Subscribe to Firestore collections when signed in
  const uid = user?.uid ?? null;
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Pengelola Armada';

  useEffect(() => {
    if (!authReady || !uid) return;
    let active = true;
    let unsubData: (() => void) | null = null;
    setLoadingData(true);

    ensureUserWorkspace(uid, displayName)
      .then((ws) => {
        if (!active) return;
        setWorkspace(ws);
        unsubData = subscribeFleetData(uid, {
          onWorkspace: (nextWs) => {
            if (active && nextWs) setWorkspace(nextWs);
          },
          onVehicles: (list) => {
            if (active) setVehicles(list);
          },
          onExpenses: (list) => {
            if (active) setExpenses(list);
          },
          onMaintenance: (list) => {
            if (active) setMaintenance(list);
          },
          onError: (err) => {
            if (active) showToast(parseFriendlyError(err));
          },
        });
      })
      .catch((err) => {
        if (active) showToast(parseFriendlyError(err));
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
      if (unsubData) unsubData();
    };
  }, [authReady, uid, displayName, showToast]);

  const alerts = useMemo(
    () => computeComplianceAlerts(vehicles, reminderDays),
    [vehicles, reminderDays]
  );
  const overdueCount = useMemo(
    () => alerts.filter((a) => a.urgency === 'overdue').length,
    [alerts]
  );
  const actionableAlerts = useMemo(
    () =>
      alerts.filter(
        (a) => a.urgency === 'overdue' || a.urgency === 'urgent' || a.urgency === 'upcoming'
      ),
    [alerts]
  );
  const actionableAlertCount = actionableAlerts.length;
  const demoSeeded = Boolean(workspace?.demoSeeded);

  // --- Auth Handlers ---
  const handleLogin = async (username: string, password: string) => {
    setAuthError(null);
    try {
      const email = usernameToAuthEmail(username);
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(parseFriendlyError(err));
    }
  };

  const handleRegister = async (
    username: string,
    newDisplayName: string,
    password: string
  ) => {
    setAuthError(null);
    try {
      const email = usernameToAuthEmail(username);
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const cleanName = newDisplayName.trim().slice(0, 100) || username;
      await updateProfile(cred.user, { displayName: cleanName });
      await ensureUserWorkspace(cred.user.uid, cleanName);
    } catch (err) {
      setAuthError(parseFriendlyError(err));
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setAuthError(null);
    } catch (err) {
      showToast(parseFriendlyError(err));
    }
  };

  // --- Demo Seed ---
  const handleSeedDemo = async () => {
    if (!uid || demoSeeded || vehicles.length > 0) return;
    setSeeding(true);
    try {
      await seedSampleFleetData(uid, displayName);
      showToast('Data contoh berhasil disimpan ke Firebase Firestore (4 armada, 4 pengeluaran, 2 riwayat servis/KIR).');
    } catch (err) {
      showToast(parseFriendlyError(err));
    } finally {
      setSeeding(false);
    }
  };

  // --- Vehicle CRUD ---
  const handleSaveVehicle = async (data: VehicleFormData) => {
    if (!uid) return;
    setSaving(true);
    try {
      if (vehicleModal.editing) {
        await updateVehicle(uid, vehicleModal.editing, data);
        showToast(`Data mobil ${data.plateNumber} berhasil diperbarui.`);
      } else {
        await createVehicle(uid, data);
        showToast(`Mobil ${data.plateNumber} berhasil ditambahkan ke Firebase.`);
      }
      setVehicleModal({ open: false, editing: null });
    } catch (err) {
      showToast(parseFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDeleteVehicle = (vehicle: Vehicle) => {
    setConfirmDelete({
      title: `Hapus mobil ${vehicle.plateNumber}?`,
      message: `Data kendaraan di ${vehicle.sppgUnit} akan dihapus beserta riwayat pengeluaran dan servis/KIR terkait.`,
      onConfirm: async () => {
        if (!uid) return;
        try {
          await deleteVehicle(uid, vehicle.id);
          showToast(`Mobil ${vehicle.plateNumber} telah dihapus.`);
        } catch (err) {
          showToast(parseFriendlyError(err));
        }
      },
    });
  };

  // --- Expense CRUD ---
  const handleSaveExpense = async (data: ExpenseFormData) => {
    if (!uid) return;
    const vehicle = vehicles.find((v) => v.id === data.vehicleId);
    if (!vehicle) {
      showToast('Kendaraan tidak ditemukan.');
      return;
    }
    setSaving(true);
    try {
      if (expenseModal.editing) {
        await updateExpense(expenseModal.editing.id, vehicle, data);
        showToast('Pengeluaran berhasil diperbarui.');
      } else {
        await createExpense(uid, vehicle, data);
        showToast(`Pengeluaran ${data.category} berhasil dicatat.`);
      }
      setExpenseModal({ open: false, editing: null });
    } catch (err) {
      showToast(parseFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDeleteExpense = (expense: Expense) => {
    setConfirmDelete({
      title: 'Hapus catatan pengeluaran?',
      message: `${expense.category} untuk ${expense.plateNumber} akan dihapus dari laporan bulanan.`,
      onConfirm: async () => {
        try {
          await deleteExpense(expense.id);
          showToast('Catatan pengeluaran telah dihapus.');
        } catch (err) {
          showToast(parseFriendlyError(err));
        }
      },
    });
  };

  // --- Maintenance & KIR CRUD ---
  const handleSaveMaintenance = async (data: MaintenanceFormData) => {
    if (!uid) return;
    const vehicle = vehicles.find((v) => v.id === data.vehicleId);
    if (!vehicle) {
      showToast('Kendaraan tidak ditemukan.');
      return;
    }
    setSaving(true);
    try {
      if (maintenanceModal.editing) {
        await updateMaintenance(maintenanceModal.editing.id, vehicle, data);
        showToast('Riwayat servis/KIR berhasil diperbarui.');
      } else {
        await createMaintenance(uid, vehicle, data);
        showToast(`${data.recordType} berhasil dicatat.`);
      }
      setMaintenanceModal({ open: false, editing: null });
    } catch (err) {
      showToast(parseFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDeleteMaintenance = (record: MaintenanceRecord) => {
    setConfirmDelete({
      title: 'Hapus riwayat servis / KIR?',
      message: `Catatan ${record.recordType} untuk ${record.plateNumber} akan dihapus permanen.`,
      onConfirm: async () => {
        try {
          await deleteMaintenance(record.id);
          showToast('Riwayat servis / KIR telah dihapus.');
        } catch (err) {
          showToast(parseFriendlyError(err));
        }
      },
    });
  };

  // --- Quick Renewal ---
  const handleSaveRenewal = async (data: RenewalFormData) => {
    if (!uid) return;
    const vehicle = vehicles.find((v) => v.id === data.alert.vehicleId);
    if (!vehicle) {
      showToast('Kendaraan tidak ditemukan.');
      return;
    }
    setSaving(true);
    try {
      await saveComplianceRenewal(uid, vehicle, data.alert, {
        renewalDate: data.renewalDate,
        nextDueDate: data.nextDueDate,
        cost: data.cost,
        agency: data.agency,
        notes: data.notes,
        logToExpense: data.logToExpense,
      });
      showToast(`Jadwal ${data.alert.kind} ${data.alert.plateNumber} berhasil diperbarui.`);
      setRenewalAlert(null);
    } catch (err) {
      showToast(parseFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm font-medium text-teal-800">Menghubungkan ke Firebase...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        onLogin={handleLogin}
        onRegister={handleRegister}
        errorMessage={authError}
        onClearError={() => setAuthError(null)}
        firebaseProjectId={firebaseProjectInfo.projectId}
      />
    );
  }

  const meta = SECTION_META[activeSection];
  const userHandle = authEmailToUsername(user.email, 'pengguna');

  return (
    <div className="min-h-screen flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        alertCount={actionableAlertCount}
        overdueCount={overdueCount}
        userName={displayName}
        username={userHandle}
        userRole="admin"
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 lg:pl-[252px] min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/85 backdrop-blur-md border-b border-teal-100/90 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-teal-800 hover:bg-teal-50 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {meta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Automatic Tax & KIR Notification Bell Popover */}
            <div ref={notifRef} className="relative">
              <button
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Buka notifikasi jadwal pajak dan KIR"
                className="relative p-2 text-amber-600 bg-amber-50/70 hover:text-amber-700 hover:bg-amber-100/80 border border-amber-200/70 rounded-lg transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {actionableAlertCount > 0 && (
                  <span
                    className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold font-mono text-white flex items-center justify-center tabular-nums shadow-xs ${
                      overdueCount > 0 ? 'bg-rose-600' : 'bg-amber-600'
                    }`}
                  >
                    {actionableAlertCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-teal-100 rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 bg-gradient-to-r from-amber-50 to-orange-50/70 border-b border-amber-100 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        Notifikasi Pajak & KIR
                      </div>
                      <div className="text-[11px] text-amber-800/80">
                        Otomatis untuk jatuh tempo ≤ {reminderDays} hari
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        setActiveSection('alerts');
                      }}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
                    >
                      Lihat Semua
                    </button>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {actionableAlerts.length > 0 ? (
                      actionableAlerts.map((alert) => (
                        <div
                          key={alert.id}
                          className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="font-mono font-bold text-slate-900">
                                {alert.plateNumber}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="text-slate-700 truncate">{alert.kind}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {alert.sppgUnit} ·{' '}
                              <span className="font-mono tabular-nums">
                                {formatDateId(alert.dueDate)}
                              </span>
                            </div>
                            <div
                              className={`text-[11px] font-semibold mt-0.5 ${getUrgencyColorClass(
                                alert.urgency
                              )}`}
                            >
                              {getUrgencyLabel(alert.urgency)} —{' '}
                              {getUrgencyDaysText(alert.daysRemaining)}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              setNotifOpen(false);
                              setRenewalAlert(alert);
                            }}
                            className="text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 px-2.5 py-1.5 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Perpanjang
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="px-4 py-8 text-center">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-1.5" />
                        <p className="text-xs font-medium text-slate-800">
                          Semua jadwal pajak & KIR aman
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Tidak ada jatuh tempo dalam {reminderDays} hari ke depan.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {vehicles.length > 0 && (activeSection === 'overview' || activeSection === 'expenses') && (
              <button
                onClick={() => {
                  const filename = exportMonthlyReportToExcel({
                    monthKey: getCurrentMonthKey(),
                    filterLabel: 'Semua Armada',
                    vehicles,
                    expenses,
                    maintenance,
                    alerts,
                  });
                  showToast(`Laporan berhasil diunduh: ${filename}`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span className="hidden sm:inline">Unduh Excel</span>
                <span className="sm:hidden">Excel</span>
              </button>
            )}
            {vehicles.length > 0 && activeSection === 'overview' && (
              <button
                onClick={() => setExpenseModal({ open: true, editing: null })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 rounded-lg shadow-sm transition-all whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Catat Pengeluaran
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeSection === 'overview' && (
                <OverviewView
                  vehicles={vehicles}
                  expenses={expenses}
                  maintenance={maintenance}
                  alerts={alerts}
                  reminderDays={reminderDays}
                  onChangeReminderDays={handleChangeReminderDays}
                  demoSeeded={demoSeeded}
                  seeding={seeding}
                  onSeedDemo={handleSeedDemo}
                  onNavigate={setActiveSection}
                  onOpenAddVehicle={() => setVehicleModal({ open: true, editing: null })}
                  onOpenAddExpense={() => setExpenseModal({ open: true, editing: null })}
                  onOpenAddExpenseFor={(v) =>
                    setExpenseModal({ open: true, editing: null, defaultVehicleId: v.id })
                  }
                  onOpenRenewal={(alert) => setRenewalAlert(alert)}
                />
              )}

              {activeSection === 'vehicles' && (
                <VehiclesView
                  vehicles={vehicles}
                  expenses={expenses}
                  maintenance={maintenance}
                  canDelete
                  onAddVehicle={() => setVehicleModal({ open: true, editing: null })}
                  onEditVehicle={(v) => setVehicleModal({ open: true, editing: v })}
                  onDeleteVehicle={handleRequestDeleteVehicle}
                  onAddExpenseFor={(v) =>
                    setExpenseModal({ open: true, editing: null, defaultVehicleId: v.id })
                  }
                  onAddMaintenanceFor={(v) =>
                    setMaintenanceModal({ open: true, editing: null, defaultVehicleId: v.id })
                  }
                />
              )}

              {activeSection === 'expenses' && (
                <ExpensesView
                  vehicles={vehicles}
                  expenses={expenses}
                  onAddExpense={() => setExpenseModal({ open: true, editing: null })}
                  onEditExpense={(e) => setExpenseModal({ open: true, editing: e })}
                  onDeleteExpense={handleRequestDeleteExpense}
                />
              )}

              {activeSection === 'maintenance' && (
                <MaintenanceView
                  vehicles={vehicles}
                  records={maintenance}
                  onAddRecord={() => setMaintenanceModal({ open: true, editing: null })}
                  onEditRecord={(m) => setMaintenanceModal({ open: true, editing: m })}
                  onDeleteRecord={handleRequestDeleteMaintenance}
                />
              )}

              {activeSection === 'alerts' && (
                <AlertsView
                  alerts={alerts}
                  reminderDays={reminderDays}
                  onChangeReminderDays={handleChangeReminderDays}
                  onRenewAlert={(alert) => setRenewalAlert(alert)}
                />
              )}

              {activeSection === 'reports' && (
                <ReportsView
                  vehicles={vehicles}
                  expenses={expenses}
                  maintenance={maintenance}
                  alerts={alerts}
                  onExportSuccess={(filename) =>
                    showToast(`Laporan berhasil diunduh: ${filename}`)
                  }
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      {vehicleModal.open && (
        <VehicleModal
          initial={vehicleModal.editing}
          saving={saving}
          onClose={() => setVehicleModal({ open: false, editing: null })}
          onSave={handleSaveVehicle}
        />
      )}

      {expenseModal.open && (
        <ExpenseModal
          vehicles={vehicles}
          initial={expenseModal.editing}
          defaultVehicleId={expenseModal.defaultVehicleId}
          saving={saving}
          onClose={() => setExpenseModal({ open: false, editing: null })}
          onSave={handleSaveExpense}
        />
      )}

      {maintenanceModal.open && (
        <MaintenanceModal
          vehicles={vehicles}
          initial={maintenanceModal.editing}
          defaultVehicleId={maintenanceModal.defaultVehicleId}
          saving={saving}
          onClose={() => setMaintenanceModal({ open: false, editing: null })}
          onSave={handleSaveMaintenance}
        />
      )}

      {renewalAlert && (
        <RenewalModal
          alert={renewalAlert}
          saving={saving}
          onClose={() => setRenewalAlert(null)}
          onSave={handleSaveRenewal}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="text-base font-semibold text-slate-900">
              {confirmDelete.title}
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {confirmDelete.message}
            </p>
            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  const fn = confirmDelete.onConfirm;
                  setConfirmDelete(null);
                  await fn();
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-slate-900 text-white text-sm px-4 py-3 rounded-lg shadow-lg max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ArmadaApp />
    </ErrorBoundary>
  );
}
