import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { addDays, format, subDays } from 'date-fns';
import { createServer as createViteServer } from 'vite';

// --- Types ---
type UserRole = 'admin' | 'operator';

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredVehicle {
  id: string;
  ownerId: string;
  plateNumber: string;
  brandModel: string;
  year: number;
  vehicleType: 'Blind Van' | 'Box Pendingin' | 'Pick Up' | 'Minibus' | 'Truk Box';
  sppgUnit: string;
  picName: string;
  picPhone: string;
  loanDate: string;
  status: 'Aktif' | 'Perawatan' | 'Nonaktif';
  odometer: number;
  taxAnnualDue: string;
  tax5YearDue: string;
  kirRequired: boolean;
  kirDue: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredExpense {
  id: string;
  ownerId: string;
  vehicleId: string;
  plateNumber: string;
  sppgUnit: string;
  date: string;
  monthKey: string;
  category:
    | 'BBM'
    | 'Tol & Parkir'
    | 'Servis & Perbaikan'
    | 'Pajak & STNK'
    | 'Uji KIR'
    | 'Suku Cadang & Ban'
    | 'Lainnya';
  amount: number;
  odometer: number;
  vendor: string;
  receiptNo: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredMaintenance {
  id: string;
  ownerId: string;
  vehicleId: string;
  plateNumber: string;
  sppgUnit: string;
  recordType: 'Servis Berkala' | 'Perbaikan' | 'Uji KIR' | 'Perpanjangan Pajak';
  date: string;
  odometer: number;
  workshopOrAgency: string;
  resultStatus: 'Selesai' | 'Lulus' | 'Perlu Perbaikan' | 'Terjadwal';
  nextDueDate: string;
  nextDueOdometer: number;
  cost: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

interface StoreData {
  users: StoredUser[];
  vehicles: StoredVehicle[];
  expenses: StoredExpense[];
  maintenance: StoredMaintenance[];
  demoSeeded: boolean;
}

interface AuthSessionUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

interface AuthedRequest extends Request {
  user?: AuthSessionUser;
}

// --- Constants & Validation ---
const VEHICLE_TYPES = ['Blind Van', 'Box Pendingin', 'Pick Up', 'Minibus', 'Truk Box'] as const;
const VEHICLE_STATUSES = ['Aktif', 'Perawatan', 'Nonaktif'] as const;
const EXPENSE_CATEGORIES = [
  'BBM',
  'Tol & Parkir',
  'Servis & Perbaikan',
  'Pajak & STNK',
  'Uji KIR',
  'Suku Cadang & Ban',
  'Lainnya',
] as const;
const MAINTENANCE_TYPES = [
  'Servis Berkala',
  'Perbaikan',
  'Uji KIR',
  'Perpanjangan Pajak',
] as const;
const MAINTENANCE_STATUSES = ['Selesai', 'Lulus', 'Perlu Perbaikan', 'Terjadwal'] as const;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PLATE_RE = /^[A-Z0-9\s\-]+$/;
const USERNAME_RE = /^[a-zA-Z0-9._\-]{3,32}$/;

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const ENV_ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'Obym').trim();
const ENV_ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();

// --- Persistent JSON Store ---
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureStoreFile(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      users: [],
      vehicles: [],
      expenses: [],
      maintenance: [],
      demoSeeded: false,
    };
    writeStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      maintenance: Array.isArray(parsed.maintenance) ? parsed.maintenance : [],
      demoSeeded: Boolean(parsed.demoSeeded),
    };
  } catch {
    return {
      users: [],
      vehicles: [],
      expenses: [],
      maintenance: [],
      demoSeeded: false,
    };
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

let store: StoreData = ensureStoreFile();

// --- Crypto Helpers ---
function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createSessionToken(user: AuthSessionUser): string {
  const payload = {
    uid: user.id,
    username: user.username,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): AuthSessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!safeStringEqual(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      uid?: string;
      username?: string;
      role?: UserRole;
      exp?: number;
    };
    if (!payload.uid || !payload.exp || Date.now() > payload.exp) return null;

    // Env-configured admin user
    if (ENV_ADMIN_PASSWORD && payload.uid === 'env-admin') {
      return {
        id: 'env-admin',
        username: ENV_ADMIN_USERNAME,
        displayName: `${ENV_ADMIN_USERNAME} (Admin)`,
        role: 'admin',
        createdAt: new Date(0).toISOString(),
      };
    }

    const found = store.users.find((u) => u.id === payload.uid);
    if (!found) return null;
    return toPublicUser(found);
  } catch {
    return null;
  }
}

