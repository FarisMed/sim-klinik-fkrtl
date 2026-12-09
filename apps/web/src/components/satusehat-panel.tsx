'use client';

import { IntegrationReadiness } from './integration-readiness';
import React, { useState } from 'react';
import { canAccess } from '../lib/dashboard-access';
import {
  SatuSehatSyncItem,
  resolveSatuSehatIhs,
  syncSatuSehatEncounter,
  syncSatuSehatMedication,
} from '../lib/ss-api';

interface SatuSehatPanelProps {
  token: string;
  roleCode: string;
  syncs: SatuSehatSyncItem[];
  onRefresh: () => Promise<void>;
}

export function SatuSehatPanel({ token, roleCode, syncs, onRefresh }: SatuSehatPanelProps) {
  const [nik, setNik] = useState('');
  const [patientId, setPatientId] = useState('');
  const [encounterId, setEncounterId] = useState('');
  const [ihsPatientId, setIhsPatientId] = useState('');
  const [prescriptionId, setPrescriptionId] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleResolveIhs(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'ssResolve')) return;
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await resolveSatuSehatIhs(
        token,
        nik.trim(),
        patientId.trim() || undefined,
      );
      setFeedback(res.metaData?.message ?? 'Permintaan pencarian IHS selesai diproses.');
      if (res.ihsNumber) setIhsPatientId(res.ihsNumber);
      setNik('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal resolve IHS');
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncEncounter(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'ssEncounter')) return;
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await syncSatuSehatEncounter(token, {
        encounterId: encounterId.trim(),
        ihsPatientId: ihsPatientId.trim() || undefined,
      });
      setFeedback(res.metaData?.message ?? 'FHIR Bundle masuk ke antrean lokal.');
      setEncounterId('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal sinkronisasi Encounter');
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncMedication(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'ssMedication')) return;
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await syncSatuSehatMedication(token, prescriptionId.trim());
      setFeedback(res.metaData?.message ?? 'FHIR Medication masuk ke antrean lokal.');
      setPrescriptionId('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal sinkronisasi Medication');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {roleCode === 'ADMIN' && <IntegrationReadiness token={token} provider="SATUSEHAT" />}
      {feedback && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {canAccess(roleCode, 'ssResolve') && (<form onSubmit={handleResolveIhs} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-slate-900">1. Resolve IHS Number (NIK)</h2>
          <input
            type="text"
            maxLength={16}
            required
            value={nik}
            onChange={(e) => setNik(e.target.value)}
            placeholder="NIK 16 digit"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <input
            type="text"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            placeholder="Patient ID (UUID, opsional)"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Resolve IHS
          </button>
        </form>)}

        {canAccess(roleCode, 'ssEncounter') && (<form onSubmit={handleSyncEncounter} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-slate-900">2. Sync Bundle Encounter & ICD-10</h2>
          <input
            type="text"
            required
            value={encounterId}
            onChange={(e) => setEncounterId(e.target.value)}
            placeholder="Encounter ID (UUID)"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <input
            type="text"
            value={ihsPatientId}
            onChange={(e) => setIhsPatientId(e.target.value)}
            placeholder="IHS Patient ID (opsional)"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
          >
            Sync FHIR Bundle
          </button>
        </form>)}

        {canAccess(roleCode, 'ssMedication') && (<form onSubmit={handleSyncMedication} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-slate-900">3. Sync MedicationRequest / Dispense</h2>
          <input
            type="text"
            required
            value={prescriptionId}
            onChange={(e) => setPrescriptionId(e.target.value)}
            placeholder="Prescription ID (UUID)"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            Sync Medication FHIR
          </button>
        </form>)}
      </div>

      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <h2 className="text-base font-bold text-slate-900 mb-3">
          Riwayat Sinkronisasi FHIR R4 ({syncs.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2 pr-3">Resource</th>
                <th className="py-2 px-3">FHIR ID</th>
                <th className="py-2 px-3">IHS / Ref</th>
                <th className="py-2 pl-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {syncs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Belum ada mapping atau event antrean SATUSEHAT.
                  </td>
                </tr>
              ) : (
                syncs.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{s.resourceType}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-700">{s.fhirResourceId}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      {s.ihsNumber || s.localRefCode || '-'}
                    </td>
                    <td className="py-2.5 pl-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        ['SUCCEEDED', 'MAPPED'].includes(s.syncStatus)
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {s.syncStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
