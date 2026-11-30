# Arsitektur Sistem — SIM Klinik Utama FKRTL

| Atribut | Nilai |
|---|---|
| Dokumen | docs/architecture.md |
| Versi | 0.1 (Draft untuk review arsitektur) |
| Tanggal | 2026-11-30 |
| Status | **PROPOSED — menunggu persetujuan** |
| Penyusun | Emergent (Application Builder) |
| Reviewer | ChatGPT (Architect/QA), Claude (Technical Review), Pemilik Proyek |
| Referensi | README.md, docs/blueprint.md, docs/database-design.md, docs/technology-stack.md, docs/integration-specification.md |

> Dokumen ini adalah proposal. Tidak ada keputusan arsitektur yang berlaku sebelum disetujui pemilik proyek (sesuai bagian "Project Governance" di README.md).
> Seluruh contoh data di dokumen ini fiktif. Dilarang menggunakan data pasien asli pada lingkungan pengembangan.

---

## 1. Ringkasan

SIM Klinik Utama FKRTL dibangun sebagai **modular monolith**: satu aplikasi backend yang dipecah menjadi modul-modul dengan batas yang jelas (patient, registration, clinical, pharmacy, billing, integration, dll). Pendekatan ini dipilih karena:

- Tim kecil dan pengembangan bertahap per modul (sesuai blueprint).
- Transaksi lintas modul (mis. resep → farmasi → billing) lebih mudah dijaga konsistensinya dalam satu aplikasi.
- Setiap modul dapat dipisah menjadi layanan tersendiri di masa depan tanpa menulis ulang, karena komunikasi antar-modul hanya melalui service interface.

```
                    ┌──────────────────────────────┐
  Pengguna klinik → │  Frontend Web (React SPA)    │
                    └──────────────┬───────────────┘
                                   │ HTTPS (JSON, /api/v1)
                    ┌──────────────▼───────────────┐
                    │   API Layer (FastAPI)        │
                    │   AuthN • AuthZ • Rate limit │
                    ├──────────────────────────────┤
                    │ CORE: identity, RBAC, audit, │
                    │ master data, sequence, config│
                    ├──────┬──────┬──────┬─────────┤
                    │Patient│Regis-│Clini-│Pharmacy │
                    │       │tration│cal  │Billing  │
                    ├──────┴──────┴──────┴─────────┤
                    │ INTEGRATION LAYER (adapters, │
                    │ outbox queue, integration log)│
                    └──────┬─────────────┬─────────┘
                           │             │
             ┌─────────────▼──┐   ┌──────▼──────────────┐
             │ Database        │   │ BPJS (VClaim,       │
             │ + File Storage  │   │ Antrean, iCare),    │
             │ + Backup        │   │ SATUSEHAT, E-Klaim  │
             └────────────────┘   └─────────────────────┘
```

---

## 2. Frontend Architecture

**Bentuk:** Single Page Application (SPA) berbasis React, diakses melalui browser di jaringan klinik.

**Struktur folder yang diusulkan:**

```
frontend/src/
├── app/                 # routing, layout utama, provider (auth, query, theme)
├── core/                # api client, auth guard, permission helper, i18n
├── components/ui/       # komponen dasar (shadcn/ui)
├── components/shared/   # komponen domain umum (PatientBanner, SearchBox, AuditInfo)
├── modules/
│   ├── patient/         # pages, components, hooks, api khusus modul pasien
│   ├── registration/
│   ├── clinical/
│   ├── pharmacy/
│   ├── billing/
│   └── admin/           # user, role, master data
└── styles/
```

**Prinsip:**

