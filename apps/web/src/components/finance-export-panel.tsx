'use client';

import { useRef, useState, type FormEvent } from 'react';
import { clinicDateString } from '../lib/clinic-date';

const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const input = 'rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm';

type Scope = 'OPERATIONAL' | 'SYNTHETIC';
type History = 'TRANSACTIONS' | 'BASELINE' | 'BOTH';

export function FinanceExportPanel({ token }: { token: string }) {
  const today = clinicDateString();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [scope, setScope] = useState<Scope>('OPERATIONAL');
  const [history, setHistory] = useState<History>('TRANSACTIONS');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const query = new URLSearchParams({ from, to, scope, history });
      const response = await fetch(`${api}/finance/exports/csv?${query}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        const message = result?.message;
        throw new Error(typeof message === 'string' ? message : 'Paket Finance tidak dapat diunduh.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `finance-${scope.toLowerCase()}-${from}-${to}.zip`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ekspor gagal.');
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="font-semibold text-slate-900">Ekspor transaksi Finance</h3>
      <p className="text-sm text-slate-600">Paket ZIP berisi CSV tagihan, rincian tarif, pembayaran, mutasi farmasi, dan total kontrol.</p>
      <form onSubmit={(event) => void download(event)} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Dari tanggal (WIB)
          <input required type="date" value={from} max={to || today} disabled={busy} className={input}
            onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          Sampai tanggal (WIB)
          <input required type="date" value={to} min={from} max={today} disabled={busy} className={input}
            onChange={(event) => setTo(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          Lingkungan data
          <select value={scope} disabled={busy} className={input} onChange={(event) => setScope(event.target.value as Scope)}>
            <option value="OPERATIONAL">Operasional</option>
            <option value="SYNTHETIC">Simulasi</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Cakupan
          <select value={history} disabled={busy} className={input} onChange={(event) => setHistory(event.target.value as History)}>
            <option value="TRANSACTIONS">Transaksi setelah fitur diaktifkan</option>
            <option value="BASELINE">Data awal migrasi</option>
            <option value="BOTH">Data awal dan transaksi</option>
          </select>
        </label>
        <button type="submit" disabled={busy || !from || !to}
          className="rounded-lg bg-blue-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? 'Menyiapkan paket…' : 'Unduh CSV Finance'}
        </button>
      </form>
      {history !== 'TRANSACTIONS' &&
        <p className="text-sm text-slate-700">Cocokkan data awal dengan pencatatan di aplikasi keuangan sebelum mengimpor.</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </section>
  );
}
