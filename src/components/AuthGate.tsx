import { useState } from 'react';
import { Bell, FileSpreadsheet, LogIn, ShieldCheck, Truck } from 'lucide-react';

interface AuthGateProps {
  onGoogleSignIn: () => Promise<void>;
  errorMessage: string | null;
}

const HERO_IMAGE = '/src/assets/images/fleet_hero_van_1798516369912.jpg';

export function AuthGate({ onGoogleSignIn, errorMessage }: AuthGateProps) {
  const [submitting, setSubmitting] = useState(false);
  const [heroError, setHeroError] = useState(false);

  const handleClick = async () => {
    setSubmitting(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSubmitting(false);
    }
  };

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
            Portal Firebase Cloud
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
                  Kelola kendaraan yang dipinjamkan ke dapur SPPG langsung di cloud Firebase dengan sinkronisasi real-time, notifikasi otomatis jatuh tempo, serta laporan bulanan siap unduh dalam format Excel.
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

            {/* Firebase Google Sign-In Card */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <div className="w-full max-w-md bg-white border border-teal-200/80 rounded-2xl p-7 sm:p-8 shadow-sm">
                <div className="mb-6">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-500 to-sky-500 text-white flex items-center justify-center mb-4 shadow-xs">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Masuk ke Armada SPPG
                  </h2>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Terhubung langsung ke database <strong>Firebase Firestore</strong> tanpa server perantara. Masuk dengan akun Google Anda untuk mengakses dan menyimpan data armada secara aman.
                  </p>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleClick}
                  disabled={submitting}
                  className="w-full py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 disabled:opacity-60 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {submitting ? 'Menghubungkan ke Google...' : 'Masuk dengan Google'}
                </button>

                <div className="mt-6 pt-5 border-t border-slate-100 space-y-2.5">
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