1. **Modul = folder.** Setiap modul punya halaman, komponen, hook, dan pemanggil API sendiri. Modul tidak saling mengimpor internal modul lain; berbagi hanya lewat `components/shared` dan `core`.
2. **Permission-aware UI.** Menu, tombol, dan field disembunyikan berdasarkan permission dari backend. Ini hanya kenyamanan UX — **otorisasi tetap ditegakkan di backend**.
3. **Patient context banner.** Setiap layar klinis menampilkan identitas pasien (No. RM, nama, tanggal lahir, jenis kelamin) untuk mencegah salah pasien.
4. **Data masking.** NIK dan nomor kartu BPJS ditampilkan tersamar (mis. `3201********0001`) kecuali pengguna memiliki permission `patient.identifier.reveal`; setiap "reveal" dicatat di audit log.
5. **Bahasa antarmuka:** Bahasa Indonesia (default). Struktur i18n disiapkan untuk penambahan bahasa lain.
6. **Tidak menyimpan data pasien di browser** (localStorage/sessionStorage) selain token sesi yang dikelola penyedia autentikasi. Cache data hanya di memori.
7. **Cetak dokumen** (kartu pasien, label, resume) dirender dari template, bukan dari screenshot layar.
8. **Desktop-first** (meja pendaftaran, ruang dokter), tetap responsif untuk tablet.

---

## 3. Backend Architecture

**Bentuk:** FastAPI (Python), API REST JSON dengan prefix versi `/api/v1`.

**Struktur folder yang diusulkan:**

```
backend/
├── main.py                    # app factory, router registration, middleware
├── core/
│   ├── config.py              # konfigurasi dari environment variable
│   ├── db.py                  # koneksi database, index bootstrap
│   ├── security.py            # verifikasi sesi, current_user
│   ├── rbac.py                # permission checker (dependency)
│   ├── audit.py               # writer audit log
│   ├── sequence.py            # generator nomor (No. RM, No. Registrasi, No. Invoice)
│   ├── encryption.py          # enkripsi field sensitif
│   └── errors.py              # format error standar
├── modules/
│   ├── patient/
│   │   ├── router.py          # endpoint HTTP
│   │   ├── service.py         # business logic
│   │   ├── repository.py      # akses database
│   │   ├── schemas.py         # Pydantic request/response
│   │   └── events.py          # event domain (PatientCreated, PatientMerged)
│   ├── registration/ clinical/ pharmacy/ billing/ master/ admin/
│   └── integration/
│       ├── bpjs_vclaim/  bpjs_antrean/  bpjs_icare/  satusehat/  eklaim/
│       └── outbox_worker.py   # pemroses antrean pengiriman ke sistem eksternal
└── tests/
```

**Lapisan per modul:** `router → service → repository`.

- **Router**: validasi input (Pydantic), cek permission, panggil service.
- **Service**: aturan bisnis, transaksi, pemanggilan modul lain lewat service interface, penulisan audit.
- **Repository**: satu-satunya lapisan yang menyentuh database untuk collection milik modul tersebut.

**Aturan antar-modul:**

- Modul **tidak boleh** membaca/menulis collection milik modul lain secara langsung. Contoh: modul billing meminta data tindakan melalui `clinical.service`, bukan query ke collection `procedures`.
- Kejadian penting dipublikasikan sebagai **domain event** internal (mis. `EncounterFinished`) yang dapat memicu modul lain (billing membuat draft invoice, integration mengantrekan pengiriman ke SATUSEHAT).

**Standar API:**

| Aspek | Standar |
|---|---|
| Versi | `/api/v1/...` |
| Penamaan | kebab-case resource jamak: `/api/v1/patients`, `/api/v1/patients/{id}/identifiers` |
| Paginasi | `?page=&page_size=` (maks 100), respons berisi `items`, `total` |
| Error | `{ "error": { "code": "PATIENT_DUPLICATE", "message": "...", "details": {...} } }` |
| Waktu | ISO 8601 UTC di API & DB; ditampilkan dalam WIB/WITA/WIT sesuai konfigurasi klinik |
| Idempotensi | Endpoint pembuatan transaksi penting (registrasi, pembayaran) menerima header `Idempotency-Key` |
| Konkurensi | Field `version` pada dokumen penting untuk optimistic locking (mencegah update saling menimpa) |
| Dokumentasi | OpenAPI otomatis dari FastAPI |

---

## 4. Database Architecture

Detail lengkap ada di `docs/database-design.md`. Ringkasan:

- **Database utama (usulan, menunggu persetujuan): MongoDB**, karena merupakan database yang didukung lingkungan pembangunan Emergent. Alternatif PostgreSQL dibahas di `docs/technology-stack.md` dan harus diputuskan **sebelum** modul pertama dibangun.
- **Kepemilikan data per modul:** setiap collection dimiliki satu modul.
- **Model data mengikuti konsep HL7 FHIR R4** (Patient, Practitioner, Organization, Encounter, Condition, Procedure, MedicationRequest, dll) agar pemetaan ke SATUSEHAT mudah.
- **Integritas:** JSON schema validation di level database + Pydantic di aplikasi, unique index (No. RM, NIK aktif, No. kartu BPJS aktif), transaksi multi-dokumen untuk alur keuangan & stok.
- **Tidak ada hard delete** untuk data klinis/keuangan; gunakan status (`inactive`, `cancelled`, `entered-in-error`, `merged`).
- **Field sensitif** (NIK, No. BPJS, No. HP) dienkripsi di level aplikasi + disimpan hash-nya untuk pencarian eksak.

---

## 5. Authentication and Authorization

### 5.1 Autentikasi (siapa Anda)

| Aspek | Usulan |
|---|---|
| Penyedia | Emergent-managed authentication (berbasis Clerk) — email + password, opsional Google |
| 2FA | Kode OTP via email setelah login (wajib untuk role Super Admin, Rekam Medis, Keuangan; disarankan untuk semua) |
| Registrasi akun | **Tidak ada sign-up terbuka.** Akun dibuat/diundang oleh Super Admin dan harus terdaftar di tabel `users` internal dengan status `active` |
| Sesi | Token sesi berumur pendek; idle timeout 15–30 menit di workstation bersama |
| Proteksi | Pembatasan percobaan login, notifikasi login dari perangkat baru |
| Offboarding | Menonaktifkan user di sistem internal langsung mencabut akses, walaupun akun di penyedia auth masih ada |

Catatan: penyedia autentikasi lain (mis. SSO instansi, login dengan username/NIP, TOTP authenticator) tidak dikelola Emergent dan memerlukan setup manual bila diinginkan.

### 5.2 Otorisasi (apa yang boleh Anda lakukan)

- Setiap request backend: `verify_session → load internal user → check active → check permission → (opsional) check scope data`.
- Permission diperiksa melalui dependency FastAPI, contoh: `Depends(require("patient.update"))`.
- **Default deny**: endpoint tanpa deklarasi permission ditolak oleh linter/test.

---

## 6. Role-Based Access Control (RBAC)

**Model:** `User —< UserRole >— Role —< RolePermission >— Permission`, dengan scope opsional (mis. poli tertentu).

**Format permission:** `<modul>.<resource>.<aksi>`, contoh: `patient.record.read`, `patient.record.create`, `patient.merge.execute`, `patient.identifier.reveal`, `clinical.note.sign`, `billing.payment.void`.

**Role awal (draft):**

| Role | Ringkasan hak akses |
|---|---|
| Super Admin | Kelola user, role, konfigurasi, master data. **Tidak otomatis** melihat data klinis (prinsip least privilege; akses darurat lewat break-glass) |
| Petugas Pendaftaran | Cari/daftar/ubah data demografi pasien, buat kunjungan & antrean, cek kepesertaan BPJS |
| Petugas Rekam Medis (PMIK) | Semua hak pendaftaran + merge pasien, koreksi identitas, koding ICD, laporan RM |
| Dokter | Lihat rekam medis pasien yang berkunjung, asesmen, diagnosis, tindakan, resep, rujukan, tanda tangan catatan |
| Perawat | Triase, tanda vital, asesmen keperawatan, catatan keperawatan |
| Bidan | Seperti perawat + modul KIA/ANC |
| Apoteker / TTK | Telaah resep, dispensing, stok obat |
| Kasir | Invoice, pembayaran, cetak kuitansi. **Tidak** melihat catatan klinis |
| Petugas Klaim/Casemix | Data klaim, SEP, koding untuk klaim, status klaim |
| Manajemen | Dashboard & laporan agregat (tanpa identitas pasien kecuali diizinkan) |
| Auditor | Read-only audit log |

**Aturan khusus:**

