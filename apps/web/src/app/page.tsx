'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CLINIC_TIME_ZONE } from '../lib/clinic-date';
import {
  AuditLogItem,
  AuthUser,
  ClinicUnit,
  fetchAuditLogs,
  fetchClinicUnits,
  loginCore,
} from '../lib/core-api';
import { PatientPanel } from '../components/patient-panel';
import { RegistrationQueuePanel } from '../components/registration-queue-panel';
import { ClinicalEmrPanel } from '../components/clinical-emr-panel';

export default function HomePage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [units, setUnits] = useState<ClinicUnit[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await loginCore(username, password);
      setToken(data.accessToken);
      setUser(data.user);

      const unitList = await fetchClinicUnits(data.accessToken);
      setUnits(unitList);

      if (data.user.roleCode === 'ADMIN' || data.user.roleCode === 'MANAGEMENT') {
        const auditList = await fetchAuditLogs(data.accessToken, 15);
        setLogs(auditList);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setUnits([]);
    setLogs([]);
    setError(null);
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

      {!user ? (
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
            {error && <p style={{ color: '#b91c1c', margin: 0 }}>{error}</p>}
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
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
            <button
              onClick={handleLogout}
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
          </section>

          {token && <ClinicalEmrPanel token={token} roleCode={user.roleCode} />}

          {token && <RegistrationQueuePanel token={token} roleCode={user.roleCode} units={units} />}

          {token && <PatientPanel token={token} roleCode={user.roleCode} />}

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

          {token && logs.length > 0 && (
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
