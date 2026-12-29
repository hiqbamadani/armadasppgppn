import {
  Bell,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Truck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { NavSection, UserRole } from '../types';
import { cn } from '../lib/utils';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  alertCount: number;
  overdueCount: number;
  userName: string;
  username: string;
  userRole: UserRole;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  iconColor: string;
  activeBg: string;
  hoverBg: string;
  adminOnly?: boolean;
}[] = [
  {
    id: 'overview',
    label: 'Ringkasan',
    icon: LayoutDashboard,
    iconColor: 'text-teal-600',
    activeBg: 'bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-sm',
    hoverBg: 'hover:bg-teal-100/70 hover:text-teal-900',
  },
  {
    id: 'vehicles',
    label: 'Armada SPPG',
    icon: Truck,
    iconColor: 'text-sky-600',
    activeBg: 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm',
    hoverBg: 'hover:bg-sky-100/70 hover:text-sky-900',
  },
  {
    id: 'expenses',
    label: 'Pengeluaran',
    icon: ReceiptText,
    iconColor: 'text-emerald-600',
    activeBg: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm',
    hoverBg: 'hover:bg-emerald-100/70 hover:text-emerald-900',
  },
  {
    id: 'maintenance',
    label: 'Servis & KIR',
    icon: Wrench,
    iconColor: 'text-amber-600',
    activeBg: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm',
    hoverBg: 'hover:bg-amber-100/70 hover:text-amber-900',
  },
  {
    id: 'alerts',
    label: 'Jadwal & Notifikasi',
    icon: Bell,
    iconColor: 'text-rose-600',
    activeBg: 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm',
    hoverBg: 'hover:bg-rose-100/70 hover:text-rose-900',
  },
  {
    id: 'reports',
    label: 'Laporan Bulanan',
    icon: FileSpreadsheet,
    iconColor: 'text-indigo-600',
    activeBg: 'bg-gradient-to-r from-indigo-500 to-blue-500 text-white shadow-sm',
    hoverBg: 'hover:bg-indigo-100/70 hover:text-indigo-900',
  },
  {
    id: 'users',
    label: 'Manajemen Pengguna',
    icon: Users,
    iconColor: 'text-violet-600',
    activeBg: 'bg-gradient-to-r from-violet-500 to-purple-500 text-white shadow-sm',
    hoverBg: 'hover:bg-violet-100/70 hover:text-violet-900',
    adminOnly: true,
  },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  alertCount,
  overdueCount,
  userName,
  username,
  userRole,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || userRole === 'admin'
  );

  const handleSelect = (id: NavSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-teal-50/90 via-white to-sky-50/90 text-slate-800 w-[252px] border-r border-teal-200/70 shadow-sm">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-teal-100 shrink-0 bg-white/70">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Truck className="w-4.5 h-4.5" />
          </div>
          <span className="text-base font-bold tracking-tight text-teal-950 whitespace-nowrap">
            Armada SPPG
          </span>
        </div>
        <button
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-teal-800 hover:bg-teal-100/70 rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto" aria-label="Navigasi utama">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const showCount = item.id === 'alerts' && alertCount > 0;

          return (
            <button
              key={item.id}
              onClick={() => handleSelect(item.id)}
              className={cn(
                'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap',
                active
                  ? item.activeBg
                  : cn('text-slate-700', item.hoverBg)
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0',
                    active ? 'text-white' : item.iconColor
                  )}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {showCount && (
                <span
                  className={cn(
                    'font-mono text-xs tabular-nums font-bold px-2 py-0.5 rounded-full shrink-0',
                    active
                      ? 'bg-white/25 text-white'
                      : overdueCount > 0
                        ? 'bg-rose-500 text-white'
                        : 'bg-amber-400 text-slate-950'
                  )}
                >
                  {alertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account footer */}
      <div className="p-4 border-t border-teal-100 bg-gradient-to-br from-teal-50/80 to-sky-100/60 shrink-0">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-500 to-sky-500 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
            {(userName || username || 'A').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-slate-900 truncate">{userName}</div>
            <div className="text-xs text-teal-700 truncate">
              @{username} · {userRole === 'admin' ? 'Admin' : 'Operator'}
            </div>
          </div>
        </div>
        <button
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200/80 rounded-lg transition-colors cursor-pointer shadow-xs"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-[252px]">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
