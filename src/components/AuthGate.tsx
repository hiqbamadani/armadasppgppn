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
  UserPlus,
} from 'lucide-react';

interface AuthGateProps {
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (username: string, displayName: string, password: string) => Promise<void>;
  errorMessage: string | null;
  onClearError: () => void;
  firebaseProjectId: string;
}

const HERO_IMAGE = '/src/assets/images/fleet_hero_van_1798516369912.jpg';

export function AuthGate({
  onLogin,
  onRegister,
  errorMessage,
  onClearError,
  firebaseProjectId,
}: AuthGateProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [heroError, setHeroError] = useState(false);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLocalError(null);
    onClearError();
    if (next === 'register' && !username) {
      setUsername('Obym');
      setDisplayName('Obym (Admin)');
    }
  };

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
    if (mode === 'register' && password !== confirmPassword) {
      setLocalError('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onLogin(cleanUser, password);
      } else {
        await onRegister(
          cleanUser,
          displayName.trim() || cleanUser,
          password
        );
      }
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
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-sky-500 text-white flex items-center justify-center shadow-xs">
              <Truck className="w-4 h-4" />
            </div>
            <span className="text-lg font-bold tracking-tight text-teal-950 whitespace-nowrap">
              Armada SPPG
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

            {/* Username & Password Card */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <div className="w-full max-w-md bg-white border border-teal-200/80 rounded-2xl p-7 sm:p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-500 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                    {mode === 'login' ? (
                      <KeyRound className="w-5 h-5" />
                    ) : (
                      <UserPlus className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      {mode === 'login' ? 'Masuk ke Armada SPPG' : 'Aktivasi Akun Baru'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Autentikasi Firebase via username & password
                    </p>
                  </div>
                </div>

                {/* Mode tabs */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-teal-50/90 border border-teal-100 rounded-xl mb-5">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      mode === 'login'
                        ? 'bg-gradient-to-r from-teal-600 to-sky-600 text-white shadow-xs'
                        : 'text-teal-800 hover:bg-white/70'
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      mode === 'register'
                        ? 'bg-gradient-to-r from-teal-600 to-sky-600 text-white shadow-xs'
                        : 'text-teal-800 hover:bg-white/70'
                    }`}
                  >
                    Aktivasi / Daftar
                  </button>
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
                        placeholder="Contoh: Obym"
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600"
                        required
                      />
                    </div>
                  </div>

                  {mode === 'register' && (
                    <div>
                      <label
                        htmlFor="auth-displayname"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Nama Tampilan
                      </label>
                      <input
                        id="auth-displayname"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nama pengelola armada"
                        className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600"
                      />
                    </div>
                  )}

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
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'login' ? 'Masukkan password' : 'Minimal 6 karakter'}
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

                  {mode === 'register' && (
                    <div>
                      <label
                        htmlFor="auth-confirm"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Konfirmasi Password
                      </label>
                      <input
                        id="auth-confirm"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password"
                        className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600"
                        required
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 disabled:opacity-60 rounded-xl shadow-sm transition-all cursor-pointer mt-2"
                  >
                    {submitting
                      ? 'Memproses...'
                      : mode === 'login'
                        ? 'Masuk'
                        : 'Aktifkan & Masuk'}
                  </button>
                </form>

                {mode === 'register' && (
                  <p className="text-[11px] text-slate-500 mt-4 leading-relaxed">
                    Jika akun <strong>Obym</strong> belum terdaftar di Firebase project{' '}
                    <span className="font-mono">{firebaseProjectId}</span>, gunakan tab ini satu kali untuk mengaktifkannya.
                  </p>
                )}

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