function toPublicUser(u: StoredUser): AuthSessionUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    createdAt: u.createdAt,
  };
}

function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
}

// --- Simple Rate Limiter for Auth Routes ---
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, max = 15, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

// --- Middleware ---
function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi login diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = header.slice(7).trim();
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
    return;
  }
  req.user = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Akses khusus admin. Akun Anda tidak memiliki izin untuk tindakan ini.' });
    return;
  }
  next();
}

// --- Validation Helpers ---
function sanitizeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeNumber(val: unknown, min: number, max: number): number | null {
  const n = Number(val);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n);
}

function validateVehiclePayload(body: Record<string, unknown>) {
  const plateNumber = sanitizeStr(body.plateNumber, 24)
    .toUpperCase()
    .replace(/\s+/g, ' ');
  if (plateNumber.length < 3 || !PLATE_RE.test(plateNumber)) {
    return { error: 'Plat nomor minimal 3 karakter (huruf kapital, angka, spasi, atau strip).' };
  }
  const brandModel = sanitizeStr(body.brandModel, 80);
  if (brandModel.length < 2) {
    return { error: 'Merk / model kendaraan wajib diisi minimal 2 karakter.' };
  }
  const year = sanitizeNumber(body.year, 1990, 2035);
  if (year === null) {
    return { error: 'Tahun kendaraan harus antara 1990 hingga 2035.' };
  }
  const vehicleType = String(body.vehicleType || '');
  if (!VEHICLE_TYPES.includes(vehicleType as (typeof VEHICLE_TYPES)[number])) {
    return { error: 'Jenis kendaraan tidak valid.' };
  }
  const sppgUnit = sanitizeStr(body.sppgUnit, 100);
  if (sppgUnit.length < 2) {
    return { error: 'Unit dapur SPPG wajib diisi.' };
  }
  const picName = sanitizeStr(body.picName, 80);
  if (picName.length < 1) {
    return { error: 'Nama PIC wajib diisi.' };
  }
  const picPhone = sanitizeStr(body.picPhone, 24);
  const loanDate = sanitizeStr(body.loanDate, 10);
  const taxAnnualDue = sanitizeStr(body.taxAnnualDue, 10);
  const tax5YearDue = sanitizeStr(body.tax5YearDue, 10);
  if (!ISO_DATE_RE.test(loanDate) || !ISO_DATE_RE.test(taxAnnualDue) || !ISO_DATE_RE.test(tax5YearDue)) {
    return { error: 'Format tanggal pinjam dan jatuh tempo pajak harus YYYY-MM-DD.' };
  }
  const status = String(body.status || '');
  if (!VEHICLE_STATUSES.includes(status as (typeof VEHICLE_STATUSES)[number])) {
    return { error: 'Status kendaraan tidak valid.' };
  }
  const odometer = sanitizeNumber(body.odometer, 0, 9999999);
  if (odometer === null) {
    return { error: 'Nilai odometer tidak valid.' };
  }
  const kirRequired = Boolean(body.kirRequired);
  const kirDue = kirRequired ? sanitizeStr(body.kirDue, 10) : '';
  if (kirRequired && !ISO_DATE_RE.test(kirDue)) {
    return { error: 'Tanggal jatuh tempo Uji KIR wajib diisi.' };
  }
  const notes = sanitizeStr(body.notes, 500);

  return {
    data: {
      plateNumber,
      brandModel,
      year,
      vehicleType: vehicleType as StoredVehicle['vehicleType'],
      sppgUnit,
      picName,
      picPhone,
      loanDate,
      status: status as StoredVehicle['status'],
      odometer,
      taxAnnualDue,
      tax5YearDue,
      kirRequired,
      kirDue,
      notes,
    },
  };
}

