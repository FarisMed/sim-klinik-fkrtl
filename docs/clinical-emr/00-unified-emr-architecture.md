# Unified EMR Architecture — SIM Klinik Utama FKRTL

| Atribut | Nilai |
|---|---|
| Dokumen | docs/clinical-emr/00-unified-emr-architecture.md |
| Versi | 1.0 |
| Tanggal | 2026-12-12 |
| Branch | feature/clinical-emr-soap |
| Status | Konsep arsitektur disetujui pemilik; desain fisik dan implementasi menunggu EMR-01 |
| Lingkup | Rawat jalan umum, Obgyn, Anak; extensible untuk spesialis lain |

## 1. Keputusan arsitektur

**One Patient — One Longitudinal Medical Record — Multiple Specialty Workspaces.**

Gunakan modular monolith yang sudah ada (NestJS, Next.js, PostgreSQL, Prisma), dengan shared relational clinical core dan specialty extensions. Jangan membangun database atau identitas pasien terpisah per poli. Satu pasien memiliki satu identitas internal dan satu riwayat longitudinal; setiap kunjungan dan penulis catatan tetap dapat dibedakan. Ibu dan anak merupakan dua pasien berbeda. Keputusan konsep disetujui pemilik pada 12 Desember 2026; nama tabel baru, kardinalitas fisik, aturan klinis, dan perubahan API belum disetujui secara detail.

## 2. Baseline repository

Pembacaan README.md dan apps/api/prisma/schema.prisma pada branch tujuan mengonfirmasi:
- PatPatient sebagai master pasien; PatPatientRelatedPerson memiliki patientId dan optional relatedPatientId, serta jenis hubungan dan penanda wali.
- ClnEncounter memiliki registrationId unik, practitionerId, status, subjective/objective/assessment/plan, clinicalInstruction, followUpPlan, signedAt, signedBy, dan metadata perubahan.
- ClnObstetricAssessment sudah tersedia dengan encounterId sebagai PK/FK, HPHT, gravida/para/abortus, usia gestasi, TFU, DJJ dan temuan USG teks.
- ClnVitalSign menyimpan pengukuran berulang per Encounter, termasuk tekanan darah, nadi, respirasi, suhu, SpO2, BB, TB, skala nyeri, waktu dan pencatat.
- ClnDiagnosis, ClnProcedure, ClnAddendum, PhaPrescription, IntOutboxEvent, IntSsMapping dan CoreAuditLog tersedia sebagai model.
- Model khusus episode kehamilan, pertumbuhan anak dan catatan klinis mandiri belum terlihat pada daftar model Prisma yang dibaca.

Ini observasi skema statis, bukan bukti perilaku runtime, keamanan, integritas migrasi, atau kelengkapan fitur. README mendukung Obgyn dan Anak sejak awal; ekspansi rawat inap merupakan fase lanjutan. EMR-01 wajib memeriksa implementasi controller/service/DTO/frontend, migration, database runtime lokal, serta branch feat/obgyn-clinic-workflow sebelum perubahan.

## 3. Arsitektur logis

```mermaid
flowchart TD
    P[Master Patient Index] --> C[Shared Clinical Core]
    C --> G[General Workspace]
    C --> O[Obgyn Workspace]
    C --> A[Pediatric Workspace]
    G --> S[Shared Clinical Services]
    O --> S
    A --> S
    S --> I[BPJS and SATUSEHAT Adapters]
    S --> F[Pharmacy and Billing]
```

Shared Core adalah pemilik data identitas, encounter, SOAP, diagnosis, tindakan, obat, alergi, TTV, penunjang, dokumen, audit dan akses. Specialty extensions menyimpan informasi yang tidak dapat direpresentasikan secara memadai oleh core. Registry menentukan komponen berdasarkan poli, jenis kunjungan, konteks pasien dan izin pengguna. Registry bukan mekanisme otorisasi.

## 4. Pemetaan model dan sumber kebenaran

| Domain | Baseline Prisma | Target konseptual / keputusan |
|---|---|---|
| Identitas | PatPatient | Gunakan kembali; tidak ada patient master spesialis |
| Hubungan keluarga | PatPatientRelatedPerson | Gunakan kembali jika mendukung jenis hubungan, verifikasi dan provenance yang dibutuhkan |
| Encounter | ClnEncounter | Pertahankan relasi registrasi; audit kepemilikan dan status |
| SOAP | Field pada ClnEncounter | Pertahankan baseline; evaluasi kebutuhan ClinicalNote/versioning hanya setelah audit |
| Pengukuran | ClnVitalSign | Reuse; evaluasi Observation terstruktur jika diperlukan; jangan buat dua sumber kebenaran |
| Diagnosis/tindakan | ClnDiagnosis, ClnProcedure | Shared across specialties |
| Resep | PhaPrescription, PhaPrescriptionItem | Shared prescribing and dispensing |
| Asesmen Obgyn | ClnObstetricAssessment | Perluas atau hubungkan model yang ada, jangan duplikasi |
| Addendum | ClnAddendum | Pertahankan; evaluasi provenance, autentikasi dan immutable history |
| Alergi/riwayat/penunjang/imunisasi | Audit diperlukan | Satu sumber data terstruktur per domain |
| Audit dan integrasi | CoreAuditLog, IntOutboxEvent, IntSsMapping | Reuse; audit coverage, idempotensi dan akses |

