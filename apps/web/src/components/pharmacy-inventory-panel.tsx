'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  adjustStock,
  createReceiptRequestId,
  fetchMedicines,
  fetchStockMovements,
  fetchInventoryBatches,
  type BatchStatus,
  type InventoryBatchPage,
  receiveMedicineStock,
  PhaApiError,
  type MedicineItem,
  type StockReceiptRequest,
  type StockMovementItem,
  type StockMovementType,
} from '../lib/pha-api';

type StockFilter = 'all' | 'low' | 'out';

export function PharmacyInventoryPanel({ token, roleCode, actorId }: { token: string; roleCode: string; actorId: string }) {
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [batchRevision, setBatchRevision] = useState(0);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMedicines(await fetchMedicines(token));
      setBatchRevision((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal memuat inventori.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void refresh(); }, [refresh]);

  const visible = useMemo(() => medicines.filter((medicine) => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    const matches = !query || [medicine.code, medicine.name, medicine.genericName ?? '']
      .some((value) => value.toLocaleLowerCase('id-ID').includes(query));
    const status = filter === 'all' || (filter === 'out'
      ? medicine.totalStock === 0
      : medicine.totalStock > 0 && medicine.isLowStock);
    return matches && status;
  }), [filter, medicines, search]);

  if (roleCode !== 'ADMIN' && roleCode !== 'PHARMACY') {
    return <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-800">Akses inventori tidak diizinkan.</p>;
  }

  const lowCount = visible.filter((medicine) => medicine.isLowStock && medicine.totalStock > 0).length;
  const outCount = visible.filter((medicine) => medicine.totalStock === 0).length;

  return (
    <section aria-labelledby="pha-inventory-title" className="space-y-5">
      <ReceiptForm token={token} actorId={actorId} medicines={medicines} onSuccess={refresh} />
      <AdjustmentForm token={token} actorId={actorId} medicines={medicines} revision={batchRevision} onSuccess={refresh} />
      <StockCard token={token} medicines={medicines} />
      <ExpiryMonitor token={token} revision={batchRevision} refresh={refresh} />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="pha-inventory-title" className="text-xl font-semibold text-slate-900">Inventori obat</h2>
          <p className="text-sm text-slate-600">Stok tersedia pada batch yang belum kedaluwarsa, sesuai hasil katalog.</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50">
          {loading ? 'Memuat…' : 'Muat ulang'}
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3" aria-live="polite">
        <Summary label="Obat pada hasil" value={medicines.length} />
        <Summary label="Stok rendah pada hasil" value={medicines.filter((m) => m.isLowStock && m.totalStock > 0).length} />
        <Summary label="Stok kosong pada hasil" value={medicines.filter((m) => m.totalStock === 0).length} />
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="min-w-56 flex-1 text-sm font-medium text-slate-700">
          Cari obat
          <input value={search} onChange={(event) => setSearch(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Nama, kode, atau nama generik" />
        </label>
        <label className="min-w-48 text-sm font-medium text-slate-700">
          Status stok
          <select value={filter} onChange={(event) => setFilter(event.target.value as StockFilter)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="all">Semua status</option><option value="low">Stok rendah</option><option value="out">Stok kosong</option>
          </select>
        </label>
      </div>

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-800">{error} <button type="button" onClick={() => void refresh()} className="ml-2 underline">Coba lagi</button></div>}
      {!error && !loading && visible.length === 0 && <p className="rounded-lg border border-slate-200 bg-white p-6 text-slate-600">{medicines.length ? 'Tidak ada obat yang sesuai dengan pencarian atau filter.' : 'Belum ada obat aktif pada katalog.'}</p>}

      {visible.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>
              <th className="px-4 py-3">Obat</th><th className="px-4 py-3">Stok tersedia</th><th className="px-4 py-3">Stok minimum</th><th className="px-4 py-3">Satuan dasar</th><th className="px-4 py-3">Kemasan</th><th className="px-4 py-3">Status</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((medicine) => <tr key={medicine.id}>
                <td className="px-4 py-3"><div className="font-medium text-slate-900">{medicine.name}</div><div className="text-xs text-slate-500">{medicine.code}{medicine.genericName ? ` · ${medicine.genericName}` : ''}</div></td>
                <td className="px-4 py-3 font-semibold tabular-nums">{medicine.totalStock}</td>
                <td className="px-4 py-3 tabular-nums">{medicine.minStock}</td>
                <td className="px-4 py-3">{medicine.unit}</td>
                <td className="px-4 py-3">{medicine.unitsPerPackage ? `1 kemasan = ${medicine.unitsPerPackage} ${medicine.unit}` : '—'}</td>
                <td className="px-4 py-3"><span className={medicine.totalStock === 0 ? 'rounded-full bg-rose-100 px-2 py-1 text-rose-800' : medicine.isLowStock ? 'rounded-full bg-amber-100 px-2 py-1 text-amber-900' : 'rounded-full bg-emerald-100 px-2 py-1 text-emerald-800'}>{medicine.totalStock === 0 ? 'Stok kosong' : medicine.isLowStock ? 'Stok rendah' : 'Tersedia'}</span></td>
              </tr>)}
            </tbody>
          </table>
          <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">Ringkasan dan tabel mengikuti hasil katalog aktif, bukan laporan seluruh riwayat inventori.</p>
        </div>
      )}
      {loading && medicines.length === 0 && <p role="status" className="text-slate-600">Memuat inventori…</p>}
      <p className="text-xs text-slate-500">Nilai stok tersedia mengecualikan batch kedaluwarsa. Data harga pembelian tidak ditampilkan.</p>
      <span className="sr-only" aria-live="polite">{lowCount} stok rendah dan {outCount} stok kosong pada hasil filter.</span>
    </section>
  );
}

