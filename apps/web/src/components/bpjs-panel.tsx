'use client';

import { IntegrationReadiness } from './integration-readiness';
import React, { useState } from 'react';
import { canAccess } from '../lib/dashboard-access';
import {
  BpjsLogItem,
  BpjsSepItem,
  BpjsTaskItem,
  createBpjsSep,
  lookupBpjsByKartu,
  syncBpjsAntreanTask,
  validateBpjsIcare,
} from '../lib/bpjs-api';

interface BpjsPanelProps {
  token: string;
  roleCode: string;
  seps: BpjsSepItem[];
  tasks: BpjsTaskItem[];
  logs: BpjsLogItem[];
  onRefresh: () => Promise<void>;
}

export function BpjsPanel({ token, roleCode, seps, tasks, logs, onRefresh }: BpjsPanelProps) {
  const [noKartuLookup, setNoKartuLookup] = useState('');
  const [lookupResult, setLookupResult] = useState<string | null>(null);

  const [regIdSep, setRegIdSep] = useState('');
  const [noKartuSep, setNoKartuSep] = useState('');
  const [poliTujuan, setPoliTujuan] = useState('INT');
  const [diagAwal, setDiagAwal] = useState('J06.9');

  const [regIdTask, setRegIdTask] = useState('');
  const [taskId, setTaskId] = useState(1);
  const [taskBooking, setTaskBooking] = useState('');
  const [taskTime, setTaskTime] = useState('');

  const [icareKartu, setIcareKartu] = useState('');
  const [icareResult, setIcareResult] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'bpjsSep')) return;
    setErrorMsg(null);
    setLookupResult(null);
    try {
      const res = await lookupBpjsByKartu(token, noKartuLookup.trim());
      setLookupResult(JSON.stringify(res.response?.peserta ?? res, null, 2));
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal cek peserta BPJS');
    }
  }

  async function handleCreateSep(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'bpjsSep')) return;
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const created = await createBpjsSep(token, {
        registrationId: regIdSep.trim(),
        noKartu: noKartuSep.trim(),
        poliTujuan: poliTujuan.trim(),
        diagAwal: diagAwal.trim() || undefined,
      });
      setFeedback(`SEP ${created.sepNumber} berhasil diterbitkan.`);
      setRegIdSep('');
      setNoKartuSep('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal terbit SEP');
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncTask(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'bpjsTask')) return;
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const synced = await syncBpjsAntreanTask(token, {
        registrationId: regIdTask.trim(),
        taskId: Number(taskId),
        kodeBooking: taskBooking.trim() || undefined,
        timestampMs: taskTime ? Date.parse(`${taskTime}+07:00`) : undefined,
      });
      setFeedback(synced.syncStatus === 'MOCK_ONLY' ? `Task ${synced.taskId} tercatat sebagai simulasi.` :
        `Task ${synced.taskId} tercatat dengan status ${synced.syncStatus}.`);
      setRegIdTask('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal sinkronisasi Task Antrean');
    } finally {
      setBusy(false);
    }
  }

  async function handleIcare(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'bpjsIcare')) return;
    setErrorMsg(null);
    setIcareResult(null);
    try {
      const res = await validateBpjsIcare(token, icareKartu.trim());
      setIcareResult(res.response?.url ?? JSON.stringify(res));
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal validasi iCare');
    }
  }

  return (
    <div className="space-y-6">
      {roleCode === 'ADMIN' && <IntegrationReadiness token={token} provider="BPJS" />}
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* VClaim Peserta Lookup */}
        {canAccess(roleCode, 'bpjsSep') && (<form onSubmit={handleLookup} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">VClaim — Cek Kepesertaan JKN</h2>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={13}
              required
              value={noKartuLookup}
              onChange={(e) => setNoKartuLookup(e.target.value)}
              placeholder="13 digit No. Kartu BPJS"
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
            >
              Cek Kartu
            </button>
          </div>
          {lookupResult && (
            <pre className="p-3 rounded-xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto">
              {lookupResult}
            </pre>
          )}
        </form>)}

        {/* iCare FKTRL */}
        {canAccess(roleCode, 'bpjsIcare') && (<form onSubmit={handleIcare} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">iCare FKTRL — Riwayat Layanan</h2>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={13}
              required
              value={icareKartu}
              onChange={(e) => setIcareKartu(e.target.value)}
              placeholder="13 digit No. Kartu BPJS"
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
            >
              Validasi iCare
            </button>
          </div>
          {icareResult && (
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 break-all">
              Token URL: {icareResult}
            </div>
          )}
        </form>)}

        {/* Terbit SEP */}
        {canAccess(roleCode, 'bpjsSep') && (<form onSubmit={handleCreateSep} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">VClaim — Penerbitan SEP</h2>
          <input
            type="text"
            required
            value={regIdSep}
            onChange={(e) => setRegIdSep(e.target.value)}
            placeholder="Registration ID (UUID)"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              maxLength={13}
              required
              value={noKartuSep}
              onChange={(e) => setNoKartuSep(e.target.value)}
              placeholder="No. Kartu (13 digit)"
              className="px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <input
              type="text"
              required
              value={poliTujuan}
              onChange={(e) => setPoliTujuan(e.target.value)}
              placeholder="Kode Poli (INT/ANA)"
              className="px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <input
              type="text"
              value={diagAwal}
              onChange={(e) => setDiagAwal(e.target.value)}
              placeholder="ICD-10 (J06.9)"
              className="px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            Terbitkan SEP
          </button>
        </form>)}

        {/* Antrean FKRTL Task Update */}
        {canAccess(roleCode, 'bpjsTask') && (<form onSubmit={handleSyncTask} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Antrean FKRTL — Update Waktu Task</h2>
          <label className="grid gap-1 text-sm">
            Kode booking resmi BPJS (jika belum tercatat di registrasi)
            <input maxLength={40} value={taskBooking} onChange={(event) => setTaskBooking(event.target.value)}
              className="rounded border border-slate-300 p-2" />
          </label>
          <label className="grid gap-1 text-sm">
            Waktu kejadian asli (WIB, wajib untuk koneksi BPJS)
            <input type="datetime-local" step={1} value={taskTime} onChange={(event) => setTaskTime(event.target.value)}
              className="rounded border border-slate-300 p-2" />
          </label>
          <input
            type="text"
            required
            value={regIdTask}
            onChange={(e) => setRegIdTask(e.target.value)}
            placeholder="Registration ID (UUID)"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <div className="flex gap-2">
            <select
              value={taskId}
              onChange={(e) => setTaskId(Number(e.target.value))}
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              <option value={1}>Task 1 — Mulai Tunggu Admisi</option>
              <option value={2}>Task 2 — Akhir Tunggu Admisi</option>
              <option value={3}>Task 3 — Mulai Layan Admisi</option>
              <option value={4}>Task 4 — Akhir Admisi / Mulai Tunggu Poli</option>
              <option value={5}>Task 5 — Mulai Layan Poli</option>
              <option value={6}>Task 6 — Akhir Poli / Mulai Farmasi</option>
              <option value={7}>Task 7 — Akhir Pelayanan Farmasi</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
            >
              Kirim Task
            </button>
          </div>
        </form>)}
      </div>

      {/* Daftar SEP & Riwayat Task */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">SEP Terbit Terakhir ({seps.length})</h3>
          <div className="space-y-2 text-xs">
            {seps.slice(0, 8).map((s) => (
              <div key={s.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex justify-between">
                <div>
                  <div className="font-mono font-semibold text-slate-900">{s.sepNumber}</div>
                  <div className="text-slate-600">
                    {s.registration?.patient?.fullName} • Poli {s.poliTujuan}
                  </div>
                </div>
                <span className="font-semibold text-emerald-700">{s.status}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Log Bridging BPJS Terakhir ({logs.length})
          </h3>
          <div className="space-y-2 text-xs">
            {logs.slice(0, 8).map((l) => (
              <div key={l.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex justify-between">
                <div>
                  <span className="font-bold text-slate-800">[{l.serviceType}]</span>{' '}
                  <span className="font-mono text-slate-600">{l.endpointPath}</span>
                </div>
                <span className="text-emerald-700 font-semibold">
                  {l.responseCode} ({l.durationMs ?? 0}ms)
                </span>
              </div>
            ))}
            {tasks.length > 0 && (
              <div className="pt-2 text-[11px] text-slate-500">
                Total Task Antrean tercatat: {tasks.length}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
