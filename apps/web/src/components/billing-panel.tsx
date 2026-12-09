'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import type { BarcodeReference } from '../lib/clinic-barcode';
import { paymentSlip } from '../lib/clinic-print-documents';
import { canAccess } from '../lib/dashboard-access';
import {
  InvoiceItem,
  PaymentMethod,
  ReadyOutpatientVisit,
  fetchReadyOutpatientVisits,
  fetchInvoice,
  fetchOutpatientCheckout,
  generateInvoice,
  recordInvoicePayment,
} from '../lib/bil-api';

interface BillingPanelProps {
  token: string;
  roleCode: string;
  invoices: InvoiceItem[];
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

export function BillingPanel({ token, roleCode, invoices, onRefresh }: BillingPanelProps) {
  const [registrationId, setRegistrationId] = useState('');
  const [registrationFee, setRegistrationFee] = useState('25000');
  const [consultationFee, setConsultationFee] = useState('');
  const [readyVisits, setReadyVisits] = useState<ReadyOutpatientVisit[]>([]);
  const [loadingVisits, setLoadingVisits] = useState(false);
  const [visitError, setVisitError] = useState('');
  const [refreshVisits, setRefreshVisits] = useState(0);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [scannedInvoice, setScannedInvoice] = useState<InvoiceItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [payAmount, setPayAmount] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const paymentInFlight = useRef(false);
  const paymentAttempt = useRef<{ details: string; key: string } | null>(null);

  const canBill = canAccess(roleCode, 'bill');
  const listedInvoice = scannedInvoice && invoices.find((invoice) => invoice.id === scannedInvoice.id);
  const invoiceChoices = scannedInvoice && (!listedInvoice || listedInvoice.updatedAt < scannedInvoice.updatedAt)
    ? [scannedInvoice, ...invoices.filter((invoice) => invoice.id !== scannedInvoice.id)]
    : invoices;
  const selectedInvoice = invoiceChoices.find((inv) => inv.id === selectedInvoiceId) ?? null;
  const isClaim = selectedInvoice?.payerType === 'BPJS';

  useEffect(() => {
    if (!canBill) return;
    let active = true;
    setLoadingVisits(true);
    setVisitError('');
    void fetchReadyOutpatientVisits(token).then((visits) => {
      if (active) setReadyVisits(visits);
    }).catch((err: unknown) => {
      if (active) {
        setReadyVisits([]);
        setVisitError(err instanceof Error ? err.message : 'Gagal memuat kunjungan siap ditagih.');
      }
    }).finally(() => {
      if (active) setLoadingVisits(false);
    });
    return () => { active = false; };
  }, [canBill, token, refreshVisits]);

  function selectInvoice(invoice?: InvoiceItem) {
    setSelectedInvoiceId(invoice?.id ?? '');
    setPayAmount(invoice ? String(invoice.remainingAmount) : '');
    setPaymentMethod(invoice?.payerType === 'BPJS' ? 'BPJS_CLAIM' : 'CASH');
    setReferenceNumber('');
  }

  async function lookupBarcode(reference: BarcodeReference) {
    setFeedback(null);
    setErrorMsg(null);
    setRegistrationId('');
    setScannedInvoice(null);
    selectInvoice();
    if (reference.type === 'invoice') {
      const invoice = await fetchInvoice(token, reference.id);
      setScannedInvoice(invoice);
      selectInvoice(invoice);
      if (invoice.status === 'VOID') setFeedback('Tagihan hasil pemindaian sudah dibatalkan.');
      return;
    }
    const result = await fetchOutpatientCheckout(token, reference.id);
    if (result.invoice) {
      setScannedInvoice(result.invoice);
      selectInvoice(result.invoice);
    } else {
      setReadyVisits((current) => [result.visit, ...current.filter((visit) => visit.id !== result.visit.id)]);
      setRegistrationId(result.visit.id);
      setFeedback(`Kunjungan ${result.visit.registrationNumber} siap dibuatkan tagihan.`);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'bill')) return;
    if (!registrationId.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const inv = await generateInvoice(token, {
        registrationId: registrationId.trim(),
        registrationFee: Number(registrationFee) || 0,
        consultationFee: Number(consultationFee) || 0,
      });
      setFeedback(`Invoice ${inv.invoiceNumber} berhasil diterbitkan (${formatRupiah(inv.totalAmount)}).`);
      setRegistrationId('');
      setConsultationFee('');
      setScannedInvoice(inv);
      selectInvoice(inv);
      setRefreshVisits((current) => current + 1);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat invoice');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!canAccess(roleCode, 'bill')) return;
    if (!selectedInvoice || paymentInFlight.current || ['PAID', 'VOID', 'DRAFT'].includes(selectedInvoice.status)) return;
    const numericAmount = Number(payAmount);
    if (!numericAmount || numericAmount <= 0) {
      setErrorMsg('Nominal pembayaran harus lebih dari 0');
      return;
    }

    const payload = {
      paymentMethod,
      amount: numericAmount,
      referenceNumber: referenceNumber.trim() || undefined,
    };
    const details = JSON.stringify({ invoiceId: selectedInvoice.id, ...payload });
    paymentInFlight.current = true;
    setSubmitting(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      if (paymentAttempt.current?.details !== details) {
        paymentAttempt.current = { details, key: crypto.randomUUID() };
      }
      const updated = await recordInvoicePayment(token, selectedInvoice.id, {
        ...payload,
        idempotencyKey: paymentAttempt.current.key,
      });
      paymentAttempt.current = null;
      setScannedInvoice(updated);
      const receipt = updated.payments.at(-1);
      setFeedback(
        `Pembayaran ${formatRupiah(numericAmount)} tercatat. Status tagihan: ${updated.status}.` +
        (receipt ? ` No. bukti bayar: ${receipt.receiptNumber}.` : ''),
      );
      setReferenceNumber('');
      setPayAmount('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencatat pembayaran');
    } finally {
      paymentInFlight.current = false;
      setSubmitting(false);
    }
  }

  const totalGross = invoices
    .filter((i) => i.status !== 'VOID')
    .reduce((acc, i) => acc + Number(i.totalAmount), 0);
  const totalPaid = invoices
    .filter((i) => i.status !== 'VOID')
    .reduce((acc, i) => acc + Number(i.paidAmount), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Total Tagihan Aktif</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{formatRupiah(totalGross)}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Total Terbayar</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{formatRupiah(totalPaid)}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Sisa Piutang / Belum Lunas</div>
          <div className="text-xl font-bold text-amber-600 mt-1">
            {formatRupiah(Math.max(0, totalGross - totalPaid))}
          </div>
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

      {canBill && <ClinicBarcodeInput label="Pindai struk poli atau bukti bayar"
        types={['visit', 'invoice']} onLookup={lookupBarcode} disabled={submitting} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Generate Invoice */}
        {canAccess(roleCode, 'bill') && (<form onSubmit={handleGenerate} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Terbitkan Invoice Kunjungan</h2>
          <p className="text-xs text-slate-500">
            Tagihan pasien umum mencakup jasa dokter, tindakan klinis, dan e-resep sebelum obat diserahkan.
          </p>
          <div>
            <label htmlFor="ready-visit" className="block text-xs font-medium text-slate-700 mb-1">Kunjungan umum siap ditagih</label>
            <select
              id="ready-visit"
              value={readyVisits.some((visit) => visit.id === registrationId) ? registrationId : ''}
              onChange={(event) => setRegistrationId(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">{loadingVisits ? 'Memuat kunjungan…' : 'Pilih kunjungan'}</option>
              {readyVisits.map((visit) => (
                <option value={visit.id} key={visit.id}>
                  {visit.registrationNumber} · {visit.patient.fullName} · {visit.polyclinic.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setRefreshVisits((current) => current + 1)} className="mt-2 text-sm text-blue-700 underline">
              Segarkan kunjungan
            </button>
            {visitError && <p role="alert" className="text-sm text-red-800">{visitError}</p>}
          </div>
          <div>
            <label htmlFor="invoice-registration-id" className="block text-xs font-medium text-slate-700 mb-1">
              ID registrasi (UUID)
            </label>
            <input
              id="invoice-registration-id"
              type="text"
              required
              value={registrationId}
              onChange={(e) => setRegistrationId(e.target.value)}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Biaya Administrasi / Pendaftaran (Rp)
            </label>
            <input
              type="number"
              min={0}
              value={registrationFee}
              onChange={(e) => setRegistrationFee(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label htmlFor="consultation-fee" className="block text-xs font-medium text-slate-700 mb-1">Jasa konsultasi dokter (Rp)</label>
            <input
              id="consultation-fee"
              type="number"
              min={0}
              step="0.01"
              value={consultationFee}
              onChange={(event) => setConsultationFee(event.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold"
          >
            {submitting ? 'Memproses...' : 'Generate Invoice'}
          </button>
        </form>)}

        {/* Record Payment */}
        {canAccess(roleCode, 'bill') && (<form onSubmit={handlePay} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Catat Pembayaran Kasir</h2>
          <p className="text-xs text-slate-500">
            Pilih tagihan lalu input metode pembayaran dan nominal pelunasan.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Pilih Tagihan</label>
            <select
              value={selectedInvoiceId}
              onChange={(event) => selectInvoice(invoiceChoices.find((invoice) => invoice.id === event.target.value))}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              <option value="">-- Pilih Nomor Invoice --</option>
              {invoiceChoices
                .filter((invoice) => !['PAID', 'VOID', 'DRAFT'].includes(invoice.status) || invoice.id === selectedInvoiceId)
                .map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} — {inv.registration?.patient?.fullName} (Sisa:{' '}
                    {formatRupiah(inv.remainingAmount)})
                  </option>
                ))}
            </select>
          </div>
          {selectedInvoice && (
            <div className="space-y-2 rounded border border-slate-200 p-3 text-sm">
              <div className="font-semibold">Rincian tagihan {selectedInvoice.invoiceNumber}</div>
              <ul className="space-y-1">
                {selectedInvoice.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span>{item.description} × {item.quantity}</span><span>{formatRupiah(item.subtotal)}</span>
                  </li>
                ))}
              </ul>
              <p>Total {formatRupiah(selectedInvoice.totalAmount)} · Sisa {formatRupiah(selectedInvoice.remainingAmount)}</p>
              {selectedInvoice.status !== 'VOID' && selectedInvoice.status !== 'DRAFT' && selectedInvoice.payments.map((payment) => (
                <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>Bukti bayar {payment.receiptNumber} · {formatRupiah(payment.amount)}</span>
                  <PrintDocumentButton label="Cetak bukti pembayaran" makeDocument={() => paymentSlip(selectedInvoice, payment.id)} />
                </div>
              ))}
              {selectedInvoice.status === 'PAID' && (
                <PrintDocumentButton label="Cetak bukti lunas" makeDocument={() => paymentSlip(selectedInvoice)} />
              )}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Metode Bayar</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {isClaim ? <option value="BPJS_CLAIM">Klaim BPJS</option> : (
                  <>
                    <option value="CASH">Tunai</option>
                    <option value="QRIS">QRIS</option>
                    <option value="DEBIT_CARD">Kartu debit</option>
                    <option value="TRANSFER">Transfer</option>
                    <option value="INSURANCE_CLAIM">Klaim asuransi</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              No. Referensi / EDC / SEP (Opsional)
            </label>
            <input
              type="text"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Contoh: QRIS-20261203-001"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !selectedInvoice || ['PAID', 'VOID', 'DRAFT'].includes(selectedInvoice.status) || Number(payAmount) <= 0}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Pembayaran'}
          </button>
        </form>)}
      </div>

      {/* Daftar Invoice */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <h2 className="text-base font-bold text-slate-900 mb-3">Daftar Tagihan Pasien</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2.5 pr-3">No. Invoice</th>
                <th className="py-2.5 px-3">Pasien</th>
                <th className="py-2.5 px-3">Total</th>
                <th className="py-2.5 px-3">Terbayar</th>
                <th className="py-2.5 px-3">Sisa</th>
                <th className="py-2.5 pl-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Belum ada invoice yang diterbitkan.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold">
                      {canBill ? <button type="button" className="text-blue-700 underline" onClick={() => selectInvoice(inv)}>{inv.invoiceNumber}</button> : inv.invoiceNumber}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">
                        {inv.registration?.patient?.fullName ?? '-'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {inv.registration?.polyclinic?.name ?? '-'} • {inv.payerType}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-medium">{formatRupiah(inv.totalAmount)}</td>
                    <td className="py-2.5 px-3 text-emerald-700">{formatRupiah(inv.paidAmount)}</td>
                    <td className="py-2.5 px-3 text-amber-700 font-medium">
                      {formatRupiah(inv.remainingAmount)}
                    </td>
                    <td className="py-2.5 pl-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inv.status === 'PARTIAL'
                            ? 'bg-amber-100 text-amber-800'
                            : inv.status === 'VOID'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {inv.status}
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