- **Segregation of duties:** pembuat dan penyetuju void pembayaran harus berbeda orang.
- **Break-glass access:** akses darurat ke rekam medis di luar hak normal wajib mengisi alasan, dicatat khusus, dan dilaporkan ke penanggung jawab RM.
- **Perubahan role** hanya oleh Super Admin dan selalu tercatat di audit log.
- Detail implementasi akan mengikuti skill/pola `backend-authorization` saat Phase 0.

---

## 7. Audit Logging

**Tujuan:** memenuhi prinsip audit trail (README §4, blueprint) serta kebutuhan rekam medis elektronik (siapa, kapan, apa, dari mana).

**Yang dicatat:**

| Kategori | Contoh |
|---|---|
| Akses data | Membuka profil pasien, membuka rekam medis, reveal NIK, export/print |
| Perubahan data | Create/update/status change dengan nilai sebelum & sesudah (diff) |
| Keamanan | Login sukses/gagal, logout, 2FA, perubahan role, break-glass |
| Integrasi | Request/response ke BPJS/SATUSEHAT (payload disamarkan), status, durasi |
| Keuangan | Pembayaran, void, refund, penyesuaian tarif |

**Struktur entri audit (konsep):**

```json
{
  "id": "…",
  "timestamp": "2026-11-30T03:15:22Z",
  "actor": { "user_id": "…", "role": "registration", "ip": "10.0.0.12", "user_agent": "…" },
  "action": "patient.update",
  "resource": { "type": "Patient", "id": "…", "mrn": "000123" },
  "changes": { "phone": { "from": "***", "to": "***" }, "address.city": { "from": "…", "to": "…" } },
  "reason": null,
  "request_id": "…",
  "prev_hash": "…",
  "hash": "…"
}
```

**Prinsip:**

- **Append-only:** user aplikasi tidak punya hak update/delete pada collection audit.
- **Hash chain** (`prev_hash` → `hash`) untuk mendeteksi manipulasi.
- **Data sensitif tidak ditulis dalam bentuk asli** di audit (disamarkan/hash).
- **Retensi** mengikuti kebijakan rekam medis klinik (lihat §10) — dikonfirmasi oleh pemilik proyek.
- Laporan audit tersedia untuk role Auditor & Rekam Medis.

---

## 8. Modular Architecture

| Kode | Modul | Fase | Ketergantungan utama |
|---|---|---|---|
| CORE | Foundation (auth, RBAC, audit, master data, sequence) | 0 | — |
| PAT | Patient Management | 1 | CORE |
| REG | Registration & Queue (pendaftaran, appointment, antrean) | 2 | PAT |
| CLN | Clinical / Outpatient EMR | 3 | REG |
| SPC | Specialist (Obgyn, Anak, dll) | 4 | CLN |
| PHA | Pharmacy | 5 | CLN |
| BIL | Billing & Payment | 6 | REG, CLN, PHA |
| BPJS | VClaim, Antrean FKRTL, iCare, Klaim | 7 | REG, CLN, BIL |
| SS | SATUSEHAT | 8 | PAT, CLN, PHA |
| DSB | Management Dashboard | 9 | semua (read-only) |
| INP | Inpatient (future) | 10 | REG, CLN, PHA, BIL |

**Setiap modul wajib memiliki 8 spesifikasi** sebelum dibangun (blueprint): business requirements, workflow, UI, database, API, security, testing, acceptance criteria. Disarankan disimpan di `docs/modules/<kode>-<nama>/`.

**Kontrak antar-modul:** setiap modul mengekspos `service` publik (fungsi Python bertipe) dan daftar domain event. Perubahan kontrak publik = perubahan arsitektur → perlu review.

---

## 9. Deployment Architecture

| Lingkungan | Tujuan | Data | Status |
|---|---|---|---|
| Development / Preview (Emergent) | Pembangunan & demo modul | **Data dummy saja** | Aktif |
| Staging / UAT | Uji penerimaan oleh klinik, uji integrasi sandbox BPJS & SATUSEHAT | Data dummy / anonim | Direncanakan |
| Production | Operasional klinik | Data pasien asli | **Belum — perlu persetujuan tertulis & review keamanan** |

**Usulan topologi production (konseptual, keputusan terbuka):**