Data umum: identitas, alergi, daftar masalah, obat, TTV, diagnosis, tindakan, hasil penunjang. Data spesialistik: episode kehamilan, ANC/PNC, USG, riwayat obstetri, pertumbuhan, perkembangan dan neonatal. Data longitudinal diakses lintas poli sesuai tujuan pelayanan dan hak akses; perubahan pada catatan kunjungan lain tidak diperbolehkan tanpa mekanisme koreksi yang sah.

## 5. Relasi dan siklus hidup

```mermaid
erDiagram
    PATIENT ||--o{ ENCOUNTER : receives
    ENCOUNTER ||--o{ OBSERVATION : records
    ENCOUNTER ||--o{ DIAGNOSIS : contains
    ENCOUNTER ||--o{ PRESCRIPTION : orders
    ENCOUNTER ||--o| OBGYN_ASSESSMENT : extends
    ENCOUNTER ||--o| PEDIATRIC_ASSESSMENT : extends
    PATIENT ||--o{ PREGNANCY_EPISODE : has
    PREGNANCY_EPISODE o|--o{ ENCOUNTER : contextualizes
    PREGNANCY_EPISODE ||--o{ FETUS : contains
    ENCOUNTER ||--o{ ULTRASOUND_REPORT : documents
    ULTRASOUND_REPORT ||--o{ FETAL_BIOMETRY : measures
    FETUS ||--o{ FETAL_BIOMETRY : referenced
    PATIENT ||--o| BIRTH_HISTORY : has
```

Diagram merupakan target konseptual, bukan DDL. Pada baseline, patient–encounter terhubung melalui registrasi; tidak perlu menambah FK langsung jika relasi tersebut memadai. Episode kehamilan menghubungkan banyak encounter ANC; encounter umum atau ginekologi tidak wajib memiliki episode. Episode dan encounter harus milik pasien yang sama. Pengukuran menyimpan nilai, unit, waktu, penulis dan metode bila relevan. Hasil interpretasi tidak menduplikasi nilai sumber; simpan referensi, versi metode dan waktu kalkulasi. Kardinalitas catatan/asesmen, perubahan status, constraints dan strategi backfill ditetapkan setelah rekonsiliasi.

## 6. Specialty extensions

### 6.1 Umum
SOAP standar, pemeriksaan fisik, masalah akut/kronis, diagnosis, tindakan, e-resep dan tindak lanjut. Patient banner menunjukkan alergi, informasi kehamilan aktif bila relevan, obat dan alert yang sah.

### 6.2 Obgyn
Mode ANC, ginekologi, USG, PNC, fertilitas, KB. Kandidat model: PregnancyEpisode, PregnancyDating, ObstetricHistory, PregnancyRiskFactor, AntenatalAssessment, Fetus, UltrasoundReport, FetalBiometry, GynecologyAssessment, PostnatalAssessment, DeliveryRecord. Gunakan ClnObstetricAssessment sebagai baseline. Dating menyimpan metode, tanggal acuan, perubahan yang disahkan dokter; janin multipel memiliki identitas lokal terpisah. USG menyimpan BPD/HC/AC/FL/EFW, plasenta, cairan ketuban dan kesan sesuai jenis pemeriksaan. Laporan dan lampiran terhubung ke encounter, episode dan janin bila relevan. Grafik longitudinal mencakup TD, BB ibu, TFU, EFW dan laboratorium. Formula dan kurva klinis wajib disetujui dokter dan diuji dengan data sintetis sebelum penggunaan.

### 6.3 Anak
Mode sakit umum, neonatus, tumbuh kembang, nutrisi, imunisasi. Kandidat model: PediatricAssessment, BirthHistory, GrowthAssessment, DevelopmentScreening, NutritionAssessment, FeedingHistory, NeonatalAssessment. Reuse pengukuran BB/TB; tambah panjang badan, lingkar kepala dan metode pengukuran sesuai kebutuhan. Simpan hasil interpretasi Z-score, referensi standar dan versi algoritma, usia saat pengukuran, jenis kelamin yang relevan bagi kurva, dan usia koreksi jika diindikasikan. Imunisasi merupakan shared domain. Hubungan pengasuh/wali menggunakan master relasi pasien jika memadai. Skrining tidak menggantikan penilaian dokter.