function validateExpensePayload(body: Record<string, unknown>) {
  const vehicleId = sanitizeStr(body.vehicleId, 128);
  const vehicle = store.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) {
    return { error: 'Kendaraan tidak ditemukan.' };
  }
  const date = sanitizeStr(body.date, 10);
  if (!ISO_DATE_RE.test(date)) {
    return { error: 'Tanggal transaksi tidak valid.' };
  }
  const category = String(body.category || '');
  if (!EXPENSE_CATEGORIES.includes(category as (typeof EXPENSE_CATEGORIES)[number])) {
    return { error: 'Kategori pengeluaran tidak valid.' };
  }
  const amount = sanitizeNumber(body.amount, 0, 1000000000);
  const odometer = sanitizeNumber(body.odometer ?? 0, 0, 9999999);
  if (amount === null || odometer === null) {
    return { error: 'Nominal atau odometer tidak valid.' };
  }

  return {
    vehicle,
    data: {
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      sppgUnit: vehicle.sppgUnit,
      date,
      monthKey: date.slice(0, 7),
      category: category as StoredExpense['category'],
      amount,
      odometer,
      vendor: sanitizeStr(body.vendor, 120),
      receiptNo: sanitizeStr(body.receiptNo, 60),
      description: sanitizeStr(body.description, 400),
    },
  };
}

function validateMaintenancePayload(body: Record<string, unknown>) {
  const vehicleId = sanitizeStr(body.vehicleId, 128);
  const vehicle = store.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) {
    return { error: 'Kendaraan tidak ditemukan.' };
  }
  const recordType = String(body.recordType || '');
  if (!MAINTENANCE_TYPES.includes(recordType as (typeof MAINTENANCE_TYPES)[number])) {
    return { error: 'Jenis kegiatan tidak valid.' };
  }
  const date = sanitizeStr(body.date, 10);
  if (!ISO_DATE_RE.test(date)) {
    return { error: 'Tanggal kegiatan tidak valid.' };
  }
  const resultStatus = String(body.resultStatus || '');
  if (!MAINTENANCE_STATUSES.includes(resultStatus as (typeof MAINTENANCE_STATUSES)[number])) {
    return { error: 'Status hasil tidak valid.' };
  }
  const nextDueDate = sanitizeStr(body.nextDueDate, 10);
  if (nextDueDate && !ISO_DATE_RE.test(nextDueDate)) {
    return { error: 'Tanggal jadwal berikutnya tidak valid.' };
  }
  const odometer = sanitizeNumber(body.odometer ?? 0, 0, 9999999);
  const nextDueOdometer = sanitizeNumber(body.nextDueOdometer ?? 0, 0, 9999999);
  const cost = sanitizeNumber(body.cost ?? 0, 0, 1000000000);
  if (odometer === null || nextDueOdometer === null || cost === null) {
    return { error: 'Angka odometer atau biaya tidak valid.' };
  }

  return {
    vehicle,
    data: {
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      sppgUnit: vehicle.sppgUnit,
      recordType: recordType as StoredMaintenance['recordType'],
      date,
      odometer,
      workshopOrAgency: sanitizeStr(body.workshopOrAgency, 120),
      resultStatus: resultStatus as StoredMaintenance['resultStatus'],
      nextDueDate,
      nextDueOdometer,
      cost,
      notes: sanitizeStr(body.notes, 600),
    },
  };
}

function isoOffset(days: number): string {
  const base = new Date();
  const target = days >= 0 ? addDays(base, days) : subDays(base, Math.abs(days));
  return format(target, 'yyyy-MM-dd');
}

