'use client';

import React, { useRef, useState } from 'react';
import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import type { BarcodeReference } from '../lib/clinic-barcode';
import { drugLabel, pharmacySlip } from '../lib/clinic-print-documents';
import { canAccess } from '../lib/dashboard-access';
import {
  MedicineItem,
  PrescriptionItem,
  PrescriptionReleaseStatus,
  dispensePrescription,
  fetchPrescriptions,
  verifyPrescription,
} from '../lib/pha-api';

const releaseLabels: Record<PrescriptionReleaseStatus, string> = {
  READY: 'Siap diserahkan',
  RME_PENDING: 'Menunggu RME ditandatangani',
  SEP_PENDING: 'Menunggu SEP aktif',
  PAYMENT_PENDING: 'Menunggu pelunasan kasir',
  CLOSED: 'Kunjungan ditutup atau resep selesai',
};

interface PharmacyPanelProps {
  token: string;
  roleCode: string;
  medicines: MedicineItem[];
  prescriptions: PrescriptionItem[];
  onRefresh: () => Promise<void>;
}

function formatRupiah(val: string | number) {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function PharmacyPanel({
  token,
  roleCode,
  medicines,
  prescriptions,
  onRefresh,
}: PharmacyPanelProps) {
  const [search, setSearch] = useState('');
  const [matches, setMatches] = useState<PrescriptionItem[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const prescriptionsAtLookup = useRef(prescriptions);
  const visiblePrescriptions = matches && prescriptionsAtLookup.current !== prescriptions
    ? matches.map((match) => prescriptions.find((rx) => rx.id === match.id) ?? match)
    : matches ?? prescriptions;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredMeds = medicines.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.code.toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      (m.genericName && m.genericName.toLowerCase().includes(q))
    );
  });

  const lowStockCount = medicines.filter((m) => m.isLowStock).length;
  const orderedCount = prescriptions.filter((p) => ['ORDERED', 'VERIFIED'].includes(p.status)).length;

  async function lookupBarcode({ type, id }: BarcodeReference) {
    setMatches([]);
    setFeedback(null);
    setErrorMsg(null);
    setScanning(true);
    try {
      const filter = type === 'invoice' ? { invoiceId: id } :
        type === 'visit' ? { visitId: id } : { prescriptionId: id };
      const rows = await fetchPrescriptions(token, filter);
      if (!rows.length) throw new Error('Tidak ada e-resep yang cocok dengan barcode ini.');
      prescriptionsAtLookup.current = prescriptions;
      setMatches(rows);
    } finally {
      setScanning(false);
    }
  }

  async function handlePrescription(rxId: string, action: 'verify' | 'dispense') {
    if (!canAccess(roleCode, 'dispense') || busyId) return;
    setBusyId(rxId);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const updated = action === 'verify' ? await verifyPrescription(token, rxId) : await dispensePrescription(token, rxId);
      setFeedback(action === 'verify'
        ? `Resep ${updated.prescriptionNumber} diverifikasi. Obat dapat disiapkan.`
        : `Resep ${updated.prescriptionNumber} diserahkan dan stok diperbarui.`);
      if (matches) {
        try {
          const fresh = await fetchPrescriptions(token, { prescriptionId: rxId });
          setMatches((current) => current?.map((rx) => rx.id === rxId
            ? fresh[0] ?? { ...updated, serviceTicket: rx.serviceTicket }
            : rx) ?? null);
        } catch {
          setMatches(null);
        }
      }
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses resep');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Obat Aktif di Katalog</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{medicines.length}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Stok di Bawah Minimum</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{lowStockCount}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">e-Resep Menunggu Penyerahan</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{orderedCount}</div>
        </div>
      </div>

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

      {/* Antrean e-Resep */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Antrean e-Resep Klinis</h2>
            <p className="text-xs text-slate-500">
              Penyerahan obat otomatis mengurangi batch tercepat kedaluwarsa (FEFO)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRefresh()}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        {canAccess(roleCode, 'dispense') && (
          <div className="mb-3">
            <ClinicBarcodeInput label="Pindai tiket farmasi, struk poli, atau bukti bayar"
              types={['prescription', 'visit', 'invoice']} onLookup={lookupBarcode} disabled={busyId !== null} />
            {matches && <button type="button" disabled={busyId !== null || scanning} className="rounded border px-2 py-1 text-sm" onClick={() => setMatches(null)}>
              Tampilkan semua resep
            </button>}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2.5 pr-3">No. Resep</th>
                <th className="py-2.5 px-3">Pasien & Poli</th>
                <th className="py-2.5 px-3">Item Obat</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visiblePrescriptions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Belum ada data e-Resep.
                  </td>
                </tr>
              ) : (
                visiblePrescriptions.map((rx) => (
                  <tr key={rx.id} className="align-top">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-800">
                      {rx.prescriptionNumber}
                      <div className="text-[11px] font-normal text-slate-400">
                        {rx.encounter?.encounterNumber}
                      </div>
                      {rx.serviceTicket && <div className="text-xs">Antrean {rx.serviceTicket.displayNumber}</div>}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">
                        {rx.encounter?.registration?.patient?.fullName ?? '-'}
                      </div>
                      <div className="text-xs text-slate-500">
                        MRN: {rx.encounter?.registration?.patient?.mrn ?? '-'} •{' '}
                        {rx.encounter?.registration?.polyclinic?.name ?? '-'} · {rx.encounter.registration.payerType}
                      </div>
                      {rx.encounter?.registration?.patient?.allergiesNote && (
                        <div className="text-[11px] text-rose-600 font-medium mt-0.5">
                          Alergi: {rx.encounter.registration.patient.allergiesNote}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <ul className="space-y-1 text-xs">
                        {rx.items.map((it) => (
                          <li key={it.id} className="text-slate-700">
                            <span className="font-semibold">{it.medicine.name}</span> ({it.quantity}{' '}
                            {it.medicine.unit}) — <span className="italic">{it.dosageSigna}</span>
                            {canAccess(roleCode, 'dispense') && ['VERIFIED', 'DISPENSED'].includes(rx.status) && (
                              <div className="mt-1"><PrintDocumentButton label={`Cetak etiket ${it.medicine.name}`}
                                makeDocument={() => drugLabel(rx, it)} /></div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          rx.status === 'DISPENSED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rx.status === 'CANCELLED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {rx.status}
                      </span>
                      {rx.releaseStatus && ['ORDERED', 'VERIFIED'].includes(rx.status) && (
                        <p className="mt-1 text-xs text-slate-600">
                          {rx.status === 'ORDERED' && rx.releaseStatus === 'READY' ? 'Menunggu verifikasi' : releaseLabels[rx.releaseStatus]}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {canAccess(roleCode, 'dispense') && rx.serviceTicket && !['DONE', 'CANCELLED'].includes(rx.serviceTicket.status) && (
                        <div className="mb-1"><PrintDocumentButton label="Cetak tiket farmasi" makeDocument={() => pharmacySlip(rx)} /></div>
                      )}
                      {canAccess(roleCode, 'dispense') && rx.status === 'ORDERED' && rx.releaseStatus !== 'CLOSED' && (
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void handlePrescription(rx.id, 'verify')}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                        >
                          {busyId === rx.id ? 'Memproses...' : 'Verifikasi resep'}
                        </button>
                      )}
                      {canAccess(roleCode, 'dispense') && rx.status === 'VERIFIED' && (
                        <button
                          type="button"
                          disabled={busyId !== null || rx.releaseStatus !== 'READY' ||
                            Boolean(rx.serviceTicket && rx.serviceTicket.status !== 'IN_SERVICE')}
                          onClick={() => void handlePrescription(rx.id, 'dispense')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          {busyId === rx.id ? 'Memproses...' : 'Serahkan (FEFO)'}
                        </button>
                      )}
                      {rx.status === 'VERIFIED' && rx.serviceTicket && rx.serviceTicket.status !== 'IN_SERVICE' && (
                        <p className="mt-1 text-xs text-slate-600">Panggil dan mulai pelayanan di antrean farmasi.</p>
                      )}
                      {(rx.status === 'DISPENSED' || rx.status === 'CANCELLED') && <span className="text-xs text-slate-400">Selesai</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Katalog & Stok Obat */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Katalog & Stok Obat (FEFO)</h2>
            <p className="text-xs text-slate-500">Pantau sisa stok batch dan ambang minimum</p>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama obat, atau generik..."
            className="w-full sm:w-72 px-3 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Kode</th>
                <th className="py-2.5 px-3">Nama Obat</th>
                <th className="py-2.5 px-3">Satuan & Harga</th>
                <th className="py-2.5 px-3">Stok Total</th>
                <th className="py-2.5 pl-3">Status Stok</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMeds.map((med) => (
                <tr key={med.id}>
                  <td className="py-2.5 pr-3 font-mono text-xs text-slate-700">{med.code}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">{med.name}</div>
                    <div className="text-xs text-slate-500">
                      {med.genericName || '-'} • {med.strength || med.dosageForm}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-xs">
                    <div className="font-medium text-slate-800">{formatRupiah(med.unitPrice)}</div>
                    <div className="text-slate-500">per {med.unit}</div>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                    {med.totalStock} <span className="text-xs font-normal text-slate-500">(min {med.minStock})</span>
                  </td>
                  <td className="py-2.5 pl-3">
                    {med.isLowStock ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                        Stok Rendah
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                        Aman
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