## 7. Integrasi ibu-anak

Bayi memperoleh nomor RM dan identitas sendiri. Tautan ibu-anak dibentuk melalui hubungan pasien yang diverifikasi; jangan menyamakan janin dengan pasien anak sebelum proses registrasi yang sesuai. Saat persalinan tersedia, data lahir per bayi dapat ditautkan ke DeliveryRecord dan Fetus terkait. Transfer minimum: gestasi lahir, BB/PB/LK lahir, metode persalinan, APGAR, resusitasi, komplikasi dan faktor maternal yang relevan. Data diteruskan hanya dengan izin dan kebutuhan klinis, disertai sumber, waktu, penulis dan mekanisme rekonsiliasi koreksi. Tidak menyalin SOAP ibu atau membuka seluruh riwayat maternal. Dukung kelahiran multipel, kelahiran di luar klinik dan hubungan yang belum terverifikasi. Pencatatan manual data historis menandai sumber dan tingkat verifikasi. Persalinan/rawat inap adalah fase lanjutan; riwayat lahir manual dapat tersedia lebih awal.

## 8. Dashboard dan alur operasional

Layout desktop:
- Patient banner tetap: identitas, RM, penjamin, alergi dan status encounter.
- Patient summary: timeline lintas poli, masalah aktif, obat, hasil penunjang, dokumen.
- Area utama: SOAP editor dan tab spesialis sesuai konteks.
- Panel kontekstual: validasi, clinical rules, copilot opsional.
- Footer: simpan draft, preview, finalisasi dan status penyimpanan.

Umum: SOAP, pemeriksaan fisik, diagnosis, tindakan. Obgyn: ringkasan obstetri, episode aktif, ANC, USG, tren ibu/janin, ginekologi. Anak: antropometri, kurva pertumbuhan, perkembangan, nutrisi, neonatal dan imunisasi. Dashboard tidak memilih pasien lain hanya karena mode poli berubah.

Alur: registrasi/antrian → asesmen perawat/bidan → dokter → penunjang bila perlu → validasi dan finalisasi → alur kasir/farmasi menurut penjamin. Untuk alur operasional yang telah disepakati: umum ke kasir kemudian farmasi; BPJS ke farmasi tanpa kasir untuk layanan yang dijamin, dengan aturan pengecualian yang perlu divalidasi. Jangan mengganti workflow operasional tanpa persetujuan.

## 9. API, transaksi dan keamanan

Pertahankan endpoint yang ada; kandidat kontrak logis: patient timeline read, encounter draft update, specialty assessment read/write, pregnancy episode read/write, growth assessment read/write, finalization, addendum. Nama route aktual menunggu audit. Semua operasi menerima konteks encounter dan pasien tervalidasi server. Terapkan scoped permission (role, unit, assignment, practitioner, encounter status), bukan hanya frontend. Perawat/bidan dapat mencatat observasi sesuai hak; tidak otomatis mengambil ownership dokter. Admin tidak menjadi DPJP hanya karena menyimpan. Dokter berwenang menandatangani; catatan final immutable, perubahan melalui addendum dengan alasan dan jejak audit. Pengukuran tambahan setelah finalisasi harus mengikuti kebijakan koreksi yang disetujui.

Validasi finalisasi core dan extension atomik, termasuk optimistic concurrency/version check, validasi status, penulis dan unit, serta outbox bila dibutuhkan. Hindari lost update akibat autosave. API harus menolak cross-patient linkage, akses tanpa kewenangan, edit final, dan IDOR. Data sensitif ibu-anak dibatasi. Audit akses dan perubahan penting; minimalkan PHI pada log dan telemetry. File USG/dokumen menggunakan penyimpanan objek berizin dan metadata relasional; tidak ada URL publik. JSONB hanya untuk field fleksibel berversi dan tervalidasi, bukan pengganti relasi klinis kritis.

## 10. Integrasi eksternal dan AI

BPJS: gunakan adapter VClaim/antrean dan workflow klaim yang ada; diagnosis dan tindakan bersumber dari core, tidak diketik ulang. SATUSEHAT: kandidat FHIR R4 Patient, Encounter, Observation, Condition, Procedure, AllergyIntolerance, MedicationRequest, Immunization, DiagnosticReport, EpisodeOfCare dan CarePlan sesuai use case yang berlaku. Episode ANC dan payload maternal/anak dipetakan terpisah. Mapping kode, cardinality, mandatory field dan profil nasional wajib diverifikasi terhadap playbook resmi saat EMR-12; tabel ini bukan jaminan kesesuaian. Outbox, retry, idempotency dan status rekonsiliasi mencegah gangguan eksternal menghentikan pelayanan lokal.