// --- Express App ---
async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (no X-Frame-Options to stay iframe-compatible)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Auth Status & Setup ---
  app.get('/api/auth/status', (_req, res) => {
    const hasEnvAdmin = ENV_ADMIN_PASSWORD.length > 0;
    const hasDbAdmin = store.users.some((u) => u.role === 'admin');
    res.json({
      needsSetup: !hasEnvAdmin && !hasDbAdmin,
      defaultAdminUsername: ENV_ADMIN_USERNAME,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`setup:${clientIp}`, 10, 60_000)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan. Silakan tunggu sebentar.' });
      return;
    }

    const hasEnvAdmin = ENV_ADMIN_PASSWORD.length > 0;
    const hasDbAdmin = store.users.some((u) => u.role === 'admin');
    if (hasEnvAdmin || hasDbAdmin) {
      res.status(409).json({ error: 'Akun admin sudah diaktifkan sebelumnya. Silakan langsung login.' });
      return;
    }

    const username = sanitizeStr(req.body?.username, 32) || ENV_ADMIN_USERNAME;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = sanitizeStr(req.body?.displayName, 80) || `${username} (Admin)`;

    if (!USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Username harus 3–32 karakter (huruf, angka, titik, strip, atau garis bawah).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const adminUser: StoredUser = {
      id: genId('usr'),
      username,
      displayName,
      role: 'admin',
      salt,
      passwordHash: hash,
      createdAt: now,
    };

    store.users.push(adminUser);
    writeStore(store);

    const publicUser = toPublicUser(adminUser);
    const token = createSessionToken(publicUser);
    res.status(201).json({ token, user: publicUser });
  });

  app.post('/api/auth/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`login:${clientIp}`, 20, 60_000)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan login. Silakan tunggu 1 menit.' });
      return;
    }

    const username = sanitizeStr(req.body?.username, 32);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    // Check env-configured admin override first
    if (
      ENV_ADMIN_PASSWORD &&
      username.toLowerCase() === ENV_ADMIN_USERNAME.toLowerCase() &&
      safeStringEqual(password, ENV_ADMIN_PASSWORD)
    ) {
      const publicUser: AuthSessionUser = {
        id: 'env-admin',
        username: ENV_ADMIN_USERNAME,
        displayName: `${ENV_ADMIN_USERNAME} (Admin)`,
        role: 'admin',
        createdAt: new Date(0).toISOString(),
      };
      const token = createSessionToken(publicUser);
      res.json({ token, user: publicUser });
      return;
    }

    const user = store.users.find(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    );
    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    const publicUser = toPublicUser(user);
    const token = createSessionToken(publicUser);
    res.json({ token, user: publicUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // --- Admin User Management ---
  app.get('/api/users', requireAuth, requireAdmin, (_req, res) => {
    const list: AuthSessionUser[] = [];
    if (ENV_ADMIN_PASSWORD) {
      list.push({
        id: 'env-admin',
        username: ENV_ADMIN_USERNAME,
        displayName: `${ENV_ADMIN_USERNAME} (Admin Utama)`,
        role: 'admin',
        createdAt: new Date(0).toISOString(),
      });
    }
    for (const u of store.users) {
      list.push(toPublicUser(u));
    }
    res.json({ users: list });
  });

  app.post('/api/users', requireAuth, requireAdmin, (req, res) => {
    const username = sanitizeStr(req.body?.username, 32);
    const displayName = sanitizeStr(req.body?.displayName, 80) || username;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role: UserRole = req.body?.role === 'admin' ? 'admin' : 'operator';

    if (!USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Username harus 3–32 karakter (huruf, angka, titik, strip, garis bawah).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }
    const existsInDb = store.users.some(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    );
    const existsInEnv =
      ENV_ADMIN_PASSWORD && username.toLowerCase() === ENV_ADMIN_USERNAME.toLowerCase();
    if (existsInDb || existsInEnv) {
      res.status(409).json({ error: 'Username sudah digunakan.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const created: StoredUser = {
      id: genId('usr'),
      username,
      displayName,
      role,
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    store.users.push(created);
    writeStore(store);
    res.status(201).json({ user: toPublicUser(created) });
  });

  app.delete('/api/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = req.params.id;
    if (targetId === 'env-admin') {
      res.status(400).json({ error: 'Admin utama dari konfigurasi server tidak dapat dihapus.' });
      return;
    }
    if (req.user && req.user.id === targetId) {
      res.status(400).json({ error: 'Anda tidak dapat menghapus akun yang sedang dipakai.' });
      return;
    }
    const target = store.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    const remainingAdmins = store.users.filter((u) => u.role === 'admin' && u.id !== targetId);
    if (target.role === 'admin' && !ENV_ADMIN_PASSWORD && remainingAdmins.length === 0) {
      res.status(400).json({ error: 'Minimal harus ada satu akun admin aktif.' });
      return;
    }

    store.users = store.users.filter((u) => u.id !== targetId);
    writeStore(store);
    res.json({ ok: true });
  });

  // --- Bootstrap Fleet Data ---
  app.get('/api/bootstrap', requireAuth, (_req, res) => {
    res.json({
      vehicles: store.vehicles.slice().sort((a, b) => a.plateNumber.localeCompare(b.plateNumber)),
      expenses: store.expenses,
      maintenance: store.maintenance,
      demoSeeded: store.demoSeeded,
    });
  });

  // --- Vehicles CRUD ---
  app.post('/api/vehicles', requireAuth, (req: AuthedRequest, res) => {
    const result = validateVehiclePayload((req.body || {}) as Record<string, unknown>);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const now = new Date().toISOString();
    const vehicle: StoredVehicle = {
      id: genId('veh'),
      ownerId: req.user!.id,
      ...result.data,
      createdAt: now,
      updatedAt: now,
    };
    store.vehicles.push(vehicle);
    writeStore(store);
    res.status(201).json({ vehicle });
  });

  app.put('/api/vehicles/:id', requireAuth, (req, res) => {
    const idx = store.vehicles.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Kendaraan tidak ditemukan.' });
      return;
    }
    const result = validateVehiclePayload((req.body || {}) as Record<string, unknown>);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const updated: StoredVehicle = {
      ...store.vehicles[idx],
      ...result.data,
      updatedAt: new Date().toISOString(),
    };
    store.vehicles[idx] = updated;

    // Keep denormalized plateNumber & sppgUnit synced
    store.expenses = store.expenses.map((e) =>
      e.vehicleId === updated.id
        ? { ...e, plateNumber: updated.plateNumber, sppgUnit: updated.sppgUnit }
        : e
    );
    store.maintenance = store.maintenance.map((m) =>
      m.vehicleId === updated.id
        ? { ...m, plateNumber: updated.plateNumber, sppgUnit: updated.sppgUnit }
        : m
    );
    writeStore(store);
    res.json({ vehicle: updated });
  });

  app.delete('/api/vehicles/:id', requireAuth, requireAdmin, (req, res) => {
    const id = req.params.id;
    const exists = store.vehicles.some((v) => v.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Kendaraan tidak ditemukan.' });
      return;
    }
    store.vehicles = store.vehicles.filter((v) => v.id !== id);
    store.expenses = store.expenses.filter((e) => e.vehicleId !== id);
    store.maintenance = store.maintenance.filter((m) => m.vehicleId !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  // --- Expenses CRUD ---
  app.post('/api/expenses', requireAuth, (req: AuthedRequest, res) => {
    const result = validateExpensePayload((req.body || {}) as Record<string, unknown>);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const now = new Date().toISOString();
    const expense: StoredExpense = {
      id: genId('exp'),
      ownerId: req.user!.id,
      ...result.data,
      createdAt: now,
      updatedAt: now,
    };
    store.expenses.push(expense);

    // Update vehicle odometer if higher
    const vIdx = store.vehicles.findIndex((v) => v.id === result.vehicle.id);
    if (vIdx !== -1 && result.data.odometer > store.vehicles[vIdx].odometer) {
      store.vehicles[vIdx] = {
        ...store.vehicles[vIdx],
        odometer: result.data.odometer,
        updatedAt: now,
      };
    }

    writeStore(store);
    res.status(201).json({ expense });
  });

  app.put('/api/expenses/:id', requireAuth, (req, res) => {
    const idx = store.expenses.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Catatan pengeluaran tidak ditemukan.' });
      return;
    }
    const result = validateExpensePayload((req.body || {}) as Record<string, unknown>);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const now = new Date().toISOString();
    const updated: StoredExpense = {
      ...store.expenses[idx],
      ...result.data,
      updatedAt: now,
    };
    store.expenses[idx] = updated;

    const vIdx = store.vehicles.findIndex((v) => v.id === result.vehicle.id);
    if (vIdx !== -1 && result.data.odometer > store.vehicles[vIdx].odometer) {
      store.vehicles[vIdx] = {
        ...store.vehicles[vIdx],
        odometer: result.data.odometer,
        updatedAt: now,
      };
    }
    writeStore(store);
    res.json({ expense: updated });
  });

  app.delete('/api/expenses/:id', requireAuth, (req, res) => {
    const exists = store.expenses.some((e) => e.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Catatan pengeluaran tidak ditemukan.' });
      return;
    }
    store.expenses = store.expenses.filter((e) => e.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // --- Maintenance & KIR CRUD ---
  app.post('/api/maintenance', requireAuth, (req: AuthedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const result = validateMaintenancePayload(body);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const now = new Date().toISOString();
    const record: StoredMaintenance = {
      id: genId('mnt'),
      ownerId: req.user!.id,
      ...result.data,
      createdAt: now,
      updatedAt: now,
    };
    store.maintenance.push(record);

    if (Boolean(body.logToExpense) && result.data.cost > 0) {
      const catMap: Record<StoredMaintenance['recordType'], StoredExpense['category']> = {
        'Servis Berkala': 'Servis & Perbaikan',
        Perbaikan: 'Servis & Perbaikan',
        'Uji KIR': 'Uji KIR',
        'Perpanjangan Pajak': 'Pajak & STNK',
      };
      store.expenses.push({
        id: genId('exp'),
        ownerId: req.user!.id,
        vehicleId: result.vehicle.id,
        plateNumber: result.vehicle.plateNumber,
        sppgUnit: result.vehicle.sppgUnit,
        date: result.data.date,
        monthKey: result.data.date.slice(0, 7),
        category: catMap[result.data.recordType],
        amount: result.data.cost,
        odometer: result.data.odometer,
        vendor: result.data.workshopOrAgency,
        receiptNo: '',
        description: `${result.data.recordType}${result.data.notes ? ` — ${result.data.notes}` : ''}`.slice(0, 400),
        createdAt: now,
        updatedAt: now,
      });
    }

    const vIdx = store.vehicles.findIndex((v) => v.id === result.vehicle.id);
    if (vIdx !== -1) {
      const vPatch: Partial<StoredVehicle> = {};
      if (result.data.odometer > store.vehicles[vIdx].odometer) {
        vPatch.odometer = result.data.odometer;
      }
      if (Boolean(body.syncVehicleKirDue) && result.data.nextDueDate) {
        vPatch.kirRequired = true;
        vPatch.kirDue = result.data.nextDueDate;
      }
      if (Object.keys(vPatch).length > 0) {
        store.vehicles[vIdx] = {
          ...store.vehicles[vIdx],
          ...vPatch,
          updatedAt: now,
        };
      }
    }

    writeStore(store);
    res.status(201).json({ record });
  });

  app.put('/api/maintenance/:id', requireAuth, (req, res) => {
    const idx = store.maintenance.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Riwayat tidak ditemukan.' });
      return;
    }
    const result = validateMaintenancePayload((req.body || {}) as Record<string, unknown>);
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    const now = new Date().toISOString();
    const updated: StoredMaintenance = {
      ...store.maintenance[idx],
      ...result.data,
      updatedAt: now,
    };
    store.maintenance[idx] = updated;
    writeStore(store);
    res.json({ record: updated });
  });

  app.delete('/api/maintenance/:id', requireAuth, (req, res) => {
    const exists = store.maintenance.some((m) => m.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Riwayat tidak ditemukan.' });
      return;
    }
    store.maintenance = store.maintenance.filter((m) => m.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // --- Quick Renewal ---
  app.post('/api/renewals', requireAuth, (req: AuthedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const vehicleId = sanitizeStr(body.vehicleId, 128);
    const kind = sanitizeStr(body.kind, 40);
    const renewalDate = sanitizeStr(body.renewalDate, 10);
    const nextDueDate = sanitizeStr(body.nextDueDate, 10);
    const cost = sanitizeNumber(body.cost ?? 0, 0, 1000000000);
    const agency = sanitizeStr(body.agency, 120);
    const notes = sanitizeStr(body.notes, 600);
    const logToExpense = Boolean(body.logToExpense);

    const vIdx = store.vehicles.findIndex((v) => v.id === vehicleId);
    if (vIdx === -1) {
      res.status(404).json({ error: 'Kendaraan tidak ditemukan.' });
      return;
    }
    if (!ISO_DATE_RE.test(renewalDate) || !ISO_DATE_RE.test(nextDueDate) || cost === null) {
      res.status(400).json({ error: 'Data perpanjangan tidak valid.' });
      return;
    }

    const now = new Date().toISOString();
    const vehicle = store.vehicles[vIdx];
    const isKir = kind === 'Uji KIR';
    const is5Yr = kind === 'Pajak 5 Tahunan (STNK)';

    store.vehicles[vIdx] = {
      ...vehicle,
      ...(isKir
        ? { kirRequired: true, kirDue: nextDueDate }
        : is5Yr
          ? { tax5YearDue: nextDueDate }
          : { taxAnnualDue: nextDueDate }),
      updatedAt: now,
    };

    store.maintenance.push({
      id: genId('mnt'),
      ownerId: req.user!.id,
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      sppgUnit: vehicle.sppgUnit,
      recordType: isKir ? 'Uji KIR' : 'Perpanjangan Pajak',
      date: renewalDate,
      odometer: vehicle.odometer,
      workshopOrAgency: agency,
      resultStatus: isKir ? 'Lulus' : 'Selesai',
      nextDueDate,
      nextDueOdometer: 0,
      cost,
      notes,
      createdAt: now,
      updatedAt: now,
    });

    if (logToExpense && cost > 0) {
      store.expenses.push({
        id: genId('exp'),
        ownerId: req.user!.id,
        vehicleId: vehicle.id,
        plateNumber: vehicle.plateNumber,
        sppgUnit: vehicle.sppgUnit,
        date: renewalDate,
        monthKey: renewalDate.slice(0, 7),
        category: isKir ? 'Uji KIR' : 'Pajak & STNK',
        amount: cost,
        odometer: vehicle.odometer,
        vendor: agency,
        receiptNo: '',
        description: notes.slice(0, 400),
        createdAt: now,
        updatedAt: now,
      });
    }

    writeStore(store);
    res.json({ ok: true });
  });

  // --- One-time Demo Seeder ---
  app.post('/api/demo-seed', requireAuth, (req: AuthedRequest, res) => {
    if (store.demoSeeded || store.vehicles.length > 0) {
      res.status(409).json({ error: 'Data contoh sudah pernah dimuat.' });
      return;
    }

    const now = new Date().toISOString();
    const nowMonth = format(new Date(), 'yyyy-MM');
    const uid = req.user!.id;

    const vehicles: StoredVehicle[] = [
      {
        id: 'veh-demo-1',
        ownerId: uid,
        plateNumber: 'D 8412 SPG',
        brandModel: 'Daihatsu Gran Max BV 1.3',
        year: 2023,
        vehicleType: 'Blind Van',
        sppgUnit: 'SPPG Kec. Sukajadi',
        picName: 'Budi Santoso',
        picPhone: '0812-8834-1021',
        loanDate: isoOffset(-180),
        status: 'Aktif',
        odometer: 42350,
        taxAnnualDue: isoOffset(-4),
        tax5YearDue: isoOffset(420),
        kirRequired: true,
        kirDue: isoOffset(9),
        notes: 'Unit distribusi ompreng pagi dan siang wilayah Sukajadi.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'veh-demo-2',
        ownerId: uid,
        plateNumber: 'D 9104 SPB',
        brandModel: 'Toyota HiAce Commuter Box',
        year: 2024,
        vehicleType: 'Box Pendingin',
        sppgUnit: 'SPPG Kec. Coblong',
        picName: 'Hendra Wijaya',
        picPhone: '0813-2219-4402',
        loanDate: isoOffset(-120),
        status: 'Aktif',
        odometer: 28900,
        taxAnnualDue: isoOffset(18),
        tax5YearDue: isoOffset(740),
        kirRequired: true,
        kirDue: isoOffset(11),
        notes: 'Dilengkapi box pendingin bahan pangan segar.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'veh-demo-3',
        ownerId: uid,
        plateNumber: 'D 8731 SPC',
        brandModel: 'Suzuki Carry Pick Up FD',
        year: 2022,
        vehicleType: 'Pick Up',
        sppgUnit: 'SPPG Kec. Cicendo',
        picName: 'Rudi Hartono',
        picPhone: '0852-9011-7833',
        loanDate: isoOffset(-240),
        status: 'Perawatan',
        odometer: 61200,
        taxAnnualDue: isoOffset(84),
        tax5YearDue: isoOffset(26),
        kirRequired: true,
        kirDue: isoOffset(65),
        notes: 'Digunakan untuk angkut logistik bahan kering dari gudang pusat.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'veh-demo-4',
        ownerId: uid,
        plateNumber: 'D 1625 SPA',
        brandModel: 'Mitsubishi L300 Box',
        year: 2024,
        vehicleType: 'Truk Box',
        sppgUnit: 'SPPG Kec. Antapani',
        picName: 'Agus Pratama',
        picPhone: '0817-5540-9910',
        loanDate: isoOffset(-95),
        status: 'Aktif',
        odometer: 19450,
        taxAnnualDue: isoOffset(165),
        tax5YearDue: isoOffset(920),
        kirRequired: true,
        kirDue: isoOffset(118),
        notes: 'Kondisi prima, rutin distribusi 6 hari per minggu.',
        createdAt: now,
        updatedAt: now,
      },
    ];

    const expenses: StoredExpense[] = [
      {
        id: 'exp-demo-1',
        ownerId: uid,
        vehicleId: 'veh-demo-1',
        plateNumber: 'D 8412 SPG',
        sppgUnit: 'SPPG Kec. Sukajadi',
        date: isoOffset(0),
        monthKey: nowMonth,
        category: 'BBM',
        amount: 350000,
        odometer: 42350,
        vendor: 'SPBU Pertamina Pasteur',
        receiptNo: 'STR-2026-0412',
        description: 'Pengisian Pertalite penuh untuk distribusi rute pagi.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'exp-demo-2',
        ownerId: uid,
        vehicleId: 'veh-demo-2',
        plateNumber: 'D 9104 SPB',
        sppgUnit: 'SPPG Kec. Coblong',
        date: isoOffset(-2),
        monthKey: nowMonth,
        category: 'BBM',
        amount: 480000,
        odometer: 28900,
        vendor: 'SPBU Pertamina Dago',
        receiptNo: 'STR-2026-0408',
        description: 'Solar Dexlite untuk pengiriman bahan dingin.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'exp-demo-3',
        ownerId: uid,
        vehicleId: 'veh-demo-3',
        plateNumber: 'D 8731 SPC',
        sppgUnit: 'SPPG Kec. Cicendo',
        date: isoOffset(-5),
        monthKey: nowMonth,
        category: 'Servis & Perbaikan',
        amount: 1250000,
        odometer: 61200,
        vendor: 'Bengkel Resmi Suzuki Soekarno-Hatta',
        receiptNo: 'INV-SZK-9921',
        description: 'Ganti oli mesin, filter oli, dan kampas rem depan.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'exp-demo-4',
        ownerId: uid,
        vehicleId: 'veh-demo-3',
        plateNumber: 'D 8731 SPC',
        sppgUnit: 'SPPG Kec. Cicendo',
        date: isoOffset(-4),
        monthKey: nowMonth,
        category: 'Suku Cadang & Ban',
        amount: 640000,
        odometer: 61200,
        vendor: 'Toko Ban & Aki Mitra Jaya',
        receiptNo: 'MJ-2026-119',
        description: 'Penggantian 1 set kampas rem belakang & wiper.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'exp-demo-5',
        ownerId: uid,
        vehicleId: 'veh-demo-4',
        plateNumber: 'D 1625 SPA',
        sppgUnit: 'SPPG Kec. Antapani',
        date: isoOffset(-7),
        monthKey: nowMonth,
        category: 'Tol & Parkir',
        amount: 185000,
        odometer: 19450,
        vendor: 'Top Up E-Toll Mandiri',
        receiptNo: 'ET-88210',
        description: 'Saldo operasional tol distribusi mingguan Antapani.',
        createdAt: now,
        updatedAt: now,
      },
    ];

    const maintenance: StoredMaintenance[] = [
      {
        id: 'mnt-demo-1',
        ownerId: uid,
        vehicleId: 'veh-demo-3',
        plateNumber: 'D 8731 SPC',
        sppgUnit: 'SPPG Kec. Cicendo',
        recordType: 'Servis Berkala',
        date: isoOffset(-5),
        odometer: 61200,
        workshopOrAgency: 'Bengkel Resmi Suzuki Soekarno-Hatta',
        resultStatus: 'Selesai',
        nextDueDate: isoOffset(90),
        nextDueOdometer: 66200,
        cost: 1250000,
        notes: 'Servis rutin 60.000 km: oli mesin, filter udara, dan setel rem.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'mnt-demo-2',
        ownerId: uid,
        vehicleId: 'veh-demo-4',
        plateNumber: 'D 1625 SPA',
        sppgUnit: 'SPPG Kec. Antapani',
        recordType: 'Uji KIR',
        date: isoOffset(-62),
        odometer: 17800,
        workshopOrAgency: 'UPT Pengujian Kendaraan Bermotor Dishub',
        resultStatus: 'Lulus',
        nextDueDate: isoOffset(118),
        nextDueOdometer: 0,
        cost: 175000,
        notes: 'Seluruh komponen pengereman, lampu, dan emisi lolos uji.',
        createdAt: now,
        updatedAt: now,
      },
    ];

    store.vehicles = vehicles;
    store.expenses = expenses;
    store.maintenance = maintenance;
    store.demoSeeded = true;
    writeStore(store);

    res.json({ ok: true });
  });

  // Unknown API route returns 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // --- Vite middleware (dev) / Static serving (prod) ---
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Armada SPPG server running on http://localhost:${port}`);
  });
}

void startServer();