const movementLabels: Record<StockMovementType, string> = {
  IN_PURCHASE: 'Penerimaan',
  OUT_DISPENSE: 'Penyerahan resep',
  ADJUSTMENT: 'Penyesuaian',
  EXPIRED_WRITE_OFF: 'Penghapusan kedaluwarsa',
};
const inventoryInput = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2';
const movementTime = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
});

function StockCard({ token, medicines }: { token: string; medicines: MedicineItem[] }) {
  const [medicineId, setMedicineId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [movementType, setMovementType] = useState<StockMovementType | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rows, setRows] = useState<StockMovementItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setRows(null);
    setError('');
    if (from && to && from > to) {
      setError('Tanggal akhir harus sama dengan atau setelah tanggal awal.');
      return;
    }
    setLoading(true);
    try {
      setRows(await fetchStockMovements(token, {
        medicineId: medicineId || undefined,
        batchId: batchId.trim() || undefined,
        movementType: movementType || undefined,
        from: from || undefined,
        to: to || undefined,
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal memuat kartu stok.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <details className="rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold">Kartu stok</summary>
      <p className="mt-2 text-sm text-slate-600">Maksimal 200 mutasi terbaru sesuai filter. Saldo historis tercatat pada mutasi obat dan dapat berbeda dari stok saat ini.</p>
      <form onSubmit={load} onChange={() => setRows(null)} className="mt-3">
        <fieldset disabled={loading} className="grid gap-3 md:grid-cols-3">
          <label>Obat<select className={inventoryInput} value={medicineId} onChange={(event) => { setMedicineId(event.target.value); setBatchId(''); }}>
            <option value="">Semua obat</option>
            {medicines.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
          </select></label>
          <label>ID batch<input className={inventoryInput} list="pha-stock-card-batches" value={batchId} onChange={(event) => setBatchId(event.target.value)} /></label>
          <datalist id="pha-stock-card-batches">
            {medicines.filter((item) => !medicineId || item.id === medicineId).flatMap((item) =>
              (item.batches ?? []).map((batch) => <option key={batch.id} value={batch.id}>{item.code} · {batch.batchNumber}</option>))}
          </datalist>
          <label>Jenis mutasi<select className={inventoryInput} value={movementType} onChange={(event) => setMovementType(event.target.value as StockMovementType | '')}>
            <option value="">Semua jenis</option>
            {Object.entries(movementLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label>Dari tanggal (WIB)<input className={inventoryInput} type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>Sampai tanggal (WIB)<input className={inventoryInput} type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <button type="submit" className="self-end rounded-lg border border-slate-300 px-3 py-2">{loading ? 'Memuat…' : 'Muat / perbarui mutasi'}</button>
        </fieldset>
      </form>
      {loading && <p role="status">Memuat mutasi…</p>}
      {error && <p role="alert" className="mt-2 text-rose-800">{error}</p>}
      {rows?.length === 0 && <p className="mt-2">Tidak ada mutasi yang cocok.</p>}
      {!!rows?.length && <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="text-left">{rows.length} mutasi pada hasil · waktu WIB</caption>
          <thead><tr>{['Waktu', 'Obat', 'Batch', 'Jenis', 'Jumlah', 'Saldo historis', 'Referensi'].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={row.id}>
            <td className="p-2">{movementTime.format(new Date(row.createdAt))}</td>
            <td className="p-2">{row.medicine.code} · {row.medicine.name}</td>
            <td className="p-2">{row.batch?.batchNumber ?? row.batchId ?? '—'}</td>
            <td className="p-2">{movementLabels[row.movementType] ?? row.movementType}</td>
            <td className="p-2">{row.quantity > 0 ? '+' : ''}{row.quantity} {row.medicine.unit}</td>
            <td className="p-2">{row.balanceAfter}</td>
            <td className="p-2 break-all">{[row.referenceType, row.referenceId].filter(Boolean).join(' · ') || '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </details>
  );
}

function useBatchPage(token: string, status: BatchStatus, page: number, revision: number, medicineId?: string, q?: string) {
  const [result, setResult] = useState<InventoryBatchPage | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setResult(null);
    setError('');
    if (medicineId !== '') {
      void fetchInventoryBatches(token, { medicineId, status, page, q }).then(
        (data) => { if (active) setResult(data); },
        (cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Gagal memuat batch.'); },
      );
    }
    return () => { active = false; };
  }, [token, status, page, revision, medicineId, q]);
  return { result, error };
}

function ExpiryMonitor({ token, revision, refresh }: { token: string; revision: number; refresh: () => Promise<void> }) {
  const [days, setDays] = useState('30');
  const [status, setStatus] = useState<BatchStatus>('ALL');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const { result, error } = useBatchPage(token, status, page, revision, undefined, search.trim());
  const loading = !result && !error;
  const dayMs = 86_400_000;
  const today = result ? Date.parse(result.asOfDate) / dayMs : 0;
  const rows = (result?.items ?? []).flatMap((batch) => {
    const remainingDays = Date.parse(batch.expiredDate.slice(0, 10)) / dayMs - today;
    return days === 'all' || (remainingDays > 0 && remainingDays <= Number(days))
      ? [{ medicine: batch.medicine, batch, remainingDays }] : [];
  });

  return (
    <details className="rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold">Pemantauan kedaluwarsa</summary>
      <p className="mt-2 text-sm text-slate-600">Status dan pencarian berlaku untuk seluruh data batch. Filter jatuh tempo hanya menyaring halaman saat ini dan menggunakan tanggal WIB.</p>
      <div className="my-3 flex flex-wrap items-end gap-3">
        <label>Cari batch atau obat<input className={inventoryInput} maxLength={100} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
        <label>Status<select className={inventoryInput} value={status} onChange={(event) => { setStatus(event.target.value as BatchStatus); setPage(1); setDays('all'); }}>
          <option value="ALL">Semua</option><option value="AVAILABLE">Tersedia</option>
          <option value="EXPIRED">Kedaluwarsa dengan stok</option><option value="DEPLETED">Stok kosong</option>
        </select></label>
        <label>Jatuh tempo
          <select className={inventoryInput} value={days} onChange={(event) => setDays(event.target.value)}>
            <option value="7">Dalam 7 hari</option><option value="30">Dalam 30 hari</option>
            <option value="60">Dalam 60 hari</option><option value="90">Dalam 90 hari</option>
            <option value="all">Semua batch dalam cakupan</option>
          </select>
        </label>
        <button type="button" onClick={() => void refresh()} className="rounded-lg border border-slate-300 px-3 py-2">Perbarui inventori</button>
      </div>
      {result && <div className="mb-3 flex gap-3 text-sm">
        <span>{result.total} batch sesuai status dan pencarian · Halaman {page}</span>
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button>
        <button type="button" disabled={page * result.pageSize >= result.total} onClick={() => setPage(page + 1)}>Berikutnya</button>
      </div>}
      {loading ? <p role="status">Memuat katalog…</p> : error ? <p role="alert">{error}</p> : rows.length === 0
        ? <p>Tidak ada batch katalog yang cocok dengan filter ini.</p>
        : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <caption className="text-left">{rows.length} batch katalog pada hasil</caption>
            <thead><tr>{['Obat', 'Batch', 'Tanggal kedaluwarsa', 'Sisa hari', 'Sisa stok'].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{rows.map(({ medicine, batch, remainingDays }) => <tr key={batch.id}>
              <td className="p-2">{medicine.code} · {medicine.name}</td><td className="p-2">{batch.batchNumber}</td>
              <td className="p-2">{batch.expiredDate.slice(0, 10)}</td><td className="p-2">{remainingDays}</td>
              <td className="p-2">{batch.remainingQty} {medicine.unit}</td>
            </tr>)}</tbody>
          </table></div>}
    </details>
  );
}

function AdjustmentForm({ token, actorId, medicines, revision, onSuccess }: {
  token: string; actorId: string; medicines: MedicineItem[]; revision: number; onSuccess: () => Promise<void>;
}) {
  const key = `pha-adjustment-review:${actorId}`;
  const [medicineId, setMedicineId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [movementType, setMovementType] = useState<'ADJUSTMENT' | 'EXPIRED_WRITE_OFF'>('ADJUSTMENT');
  const [page, setPage] = useState(1);
  const { result, error: batchError } = useBatchPage(token, movementType === 'EXPIRED_WRITE_OFF' ? 'EXPIRED' : 'ALL', page, revision, medicineId);
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const medicine = medicines.find((item) => item.id === medicineId);
  const batch = result?.items.find((item) => item.id === batchId && item.medicineId === medicineId);
  const delta = Number(quantity);
  const next = batch ? batch.remainingQty + delta : null;
  const valid = batch && /^-?\d+$/.test(quantity) && Number.isInteger(delta) &&
    delta !== 0 && (movementType === 'ADJUSTMENT' || (delta < 0 && batch.expiredDate.slice(0, 10) <= result!.asOfDate)) &&
    Math.abs(delta) <= 1_000_000 && next !== null &&
    next >= 0 && next <= 2_147_483_647 && reason.trim().length >= 3 && reason.trim().length <= 300;

  useEffect(() => {
    try { setReview(sessionStorage.getItem(key)); }
    catch { setNotice('Penyimpanan sesi tidak tersedia. Penyesuaian tidak dapat dikirim.'); }
  }, [key]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || !confirmed || busy) return;
    const detail = `${medicine?.code} / ${batch.batchNumber}, perubahan ${delta > 0 ? '+' : ''}${delta}`;
    let sent = false;
    try {
      // Persist before dispatch. This also guards against a second submit before React renders.
      if (sessionStorage.getItem(key) !== null) return;
      sessionStorage.setItem(key, detail);
      setBusy(true);
      setNotice('');
      sent = true;
      await adjustStock(token, { medicineId, batchId, movementType, quantityChange: delta, reason: reason.trim() });
      sessionStorage.removeItem(key);
      setQuantity('');
      setReason('');
      setNotice('Penyesuaian tersimpan.');
      await onSuccess();
    } catch (error) {
      if (sent && error instanceof PhaApiError && error.status && error.status >= 400 &&
          error.status < 500 && error.status !== 408 && !error.outcomeUncertain) {
        sessionStorage.removeItem(key);
        setNotice(error.kind === 'authorization' ? 'Akses penyesuaian ditolak.' : error.message);
      } else if (sent) {
        setReview(detail);
        setNotice('Hasil transaksi belum diketahui. Periksa stok dan catatan mutasi sebelum mengirim penyesuaian lagi.');
      } else {
        setNotice('Penyimpanan sesi tidak tersedia. Penyesuaian belum dikirim.');
      }
    } finally {
      setConfirmed(false);
      setBusy(false);
    }
  }

  const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2';
  return (
    <details className="rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold">Penyesuaian stok</summary>
      <form onSubmit={submit} onChange={() => setConfirmed(false)} className="mt-3">
        <fieldset disabled={busy || review !== null} className="grid gap-3 md:grid-cols-2">
          <label>Obat<select required className={inputClass} value={medicineId} onChange={(event) => { setMedicineId(event.target.value); setBatchId(''); setPage(1); }}>
            <option value="">Pilih obat</option>
            {medicines.map((item) => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}
          </select></label>
          <label>Jenis penyesuaian<select className={inputClass} value={movementType} onChange={(event) => {
            setMovementType(event.target.value === 'EXPIRED_WRITE_OFF' ? 'EXPIRED_WRITE_OFF' : 'ADJUSTMENT');
            setBatchId(''); setPage(1);
          }}><option value="ADJUSTMENT">Penyesuaian</option><option value="EXPIRED_WRITE_OFF">Penghapusan kedaluwarsa</option></select></label>
          <label>Batch<select required className={inputClass} value={batchId} onChange={(event) => setBatchId(event.target.value)}>
            <option value="">Pilih batch</option>
            {result?.items.map((item) => <option key={item.id} value={item.id}>{item.batchNumber} · {item.expiredDate.slice(0, 10)} · Sisa {item.remainingQty}</option>)}
          </select></label>
          {batchError && <p role="alert">{batchError}</p>}
          {medicineId && !result && !batchError && <p role="status">Memuat batch…</p>}
          {result && <div className="flex gap-3 text-sm">
            <span>{result.total} batch · Halaman {page}</span>
            <button type="button" disabled={page <= 1} onClick={() => { setBatchId(''); setPage(page - 1); }}>Sebelumnya</button>
            <button type="button" disabled={page * result.pageSize >= result.total} onClick={() => { setBatchId(''); setPage(page + 1); }}>Berikutnya</button>
          </div>}
          <label>Perubahan jumlah ({medicine?.unit ?? 'satuan dasar'})
            <input required type="number" min={-1_000_000} max={1_000_000} step={1} className={inputClass} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </label>
          <label>Alasan penyesuaian
            <input required minLength={3} maxLength={300} className={inputClass} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          {valid && <p className="text-sm md:col-span-2">Perkiraan sisa batch: {batch.remainingQty} → {next} {medicine?.unit}. Server memeriksa ulang saat penyimpanan.</p>}
          <label className="text-sm md:col-span-2">
            <input type="checkbox" checked={confirmed} onChange={(event) => { event.stopPropagation(); setConfirmed(event.target.checked); }} /> Saya mengonfirmasi perubahan jumlah dan alasan di atas.
          </label>
          <button type="submit" disabled={!valid || !confirmed || busy} className="rounded-lg bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-50 md:col-span-2">{busy ? 'Menyimpan…' : 'Simpan penyesuaian'}</button>
        </fieldset>
      </form>
      {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
      {review && <div role="alert" className="mt-2 rounded-lg bg-amber-50 p-3 text-sm">
        <p>Periksa hasil penyesuaian sebelumnya ({review}) pada stok dan catatan mutasi.</p>
        <button type="button" className="mt-1 underline" onClick={() => {
          sessionStorage.removeItem(key);
          setReview(null);
          setQuantity('');
          setReason('');
          setConfirmed(false);
          setNotice('');
          void onSuccess();
        }}>Saya sudah mencocokkan hasil dengan catatan mutasi</button>
      </div>}
    </details>
  );
}

interface PendingReceipt { payload: StockInPayload; submittedAt: string }
interface StockInPayload extends StockReceiptRequest { medicineId: string }

function ReceiptForm({ token, actorId, medicines, onSuccess }: {
  token: string; actorId: string; medicines: MedicineItem[]; onSuccess: () => Promise<void>;
}) {
  const storageKey = `pha-pending-receipt:v1:${actorId}`;
  const [pending, setPending] = useState<PendingReceipt | null>(null);
  const [pendingLoaded, setPendingLoaded] = useState(false);
  const [medicineId, setMedicineId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiredDate, setExpiredDate] = useState('');
  const [enteredQuantity, setEnteredQuantity] = useState('');
  const [unitMode, setUnitMode] = useState<'base' | 'package'>('base');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(storageKey);
      if (stored) setPending(JSON.parse(stored) as PendingReceipt);
    } catch {
      setError('Data penerimaan tertunda tidak dapat dibaca dari sesi ini.');
    } finally { setPendingLoaded(true); }
  }, [storageKey]);

  const selected = medicines.find((medicine) => medicine.id === medicineId);
  const factor = unitMode === 'package' ? selected?.unitsPerPackage ?? 0 : 1;
  const quantityNumber = Number(enteredQuantity);
  const baseQuantity = Number.isSafeInteger(quantityNumber * factor) ? quantityNumber * factor : NaN;
  const parsedPrice = parseCents(purchasePrice);
  const baseUnitCents = parsedPrice === null ? null : parsedPrice % factor === 0 ? parsedPrice / factor : null;
  const totalCents = baseUnitCents !== null && Number.isSafeInteger(baseUnitCents * baseQuantity)
    ? baseUnitCents * baseQuantity : null;
  const quantityValid = Number.isSafeInteger(baseQuantity) && baseQuantity > 0 && baseQuantity <= 1_000_000;
  const priceEntered = purchasePrice.trim() !== '';
  const priceValid = !priceEntered || (parsedPrice !== null && baseUnitCents !== null &&
    baseUnitCents >= 0 && baseUnitCents <= 999_999_999_999);
  const busy = pending !== null || submitting;

  function rupiah(cents: number | null) {
    return cents === null ? 'Tidak dapat dihitung tepat' : new Intl.NumberFormat('id-ID', {
      style: 'currency', currency: 'IDR', minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(cents / 100);
  }

  async function submit(payload: StockInPayload) {
    setSubmitting(true); setError(null); setMessage(null);
    try {
      const { medicineId: receiptMedicineId, ...body } = payload;
      await receiveMedicineStock(token, receiptMedicineId, body);
      sessionStorage.removeItem(storageKey);
      setPending(null);
      setMessage('Penerimaan berhasil. Saldo pada respons adalah saldo saat penerimaan.');
      setBatchNumber(''); setExpiredDate(''); setEnteredQuantity(''); setPurchasePrice(''); setNotes('');
      await onSuccess();
    } catch (cause) {
      const detail = cause instanceof PhaApiError
        ? cause.kind === 'network' || cause.outcomeUncertain
          ? 'Hasil transaksi belum dapat dipastikan. Coba ulangi dengan identitas dan data yang sama.'
          : cause.kind === 'validation' ? `Periksa data penerimaan: ${cause.message}`
            : cause.kind === 'authorization' ? 'Akses penerimaan stok ditolak.'
              : cause.kind === 'conflict' ? `Penerimaan bertentangan dengan data server. Identitas dan data tetap tersimpan. ${cause.message}`
                : cause.message
        : 'Hasil transaksi belum dapat dipastikan. Data tetap tersimpan untuk dicoba kembali.';
      setError(detail);
    } finally { setSubmitting(false); }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !pendingLoaded) return;
    if (pending) { void submit(pending.payload); return; }
    if (!selected || !batchNumber.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(expiredDate) ||
      !quantityValid || !priceValid) {
      setError('Lengkapi data dengan benar. Konversi jumlah harus utuh dan harga per satuan dasar harus tepat dua desimal.');
      return;
    }
    const payload: StockInPayload = {
      requestId: createReceiptRequestId(),
      medicineId: selected.id,
      batchNumber,
      expiredDate,
      quantity: baseQuantity,
      ...(priceEntered ? { purchasePrice: baseUnitCents! / 100 } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
    const stored = { payload, submittedAt: new Date().toISOString() };
    try {
      if (sessionStorage.getItem(storageKey) !== null) return;
      sessionStorage.setItem(storageKey, JSON.stringify(stored));
      setPending(stored);
      void submit(payload);
    } catch {
      setError('Tidak dapat menyimpan identitas penerimaan pada sesi. Penerimaan belum dikirim.');
    }
  }

  return (
    <details open className="rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold text-slate-900">Terima / tambah stok</summary>
      <form onSubmit={handleSubmit} className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Obat
          <select required disabled={busy} value={medicineId} onChange={(event) => setMedicineId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="">Pilih obat</option>{medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.code} — {medicine.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Nomor batch
          <input required minLength={2} maxLength={64} disabled={busy} value={batchNumber} onChange={(event) => setBatchNumber(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-slate-700">Tanggal kedaluwarsa
          <input required type="date" disabled={busy} value={expiredDate} onChange={(event) => setExpiredDate(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <div className="grid grid-cols-[1fr_10rem] gap-2">
          <label className="text-sm font-medium text-slate-700">Jumlah diterima
            <input required type="number" min="1" step="1" disabled={busy} value={enteredQuantity} onChange={(event) => setEnteredQuantity(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">Satuan
            <select disabled={busy} value={unitMode} onChange={(event) => setUnitMode(event.target.value as 'base' | 'package')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="base">{selected?.unit ?? 'Dasar'}</option>
              {selected?.unitsPerPackage && <option value="package">Kemasan</option>}
            </select>
          </label>
        </div>
        <label className="text-sm font-medium text-slate-700">Harga beli per satuan yang dipilih (opsional)
          <input inputMode="decimal" placeholder="Kosongkan jika tidak diketahui" disabled={busy} value={purchasePrice} onChange={(event) => setPurchasePrice(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-slate-700">Catatan (opsional)
          <input maxLength={300} disabled={busy} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <div className="rounded-lg bg-slate-50 p-3 text-sm md:col-span-2">
          <p>Konversi: {Number.isFinite(baseQuantity) ? baseQuantity : '—'} {selected?.unit ?? 'satuan dasar'}</p>
          <p>Total pembelian: {priceEntered ? rupiah(totalCents) : 'Tidak diketahui (harga tidak diisi)'}</p>
          {priceEntered && baseUnitCents === null && <p className="text-rose-700">Konversi harga tidak menghasilkan nilai tepat hingga dua desimal.</p>}
        </div>
        {error && <p role="alert" className="text-sm text-rose-800 md:col-span-2">{error}</p>}
        {message && <p role="status" className="text-sm text-emerald-800 md:col-span-2">{message}</p>}
        {pending && <p className="text-sm text-amber-900 md:col-span-2">Penerimaan tertunda sejak {new Date(pending.submittedAt).toLocaleString('id-ID')}. UUID dan payload tersimpan; gunakan tombol ulang untuk payload yang sama.</p>}
        <button type="submit" disabled={!pendingLoaded || submitting || (!pending && (!quantityValid || !priceValid))} className="rounded-lg bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-50 md:col-span-2">
          {submitting ? 'Mengirim…' : pending ? 'Coba ulang penerimaan tersimpan' : 'Simpan penerimaan'}
        </button>
      </form>
    </details>
  );
}

function parseCents(value: string): number | null {
  if (!value.trim()) return null;
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0') || 0);
  return Number.isSafeInteger(cents) ? cents : null;
}

function Summary({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-600">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{value}</p></div>;
}
