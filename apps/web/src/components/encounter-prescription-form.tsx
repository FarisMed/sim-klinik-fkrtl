'use client';

import { useRef, useState, type FormEvent } from 'react';
import { createPrescription, type MedicineItem } from '../lib/pha-api';

interface EncounterPrescriptionFormProps {
  token: string;
  encounterId: string;
  medicines: MedicineItem[];
  disabled: boolean;
  onPendingChange: (pending: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}

type DraftRow = {
  key: number;
  medicineId: string;
  quantity: string;
  dosageSigna: string;
};

const inputClass = 'w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm';

export function EncounterPrescriptionForm({
  token, encounterId, medicines, disabled, onPendingChange, onBusyChange,
}: EncounterPrescriptionFormProps) {
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const nextKey = useRef(0);
  const inFlight = useRef(false);
  const attempt = useRef<{ details: string; id: string } | null>(null);

  function updateRow(key: number, draft: Partial<Omit<DraftRow, 'key'>>) {
    setRows((previous) => previous.map((row) => row.key === key ? { ...row, ...draft } : row));
  }

  function addRow() {
    nextKey.current += 1;
    setRows([...rows, { key: nextKey.current, medicineId: '', quantity: '1', dosageSigna: '' }]);
    onPendingChange(true);
  }

  function removeRow(key: number) {
    const remaining = rows.filter((row) => row.key !== key);
    setRows(remaining);
    onPendingChange(remaining.length > 0);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || inFlight.current || !rows.length) return;
    const items = rows.map(({ medicineId, quantity, dosageSigna }) => ({
      medicineId, quantity: Number(quantity), dosageSigna: dosageSigna.trim(),
    }));
    if (items.some((item) => !item.medicineId || !Number.isInteger(item.quantity) ||
      item.quantity < 1 || item.quantity > 1000 || item.dosageSigna.length < 2)) {
      setError('Periksa obat, jumlah, dan aturan pakai setiap item.');
      return;
    }
    setError('');
    setFeedback('');
    inFlight.current = true;
    setSending(true);
    onBusyChange(true);
    try {
      const details = JSON.stringify(items);
      if (attempt.current?.details !== details) {
        attempt.current = { details, id: crypto.randomUUID() };
      }
      const prescription = await createPrescription(token, { encounterId, requestId: attempt.current.id, items });
      setFeedback(`E-resep ${prescription.prescriptionNumber} telah dikirim ke farmasi.`);
      attempt.current = null;
      setRows([]);
      onPendingChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim e-resep.');
    } finally {
      inFlight.current = false;
      setSending(false);
      onBusyChange(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-slate-200 p-4">
      <h3 className="font-semibold">E-resep</h3>
      {disabled && <p className="text-sm text-slate-600">Simpan perubahan RME sebelum mengirim resep.</p>}
      {!medicines.length && <p className="text-sm text-slate-600">Katalog obat belum tersedia.</p>}
      <fieldset disabled={disabled || sending} className="space-y-3">
        {rows.map((row) => (
          <div key={row.key} className="grid gap-2 sm:grid-cols-[2fr_1fr_2fr_auto] sm:items-end">
            <label className="text-sm">
              Obat
              <select required value={row.medicineId} onChange={(event) => updateRow(row.key, { medicineId: event.target.value })} className={inputClass}>
                <option value="">Pilih obat</option>
                {medicines.map((medicine) => (
                  <option key={medicine.id} value={medicine.id}>{medicine.name} · {medicine.strength || medicine.unit}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Jumlah
              <input required type="number" min={1} max={1000} value={row.quantity} onChange={(event) => updateRow(row.key, { quantity: event.target.value })} className={inputClass} />
            </label>
            <label className="text-sm">
              Aturan pakai
              <input required minLength={2} maxLength={200} value={row.dosageSigna} onChange={(event) => updateRow(row.key, { dosageSigna: event.target.value })} className={inputClass} />
            </label>
            <button type="button" onClick={() => removeRow(row.key)} className="rounded border border-slate-300 px-2 py-1.5 text-sm">Hapus item</button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!medicines.length} onClick={addRow} className="rounded border border-slate-300 px-3 py-2 text-sm disabled:opacity-50">Tambah obat</button>
          {rows.length > 0 && (
            <button type="submit" className="rounded bg-blue-700 px-3 py-2 text-sm font-semibold text-white">
              {sending ? 'Mengirim…' : 'Kirim e-resep'}
            </button>
          )}
        </div>
      </fieldset>
      {feedback && <p role="status" className="text-sm text-green-800">{feedback}</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </form>
  );
}
