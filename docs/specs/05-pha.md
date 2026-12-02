# Module Specification: `05-PHA` — Pharmacy & Medication Management

> **Document Status:** Approved Draft (Phase 1 — Module Specification)
>
> **Module Code:** `PHA`
>
> **Repository:** `sim-klinik-fkrtl`
>
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`, `docs/technology-stack.md`, `docs/specs/01-core.md`, `docs/specs/02-pat.md`, `docs/specs/04-cln.md`
>
> **Last Updated:** December 2026

## 1. Business Requirements

Modul **`PHA`** mengelola alur peresepan elektronik (*e-prescription*), telaah resep, penyerahan obat ke pasien (*dispensing*), serta pengendalian inventori obat dan bahan medis habis pakai (BMHP) berbasis nomor *batch* dan tanggal kedaluwarsa pada **SIM Klinik Utama FKRTL**.

### 1.1 Tujuan Bisnis

* Menghubungkan peresepan dari dokter di poliklinik (`CLN`) secara langsung ke unit farmasi agar penyiapan obat lebih cepat, akurat, dan minim kesalahan baca resep tulisan tangan.

* Menjamin keselamatan pasien melalui informasi alergi pasien (`PAT`), aturan pakai (*signa*) yang jelas, serta verifikasi penyerahan obat.

* Mengendalikan stok obat dan BMHP dengan pelacakan *batch*, peringatan tanggal kedaluwarsa, serta pemotongan stok yang konsisten dan teraudit.

### 1.2 Aturan Bisnis Utama

1. **Nomor Resep Unik:** Setiap resep baru mendapatkan `prescription_number` berformat `RX-YYYYMMDD-XXXX` (`ADR-006`).

2. **Prinsip FEFO (First Expired, First Out):** Saat penyerahan obat (*dispensing*) memotong stok, sistem mengutamakan *batch* dengan tanggal kedaluwarsa paling awal (`expiry_date` terdekat) yang masih layak pakai (`expiry_date > hari ini` dan `quantity_available > 0`).

3. **Larangan Stok Negatif & Kedaluwarsa:** Sistem menolak *dispensing* apabila stok tersedia tidak mencukupi (`409 Conflict` / validasi gagal) atau apabila *batch* yang dipilih sudah kedaluwarsa.

4. **Dukungan Obat Racikan & Non-Racikan:** Item resep mendukung `is_compounded` dan `compound_group` untuk mengelompokkan bahan obat racikan, serta `dosage_instruction` (*signa*) untuk etiket obat.

5. **Jejak Mutasi Stok & Audit (`ADR-005`):** Setiap penambahan stok (pembelian/penerimaan), pengurangan akibat *dispensing*, penyesuaian stok (*stock adjustment*), atau penghapusan barang kedaluwarsa wajib tercatat di `pha_stock_movements` dan `core_audit_logs`.

## 2. Workflow Specification

### 2.1 Alur Penerimaan & Penelaahan E-Resep

1. Dokter membuat resep pada *encounter* aktif (`CLN`) berisi satu atau beberapa item obat/alkes beserta jumlah dan aturan pakai (*signa*).

2. Resep masuk ke antrean farmasi dengan status `ORDERED` beserta ringkasan identitas pasien dan catatan alergi (`PAT`).

3. Apoteker / Tenaga Teknis Kefarmasian (TTK) melakukan telaah administratif, klinis, dan ketersediaan stok, lalu mengubah status resep menjadi `VERIFIED`.

### 2.2 Alur Penyerahan Obat (*Dispensing*) & Pemotongan Stok

1. Setelah resep terverifikasi, petugas farmasi menyiapkan obat per item berdasarkan *batch* FEFO (atau *batch* yang dipilih secara eksplisit).

2. Dalam satu transaksi basis data (`prisma.$transaction`), backend:

   * Memvalidasi ketersediaan stok dan tanggal kedaluwarsa *batch*.

   * Mengurangi `quantity_available` pada `pha_item_batches`.

   * Mencatat mutasi keluar (`OUT_DISPENSE`) pada `pha_stock_movements`.

   * Menyimpan record `pha_dispensings` dan mengubah status resep menjadi `DISPENSED`.

   * Menerbitkan rincian biaya obat ke modul penagihan (`BIL`) serta mencatat ke `core_audit_logs`.

### 2.3 Alur Penerimaan Stok, Penyesuaian & Peringatan Kedaluwarsa

1. Petugas farmasi menginput penerimaan barang baru ke *batch* tertentu (`IN_PURCHASE`), yang menambah `quantity_available` dan mencatat mutasi masuk di `pha_stock_movements`.

2. Penyesuaian stok (`ADJUSTMENT`) atau penghapusan obat kedaluwarsa (`EXPIRED_WRITE_OFF`) wajib menyertakan alasan dan tercatat di `pha_stock_movements` serta `core_audit_logs`.

## 3. UI Specification

Antarmuka modul `PHA` berada di area `/farmasi` menggunakan **Next.js + Tailwind CSS + shadcn/ui**:

1. **Antrean Resep & Telaah Resep (`/farmasi/prescriptions`):**

   * Daftar resep masuk dengan filter status (`ORDERED`, `VERIFIED`, `DISPENSED`, `CANCELLED`) dan pencarian No. Resep / No. RM / Nama Pasien.

   * Panel detail resep menampilkan informasi alergi pasien, daftar obat/racikan, *signa*, ketersediaan stok *batch* FEFO, tombol *Verifikasi Resep*, *Proses Penyerahan Obat*, dan *Cetak Etiket*.

2. **Master Obat & Inventori Batch (`/farmasi/inventory`):**

   * Tabel obat/alkes menampilkan kode, nama generik/dagang, kode KFA (bila ada), harga jual, stok total, *min_stock*, dan *badge* peringatan bila stok menipis atau ada *batch* mendekati kedaluwarsa.

   * Form tambah/edit item obat, form *Penerimaan Stok Batch*, dan form *Penyesuaian Stok / Write-off Kedaluwarsa*.

3. **Kartu Stok / Riwayat Mutasi (`/farmasi/stock-movements`):**

   * Tabel riwayat mutasi stok (`IN_PURCHASE`, `OUT_DISPENSE`, `ADJUSTMENT`, `EXPIRED_WRITE_OFF`) dengan filter item obat, *batch*, jenis mutasi, dan rentang tanggal.

## 4. Database Specification

Modul ini menggunakan enam tabel utama pada `docs/database-schema.md` (PostgreSQL 16+):

* **`pha_items`:** `id (UUID PK)`, `code (VARCHAR(30) UNIQUE)`, `name (VARCHAR(150))`, `generic_name (VARCHAR(150))`, `kfa_code (VARCHAR(30) NULL)`, `dosage_form (VARCHAR(50))`, `unit (VARCHAR(30))`, `selling_price (NUMERIC(15,2))`, `min_stock (INTEGER DEFAULT 10)`, `is_active (BOOLEAN)`, `created_at`, `updated_at`.

* **`pha_item_batches`:** `id (UUID PK)`, `item_id (UUID FK -> pha_items.id)`, `batch_number (VARCHAR(50))`, `expiry_date (DATE NOT NULL)`, `quantity_available (INTEGER NOT NULL DEFAULT 0)`, `purchase_price (NUMERIC(15,2))`, `created_at`, `updated_at`.

* **`pha_prescriptions`:** `id (UUID PK)`, `prescription_number (VARCHAR(25) UNIQUE)`, `encounter_id (UUID FK -> cln_encounters.id)`, `patient_id (UUID FK -> pat_patients.id)`, `prescriber_id (UUID FK -> core_practitioners.id)`, `status (VARCHAR(25))`, `notes (TEXT)`, `created_at`, `updated_at`.

* **`pha_prescription_items`:** `id (UUID PK)`, `prescription_id (UUID FK -> pha_prescriptions.id)`, `item_id (UUID FK -> pha_items.id)`, `is_compounded (BOOLEAN DEFAULT FALSE)`, `compound_group (VARCHAR(20) NULL)`, `quantity (NUMERIC(10,2) NOT NULL)`, `dosage_instruction (VARCHAR(150) NOT NULL)`, `duration_days (INTEGER NULL)`, `notes (TEXT)`.

* **`pha_dispensings`:** `id (UUID PK)`, `prescription_id (UUID UNIQUE FK -> pha_prescriptions.id)`, `dispensed_by (UUID FK -> core_practitioners.id)`, `verified_by (UUID NULL FK -> core_practitioners.id)`, `dispensed_at (TIMESTAMPTZ)`, `counseling_notes (TEXT NULL)`.

* **`pha_stock_movements`:** `id (UUID PK)`, `item_id (UUID FK -> pha_items.id)`, `batch_id (UUID FK -> pha_item_batches.id)`, `movement_type (VARCHAR(20))`, `quantity_change (INTEGER NOT NULL)`, `reference_type (VARCHAR(30))`, `reference_id (UUID)`, `created_by (UUID FK -> core_users.id)`, `created_at (TIMESTAMPTZ)`.

## 5. API Specification

Seluruh *endpoint* berada di bawah prefix `/api/v1/pha`:

| Method | Endpoint | Izin Minimum (`Permission`) | Fungsi Utama | 
| ----- | ----- | ----- | ----- | 
| `GET` | `/api/v1/pha/prescriptions` | `pha.prescription.read` | Daftar resep masuk (filter `status`, `date`, `q`) | 
| `GET` | `/api/v1/pha/prescriptions/:id` | `pha.prescription.read` | Detail item resep, info pasien/alergi, dan status *dispensing* | 
| `POST` | `/api/v1/pha/prescriptions` | `pha.prescription.create` | Membuat e-resep baru dari *encounter* klinis | 
| `POST` | `/api/v1/pha/prescriptions/:id/verify` | `pha.prescription.verify` | Menandai resep telah ditelaah/diverifikasi (`VERIFIED`) | 
| `POST` | `/api/v1/pha/prescriptions/:id/dispense` | `pha.dispensing.create` | Memproses penyerahan obat & pemotongan stok *batch* FEFO | 
| `POST` | `/api/v1/pha/prescriptions/:id/cancel` | `pha.prescription.cancel` | Membatalkan resep yang belum diserahkan (`CANCELLED`) | 
| `GET` | `/api/v1/pha/items` | `pha.inventory.read` | Daftar obat/alkes beserta stok & ringkasan *batch* | 
| `POST` | `/api/v1/pha/items` | `pha.inventory.write` | Menambah master obat/alkes baru | 
| `PATCH` | `/api/v1/pha/items/:id` | `pha.inventory.write` | Mengubah data/harga/status master obat | 
| `POST` | `/api/v1/pha/batches/stock-in` | `pha.stock.manage` | Mencatat penerimaan stok *batch* baru (`IN_PURCHASE`) | 
| `POST` | `/api/v1/pha/batches/adjust` | `pha.stock.manage` | Mencatat penyesuaian stok atau *write-off* kedaluwarsa | 
| `GET` | `/api/v1/pha/stock-movements` | `pha.inventory.read` | Riwayat mutasi kartu stok | 

## 6. Security Specification

* **Kontrol Akses Berbasis Peran (RBAC):** Hanya peran farmasi (`PHARMACIST`, `SUPER_ADMIN` sesuai izin spesifik) yang dapat memverifikasi resep, melakukan *dispensing*, dan mengubah stok/batch. Dokter memiliki izin pembuatan resep (`pha.prescription.create`) dan baca stok/resep sesuai kebutuhan klinis.

* **Integritas Stok & Transaksi Atomik:** Pemotongan stok *batch* dan pencatatan mutasi wajib berada dalam transaksi basis data yang sama serta menggunakan penguncian baris (*row-level locking*) untuk mencegah *race condition* saat dua resep diproses bersamaan.

* **Audit Trail (`ADR-005`):** Pembuatan/pembatalan resep, *dispensing* obat, penerimaan stok, serta penyesuaian/*write-off* stok dicatat pada `core_audit_logs` dan `pha_stock_movements`.

## 7. Testing Specification

1. **Unit Tests (`Vitest`):**

   * Logika pemilihan *batch* FEFO (mengutamakan `expiry_date` terdekat dan mengabaikan *batch* kedaluwarsa atau kosong).

   * Perhitungan total harga item resep dan validasi stok tidak mencukupi.

2. **Integration Tests (`Vitest` + `Supertest` + Test PostgreSQL):**

   * Menambah stok dua *batch* dengan tanggal kedaluwarsa berbeda $\rightarrow$ memproses *dispensing* resep $\rightarrow$ memverifikasi *batch* dengan tanggal kedaluwarsa lebih awal terpotong lebih dulu dan mutasi tercatat di `pha_stock_movements`.

   * Menguji penolakan *dispensing* bila stok kurang atau *batch* sudah kedaluwarsa.

3. **E2E Tests (`Playwright`):**

   * Alur dokter membuat resep $\rightarrow$ apoteker memverifikasi & menyerahkan obat di `/farmasi/prescriptions` $\rightarrow$ stok obat berkurang dan status resep menjadi `DISPENSED`.

## 8. Acceptance Criteria

Modul `05-PHA` dinyatakan selesai dan siap disetujui apabila seluruh kriteria berikut terpenuhi:

* \[ \] E-resep dari *encounter* klinis dapat dibuat, ditelaah/diverifikasi, dan diserahkan (*dispensed*) ke pasien.

* \[ \] Pemotongan stok mengikuti urutan FEFO secara akurat dan menolak *batch* kedaluwarsa atau stok tidak cukup.

* \[ \] Penerimaan stok, *dispensing*, serta penyesuaian/*write-off* tercatat lengkap pada `pha_stock_movements` dan `core_audit_logs`.

* \[ \] Harga item obat yang diserahkan dapat diteruskan ke modul penagihan (`BIL`).

* \[ \] Seluruh *unit test* dan *integration test* modul `PHA` lulus menggunakan data *dummy*.