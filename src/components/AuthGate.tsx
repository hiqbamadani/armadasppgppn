import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, Truck, User } from 'lucide-react';

interface AuthGateProps {
  needsSetup: boolean;
  defaultAdminUsername: string;
  onLogin: (username: string, password: string) => Promise<void>;
  onSetupAdmin: (username: string, displayName: string, password: string) => Promise<void>;
  errorMessage: string | null;
}

const HERO_IMAGE = '/src/assets/images/fleet_hero_van_1798516369912.jpg';

export function AuthGate({
  needsSetup,
  defaultAdminUsername,
  onLogin,
  onSetupAdmin,
  errorMessage,
}: AuthGateProps) {
  const [username, setUsername] = useState(needsSetup ? defaultAdminUsername : '');
  const [displayName, setDisplayName] = useState(needsSetup ? `${defaultAdminUsername} (Admin)` : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [heroError, setHeroError] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setLocalError('Username dan password wajib diisi.');
      return;
    }

    if (needsSetup) {
      if (password.length < 6) {
        setLocalError('Password minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi password tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        await onSetupAdmin(cleanUser, displayName.trim() || `${cleanUser} (Admin)`, password);
      } else {
        await onLogin(cleanUser, password);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const shownError = localError || errorMessage;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Armada SPPG
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <span className="whitespace-nowrap">Monitoring Mobil Operasional Dapur SPPG</span>
          </nav>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
            {needsSetup ? 'Aktivasi Awal Admin' : 'Portal Login'}
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-6xl w-full mx-auto px-6 py-10 lg:py-14">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Visual & Context Column */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-6">
              <div>
                <p className="text-sm font-medium text-teal-700 mb-2">
                  Sistem Monitoring Armada Dapur SPPG
                </p>
                <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15] mb-3 [text-wrap:balance]">
                  Pantau operasional, pengeluaran BBM, servis, pajak, dan Uji KIR armada.
                </h1>
                <p className="text-sm lg:text-base text-slate-600 leading-relaxed">
                  Kelola kendaraan yang dipinjamkan ke dapur SPPG lengkap dengan notifikasi otomatis jatuh tempo serta laporan bulanan siap unduh dalam format Excel.
                </p>
              </div>

              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
                {!heroError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Armada mobil operasional dapur SPPG"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-teal-900 to-slate-800 flex items-center justify-center p-8 text-white">
                    <div className="text-center">
                      <Truck className="w-10 h-10 mx-auto mb-2 opacity-80" />
                      <p className="text-sm font-medium">Armada Operasional Dapur SPPG</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Login / First-run Admin Setup Form */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-7 sm:p-8">
                <div className="mb-6">
                  <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                    {needsSetup ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : (
                      <Lock className="w-5 h-5" />
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {needsSetup ? 'Atur Password Admin' : 'Masuk ke Armada SPPG'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {needsSetup
                      ? `Aktivasi satu kali untuk akun admin utama (${defaultAdminUsername}). Password akan disimpan dalam bentuk hash terenkripsi di server.`
                      : 'Gunakan username dan password akun Anda untuk mengakses dashboard monitoring.'}
                  </p>
                </div>

                {shownError && (
                  <div
                    role="alert"
                    className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                  >
                    {shownError}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Username
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Masukkan username"
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                        required
                      />
                    </div>
                  </div>

                  {needsSetup && (
                    <div>
                      <label
                        htmlFor="setup-displayname"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Nama Tampilan Admin
                      </label>
                      <input
                        id="setup-displayname"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nama lengkap admin"
                        className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={needsSetup ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={needsSetup ? 'Minimal 6 karakter' : 'Masukkan password'}
                        className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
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

                  {needsSetup && (
                    <div>
                      <label
                        htmlFor="setup-confirm"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Konfirmasi Password
                      </label>
                      <input
                        id="setup-confirm"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password"
                        className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                        required
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer mt-2"
                  >
                    {submitting
                      ? 'Memproses...'
                      : needsSetup
                        ? 'Simpan & Masuk sebagai Admin'
                        : 'Masuk'}
                  </button>
                </form>

                {needsSetup && (
                  <p className="text-[11px] text-slate-500 mt-4 leading-relaxed">
                    Role akun ini adalah <strong>admin</strong> dengan akses penuh ke seluruh fitur dan manajemen pengguna. Form ini akan terkunci otomatis setelah diaktifkan.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Armada SPPG · Monitoring Kendaraan Operasional</span>
          <span>Autentikasi username dan password terverifikasi di server</span>
        </div>
      </footer>
    </div>
  );
}
