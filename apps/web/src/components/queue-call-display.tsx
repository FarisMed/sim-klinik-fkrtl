'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchQueueDisplay, type QueueCall } from '../lib/queue-flow-api';

export function QueueCallDisplay({ token }: { token: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const [calls, setCalls] = useState<QueueCall[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!opened) return;
    let active = true;
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const rows = await fetchQueueDisplay(token);
        if (active) { setCalls(rows); setError(false); }
      } catch {
        if (active) { setCalls([]); setError(true); }
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [opened, token]);

  return (
    <>
      <button type="button" className="rounded border border-slate-300 px-3 py-2 text-sm" onClick={() => {
        setCalls([]);
        setError(false);
        dialog.current?.showModal();
        setOpened(true);
      }}>Layar panggilan</button>
      <dialog ref={dialog} onClose={() => setOpened(false)} aria-label="Layar panggilan pasien" className="m-auto h-[95vh] max-h-[95vh] w-[95vw] max-w-none rounded-xl bg-slate-950 p-6 text-white">
        <header className="mb-6 flex items-center justify-between gap-4">
          <h2 className="text-3xl font-semibold">Panggilan antrean</h2>
          <button type="button" className="rounded border px-4 py-2" onClick={() => dialog.current?.close()}>Tutup</button>
        </header>
        {error ? <p role="alert">Layar panggilan tidak tersedia.</p> : calls.length === 0 ? <p role="status">Belum ada panggilan aktif.</p> : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {calls.map(({ number, destination }, index) => (
              <li key={`${number}:${destination}:${index}`} className="rounded-lg bg-slate-800 p-5">
                <strong className="block text-5xl">{number}</strong>
                <span className="text-2xl">{destination}</span>
              </li>
            ))}
          </ul>
        )}
      </dialog>
    </>
  );
}