```
[Workstation klinik] ──HTTPS/TLS 1.2+──> [Reverse proxy / WAF]
                                              │
                                   [App container: frontend + backend]
                                              │ (jaringan privat)
                         [Database cluster (replica set)]   [Object storage]
                                              │
                                   [Backup terenkripsi off-site]
```

**Keputusan yang harus dibuat sebelum production:**

1. **Lokasi hosting.** Data kesehatan adalah data pribadi spesifik (UU 27/2022). Disarankan hosting di pusat data/cloud region Indonesia dan dikonfirmasi dengan regulasi terkait penyelenggaraan sistem elektronik serta kebijakan Kemenkes. Lingkungan preview Emergent **bukan** target production untuk data pasien asli sampai hal ini diputuskan.
2. **Konektivitas ke BPJS & SATUSEHAT:** IP publik statis bila diminta penyedia, pengelolaan kredensial per lingkungan.
3. **Operasional:** monitoring, alerting, log terpusat, prosedur rilis (deploy hanya setelah approval manusia — README §4).

**Alur rilis:** branch fitur → pull request → review Claude → test → approval pemilik → merge `main` → deploy staging → UAT → approval → production.

---

## 10. Backup and Recovery Strategy

| Aspek | Usulan awal (dikonfirmasi klinik) |
|---|---|
| RPO (maks data hilang) | ≤ 15 menit (backup kontinu / oplog) |
| RTO (maks waktu pulih) | ≤ 4 jam |
| Backup penuh | Harian, disimpan 30 hari |
| Backup bulanan | Disimpan ≥ 12 bulan |
| Arsip jangka panjang | Mengikuti kewajiban retensi rekam medis (Permenkes 24/2022 — dikonfirmasi oleh unit rekam medis) |
| Enkripsi | Backup terenkripsi (AES-256), kunci disimpan terpisah dari backup |
| Lokasi | Minimal 2 lokasi (aturan 3-2-1: 3 salinan, 2 media, 1 off-site) |
| Uji restore | Minimal per kuartal, hasil didokumentasikan |
| File/dokumen | Object storage dengan versioning |

**Business continuity (downtime procedure):**

- Formulir manual cadangan untuk pendaftaran & resep bila sistem tidak tersedia.
- Integrasi eksternal (BPJS/SATUSEHAT) bersifat asinkron sehingga gangguan pihak luar tidak menghentikan pelayanan; data diantre dan dikirim ulang otomatis.
- Prosedur input-ulang (back-entry) setelah sistem pulih, ditandai di audit.

---

## 11. Security Architecture

**Pendekatan:** defense in depth + secure by design (README §4, §8).

| Lapisan | Kontrol |
|---|---|
| Jaringan | HTTPS/TLS 1.2+, HSTS, WAF/rate limit, database tidak terekspos publik |
| Identitas | Login terkelola, 2FA email, tanpa sign-up publik, session timeout |
| Otorisasi | RBAC default-deny di backend, scope data, break-glass tercatat |
| Data at rest | Enkripsi disk/database + enkripsi level field untuk NIK, No. BPJS, No. HP, alamat detail |
| Data in transit | TLS untuk semua koneksi, termasuk ke BPJS/SATUSEHAT |
| Aplikasi | Validasi input (Pydantic), output encoding, proteksi injection (query terparameter, tanpa operator `$where`), CORS ketat, security headers (CSP, X-Frame-Options) |
| Rahasia | Semua kredensial di environment/secret store; **tidak pernah di-commit** ke GitHub; rotasi berkala |
| Audit | Audit log append-only + hash chain |
| Dependency | Pemindaian kerentanan dependency, pin versi |
| Pengembangan | Hanya data dummy; data uji diberi prefix `TEST_`; tidak mengirim data pasien asli ke alat AI (README §8) |
| Review | Security review oleh Claude per modul + review sebelum production |

**Klasifikasi data:**

| Kelas | Contoh | Perlakuan |
|---|---|---|
| Sangat rahasia | Diagnosis, catatan klinis, hasil lab, status HIV/jiwa | RBAC ketat, akses tercatat, tidak muncul di dashboard identitas |
| Rahasia (identitas) | NIK, No. BPJS, No. HP, alamat | Enkripsi field, masking di UI |
| Internal | Tarif, stok, jadwal dokter | RBAC standar |
| Publik | Nama klinik, daftar poli | — |

