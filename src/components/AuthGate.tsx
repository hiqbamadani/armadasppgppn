import { useState, type FormEvent } from 'react';
import {
  Bell,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Truck,
  User,
} from 'lucide-react';

interface AuthGateProps {
  onLogin: (username: string, password: string) => Promise<void>;
  errorMessage: string | null;
  onClearError: () => void;
}

const HERO_IMAGE = '/src/assets/images/fleet_ppn_office_1798602118738.jpg';

export function AuthGate({ onLogin, errorMessage, onClearError }: AuthGateProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [heroError, setHeroError] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    const cleanUser = username.trim();
    if (cleanUser.length < 3) {
      setLocalError('Username minimal 3 karakter.');
      return;
    }
    if (!cleanUser.includes('@') && !/^[a-zA-Z0-9._\-]{3,32}$/.test(cleanUser)) {
      setLocalError('Username hanya boleh berisi huruf, angka, titik, strip, atau garis bawah.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password minimal 6 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      await onLogin(cleanUser, password);
    } finally {
      setSubmitting(false);
    }
  };

  const shownError = localError || errorMessage;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-teal-100 bg-white/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="h-10 w-10 rounded-lg bg-white flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src="/assets/aistudio/Logo_PPN_7028391e.png"
                alt="Logo PPN Group"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="text-lg font-bold tracking-tight text-teal-950 whitespace-nowrap">
              Armada SPPG PPN
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <span className="whitespace-nowrap">Monitoring Mobil Operasional Dapur SPPG</span>
          </nav>
          <span className="text-xs font-semibold text-teal-700 whitespace-nowrap shrink-0">
            Portal Login
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-6xl w-full mx-auto px-6 py-10 lg:py-14">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Visual & Context Column */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-6">
              <div>
                <p className="text-sm font-semibold text-teal-700 mb-2">
                  Sistem Monitoring Armada Dapur SPPG
                </p>
                <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15] mb-3 [text-wrap:balance]">
                  Pantau operasional, pengeluaran BBM, servis, pajak, dan Uji KIR armada.
                </h1>
                <p className="text-sm lg:text-base text-slate-600 leading-relaxed">
                  Kelola kendaraan yang dipinjamkan ke dapur SPPG langsung di database cloud Firebase dengan sinkronisasi real-time, notifikasi otomatis jatuh tempo, serta laporan bulanan siap unduh dalam format Excel.
                </p>
              </div>

              <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-teal-200/70 bg-teal-50 shadow-sm">
                {!heroError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Armada mobil operasional dapur SPPG"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-teal-600 to-sky-600 flex items-center justify-center p-8 text-white">
                    <div className="text-center">
                      <Truck className="w-10 h-10 mx-auto mb-2 opacity-90" />
                      <p className="text-sm font-semibold">Armada Operasional Dapur SPPG</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Login-only Card */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <div className="w-full max-w-md bg-white border border-teal-200/80 rounded-2xl p-7 sm:p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-500 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      Masuk ke Armada SPPG
                    </h2>
                    <p className="text-xs text-slate-500">
                      Masukkan username dan password akun Anda
                    </p>
                  </div>
                </div>

                {shownError && (
                  <div
                    role="alert"
                    className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed"
                  >
                    {shownError}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="auth-username"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Username
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-username"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Masukkan username"
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password"
                        className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="p-1.5 text-slate-400 hover:text-slate-700 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 disabled:opacity-60 rounded-xl shadow-sm transition-all cursor-pointer mt-2"
                  >
                    {submitting ? 'Memproses...' : 'Masuk'}
                  </button>
                </form>

                <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
                  <div className="flex items-center gap-2.5 text-xs text-slate-600">
                    <Bell className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Pengingat otomatis pajak tahunan, STNK & masa berlaku KIR</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-slate-600">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Rekap bulanan BBM, servis & perawatan siap unduh (.xlsx)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-teal-100 bg-white/80">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Armada SPPG · Monitoring Kendaraan Operasional</span>
          <span>Data tersimpan aman di Firebase Cloud Firestore</span>
        </div>
      </footer>
    </div>
  );
}
