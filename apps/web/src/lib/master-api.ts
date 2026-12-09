const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function masterRequest<T>(
  token: string, path: string, method = 'GET', body?: object, signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(API_BASE + path, {
    method, signal, cache: 'no-store',
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = Array.isArray(data?.message) ? data.message.join('. ') : data?.message;
    throw new Error(typeof message === 'string' ? message : 'Permintaan master pengaturan gagal.');
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export type Field = {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'date' | 'time' | 'file' | 'password' | 'checkbox';
  required?: boolean;
  options?: readonly string[];
  ref?: string;
  min?: number;
  max?: number;
  integer?: boolean;
  lockOnEdit?: boolean;
};

export type MasterRow = {
  id: string;
  updatedAt: string;
  isActive: boolean;
  [key: string]: unknown;
};

export type Directory = {
  units: MasterRow[];
  users: MasterRow[];
  refs: { id: string; code: string; name: string; catalog: string; isActive: boolean }[];
};

export type MasterSchema = {
  catalogs: Record<string, { label: string; group: number; single?: boolean; description?: string; fields: Field[] }>;
  accountRoles: string[];
  professions: string[];
  unitTypes: string[];
};

export type PrintProfile = { name: string; address?: string; logo?: string };