**Referensi regulasi (perlu verifikasi oleh pihak legal/compliance klinik):**

- UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.
- UU No. 17 Tahun 2023 tentang Kesehatan (kerahasiaan kesehatan pasien).
- Permenkes No. 24 Tahun 2022 tentang Rekam Medis (rekam medis elektronik, kewajiban terhubung dengan SATUSEHAT).
- Ketentuan BPJS Kesehatan terkait bridging & keamanan kredensial.

---

## 12. Risiko

### 12.1 Risiko arsitektur

| ID | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| AR-01 | MongoDB kurang ideal untuk relasi kompleks & laporan keuangan | Sedang | Schema validation, transaksi, index; layer repository memudahkan migrasi; reporting store terpisah bila perlu |
| AR-02 | Modular monolith menjadi "big ball of mud" | Tinggi | Aturan kepemilikan collection, review kontrak antar-modul, test arsitektur |
| AR-03 | Ketergantungan pada platform pengembangan (Emergent) untuk hosting | Sedang | Kode standar (React/FastAPI), container-ready, dapat dipindah ke hosting lain |
| AR-04 | Kebutuhan reporting berat memperlambat database operasional | Sedang | Read replica / agregasi terjadwal di fase dashboard |
| AR-05 | Spesifikasi modul belum lengkap saat pembangunan | Tinggi | Gate: 8 spesifikasi wajib sebelum build (blueprint) |

### 12.2 Risiko keamanan

| ID | Risiko | Mitigasi |
|---|---|---|
| SR-01 | Kebocoran data pasien (eksternal/internal) | Enkripsi, RBAC, audit akses, masking, least privilege |
| SR-02 | Akun bersama di workstation klinik | Kebijakan satu akun per orang, auto-lock, 2FA |
| SR-03 | Kredensial BPJS/SATUSEHAT bocor (mis. ter-commit) | Secret store, secret scanning di GitHub, rotasi |
| SR-04 | Data asli masuk lingkungan dev/AI | Kebijakan tertulis, data dummy generator, review |
| SR-05 | Hosting di luar ketentuan lokasi data | Keputusan hosting sebelum production |
| SR-06 | Ransomware / kehilangan data | Backup off-site terenkripsi, uji restore |

### 12.3 Risiko integrasi

Lihat `docs/integration-specification.md` §8.

### 12.4 Potensi perubahan besar di masa depan

| Perubahan | Kesiapan arsitektur |
|---|---|
| Perubahan spesifikasi API BPJS / SATUSEHAT | Adapter terisolasi per integrasi, versi adapter |
| Penambahan rawat inap | Model Encounter sudah mendukung `class = inpatient`, Location/Bed disiapkan di desain |
| Multi-cabang klinik | Field `organization_id` pada semua data transaksi sejak awal |
| Migrasi ke PostgreSQL | Repository layer + model FHIR-like memudahkan migrasi |
| Pemecahan ke microservices | Batas modul + domain event |
| Aplikasi mobile pasien | API terversi, auth terpisah untuk pasien (belum dalam scope) |

---

## 13. Keputusan yang Menunggu Persetujuan (ADR Backlog)

| No | Keputusan | Opsi | Rekomendasi |
|---|---|---|---|
| ADR-001 | Database utama | MongoDB / PostgreSQL | MongoDB (didukung platform) dengan mitigasi AR-01 |
| ADR-002 | Format Nomor Rekam Medis | 6 digit berurutan / 8 digit / prefix tahun | 6–8 digit berurutan, tidak dipakai ulang |
| ADR-003 | Penyedia autentikasi | Emergent-managed / custom | Emergent-managed + 2FA email |
| ADR-004 | Bahasa UI | ID / ID+EN | ID default, siap i18n |
| ADR-005 | Lokasi hosting production | Ditentukan kemudian | Pusat data Indonesia |
| ADR-006 | Email Super Admin awal | Ditentukan pemilik | — |
