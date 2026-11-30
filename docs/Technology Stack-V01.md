# Technology Stack — SIM Klinik Utama FKRTL

| Atribut | Nilai |
|---|---|
| Dokumen | docs/technology-stack.md |
| Versi | 0.1 (Draft untuk review arsitektur) |
| Tanggal | 2026-11-30 |
| Status | **PROPOSED — menunggu persetujuan** |
| Terkait | docs/architecture.md |

> Estimasi biaya bersifat indikatif dan **harus diverifikasi** dengan penawaran resmi penyedia. Biaya platform Emergent mengikuti paket akun pemilik proyek.

---

## 1. Ringkasan Stack

| Lapisan | Teknologi | Status |
|---|---|---|
| Frontend | React 19, React Router, Tailwind CSS, shadcn/ui (Radix), TanStack Query, React Hook Form + Zod | Usulan |
| Backend | Python 3.11+, FastAPI, Pydantic v2, Motor (async MongoDB driver), httpx | Usulan |
| Database | MongoDB (replica set) | **ADR-001 — menunggu persetujuan** |
| Autentikasi | Emergent-managed auth (Clerk) + 2FA email | Usulan |
| File storage | Object storage (via integrasi Emergent) | Usulan |
| Background jobs | Worker outbox internal + scheduled tasks platform (cron) | Usulan |
| Integrasi | Adapter HTTP (httpx) untuk BPJS & SATUSEHAT; utilitas kriptografi untuk signature/dekripsi BPJS | Usulan |
| Testing | pytest (backend), Playwright (E2E), testing agent Emergent | Usulan |
| Source control | GitHub `muhikhsan1072-glitch/sim-klinik-fkrtl`, branch `main` | Aktif |
| Pengembangan | Emergent (builder), ChatGPT (arsitek/QA), Claude (review) | Aktif |

---

## 2. Detail per Teknologi

### 2.1 Frontend — React + Tailwind + shadcn/ui

| | |
|---|---|
| Alasan | Ekosistem terbesar, banyak developer di Indonesia, komponen UI siap pakai & aksesibel, didukung penuh platform Emergent |
| Kelebihan | Cepat dibangun, komponen form/tabel/dialog lengkap, mudah dirawat, mudah direkrut |
| Risiko | SPA bergantung JavaScript; perlu disiplin struktur modul agar tidak berantakan; perubahan versi library |
| Mitigasi | Struktur folder per modul, pin versi, linting |
| Biaya | Open source (gratis) |

### 2.2 Backend — Python FastAPI

| | |
|---|---|
| Alasan | Performa baik (async), validasi data kuat dengan Pydantic, OpenAPI otomatis (memudahkan review & integrasi), Python kuat untuk pelaporan & data |
| Kelebihan | Kode ringkas, tipe data eksplisit, dokumentasi API otomatis, library kriptografi & HTTP matang |
| Risiko | Ekosistem "batteries" lebih sedikit dibanding Django (admin, ORM) — beberapa hal dibangun sendiri |
| Mitigasi | Core module (auth, RBAC, audit) dibangun sekali di Fase 0 dan dipakai semua modul |
| Biaya | Open source (gratis) |

### 2.3 Database — MongoDB (usulan) vs PostgreSQL (alternatif)

| Kriteria | MongoDB | PostgreSQL |
|---|---|---|
| Dukungan platform Emergent | **Ya (satu-satunya yang didukung di preview)** | Tidak tersedia di lingkungan build ini |
| Kecocokan dengan FHIR (dokumen JSON bersarang) | Sangat cocok | Cocok (JSONB) |
| Relasi & laporan keuangan kompleks | Cukup (aggregation pipeline), perlu disiplin | Sangat kuat (SQL, foreign key) |
| Transaksi ACID multi-dokumen | Ya (replica set) | Ya (native) |
| Integritas referensial | Di aplikasi | Di database (foreign key) |
| Familiar bagi vendor SIMRS Indonesia | Lebih jarang | Lebih umum (MySQL/PostgreSQL) |

**Rekomendasi:** MongoDB dengan mitigasi wajib — JSON Schema validator, unique index, transaksi untuk alur uang & stok, repository layer terisolasi, job rekonsiliasi referensi. Jika tim/klinik mensyaratkan SQL (mis. untuk audit eksternal atau kompatibilitas vendor), keputusan harus diambil **sebelum Fase 1** karena memengaruhi lingkungan pengembangan.

