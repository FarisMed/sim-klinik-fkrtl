'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CLINIC_TIME_ZONE } from '../lib/clinic-date';
import {
  AuditLogItem,
  ClinicUnit,
  fetchAuditLogs,
  fetchClinicUnits,
} from '../lib/core-api';
import { fetchMedicines, type MedicineItem } from '../lib/pha-api';
import { canAccess } from '../lib/dashboard-access';
import { useCoreSession } from '../lib/use-core-session';
import { PatientPanel } from '../components/patient-panel';
import { RegistrationQueuePanel } from '../components/registration-queue-panel';
import { ClinicalEmrPanel } from '../components/clinical-emr-panel';

export default function HomePage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const { session, restoring, login, logout } = useCoreSession();
  const token = session?.accessToken;
  const user = session?.user;
  const contextKey = session && JSON.stringify([session.sessionId, session.user.id, session.user.roleCode]);
  const [unitData, setUnits] = useState<{ contextKey: string; rows: ClinicUnit[] }>();
  const [medicineData, setMedicineData] = useState<{ contextKey: string; rows: MedicineItem[] }>();
  const [auditData, setLogs] = useState<{ contextKey: string; rows: AuditLogItem[] }>();
  const units = unitData?.contextKey === contextKey ? unitData?.rows ?? [] : [];
  const medicines = medicineData?.contextKey === contextKey ? medicineData?.rows ?? [] : [];
  const logs = auditData?.contextKey === contextKey ? auditData?.rows ?? [] : [];
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(username, password);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setUnits(undefined);
    setLogs(undefined);
    setMedicineData(undefined);
    if (!token || !contextKey || !canAccess(user?.roleCode, 'overview')) return;
    let active = true;
    void fetchClinicUnits(token)
      .then((data) => { if (active) setUnits({ contextKey, rows: data }); })
      .catch(() => { if (active) setError('Gagal memuat daftar unit layanan.'); });
    if (user?.roleCode === 'DOCTOR') {
      void fetchMedicines(token)
        .then((rows) => { if (active) setMedicineData({ contextKey, rows }); })
        .catch(() => { if (active) setError('Gagal memuat katalog obat.'); });
    }
    if (canAccess(user?.roleCode, 'audit')) {
      void fetchAuditLogs(token, 15)
        .then((data) => { if (active) setLogs({ contextKey, rows: data }); })
        .catch(() => { if (active) setError('Gagal memuat audit log.'); });
    }
    return () => { active = false; };
  }, [contextKey, token, user?.roleCode]);

  async function handleLogout() {
    setLoading(true);
    setError(null);
    try {
      await logout();
      setUnits(undefined);
      setLogs(undefined);
    } catch {
      setError('Gagal mengakhiri sesi. Coba kembali.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 1080, margin: '36px auto', padding: 24 }}>
      <header style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 20 }}>
        <h1 style={{ margin: '0 0 6px 0' }}>SIM Klinik Utama FKRTL — Milestone 1 &amp; Milestone 2 (RME)</h1>
        <p style={{ margin: 0, color: '#475569' }}>
          Alur Klinis Rawat Jalan: CORE, PAT, REG, dan CLN (TTV Perawat, SOAP Dokter, ICD-10, Final Sign &amp; Addendum).
        </p>
        <Link
          href="/prototype"
          style={{ display: 'inline-block', marginTop: 12, padding: '8px 11px', borderRadius: 6, background: '#e6f4f1', color: '#0f625e', fontSize: 13, fontWeight: 700, textDecoration: 'none' }}
        >
          Buka prototype UI (simulasi lokal)
        </Link>
      </header>

      {restoring ? <p>Memulihkan sesi…</p> : !user ? (
        <section style={{ background: '#fff', padding: 24, borderRadius: 8, border: '1px solid #e2e8f0', maxWidth: 420 }}>
          <h2 style={{ marginTop: 0 }}>Masuk Sistem</h2>
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Username atau email</span>
              <input
                type="text"
                autoComplete="username"
                placeholder="Masukkan username atau email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
            </label>
            {error && <p role="alert" style={{ color: '#b91c1c', margin: 0 }}>{error}</p>}
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '10px 14px',
                borderRadius: 6,
                border: 'none',
                background: '#0f172a',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              {loading ? 'Memproses...' : 'Login'}
            </button>
          </form>
        </section>
      ) : (
        <div key={contextKey} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
          <section
            style={{
              background: '#fff',
              padding: 20,
              borderRadius: 8,
              border: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <strong>{user.fullName}</strong> ({user.username}) — Peran: <code>{user.roleCode}</code>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Link href="/dashboard">Buka Dashboard</Link>
              <button
                onClick={handleLogout}
                disabled={loading}
                style={{
                  padding: '8px 12px',
                  borderRadius: 6,
                  border: '1px solid #cbd5e1',
                  background: '#fff',
                  cursor: 'pointer',
                }}
              >
                Keluar
              </button>
            </div>
          </section>

          {token && canAccess(user.roleCode, 'clinical') && <ClinicalEmrPanel token={token} roleCode={user.roleCode} userId={user.id} medicines={medicines} />}

          {token && canAccess(user.roleCode, 'registration') && <RegistrationQueuePanel token={token} roleCode={user.roleCode} units={units} />}

          {token && canAccess(user.roleCode, 'patients') && <PatientPanel token={token} roleCode={user.roleCode} />}

          <section style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <h2 style={{ marginTop: 0 }}>Master Unit Layanan Aktif ({units.length})</h2>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={{ padding: 8 }}>Kode</th>
                  <th style={{ padding: 8 }}>Nama Unit</th>
                  <th style={{ padding: 8 }}>Tipe</th>
                  <th style={{ padding: 8 }}>Kode BPJS</th>
                </tr>
              </thead>
              <tbody>
                {units.map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: 8 }}><code>{u.code}</code></td>
                    <td style={{ padding: 8 }}>{u.name}</td>
                    <td style={{ padding: 8 }}>{u.unitType}</td>
                    <td style={{ padding: 8 }}>{u.bpjsCode || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {canAccess(user.roleCode, 'audit') && logs.length > 0 && (
            <section style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <h2 style={{ marginTop: 0 }}>Audit Log Terbaru ({logs.length})</h2>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: 8 }}>Waktu</th>
                    <th style={{ padding: 8 }}>Modul</th>
                    <th style={{ padding: 8 }}>Aksi</th>
                    <th style={{ padding: 8 }}>Entitas</th>
                    <th style={{ padding: 8 }}>Aktor</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((item) => (
                    <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 8 }}>{new Date(item.createdAt).toLocaleString('id-ID', { timeZone: CLINIC_TIME_ZONE })}</td>
                      <td style={{ padding: 8 }}><code>{item.moduleCode}</code></td>
                      <td style={{ padding: 8 }}>{item.action}</td>
                      <td style={{ padding: 8 }}>{item.entityType}</td>
                      <td style={{ padding: 8 }}>{item.actor?.username || 'system'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
