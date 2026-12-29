import type { AppUser, Expense, MaintenanceRecord, UserRole, Vehicle } from '../types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
        ? payload.error
        : `Permintaan gagal (${res.status}).`;
    throw new ApiError(message, res.status);
  }

  return payload as T;
}

export const api = {
  getAuthStatus: () =>
    requestJson<{ needsSetup: boolean; defaultAdminUsername: string }>('/api/auth/status'),

  setupAdmin: (data: { username: string; displayName: string; password: string }) =>
    requestJson<{ token: string; user: AppUser }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  login: (username: string, password: string) =>
    requestJson<{ token: string; user: AppUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logout: (token: string | null) =>
    requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token),

  bootstrap: (token: string) =>
    requestJson<{
      vehicles: Vehicle[];
      expenses: Expense[];
      maintenance: MaintenanceRecord[];
      demoSeeded: boolean;
    }>('/api/bootstrap', {}, token),

  seedDemo: (token: string) =>
    requestJson<{ ok: boolean }>('/api/demo-seed', { method: 'POST' }, token),

  createVehicle: (token: string, data: Record<string, unknown>) =>
    requestJson<{ vehicle: Vehicle }>(
      '/api/vehicles',
      { method: 'POST', body: JSON.stringify(data) },
      token
    ),

  updateVehicle: (token: string, id: string, data: Record<string, unknown>) =>
    requestJson<{ vehicle: Vehicle }>(
      `/api/vehicles/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token
    ),

  deleteVehicle: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(
      `/api/vehicles/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  createExpense: (token: string, data: Record<string, unknown>) =>
    requestJson<{ expense: Expense }>(
      '/api/expenses',
      { method: 'POST', body: JSON.stringify(data) },
      token
    ),

  updateExpense: (token: string, id: string, data: Record<string, unknown>) =>
    requestJson<{ expense: Expense }>(
      `/api/expenses/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token
    ),

  deleteExpense: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(
      `/api/expenses/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  createMaintenance: (token: string, data: Record<string, unknown>) =>
    requestJson<{ record: MaintenanceRecord }>(
      '/api/maintenance',
      { method: 'POST', body: JSON.stringify(data) },
      token
    ),

  updateMaintenance: (token: string, id: string, data: Record<string, unknown>) =>
    requestJson<{ record: MaintenanceRecord }>(
      `/api/maintenance/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token
    ),

  deleteMaintenance: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(
      `/api/maintenance/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  createRenewal: (token: string, data: Record<string, unknown>) =>
    requestJson<{ ok: boolean }>(
      '/api/renewals',
      { method: 'POST', body: JSON.stringify(data) },
      token
    ),

  getUsers: (token: string) =>
    requestJson<{ users: AppUser[] }>('/api/users', {}, token),

  createUser: (
    token: string,
    data: { username: string; displayName: string; password: string; role: UserRole }
  ) =>
    requestJson<{ user: AppUser }>(
      '/api/users',
      { method: 'POST', body: JSON.stringify(data) },
      token
    ),

  deleteUser: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(
      `/api/users/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
};
