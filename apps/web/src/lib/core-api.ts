export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  roleCode: string;
  roleName: string;
  isDummy: boolean;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
  sessionId: string;
  user: AuthUser;
}

export interface CurrentUser {
  id: string;
  username: string;
  fullName: string;
  isActive: boolean;
  isDummy: boolean;
  lastLoginAt: string | null;
  role: { id: string; code: string; name: string };
}

export interface ClinicUnit {
  id: string;
  code: string;
  name: string;
  unitType: string;
  bpjsCode: string | null;
  isActive: boolean;
}

export interface AuditLogItem {
  id: string;
  moduleCode: string;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
  actor?: {
    id: string;
    username: string;
    fullName: string;
  } | null;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

async function withSessionLock<T>(operation: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request('sim-klinik-session', operation);
  return operation();
}

async function requestLogin(username: string, password: string): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/core/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const retryAfterSeconds = Number(errBody.retryAfterSeconds);
    if (res.status === 429 && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
      const retryAfterMinutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
      throw new Error(
        `Terlalu banyak percobaan login. Coba kembali sekitar ${retryAfterMinutes} menit lagi.`,
      );
    }
    throw new Error(errBody.message || 'Gagal login ke sistem');
  }

  return res.json() as Promise<LoginResponse>;
}

export function loginCore(username: string, password: string) {
  return withSessionLock(() => requestLogin(username, password));
}

let refreshRequest: Promise<LoginResponse | null> | null = null;
export function refreshCore() {
  if (!refreshRequest) {
    refreshRequest = withSessionLock(async () => {
      const response = await fetch(`${API_BASE}/core/auth/refresh`, { method: 'POST', credentials: 'include' });
      if (response.status === 401) return null;
      if (!response.ok) throw new Error('Gagal memperbarui sesi');
      return response.json() as Promise<LoginResponse>;
    }).finally(() => { refreshRequest = null; });
  }
  return refreshRequest;
}

export function logoutCore() {
  return withSessionLock(async () => {
    const response = await fetch(`${API_BASE}/core/auth/logout`, { method: 'POST', credentials: 'include', keepalive: true });
    if (!response.ok) throw new Error('Gagal mengakhiri sesi');
  });
}

export async function fetchCurrentUser(token: string): Promise<CurrentUser | null> {
  const res = await fetch(`${API_BASE}/core/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error('Gagal memeriksa sesi login');

  return res.json() as Promise<CurrentUser>;
}

export async function fetchClinicUnits(token: string): Promise<ClinicUnit[]> {
  const res = await fetch(`${API_BASE}/core/units`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error('Gagal mengambil daftar unit layanan');
  }

  return res.json() as Promise<ClinicUnit[]>;
}

export async function fetchAuditLogs(token: string, limit = 20): Promise<AuditLogItem[]> {
  const res = await fetch(`${API_BASE}/core/audit-logs?limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error('Gagal mengambil audit log');
  }

  return res.json() as Promise<AuditLogItem[]>;
}
