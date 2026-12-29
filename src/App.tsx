import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCircle2, FileSpreadsheet, Menu, Plus } from 'lucide-react';
import { api, ApiError } from './lib/api';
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
  AppUser,
  ComplianceAlert,
  Expense,
  MaintenanceRecord,
  NavSection,
  UserRole,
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
import { UsersView } from './components/UsersView';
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
    subtitle: 'Kelola akun admin dan operator yang memiliki akses ke Armada SPPG',
  },
};

function ArmadaApp() {
  const [authChecking, setAuthChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [defaultAdminUsername, setDefaultAdminUsername] = useState('Obym');
  // Token lives strictly in React memory (never persisted to localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [usersList, setUsersList] = useState<AppUser[]>([]);
  const [demoSeeded, setDemoSeeded] = useState(false);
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
    }, 3600);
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

  const handleSessionExpired = useCallback(() => {
    setToken(null);
    setUser(null);
    setVehicles([]);
    setExpenses([]);
    setMaintenance([]);
    setUsersList([]);
    setActiveSection('overview');
    setAuthError('Sesi Anda telah berakhir. Silakan masuk kembali.');
  }, []);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        handleSessionExpired();
        return;
      }
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses data.';
      showToast(msg);
    },
    [handleSessionExpired, showToast]
  );

  // Check whether initial admin setup is needed on mount
  useEffect(() => {
    api
      .getAuthStatus()
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        if (res.defaultAdminUsername) {
          setDefaultAdminUsername(res.defaultAdminUsername);
        }
      })
      .catch(() => {
        setAuthError('Tidak dapat terhubung ke server.');
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  const refreshData = useCallback(
    async (activeToken: string, role: UserRole) => {
      const boot = await api.bootstrap(activeToken);
      setVehicles(boot.vehicles);
      setExpenses(boot.expenses);
      setMaintenance(boot.maintenance);
      setDemoSeeded(boot.demoSeeded);

      if (role === 'admin') {
        const usersRes = await api.getUsers(activeToken);
        setUsersList(usersRes.users);
      } else {
        setUsersList([]);
      }
    },
    []
  );

  useEffect(() => {
    if (!token || !user) return;
    setLoadingData(true);
    refreshData(token, user.role)
      .catch(handleApiError)
      .finally(() => setLoadingData(false));
  }, [token, user, refreshData, handleApiError]);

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

  // --- Auth handlers ---
  const handleLogin = async (username: string, password: string) => {
    setAuthError(null);
    try {
      const res = await api.login(username, password);
      setToken(res.token);
      setUser(res.user);
      setNeedsSetup(false);
      setActiveSection('overview');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk.');
    }
  };

  const handleSetupAdmin = async (
    username: string,
    displayName: string,
    password: string
  ) => {
    setAuthError(null);
    try {
      const res = await api.setupAdmin({ username, displayName, password });
      setToken(res.token);
      setUser(res.user);
      setNeedsSetup(false);
      setActiveSection('overview');
      showToast(`Akun admin @${res.user.username} berhasil diaktifkan.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengaktifkan akun admin.');
    }
  };

  const handleSignOut = async () => {
    try {
      await api.logout(token);
    } catch {
      // ignore logout network errors
    }
    setToken(null);
    setUser(null);
    setVehicles([]);
    setExpenses([]);
    setMaintenance([]);
    setUsersList([]);
    setActiveSection('overview');
    setAuthError(null);
    api
      .getAuthStatus()
      .then((res) => setNeedsSetup(res.needsSetup))
      .catch(() => {});
  };

  const handleSeedDemo = async () => {
    if (!token || !user || demoSeeded) return;
    setSeeding(true);
    try {
      await api.seedDemo(token);
      await refreshData(token, user.role);
      showToast('Data contoh berhasil dimuat (4 armada, 5 pengeluaran, 2 riwayat servis/KIR).');
    } catch (err) {
      handleApiError(err);
    } finally {
      setSeeding(false);
    }
  };

  // --- Vehicle CRUD ---
  const handleSaveVehicle = async (data: VehicleFormData) => {
    if (!token || !user) return;
    setSaving(true);
    try {
      if (vehicleModal.editing) {
        await api.updateVehicle(token, vehicleModal.editing.id, data as unknown as Record<string, unknown>);
        showToast(`Data mobil ${data.plateNumber} berhasil diperbarui.`);
      } else {
        await api.createVehicle(token, data as unknown as Record<string, unknown>);
        showToast(`Mobil ${data.plateNumber} berhasil ditambahkan.`);
      }
      await refreshData(token, user.role);
      setVehicleModal({ open: false, editing: null });
    } catch (err) {
      handleApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDeleteVehicle = (vehicle: Vehicle) => {
    if (!user || user.role !== 'admin') {
      showToast('Hanya akun admin yang dapat menghapus data mobil.');
      return;
    }
    setConfirmDelete({
      title: `Hapus mobil ${vehicle.plateNumber}?`,
      message: `Data kendaraan di ${vehicle.sppgUnit} akan dihapus beserta riwayat pengeluaran dan servis/KIR terkait.`,
      onConfirm: async () => {
        if (!token || !user) return;
        try {
          await api.deleteVehicle(token, vehicle.id);
          await refreshData(token, user.role);
          showToast(`Mobil ${vehicle.plateNumber} telah dihapus.`);
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  // --- Expense CRUD ---
  const handleSaveExpense = async (data: ExpenseFormData) => {
    if (!token || !user) return;
    setSaving(true);
    try {
      if (expenseModal.editing) {
        await api.updateExpense(token, expenseModal.editing.id, data as unknown as Record<string, unknown>);
        showToast('Pengeluaran berhasil diperbarui.');
      } else {
        await api.createExpense(token, data as unknown as Record<string, unknown>);
        showToast(`Pengeluaran ${data.category} berhasil dicatat.`);
      }
      await refreshData(token, user.role);
      setExpenseModal({ open: false, editing: null });
    } catch (err) {
      handleApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDeleteExpense = (expense: Expense) => {
    setConfirmDelete({
      title: 'Hapus catatan pengeluaran?',
      message: `${expense.category} untuk ${expense.plateNumber} akan dihapus dari laporan bulanan.`,
      onConfirm: async () => {
        if (!token || !user) return;
        try {
          await api.deleteExpense(token, expense.id);
          await refreshData(token, user.role);
          showToast('Catatan pengeluaran telah dihapus.');
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  // --- Maintenance & KIR CRUD ---
  const handleSaveMaintenance = async (data: MaintenanceFormData) => {
    if (!token || !user) return;
    setSaving(true);
    try {
      if (maintenanceModal.editing) {
        await api.updateMaintenance(
          token,
          maintenanceModal.editing.id,
          data as unknown as Record<string, unknown>
        );
        showToast('Riwayat servis/KIR berhasil diperbarui.');
      } else {
        await api.createMaintenance(token, data as unknown as Record<string, unknown>);
        showToast(`${data.recordType} berhasil dicatat.`);
      }
      await refreshData(token, user.role);
      setMaintenanceModal({ open: false, editing: null });
    } catch (err) {
      handleApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDeleteMaintenance = (record: MaintenanceRecord) => {
    setConfirmDelete({
      title: 'Hapus riwayat servis / KIR?',
      message: `Catatan ${record.recordType} untuk ${record.plateNumber} akan dihapus permanen.`,
      onConfirm: async () => {
        if (!token || !user) return;
        try {
          await api.deleteMaintenance(token, record.id);
          await refreshData(token, user.role);
          showToast('Riwayat servis / KIR telah dihapus.');
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  // --- Quick Renewal ---
  const handleSaveRenewal = async (data: RenewalFormData) => {
    if (!token || !user) return;
    setSaving(true);
    try {
      await api.createRenewal(token, {
        vehicleId: data.alert.vehicleId,
        kind: data.alert.kind,
        renewalDate: data.renewalDate,
        nextDueDate: data.nextDueDate,
        cost: data.cost,
        agency: data.agency,
        notes: data.notes,
        logToExpense: data.logToExpense,
      });
      await refreshData(token, user.role);
      showToast(`Jadwal ${data.alert.kind} ${data.alert.plateNumber} berhasil diperbarui.`);
      setRenewalAlert(null);
    } catch (err) {
      handleApiError(err);
    } finally {
      setSaving(false);
    }
  };

  // --- User Management (Admin) ---
  const handleCreateUser = async (data: {
    username: string;
    displayName: string;
    password: string;
    role: UserRole;
  }) => {
    if (!token || !user) return;
    await api.createUser(token, data);
    await refreshData(token, user.role);
    showToast(`Akun @${data.username} berhasil dibuat.`);
  };

  const handleRequestDeleteUser = (target: AppUser) => {
    setConfirmDelete({
      title: `Hapus akun @${target.username}?`,
      message: `Akun ${target.displayName} tidak lagi dapat masuk ke aplikasi Armada SPPG.`,
      onConfirm: async () => {
        if (!token || !user) return;
        try {
          await api.deleteUser(token, target.id);
          await refreshData(token, user.role);
          showToast(`Akun @${target.username} telah dihapus.`);
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm font-medium text-teal-800">Memuat ruang kerja...</div>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <AuthGate
        needsSetup={needsSetup}
        defaultAdminUsername={defaultAdminUsername}
        onLogin={handleLogin}
        onSetupAdmin={handleSetupAdmin}
        errorMessage={authError}
      />
    );
  }

  const meta = SECTION_META[activeSection];

  return (
    <div className="min-h-screen flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        alertCount={actionableAlertCount}
        overdueCount={overdueCount}
        userName={user.displayName}
        username={user.username}
        userRole={user.role}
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
                  canDelete={user.role === 'admin'}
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

              {activeSection === 'users' && user.role === 'admin' && (
                <UsersView
                  users={usersList}
                  currentUserId={user.id}
                  onCreateUser={handleCreateUser}
                  onDeleteUser={handleRequestDeleteUser}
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