| | |
|---|---|
| Risiko | Integritas referensial tidak otomatis; query laporan kompleks lebih sulit; SDM DBA MongoDB lebih sedikit |
| Biaya | Self-hosted: gratis (Community) + biaya server. Managed (mis. MongoDB Atlas): mulai ± USD 60–200/bulan untuk cluster kecil-menengah dengan backup; region Indonesia perlu dicek ketersediaannya |

### 2.4 Autentikasi — Emergent-managed auth (Clerk)

| | |
|---|---|
| Alasan | Tidak perlu menyimpan password sendiri, mendukung email+password, Google, kode email, 2FA email; dikelola Emergent |
| Kelebihan | Mengurangi risiko keamanan penyimpanan kredensial, cepat diimplementasi |
| Risiko | Ketergantungan pihak ketiga (data akun staf — bukan data pasien — di penyedia auth); metode lain (TOTP, SMS, SSO instansi) tidak dikelola Emergent |
| Mitigasi | Data pasien tidak pernah disimpan di penyedia auth; otorisasi & status user tetap di database internal |
| Biaya | Termasuk dalam layanan terkelola Emergent (cek paket akun) |

### 2.5 Object Storage

| | |
|---|---|
| Kegunaan | Scan KTP/kartu BPJS (dengan persetujuan), informed consent, berkas klaim, hasil penunjang |
| Risiko | Berkas sensitif; akses harus melalui backend (signed URL berumur pendek) |
| Biaya | Berdasarkan volume (umumnya rendah untuk klinik; ± puluhan GB/tahun) |

### 2.6 Integrasi eksternal

| Sistem | Teknologi | Biaya |
|---|---|---|
| BPJS VClaim, Antrean FKRTL, iCare | REST + header signature HMAC-SHA256, respons terenkripsi (detail di integration-specification.md) | Tanpa biaya API dari BPJS; memerlukan kerja sama/PKS & kredensial resmi |
| SATUSEHAT | REST FHIR R4 + OAuth2 client credentials | Tanpa biaya API; memerlukan registrasi faskes & kredensial |
| E-Klaim INA-CBG | Aplikasi/web service Kemenkes di jaringan faskes | Tanpa biaya lisensi; perlu instalasi & kredensial |

### 2.7 Testing & Quality

- pytest + httpx untuk unit/integration test backend; Playwright untuk E2E UI.
- Review kode oleh Claude; QA plan oleh ChatGPT; testing agent Emergent setiap modul.
- Data dummy generator (nama fiktif, NIK fiktif berformat valid namun tidak nyata).

---

## 3. Perkiraan Biaya Operasional (indikatif per bulan)

| Komponen | Skenario Kecil (1 klinik, < 20 user aktif) | Catatan |
|---|---|---|
| Hosting aplikasi (frontend + backend) | ± Rp 500 rb – 2 jt | Cloud Indonesia / VPS / platform |
| Database (replica set + backup) | ± Rp 1 – 3,5 jt | Self-managed lebih murah, managed lebih aman |
| Object storage + backup off-site | ± Rp 100 – 500 rb | Bergantung volume |
| Domain + sertifikat TLS | ± Rp 20 – 50 rb | Sertifikat dapat gratis (Let's Encrypt) |
| Email (OTP/notifikasi) | Gratis – Rp 300 rb | Bergantung volume |
| Monitoring & log | Gratis – Rp 500 rb | Tier gratis umumnya cukup di awal |
| Platform pengembangan (Emergent, ChatGPT, Claude) | Sesuai paket | Biaya pengembangan, bukan operasional |
| SDM: admin sistem / IT support | Signifikan | Sering menjadi biaya terbesar |

**Total infrastruktur indikatif:** ± Rp 2 – 7 juta/bulan untuk skala klinik utama, belum termasuk SDM dan biaya kepatuhan (penetration test, audit keamanan berkala ± per tahun).

---

## 4. Risiko Teknologi

| ID | Risiko | Mitigasi |
|---|---|---|
| TR-01 | Keputusan database berubah setelah pembangunan | Putuskan ADR-001 sebelum Fase 1 |
| TR-02 | Lock-in platform pengembangan/hosting | Kode standar open source, container-ready, dokumentasi di GitHub |
| TR-03 | Perubahan spesifikasi BPJS/SATUSEHAT | Adapter terisolasi, test kontrak, monitoring changelog resmi |
| TR-04 | Kerentanan dependency | Pemindaian dependency, update terjadwal |
| TR-05 | Keterbatasan SDM pemelihara | Dokumentasi, kode konsisten, stack populer |
| TR-06 | Lokasi hosting tidak sesuai regulasi | ADR-005 sebelum production |