Clinical rules engine deterministik untuk dating, kalkulasi pertumbuhan, biometri, alergi dan validasi kelengkapan setelah standar klinis disahkan. Copilot generatif hanya memberi saran/draf dengan provenance, human review dan pembatasan akses; tidak mendiagnosis, meresepkan atau menandatangani secara mandiri. Tidak mengirim PHI ke layanan AI eksternal tanpa keputusan tata kelola dan kontrol yang disetujui.

## 11. Roadmap implementasi

| Kode | Deliverable |
|---|---|
| EMR-01 | Audit schema, migration/runtime, API, frontend, branch Obgyn dan integrasi; matriks reuse/gap |
| EMR-02 | Unified data model, relasi, constraint, strategi migrasi/backfill |
| EMR-03 | Shared workspace dan patient timeline |
| EMR-04 | Shared SOAP engine, draft/versioning |
| EMR-05 | Specialty registry, schema validation |
| EMR-06 | General workspace |
| EMR-07 | Obgyn workspace, episode, ANC, USG, ginekologi |
| EMR-08 | Pediatric workspace, growth/development, neonatal |
| EMR-09 | Lintas poli dan relasi ibu-anak |
| EMR-10 | Diagnosis, tindakan, resep dan penunjang |
| EMR-11 | Finalisasi, locking, addendum, RBAC |
| EMR-12 | BPJS/SATUSEHAT mapping dan adapter |
| EMR-13 | Rules engine dan AI copilot |
| EMR-14 | UAT, audit keamanan, integritas dan finalisasi |

Keamanan, transaksi dan integritas adalah prasyarat lintas fase, bukan ditunda seluruhnya sampai EMR-11. EMR-14 untuk pengujian menyeluruh; pemeriksaan dasar dan uji kritis diperlukan sebelum setiap perubahan berisiko. Tidak ada migration atau coding sebelum baseline direkonsiliasi dan desain terkait disetujui. Tidak merge/deploy tanpa persetujuan. Data pengembangan sintetis saja.

## 12. Acceptance criteria minimum

- Satu pasien berkunjung ke umum dan Obgyn tanpa nomor RM baru; riwayat dan alergi konsisten.
- Pasien anak memakai core SOAP yang sama; field pediatrik tidak diwajibkan pada encounter dewasa.
- Episode kehamilan mencakup beberapa encounter; ginekologi nonhamil dapat berjalan tanpa episode.
- Dua janin mempunyai biometri yang tidak tertukar; setiap bayi memiliki RM terpisah.
- Pengukuran antropometri tidak diduplikasi dan grafik dapat ditelusuri ke sumber.
- Link ibu-anak tidak memberikan akses otomatis ke SOAP maternal; uji akses negatif lintas pasien/unit.
- Pencatatan TTV oleh perawat/admin tidak mengubah practitionerId; dokter yang berwenang dapat finalisasi.
- Draft konkuren tidak menimpa perubahan tanpa deteksi; finalisasi gagal secara atomik bila validasi gagal.
- Catatan final tidak dapat diubah langsung; addendum mempertahankan rekaman asli.
- Gangguan adapter eksternal tidak menghilangkan catatan lokal; retry idempoten.
- Workflow kasir/farmasi dan resep yang sudah ada tetap berfungsi.
- Uji sintetis mencakup akses positif/negatif, constraint, migrasi dan rollback, UI lintas poli, klinis dan integrasi.

## 13. Keputusan terbuka dan gate

1. Apakah SOAP tetap di ClnEncounter atau memerlukan model ClinicalNote mandiri/multi-penulis? Putuskan setelah audit kebutuhan dan risiko migrasi.
2. Apakah ClnVitalSign diperluas atau dibuat representasi Observation? Tetapkan satu sumber kebenaran dan strategi kompatibilitas.
3. Tetapkan standar klinis, formula dating/EFW, kurva pertumbuhan, unit dan versi referensi bersama dokter penanggung jawab.
4. Tetapkan permission akses lintas poli dan ibu-anak, mekanisme koreksi, serta aturan finalisasi dan kelengkapan per jenis kunjungan.
5. Tetapkan storage lampiran, retensi, backup, integrasi perangkat dan tata kelola AI sebelum implementasi masing-masing.

Dokumen ini mengesahkan arah desain yang telah disetujui, bukan mengesahkan keputusan terbuka. EMR-01 menjadi gate berikutnya. Perubahan fisik harus didokumentasikan dalam matriks relasi, spesifikasi SOAP, desain workspace, permission matrix, mapping integrasi dan roadmap. Tidak ada kode atau migrasi yang dibuat melalui dokumen ini.
