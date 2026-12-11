import type { InvoiceItem, MoneyValue, PaymentMethod } from './bil-api';
import { formatPrintDate, type ClinicPrintDocument } from './clinic-print';
import type { PrescriptionItem, PrescriptionItemDetail } from './pha-api';
import { stationNames, type StationTicket } from './queue-flow-api';
import type { QueueItem } from './reg-api';

const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' });
const rupiah = (value: MoneyValue) => money.format(Number(value));

const paymentMethods: Record<PaymentMethod, string> = {
  CASH: 'Tunai', DEBIT_CARD: 'Kartu debit', CREDIT_CARD: 'Kartu kredit',
  TRANSFER: 'Transfer', QRIS: 'QRIS', BPJS_CLAIM: 'Klaim BPJS', INSURANCE_CLAIM: 'Klaim asuransi',
};

export function printPatientIdentity(patient: { id: string; fullName: string; mrn: string; birthDate: string | null }): ClinicPrintDocument {
  return {
    title: 'Label identitas pasien', number: patient.mrn, size: 'label',
    reference: { type: 'patient', id: patient.id },
    items: [
      { label: 'Nama pasien', value: patient.fullName },
      { label: 'Tanggal lahir', value: patient.birthDate ? formatPrintDate(patient.birthDate) : 'Belum diketahui' },
    ],
  };
}

export function outpatientTicket(queue: QueueItem): ClinicPrintDocument {
  const session = queue.clinicSession;
  return {
    title: 'Struk antrean poli', number: queue.displayNumber, reference: { type: 'visit', id: queue.registration.id },
    items: [
      { label: 'Registrasi', value: queue.registration.registrationNumber },
      { label: 'Tanggal', value: formatPrintDate(queue.queueDate) },
      { label: 'Poli', value: queue.polyclinic.name },
      ...(session ? [
        { label: 'Dokter', value: session.practitioner.fullName },
        { label: 'Sesi (WIB)', value: `${session.startsAt}–${session.endsAt}` },
      ] : []),
    ],
    note: queue.stage && !queue.admittedAt
      ? 'Selesaikan admisi di loket sebelum menuju poli.'
      : 'Ikuti panggilan nomor di poli tujuan.',
  };
}

export function stationSlip(ticket: StationTicket): ClinicPrintDocument {
  const reference = ticket.service === 'PHARMACY' && ticket.prescriptionId
    ? { type: 'prescription' as const, id: ticket.prescriptionId }
    : ticket.service === 'CASHIER' && ticket.registrationId
      ? { type: 'visit' as const, id: ticket.registrationId }
      : { type: 'ticket' as const, id: ticket.id };
  return {
    title: `Tiket ${stationNames[ticket.service]}`, number: ticket.displayNumber, reference,
    items: [
      { label: 'Tanggal', value: formatPrintDate(ticket.ticketDate) },
      ...(ticket.lane ? [{ label: 'Jalur', value: ticket.lane === 'COMPOUND' ? 'Racikan' : 'Non-racikan' }] : []),
    ],
    note: 'Tunggu panggilan nomor di layanan tujuan.',
  };
}

export function pharmacySlip(prescription: Pick<PrescriptionItem, 'id' | 'prescriptionNumber' | 'serviceTicket'>): ClinicPrintDocument {
  const ticket = prescription.serviceTicket;
  if (!ticket || ['DONE', 'CANCELLED'].includes(ticket.status)) throw new Error('Tiket farmasi aktif belum tersedia.');
  return {
    title: 'Tiket antrean farmasi', number: ticket.displayNumber,
    reference: { type: 'prescription', id: prescription.id },
    items: [
      { label: 'No. resep', value: prescription.prescriptionNumber },
      ...(ticket.lane ? [{ label: 'Jalur', value: ticket.lane === 'COMPOUND' ? 'Racikan' : 'Non-racikan' }] : []),
    ],
    note: 'Tunggu panggilan nomor di farmasi.',
  };
}

export function drugLabel(prescription: PrescriptionItem, item: PrescriptionItemDetail): ClinicPrintDocument {
  if (!['VERIFIED', 'DISPENSED'].includes(prescription.status)) throw new Error('Verifikasi resep sebelum mencetak etiket.');
  const { patient } = prescription.encounter.registration;
  const quantity = prescription.status === 'DISPENSED' ? item.dispensedQty : item.quantity;
  return {
    title: 'Etiket obat', number: `${item.medicine.name}${item.medicine.strength ? ` · ${item.medicine.strength}` : ''}`,
    reference: { type: 'prescription', id: prescription.id }, size: 'label',
    items: [
      { label: 'Pasien', value: patient.fullName },
      { label: 'No. RM', value: patient.mrn },
      { label: 'Aturan pakai', value: item.dosageSigna },
      { label: 'Jumlah', value: `${quantity} ${item.medicine.unit}` },
      { label: 'No. resep', value: prescription.prescriptionNumber },
    ],
  };
}

export function paymentSlip(invoice: InvoiceItem, paymentId?: string): ClinicPrintDocument {
  if (invoice.status === 'VOID' || invoice.status === 'DRAFT') throw new Error('Tagihan ini tidak dapat dicetak sebagai bukti bayar.');
  const payment = paymentId ? invoice.payments.find((item) => item.id === paymentId) : undefined;
  if (paymentId && !payment) throw new Error('Pembayaran tidak ditemukan.');
  if (!payment && invoice.status !== 'PAID') throw new Error('Tagihan belum lunas.');
  const rows = payment ? [
    { label: 'Dibayar pada (WIB)', value: formatPrintDate(payment.paidAt, true) },
    { label: 'Metode bayar', value: paymentMethods[payment.paymentMethod] },
    { label: 'Nominal pembayaran ini', value: rupiah(payment.amount) },
  ] : [
    ...invoice.items.map((item) => ({ label: `${item.description} × ${item.quantity}`, value: rupiah(item.subtotal) })),
    { label: 'Subtotal', value: rupiah(invoice.subtotalAmount) },
    { label: 'Diskon', value: rupiah(invoice.discountAmount) },
    { label: 'Pajak', value: rupiah(invoice.taxAmount) },
    ...invoice.payments.map((item) => ({
      label: `Bayar ${item.receiptNumber} · ${formatPrintDate(item.paidAt, true)} WIB`, value: rupiah(item.amount),
    })),
  ];
  return {
    title: payment ? 'Bukti pembayaran' : 'Bukti lunas', number: payment?.receiptNumber ?? invoice.invoiceNumber,
    reference: { type: 'invoice', id: invoice.id },
    items: [
      ...(payment ? [{ label: 'No. tagihan', value: invoice.invoiceNumber }] : []),
      { label: 'Registrasi', value: invoice.registration.registrationNumber },
      { label: 'Pasien', value: invoice.registration.patient.fullName },
      ...rows,
      { label: 'Total tagihan', value: rupiah(invoice.totalAmount) },
      { label: 'Total terbayar', value: rupiah(invoice.paidAmount) },
      { label: 'Sisa tagihan', value: rupiah(invoice.remainingAmount) },
    ],
    note: payment && invoice.status !== 'PAID' ? 'Pembayaran tercatat. Tagihan belum lunas.' : 'Status tagihan: lunas.',
  };
}
