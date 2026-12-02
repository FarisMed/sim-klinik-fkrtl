import React from 'react';

export default function HomePage() {
  return (
    <main style={{ maxWidth: 720, margin: '48px auto', padding: 24, background: '#ffffff', borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <h1 style={{ marginTop: 0 }}>SIM Klinik Utama FKRTL</h1>
      <p style={{ color: '#475569' }}>
        Fondasi awal Fase 2 (Next.js + NestJS + PostgreSQL) sudah siap. Lingkungan pengembangan ini menggunakan data dummy.
      </p>
      <ul>
        <li>Modul Aktif Awal: <code>CORE</code> (Autentikasi, RBAC, Master Unit, Audit Log)</li>
        <li>Tahap Berikutnya: <code>PAT</code> (Pasien) &amp; <code>REG</code> (Registrasi &amp; Antrean)</li>
      </ul>
    </main>
  );
}
