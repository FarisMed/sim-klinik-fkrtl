'use client';

import { createContext, useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { masterRequest, type PrintProfile } from '../lib/master-api';
import { decodeClinicBarcode, type BarcodeReference, type BarcodeType } from '../lib/clinic-barcode';
import { printClinicDocument, type ClinicPrintDocument } from '../lib/clinic-print';

const buttonClass = 'rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 disabled:opacity-50';

const PrintProfileContext = createContext<PrintProfile | null>(null);

export function PrintProfileProvider({ token, revision, children }: { token: string; revision: number; children: ReactNode }) {
  const [profile, setProfile] = useState<PrintProfile | null>(null);
  useEffect(() => {
    if (!token) return;
    const abort = new AbortController();
    void masterRequest<PrintProfile | null>(token, '/master/print-profile', 'GET', undefined, abort.signal)
      .then((result) => { if (!abort.signal.aborted) setProfile(result); })
      .catch(() => { if (!abort.signal.aborted) setProfile(null); });
    return () => abort.abort();
  }, [token, revision]);
  return <PrintProfileContext.Provider value={profile}>{children}</PrintProfileContext.Provider>;
}

export function PrintDocumentButton({ label, makeDocument, disabled }: {
  label: string;
  makeDocument: () => ClinicPrintDocument;
  disabled?: boolean;
}) {
  const [error, setError] = useState('');
  const profile = useContext(PrintProfileContext);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <button type="button" className={buttonClass} disabled={disabled} onClick={async () => {
        setError('');
        try { await printClinicDocument(makeDocument(), profile); }
        catch (err) { setError(err instanceof Error ? err.message : 'Pencetakan tidak tersedia.'); }
      }}>{label}</button>
      {error && <span role="alert" className="text-xs text-red-800">{error}</span>}
    </span>
  );
}

export function ClinicBarcodeInput({ label, types, onLookup, disabled }: {
  label: string;
  types: BarcodeType[];
  onLookup: (reference: BarcodeReference) => Promise<void> | void;
  disabled?: boolean;
}) {
  const id = useId();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  async function handleScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || disabled) return;
    pending.current = true;
    setLoading(true);
    setError('');
    try {
      const reference = decodeClinicBarcode(code);
      if (!types.includes(reference.type)) throw new Error('Jenis barcode tidak sesuai dengan layanan ini.');
      await onLookup(reference);
      setCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Barcode tidak dapat dibuka.');
      input.current?.select();
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleScan(event)} className="my-2 flex flex-wrap items-end gap-2">
      <label htmlFor={id} className="grid gap-1 text-sm">
        {label}
        <input id={id} ref={input} type="text" inputMode="numeric" autoComplete="off" required maxLength={48}
          disabled={disabled} className="rounded border border-slate-300 px-2 py-1.5" value={code}
          onChange={(event) => { setCode(event.target.value); setError(''); }} />
      </label>
      <button type="submit" className={buttonClass} disabled={disabled || loading || !code.trim()}>
        {loading ? 'Mencari…' : 'Cari barcode'}
      </button>
      {error && <p role="alert" className="w-full text-sm text-red-800">{error}</p>}
    </form>
  );
}
