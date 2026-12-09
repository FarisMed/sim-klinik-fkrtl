'use client';

import { useEffect, useState } from 'react';

const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
type Check = { configured: boolean; reason?: string };
type Readiness = {
  workerEnabled: boolean;
  bpjs: { mode: string; environment: string | null; products: Record<string, Check> };
  satusehat: Check & { environment: string };
};

export function IntegrationReadiness({ token, provider }: { token: string; provider: 'BPJS' | 'SATUSEHAT' }) {
  const [status, setStatus] = useState<Readiness | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    setStatus(null);
    setError(false);
    void fetch(`${api}/integrations/readiness`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: abort.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('Konfigurasi tidak tersedia.');
      const result = await response.json() as Readiness;
      if (!abort.signal.aborted) setStatus(result);
    }).catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => abort.abort();
  }, [token]);

  const checks = status && (provider === 'BPJS' ? Object.entries(status.bpjs.products) : [['SATUSEHAT', status.satusehat] as const]);
  const profile = status && (provider === 'BPJS'
    ? [status.bpjs.mode, status.bpjs.environment].filter(Boolean).join(' · ') : status.satusehat.environment);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
      <h3 className="font-semibold">Konfigurasi server {provider}</h3>
      {error && <p role="alert">Status konfigurasi tidak dapat dimuat.</p>}
      {!status && !error && <p role="status">Memuat konfigurasi…</p>}
      {status && (
        <>
          <p>Profil {profile} · Worker {status.workerEnabled ? 'diaktifkan' : 'nonaktif'}</p>
          <ul className="my-2 space-y-1">
            {checks?.map(([name, check]) => (
              <li key={name}><strong>{name}</strong> · {check.configured ? 'Parameter lengkap' : check.reason}</li>
            ))}
          </ul>
          <p className="text-slate-600">Pemeriksaan parameter lokal. Status koneksi dan hasil UAT belum terverifikasi.</p>
        </>
      )}
    </section>
  );
}
