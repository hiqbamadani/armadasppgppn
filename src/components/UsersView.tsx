import { useState, type FormEvent } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import type { AppUser, UserRole } from '../types';

interface UsersViewProps {
  users: AppUser[];
  currentUserId: string;
  onCreateUser: (data: {
    username: string;
    displayName: string;
    password: string;
    role: UserRole;
  }) => Promise<void>;
  onDeleteUser: (user: AppUser) => void;
}

export function UsersView({
  users,
  currentUserId,
  onCreateUser,
  onDeleteUser,
}: UsersViewProps) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('operator');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (username.trim().length < 3) {
      setError('Username minimal 3 karakter.');
      return;
    }
    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }

    setSaving(true);
    try {
      await onCreateUser({
        username: username.trim(),
        displayName: displayName.trim() || username.trim(),
        password,
        role,
      });
      setUsername('');
      setDisplayName('');
      setPassword('');
      setRole('operator');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah akun pengguna.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Create User Form */}
      <div className="lg:col-span-5 bg-gradient-to-br from-violet-50/60 via-white to-teal-50/50 border border-violet-200/70 rounded-xl p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-1.5">
          <div className="w-8 h-8 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
            <UserPlus className="w-4 h-4" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Tambah Akun Pengguna</h2>
        </div>
        <p className="text-xs text-slate-600 mb-5">
          Buat akun untuk staf operator dapur SPPG atau admin tambahan. Password otomatis dienkripsi di server.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Username *
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: operator_sukajadi"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Tampilan
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nama lengkap staf"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Password *
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            >
              <option value="operator">Operator (Monitor & Catat Biaya/Servis)</option>
              <option value="admin">Admin (Akses Penuh Semua Fitur)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-teal-600 hover:from-violet-700 hover:to-teal-700 disabled:opacity-60 rounded-lg shadow-xs transition-all cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Buat Akun'}
          </button>
        </form>
      </div>

      {/* Users List */}
      <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="p-5 bg-gradient-to-r from-violet-50/80 to-teal-50/60 border-b border-violet-100">
          <h2 className="text-base font-bold text-slate-900">Daftar Pengguna Aktif</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {users.length} akun terdaftar dalam sistem Armada SPPG
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/80 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3">Pengguna</th>
                <th className="text-left px-5 py-3">Username</th>
                <th className="text-left px-5 py-3">Role</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                const isEnvAdmin = u.id === 'env-admin';
                return (
                  <tr key={u.id} className="hover:bg-violet-50/35 transition-colors">
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-900">
                      {u.displayName}
                      {isSelf && (
                        <span className="text-xs font-normal text-slate-500 ml-1.5">
                          (Anda)
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                      @{u.username}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold">
                      <span
                        className={
                          u.role === 'admin' ? 'text-violet-700' : 'text-teal-700'
                        }
                      >
                        {u.role === 'admin' ? 'Admin' : 'Operator'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {!isSelf && !isEnvAdmin ? (
                        <button
                          onClick={() => onDeleteUser(u)}
                          title="Hapus akun"
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Aktif</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
